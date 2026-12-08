using System.Net;
using System.Text.Json;

namespace GroceryKhata.Api.Tests;

[Collection(ApiCollection.Name)]
public sealed class SaleReturnTests(ApiFactory api)
{
    private static async Task<decimal> StockAsync(HttpClient shop, Guid id) => (await shop.GetJsonAsync<JsonElement>($"/api/v1/products/{id}")).GetProperty("stock").GetDecimal();

    [Fact]
    public async Task Goods_come_back_without_a_bill_saleable_ones_go_on_the_shelf_expired_ones_wait_apart()
    {
        var (shop, _) = await api.SignUpAsync("Return Store");
        var med = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = med, name = "Dolo 650", unit = "strip", sellingPrice = 30m })).EnsureSuccessStatusCode();
        var expiry = DateTime.UtcNow.AddYears(1).ToString("yyyy-MM");
        (await shop.PostJsonAsync($"/api/v1/products/{med}/batches", new { id = Guid.CreateVersion7(), batchNo = "D1", expiryMonth = expiry, mrp = 32m, quantity = 10m, opening = true })).EnsureSuccessStatusCode();

        // A batch-kept item needs its batch to go back on the shelf.
        var noBatch = await shop.PostJsonAsync("/api/v1/returns", new { id = Guid.CreateVersion7(), reason = "not_needed", lines = new[] { new { productId = med, quantity = 2m, rate = 30m } } });
        Assert.Equal(HttpStatusCode.BadRequest, noBatch.StatusCode);

        // Not needed, with its batch: back on the shelf, cash back from the drawer.
        var back = await shop.PostJsonAsync("/api/v1/returns", new { id = Guid.CreateVersion7(), reason = "not_needed", lines = new[] { new { productId = med, quantity = 2m, rate = 30m, batchNo = "D1", expiryMonth = expiry } } });
        var saved = await back.ReadAsync<JsonElement>();
        Assert.StartsWith("RW/", saved.GetProperty("noteNo").GetString());
        Assert.Equal(60m, saved.GetProperty("total").GetDecimal());
        Assert.Equal(12m, await StockAsync(shop, med));

        // A refund above the selling price is refused.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/returns", new { id = Guid.CreateVersion7(), reason = "damaged", lines = new[] { new { productId = med, quantity = 1m, rate = 99m } } })).StatusCode);

        // Expired, onto the khata: off the shelf, listed apart, and the khata goes down.
        var customer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = customer, name = "Asha" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/returns", new { id = Guid.CreateVersion7(), reason = "expired", customerId = customer, lines = new[] { new { productId = med, quantity = 1m, rate = 30m, batchNo = "OLD9" } } })).EnsureSuccessStatusCode();
        Assert.Equal(12m, await StockAsync(shop, med));
        var apart = (await shop.GetJsonAsync<JsonElement>("/api/v1/returns/non-saleable")).EnumerateArray().ToList();
        Assert.Single(apart);
        Assert.Equal("OLD9", apart[0].GetProperty("batchNo").GetString());
        var asha = (await shop.GetJsonAsync<JsonElement>("/api/v1/customers")).EnumerateArray().Single(c => c.GetProperty("id").GetGuid() == customer);
        Assert.Equal(-30m, asha.GetProperty("balance").GetDecimal());
    }

    [Fact]
    public async Task Goods_back_into_their_batch_keep_that_batchs_cost_and_mrp()
    {
        var (shop, _) = await api.SignUpAsync("Batch Cost Store");
        var med = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = med, name = "Paracip 500", unit = "strip", sellingPrice = 34m })).EnsureSuccessStatusCode();
        var expiry = DateTime.UtcNow.AddYears(2).ToString("yyyy-MM");
        (await shop.PostJsonAsync($"/api/v1/products/{med}/batches", new { id = Guid.CreateVersion7(), batchNo = "PT01", expiryMonth = expiry, mrp = 45m, costPrice = 25m, quantity = 10m, opening = true })).EnsureSuccessStatusCode();
        // A later, cheaper batch moves the item's own cost and MRP away from PT01's.
        (await shop.PostJsonAsync($"/api/v1/products/{med}/batches", new { id = Guid.CreateVersion7(), batchNo = "PB01", expiryMonth = expiry, mrp = 40m, costPrice = 15m, quantity = 10m, opening = true })).EnsureSuccessStatusCode();

        (await shop.PostJsonAsync("/api/v1/returns", new { id = Guid.CreateVersion7(), reason = "wrong_item", lines = new[] { new { productId = med, quantity = 1m, rate = 34m, batchNo = "PT01", expiryMonth = expiry } } })).EnsureSuccessStatusCode();

        var pt01 = (await shop.GetJsonAsync<JsonElement[]>($"/api/v1/products/{med}/batches")).Single(b => b.GetProperty("batchNo").GetString() == "PT01");
        Assert.Equal(11m, pt01.GetProperty("quantity").GetDecimal());
        Assert.Equal(25m, pt01.GetProperty("costPrice").GetDecimal());
        Assert.Equal(45m, pt01.GetProperty("mrp").GetDecimal());
    }

    [Fact]
    public async Task A_credit_limit_can_stop_everyone_or_only_warn()
    {
        var (shop, _) = await api.SignUpAsync("Limit Store");
        var item = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = item, name = "Rice", unit = "kg", sellingPrice = 100m, openingStock = 50m })).EnsureSuccessStatusCode();
        var customer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = customer, name = "Ravi" })).EnsureSuccessStatusCode();
        object Bill() => new { id = Guid.CreateVersion7(), customerId = customer, lines = new[] { new { productId = item, quantity = 2m, unitPrice = 100m } }, paidAmount = 0m, paymentMode = "cash" };

        // "block": even the owner can't cross it.
        (await shop.PutJsonAsync($"/api/v1/customers/{customer}/credit-limit", new { creditLimit = 100m, mode = "block" })).EnsureSuccessStatusCode();
        var refused = await shop.PostJsonAsync("/api/v1/bills", Bill());
        Assert.Equal(HttpStatusCode.BadRequest, refused.StatusCode);
        Assert.Contains("stop every bill", await refused.Content.ReadAsStringAsync());

        // "warn": it goes through.
        (await shop.PutJsonAsync($"/api/v1/customers/{customer}/credit-limit", new { creditLimit = 100m, mode = "warn" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/bills", Bill())).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync($"/api/v1/customers/{customer}/credit-limit", new { creditLimit = 100m, mode = "maybe" })).StatusCode);
    }
}
