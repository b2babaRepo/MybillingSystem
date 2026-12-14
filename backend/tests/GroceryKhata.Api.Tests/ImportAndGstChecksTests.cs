using System.Net;
using System.Net.Http.Json;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>
/// From the VedBill review: item import takes GST, HSN, barcode and MRP (a wrong check digit or a price above MRP is
/// refused, a barcode already used is left off), and the GST month flags a 12% line billed after the Sep 2025 reform.
/// </summary>
[Collection(ApiCollection.Name)]
public sealed class ImportAndGstChecksTests(ApiFactory api)
{
    [Fact]
    public async Task Import_takes_tax_fields_and_month_flags_old_slab()
    {
        var (shop, _) = await api.SignUpAsync("Import Kirana");
        object Row(string name, string? barcode, decimal price, decimal? mrp, decimal gst = 5m, string hsn = "2501") =>
            new { name, unit = "piece", sellingPrice = price, costPrice = 20m, category = (string?)null, openingStock = 10m, reorderLevel = (decimal?)null, gstRate = gst, hsnCode = hsn, barcode, mrp };

        (await shop.PostJsonAsync("/api/v1/products/import", new { rows = new[] { Row("Tata Salt 1kg", "8901234567890", 28m, 30m), Row("Namkeen", "8901234567890", 40m, null, 12m, "2106") } })).EnsureSuccessStatusCode();
        var items = await shop.GetJsonAsync<List<ProductDto>>("/api/v1/products");
        var salt = items.Single(p => p.Name == "Tata Salt 1kg");
        Assert.Equal(("8901234567890", 30m, 5m, "2501"), (salt.Barcode, salt.Mrp, salt.GstRate, salt.HsnCode));
        Assert.Null(items.Single(p => p.Name == "Namkeen").Barcode);

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/products/import", new { rows = new[] { Row("Bad code", "8901234567897", 10m, null) } })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/products/import", new { rows = new[] { Row("Above MRP", null, 35m, 30m) } })).StatusCode);

        var settings = await shop.GetJsonAsync<GroceryKhata.Api.Shops.ShopSettingsDto>("/api/v1/shop");
        await shop.PutAsJsonAsync("/api/v1/shop", settings with { Gstin = "27AAPFU0939F1ZV" });
        var namkeen = items.Single(p => p.Name == "Namkeen");
        (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), paidAmount = 40m, lines = new[] { new { productId = namkeen.Id, quantity = 1m, unitPrice = 40m } } })).EnsureSuccessStatusCode();
        var month = await shop.GetJsonAsync<GstMonthDto>("/api/v1/gst/month");
        Assert.Contains(month.Checks, c => c.Code == "oldSlab" && c.Count == 1);
        Assert.DoesNotContain(month.Checks, c => c.Code is "badInvoiceNo" or "wrongTaxType" or "taxMath");
    }
}
