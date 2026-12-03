using System.Net;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>Money in that isn't a sale: counted in the cash or bank book and in the month's profit; struck, never deleted.</summary>
public sealed class OtherIncomeTests(ApiFactory api) : IClassFixture<ApiFactory>
{
    [Fact]
    public async Task Rent_and_commission_count_in_the_books_and_the_months_profit()
    {
        var (shop, _) = await api.SignUpAsync("Income Store");
        var month = $"{DateTime.UtcNow.AddHours(5.5):yyyy-MM}";
        var before = await shop.GetJsonAsync<MonthReport>($"/api/v1/reports/month?month={month}");
        var cashBefore = (await shop.GetJsonAsync<CashBookDto>("/api/v1/cash-book")).Cash;

        var rent = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/other-income", new { id = rent, amount = 3000m, kind = "rent", mode = "cash", note = "Shutter rent" })).EnsureSuccessStatusCode();
        // A retry with the same id adds nothing.
        (await shop.PostJsonAsync("/api/v1/other-income", new { id = rent, amount = 3000m, kind = "rent", mode = "cash" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/other-income", new { id = Guid.CreateVersion7(), amount = 450m, kind = "commission", mode = "upi" })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/other-income", new { id = Guid.CreateVersion7(), amount = 0m, kind = "rent" })).StatusCode);

        var book = await shop.GetJsonAsync<CashBookDto>("/api/v1/cash-book");
        Assert.Equal(cashBefore + 3000m, book.Cash);
        Assert.Contains(book.Lines, l => l.Source == CashBookSource.OtherIncome && l.Who == "Shutter rent");

        var after = await shop.GetJsonAsync<MonthReport>($"/api/v1/reports/month?month={month}");
        Assert.Equal(3450m, after.Statement!.OtherIncome);
        Assert.Equal(before.NetProfit + 3450m, after.NetProfit);
        Assert.Equal(after.NetProfit, after.Statement.NetProfit);

        // Struck: out of the books and the profit, still listed.
        (await shop.PostJsonAsync($"/api/v1/other-income/{rent}/strike", new { })).EnsureSuccessStatusCode();
        Assert.Equal(450m, (await shop.GetJsonAsync<MonthReport>($"/api/v1/reports/month?month={month}")).Statement!.OtherIncome);
        Assert.Contains(await shop.GetJsonAsync<List<OtherIncomeDto>>("/api/v1/other-income"), i => i.Id == rent && i.Struck);
    }
}
