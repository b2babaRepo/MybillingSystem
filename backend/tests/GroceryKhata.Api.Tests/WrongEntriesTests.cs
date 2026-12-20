using System.Net;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Planner;
using GroceryKhata.Api.Shops;

namespace GroceryKhata.Api.Tests;

/// <summary>
/// Found by running every shop type through real days and wrong entries: what a counter can mistype is refused with a
/// plain reason, and a shop owner can buy from other shops as any customer does.
/// </summary>
[Collection(ApiCollection.Name)]
public sealed class WrongEntriesTests(ApiFactory api)
{
    private static readonly DateOnly Today = DateOnly.FromDateTime(IndiaClock.Today);

    private static async Task RefusedAsync(HttpClient shop, string url, object body, HttpStatusCode status = HttpStatusCode.BadRequest)
    {
        var r = await shop.PostJsonAsync(url, body);
        Assert.True(r.StatusCode == status, $"{url} gave {(int)r.StatusCode}: {await r.Content.ReadAsStringAsync()}");
    }

    private static async Task DoneAsync(HttpClient shop, string url, object body)
    {
        var r = await shop.PostJsonAsync(url, body);
        Assert.True(r.IsSuccessStatusCode, $"{url} gave {(int)r.StatusCode}: {await r.Content.ReadAsStringAsync()}");
    }

    [Fact]
    public async Task A_correction_never_takes_stock_below_zero()
    {
        var (shop, _) = await api.SignUpAsync();
        (await shop.PutJsonAsync("/api/v1/shop", new { name = "Stock Store", blockBelowStock = true })).EnsureSuccessStatusCode();
        var sugar = Guid.CreateVersion7();
        await DoneAsync(shop, "/api/v1/products", new { id = sugar, name = "Sugar", unit = "kg", sellingPrice = 46m, openingStock = 5m });
        await RefusedAsync(shop, "/api/v1/stock-movements", new { id = Guid.CreateVersion7(), productId = sugar, kind = "adjustment", quantity = -6m, reason = "damage" });
        await DoneAsync(shop, "/api/v1/stock-movements", new { id = Guid.CreateVersion7(), productId = sugar, kind = "adjustment", quantity = -5m, reason = "damage" });
        Assert.Equal(0m, (await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{sugar}")).Stock);
    }

    [Fact]
    public async Task A_dish_nobody_counts_is_saved_so_and_bills_with_no_stock()
    {
        var (shop, _) = await api.SignUpAsync("Spice Kitchen");
        var dal = Guid.CreateVersion7();
        await DoneAsync(shop, "/api/v1/products", new { id = dal, name = "Dal fry", unit = "piece", sellingPrice = 160m, uncounted = true });
        Assert.True((await shop.GetJsonAsync<ProductDto>($"/api/v1/products/{dal}")).Uncounted);
        await DoneAsync(shop, "/api/v1/bills", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = dal, quantity = 2m, unitPrice = 160m } }, paidAmount = 320m });
    }

    [Fact]
    public async Task A_lodge_takes_an_advance_from_a_guest_with_no_khata_and_it_comes_off_the_bill()
    {
        var (shop, _) = await api.SignUpAsync("Sunrise Lodge");
        var (room, stay) = (Guid.CreateVersion7(), Guid.CreateVersion7());
        await DoneAsync(shop, "/api/v1/rooms", new { id = room, name = "102", rate = 800m });
        object Stay(string phone) => new { id = stay, roomId = room, checkIn = Today, checkOut = Today.AddDays(1), guestName = "Rohit Kumar", phone, guests = 2 };
        await RefusedAsync(shop, "/api/v1/stays", Stay("12345"));
        await DoneAsync(shop, "/api/v1/stays", Stay("9822211133"));
        await RefusedAsync(shop, $"/api/v1/stays/{stay}/advance", new { amount = 0m, mode = "cash" });
        await DoneAsync(shop, $"/api/v1/stays/{stay}/advance", new { amount = 500m, mode = "cash" });
        var guest = (await shop.GetJsonAsync<StayDto>($"/api/v1/stays/{stay}")).CustomerId;
        Assert.NotNull(guest);
        Assert.Equal(-500m, (await shop.GetJsonAsync<List<CustomerDto>>("/api/v1/customers")).Single(c => c.Id == guest).Balance);
        await DoneAsync(shop, $"/api/v1/stays/{stay}/check-in", new { idType = "Aadhaar", idNumber = "4321" });
        await DoneAsync(shop, $"/api/v1/stays/{stay}/checkout", new { billId = Guid.CreateVersion7(), paidAmount = 300m, mode = "cash" });
        Assert.Equal(0m, (await shop.GetJsonAsync<List<CustomerDto>>("/api/v1/customers")).Single(c => c.Id == guest).Balance);
    }

    [Fact]
    public async Task One_table_one_party_and_two_halls_never_share_a_name()
    {
        var (shop, _) = await api.SignUpAsync("Spice Kitchen");
        object Book(string time, string table, string phone = "9822211133") => new { id = Guid.CreateVersion7(), date = Today.AddDays(1), time, people = 4, name = "Neha", phone, table };
        await RefusedAsync(shop, "/api/v1/table-bookings", Book("20:00", "T4", "98222"));
        await DoneAsync(shop, "/api/v1/table-bookings", Book("20:00", "T4"));
        await RefusedAsync(shop, "/api/v1/table-bookings", Book("21:00", "t4"), HttpStatusCode.Conflict);
        await DoneAsync(shop, "/api/v1/table-bookings", Book("22:00", "T4"));
        await DoneAsync(shop, "/api/v1/table-bookings", Book("20:00", "T5"));

        await DoneAsync(shop, "/api/v1/venues", new { id = Guid.CreateVersion7(), name = "Main hall", capacity = 300 });
        await RefusedAsync(shop, "/api/v1/venues", new { id = Guid.CreateVersion7(), name = "main HALL", capacity = 100 }, HttpStatusCode.Conflict);
    }

    [Fact]
    public async Task Gold_is_never_bought_above_its_selling_rate_and_a_farmer_is_never_paid_more_than_is_due()
    {
        var (shop, _) = await api.SignUpAsync("Mixed Store");
        await RefusedAsync(shop, "/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 916, sellPerGram = 11_500m, buyPerGram = 12_000m } } });
        await DoneAsync(shop, "/api/v1/jewellery/rates", new { rates = new[] { new { metal = "gold", purity = 916, sellPerGram = 11_500m, buyPerGram = 11_200m } } });

        var farmer = Guid.CreateVersion7();
        await RefusedAsync(shop, "/api/v1/dairy/farmers", new { id = farmer, name = "Ramesh Yadav", phone = "123", defaultKind = "buffalo" });
        await DoneAsync(shop, "/api/v1/dairy/farmers", new { id = farmer, name = "Ramesh Yadav", phone = "9822211144", defaultKind = "buffalo" });
        await RefusedAsync(shop, $"/api/v1/dairy/farmers/{farmer}/entries", new { id = Guid.CreateVersion7(), kind = "payout", amount = 500m, mode = "cash" });
        await DoneAsync(shop, $"/api/v1/dairy/farmers/{farmer}/entries", new { id = Guid.CreateVersion7(), kind = "advance", amount = 500m, mode = "cash" });
    }

    [Fact]
    public async Task A_shop_owner_shops_at_another_shop_like_any_customer()
    {
        var (salon, auth) = await api.SignUpAsync("Glow Salon");
        var (owner, _) = await api.SignUpAsync("Sharma General Store");
        var (dye, cut) = (Guid.CreateVersion7(), Guid.CreateVersion7());
        await DoneAsync(salon, "/api/v1/products", new { id = dye, name = "Hair colour", unit = "box", sellingPrice = 299m, openingStock = 5m });
        await DoneAsync(salon, "/api/v1/products", new { id = cut, name = "Haircut", unit = "piece", sellingPrice = 300m, isService = true, durationMinutes = 30 });
        var slug = auth.Memberships.Single().ShopSlug;

        // The owner's own shop is in their sign-in: it must not get in the way at someone else's shop.
        Assert.Null((await owner.GetJsonAsync<CheckoutInfoDto>($"/api/v1/me/checkout/{auth.ShopId}")).Khata);
        // A service has no stock to run out of.
        var store = await owner.GetJsonAsync<StoreDto>($"/api/v1/store/{slug}");
        Assert.True(store.Items.Single(i => i.Id == cut).Available > 0);

        var order = Guid.CreateVersion7();
        await DoneAsync(owner, $"/api/v1/store/{slug}/orders", new { id = order, name = "Ramesh", phone = "9822211155", fulfilment = "pickup", payment = "cash", lines = new[] { new { productId = dye, quantity = 1m } } });
        await DoneAsync(owner, $"/api/v1/me/orders/{order}/add", new { lines = new[] { new { productId = dye, quantity = 1m } } });
        Assert.Equal(2m, (await owner.GetJsonAsync<List<OrderDto>>("/api/v1/me/orders")).Single(o => o.Id == order).Lines.Single().Quantity);
        await DoneAsync(owner, $"/api/v1/me/orders/{order}/cancel", new { });
    }
}
