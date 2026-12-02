using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Identity;

namespace GroceryKhata.Api.Tests;

/// <summary>A shop hides or renames its own category tiles; other shops keep the platform's menu.</summary>
[Collection(ApiCollection.Name)]
public sealed class ShopMenuPrefsTests(ApiFactory api)
{
    private async Task<(HttpClient Owner, Guid ShopId)> ShopAsync()
    {
        var owner = api.CreateClient();
        var auth = await (await owner.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = "Soni Jewellers", fullName = "Mohan Soni", phone = ApiFactory.NewPhone(), password = "secret123", language = "hi", type = "jewellery" })).ReadAsync<AuthResponse>();
        owner.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return (owner, auth.ShopId!.Value);
    }

    [Fact]
    public async Task An_owner_hides_and_renames_tiles_customers_see_it_and_other_shops_do_not()
    {
        var (owner, shopId) = await ShopAsync();
        var (_, otherId) = await ShopAsync();

        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PutAsJsonAsync("/api/v1/shop/menu-prefs/gold-chain", new { hidden = false, name = new string('x', 61) }, ApiFactory.Json)).StatusCode);
        (await owner.PutAsJsonAsync("/api/v1/shop/menu-prefs/gold-chain", new { hidden = false, name = "  Mangalsutra & chains " }, ApiFactory.Json)).EnsureSuccessStatusCode();
        (await owner.PutAsJsonAsync("/api/v1/shop/menu-prefs/gold-ring", new { hidden = true, name = (string?)null }, ApiFactory.Json)).EnsureSuccessStatusCode();

        var customer = api.CreateClient();
        var seen = await customer.GetJsonAsync<List<ShopMenuPrefDto>>($"/api/v1/menu-prefs/{shopId}");
        Assert.Equal([new("gold-chain", false, "Mangalsutra & chains"), new("gold-ring", true, null)], seen);
        Assert.Empty(await customer.GetJsonAsync<List<ShopMenuPrefDto>>($"/api/v1/menu-prefs/{otherId}"));

        // Shown again with no name of its own: the platform's tile is back and the row is gone.
        Assert.Equal(HttpStatusCode.NoContent, (await owner.PutAsJsonAsync("/api/v1/shop/menu-prefs/gold-ring", new { hidden = false, name = (string?)null }, ApiFactory.Json)).StatusCode);
        Assert.Equal("gold-chain", Assert.Single(await owner.GetJsonAsync<List<ShopMenuPrefDto>>("/api/v1/shop/menu-prefs")).Key);
    }
}
