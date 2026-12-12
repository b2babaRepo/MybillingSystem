using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>
/// BUSY's pending report (webinar 31:34–33:20): the quotation billed for 1 of 2 mice shows asked 2, done 1, pending 1;
/// an order shows what is still to go; "close the rest" takes a document off the report.
/// </summary>
[Collection(ApiCollection.Name)]
public sealed class PendingReportTests(ApiFactory api)
{
    [Fact]
    public async Task Shows_asked_done_pending_and_closes_the_rest()
    {
        var shop = api.CreateClient();
        var auth = await (await shop.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = "Computer Hardware Store", fullName = "Test Owner", phone = ApiFactory.NewPhone(), password = "secret123", language = "hi", type = "building_materials" })).ReadAsync<AuthResponse>();
        shop.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        var party = await KhataTests.CreateCustomerAsync(shop, "Mahendra Singh Computers");

        var quote = await (await shop.PostJsonAsync("/api/v1/estimates", new
        {
            id = Guid.CreateVersion7(), customerId = party,
            lines = new object[] { new { name = "HP Monitor", quantity = 1m, unitPrice = 8000m }, new { name = "Intex Mouse", quantity = 2m, unitPrice = 250m } },
        })).ReadAsync<EstimateDto>();
        var bill = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/bills", new
        {
            id = bill, customerId = party, paidAmount = 0m,
            lines = new object[] { new { name = "HP Monitor", quantity = 1m, unit = "piece", unitPrice = 8000m }, new { name = "Intex Mouse", quantity = 1m, unit = "piece", unitPrice = 250m } },
        })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/estimates/{quote.Id}/billed", new { billId = bill, quantities = new[] { 1m, 1m } })).EnsureSuccessStatusCode();
        var order = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/sale-orders", new { id = order, customerId = party, lines = new object[] { new { name = "SSD 512GB", quantity = 3m, unitPrice = 5126m } } })).EnsureSuccessStatusCode();

        var rows = await shop.GetJsonAsync<List<PendingRow>>("/api/v1/reports/pending");
        var mouse = Assert.Single(rows, r => r.Kind == "estimate");
        Assert.Equal(("Intex Mouse", 2m, 1m, 1m, 250m), (mouse.Item, mouse.Asked, mouse.Done, mouse.Pending, mouse.PendingValue));
        Assert.Equal(3m, Assert.Single(rows, r => r.Kind == "order").Pending);

        // Filters: by item, and by kind.
        Assert.Single(await shop.GetJsonAsync<List<PendingRow>>("/api/v1/reports/pending?item=ssd"));
        Assert.Empty(await shop.GetJsonAsync<List<PendingRow>>("/api/v1/reports/pending?kind=challan"));

        // Close the rest: the customer no longer wants the second mouse.
        (await shop.PostJsonAsync("/api" + mouse.Close!, new { })).EnsureSuccessStatusCode();
        rows = await shop.GetJsonAsync<List<PendingRow>>("/api/v1/reports/pending");
        Assert.DoesNotContain(rows, r => r.Kind == "estimate");
        Assert.Equal("closed", (await shop.GetJsonAsync<EstimateDto>($"/api/v1/estimates/{quote.Id}")).Status);
    }
}
