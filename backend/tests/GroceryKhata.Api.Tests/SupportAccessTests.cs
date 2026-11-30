using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Shops;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>The team looks at a shop's bills, items and dues only while its owner has switched support access on.</summary>
[Collection(ApiCollection.Name)]
public sealed class SupportAccessTests(ApiFactory api)
{
    [Fact]
    public async Task Support_sees_the_shop_only_while_the_owner_allows_it_and_the_owner_sees_each_look()
    {
        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Support Admin Shop", phone);
        await using (var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata"))
        {
            await db.OpenAsync();
            await new NpgsqlCommand($"INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), '{auth.User.Id}', 'support', now(), now())", db).ExecuteNonQueryAsync();
        }
        var signedIn = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var admin = api.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);
        var (owner, ownerAuth) = await api.SignUpAsync("Needs Help Shop");
        var shopId = ownerAuth.ShopId!.Value;
        var view = $"/api/v1/platform/shops/{shopId}/support-view";

        Assert.Equal(HttpStatusCode.Forbidden, (await admin.GetAsync(view)).StatusCode);
        Assert.Null((await owner.GetJsonAsync<SupportAccessDto>("/api/v1/shop/support-access")).Until);
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PostJsonAsync("/api/v1/shop/support-access", new { hours = 25 })).StatusCode);

        var granted = await (await owner.PostJsonAsync("/api/v1/shop/support-access", new { hours = 2 })).ReadAsync<SupportAccessDto>();
        Assert.True(granted.Until > DateTimeOffset.UtcNow.AddHours(1.9));
        Assert.NotNull((await admin.GetJsonAsync<PlatformShopDetail>($"/api/v1/platform/shops/{shopId}")).SupportUntil);
        var seen = await admin.GetJsonAsync<SupportView>(view);
        Assert.Equal(granted.Until!.Value.ToUnixTimeSeconds(), seen.Until.ToUnixTimeSeconds());

        // The owner sees the look, and switching off ends it at once.
        Assert.Contains(await owner.GetJsonAsync<List<ShopAdminAccessDto>>("/api/v1/shop/admin-access"), a => a.Action.EndsWith("/support-view") && a.Outcome == "viewed");
        Assert.Equal(HttpStatusCode.NoContent, (await owner.DeleteAsync("/api/v1/shop/support-access")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await admin.GetAsync(view)).StatusCode);
    }
}
