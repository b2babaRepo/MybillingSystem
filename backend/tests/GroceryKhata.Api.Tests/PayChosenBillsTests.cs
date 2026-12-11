using System.Net;
using System.Text.Json;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>A payment the customer sets against bills they chose pays those bills first, not the oldest udhaar.</summary>
[Collection(ApiCollection.Name)]
public sealed class PayChosenBillsTests(ApiFactory api)
{
    [Fact]
    public async Task A_payment_for_a_chosen_bill_marks_that_bill_paid_and_leaves_the_older_one_due()
    {
        var (shop, _) = await api.SignUpAsync("Wholesale Store");
        var customer = await KhataTests.CreateCustomerAsync(shop, "Agarwal Traders");
        async Task<BillDto> Bill(decimal amount) => await (await shop.PostJsonAsync("/api/v1/bills",
            new { id = Guid.CreateVersion7(), customerId = customer, paidAmount = 0m, lines = new[] { new { name = "Goods", quantity = 1m, unitPrice = amount } } })).ReadAsync<BillDto>();
        var older = await Bill(1000m);
        var newer = await Bill(600m);

        var unpaid = await shop.GetJsonAsync<List<UnpaidBill>>($"/api/v1/customers/{customer}/unpaid-bills");
        Assert.Equal([older.Id, newer.Id], unpaid.Select(b => b.Id));

        // ₹600 for the newer bill: it shows paid; the older one is still fully due (oldest-first would have done the reverse).
        (await shop.PostJsonAsync("/api/v1/khata-entries", new { id = Guid.CreateVersion7(), customerId = customer, type = "payment", amount = 600m, paymentMode = "cash",
            bills = new[] { new { billId = newer.Id, amount = 600m } } })).EnsureSuccessStatusCode();
        var list = await shop.GetJsonAsync<BillList>("/api/v1/bills/list");
        Assert.Equal(("paid", 0m), (list.Bills.Single(b => b.Id == newer.Id).Status, list.Bills.Single(b => b.Id == newer.Id).Due));
        Assert.Equal(("due", 1000m), (list.Bills.Single(b => b.Id == older.Id).Status, list.Bills.Single(b => b.Id == older.Id).Due));
        Assert.Equal(1000m, (await shop.GetJsonAsync<StatementDto>($"/api/v1/customers/{customer}/statement")).ClosingBalance);

        // Not more than a bill still owes, and not a bill already paid.
        object Pay(Guid bill, decimal amount) => new { id = Guid.CreateVersion7(), customerId = customer, type = "payment", amount, paymentMode = "cash", bills = new[] { new { billId = bill, amount } } };
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/khata-entries", Pay(older.Id, 1200m))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/khata-entries", Pay(newer.Id, 100m))).StatusCode);

        // A plain payment still clears the oldest first.
        (await shop.PostJsonAsync("/api/v1/khata-entries", new { id = Guid.CreateVersion7(), customerId = customer, type = "payment", amount = 400m, paymentMode = "upi" })).EnsureSuccessStatusCode();
        Assert.Equal(600m, (await shop.GetJsonAsync<BillList>("/api/v1/bills/list")).Bills.Single(b => b.Id == older.Id).Due);
    }
}
