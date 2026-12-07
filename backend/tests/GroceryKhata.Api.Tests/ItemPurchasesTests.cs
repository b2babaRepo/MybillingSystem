using System.Text.Json;

namespace GroceryKhata.Api.Tests;

[Collection(ApiCollection.Name)]
public sealed class ItemPurchasesTests(ApiFactory api)
{
    [Fact]
    public async Task An_item_lists_its_purchases_newest_first_with_what_each_unit_really_cost()
    {
        var (shop, _) = await api.SignUpAsync("Rate History Store");
        var med = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = med, name = "Dolo 650", unit = "strip", sellingPrice = 30m })).EnsureSuccessStatusCode();
        var first = Guid.CreateVersion7();
        var second = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = first, name = "Shiv Pharma" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = second, name = "Ganga Distributors" })).EnsureSuccessStatusCode();
        var expiry = DateTime.UtcNow.AddMonths(20).ToString("yyyy-MM");

        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new
        {
            id = Guid.CreateVersion7(), supplierId = first, billNo = "SP-1", billDate = DateTime.UtcNow.AddDays(-10).ToString("yyyy-MM-dd"),
            lines = new[] { new { productId = med, quantity = 10m, unitCost = 20m, freeQuantity = 0m, discountPercent = 0m, batchNo = "D1", expiryMonth = expiry, mrp = 32m } },
        })).EnsureSuccessStatusCode();
        // Ten bought, one free, 10% off: each of the eleven cost 20 × 0.9 × 10 / 11.
        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new
        {
            id = Guid.CreateVersion7(), supplierId = second, billNo = "GD-7", billDate = DateTime.UtcNow.AddDays(-1).ToString("yyyy-MM-dd"),
            lines = new[] { new { productId = med, quantity = 10m, unitCost = 20m, freeQuantity = 1m, discountPercent = 10m, batchNo = "D2", expiryMonth = expiry, mrp = 33m } },
        })).EnsureSuccessStatusCode();

        var rows = (await shop.GetJsonAsync<JsonElement>($"/api/v1/suppliers/item-purchases/{med}")).EnumerateArray().ToList();
        Assert.Equal(2, rows.Count);
        Assert.Equal("Ganga Distributors", rows[0].GetProperty("supplier").GetString());
        Assert.Equal("GD-7", rows[0].GetProperty("billNo").GetString());
        Assert.Equal("D2", rows[0].GetProperty("batchNo").GetString());
        Assert.Equal(33m, rows[0].GetProperty("mrp").GetDecimal());
        Assert.Equal(16.36m, rows[0].GetProperty("costEach").GetDecimal());
        Assert.Equal("Shiv Pharma", rows[1].GetProperty("supplier").GetString());
        Assert.Equal(20m, rows[1].GetProperty("costEach").GetDecimal());
    }
}
