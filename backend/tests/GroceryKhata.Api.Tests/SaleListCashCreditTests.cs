using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>The sale bill list splits bills paid at the counter (cash sales) from bills that went on the khata (credit sales).</summary>
[Collection(ApiCollection.Name)]
public sealed class SaleListCashCreditTests(ApiFactory api)
{
    [Fact]
    public async Task Bills_are_split_into_cash_and_credit_sales_with_their_pay_mode()
    {
        var (shop, _) = await api.SignUpAsync("Cash Credit Store");
        var customer = await KhataTests.CreateCustomerAsync(shop, "Verma Hardware");
        async Task<BillDto> Bill(Guid? who, decimal price, decimal paid, string? mode) => await (await shop.PostJsonAsync("/api/v1/bills",
            new { id = Guid.CreateVersion7(), customerId = who, paidAmount = paid, paymentMode = mode, lines = new[] { new { name = "Goods", quantity = 1m, unitPrice = price } } })).ReadAsync<BillDto>();
        var walkIn = await Bill(null, 200m, 200m, "upi");
        var paidUp = await Bill(customer, 500m, 500m, "cash");
        var udhaar = await Bill(customer, 900m, 300m, "cash");

        var all = await shop.GetJsonAsync<BillList>("/api/v1/bills/list");
        Assert.Equal((2, 1), (all.CashCount, all.CreditCount));
        Assert.Equal((700m, 900m), (all.CashTotal, all.CreditTotal));
        Assert.Equal(("cash", "upi"), (all.Bills.Single(b => b.Id == walkIn.Id).Sale, all.Bills.Single(b => b.Id == walkIn.Id).Mode));
        Assert.Equal("cash", all.Bills.Single(b => b.Id == paidUp.Id).Sale);
        Assert.Equal("credit", all.Bills.Single(b => b.Id == udhaar.Id).Sale);

        var credit = await shop.GetJsonAsync<BillList>("/api/v1/bills/list?sale=credit");
        Assert.Equal([udhaar.Id], credit.Bills.Select(b => b.Id));
        var cash = await shop.GetJsonAsync<BillList>("/api/v1/bills/list?sale=cash");
        Assert.Equal(2, cash.Bills.Count);
    }
}
