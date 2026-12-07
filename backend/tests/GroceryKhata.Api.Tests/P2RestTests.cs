using System.Net;
using System.Text.Json;

namespace GroceryKhata.Api.Tests;

[Collection(ApiCollection.Name)]
public sealed class P2RestTests(ApiFactory api)
{
    [Fact]
    public async Task Reorder_fills_to_the_max_level_profit_today_counts_costed_lines_and_narcotics_keep_an_ndps_page()
    {
        var (shop, _) = await api.SignUpAsync("P2 Store");
        var item = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = item, name = "Tramadol 50 (test)", unit = "strip", sellingPrice = 50m, costPrice = 30m, openingStock = 12m, reorderLevel = 10m, maxStock = 40m, narcotic = true })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = item, quantity = 4m, unitPrice = 50m } }, paidAmount = 200m, paymentMode = "cash" })).EnsureSuccessStatusCode();

        // 8 left, below the level of 10: order up to the max of 40.
        var line = (await shop.GetJsonAsync<JsonElement>("/api/v1/pharmacy/reorder?days=15")).EnumerateArray().SelectMany(g => g.GetProperty("lines").EnumerateArray()).Single(l => l.GetProperty("productId").GetGuid() == item);
        Assert.Equal(32m, line.GetProperty("suggested").GetDecimal());

        var profit = await shop.GetJsonAsync<JsonElement>("/api/v1/dashboard/profit-today");
        Assert.Equal(200m, profit.GetProperty("sales").GetDecimal());
        Assert.Equal(80m, profit.GetProperty("profit").GetDecimal());

        var page = (await shop.GetJsonAsync<JsonElement>("/api/v1/pharmacy/ndps-register")).EnumerateArray().Single();
        Assert.Equal(8m, page.GetProperty("rows").EnumerateArray().Last().GetProperty("balance").GetDecimal());
        Assert.Empty((await shop.GetJsonAsync<JsonElement>("/api/v1/pharmacy/x-register")).EnumerateArray());
    }

    [Fact]
    public async Task A_bill_gives_e_way_and_e_invoice_json_and_e_invoice_needs_a_registered_buyer()
    {
        var (shop, _) = await api.SignUpGstAsync("Eway Store");
        var item = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = item, name = "Saline", unit = "piece", sellingPrice = 112m, gstRate = 12m, hsnCode = "3004", openingStock = 100m })).EnsureSuccessStatusCode();
        var buyer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = buyer, name = "City Hospital" })).EnsureSuccessStatusCode();
        (await shop.PutJsonAsync($"/api/v1/customers/{buyer}/gstin", new { gstin = "08AAPFU0939F1ZV" })).EnsureSuccessStatusCode();
        var b2b = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/bills", new { id = b2b, customerId = buyer, lines = new[] { new { productId = item, quantity = 10m, unitPrice = 112m } }, paidAmount = 1120m, paymentMode = "upi" })).EnsureSuccessStatusCode();

        var eway = (await shop.GetJsonAsync<JsonElement>($"/api/v1/bills/{b2b}/eway.json")).GetProperty("file").GetProperty("billLists")[0];
        Assert.Equal("08AAPFU0939F1ZV", eway.GetProperty("toGstin").GetString());
        Assert.Equal(8, eway.GetProperty("toStateCode").GetInt32());
        Assert.Matches(@"^\d\d/\d\d/\d{4}$", eway.GetProperty("docDate").GetString());
        Assert.Equal(120m, eway.GetProperty("igstValue").GetDecimal());

        var inv = (await shop.GetJsonAsync<JsonElement>($"/api/v1/bills/{b2b}/einvoice.json")).GetProperty("file");
        Assert.Equal("1.1", inv.GetProperty("Version").GetString());
        Assert.Equal(1000m, inv.GetProperty("ValDtls").GetProperty("AssVal").GetDecimal());
        Assert.Equal(1120m, inv.GetProperty("ValDtls").GetProperty("TotInvVal").GetDecimal());

        var walkIn = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/bills", new { id = walkIn, lines = new[] { new { productId = item, quantity = 1m, unitPrice = 112m } }, paidAmount = 112m, paymentMode = "cash" })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.GetAsync($"/api/v1/bills/{walkIn}/einvoice.json")).StatusCode);
    }
}
