using System.Net.Http.Headers;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Shops;

namespace GroceryKhata.Api.Tests;

/// <summary>Hardware and paint are one kind of shop, with the items of both.</summary>
[Collection(ApiCollection.Name)]
public sealed class HardwarePaintTests(ApiFactory api)
{
    [Fact]
    public void Paint_is_kept_as_hardware_once_and_both_lists_open()
    {
        var shop = new Shop { Name = "Rang Hardware", Slug = "x", Type = ShopType.Paint, ExtraTypes = ["paint", "electrical", "hardware"], RequestedTypes = ["paint"] };
        Assert.Equal(ShopType.Hardware, shop.Type);
        Assert.Equal(["hardware", "electrical"], shop.ExtraTypes);
        Assert.Equal(["hardware"], shop.RequestedTypes!);
        Assert.Equal(["hardware", "paint", "electrical"], ShopTypes.Lists(shop.Type, shop.ExtraTypes));
        Assert.Equal(["clothes"], ShopTypes.Lists(ShopType.Clothes, []));
    }

    [Theory]
    [InlineData("paint")] // an app not updated yet
    [InlineData("hardware")]
    public async Task A_shop_opened_as_either_gets_the_items_of_both(string type)
    {
        var shop = api.CreateClient();
        var auth = await (await shop.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = "Rang Hardware", fullName = "Test Owner", phone = ApiFactory.NewPhone(), password = "secret123", language = "en", type })).ReadAsync<AuthResponse>();
        shop.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        Assert.Equal(ShopType.Hardware, (await shop.GetJsonAsync<ShopSettingsDto>("/api/v1/shop")).Type);
        Assert.Equal(["hardware", "paint"], (await shop.GetJsonAsync<List<MasterItemDto>>("/api/v1/master-items")).Select(m => m.Trade).Distinct().Order());
        (await shop.PostJsonAsync("/api/v1/products/starter", new { })).EnsureSuccessStatusCode();
        var items = await shop.GetJsonAsync<List<ProductDto>>("/api/v1/products");
        Assert.Contains(items, p => p.Name == "Interior emulsion 1 L");
        Assert.Contains(items, p => p.Name == StarterItems.For(ShopType.Hardware)[0].Name);
    }
}
