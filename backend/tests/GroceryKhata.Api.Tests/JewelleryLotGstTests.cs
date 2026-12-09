using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>A jewellery supplier lot is a supplier bill in the GST reports: input credit, purchase register, Tally, GSTR-2B.</summary>
[Collection(ApiCollection.Name)]
public sealed class JewelleryLotGstTests(ApiFactory api)
{
    [Fact]
    public async Task Lot_GST_is_input_credit_in_the_GST_month_register_Tally_export_and_GSTR_2B_match()
    {
        var (shop, _) = await api.SignUpGstAsync("Lot GST Jewellers");
        var registered = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = registered, name = "Zaveri Bazar Chains", gstin = "27AAPFU0939F1ZV" })).EnsureSuccessStatusCode();
        var unregistered = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = unregistered, name = "Local Karigar" })).EnsureSuccessStatusCode();

        async Task LotAsync(Guid supplierId, string billNo, decimal cost) =>
            (await shop.PostJsonAsync("/api/v1/jewellery/lots", new
            {
                id = Guid.CreateVersion7(), supplierId, billNo, metal = "gold", purity = 916, gross = 10m, cost,
                pieces = new[] { new { name = "Chain", metal = "gold", purity = 916, gross = 10m, makingType = "per_gram", makingValue = 450m } },
            })).EnsureSuccessStatusCode();
        await LotAsync(registered, "ZB/77", 100_000m);   // 3% GST: ₹3,000 input credit
        await LotAsync(unregistered, "LK-5", 50_000m);   // no GSTIN: its ₹1,500 GST stays in cost

        var before = await shop.GetJsonAsync<GstMonthDto>("/api/v1/gst/month");
        Assert.Equal(2, before.PurchaseBills);
        Assert.Equal(150_000m, before.InputTaxable);
        Assert.Equal(3_000m, before.InputGst);

        // The purchase register: the registered lot split into CGST and SGST, claimable; the other not.
        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var month = $"{today.Year:D4}-{today.Month:D2}";
        var register = await (await shop.GetAsync($"/api/v1/suppliers/register?month={month}")).Content.ReadAsStringAsync();
        var zb = register.Split('\n').Single(l => l.Contains("ZB/77"));
        Assert.Contains("27AAPFU0939F1ZV,Maharashtra,3.00,100000.00,1500.00,1500.00,0.00,Yes", zb);
        Assert.Contains(",No,", register.Split('\n').Single(l => l.Contains("LK-5")));

        // The Tally export: a Purchase voucher for the lot, with input CGST and SGST.
        var zip = await (await shop.GetAsync($"/api/v1/gst/export.zip?month={month}")).Content.ReadAsByteArrayAsync();
        using var archive = new System.IO.Compression.ZipArchive(new MemoryStream(zip));
        using var reader = new StreamReader(archive.GetEntry("2-vouchers.xml")!.Open());
        var vouchers = await reader.ReadToEndAsync();
        Assert.Contains("<REFERENCE>ZB/77</REFERENCE>", vouchers);
        Assert.Contains("<REFERENCE>LK-5</REFERENCE>", vouchers);

        // GSTR-2B: the supplier filed the lot's invoice, so its credit is matched.
        object Inv(string inum, decimal val, decimal tax) => new { inum, dt = today.ToString("dd-MM-yyyy"), val, txval = val - tax, igst = 0m, cgst = tax / 2, sgst = tax / 2, cess = 0m };
        var file = new { data = new { rtnprd = $"{today.Month:00}{today.Year}", docdata = new { b2b = new object[] { new { ctin = "27AAPFU0939F1ZV", trdnm = "ZAVERI", inv = new[] { Inv("ZB-77", 103_000m, 3_000m) } } } } } };
        var match = await (await shop.PostJsonAsync("/api/v1/gst/gstr2b/match", file)).ReadAsync<Gstr2bMatchDto>();
        Assert.Equal((1, 0, 0, 0), (match.Matched, match.Mismatch, match.NotInBooks, match.NotFiled));
        Assert.Equal(3_000m, match.MatchedTax);
    }
}
