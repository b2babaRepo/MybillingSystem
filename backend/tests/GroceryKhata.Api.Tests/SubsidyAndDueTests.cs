using System.Net;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>Subsidy sales tracked through the portal steps, harvest-time due dates on bills, and loans (finance) as a way to pay.</summary>
[Collection(ApiCollection.Name)]
public sealed class SubsidyAndDueTests(ApiFactory api)
{
    private static readonly DateOnly Today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));

    private static async Task<Guid> Customer(HttpClient shop, string name)
    {
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id, name, phone = ApiFactory.NewPhone() })).EnsureSuccessStatusCode();
        return id;
    }

    private static Task<HttpResponseMessage> Bill(HttpClient shop, Guid? customerId, decimal paid, DateOnly? dueOn = null, object? payments = null, string? mode = null) =>
        shop.PostJsonAsync("/api/v1/bills", new
        {
            id = Guid.CreateVersion7(), customerId, paidAmount = paid, paymentMode = mode ?? (paid > 0 ? "Cash" : null), dueOn, payments,
            lines = new[] { new { name = "Rotavator 6 ft", quantity = 1m, unit = "piece", unitPrice = 100000m } },
        });

    [Fact]
    public async Task A_subsidy_sale_moves_through_its_steps_and_is_summed()
    {
        var (shop, _) = await api.SignUpAsync("Kisan Agro Subsidy");
        var farmer = await Customer(shop, "Ramesh Patel");
        var bill = (await (await Bill(shop, farmer, 100000m)).ReadAsync<BillDto>());

        var made = await (await shop.PutJsonAsync($"/api/v1/bills/{bill.Id}/subsidy", new { scheme = "SMAM", applicationNo = "SMAM/2026/123", subsidyAmount = 40000m })).ReadAsync<SubsidyDto>();
        Assert.Equal((SubsidyStatus.Applied, "Ramesh Patel", bill.BillNo, 0), (made.Status, made.FarmerName, made.BillNo, made.DaysInStatus));

        var moved = await (await shop.PutJsonAsync($"/api/v1/bills/{bill.Id}/subsidy", new { scheme = "SMAM", applicationNo = "SMAM/2026/123", subsidyAmount = 40000m, status = "DocumentsUploaded" })).ReadAsync<SubsidyDto>();
        Assert.Equal((made.Id, SubsidyStatus.DocumentsUploaded), (moved.Id, moved.Status));

        var list = await shop.GetJsonAsync<List<SubsidyDto>>("/api/v1/subsidies?status=DocumentsUploaded");
        Assert.Equal(("Ramesh Patel", 100000m), (Assert.Single(list).CustomerName, list[0].BillTotal));
        Assert.Empty(await shop.GetJsonAsync<List<SubsidyDto>>("/api/v1/subsidies?status=Paid"));

        var summary = await shop.GetJsonAsync<SubsidySummaryDto>("/api/v1/subsidies/summary");
        Assert.Equal((1, 40000m), (summary.DocumentsUploaded, summary.PendingAmount));

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync($"/api/v1/bills/{bill.Id}/subsidy", new { scheme = "" })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await shop.DeleteAsync($"/api/v1/bills/{bill.Id}/subsidy")).StatusCode);
        Assert.Empty(await shop.GetJsonAsync<List<SubsidyDto>>("/api/v1/subsidies"));
    }

    [Fact]
    public async Task A_cancelled_bill_takes_no_subsidy_and_another_shop_sees_none()
    {
        var (shop, _) = await api.SignUpAsync("Agro Cancel Subsidy");
        var (other, _) = await api.SignUpAsync("Agro Other Subsidy");
        var bill = await (await Bill(shop, null, 100000m)).ReadAsync<BillDto>();
        (await shop.PutJsonAsync($"/api/v1/bills/{bill.Id}/subsidy", new { scheme = "State DBT" })).EnsureSuccessStatusCode();

        Assert.Empty(await other.GetJsonAsync<List<SubsidyDto>>("/api/v1/subsidies"));
        Assert.Equal(HttpStatusCode.NotFound, (await other.PutJsonAsync($"/api/v1/bills/{bill.Id}/subsidy", new { scheme = "SMAM" })).StatusCode);

        var voided = await (await Bill(shop, null, 100000m)).ReadAsync<BillDto>();
        (await shop.PostJsonAsync($"/api/v1/bills/{voided.Id}/cancel", new { reason = "Wrong machine" })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync($"/api/v1/bills/{voided.Id}/subsidy", new { scheme = "SMAM" })).StatusCode);
    }

    [Fact]
    public async Task A_bill_carries_a_harvest_due_date_within_limits()
    {
        var (shop, _) = await api.SignUpAsync("Harvest Credit Agro");
        var farmer = await Customer(shop, "Suresh");
        var due = Today.AddDays(120);
        var bill = await (await Bill(shop, farmer, 20000m, due)).ReadAsync<BillDto>();
        Assert.Equal(due, bill.DueOn);
        Assert.Equal(due, (await shop.GetJsonAsync<BillView>($"/api/v1/bills/{bill.Id}")).Bill.DueOn);

        Assert.Equal(HttpStatusCode.BadRequest, (await Bill(shop, farmer, 0m, Today.AddDays(-1))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Bill(shop, farmer, 0m, Today.AddDays(401))).StatusCode);

        (await shop.PutJsonAsync($"/api/v1/bills/{bill.Id}/due-on", new { dueOn = Today.AddDays(30) })).EnsureSuccessStatusCode();
        Assert.Equal(Today.AddDays(30), (await shop.GetJsonAsync<BillView>($"/api/v1/bills/{bill.Id}")).Bill.DueOn);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync($"/api/v1/bills/{bill.Id}/due-on", new { dueOn = Today.AddDays(-3) })).StatusCode);
    }

    [Fact]
    public async Task A_loan_pays_part_of_a_bill_with_its_reference()
    {
        var (shop, _) = await api.SignUpAsync("Finance Agro");
        var farmer = await Customer(shop, "Mahesh");
        var payments = new object[] { new { mode = "Cash", amount = 20000m }, new { mode = "Finance", amount = 80000m, reference = "Mahindra Finance DO 4521" } };
        var bill = await (await Bill(shop, farmer, 100000m, payments: payments)).ReadAsync<BillDto>();
        var loan = Assert.Single(bill.Payments!, p => p.Mode == PaymentMode.Finance);
        Assert.Equal((80000m, "MAHINDRA FINANCE DO 4521"), (loan.Amount, loan.Reference));
    }

    [Fact]
    public async Task Credit_not_due_yet_is_held_from_reminders()
    {
        var (shop, _) = await api.SignUpAsync("Not Due Agro");
        var farmer = await Customer(shop, "Govind");
        (await shop.PutJsonAsync($"/api/v1/customers/{farmer}/reminder-consent", new { given = true })).EnsureSuccessStatusCode();
        (await Bill(shop, farmer, 0m, Today.AddDays(90))).EnsureSuccessStatusCode();

        var plan = await shop.GetJsonAsync<ReminderPlan>("/api/v1/reminders/today");
        Assert.Empty(plan.Ready);
        var held = Assert.Single(plan.Held);
        Assert.Equal(("notDue", Today.AddDays(90)), (held.Hold, held.DueOn));

        var dues = await shop.GetJsonAsync<DuesReport>("/api/v1/reports/dues");
        Assert.True(Assert.Single(dues.Customers).NotDueYet);
    }
}
