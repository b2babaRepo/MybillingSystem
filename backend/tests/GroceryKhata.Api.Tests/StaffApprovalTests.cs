using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Persistence;
using GroceryKhata.Api.Shops;

namespace GroceryKhata.Api.Tests;

/// <summary>Technicians see only their jobs; a stopped helper asks the owner; changes and discounts keep their reason.</summary>
[Collection(ApiCollection.Name)]
public sealed class StaffApprovalTests(ApiFactory api)
{
    private async Task<(HttpClient Owner, HttpClient Helper, Guid HelperId, Guid HelperMembership)> ShopAsync(params string[] blocked)
    {
        var (owner, _) = await api.SignUpAsync("Bank-tech Services");
        var phone = ApiFactory.NewPhone();
        (await owner.PostJsonAsync("/api/v1/shop/staff", new { name = "Suresh", phone, pin = "4826" })).EnsureSuccessStatusCode();
        var staff = await owner.GetJsonAsync<List<StaffDto>>("/api/v1/shop/staff");
        var me = staff.Single(s => s.Name == "Suresh");
        (await owner.PostJsonAsync($"/api/v1/shop/staff/{me.MembershipId}/limits", new { blocked })).EnsureSuccessStatusCode();
        var auth = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "4826" })).ReadAsync<AuthResponse>();
        var helper = api.CreateClient();
        helper.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return (owner, helper, me.UserId, me.MembershipId);
    }

    [Fact]
    public async Task A_technician_sees_and_works_only_on_jobs_given_to_them()
    {
        var (owner, tech, techId, _) = await ShopAsync(StaffLimits.Technician);
        var mine = await (await owner.PostJsonAsync("/api/v1/jobs", new { id = Guid.CreateVersion7(), title = "Note counter service", price = 500m })).ReadAsync<JobDetail>();
        var other = await (await owner.PostJsonAsync("/api/v1/jobs", new { id = Guid.CreateVersion7(), title = "Safe lock repair", price = 800m })).ReadAsync<JobDetail>();
        (await owner.PutAsJsonAsync($"/api/v1/jobs/{mine.Job.Id}/assign", new { userId = techId }, ApiFactory.Json)).EnsureSuccessStatusCode();

        var list = await tech.GetJsonAsync<List<JobDto>>("/api/v1/jobs");
        Assert.Equal(mine.Job.Id, Assert.Single(list).Id);
        Assert.Equal("Suresh", list[0].AssignedToName);
        Assert.Equal(HttpStatusCode.NotFound, (await tech.GetAsync($"/api/v1/jobs/{other.Job.Id}")).StatusCode);
        (await tech.PutAsJsonAsync($"/api/v1/jobs/{mine.Job.Id}/status", new { status = "making" }, ApiFactory.Json)).EnsureSuccessStatusCode();

        // No billing, no money pages, and nothing to ask the owner for.
        var bill = await tech.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), lines = new[] { new { name = "Service", quantity = 1m, unit = "piece", unitPrice = 100m } }, paidAmount = 100m, paymentMode = "cash" });
        Assert.Equal(HttpStatusCode.Forbidden, bill.StatusCode);
        Assert.Contains("\"canAsk\":false", await bill.Content.ReadAsStringAsync());
        Assert.Equal(HttpStatusCode.Forbidden, (await tech.GetAsync("/api/v1/reports/range")).StatusCode);
        // Only the owner gives jobs out.
        Assert.Equal(HttpStatusCode.Forbidden, (await tech.PutAsJsonAsync($"/api/v1/jobs/{other.Job.Id}/assign", new { userId = techId }, ApiFactory.Json)).StatusCode);
    }

    [Fact]
    public async Task A_stopped_helper_asks_the_owner_and_runs_it_once_exactly_as_asked()
    {
        var (owner, helper, _, _) = await ShopAsync(StaffLimits.Expenses);
        var expense = new { id = Guid.CreateVersion7(), category = "other", amount = 250m, note = "Courier to Kores", mode = "cash" };

        var refused = await helper.PostJsonAsync("/api/v1/expenses", expense);
        Assert.Equal(HttpStatusCode.Forbidden, refused.StatusCode);
        Assert.Contains("\"canAsk\":true", await refused.Content.ReadAsStringAsync());

        var ask = new HttpRequestMessage(HttpMethod.Post, "/api/v1/expenses") { Content = JsonContent.Create(expense, options: ApiFactory.Json) };
        ask.Headers.Add(ShopApprovals.AskHeader, Uri.EscapeDataString("Sent the faulty part back"));
        var asked = await helper.SendAsync(ask);
        Assert.Equal(HttpStatusCode.Accepted, asked.StatusCode);

        var waiting = Assert.Single(await owner.GetJsonAsync<List<ShopApprovalDto>>("/api/v1/shop/approvals"));
        Assert.Equal((ShopApprovalStatus.Waiting, "Sent the faulty part back", StaffLimits.Expenses), (waiting.Status, waiting.Reason, waiting.Limit));
        Assert.Equal(HttpStatusCode.Forbidden, (await helper.PostJsonAsync($"/api/v1/shop/approvals/{waiting.Id}/approve", new { })).StatusCode);

        HttpRequestMessage Run(object body)
        {
            var r = new HttpRequestMessage(HttpMethod.Post, "/api/v1/expenses") { Content = JsonContent.Create(body, options: ApiFactory.Json) };
            r.Headers.Add(ShopApprovals.ApprovedHeader, waiting.Id.ToString());
            return r;
        }

        // Before approval: no.
        Assert.Equal(HttpStatusCode.Conflict, (await helper.SendAsync(Run(expense))).StatusCode);
        (await owner.PostJsonAsync($"/api/v1/shop/approvals/{waiting.Id}/approve", new { })).EnsureSuccessStatusCode();
        // A different amount: no. The same request: yes, once.
        Assert.Equal(HttpStatusCode.Conflict, (await helper.SendAsync(Run(expense with { amount = 2500m }))).StatusCode);
        (await helper.SendAsync(Run(expense))).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Conflict, (await helper.SendAsync(Run(expense))).StatusCode);
    }

    [Fact]
    public async Task A_price_change_and_a_bill_discount_keep_their_reason()
    {
        var (owner, _) = await api.SignUpAsync("Cash Machines Co");
        var item = Guid.CreateVersion7();
        (await owner.PostJsonAsync("/api/v1/products", new { id = item, name = "Bundle counter", unit = "piece", sellingPrice = 9000m, openingStock = 3m })).EnsureSuccessStatusCode();
        var change = new HttpRequestMessage(HttpMethod.Put, $"/api/v1/products/{item}") { Content = JsonContent.Create(new { name = "Bundle counter", unit = "piece", sellingPrice = 8500m }, options: ApiFactory.Json) };
        change.Headers.Add("X-Change-Reason", Uri.EscapeDataString("Diwali offer"));
        (await owner.SendAsync(change)).EnsureSuccessStatusCode();
        var audit = await owner.GetJsonAsync<List<AuditEntryDto>>($"/api/v1/audit?recordId={item}");
        Assert.Contains(audit, a => a.Reason == "Diwali offer");

        var bill = await (await owner.PostJsonAsync("/api/v1/bills", new
        {
            id = Guid.CreateVersion7(), lines = new[] { new { productId = item, name = "Bundle counter", quantity = 1m, unit = "piece", unitPrice = 8000m } }, paidAmount = 8000m, paymentMode = "cash",
            discountReason = "Old display piece",
        })).ReadAsync<BillDto>();
        Assert.Equal("Old display piece", (await owner.GetJsonAsync<BillView>($"/api/v1/bills/{bill.Id}")).Bill.DiscountReason);
    }
}
