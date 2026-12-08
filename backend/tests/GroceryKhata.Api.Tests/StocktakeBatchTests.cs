using System.Net;
using System.Text.Json;

namespace GroceryKhata.Api.Tests;

[Collection(ApiCollection.Name)]
public sealed class StocktakeBatchTests(ApiFactory api)
{
    [Fact]
    public async Task A_medicine_is_counted_batch_by_batch_and_each_batch_takes_its_count()
    {
        var (shop, _) = await api.SignUpAsync("Count Batch Store");
        var med = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = med, name = "Montair 10", unit = "strip", sellingPrice = 150m })).EnsureSuccessStatusCode();
        foreach (var (no, months) in new[] { ("M1", 6), ("M2", 18), ("M3", 24) })
        {
            (await shop.PostJsonAsync($"/api/v1/products/{med}/batches", new { id = Guid.CreateVersion7(), batchNo = no, expiryMonth = DateTime.UtcNow.AddMonths(months).ToString("yyyy-MM"), mrp = 160m, quantity = 10m, opening = true })).EnsureSuccessStatusCode();
        }

        var batches = (await shop.GetJsonAsync<JsonElement>("/api/v1/batches/in-stock")).EnumerateArray().ToDictionary(b => b.GetProperty("batchNo").GetString()!, b => b.GetProperty("batchId").GetGuid());
        Assert.Equal(3, batches.Count);

        // Batches that don't add up to the item's count are refused.
        var wrong = await shop.PostJsonAsync("/api/v1/stocktakes", new { id = Guid.CreateVersion7(), counts = new[] { new { productId = med, counted = 20m, batches = new[] { new { batchId = batches["M1"], counted = 8m } } } } });
        Assert.Equal(HttpStatusCode.BadRequest, wrong.StatusCode);

        // M1 two short, M2 as on the books, M3 not found on the shelf.
        (await shop.PostJsonAsync("/api/v1/stocktakes", new { id = Guid.CreateVersion7(), counts = new[] { new { productId = med, counted = 18m, batches = new[] { new { batchId = batches["M1"], counted = 8m }, new { batchId = batches["M2"], counted = 10m } } } } })).EnsureSuccessStatusCode();
        Assert.Equal(18m, (await shop.GetJsonAsync<JsonElement>($"/api/v1/products/{med}")).GetProperty("stock").GetDecimal());
        var after = (await shop.GetJsonAsync<JsonElement>("/api/v1/batches/in-stock")).EnumerateArray().ToDictionary(b => b.GetProperty("batchNo").GetString()!, b => b.GetProperty("quantity").GetDecimal());
        Assert.Equal(8m, after["M1"]);
        Assert.Equal(10m, after["M2"]);
        Assert.False(after.ContainsKey("M3"));
    }
}
