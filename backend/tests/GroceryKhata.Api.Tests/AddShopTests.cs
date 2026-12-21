using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GroceryKhata.Api.Identity;
using Npgsql;

namespace GroceryKhata.Api.Tests;

/// <summary>A platform admin adds a shop of their own on their own number; a shopkeeper can't.</summary>
[Collection(ApiCollection.Name)]
public sealed class AddShopTests(ApiFactory api)
{
    [Fact]
    public async Task A_platform_admin_adds_a_shop_of_their_own_and_a_shopkeeper_cannot()
    {
        var (shop, _) = await api.SignUpAsync();
        Assert.Equal(HttpStatusCode.Forbidden, (await shop.PostJsonAsync("/api/v1/platform/own-shop", new { shopName = "Second shop", type = "restaurant" })).StatusCode);

        var phone = ApiFactory.NewPhone();
        var (_, auth) = await api.SignUpAsync("Admin's grocery", phone);
        await using (var db = new NpgsqlConnection(api.AdminConnectionString + ";Database=grocery_khata"))
        {
            await db.OpenAsync();
            await using var insert = new NpgsqlCommand("INSERT INTO platform_admins (id, user_id, role, created_at, updated_at) VALUES (gen_random_uuid(), @u, 'super', now(), now())", db);
            insert.Parameters.AddWithValue("u", auth.User.Id);
            await insert.ExecuteNonQueryAsync();
        }

        var signedIn = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "secret123" })).ReadAsync<AuthResponse>();
        var admin = api.CreateClient();
        admin.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", signedIn.AccessToken);

        Assert.Equal(HttpStatusCode.BadRequest, (await admin.PostJsonAsync("/api/v1/platform/own-shop", new { shopName = " ", type = "restaurant" })).StatusCode);
        var added = await (await admin.PostJsonAsync("/api/v1/platform/own-shop", new { shopName = "Test Restaurant", area = "Raja Park", type = "restaurant" })).ReadAsync<AuthResponse>();

        // The new shop opens straight away with the admin as its owner; the first shop is still theirs.
        Assert.NotNull(added.ShopId);
        var me = await admin.GetJsonAsync<MeResponse>("/api/v1/auth/me");
        Assert.Equal(["Admin's grocery", "Test Restaurant"], me.Memberships.Select(m => m.ShopName).Order().ToArray());
        Assert.All(me.Memberships, m => Assert.Equal(ShopRole.Owner, m.Role));
    }
}
