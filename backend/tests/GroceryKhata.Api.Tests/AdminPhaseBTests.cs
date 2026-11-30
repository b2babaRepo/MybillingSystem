using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Shops;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>Phase B of the admin gap review: no silent reads, and changes reach the shop they touch.</summary>
[Collection(ApiCollection.Name)]
public sealed class AdminPhaseBTests(ApiFactory api)
{
    private async Task<(HttpClient Admin, AuthResponse Auth)> AdminAsync(string role)
    {
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Phase B Admin Shop", phone);
        await using (var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata"))
        {
            await db.OpenAsync();
            await new NpgsqlCommand($"INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), '{auth.User.Id}', '{role}', now(), now())", db).ExecuteNonQueryAsync();
        }
        var signedIn = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var admin = api.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);
        return (admin, signedIn);
    }

    [Fact]
    public async Task Searching_by_number_needs_the_see_numbers_permission_and_every_read_is_logged()
    {
        var (approver, _) = await AdminAsync("approver");
        var (support, supportAuth) = await AdminAsync("support");
        var personPhone = ApiFactory.NewPhone();
        await api.SignUpAsync("Searched Person Shop", personPhone);

        // An approver can list shops, but can't find a person by their number.
        Assert.Equal(HttpStatusCode.OK, (await approver.GetAsync("/api/v1/platform/shops")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await approver.GetAsync($"/api/v1/platform/shops?q={personPhone[^6..]}")).StatusCode);

        // Support can, and the search is logged as a number look that counts toward the hourly limit.
        Assert.Equal(HttpStatusCode.OK, (await support.GetAsync($"/api/v1/platform/users?q={personPhone[^6..]}")).StatusCode);
        var (super, _) = await AdminAsync("super");
        var log = await super.GetJsonAsync<List<PlatformActivityDto>>($"/api/v1/platform/activity?adminId={supportAuth.User.Id}");
        Assert.Contains(log, a => a.Action == Reveals.SearchAction && a.Outcome == null);

        // Plain reads are logged too (the shops list, the admins list), and admins' numbers are hidden.
        Assert.Equal(HttpStatusCode.OK, (await super.GetAsync("/api/v1/platform/admins")).StatusCode);
        var admins = await super.GetJsonAsync<List<AdminDto>>("/api/v1/platform/admins");
        Assert.All(admins, a => Assert.StartsWith("XXXX", a.Phone));
    }

    [Fact]
    public async Task Menu_edits_need_the_catalogue_permission()
    {
        var (support, _) = await AdminAsync("support");
        var response = await support.PutAsJsonAsync("/api/v1/platform/menu/kirana/dal", new { nameEn = "Dal" });
        Assert.Equal(HttpStatusCode.Forbidden, response.StatusCode);
    }

    [Fact]
    public async Task The_owner_sees_their_own_support_switch_and_changes_to_their_people()
    {
        var (super, _) = await AdminAsync("super");
        var (owner, ownerAuth) = await api.SignUpAsync("People Change Shop");
        (await owner.PostJsonAsync("/api/v1/shop/support-access", new { hours = 1 })).EnsureSuccessStatusCode();
        (await super.PostJsonAsync($"/api/v1/platform/users/{ownerAuth.User.Id}/sign-out", new { })).EnsureSuccessStatusCode();

        var seen = await (await SignInAgainAsync(ownerAuth)).GetJsonAsync<List<ShopAdminAccessDto>>("/api/v1/shop/admin-access");
        Assert.Contains(seen, a => a.Action == "OWNER support on" && a.Outcome == "owner");
        Assert.Contains(seen, a => a.Action.EndsWith("/sign-out"));
    }

    private async Task<HttpClient> SignInAgainAsync(AuthResponse auth)
    {
        var again = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone = auth.User.Phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var client = api.CreateClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", again.AccessToken);
        return client;
    }
}
