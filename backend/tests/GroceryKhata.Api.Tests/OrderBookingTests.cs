using System.Net;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>
/// BUSY case 2 (webinar 9:24–13:15) with their party and items: Furniture Point orders a modular wardrobe and a study
/// table, from a quotation, to deliver in 10 days; the goods go on a challan for the order (case 3b), a second challan
/// for more than is left is refused (4c), and what comes back is still to go.
/// </summary>
[Collection(ApiCollection.Name)]
public sealed class OrderBookingTests(ApiFactory api)
{
    [Fact]
    public async Task Quotation_becomes_an_order_which_goes_on_a_challan_once()
    {
        var shop = api.CreateClient();
        var auth = await (await shop.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = "Furniture House", fullName = "Test Owner", phone = ApiFactory.NewPhone(), password = "secret123", language = "hi", type = "building_materials" })).ReadAsync<AuthResponse>();
        shop.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        var wardrobe = Guid.CreateVersion7();
        var table = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = wardrobe, name = "Modular Wardrobe", unit = "piece", sellingPrice = 25000m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = table, name = "Study Table", unit = "piece", sellingPrice = 6000m })).EnsureSuccessStatusCode();
        var party = await KhataTests.CreateCustomerAsync(shop, "Furniture Point");

        // 2b: the quotation, then the order made from it; the quotation shows billed (taken by the order).
        var quote = await (await shop.PostJsonAsync("/api/v1/estimates", new
        {
            id = Guid.CreateVersion7(), customerId = party,
            lines = new object[] { new { productId = wardrobe, quantity = 2m, unitPrice = 25000m }, new { productId = table, quantity = 2m, unitPrice = 6000m } },
        })).ReadAsync<EstimateDto>();
        var orderId = Guid.CreateVersion7();
        var due = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(10));
        var order = await (await shop.PostJsonAsync("/api/v1/sale-orders", new
        {
            id = orderId, customerId = party, dueOn = due,
            lines = new object[] { new { productId = wardrobe, quantity = 2m, unitPrice = 25000m }, new { productId = table, quantity = 2m, unitPrice = 6000m } },
        })).ReadAsync<SaleOrderDto>();
        Assert.Equal((due, 62000m), (order.DueOn, order.PendingValue)); // 2a
        Assert.Equal("billed", (await (await shop.PostJsonAsync($"/api/v1/estimates/{quote.Id}/billed", new { billId = orderId })).ReadAsync<EstimateDto>()).Status);

        // 2c: no stock moved, nothing on the khata.
        Assert.Equal(0m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{wardrobe}")).Stock);

        // 3b: both wardrobes and one table go on a challan for the order: the order counts them delivered.
        var challan = await (await shop.PostJsonAsync("/api/v1/challans", new
        {
            id = Guid.CreateVersion7(), customerId = party, saleOrderId = orderId,
            lines = new[] { new { productId = wardrobe, quantity = 2m, unitPrice = 25000m }, new { productId = table, quantity = 1m, unitPrice = 6000m } },
        })).ReadAsync<ChallanDto>();
        var after = await shop.GetJsonAsync<SaleOrderDto>($"/api/v1/sale-orders/{orderId}");
        Assert.Equal((6000m, "part"), (after.PendingValue, after.State));

        // 4c: a second challan for the wardrobes again is refused.
        var again = await shop.PostJsonAsync("/api/v1/challans", new
        {
            id = Guid.CreateVersion7(), customerId = party, saleOrderId = orderId,
            lines = new[] { new { productId = wardrobe, quantity = 1m, unitPrice = 25000m } },
        });
        Assert.Equal(HttpStatusCode.BadRequest, again.StatusCode);

        // One wardrobe comes back: it is still to go on the order.
        (await shop.PostJsonAsync($"/api/v1/challans/{challan.Id}/back", new
        {
            id = Guid.CreateVersion7(), lines = new[] { new { challanId = challan.Id, index = 0, quantity = 1m } },
        })).EnsureSuccessStatusCode();
        Assert.Equal(31000m, (await shop.GetJsonAsync<SaleOrderDto>($"/api/v1/sale-orders/{orderId}")).PendingValue);

        // A cancelled order gives the quotation back (a fresh order with nothing delivered).
        var order2 = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/sale-orders", new { id = order2, customerId = party, lines = new object[] { new { productId = table, quantity = 1m, unitPrice = 6000m } } })).EnsureSuccessStatusCode();
        var quote2 = await (await shop.PostJsonAsync("/api/v1/estimates", new { id = Guid.CreateVersion7(), customerId = party, lines = new object[] { new { productId = table, quantity = 1m, unitPrice = 6000m } } })).ReadAsync<EstimateDto>();
        (await shop.PostJsonAsync($"/api/v1/estimates/{quote2.Id}/billed", new { billId = order2 })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/sale-orders/{order2}/cancel", new { })).EnsureSuccessStatusCode();
        Assert.Equal("open", (await shop.GetJsonAsync<EstimateDto>($"/api/v1/estimates/{quote2.Id}")).Status);
    }
}
