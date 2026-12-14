using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using System.Net;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

[Collection(ApiCollection.Name)]
public sealed class ItemMergeTests(ApiFactory api)
{
    [Fact]
    public async Task Merging_a_duplicate_item_adds_its_stock_moves_its_bills_and_keeps_its_barcode()
    {
        var (shop, _) = await api.SignUpAsync("Item Merge Store");
        var salt = Guid.CreateVersion7();
        var saltAgain = Guid.CreateVersion7();
        var oil = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = salt, name = "Tata Salt 1kg", unit = "piece", sellingPrice = 28m, costPrice = 24m, openingStock = 10m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = saltAgain, name = "TATA SALT 1 KG", unit = "piece", sellingPrice = 28m, openingStock = 5m, barcode = "8901234567890", hsnCode = "2501" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = oil, name = "Mustard oil", unit = "litre", sellingPrice = 180m, openingStock = 3m })).EnsureSuccessStatusCode();
        var bill = await (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), paidAmount = 56m, paymentMode = "cash",
            lines = new[] { new { productId = saltAgain, quantity = 2m, unitPrice = 28m } } })).ReadAsync<BillDto>();

        // Not without MERGE, not into itself, not across units.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/products/{saltAgain}/merge", new { intoId = salt, confirm = "merge" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/products/{salt}/merge", new { intoId = salt, confirm = "MERGE" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/products/{oil}/merge", new { intoId = salt, confirm = "MERGE" })).StatusCode);

        (await shop.PostJsonAsync($"/api/v1/products/{saltAgain}/merge", new { intoId = salt, confirm = "MERGE" })).EnsureSuccessStatusCode();

        var kept = await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{salt}");
        Assert.Equal(10m + 5m - 2m, kept.Stock);
        Assert.Equal("2501", kept.HsnCode);
        Assert.Equal(salt, (await shop.GetJsonAsync<BillView>($"/api/v1/bills/{bill.Id}")).Bill.Lines.Single().ProductId);
        Assert.Equal(HttpStatusCode.NotFound, (await shop.GetAsync($"/api/v1/products/{saltAgain}")).StatusCode);

        // The duplicate's barcode now finds the item kept.
        Assert.Contains("8901234567890", kept.ExtraBarcodes ?? []);
    }
}
