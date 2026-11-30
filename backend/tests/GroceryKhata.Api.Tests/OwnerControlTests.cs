using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Shops;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>Report C7–C9: devices and log out everywhere; the team asks, the owner decides; data requests with a legal hold.</summary>
[Collection(ApiCollection.Name)]
public sealed class OwnerControlTests(ApiFactory api)
{
    private async Task<HttpClient> SuperAsync()
    {
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Controls Admin Shop", phone);
        await using (var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata"))
        {
            await db.OpenAsync();
            await new NpgsqlCommand($"INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), '{auth.User.Id}', 'super', now(), now())", db).ExecuteNonQueryAsync();
        }
        var signedIn = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var admin = api.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);
        return admin;
    }

    [Fact]
    public async Task An_owner_sees_their_devices_and_logging_out_everywhere_ends_every_sign_in()
    {
        var phone = ApiFactory.NewPhone();
        var (first, _) = await api.SignUpAsync("Devices Shop", phone);
        var second = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var devices = await first.GetJsonAsync<List<DeviceDto>>("/api/v1/profile/devices");
        Assert.True(devices.Count >= 2);
        Assert.Single(devices, d => d.Current);

        (await first.PostJsonAsync("/api/v1/profile/devices/sign-out-all", new { })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Unauthorized, (await api.CreateClient().PostJsonAsync("/api/v1/auth/refresh", new { refreshToken = second.RefreshToken })).StatusCode);
    }

    [Fact]
    public async Task The_team_asks_to_look_and_only_the_owners_yes_opens_the_support_view()
    {
        var admin = await SuperAsync();
        var (owner, shop) = await api.SignUpAsync("Asked Shop");
        var view = $"/api/v1/platform/shops/{shop.ShopId}/support-view";
        Assert.Equal(HttpStatusCode.Forbidden, (await admin.GetAsync(view)).StatusCode);

        (await admin.PostJsonAsync($"/api/v1/platform/shops/{shop.ShopId}/access-request", new { reason = "Your bills are not syncing" })).EnsureSuccessStatusCode();
        var ask = await owner.GetJsonAsync<AccessAskDto>("/api/v1/shop/access-request");
        Assert.Equal("Your bills are not syncing", ask.Reason);
        Assert.Equal(HttpStatusCode.Forbidden, (await admin.GetAsync(view)).StatusCode); // asking isn't access

        (await owner.PostJsonAsync("/api/v1/shop/support-access", new { hours = 1 })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.OK, (await admin.GetAsync(view)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await owner.GetAsync("/api/v1/shop/access-request")).StatusCode); // answered
    }

    [Fact]
    public async Task A_deletion_request_is_a_30_day_case_and_a_legal_hold_stops_it_being_closed()
    {
        var admin = await SuperAsync();
        var (owner, _) = await api.SignUpAsync("Data Request Shop");
        var made = await (await owner.PostJsonAsync("/api/v1/shop/requests/data", new { kind = "delete" })).ReadAsync<JsonElement>();
        var number = made.GetProperty("number").GetString()!;
        Assert.Equal(HttpStatusCode.Conflict, (await owner.PostJsonAsync("/api/v1/shop/requests/data", new { kind = "delete" })).StatusCode);

        var item = (await admin.GetJsonAsync<List<CaseDto>>("/api/v1/platform/cases")).Single(c => c.Number == number);
        Assert.Equal("data_request", item.Type);
        Assert.True(item.DueAt > DateTimeOffset.UtcNow.AddDays(29));

        (await admin.PutAsJsonAsync($"/api/v1/platform/cases/{item.Id}", new { legalHold = true })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Conflict, (await admin.PutAsJsonAsync($"/api/v1/platform/cases/{item.Id}", new { status = "done" })).StatusCode);
        (await admin.PutAsJsonAsync($"/api/v1/platform/cases/{item.Id}", new { legalHold = false })).EnsureSuccessStatusCode();
        (await admin.PutAsJsonAsync($"/api/v1/platform/cases/{item.Id}", new { status = "done" })).EnsureSuccessStatusCode();
    }
}
