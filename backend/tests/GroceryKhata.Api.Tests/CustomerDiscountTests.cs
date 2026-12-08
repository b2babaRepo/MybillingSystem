using System.Net;
using System.Net.Http.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>Marg's party discount: a customer's own percent off the list, on every bill, above their group's.</summary>
[Collection(ApiCollection.Name)]
public sealed class CustomerDiscountTests(ApiFactory api)
{
    [Fact]
    public async Task A_customer_s_own_discount_beats_the_group_and_a_helper_may_bill_at_it()
    {
        var shop = await SignUpAsync("clothes");
        var settings = await shop.GetJsonAsync<GroceryKhata.Api.Shops.ShopSettingsDto>("/api/v1/shop");
        (await shop.PutAsJsonAsync("/api/v1/shop", settings with { DealerDiscountPercent = 5m, StaffMaxDiscountPercent = 2m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var shirt = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = shirt, name = "Formal shirt 40", unit = "piece", sellingPrice = 1000m, openingStock = 50m })).EnsureSuccessStatusCode();
        var party = Guid.CreateVersion7();
        await shop.PostJsonAsync("/api/v1/customers", new { id = party, name = "Gupta Garments" });
        (await shop.PutAsJsonAsync($"/api/v1/customers/{party}/price-group", new { priceGroup = "dealer" }, ApiFactory.Json)).EnsureSuccessStatusCode();

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync($"/api/v1/customers/{party}/discount", new { discountPercent = 95m }, ApiFactory.Json)).StatusCode);
        (await shop.PutAsJsonAsync($"/api/v1/customers/{party}/discount", new { discountPercent = 12m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        Assert.Equal(12m, (await shop.GetJsonAsync<List<CustomerDto>>("/api/v1/customers")).Single(c => c.Id == party).DiscountPercent);

        // The helper's own limit is 2%, but 12% off (₹880) is this customer's price: allowed. Below it is refused.
        var helper = await HelperOfAsync(shop);
        object Bill(decimal price) => new { id = Guid.CreateVersion7(), customerId = party, lines = new[] { new { productId = shirt, quantity = 1m, unitPrice = price } }, paidAmount = 0m };
        (await helper.PostJsonAsync("/api/v1/bills", Bill(880m))).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await helper.PostJsonAsync("/api/v1/bills", Bill(850m))).StatusCode);

        // Cleared: back to the dealer group's 5%, so ₹880 is now past the helper's limit.
        (await shop.PutAsJsonAsync($"/api/v1/customers/{party}/discount", new { discountPercent = 0m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        Assert.Null((await shop.GetJsonAsync<List<CustomerDto>>("/api/v1/customers")).Single(c => c.Id == party).DiscountPercent);
        Assert.Equal(HttpStatusCode.BadRequest, (await helper.PostJsonAsync("/api/v1/bills", Bill(880m))).StatusCode);
        (await helper.PostJsonAsync("/api/v1/bills", Bill(950m))).EnsureSuccessStatusCode();
    }

    [Fact]
    public async Task Sales_and_dues_add_up_by_route()
    {
        var shop = await SignUpAsync("kirana");
        var soap = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = soap, name = "Soap box", unit = "piece", sellingPrice = 500m, openingStock = 100m })).EnsureSuccessStatusCode();
        async Task<Guid> Customer(string name, string? route)
        {
            var id = Guid.CreateVersion7();
            await shop.PostJsonAsync("/api/v1/customers", new { id, name });
            if (route is not null)
            {
                (await shop.PutAsJsonAsync($"/api/v1/customers/{id}/route", new { route }, ApiFactory.Json)).EnsureSuccessStatusCode();
            }

            return id;
        }

        var a = await Customer("Ram Stores", "Station  Road");
        var b = await Customer("Shyam Stores", "station road");
        var c = await Customer("Gita Kirana", null);
        Assert.Equal("Station Road", (await shop.GetJsonAsync<List<CustomerDto>>("/api/v1/customers")).Single(x => x.Id == a).Route);
        object Bill(Guid who, decimal qty, decimal paid) => new { id = Guid.CreateVersion7(), customerId = who, lines = new[] { new { productId = soap, quantity = qty, unitPrice = 500m } }, paidAmount = paid };
        (await shop.PostJsonAsync("/api/v1/bills", Bill(a, 2, 0))).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/bills", Bill(b, 1, 500))).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/bills", Bill(c, 3, 1000))).EnsureSuccessStatusCode();

        var rows = await shop.GetJsonAsync<List<RouteSales>>("/api/v1/reports/routes");
        Assert.Equal(2, rows.Count);
        Assert.Equal(("Station Road", 2, 2, 1500m, 1000m), (rows[0].Route, rows[0].Customers, rows[0].Bills, rows[0].Sales, rows[0].Dues));
        Assert.Equal((null, 1, 1500m, 500m), (rows[1].Route, rows[1].Bills, rows[1].Sales, rows[1].Dues));
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync($"/api/v1/customers/{a}/route", new { route = new string('x', 41) }, ApiFactory.Json)).StatusCode);
    }

    [Fact]
    public async Task A_party_s_own_item_rate_is_listed_and_a_helper_may_bill_at_it()
    {
        var shop = await SignUpAsync("clothes");
        var settings = await shop.GetJsonAsync<GroceryKhata.Api.Shops.ShopSettingsDto>("/api/v1/shop");
        (await shop.PutAsJsonAsync("/api/v1/shop", settings with { StaffMaxDiscountPercent = 2m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var jeans = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = jeans, name = "Denim jeans 32", unit = "piece", sellingPrice = 1200m, mrp = 1500m, openingStock = 20m })).EnsureSuccessStatusCode();
        var party = Guid.CreateVersion7();
        await shop.PostJsonAsync("/api/v1/customers", new { id = party, name = "Sharma Boutique" });

        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync($"/api/v1/customers/{party}/rates", new { productId = jeans, rate = 1600m }, ApiFactory.Json)).StatusCode);
        (await shop.PutAsJsonAsync($"/api/v1/customers/{party}/rates", new { productId = jeans, rate = 950m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var helper = await HelperOfAsync(shop);
        Assert.Equal((950m, 1200m), (await helper.GetJsonAsync<List<CustomerItemRateDto>>($"/api/v1/customers/{party}/rates")).Single() is var r ? (r.Rate, r.ListPrice!.Value) : default);
        Assert.Equal(HttpStatusCode.Forbidden, (await helper.PutAsJsonAsync($"/api/v1/customers/{party}/rates", new { productId = jeans, rate = 900m }, ApiFactory.Json)).StatusCode);

        object Bill(Guid? who, decimal price) => new { id = Guid.CreateVersion7(), customerId = who, lines = new[] { new { productId = jeans, quantity = 1m, unitPrice = price } }, paidAmount = price };
        (await helper.PostJsonAsync("/api/v1/bills", Bill(party, 950m))).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await helper.PostJsonAsync("/api/v1/bills", Bill(party, 940m))).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await helper.PostJsonAsync("/api/v1/bills", Bill(null, 950m))).StatusCode);

        (await shop.PutAsJsonAsync($"/api/v1/customers/{party}/rates", new { productId = jeans, rate = 0m }, ApiFactory.Json)).EnsureSuccessStatusCode();
        Assert.Empty(await shop.GetJsonAsync<List<CustomerItemRateDto>>($"/api/v1/customers/{party}/rates"));
    }

    private async Task<HttpClient> SignUpAsync(string type)
    {
        var client = api.CreateClient();
        var auth = await (await client.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = $"Disc {type} {Guid.NewGuid():N}"[..30], fullName = "Suresh Verma", phone = ApiFactory.NewPhone(), password = "secret123", language = "hi", type })).ReadAsync<AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return client;
    }

    private async Task<HttpClient> HelperOfAsync(HttpClient owner)
    {
        var phone = ApiFactory.NewPhone();
        (await owner.PostJsonAsync("/api/v1/shop/staff", new { name = "Raju", phone, pin = "4826" })).EnsureSuccessStatusCode();
        var auth = await (await api.CreateClient().PostJsonAsync("/api/v1/auth/sign-in", new { phone, password = "4826" })).ReadAsync<AuthResponse>();
        var helper = api.CreateClient();
        helper.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        return helper;
    }
}
