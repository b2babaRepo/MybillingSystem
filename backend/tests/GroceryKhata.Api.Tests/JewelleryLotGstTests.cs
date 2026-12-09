using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>A jewellery supplier lot is a supplier bill in the GST reports (input credit, purchase register, Tally, GSTR-2B) and in profit and loss.</summary>
[Collection(ApiCollection.Name)]
public sealed class JewelleryLotGstTests(ApiFactory api)
{
    [Fact]
    public async Task Lot_GST_is_input_credit_in_the_GST_month_register_Tally_export_and_GSTR_2B_match_and_the_lot_is_a_supplier_bill_in_profit_and_loss()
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

        // Profit and loss: both lots are supplier bills for the year, at cost plus GST.
        var pnl = await shop.GetJsonAsync<ProfitLossReport>("/api/v1/reports/pnl");
        Assert.Equal(103_000m + 51_500m, pnl.Purchases);
    }

    [Fact]
    public async Task Jewellery_tags_in_the_shop_are_closing_stock_at_their_cost_and_sold_ones_are_not()
    {
        var (shop, _) = await api.SignUpGstAsync("Closing Stock Jewellers");
        (await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = 14_000m } } })).EnsureSuccessStatusCode();
        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Kolkata Bangles" })).EnsureSuccessStatusCode();
        var lot = await (await shop.PostJsonAsync("/api/v1/jewellery/lots", new
        {
            id = Guid.CreateVersion7(), supplierId = supplier, billNo = "KB/1", metal = "gold", purity = 916, gross = 12m, cost = 70_000m,
            pieces = new[] { new { name = "Bangle 1", metal = "gold", purity = 916, gross = 6m, makingType = "per_gram", makingValue = 450m }, new { name = "Bangle 2", metal = "gold", purity = 916, gross = 6m, makingType = "per_gram", makingValue = 450m } },
        })).ReadAsync<JewelleryLotDto>();
        (await shop.PostJsonAsync("/api/v1/jewellery/pieces", new { name = "Old stock ring", metal = "gold", purity = 916, gross = 3m })).EnsureSuccessStatusCode();

        var before = await shop.GetJsonAsync<ProfitLossReport>("/api/v1/reports/pnl");
        Assert.Equal((0m, 70_000m, 1), (before.OpeningStock, before.ClosingStock, before.ItemsWithoutCost));

        // Sell one bangle: only the other is left at its ₹35,000.
        var body = new { lines = new[] { new { pieceId = lot.Pieces[0].Id } } };
        var quote = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", body)).ReadAsync<JewelleryQuoteDto>();
        (await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), body.lines, moneyPaid = quote.ToPay, mode = "upi" })).EnsureSuccessStatusCode();
        var after = await shop.GetJsonAsync<ProfitLossReport>("/api/v1/reports/pnl");
        Assert.Equal((35_000m, 1), (after.ClosingStock, after.ItemsWithoutCost));
    }
}
