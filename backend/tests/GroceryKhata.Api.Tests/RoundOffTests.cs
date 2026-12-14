using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

[Collection(ApiCollection.Name)]
public sealed class RoundOffTests(ApiFactory api)
{
    [Fact]
    public async Task A_bill_rounded_to_the_rupee_keeps_the_books_explained_and_a_wrong_round_off_is_refused()
    {
        var (shop, _) = await api.SignUpAsync("Round Off Store");
        var soap = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = soap, name = "Soap", unit = "piece", sellingPrice = 33.40m, costPrice = 30m, openingStock = 10m })).EnsureSuccessStatusCode();

        // 3 × 33.40 = 100.20, rounded down to 100.
        var bill = await (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), paidAmount = 100m, paymentMode = "cash", roundOff = -0.20m,
            lines = new[] { new { productId = soap, quantity = 3m, unitPrice = 33.40m } } })).ReadAsync<BillDto>();
        Assert.Equal((100m, -0.20m), (bill.Total, bill.RoundOff));

        // A round-off that doesn't make a whole rupee, or is more than 50 paise, is refused.
        Assert.Equal(System.Net.HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), paidAmount = 0m, paymentMode = "cash", roundOff = -0.10m,
            lines = new[] { new { productId = soap, quantity = 3m, unitPrice = 33.40m } } })).StatusCode);
        Assert.Equal(System.Net.HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), paidAmount = 0m, paymentMode = "cash", roundOff = 0.80m,
            lines = new[] { new { productId = soap, quantity = 3m, unitPrice = 33.40m } } })).StatusCode);

        var sheet = await shop.GetJsonAsync<BalanceSheetDto>("/api/v1/reports/balance-sheet");
        Assert.Equal(100m, sheet.Cash);
        Assert.Equal(0m, sheet.CapitalSplit!.Unexplained);
    }
}
