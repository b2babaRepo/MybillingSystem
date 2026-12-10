using System.Net;
using System.Net.Http.Json;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Shops;

namespace GroceryKhata.Api.Tests;

/// <summary>
/// A hotel with a restaurant: room service put on the guest's room, every occupant on the police register, rooms
/// cleaned after checkout, room GST by each night's price, GST on advances, and food at 18% in specified premises.
/// </summary>
[Collection(ApiCollection.Name)]
public sealed class HotelTests(ApiFactory api)
{
    [Fact]
    public async Task Room_service_goes_on_the_room_and_every_guest_is_on_the_register()
    {
        var shop = await LodgeAsync();
        var room = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/rooms", new { id = room, name = "201", rate = 2000m })).EnsureSuccessStatusCode();
        var dish = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = dish, name = "Paneer Tikka", unit = "piece", sellingPrice = 260m, gstRate = 5m, hsnCode = "996331" })).EnsureSuccessStatusCode();
        var today = DateOnly.FromDateTime(DateTime.Today);
        var stayId = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/stays", new { id = stayId, roomId = room, checkIn = today, checkOut = today.AddDays(1), guestName = "Anil Mehta", phone = "9876500011", guests = 3 })).EnsureSuccessStatusCode();

        // A room service order can't go on a guest who hasn't arrived.
        var order = Guid.CreateVersion7();
        await shop.PostJsonAsync("/api/v1/table-orders", new { id = order, table = "Room 201", kind = "room_service" });
        await shop.PostJsonAsync($"/api/v1/table-orders/{order}/kot", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = dish, quantity = 2m } } });
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/table-orders/{order}/settle", new { billId = Guid.CreateVersion7(), paidAmount = 0m, stayId })).StatusCode);

        // Check-in notes everyone in the room; a fourth person on a stay for three is refused.
        var three = new[] { new { name = "Rekha Mehta", idType = "Voter ID", idNumber = "ABC1234567" }, new { name = "Kabir Mehta", idType = "", idNumber = "" }, new { name = "Extra", idType = "", idNumber = "" } };
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/stays/{stayId}/check-in", new { idType = "Driving licence", idNumber = "RJ14 2020 0012345", others = three })).StatusCode);
        var stay = await (await shop.PostJsonAsync($"/api/v1/stays/{stayId}/check-in", new { idType = "Driving licence", idNumber = "RJ14 2020 0012345", others = three[..2] })).ReadAsync<StayDto>();
        Assert.Equal([("Rekha Mehta", "4567"), ("Kabir Mehta", (string?)null)], stay.Others!.Select(o => (o.Name, o.IdLast4)));

        var settled = await (await shop.PostJsonAsync($"/api/v1/table-orders/{order}/settle", new { billId = Guid.CreateVersion7(), paidAmount = 0m, stayId })).ReadAsync<TableOrderDto>();
        Assert.Equal((TableOrderStatus.Billed, (Guid?)null, (Guid?)stayId), (settled.Status, settled.BillId, settled.StayId));
        stay = await shop.GetJsonAsync<StayDto>($"/api/v1/stays/{stayId}");
        var roomService = Assert.Single(stay.Charges);
        Assert.Equal(("Room service: Paneer Tikka", 520m, (decimal?)5m, true), (roomService.Name, roomService.Amount, roomService.GstRate, roomService.RoomService));

        // Checkout: the room at 5% and the dishes at their own 5%, as items; then the room waits for cleaning.
        var billId = Guid.CreateVersion7();
        (await shop.PostJsonAsync($"/api/v1/stays/{stayId}/checkout", new { billId, paidAmount = 2520m, mode = "cash" })).EnsureSuccessStatusCode();
        var bill = (await shop.GetJsonAsync<BillView>($"/api/v1/bills/{billId}")).Bill;
        Assert.Contains(bill.Lines, l => l.ProductId == dish && l.Quantity == 2m && l.GstRate == 5m);
        Assert.Contains(bill.Lines, l => l.ProductId == null && l.HsnCode == "996311" && l.GstRate == 5m);
        var board = await shop.GetJsonAsync<List<RoomBoardRow>>("/api/v1/rooms/board");
        Assert.Equal(RoomState.Dirty, board.Single(r => r.Room.Id == room).Housekeeping);

        var register = await shop.GetJsonAsync<List<RegisterRowDto>>("/api/v1/stays/register");
        Assert.Equal(["Anil Mehta", "Rekha Mehta", "Kabir Mehta"], register.Select(r => r.Name));
        Assert.True(register[0].MainGuest && register[0].CheckedOutAt is not null);
    }

    [Fact]
    public async Task An_out_of_order_room_takes_no_guest_and_a_clean_room_is_ready_again()
    {
        var shop = await LodgeAsync();
        var room = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/rooms", new { id = room, name = "305", rate = 1500m })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync($"/api/v1/rooms/{room}/housekeeping", new { state = "out_of_order" })).StatusCode);
        (await shop.PostJsonAsync($"/api/v1/rooms/{room}/housekeeping", new { state = "out_of_order", note = "AC repair" })).EnsureSuccessStatusCode();
        var today = DateOnly.FromDateTime(DateTime.Today);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/stays", new { id = Guid.CreateVersion7(), roomId = room, checkIn = today, checkOut = today.AddDays(1), guestName = "Walk-in", guests = 1 })).StatusCode);
        // Next week is fine: the repair will be done by then.
        (await shop.PostJsonAsync("/api/v1/stays", new { id = Guid.CreateVersion7(), roomId = room, checkIn = today.AddDays(7), checkOut = today.AddDays(8), guestName = "Booked ahead", guests = 1 })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/rooms/{room}/housekeeping", new { state = "clean" })).EnsureSuccessStatusCode();
        var row = (await shop.GetJsonAsync<List<RoomBoardRow>>("/api/v1/rooms/board")).Single(r => r.Room.Id == room);
        Assert.Equal((RoomState.Clean, (string?)null), (row.Housekeeping, row.HousekeepingNote));
    }

    [Fact]
    public async Task Room_GST_goes_by_each_night_so_a_festival_night_above_7500_is_billed_at_18_percent()
    {
        var shop = await LodgeAsync();
        var room = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/rooms", new { id = room, name = "Suite", rate = 7000m })).EnsureSuccessStatusCode();
        var today = DateOnly.FromDateTime(DateTime.Today);
        (await shop.PostJsonAsync("/api/v1/room-rates", new { id = Guid.CreateVersion7(), name = "New Year", from = today.AddDays(1), to = today.AddDays(1), rate = 9000m })).EnsureSuccessStatusCode();
        var guest = await KhataTests.CreateCustomerAsync(shop, "Ritu Jain");
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/stays", new { id, roomId = room, checkIn = today, checkOut = today.AddDays(3), customerId = guest, guests = 2 })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/stays/{id}/check-in", new { idType = "Passport", idNumber = "P7654321" })).EnsureSuccessStatusCode();
        var billId = Guid.CreateVersion7();
        var co = await shop.PostJsonAsync($"/api/v1/stays/{id}/checkout", new { billId, paidAmount = 0m }); Assert.True(co.IsSuccessStatusCode, await co.Content.ReadAsStringAsync());
        var lines = (await shop.GetJsonAsync<BillView>($"/api/v1/bills/{billId}")).Bill.Lines;
        // ₹7,000 + ₹9,000 + ₹7,000: two nights at 5%, the ₹9,000 night at 18% (the average, ₹7,667, would have put all three at 18%).
        Assert.Equal([(14000m, (decimal?)5m), (9000m, (decimal?)18m)], lines.Select(l => (l.Amount, l.GstRate)));
    }

    [Fact]
    public async Task An_advance_for_a_room_not_yet_billed_shows_the_GST_due_on_it()
    {
        var shop = await LodgeAsync();
        var room = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/rooms", new { id = room, name = "102", rate = 1800m })).EnsureSuccessStatusCode();
        var customer = await KhataTests.CreateCustomerAsync(shop, "Travel Desk Pvt Ltd");
        var today = DateOnly.FromDateTime(DateTime.Today);
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/stays", new { id, roomId = room, checkIn = today.AddDays(40), checkOut = today.AddDays(42), customerId = customer, guests = 2 })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/stays/{id}/advance", new { amount = 1050m, mode = "upi" })).EnsureSuccessStatusCode();
        var row = Assert.Single(await shop.GetJsonAsync<List<AdvanceGstDto>>("/api/v1/stays/advances"));
        Assert.Equal((1050m, 5m, 1000m, 50m, false), (row.Amount, row.GstRate, row.Taxable, row.Gst, row.BilledLater));
    }

    [Fact]
    public async Task Food_in_specified_premises_is_18_percent_and_the_owner_can_declare_it()
    {
        var shop = await LodgeAsync();
        var premises = await shop.GetJsonAsync<TableOrders.PremisesDto>("/api/v1/table-orders/premises");
        Assert.False(premises.Specified); // no room above ₹7,500 last year
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PutAsJsonAsync("/api/v1/table-orders/premises", new { setting = "maybe" }, ApiFactory.Json)).StatusCode);
        Assert.True((await (await shop.PutAsJsonAsync("/api/v1/table-orders/premises", new { setting = "specified" }, ApiFactory.Json)).ReadAsync<TableOrders.PremisesDto>()).Specified);

        var dish = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = dish, name = "Dal Makhani", unit = "piece", sellingPrice = 300m, gstRate = 5m, hsnCode = "996331" })).EnsureSuccessStatusCode();
        var order = Guid.CreateVersion7();
        await shop.PostJsonAsync("/api/v1/table-orders", new { id = order, table = "T1", covers = 2 });
        await shop.PostJsonAsync($"/api/v1/table-orders/{order}/kot", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = dish, quantity = 1m } } });
        var billId = Guid.CreateVersion7();
        var st = await shop.PostJsonAsync($"/api/v1/table-orders/{order}/settle", new { billId, paidAmount = 300m, mode = "cash" }); Assert.True(st.IsSuccessStatusCode, await st.Content.ReadAsStringAsync());
        Assert.Equal(18m, Assert.Single((await shop.GetJsonAsync<BillView>($"/api/v1/bills/{billId}")).Bill.Lines).GstRate);
    }

    [Fact]
    public async Task A_guest_who_is_in_moves_room_from_today_and_the_night_audit_counts_the_room_sold()
    {
        var shop = await LodgeAsync();
        var (small, big, third) = (Guid.CreateVersion7(), Guid.CreateVersion7(), Guid.CreateVersion7());
        (await shop.PostJsonAsync("/api/v1/rooms", new { id = small, name = "101", rate = 1000m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/rooms", new { id = big, name = "301", rate = 2000m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/rooms", new { id = third, name = "302", rate = 2000m })).EnsureSuccessStatusCode();
        var today = DateOnly.FromDateTime(DateTime.Today);
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/stays", new { id, roomId = small, checkIn = today, checkOut = today.AddDays(2), guestName = "Sunil Rao", guests = 2 })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/stays/{id}/check-in", new { idType = "PAN", idNumber = "ABCDE1234F" })).EnsureSuccessStatusCode();
        // 302 is taken tomorrow, so the guest can't move there.
        (await shop.PostJsonAsync("/api/v1/stays", new { id = Guid.CreateVersion7(), roomId = third, checkIn = today.AddDays(1), checkOut = today.AddDays(2), guestName = "Next", guests = 1 })).EnsureSuccessStatusCode();
        Assert.Equal(HttpStatusCode.Conflict, (await shop.PostJsonAsync($"/api/v1/stays/{id}/move", new { roomId = third })).StatusCode);

        // An upgrade charged at the new room's price for the nights left (both nights: the stay began today).
        var moved = await (await shop.PostJsonAsync($"/api/v1/stays/{id}/move", new { roomId = big, keepRate = false })).ReadAsync<StayDto>();
        Assert.Equal(("301", 4000m), (moved.RoomName, moved.RoomTotal));
        Assert.Contains("Moved from room 101", moved.Note);
        var board = await shop.GetJsonAsync<List<RoomBoardRow>>("/api/v1/rooms/board");
        Assert.Equal(RoomState.Dirty, board.Single(r => r.Room.Id == small).Housekeeping);

        // A guest in 101 for two nights who leaves the same day didn't stay tonight: a departure, not a room sold.
        var early = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/stays", new { id = early, roomId = small, checkIn = today, checkOut = today.AddDays(2), customerId = await KhataTests.CreateCustomerAsync(shop, "Day guest"), guests = 1 })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/stays/{early}/check-in", new { idType = "PAN", idNumber = "PQRSX9876Z" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/stays/{early}/checkout", new { billId = Guid.CreateVersion7(), paidAmount = 0m })).EnsureSuccessStatusCode();

        var audit = await shop.GetJsonAsync<NightAuditDto>($"/api/v1/stays/night-audit?date={today:yyyy-MM-dd}");
        Assert.Equal((3, 1, 33.3m, 2000m, 2000m, 2, 1, 1), (audit.Rooms, audit.Sold, audit.Occupancy, audit.RoomRevenue, audit.AverageRate, audit.Guests, audit.Arrivals, audit.Departures));
        Assert.Equal("sold", audit.RoomList.Single(r => r.Room == "301").State);
    }

    [Fact]
    public async Task An_app_payout_is_checked_against_sales_less_commission_GST_and_TDS()
    {
        var shop = await LodgeAsync();
        var dish = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/products", new { id = dish, name = "Thali", unit = "piece", sellingPrice = 500m, gstRate = 5m, hsnCode = "996331" })).EnsureSuccessStatusCode();
        for (var i = 0; i < 2; i++)
        {
            var order = Guid.CreateVersion7();
            await shop.PostJsonAsync("/api/v1/table-orders", new { id = order, kind = "zomato" });
            await shop.PostJsonAsync($"/api/v1/table-orders/{order}/kot", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = dish, quantity = 1m } } });
            (await shop.PostJsonAsync($"/api/v1/table-orders/{order}/settle", new { billId = Guid.CreateVersion7(), paidAmount = 500m, mode = "upi" })).EnsureSuccessStatusCode();
        }

        var before = await shop.GetJsonAsync<AppPayoutsDto>("/api/v1/table-orders/app-payouts");
        Assert.Equal((TableOrderKind.Zomato, 2, 1000m), (Assert.Single(before.Pending).App, before.Pending[0].Orders, before.Pending[0].Sales));

        // ₹1,000 of orders at 20%: commission ₹200 + GST ₹36 + TDS ₹1 = ₹763 due; ₹700 came.
        var today = DateOnly.FromDateTime(DateTime.Today);
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/table-orders/app-payouts", new { id = Guid.CreateVersion7(), app = "dine_in", from = today, to = today, received = 700m, commissionPercent = 20m })).StatusCode);
        var after = await (await shop.PostJsonAsync("/api/v1/table-orders/app-payouts", new { id = Guid.CreateVersion7(), app = "zomato", from = today, to = today, received = 700m, commissionPercent = 20m, reference = "ZPAY123" })).ReadAsync<AppPayoutsDto>();
        var payout = Assert.Single(after.Payouts);
        Assert.Equal((2, 1000m, 200m, 36m, 1m, 763m, 63m), (payout.Orders, payout.Sales, payout.Commission, payout.CommissionGst, payout.Tds, payout.Expected, payout.Short));
        Assert.Empty(after.Pending);
    }

    [Fact]
    public async Task The_kitchen_count_shows_what_recipes_used_and_the_day_report_keeps_service_charge_apart()
    {
        var shop = await LodgeAsync();
        var (rice, dish) = (Guid.CreateVersion7(), Guid.CreateVersion7());
        (await shop.PostJsonAsync("/api/v1/products", new { id = rice, name = "Basmati rice", unit = "kg", sellingPrice = 120m, costPrice = 100m, openingStock = 10m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/products", new { id = dish, name = "Jeera Rice", unit = "piece", sellingPrice = 200m, gstRate = 5m, hsnCode = "996331" })).EnsureSuccessStatusCode();
        (await shop.PutAsJsonAsync("/api/v1/dish-recipes", new { dishId = dish, parts = new[] { new { ingredientId = rice, perPortion = 0.2m } } }, ApiFactory.Json)).EnsureSuccessStatusCode();
        var order = Guid.CreateVersion7();
        await shop.PostJsonAsync("/api/v1/table-orders", new { id = order, table = "T1", covers = 2 });
        await shop.PostJsonAsync($"/api/v1/table-orders/{order}/kot", new { id = Guid.CreateVersion7(), lines = new[] { new { productId = dish, quantity = 3m } } });
        (await shop.PostJsonAsync($"/api/v1/table-orders/{order}/settle", new { billId = Guid.CreateVersion7(), paidAmount = 660m, mode = "cash", serviceChargePercent = 10m })).EnsureSuccessStatusCode();

        var item = Assert.Single(await shop.GetJsonAsync<List<KitchenItemDto>>("/api/v1/dish-recipes/kitchen-count"));
        Assert.Equal(("Basmati rice", 9.4m, 0.6m), (item.Name, item.Books, item.UsedToday));
        var day = await shop.GetJsonAsync<TableDaySummaryDto>("/api/v1/table-orders/day");
        Assert.Equal((600m, 60m), (day.Sales, day.ServiceCharge));
    }

    private async Task<HttpClient> LodgeAsync()
    {
        var client = api.CreateClient();
        var auth = await (await client.PostJsonAsync("/api/v1/auth/sign-up",
            new { shopName = $"Hotel {Guid.NewGuid():N}"[..20], fullName = "Mohan Lal", phone = ApiFactory.NewPhone(), password = "secret123", language = "hi", type = "lodge" })).ReadAsync<AuthResponse>();
        client.DefaultRequestHeaders.Authorization = new System.Net.Http.Headers.AuthenticationHeaderValue("Bearer", auth.AccessToken);
        var settings = await client.GetJsonAsync<ShopSettingsDto>("/api/v1/shop");
        (await client.PutAsJsonAsync("/api/v1/shop", settings with { Gstin = "08ABCDE1234F1Z0" }, ApiFactory.Json)).EnsureSuccessStatusCode();
        return client;
    }
}
