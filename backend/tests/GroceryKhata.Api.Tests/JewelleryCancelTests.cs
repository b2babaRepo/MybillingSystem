using System.Net.Http.Json;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>A jewellery bill cancelled puts everything back, and old gold taken on a bill is never counted as cash or UPI.</summary>
[Collection(ApiCollection.Name)]
public sealed class JewelleryCancelTests(ApiFactory api)
{
    private static readonly object[] Old = [new { description = "Old chain", metal = "gold", gross = 5m, reading = 80m, deductionPercent = 0m }];

    [Theory]
    [InlineData("134848", 0, "1,34,848")]
    [InlineData("12345678.5", 2, "1,23,45,678.50")]
    [InlineData("999", 0, "999")]
    public void Amounts_group_by_lakhs(string amount, int decimals, string expected) =>
        Assert.Equal(expected, Money.Inr(decimal.Parse(amount, System.Globalization.CultureInfo.InvariantCulture), decimals));

    [Theory]
    [InlineData(PaymentMode.Cash, 100, null, 40, 100)] // one way: what was handed over, old gold apart
    [InlineData(PaymentMode.Upi, 100, null, 40, 0)]
    [InlineData(PaymentMode.Upi, 100, """[{"mode":1,"amount":110},{"mode":0,"amount":30}]""", 40, 30)] // the smaller cash part still counts
    [InlineData(PaymentMode.Cash, 100, """[{"mode":0,"amount":110},{"mode":1,"amount":30}]""", 40, 70)] // the old gold sits in the bigger part
    public void Cash_on_a_bill_is_the_money_only(PaymentMode mode, int paid, string? parts, int goods, int expected)
    {
        var json = parts is null ? null : BillPayments.ToJson([.. System.Text.Json.JsonSerializer.Deserialize<List<BillPaymentPart>>(parts, new System.Text.Json.JsonSerializerOptions(System.Text.Json.JsonSerializerDefaults.Web))!]);
        Assert.Equal(expected, JewelleryMoney.CashOn(mode, paid, json, goods));
    }

    private static async Task<(HttpClient Shop, Guid Customer, JewelleryPieceDto Piece, JewelleryQuoteDto Quote)> CounterAsync(ApiFactory api)
    {
        var (shop, _) = await api.SignUpGstAsync("Shubh Jewellers");
        (await shop.PostJsonAsync("/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 999, sellPerGram = 12_000m, buyPerGram = 11_700m } } })).EnsureSuccessStatusCode();
        var customer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = customer, name = "Sita Devi" })).EnsureSuccessStatusCode();
        var piece = await (await shop.PostJsonAsync("/api/v1/jewellery/pieces", new { name = "Chain", metal = "gold", purity = 916, gross = 8m, makingType = "per_gram", makingValue = 500m })).ReadAsync<JewelleryPieceDto>();
        var quote = await (await shop.PostJsonAsync("/api/v1/jewellery/quote", new { customerId = customer, lines = new[] { new { pieceId = piece.Id } }, oldMetal = Old })).ReadAsync<JewelleryQuoteDto>();
        return (shop, customer, piece, quote);
    }

    [Fact]
    public async Task Old_gold_is_not_upi_and_the_smaller_cash_part_reaches_the_cash_report()
    {
        var (shop, customer, piece, quote) = await CounterAsync(api);
        // 5 g × 80% = 4 g fine × ₹11,700.
        Assert.Equal(46_800m, quote.OldMetalValue);
        var sold = await shop.PostJsonAsync("/api/v1/jewellery/bills", new
        {
            billId = Guid.CreateVersion7(), customerId = customer, lines = new[] { new { pieceId = piece.Id } }, oldMetal = Old, moneyPaid = quote.ToPay, mode = "cash",
            payments = new[] { new { mode = "cash", amount = 10_000m }, new { mode = "upi", amount = quote.ToPay - 10_000m } },
        });
        Assert.True(sold.IsSuccessStatusCode, await sold.Content.ReadAsStringAsync());

        var today = await shop.GetJsonAsync<TodayDto>("/api/v1/dashboard/today");
        Assert.Equal((quote.Total, 10_000m, quote.ToPay - 10_000m, 46_800m), (today.Sales, today.Cash, today.Upi, today.OldGold));
        var cash = await shop.GetFromJsonAsync<System.Text.Json.JsonElement>("/api/v1/jewellery/reports/cash");
        Assert.Equal(10_000m, cash.GetProperty("customers")[0].GetProperty("billsCash").GetDecimal());
    }

    [Fact]
    public async Task Cancelling_puts_the_tag_back_and_gives_the_old_gold_back()
    {
        var (shop, customer, piece, quote) = await CounterAsync(api);
        var billId = Guid.CreateVersion7();
        var body = new { billId, customerId = customer, lines = new[] { new { pieceId = piece.Id } }, oldMetal = Old, moneyPaid = quote.ToPay, mode = "cash" };
        (await shop.PostJsonAsync("/api/v1/jewellery/bills", body)).EnsureSuccessStatusCode();
        Assert.Equal(4m, (await shop.GetJsonAsync<List<LooseMetalDto>>("/api/v1/jewellery/loose-metal")).Single(l => l.Metal == "gold").Fine);
        Assert.Empty(await shop.GetJsonAsync<List<JewelleryPieceDto>>("/api/v1/jewellery/pieces"));

        (await shop.PostJsonAsync($"/api/v1/bills/{billId}/cancel", new { reason = "Customer changed mind" })).EnsureSuccessStatusCode();

        Assert.Equal(piece.Id, Assert.Single(await shop.GetJsonAsync<List<JewelleryPieceDto>>("/api/v1/jewellery/pieces")).Id);
        Assert.Equal(0m, (await shop.GetJsonAsync<List<LooseMetalDto>>("/api/v1/jewellery/loose-metal")).Single(l => l.Metal == "gold").Fine);
        var today = await shop.GetJsonAsync<TodayDto>("/api/v1/dashboard/today");
        Assert.Equal((0m, 0m, 0m), (today.Sales, today.Cash, today.OldGold));
        // The day's cash book is back where it started: the money went back, and so did the gold.
        var book = await shop.GetJsonAsync<CashBookDto>("/api/v1/cash-book");
        Assert.Equal(0m, book.Lines.Sum(l => l.Amount));

        // It sells again.
        var again = await shop.PostJsonAsync("/api/v1/jewellery/bills", body with { billId = Guid.CreateVersion7() });
        Assert.True(again.IsSuccessStatusCode, await again.Content.ReadAsStringAsync());
    }
}
