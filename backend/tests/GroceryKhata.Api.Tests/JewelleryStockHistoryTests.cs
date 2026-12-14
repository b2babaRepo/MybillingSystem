using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>Whether a jewellery tag was in the shop at a past moment, from its sales and take-backs.</summary>
[Collection(ApiCollection.Name)]
public sealed class JewelleryStockHistoryTests(ApiFactory api)
{
    private static readonly DateTimeOffset Made = new(2026, 4, 1, 6, 0, 0, TimeSpan.Zero);
    private static DateTimeOffset Day(int n) => Made.AddDays(n);

    [Fact]
    public void A_piece_sold_then_taken_back_is_out_of_stock_only_between_the_two()
    {
        DateTimeOffset[] sold = [Day(10)], back = [Day(20)];
        Assert.False(ReportEndpoints.TagInStockAt(Made, sold, back, Made));      // not made yet
        Assert.True(ReportEndpoints.TagInStockAt(Made, sold, back, Day(5)));
        Assert.False(ReportEndpoints.TagInStockAt(Made, sold, back, Day(15)));   // with the customer
        Assert.True(ReportEndpoints.TagInStockAt(Made, sold, back, Day(25)));    // back on the shelf
    }

    [Fact]
    public void A_piece_sold_again_after_a_take_back_follows_each_sale()
    {
        DateTimeOffset[] sold = [Day(10), Day(30)], back = [Day(20)];
        Assert.False(ReportEndpoints.TagInStockAt(Made, sold, back, Day(15)));
        Assert.True(ReportEndpoints.TagInStockAt(Made, sold, back, Day(25)));
        Assert.False(ReportEndpoints.TagInStockAt(Made, sold, back, Day(35)));
        Assert.True(ReportEndpoints.TagInStockAt(Made, [], [], Day(35)));         // never sold
    }

    [Fact]
    public async Task A_piece_taken_back_returns_to_closing_stock()
    {
        var (shop, _) = await api.SignUpGstAsync("Stock History Jewellers");
        (await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 916, sellPerGram = 12_000m } } })).EnsureSuccessStatusCode();
        var piece = await (await shop.PostJsonAsync("/api/v1/jewellery/pieces", new { name = "Bangle", metal = "gold", purity = 916, gross = 10m, cost = 110_000m })).ReadAsync<JewelleryPieceDto>();
        var lines = new[] { new { pieceId = piece.Id } };
        var quote = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { lines })).ReadAsync<JewelleryQuoteDto>();
        var bill = await (await shop.PostJsonAsync("/api/v1/jewellery/bills", new { billId = Guid.CreateVersion7(), lines, moneyPaid = quote.Total, mode = "upi" })).ReadAsync<JewelleryBillDto>();
        Assert.Equal(0m, (await shop.GetJsonAsync<ProfitLossReport>("/api/v1/reports/pnl")).ClosingStock);

        (await shop.PostJsonAsync($"/api/v1/jewellery/bills/{bill.BillId}/returns", new { id = Guid.CreateVersion7(), lineNos = new[] { bill.Lines[0].LineNo }, reason = "Size", refundMode = "upi" })).EnsureSuccessStatusCode();
        Assert.Equal(110_000m, (await shop.GetJsonAsync<ProfitLossReport>("/api/v1/reports/pnl")).ClosingStock);
    }
}
