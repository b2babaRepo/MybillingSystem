using System.Net;
using System.Text.Json;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

[Collection(ApiCollection.Name)]
public sealed class PurchaseCsvTests(ApiFactory api)
{
    [Theory]
    [InlineData("03/27", "2027-03")]
    [InlineData("3-2027", "2027-03")]
    [InlineData("MAR-27", "2027-03")]
    [InlineData("Mar 2027", "2027-03")]
    [InlineData("2027-03", "2027-03")]
    [InlineData("31/03/2027", "2027-03")]
    [InlineData("0327", "2027-03")]
    [InlineData("13/27", null)]
    [InlineData("soon", null)]
    public void Expiry_reads_the_ways_distributors_print_it(string text, string? month) => Assert.Equal(month, PurchaseCsv.Expiry(text));

    [Fact]
    public void The_header_is_found_below_the_distributors_address_and_totals_are_skipped()
    {
        const string csv = """
            SHIV PHARMA DISTRIBUTORS,,,
            Station Road Jaipur,,,
            Invoice No: SP/2026/118,,,
            Sr,Item Name,Pack,Batch No,Exp,Qty,Free,MRP,PTR,Disc %,GST %,Amount
            1,"DOLO-650 TAB 15'S",15,DL5521,08/27,20,2,33.6,24.00,5,12,456.00
            2,CALPOL 500,10,CP77,MAR-28,10,,15.0,10.50,,12,105.00
            ,,,,,,,,,,Total,561.00
            """;
        var guess = PurchaseCsv.Parse(csv);
        Assert.Equal("SP/2026/118", guess.BillNo);
        Assert.Equal(2, guess.Lines.Count);
        var dolo = guess.Lines[0];
        Assert.Equal("DOLO-650 TAB 15'S", dolo.Name);
        Assert.Equal("DL5521", dolo.BatchNo);
        Assert.Equal("2027-08", dolo.ExpiryMonth);
        Assert.Equal(20m, dolo.Quantity);
        Assert.Equal(2m, dolo.FreeQuantity);
        Assert.Equal(24m, dolo.Rate);
        Assert.Equal(33.6m, dolo.Mrp);
        Assert.Equal(5m, dolo.DiscountPercent);
        Assert.Equal(12m, dolo.GstRate);
        Assert.Equal("2028-03", guess.Lines[1].ExpiryMonth);
    }

    [Fact]
    public async Task A_distributors_csv_becomes_a_draft_and_their_names_are_remembered()
    {
        var (shop, _) = await api.SignUpAsync("CSV Store");
        var dolo = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = dolo, name = "Paracetamol 650 (house)", unit = "strip", sellingPrice = 30m })).EnsureSuccessStatusCode();
        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Shiv Pharma" })).EnsureSuccessStatusCode();
        var csv = "Item Name;Batch;Expiry;Qty;Rate;MRP\nDOLO-650 TAB 15'S;DL1;08/27;20;24;33.6\n";

        // The distributor's name doesn't look like the shop's: no match yet.
        var first = await (await shop.PostJsonAsync($"/api/v1/suppliers/{supplier}/purchases/csv", new { text = csv })).ReadAsync<JsonElement>();
        var line = first.GetProperty("lines")[0];
        Assert.Equal(JsonValueKind.Null, line.GetProperty("productId").ValueKind);
        Assert.Contains("noMatch", line.GetProperty("problems").EnumerateArray().Select(p => p.GetString()));

        // The owner picks it once; next time it matches, even typed a little differently.
        Assert.Equal(HttpStatusCode.NoContent, (await shop.PostJsonAsync($"/api/v1/suppliers/{supplier}/item-names", new { picks = new[] { new { name = "DOLO-650 TAB 15'S", productId = dolo } } })).StatusCode);
        var again = await (await shop.PostJsonAsync($"/api/v1/suppliers/{supplier}/purchases/csv", new { text = csv.Replace("DOLO-650 TAB 15'S", "Dolo 650 Tab 15s") })).ReadAsync<JsonElement>();
        Assert.Equal(dolo, again.GetProperty("lines")[0].GetProperty("productId").GetGuid());

        // A file with no header row is refused with a reason.
        var junk = await shop.PostJsonAsync($"/api/v1/suppliers/{supplier}/purchases/csv", new { text = "hello\nworld" });
        Assert.Equal(HttpStatusCode.BadRequest, junk.StatusCode);
    }

    [Fact]
    public async Task A_saved_bill_gives_back_its_lines_with_batches_to_correct_it_after_cancelling()
    {
        var (shop, _) = await api.SignUpAsync("Correct Bill Store");
        var med = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = med, name = "Azee 500", unit = "strip", sellingPrice = 120m })).EnsureSuccessStatusCode();
        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Shiv Pharma" })).EnsureSuccessStatusCode();
        var expiry = DateTime.UtcNow.AddYears(1).ToString("yyyy-MM");
        var bill = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new { id = bill, supplierId = supplier, billNo = "SP/9", paidAmount = 0m, lines = new[] { new { productId = med, quantity = 10m, unitCost = 80m, batchNo = "AZ1", expiryMonth = expiry, mrp = 130m, gstRate = 12m } } })).EnsureSuccessStatusCode();

        var line = (await shop.GetJsonAsync<JsonElement>($"/api/v1/suppliers/purchases/{bill}")).GetProperty("lines")[0];
        Assert.Equal(med, line.GetProperty("productId").GetGuid());
        Assert.Equal("AZ1", line.GetProperty("batchNo").GetString());
        Assert.Equal(expiry, line.GetProperty("expiryMonth").GetString());
        Assert.Equal(130m, line.GetProperty("mrp").GetDecimal());

        // Cancelled while all its goods are here, then entered again corrected (8 strips, not 10).
        (await shop.PostJsonAsync($"/api/v1/suppliers/purchases/{bill}/cancel", new { })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new { id = Guid.CreateVersion7(), supplierId = supplier, billNo = "SP/9", paidAmount = 0m, lines = new[] { new { productId = med, quantity = 8m, unitCost = 80m, batchNo = "AZ1", expiryMonth = expiry, mrp = 130m, gstRate = 12m } } })).EnsureSuccessStatusCode();
        Assert.Equal(8m, (await shop.GetJsonAsync<JsonElement>($"/api/v1/products/{med}")).GetProperty("stock").GetDecimal());
    }
}
