using System.Net;
using System.Net.Http.Json;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>GSTR-2B from the GST portal against the shop's supplier bills: matched, amounts differ, not filed, not entered.</summary>
[Collection(ApiCollection.Name)]
public sealed class Gstr2bMatchTests(ApiFactory api)
{
    [Fact]
    public void Invoice_numbers_match_however_the_supplier_wrote_them()
    {
        Assert.Equal(Gstr2bMatch.Key("INV/0012"), Gstr2bMatch.Key("inv-12"));
        Assert.Equal(Gstr2bMatch.Key("771"), Gstr2bMatch.Key("0771"));
        Assert.NotEqual(Gstr2bMatch.Key("INV/12"), Gstr2bMatch.Key("INV/13"));
    }

    [Fact]
    public async Task Each_supplier_invoice_is_matched_and_credit_at_risk_is_shown()
    {
        var (shop, _) = await api.SignUpAsync("Kores Point");
        var item = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = item, name = "Note counter", unit = "piece", sellingPrice = 15_000m })).EnsureSuccessStatusCode();
        var kores = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = kores, name = "Kores India", gstin = "08ABCDE1234F1Z0" })).EnsureSuccessStatusCode();
        var maxsell = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = maxsell, name = "Maxsell", gstin = "27AAPFU0939F1ZV" })).EnsureSuccessStatusCode();

        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        async Task Buy(Guid supplier, string billNo, decimal cost) =>
            (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new { id = Guid.CreateVersion7(), supplierId = supplier, billNo, paidAmount = 0m, billDate = today,
                lines = new[] { new { productId = item, quantity = 1m, unitCost = cost, gstRate = 18m } } })).EnsureSuccessStatusCode();
        await Buy(kores, "KI/0012", 10_000m);   // filed the same: matched
        await Buy(kores, "KI/0013", 10_000m);   // filed with a different amount
        await Buy(maxsell, "MX-55", 8_000m);    // not filed by the supplier

        var period = $"{today.Month:00}{today.Year}";
        object Inv(string inum, decimal val, decimal tax) => new { inum, dt = today.ToString("dd-MM-yyyy"), val, txval = val - tax, igst = 0m, cgst = tax / 2, sgst = tax / 2, cess = 0m };
        var file = new
        {
            data = new
            {
                rtnprd = period,
                docdata = new
                {
                    b2b = new object[]
                    {
                        new { ctin = "08ABCDE1234F1Z0", trdnm = "KORES INDIA", inv = new[] { Inv("ki-12", 11_800m, 1_800m), Inv("KI/13", 9_000m, 1_372.88m), Inv("KI/99", 5_900m, 900m) } },
                    },
                },
            },
        };

        var result = await (await shop.PostJsonAsync("/api/v1/gst/gstr2b/match", file)).ReadAsync<Gstr2bMatchDto>();
        Assert.Equal(period, result.Period);
        Assert.Equal((1, 1, 1, 1), (result.Matched, result.Mismatch, result.NotInBooks, result.NotFiled));
        Assert.Equal(MatchState.Matched, result.Rows.Single(r => r.InvoiceNo == "ki-12").State);
        Assert.Equal(MatchState.NotFiled, result.Rows.Single(r => r.InvoiceNo == "MX-55").State);
        Assert.Equal(1_800m, result.MatchedTax);

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/gst/gstr2b/match", new { hello = "world" })).StatusCode);
    }
}
