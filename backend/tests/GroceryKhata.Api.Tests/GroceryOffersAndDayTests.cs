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
    public async Task Offer_extras_most_per_bill_a_brands_free_item_and_an_item_kept_out_of_offers()
    {
        var (shop, _) = await api.SignUpAsync("Offer Extras Mart");
        var (biscuit, toffee, sugar) = (Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7());
        (await shop.PostJsonAsync("/api/v1/products", new { id = biscuit, name = "Biscuit", unit = "piece", sellingPrice = 50m, manufacturer = "Parle" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = toffee, name = "Toffee", unit = "piece", sellingPrice = 10m, manufacturer = "Parle" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = sugar, name = "Sugar", unit = "kg", sellingPrice = 45m })).EnsureSuccessStatusCode();
        var today = DateTimeOffset.UtcNow.ToOffset(TimeSpan.FromHours(5.5)).ToString("yyyy-MM-dd");
        var (two, all, brand) = (Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7());
        (await shop.PostJsonAsync("/api/v1/offers", new { id = two, name = "Biscuit 10% (2 a bill)", kind = "percent", value = 10m, startsOn = today, endsOn = today, scope = "items", productIds = new[] { biscuit }, maxQty = 2 })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/offers", new { id = Guid.CreateVersion7(), name = "Bad limit", kind = "slab", value = 5m, minQty = 3m, startsOn = today, endsOn = today, scope = "all", maxQty = 2 })).StatusCode);
        (await shop.PostJsonAsync("/api/v1/offers", new { id = all, name = "Everything 10%", kind = "percent", value = 10m, startsOn = today, endsOn = today, scope = "all" })).EnsureSuccessStatusCode();
        // Any Parle item free on a ₹100 bill: the customer picks it.
        (await shop.PostJsonAsync("/api/v1/offers", new { id = brand, name = "Parle item free", kind = "bill_free_item", value = 0m, startsOn = today, endsOn = today, scope = "items", productIds = new[] { biscuit, toffee }, minBill = 100m, getQty = 1 })).EnsureSuccessStatusCode();
        // Sugar: no offers, and no discount for helpers.
        (await shop.PutJsonAsync($"/api/v1/products/{sugar}/discount-rules", new { maxDiscountPercent = 0m, noOffers = true })).EnsureSuccessStatusCode();
        Assert.True((await shop.GetJsonAsync<JsonElement>($"/api/v1/products/{sugar}")).GetProperty("noOffers").GetBoolean());
        var helper = await HelperAsync(shop);
        object Line(Guid item, string name, decimal qty, decimal price, Guid? offer = null) => new { productId = item, name, quantity = qty, unitPrice = price, offerId = offer };
        Task<HttpResponseMessage> Sell(decimal paid, params object[] lines) => helper.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), paidAmount = paid, paymentMode = "cash", lines });

        // Three biscuits can't all carry the 2-a-bill price; two at it and one at the regular price can.
        var three = await Sell(135m, Line(biscuit, "Biscuit", 3m, 45m, two));
        Assert.Equal(HttpStatusCode.BadRequest, three.StatusCode);
        Assert.Contains("is for 2 of Biscuit", await three.Content.ReadAsStringAsync());
        (await Sell(140m, Line(biscuit, "Biscuit", 2m, 45m, two), Line(biscuit, "Biscuit", 1m, 50m))).EnsureSuccessStatusCode();

        // Sugar is out of the shop-wide 10%: the helper can't sell it at the offer price.
        Assert.Equal(HttpStatusCode.BadRequest, (await Sell(40.5m, Line(sugar, "Sugar", 1m, 40.5m, all))).StatusCode);

        // The toffee the customer picked is the free one on a ₹100 bill.
        (await Sell(100m, Line(biscuit, "Biscuit", 2m, 50m), Line(toffee, "Toffee", 1m, 0m, brand))).EnsureSuccessStatusCode();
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

    [Fact]
    public async Task An_item_with_extra_points_earns_them_for_each_piece_paid_for()
    {
        var (owner, _) = await api.SignUpAsync("Bonus Points Mart");
        (await owner.PutAsJsonAsync("/api/v1/shop", new { name = "Bonus Points Mart", loyaltyEarnPer = 100m, loyaltyPointValue = 1m })).EnsureSuccessStatusCode();
        var oil = Guid.CreateVersion7();
        (await owner.PostJsonAsync("/api/v1/products", new { id = oil, name = "Oil tin", unit = "piece", sellingPrice = 150m })).EnsureSuccessStatusCode();
        (await owner.PutJsonAsync($"/api/v1/products/{oil}/discount-rules", new { bonusPoints = 5 })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await owner.PutJsonAsync($"/api/v1/products/{oil}/discount-rules", new { bonusPoints = 5000 })).StatusCode);
        Assert.Equal(5, (await owner.GetJsonAsync<JsonElement>($"/api/v1/products/{oil}")).GetProperty("bonusPoints").GetInt32());
        var customer = Guid.CreateVersion7();
        (await owner.PostJsonAsync("/api/v1/customers", new { id = customer, name = "Asha", phone = ApiFactory.NewPhone() })).EnsureSuccessStatusCode();

        // Two tins (₹300): 3 points on the amount and 2 × 5 for the tins.
        (await owner.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), customerId = customer, paidAmount = 300m, paymentMode = "cash", lines = new[] { new { productId = oil, name = "Oil tin", quantity = 2m, unitPrice = 150m } } })).EnsureSuccessStatusCode();
        Assert.Equal(13, (await owner.GetJsonAsync<LoyaltyDto>($"/api/v1/customers/{customer}/loyalty")).Points);

        // Cleared: back to the bill's points only.
        (await owner.PutJsonAsync($"/api/v1/products/{oil}/discount-rules", new { bonusPoints = 0 })).EnsureSuccessStatusCode();
        (await owner.PostJsonAsync("/api/v1/bills", new { id = Guid.CreateVersion7(), customerId = customer, paidAmount = 150m, paymentMode = "cash", lines = new[] { new { productId = oil, name = "Oil tin", quantity = 1m, unitPrice = 150m } } })).EnsureSuccessStatusCode();
        Assert.Equal(14, (await owner.GetJsonAsync<LoyaltyDto>($"/api/v1/customers/{customer}/loyalty")).Points);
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
