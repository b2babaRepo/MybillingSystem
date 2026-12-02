using System.Net;
using System.Net.Http.Json;
using GroceryKhata.Api.Catalogue;

namespace GroceryKhata.Api.Tests;

/// <summary>Serial numbers entered on the supplier's bill: each unit knows who it was bought from and on which bill.</summary>
[Collection(ApiCollection.Name)]
public sealed class PurchaseSerialTests(ApiFactory api)
{
    [Fact]
    public async Task Serials_on_the_purchase_bill_keep_the_supplier_and_bill_and_go_when_the_bill_is_cancelled()
    {
        var (shop, _) = await api.SignUpAsync("Bank-tech Systems");
        var counter = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = counter, name = "Note counting machine", unit = "piece", sellingPrice = 18_000m, tracksSerials = true, warrantyMonths = 12 })).EnsureSuccessStatusCode();
        var plain = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = plain, name = "Feed roller", unit = "piece", sellingPrice = 400m })).EnsureSuccessStatusCode();
        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Maxsell Distributors" })).EnsureSuccessStatusCode();

        object Bill(Guid id, object line) => new { id, supplierId = supplier, billNo = "MX/771", paidAmount = 0m, lines = new[] { line } };

        // More serials than units, the same one twice, or serials on an item that doesn't keep them: refused.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/suppliers/purchases", Bill(Guid.CreateVersion7(), new { productId = counter, quantity = 1m, unitCost = 12_000m, serials = new[] { "KR1", "KR2" } }))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/suppliers/purchases", Bill(Guid.CreateVersion7(), new { productId = counter, quantity = 2m, unitCost = 12_000m, serials = new[] { "KR1", "kr 1" } }))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/suppliers/purchases", Bill(Guid.CreateVersion7(), new { productId = plain, quantity = 1m, unitCost = 150m, serials = new[] { "R1" } }))).StatusCode);

        var purchase = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", Bill(purchase, new { productId = counter, quantity = 2m, unitCost = 12_000m, serials = new[] { "kr24a 10031", "KR24A10032" } }))).EnsureSuccessStatusCode();

        var serials = await shop.GetJsonAsync<List<SerialDto>>($"/api/v1/serials?productId={counter}");
        Assert.Equal(["KR24A10031", "KR24A10032"], serials.Select(s => s.SerialNo).Order());
        Assert.All(serials, s => Assert.Equal((SerialStatus.InStock, "Maxsell Distributors", "MX/771", (Guid?)purchase), (s.Status, s.SupplierName, s.PurchaseBillNo, s.PurchaseId)));

        // A serial already in the records can't come in again on another bill.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/suppliers/purchases", Bill(Guid.CreateVersion7(), new { productId = counter, quantity = 1m, unitCost = 12_000m, serials = new[] { "KR24A10031" } }))).StatusCode);

        // Cancelling the bill takes its unsold units' serials with it.
        (await shop.PostJsonAsync($"/api/v1/suppliers/purchases/{purchase}/cancel", new { })).EnsureSuccessStatusCode();
        Assert.Empty(await shop.GetJsonAsync<List<SerialDto>>($"/api/v1/serials?productId={counter}"));
    }
}
