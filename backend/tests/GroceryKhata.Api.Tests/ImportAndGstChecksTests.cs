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

    [Fact]
    public async Task Import_keeps_the_details_a_backup_carries()
    {
        var (shop, _) = await api.SignUpAsync("Restore Kirana");
        var row = new
        {
            name = "Rice 1 kg Premium", unit = "packet", sellingPrice = 110m, openingStock = 6m, styleName = "Rice", size = "1 kg", colour = "Premium", barcode = "8901234567890",
            mrp = 120m, manufacturer = "Annapurna", salt = "Paracetamol 500 mg", rack = "A3", ptr = 90.5m, maxStock = 40m, narcotic = true, sizeLabel = "Pack Weight", colourLabel = "Grade",
        };
        (await shop.PostJsonAsync("/api/v1/products/import", new { rows = new[] { row } })).EnsureSuccessStatusCode();

        var item = Assert.Single(await shop.GetJsonAsync<List<ProductDto>>("/api/v1/products"));
        Assert.Equal(("Rice", "1 kg", "Premium", "8901234567890", 120m, 6m), (item.StyleName, item.Size, item.Colour, item.Barcode, item.Mrp, item.Stock));
        Assert.Equal(("Annapurna", "Paracetamol 500 mg", "A3", 90.5m, 40m, true), (item.Manufacturer, item.Salt, item.Rack, item.Ptr, item.MaxStock, item.Narcotic));
        Assert.Equal(("Pack Weight", "Grade"), (item.SizeLabel, item.ColourLabel));

        // The backup file itself has them under the names the restore reads.
        var saved = System.Text.Json.JsonDocument.Parse(await shop.GetStringAsync("/api/v1/shop/export")).RootElement.GetProperty("products")[0];
        Assert.Equal(("Premium", "8901234567890", 120m, "Annapurna"), (saved.GetProperty("colour").GetString(), saved.GetProperty("barcode").GetString(), saved.GetProperty("mrp").GetDecimal(), saved.GetProperty("manufacturer").GetString()));
    }

    [Fact]
    public async Task A_style_shares_the_names_of_its_variant_types()
    {
        var (shop, _) = await api.SignUpAsync("Variant Kirana");
        async Task<ProductDto> Add(string name, string? style, string size, string? sizeLabel = null, string? colourLabel = null)
        {
            var id = Guid.CreateVersion7();
            (await shop.PostJsonAsync("/api/v1/products", new { id, name, unit = "packet", sellingPrice = 100m, styleName = style, size, sizeLabel, colourLabel })).EnsureSuccessStatusCode();
            return await Get(id);
        }

        async Task<ProductDto> Get(Guid id) => (await shop.GetJsonAsync<List<ProductDto>>("/api/v1/products")).Single(p => p.Id == id);
        static (string?, string?) Names(ProductDto p) => (p.SizeLabel, p.ColourLabel);

        var one = await Add("Rice 1 kg", "Rice", "1 kg", "Pack Weight", "Grade");
        var five = await Add("Rice 5 kg", "Rice", "5 kg");
        var shirt = await Add("Shirt M", "Shirt", "M");
        Assert.Equal(("Pack Weight", "Grade"), Names(five));
        Assert.Equal((null, null), Names(shirt));

        // Renaming on one item renames the whole style; an edit that doesn't send the names (an older app) keeps them.
        object Edit(object? extra, string? styleName = null) => new { name = "Rice 5 kg", unit = "packet", sellingPrice = 100m, styleName, sizeLabel = extra };
        (await shop.PutJsonAsync($"/api/v1/products/{five.Id}", Edit("Pack"))).EnsureSuccessStatusCode();
        Assert.Equal(("Pack", "Grade"), Names(await Get(one.Id)));
        (await shop.PutJsonAsync($"/api/v1/products/{five.Id}", Edit(null))).EnsureSuccessStatusCode();
        Assert.Equal(("Pack", "Grade"), Names(await Get(five.Id)));

        // An item joining later takes the style's names; an empty name goes back to the plain one, for all of them.
        var loose = await Add("Rice 10 kg", null, "10 kg");
        (await shop.PutJsonAsync($"/api/v1/products/{loose.Id}", new { name = "Rice 10 kg", unit = "packet", sellingPrice = 900m, styleName = "Rice" })).EnsureSuccessStatusCode();
        Assert.Equal(("Pack", "Grade"), Names(await Get(loose.Id)));
        (await shop.PutJsonAsync($"/api/v1/products/{one.Id}", new { name = "Rice 1 kg", unit = "packet", sellingPrice = 100m, sizeLabel = "" })).EnsureSuccessStatusCode();
        Assert.Equal((null, "Grade"), Names(await Get(loose.Id)));
        Assert.Equal((null, null), Names(await Get(shirt.Id)));
    }
}
