using GroceryKhata.Api.Identity;
using System.Net;
using System.Text.Json;

namespace GroceryKhata.Api.Tests;

/// <summary>Credit limits by unpaid bills and by days (Marg's), and the customer's birthday and anniversary.</summary>
[Collection(ApiCollection.Name)]
public sealed class CustomerCreditRulesTests(ApiFactory api)
{
    [Fact]
    public async Task A_helper_is_stopped_at_the_unpaid_bill_count_and_the_owner_going_past_it_is_logged()
    {
        var (shop, _) = await api.SignUpAsync("Credit Rules Store");
        var customer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = customer, name = "Ramesh" })).EnsureSuccessStatusCode();
        (await shop.PutJsonAsync($"/api/v1/customers/{customer}/credit-rules", new { creditLimitBills = 2 })).EnsureSuccessStatusCode();
        var helper = await HelperAsync(shop);
        object Bill(decimal paid = 0m, string? reason = null) => new { id = Guid.CreateVersion7(), customerId = customer, lines = new[] { new { name = "Atta", quantity = 1m, unitPrice = 100m } }, paidAmount = paid, creditReason = reason };

        (await helper.PostJsonAsync("/api/v1/bills", Bill())).EnsureSuccessStatusCode();
        (await helper.PostJsonAsync("/api/v1/bills", Bill())).EnsureSuccessStatusCode();
        var third = await helper.PostJsonAsync("/api/v1/bills", Bill());
        Assert.Equal(HttpStatusCode.BadRequest, third.StatusCode);
        Assert.Contains("already has 2 unpaid bills", await third.Content.ReadAsStringAsync());
        (await helper.PostJsonAsync("/api/v1/bills", Bill(paid: 100m))).EnsureSuccessStatusCode(); // paid in full: no udhaar added

        // Before the owner saves, the counter learns which rule the bill breaks, to ask why. A helper can't ask.
        var check = await shop.GetJsonAsync<JsonElement>($"/api/v1/customers/{customer}/credit-check?onKhata=100");
        Assert.Equal(("bills", 2m, 2m), (check.GetProperty("kind").GetString(), check.GetProperty("limit").GetDecimal(), check.GetProperty("actual").GetDecimal()));
        Assert.Equal(HttpStatusCode.Forbidden, (await helper.GetAsync($"/api/v1/customers/{customer}/credit-check?onKhata=100")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await shop.GetAsync($"/api/v1/customers/{customer}/credit-check?onKhata=0")).StatusCode);

        // The owner may go past it; the log keeps who, which customer and why.
        (await shop.PostJsonAsync("/api/v1/bills", Bill(reason: "Old customer, pays on Sunday"))).EnsureSuccessStatusCode();
        var log = await shop.GetJsonAsync<JsonElement>($"/api/v1/audit?recordId={customer}");
        var entry = Assert.Single(log.EnumerateArray(), e => e.GetProperty("table").GetString() == "credit_override");
        Assert.Equal("Old customer, pays on Sunday", entry.GetProperty("reason").GetString());

        var saved = await shop.GetJsonAsync<JsonElement>("/api/v1/customers");
        Assert.Equal(2, saved.EnumerateArray().Single(c => c.GetProperty("id").GetGuid() == customer).GetProperty("creditLimitBills").GetInt32());
    }

    [Fact]
    public async Task Credit_stops_while_udhaar_older_than_the_days_limit_is_unpaid()
    {
        var (shop, _) = await api.SignUpAsync("Credit Days Store");
        var customer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/customers", new { id = customer, name = "Suresh" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), customerId = customer, occurredAt = DateTimeOffset.UtcNow.AddDays(-20), lines = new[] { new { name = "Dal", quantity = 1m, unitPrice = 150m } }, paidAmount = 0m })).EnsureSuccessStatusCode();
        (await shop.PutJsonAsync($"/api/v1/customers/{customer}/credit-rules", new { creditLimitDays = 15 })).EnsureSuccessStatusCode();
        (await shop.PutJsonAsync($"/api/v1/customers/{customer}/credit-limit", new { creditLimit = (decimal?)null, mode = "block" })).EnsureSuccessStatusCode();
        object Bill(decimal paid) => new { id = Guid.CreateVersion7(), customerId = customer, lines = new[] { new { name = "Rice", quantity = 1m, unitPrice = 60m } }, paidAmount = paid };

        var refused = await shop.PostJsonAsync("/api/v1/bills", Bill(0m));
        Assert.Equal(HttpStatusCode.BadRequest, refused.StatusCode);
        Assert.Contains("credit stops after 15 days", await refused.Content.ReadAsStringAsync());

        // The old udhaar paid: credit opens again.
        (await shop.PostJsonAsync("/api/v1/khata-entries", new { id = Guid.CreateVersion7(), customerId = customer, type = "payment", amount = 150m, paymentMode = "cash" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/bills", Bill(0m))).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync($"/api/v1/customers/{customer}/credit-rules", new { creditLimitDays = 400 })).StatusCode);
    }

    [Fact]
    public async Task Birthdays_and_anniversaries_this_week_come_up_soonest_first()
    {
        var (shop, _) = await api.SignUpAsync("Occasions Store");
        var today = DateOnly.FromDateTime(DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(5.5)).DateTime);
        var (asha, vinod, later) = (Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7());
        foreach (var (id, name) in new[] { (asha, "Asha"), (vinod, "Vinod"), (later, "Later") })
        {
            (await shop.PostJsonAsync("/api/v1/customers", new { id, name, phone = ApiFactory.NewPhone() })).EnsureSuccessStatusCode();
        }

        (await shop.PutJsonAsync($"/api/v1/customers/{asha}/occasions", new { birthday = today.AddDays(3).AddYears(-30) })).EnsureSuccessStatusCode();
        (await shop.PutJsonAsync($"/api/v1/customers/{vinod}/occasions", new { anniversary = today.AddYears(-12) })).EnsureSuccessStatusCode();
        (await shop.PutJsonAsync($"/api/v1/customers/{later}/occasions", new { birthday = today.AddDays(20).AddYears(-40) })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync($"/api/v1/customers/{later}/occasions", new { birthday = today.AddDays(1) })).StatusCode);

        var week = (await shop.GetJsonAsync<JsonElement>("/api/v1/customers/occasions")).EnumerateArray().ToList();
        Assert.Equal([("Vinod", "anniversary", 0), ("Asha", "birthday", 3)],
            week.Select(o => (o.GetProperty("name").GetString(), o.GetProperty("kind").GetString(), o.GetProperty("daysAway").GetInt32())));
        Assert.False(week[0].GetProperty("consent").GetBoolean()); // no WhatsApp greeting without the customer's yes
    }

    private async Task<HttpClient> HelperAsync(HttpClient shop)
    {
        var phone = ApiFactory.NewPhone();
        (await shop.PostJsonAsync("/api/v1/shop/staff", new { name = "Raju", phone, pin = "4826" })).EnsureSuccessStatusCode();
        var auth = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "4826" })).ReadAsync<AuthResponse>();
        var helper = api.CreateClient();
        helper.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return helper;
    }
}
