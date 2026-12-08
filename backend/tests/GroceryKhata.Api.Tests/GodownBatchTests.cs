using System.Net;
using System.Text.Json;

namespace GroceryKhata.Api.Tests;

[Collection(ApiCollection.Name)]
public sealed class GodownBatchTests(ApiFactory api)
{
    [Fact]
    public async Task Medicines_move_to_a_godown_batch_by_batch_and_the_counter_sells_the_shelf_first()
    {
        var (shop, _) = await api.SignUpAsync("Godown Batch Store");
        var med = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = med, name = "Pan 40", unit = "strip", sellingPrice = 100m })).EnsureSuccessStatusCode();
        var soon = DateTime.UtcNow.AddMonths(8).ToString("yyyy-MM");
        var later = DateTime.UtcNow.AddMonths(20).ToString("yyyy-MM");
        (await shop.PostJsonAsync($"/api/v1/products/{med}/batches", new { id = Guid.CreateVersion7(), batchNo = "E1", expiryMonth = soon, mrp = 120m, quantity = 10m, opening = true })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/products/{med}/batches", new { id = Guid.CreateVersion7(), batchNo = "L1", expiryMonth = later, mrp = 120m, quantity = 10m, opening = true })).EnsureSuccessStatusCode();
        var early = (await shop.GetJsonAsync<JsonElement>($"/api/v1/godowns/batches?productId={med}")).EnumerateArray().Single(b => b.GetProperty("batchNo").GetString() == "E1").GetProperty("batchId").GetGuid();
        var godown = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/godowns", new { id = godown, name = "Back room" })).EnsureSuccessStatusCode();

        // Kept by batch: a move must say which batch, and can't move more than the batch has.
        var noBatch = await shop.PostJsonAsync("/api/v1/godowns/transfers", new { id = Guid.CreateVersion7(), toGodownId = godown, lines = new[] { new { productId = med, quantity = 5m } } });
        Assert.Equal(HttpStatusCode.BadRequest, noBatch.StatusCode);
        Assert.Contains("choose which batch", await noBatch.Content.ReadAsStringAsync());
        var tooMany = await shop.PostJsonAsync("/api/v1/godowns/transfers", new { id = Guid.CreateVersion7(), toGodownId = godown, lines = new[] { new { productId = med, quantity = 12m, batchId = early } } });
        Assert.Equal(HttpStatusCode.BadRequest, tooMany.StatusCode);

        // All of the early batch to the back room.
        var moved = await shop.PostJsonAsync("/api/v1/godowns/transfers", new { id = Guid.CreateVersion7(), toGodownId = godown, lines = new[] { new { productId = med, quantity = 10m, batchId = early } } });
        Assert.True(moved.IsSuccessStatusCode, await moved.Content.ReadAsStringAsync());
        var places = (await shop.GetJsonAsync<JsonElement>($"/api/v1/godowns/batches?productId={med}")).EnumerateArray().ToList();
        var e1 = places.Single(p => p.GetProperty("batchNo").GetString() == "E1");
        Assert.Equal(0m, e1.GetProperty("shelf").GetDecimal());
        Assert.Equal(10m, e1.GetProperty("godowns").GetProperty(godown.ToString()).GetDecimal());

        // The counter sells from the shelf (L1), though E1 expires first: E1 is in the back room.
        (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = med, quantity = 3m, unitPrice = 100m } }, paidAmount = 300m, paymentMode = "cash" })).EnsureSuccessStatusCode();
        places = (await shop.GetJsonAsync<JsonElement>($"/api/v1/godowns/batches?productId={med}")).EnumerateArray().ToList();
        Assert.Equal(7m, places.Single(p => p.GetProperty("batchNo").GetString() == "L1").GetProperty("total").GetDecimal());
        Assert.Equal(10m, places.Single(p => p.GetProperty("batchNo").GetString() == "E1").GetProperty("total").GetDecimal());

        // Moved back to the shop, it shows its batch on the list.
        (await shop.PostJsonAsync("/api/v1/godowns/transfers", new { id = Guid.CreateVersion7(), fromGodownId = godown, lines = new[] { new { productId = med, quantity = 4m, batchId = early } } })).EnsureSuccessStatusCode();
        var list = await shop.GetJsonAsync<JsonElement>("/api/v1/godowns/transfers");
        Assert.Contains(list.EnumerateArray(), t => t.GetProperty("lines")[0].GetProperty("batchNo").GetString() == "E1");
    }
}
