using System.Net.Http.Json;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>
/// The four entries that broke VedBill's books (VedBill review, Dec 2026): a GST sale with a line discount, part paid;
/// a credit note for goods back; a purchase from another state on credit; and part of it paid. Afterwards the trial
/// balance must agree, the capital story must leave nothing unexplained, and cash, udhaar and supplier dues must be
/// exactly what the four entries say.
/// </summary>
[Collection(ApiCollection.Name)]
public sealed class BooksFourEntryTests(ApiFactory api)
{
    [Fact]
    public async Task Four_entries_leave_the_books_balanced_and_explained()
    {
        var (shop, _) = await api.SignUpAsync("Four Entry Kirana");
        var settings = await shop.GetJsonAsync<GroceryKhata.Api.Shops.ShopSettingsDto>("/api/v1/shop");
        await shop.PutAsJsonAsync("/api/v1/shop", settings with { Gstin = "27AAPFU0939F1ZV" });
        var butter = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = butter, name = "Butter 500 g", unit = "piece", sellingPrice = 275m, costPrice = 200m, gstRate = 5m, hsnCode = "0405", openingStock = 10m })).EnsureSuccessStatusCode();
        var customer = await KhataTests.CreateCustomerAsync(shop, "Gupta");

        // 1. Sale: 3 butters at a cut price of 247.55 (paise in the total), ₹300 paid in cash, the rest on khata.
        var bill = await (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), customerId = customer, paidAmount = 300m, paymentMode = "cash",
            lines = new[] { new { productId = butter, quantity = 3m, unitPrice = 247.55m } } })).ReadAsync<BillDto>();

        // 2. Credit note: 1 butter back on that bill.
        var note = await (await shop.PostJsonAsync($"/api/v1/bills/{bill.Id}/credit-notes", new { id = Guid.CreateVersion7(), reason = "Damaged", lines = new[] { new { lineNo = 1, quantity = 1m } } })).ReadAsync<CreditNoteDto>();

        // 3. Purchase: 10 butters at 200 + 5% from a supplier in another state, on credit.
        var supplier = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/suppliers", new { id = supplier, name = "Amul Agency", gstin = "24AAACG1234F1ZA" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/suppliers/purchases", new { id = Guid.CreateVersion7(), supplierId = supplier, paidAmount = 0m, supplierBillNo = "AA-17",
            lines = new[] { new { productId = butter, quantity = 10m, unitCost = 200m, gstRate = 5m } } })).EnsureSuccessStatusCode();

        // 4. Payment out: ₹1,500 of it in cash.
        (await shop.PostJsonAsync($"/api/v1/suppliers/{supplier}/pay", new { id = Guid.CreateVersion7(), amount = 1500m, paymentMode = "cash" })).EnsureSuccessStatusCode();

        var sheet = await shop.GetJsonAsync<BalanceSheetDto>("/api/v1/reports/balance-sheet");
        var trial = await shop.GetJsonAsync<TrialBalanceDto>("/api/v1/reports/trial-balance");
        var split = sheet.CapitalSplit!;
        var report = $"bill {bill.Total} note {note.Total} | cash {sheet.Cash} stock {sheet.Stock} owe {sheet.CustomersOwe} owed {sheet.SuppliersOwed} gst {sheet.GstToPay} capital {sheet.Capital} | "
            + $"split opening {split.Opening} started {split.StartedWith} profit {split.Profit} unexplained {split.Unexplained} | trial {trial.TotalDebit}/{trial.TotalCredit} | "
            + string.Join("; ", trial.Lines.Select(l => $"{l.Key} {l.Debit}/{l.Credit}"));

        Assert.True(trial.TotalDebit == trial.TotalCredit, "Trial balance off: " + report);
        Assert.True(split.Unexplained == 0m, "Capital not explained: " + report);
        Assert.True(sheet.Cash == 300m - 1500m, "Cash wrong: " + report);
        Assert.True(sheet.CustomersOwe == bill.Total - 300m - note.Total, "Udhaar wrong: " + report);
        Assert.True(sheet.SuppliersOwed == 2100m - 1500m, "Supplier due wrong: " + report);
        Assert.True(sheet.Stock == (10m - 3m + 1m + 10m) * 200m, "Stock wrong: " + report);
        Assert.Equal(sheet.TotalAssets - sheet.TotalLiabilities, sheet.Capital);
    }
}
