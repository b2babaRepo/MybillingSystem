using System.Net;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>
/// BUSY case 1 (webinar 2:29–9:20), with their items: an estimate with details per item, billed in part (partly, with
/// what is left), two estimates on one bill, and a cancelled bill opening them again.
/// </summary>
[Collection(ApiCollection.Name)]
public sealed class EstimatePartTests(ApiFactory api)
{
    [Fact]
    public async Task Two_estimates_go_on_one_bill_and_a_part_billed_one_shows_what_is_left()
    {
        var (shop, _) = await api.SignUpAsync("Computer Hardware Store");
        var customer = await KhataTests.CreateCustomerAsync(shop, "Mahendra Singh Computers");

        // 1a/1b: estimate #1 with details under the items.
        var first = await (await shop.PostJsonAsync("/api/v1/estimates", new
        {
            id = Guid.CreateVersion7(), customerId = customer,
            lines = new object[]
            {
                new { name = "HP Monitor", quantity = 1m, unitPrice = 8000m, description = "22 inch, full HD" },
                new { name = "Intex Mouse", quantity = 2m, unitPrice = 250m },
            },
        })).ReadAsync<EstimateDto>();
        Assert.Equal("22 inch, full HD", first.Lines[0].Description);
        var second = await (await shop.PostJsonAsync("/api/v1/estimates", new
        {
            id = Guid.CreateVersion7(), customerId = customer,
            lines = new object[] { new { name = "SSD 512GB", quantity = 1m, unitPrice = 5126m, description = "Solid state drive" }, new { name = "RAM", quantity = 2m, unitPrice = 870m, description = "2 GB" } },
        })).ReadAsync<EstimateDto>();

        // 1e/1f: one bill takes the monitor and 1 of the 2 mice from #1, and all of #2.
        var billId = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/bills", new
        {
            id = billId, customerId = customer, paidAmount = 0m,
            lines = new object[]
            {
                new { name = "HP Monitor", quantity = 1m, unit = "piece", unitPrice = 8000m }, new { name = "Intex Mouse", quantity = 1m, unit = "piece", unitPrice = 250m },
                new { name = "SSD 512GB", quantity = 1m, unit = "piece", unitPrice = 5126m }, new { name = "RAM", quantity = 2m, unit = "piece", unitPrice = 870m },
            },
        })).EnsureSuccessStatusCode();
        var partly = await (await shop.PostJsonAsync($"/api/v1/estimates/{first.Id}/billed", new { billId, quantities = new[] { 1m, 1m } })).ReadAsync<EstimateDto>();
        var billed = await (await shop.PostJsonAsync($"/api/v1/estimates/{second.Id}/billed", new { billId })).ReadAsync<EstimateDto>();
        Assert.Equal(("partly", 250m), (partly.Status, partly.LeftAmount)); // one mouse left, like BUSY's ₹250 pending
        Assert.Equal([0m, 1m], partly.Left!);
        Assert.Equal(("billed", 0m), (billed.Status, billed.LeftAmount));

        // Sent again (the offline queue retries): no change.
        Assert.Equal(250m, (await (await shop.PostJsonAsync($"/api/v1/estimates/{first.Id}/billed", new { billId, quantities = new[] { 1m, 1m } })).ReadAsync<EstimateDto>()).LeftAmount);
        // A partly billed estimate can't be cancelled.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/estimates/{first.Id}/cancel", new { })).StatusCode);

        // The last mouse on a second bill clears it.
        var bill2 = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/bills", new { id = bill2, customerId = customer, paidAmount = 0m, lines = new object[] { new { name = "Intex Mouse", quantity = 1m, unit = "piece", unitPrice = 250m } } })).EnsureSuccessStatusCode();
        Assert.Equal("billed", (await (await shop.PostJsonAsync($"/api/v1/estimates/{first.Id}/billed", new { billId = bill2, quantities = new[] { 0m, 1m } })).ReadAsync<EstimateDto>()).Status);

        // Cancelling the first bill opens what it took again: the monitor and one mouse on #1, and all of #2.
        (await shop.PostJsonAsync($"/api/v1/bills/{billId}/cancel", new { reason = "wrong" })).EnsureSuccessStatusCode();
        var list = await shop.GetJsonAsync<List<EstimateDto>>("/api/v1/estimates");
        var again1 = list.Single(e => e.Id == first.Id);
        Assert.Equal(("partly", 8250m), (again1.Status, again1.LeftAmount));
        Assert.Equal("open", list.Single(e => e.Id == second.Id).Status);
    }
}
