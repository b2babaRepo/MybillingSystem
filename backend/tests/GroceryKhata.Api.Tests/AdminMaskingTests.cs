using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Shops;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>Admin screens get people's numbers and emails hidden; showing one is logged and limited.</summary>
[Collection(ApiCollection.Name)]
public sealed class AdminMaskingTests(ApiFactory api)
{
    private sealed record Revealed(string Phone, string? Email);

    [Fact]
    public async Task Numbers_are_hidden_showing_one_is_logged_and_limited_and_a_hidden_email_is_not_saved_over_the_real_one()
    {
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Mask Admin Shop", phone);
        var personPhone = ApiFactory.NewPhone();
        var (_, person) = await api.SignUpAsync("Masked Person Shop", personPhone);
        var email = $"m{Guid.NewGuid():N}"[..12] + "@example.com";
        await using (var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata"))
        {
            await db.OpenAsync();
            await new NpgsqlCommand($"INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), '{auth.User.Id}', 'super', now(), now())", db).ExecuteNonQueryAsync();
            await new NpgsqlCommand($"UPDATE users SET email = '{email}' WHERE id = '{person.User.Id}'", db).ExecuteNonQueryAsync();
        }
        var signedIn = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var admin = api.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);

        // Found by number, shown hidden; the look is logged with what was searched.
        var page = await admin.GetJsonAsync<AccountPage>($"/api/v1/platform/users?q={personPhone}");
        var row = Assert.Single(page.Items);
        Assert.Equal("XXXXXX" + personPhone[^4..], row.Phone);
        Assert.Equal(email[0] + "•••@example.com", row.Email);
        var detail = await admin.GetJsonAsync<AccountDetail>($"/api/v1/platform/users/{person.User.Id}");
        Assert.StartsWith("XXXXXX", detail.Account.Phone);
        var shopDetail = await admin.GetJsonAsync<PlatformShopDetail>($"/api/v1/platform/shops/{person.ShopId}");
        Assert.All(shopDetail.People, p => Assert.StartsWith("XXXXXX", p.Phone));
        Assert.StartsWith("XXXXXX", shopDetail.Shop.OwnerPhone);
        var log = await admin.GetJsonAsync<List<PlatformActivityDto>>($"/api/v1/platform/activity?adminId={auth.User.Id}");
        Assert.Contains(log, a => a.Action == "GET /users" && a.Outcome == "viewed" && a.Detail.GetProperty("q").GetString() == personPhone);

        // Saving the form with the hidden email keeps the real one.
        (await admin.PutAsJsonAsync($"/api/v1/platform/users/{person.User.Id}", new { fullName = "Masked Person", email = row.Email, preferredLanguage = "hi" })).EnsureSuccessStatusCode();
        var revealed = await (await admin.PostJsonAsync($"/api/v1/platform/users/{person.User.Id}/reveal", new { })).ReadAsync<Revealed>();
        Assert.Equal(email, revealed.Email);
        Assert.EndsWith(personPhone, revealed.Phone);
        Assert.Contains((await admin.GetJsonAsync<List<PlatformActivityDto>>($"/api/v1/platform/activity?adminId={auth.User.Id}")), a => a.Action == "POST /users/{id:guid}/reveal");

        // 20 in an hour, then refused.
        for (var i = 1; i < PlatformUsers.RevealsPerHour; i++)
        {
            (await admin.PostJsonAsync($"/api/v1/platform/users/{person.User.Id}/reveal", new { })).EnsureSuccessStatusCode();
        }
        Assert.Equal(HttpStatusCode.TooManyRequests, (await admin.PostJsonAsync($"/api/v1/platform/users/{person.User.Id}/reveal", new { })).StatusCode);
    }
}
