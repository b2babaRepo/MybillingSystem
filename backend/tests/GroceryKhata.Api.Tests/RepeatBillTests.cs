using System.Net;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>Repeat bills: a customer's standing monthly or weekly bill, made with one tap when due, never on its own.</summary>
public sealed class RepeatBillTests(ApiFactory api) : IClassFixture<ApiFactory>
{
    [Fact]
    public void The_next_billing_day_is_found_for_months_and_weekdays()
    {
        var wed = new DateOnly(2026, 12, 2); // a Wednesday
        Assert.Equal(new DateOnly(2026, 12, 5), RepeatBills.NextOnOrAfter("month", 5, wed));
        Assert.Equal(new DateOnly(2027, 1, 1), RepeatBills.NextOnOrAfter("month", 1, wed));
        Assert.Equal(wed, RepeatBills.NextOnOrAfter("month", 2, wed));
        Assert.Equal(new DateOnly(2026, 12, 6), RepeatBills.NextOnOrAfter("week", 0, wed)); // Sunday
        Assert.Equal(wed, RepeatBills.NextOnOrAfter("week", 3, wed));
    }

    [Fact]
    public async Task A_due_repeat_bill_is_made_once_at_todays_price_on_the_khata()
    {
        var (shop, _) = await api.SignUpAsync("Repeat Dairy");
        var milk = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = milk, name = "Milk", unit = "litre", sellingPrice = 60m })).EnsureSuccessStatusCode();
        var customer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = customer, name = "Mehta ji" })).EnsureSuccessStatusCode();

        var today = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(5.5));
        var plan = Guid.CreateVersion7();
        // Due today: this weekday, every week.
        Assert.Equal(HttpStatusCode.NoContent, (await shop.PutJsonAsync($"/api/v1/repeat-bills/{plan}", new
        {
            customerId = customer, every = "week", day = (int)today.DayOfWeek,
            lines = new object[] { new { productId = milk, name = "Milk", quantity = 7m, unit = "litre" }, new { name = "Delivery", quantity = 1m, unit = "piece", unitPrice = 20m } },
        })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync($"/api/v1/repeat-bills/{Guid.CreateVersion7()}", new { customerId = customer, every = "month", day = 30, lines = Array.Empty<object>() })).StatusCode);

        var due = Assert.Single(await shop.GetJsonAsync<List<RepeatBillDto>>("/api/v1/repeat-bills"));
        Assert.Equal((true, 440m), (due.Due, due.Total));

        // The price went up before billing: the bill takes today's price.
        (await shop.PutJsonAsync($"/api/v1/products/{milk}", new { name = "Milk", unit = "litre", sellingPrice = 62m })).EnsureSuccessStatusCode();
        var billId = Guid.CreateVersion7();
        var bill = await (await shop.PostJsonAsync($"/api/v1/repeat-bills/{plan}/bill", new { billId })).ReadAsync<BillDto>();
        Assert.Equal(454m, bill.Total);
        // A retried tap returns the same bill; a new tap before next week is refused.
        Assert.Equal(billId, (await (await shop.PostJsonAsync($"/api/v1/repeat-bills/{plan}/bill", new { billId })).ReadAsync<BillDto>()).Id);
        Assert.Equal(HttpStatusCode.Conflict, (await shop.PostJsonAsync($"/api/v1/repeat-bills/{plan}/bill", new { billId = Guid.CreateVersion7() })).StatusCode);

        var after = Assert.Single(await shop.GetJsonAsync<List<RepeatBillDto>>("/api/v1/repeat-bills"));
        Assert.Equal((false, today.AddDays(7), (Guid?)billId), (after.Due, after.NextDue, after.LastBillId));
        Assert.Equal(454m, (await shop.GetJsonAsync<StatementDto>($"/api/v1/customers/{customer}/statement")).Customer.Balance);

        (await shop.PostJsonAsync($"/api/v1/repeat-bills/{plan}/stop", new { })).EnsureSuccessStatusCode();
        Assert.Empty(await shop.GetJsonAsync<List<RepeatBillDto>>("/api/v1/repeat-bills"));
    }
}
