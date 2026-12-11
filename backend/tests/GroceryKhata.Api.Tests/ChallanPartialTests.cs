using System.Net;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>
/// BUSY cases 3 and 4 (webinar 13:21–19:22), with their numbers: a challan billed in part stays "partly", and what the
/// site didn't take comes back on the shelf (challan reversal) and clears it.
/// </summary>
[Collection(ApiCollection.Name)]
public sealed class ChallanPartialTests(ApiFactory api)
{
    [Fact]
    public async Task Bill_80_of_100_bags_and_1500_of_2000_bricks_then_bring_the_rest_back()
    {
        var shop = await SignUpAsync();
        var cement = await Product(shop, "OPC Cement", "bag", 550m);
        var bricks = await Product(shop, "Red Bricks", "piece", 5m);
        var builder = await KhataTests.CreateCustomerAsync(shop, "Ahuja Builders");

        // 3a: 100 bags and 2,000 bricks go out on a challan: stock leaves, the khata doesn't move.
        var challan = await (await shop.PostJsonAsync("/api/v1/challans", new
        {
            id = Guid.CreateVersion7(), customerId = builder,
            lines = new[] { new { productId = cement, quantity = 100m, unitPrice = 550m }, new { productId = bricks, quantity = 2000m, unitPrice = 5m } },
        })).ReadAsync<ChallanDto>();
        Assert.Equal("pending", challan.Status);
        Assert.Equal((-100m, -2000m), (await Stock(shop, cement), await Stock(shop, bricks)));

        // 3d: bill 80 bags and 1,500 bricks; the challan is partly billed with 20 bags and 500 bricks left.
        var bill = await (await shop.PostJsonAsync("/api/v1/challans/invoice", new
        {
            id = Guid.CreateVersion7(), challanIds = new[] { challan.Id }, paidAmount = 0m,
            lines = new[] { new { challanId = challan.Id, index = 0, quantity = 80m }, new { challanId = challan.Id, index = 1, quantity = 1500m } },
        })).ReadAsync<BillDto>();
        Assert.Equal(80m * 550m + 1500m * 5m, bill.Total);
        Assert.Equal(bill.Total, (await shop.GetJsonAsync<StatementDto>($"/api/v1/customers/{builder}/statement")).ClosingBalance);
        var partly = Assert.Single(await shop.GetJsonAsync<List<ChallanDto>>($"/api/v1/challans?customerId={builder}&status=partly"));
        Assert.Equal([20m, 500m], partly.Left!);
        Assert.Equal(20m * 550m + 500m * 5m, partly.LeftAmount); // ₹13,500, as on BUSY's screen
        Assert.Equal((-100m, -2000m), (await Stock(shop, cement), await Stock(shop, bricks))); // not taken twice

        // Can't bill more than is left.
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/challans/invoice", new
        {
            id = Guid.CreateVersion7(), challanIds = new[] { challan.Id }, paidAmount = 0m, lines = new[] { new { challanId = challan.Id, index = 0, quantity = 21m } },
        })).StatusCode);

        // 4a/4b: the site didn't take the rest: only the 20 bags and 500 bricks come back; the khata stays; it is cleared.
        var back = await (await shop.PostJsonAsync($"/api/v1/challans/{challan.Id}/back", new { id = Guid.CreateVersion7() })).ReadAsync<ChallanDto>();
        Assert.Equal(("cleared", 0m), (back.Status, back.LeftAmount));
        Assert.Equal((-80m, -1500m), (await Stock(shop, cement), await Stock(shop, bricks)));
        Assert.Equal(bill.Total, (await shop.GetJsonAsync<StatementDto>($"/api/v1/customers/{builder}/statement")).ClosingBalance);
        Assert.Empty(await shop.GetJsonAsync<List<ChallanDto>>($"/api/v1/challans?customerId={builder}"));
        Assert.Single(await shop.GetJsonAsync<List<ChallanDto>>($"/api/v1/challans?customerId={builder}&status=cleared"));
        Assert.Equal(HttpStatusCode.Conflict, (await shop.PostJsonAsync($"/api/v1/challans/{challan.Id}/back", new { id = Guid.CreateVersion7() })).StatusCode);

        // Cancelling the bill opens what it billed again: 80 bags and 1,500 bricks to bill, the returned ones stay returned.
        (await shop.PostJsonAsync($"/api/v1/bills/{bill.Id}/cancel", new { reason = "wrong rate" })).EnsureSuccessStatusCode();
        var reopened = Assert.Single(await shop.GetJsonAsync<List<ChallanDto>>($"/api/v1/challans?customerId={builder}"));
        Assert.Equal([80m, 1500m], reopened.Left!);
    }

    private static async Task<Guid> Product(HttpClient shop, string name, string unit, decimal price)
    {
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id, name, unit, sellingPrice = price })).EnsureSuccessStatusCode();
        return id;
    }

    private static async Task<decimal> Stock(HttpClient shop, Guid id) => (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{id}")).Stock;

    private async Task<HttpClient> SignUpAsync()
    {
        var client = api.CreateClient();
        var auth = await (await client.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = "Ahuja Building Material", fullName = "Test Owner", phone = ApiFactory.NewPhone(), password = "secret123", language = "hi", type = "building_materials" })).ReadAsync<AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return client;
    }
}
