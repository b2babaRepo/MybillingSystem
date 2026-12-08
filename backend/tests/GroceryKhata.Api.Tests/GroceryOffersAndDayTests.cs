using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;

namespace GroceryKhata.Api.Tests;

/// <summary>Marg's supermarket offers and the owner's day: free item on bill value, item limits, exceptions, point slabs.</summary>
[Collection(ApiCollection.Name)]
public sealed class GroceryOffersAndDayTests(ApiFactory api)
{
    [Fact]
    public async Task A_free_item_comes_with_a_big_enough_bill_and_a_helper_may_give_it()
    {
        var (shop, _) = await api.SignUpAsync("Free Item Mart");
        var (rice, sugar) = (Guid.CreateVersion7(), Guid.CreateVersion7());
        (await shop.PostJsonAsync("/api/v1/products", new { id = rice, name = "Rice", unit = "kg", sellingPrice = 100m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = sugar, name = "Sugar", unit = "kg", sellingPrice = 45m, costPrice = 40m })).EnsureSuccessStatusCode();
        var today = DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(5.5)).ToString("yyyy-MM-dd");
        var offer = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/offers", new { id = offer, name = "₹500 bill: sugar free", kind = "bill_free_item", value = 0m, startsOn = today, endsOn = today, scope = "items", productIds = new[] { sugar }, minBill = 500m, getQty = 1 })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/offers", new { id = Guid.CreateVersion7(), name = "No item", kind = "bill_free_item", value = 0m, startsOn = today, endsOn = today, scope = "items", productIds = Array.Empty<Guid>(), minBill = 500m, getQty = 1 })).StatusCode);
        var helper = await HelperAsync(shop);
        object Bill(decimal riceKg, decimal sugarKg) => new
        {
            id = Guid.CreateVersion7(), paidAmount = riceKg * 100m, paymentMode = "cash",
            lines = new object[] { new { productId = rice, name = "Rice", quantity = riceKg, unitPrice = 100m }, new { productId = sugar, name = "Sugar", quantity = sugarKg, unitPrice = 0m, offerId = offer } },
        };

        (await helper.PostJsonAsync("/api/v1/bills", Bill(5m, 1m))).EnsureSuccessStatusCode();
        var under = await helper.PostJsonAsync("/api/v1/bills", Bill(4m, 1m));
        Assert.Equal(HttpStatusCode.BadRequest, under.StatusCode);
        Assert.Contains("free only on a bill of ₹500", await under.Content.ReadAsStringAsync());
        Assert.Equal(HttpStatusCode.BadRequest, (await helper.PostJsonAsync("/api/v1/bills", Bill(6m, 2m))).StatusCode); // one free, not two

        // The free kilo is the offer's cost, not a "sold below cost" exception.
        var day = await shop.GetJsonAsync<DayExceptionsDto>("/api/v1/reports/day/exceptions");
        Assert.DoesNotContain(day.Exceptions, e => e.Kind == "below_cost");
        Assert.Equal(-40m, day.Bills.Single().Profit); // rice has no cost, so only the sugar counts: ₹40 given away
    }

    [Fact]
    public async Task A_helper_keeps_to_an_items_own_discount_limit_and_margin()
    {
        var (shop, _) = await api.SignUpAsync("Limits Mart");
        var (oil, ghee) = (Guid.CreateVersion7(), Guid.CreateVersion7());
        (await shop.PostJsonAsync("/api/v1/products", new { id = oil, name = "Oil", unit = "piece", sellingPrice = 200m, costPrice = 180m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = ghee, name = "Ghee", unit = "piece", sellingPrice = 600m, costPrice = 500m })).EnsureSuccessStatusCode();
        (await shop.PutJsonAsync($"/api/v1/products/{oil}/discount-rules", new { maxDiscountPercent = 0m })).EnsureSuccessStatusCode();
        (await shop.PutJsonAsync($"/api/v1/products/{ghee}/discount-rules", new { minMarginPercent = 15m })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutJsonAsync($"/api/v1/products/{ghee}/discount-rules", new { minMarginPercent = 120m })).StatusCode);
        var helper = await HelperAsync(shop);
        Task<HttpResponseMessage> Sell(HttpClient who, Guid item, decimal price) => who.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), paidAmount = price, paymentMode = "cash", lines = new[] { new { productId = item, name = item == oil ? "Oil" : "Ghee", quantity = 1m, unitPrice = price } } });

        // Oil: no discount at all for helpers, though the shop allows 10%.
        var oilOff = await Sell(helper, oil, 198m);
        Assert.Equal(HttpStatusCode.BadRequest, oilOff.StatusCode);
        Assert.Contains("at most 0%", await oilOff.Content.ReadAsStringAsync());
        // Ghee: 5% off is inside the shop's 10%, but ₹570 leaves under 15% over ₹500 (₹588.24 is the floor).
        var gheeLow = await Sell(helper, ghee, 570m);
        Assert.Equal(HttpStatusCode.BadRequest, gheeLow.StatusCode);
        Assert.Contains("15% margin", await gheeLow.Content.ReadAsStringAsync());
        (await Sell(helper, ghee, 590m)).EnsureSuccessStatusCode();
        (await Sell(shop, oil, 190m)).EnsureSuccessStatusCode(); // the owner decides

        var item = await shop.GetJsonAsync<JsonElement>($"/api/v1/products/{ghee}");
        Assert.Equal(15m, item.GetProperty("minMarginPercent").GetDecimal());

        // The owner's 5% off oil is past the item's own 0%: the day's exceptions show it.
        var day = await shop.GetJsonAsync<DayExceptionsDto>("/api/v1/reports/day/exceptions");
        var off = Assert.Single(day.Exceptions, e => e.Kind == "discount");
        Assert.Equal(("Oil", 5m), (off.Name, off.Percent));
    }

    [Fact]
    public async Task The_day_lists_price_changes_cost_jumps_cancels_and_short_stock()
    {
        var (shop, _) = await api.SignUpAsync("Exceptions Mart");
        var dal = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = dal, name = "Dal", unit = "kg", sellingPrice = 120m, costPrice = 100m, openingStock = 1m })).EnsureSuccessStatusCode();
        (await shop.PutJsonAsync($"/api/v1/products/{dal}", new { name = "Dal", unit = "kg", sellingPrice = 130m, costPrice = 110m })).EnsureSuccessStatusCode();
        var bill = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/bills", new { id = bill, paidAmount = 260m, paymentMode = "cash", lines = new[] { new { productId = dal, name = "Dal", quantity = 2m, unitPrice = 130m } } })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), paidAmount = 260m, paymentMode = "cash", lines = new[] { new { productId = dal, name = "Dal", quantity = 2m, unitPrice = 130m } } })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/bills/{bill}/cancel", new { reason = "Customer left" })).EnsureSuccessStatusCode();

        var day = await shop.GetJsonAsync<DayExceptionsDto>("/api/v1/reports/day/exceptions");
        Assert.Contains(day.Exceptions, e => e is { Kind: "rate_changed", Name: "Dal", From: 120m, To: 130m });
        Assert.Contains(day.Exceptions, e => e is { Kind: "cost_jump", Name: "Dal", Percent: 10m });
        Assert.Contains(day.Exceptions, e => e.Kind == "cancelled" && e.BillId == bill && e.Note == "Customer left");
        Assert.Equal(40m, Assert.Single(day.Bills).Profit); // the cancelled bill is out: 2 × (₹130 less ₹110)
        Assert.Contains(day.Exceptions, e => e is { Kind: "short_stock", Name: "Dal", To: -1m }); // 1 in hand, 2 sold
        var helper = await HelperAsync(shop);
        Assert.Equal(HttpStatusCode.Forbidden, (await helper.GetAsync("/api/v1/reports/day/exceptions")).StatusCode);
    }

    [Fact]
    public async Task Bigger_bills_earn_more_points_by_slab()
    {
        var (owner, _) = await api.SignUpAsync("Slab Points Mart");
        (await owner.PutAsJsonAsync("/api/v1/shop", new { name = "Slab Points Mart", loyaltyEarnPer = 100m, loyaltyPointValue = 1m })).EnsureSuccessStatusCode();
        (await owner.PutJsonAsync("/api/v1/shop/loyalty-slabs", new { slabs = new[] { new { from = 1000m, times = 2m }, new { from = 5000m, times = 3m } } })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PutJsonAsync("/api/v1/shop/loyalty-slabs", new { slabs = new[] { new { from = 1000m, times = 20m } } })).StatusCode);
        var customer = Guid.CreateVersion7();
        (await owner.PostJsonAsync("/api/v1/customers", new { id = customer, name = "Asha", phone = ApiFactory.NewPhone() })).EnsureSuccessStatusCode();
        async Task<int> AfterBill(decimal amount)
        {
            (await owner.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), customerId = customer, paidAmount = amount, paymentMode = "cash", lines = new[] { new { name = "Goods", quantity = 1m, unitPrice = amount } } })).EnsureSuccessStatusCode();
            return (await owner.GetJsonAsync<LoyaltyDto>($"/api/v1/customers/{customer}/loyalty")).Points;
        }

        Assert.Equal(5, await AfterBill(500m));        // 5 points
        Assert.Equal(5 + 24, await AfterBill(1200m));  // 12 × 2
        Assert.Equal(29 + 150, await AfterBill(5000m)); // 50 × 3
        Assert.Equal(2, (await owner.GetJsonAsync<JsonElement>("/api/v1/shop/loyalty-slabs")).GetArrayLength());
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
