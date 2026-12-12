using System.Net;
using GroceryKhata.Api.Catalogue;

namespace GroceryKhata.Api.Tests;

/// <summary>Critical levels (minimum, reorder, maximum, per godown) and make / repack with the cost carried over.</summary>
[Collection(ApiCollection.Name)]
public sealed class StockLevelsAndMakeTests(ApiFactory api)
{
    private static async Task<Guid> ItemAsync(HttpClient shop, string name, decimal stock, decimal? cost)
    {
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id, name, unit = "kg", sellingPrice = 100m, costPrice = cost, openingStock = stock })).EnsureSuccessStatusCode();
        return id;
    }

    [Fact]
    public async Task Items_short_due_or_over_their_levels_are_listed_for_the_shop_and_each_godown()
    {
        var (shop, _) = await api.SignUpGstAsync("Levels Store");
        var sugar = await ItemAsync(shop, "Sugar", 8m, 40m);
        var rice = await ItemAsync(shop, "Rice", 500m, 30m);
        var back = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/godowns", new { id = back, name = "Back room" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/godowns/transfers", new { id = Guid.CreateVersion7(), fromGodownId = (Guid?)null, toGodownId = back, lines = new[] { new { productId = rice, quantity = 5m } } })).EnsureSuccessStatusCode();

        (await shop.PutJsonAsync($"/api/v1/products/{sugar}/levels", new { minStock = 10m, reorderLevel = 20m, maxStock = 50m, godowns = Array.Empty<object>() })).EnsureSuccessStatusCode();
        (await shop.PutJsonAsync($"/api/v1/products/{rice}/levels", new { maxStock = 200m, godowns = new[] { new { godownId = back, reorderLevel = 10m, maxStock = 40m } } })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync($"/api/v1/products/{rice}/levels", new { minStock = 60m, maxStock = 50m, godowns = Array.Empty<object>() })).StatusCode);

        var lines = await shop.GetJsonAsync<List<CriticalLine>>("/api/v1/reports/critical-levels");
        var s = lines.Single(l => l.ProductId == sugar);
        Assert.Equal(("short", 42m), (s.Status, s.ToOrder));
        var shopRice = lines.Single(l => l.ProductId == rice && l.GodownId == null);
        Assert.Equal(("over", 300m, 9000m), (shopRice.Status, shopRice.Extra, shopRice.ExtraValue));
        var backRice = lines.Single(l => l.ProductId == rice && l.GodownId == back);
        Assert.Equal(("reorder", 5m, 35m), (backRice.Status, backRice.Stock, backRice.ToOrder));
        Assert.Single(await shop.GetJsonAsync<List<CriticalLine>>($"/api/v1/reports/critical-levels?godownId={back}"));
    }

    [Fact]
    public async Task Making_takes_what_was_used_and_gives_its_cost_to_what_was_made()
    {
        var (shop, _) = await api.SignUpGstAsync("Sweets Store");
        var sugar = await ItemAsync(shop, "Sugar", 20m, 40m);
        var besan = await ItemAsync(shop, "Besan", 10m, 80m);
        var laddoo = await ItemAsync(shop, "Laddoo", 0m, null);
        var body = new { id = Guid.CreateVersion7(), used = new[] { new { productId = sugar, quantity = 5m }, new { productId = besan, quantity = 5m } }, made = new[] { new { productId = laddoo, quantity = 10m } }, note = "Diwali batch" };
        var made = await (await shop.PostJsonAsync("/api/v1/stock/conversions", body)).ReadAsync<ConversionDto>();
        Assert.Equal((600m, 60m), (made.Cost, made.Made.Single().UnitCost));
        (await shop.PostJsonAsync("/api/v1/stock/conversions", body)).EnsureSuccessStatusCode();

        Assert.Equal(15m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{sugar}")).Stock);
        var l = await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{laddoo}");
        Assert.Equal((10m, 60m), (l.Stock, l.CostPrice));
        Assert.Single(await shop.GetJsonAsync<List<ConversionDto>>("/api/v1/stock/conversions"));

        // Can't use more than is there.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/stock/conversions",
            new { id = Guid.CreateVersion7(), used = new[] { new { productId = besan, quantity = 99m } }, made = new[] { new { productId = laddoo, quantity = 1m } } })).StatusCode);
    }
}
