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
        var today = DateOnly.FromDateTime(IndiaClock.Today);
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
        var today = DateOnly.FromDateTime(IndiaClock.Today);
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
        var today = DateOnly.FromDateTime(IndiaClock.Today);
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
        var today = DateOnly.FromDateTime(IndiaClock.Today);
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/stays", new { id, roomId = room, checkIn = today.AddDays(40), checkOut = today.AddDays(42), customerId = customer, guests = 2 })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/stays/{id}/advance", new { amount = 1050m, mode = "upi" })).EnsureSuccessStatusCode();
        var row = Assert.Single(await shop.GetJsonAsync<List<AdvanceGstDto>>("/api/v1/stays/advances"));
        Assert.Equal((1050m, 5m, 1000m, 50m, false), (row.Amount, row.GstRate, row.Taxable, row.Gst, row.BilledLater));
    }

    [Fact]
    public async Task An_advance_already_on_the_checkout_bill_cannot_be_removed_but_one_before_checkout_can()
    {
        var shop = await LodgeAsync();
        var room = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/rooms", new { id = room, name = "101", rate = 1500m })).EnsureSuccessStatusCode();
        var customer = await KhataTests.CreateCustomerAsync(shop, "Ramesh Guest");
        var today = DateOnly.FromDateTime(IndiaClock.Today);
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/stays", new { id, roomId = room, checkIn = today, checkOut = today.AddDays(2), customerId = customer, guests = 2 })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/stays/{id}/advance", new { amount = 500m, mode = "cash" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/stays/{id}/advance", new { amount = 1000m, mode = "cash" })).EnsureSuccessStatusCode();
        var advances = (await shop.GetJsonAsync<StatementDto>($"/api/v1/customers/{customer}/statement")).Entries.Where(l => l.Note != null && l.Note.StartsWith("Advance: room stay #", StringComparison.Ordinal)).OrderBy(l => l.OccurredAt).ToList();
        Assert.Equal(2, advances.Count);

        // Before checkout a wrong advance can still go.
        (await shop.PostJsonAsync($"/api/v1/ledger-entries/{advances[0].Id}/reverse", new { id = Guid.CreateVersion7() })).EnsureSuccessStatusCode();

        (await shop.PostJsonAsync($"/api/v1/stays/{id}/check-in", new { idType = "Passport", idNumber = "P7654321" })).EnsureSuccessStatusCode();
        var co = await shop.PostJsonAsync($"/api/v1/stays/{id}/checkout", new { billId = Guid.CreateVersion7(), paidAmount = 2000m, mode = "cash" });
        Assert.True(co.IsSuccessStatusCode, await co.Content.ReadAsStringAsync());
        Assert.Equal(0m, (await shop.GetJsonAsync<StatementDto>($"/api/v1/customers/{customer}/statement")).Customer.Balance);

        // After it, the advance is part of the bill: the khata marks it (the app hides Remove) and removing it is refused,
        // or the guest would owe ₹1,000 on a closed stay.
        Assert.True((await shop.GetJsonAsync<StatementDto>($"/api/v1/customers/{customer}/statement")).Entries.Single(l => l.Id == advances[1].Id).OnBill);
        var refused = await shop.PostJsonAsync($"/api/v1/ledger-entries/{advances[1].Id}/reverse", new { id = Guid.CreateVersion7() });
        Assert.Equal(HttpStatusCode.Conflict, refused.StatusCode);
        Assert.Contains("stay #", await refused.Content.ReadAsStringAsync());
        Assert.Equal(0m, (await shop.GetJsonAsync<StatementDto>($"/api/v1/customers/{customer}/statement")).Customer.Balance);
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
        var today = DateOnly.FromDateTime(IndiaClock.Today);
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
        var today = DateOnly.FromDateTime(IndiaClock.Today);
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

    [Fact]
    public async Task A_past_night_in_the_audit_shows_the_room_a_moved_guest_slept_in_then()
    {
        var shop = await LodgeAsync();
        var (first, second) = (Guid.CreateVersion7(), Guid.CreateVersion7());
        (await shop.PostJsonAsync("/api/v1/rooms", new { id = first, name = "101", rate = 1000m })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/rooms", new { id = second, name = "301", rate = 2000m })).EnsureSuccessStatusCode();
        var today = DateOnly.FromDateTime(IndiaClock.Today);
        var id = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/stays", new { id, roomId = first, checkIn = today.AddDays(-1), checkOut = today.AddDays(2), guestName = "Late Arrival", guests = 1 })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/stays/{id}/check-in", new { idType = "PAN", idNumber = "ABCDE1234F" })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync($"/api/v1/stays/{id}/move", new { roomId = second })).EnsureSuccessStatusCode();

        var yesterday = await shop.GetJsonAsync<NightAuditDto>($"/api/v1/stays/night-audit?date={today.AddDays(-1):yyyy-MM-dd}");
        Assert.Equal(("sold", "empty"), (yesterday.RoomList.Single(r => r.Room == "101").State, yesterday.RoomList.Single(r => r.Room == "301").State));
        var tonight = await shop.GetJsonAsync<NightAuditDto>($"/api/v1/stays/night-audit?date={today:yyyy-MM-dd}");
        Assert.Equal(("empty", "sold"), (tonight.RoomList.Single(r => r.Room == "101").State, tonight.RoomList.Single(r => r.Room == "301").State));
    }

    [Fact]
    public void A_payout_statement_is_read_by_its_column_names_with_order_rows_grouped_by_UTR()
    {
        // Swiggy-style: a row per order, the order's net payout and the UTR it was paid under.
        var (orders, problem) = AppPayoutCsv.Read("""
            Swiggy payout statement,,,,
            Order ID,Order Date,Item Total,Net Payout (Rs),UTR No,Payout Date
            1001,02-12-2026 20:15,"1,200.00",900.50,UTR111,09-12-2026
            1002,05-12-2026 13:02,500.00,380.00,UTR111,09-12-2026
            1003,08-12-2026,300.00,220.00,UTR222,16-12-2026
            Total,,,"1,500.50",,
            """);
        Assert.Null(problem);
        Assert.Equal(2, orders.Count);
        Assert.Equal((new DateOnly(2026, 12, 2), new DateOnly(2026, 12, 5), (DateOnly?)new DateOnly(2026, 12, 9), 1280.50m, "UTR111", 2),
            (orders[0].From, orders[0].To, orders[0].PaidOn, orders[0].Received, orders[0].Reference, orders[0].Rows));

        // Zomato-style: a row per payout with its period.
        var (payouts, _) = AppPayoutCsv.Read("Payout Period Start\tPayout Period End\tSettlement Date\tAmount Credited\tUTR\n2026-11-24\t2026-11-30\t2026-12-03\t₹4,512.20\tZOM9\n");
        Assert.Equal((new DateOnly(2026, 11, 24), new DateOnly(2026, 11, 30), 4512.20m), (payouts.Single().From, payouts.Single().To, payouts.Single().Received));

        Assert.NotNull(AppPayoutCsv.Read("name,phone\nRam,98765").Problem);
    }

    [Fact]
    public async Task Importing_a_payout_file_previews_then_saves_each_payout_once()
    {
        var shop = await LodgeAsync();
        var csv = "Order Date,Net Payout,UTR\n01-12-2026,400,U1\n02-12-2026,350,U1\n03-12-2026,500,U2\n";
        var preview = await (await shop.PostJsonAsync("/api/v1/table-orders/app-payouts/csv", new { app = "swiggy", text = csv, commissionPercent = 22m, save = false })).ReadAsync<AppPayoutCsvResult>();
        Assert.Equal((2, 0, (AppPayoutsDto?)null), (preview.Found.Count, preview.Added, preview.Payouts));
        Assert.Empty((await shop.GetJsonAsync<AppPayoutsDto>("/api/v1/table-orders/app-payouts")).Payouts);

        var saved = await (await shop.PostJsonAsync("/api/v1/table-orders/app-payouts/csv", new { app = "swiggy", text = csv, commissionPercent = 22m, save = true })).ReadAsync<AppPayoutCsvResult>();
        Assert.Equal((2, 0), (saved.Added, saved.Skipped));
        Assert.Equal([500m, 750m], saved.Payouts!.Payouts.Select(p => p.Received));
        var again = await (await shop.PostJsonAsync("/api/v1/table-orders/app-payouts/csv", new { app = "swiggy", text = csv, commissionPercent = 22m, save = true })).ReadAsync<AppPayoutCsvResult>();
        Assert.Equal((0, 2), (again.Added, again.Skipped));
        Assert.Equal(HttpStatusCode.BadRequest, (await shop.PostJsonAsync("/api/v1/table-orders/app-payouts/csv", new { app = "swiggy", text = "a,b\n1,2", commissionPercent = 22m, save = true })).StatusCode);
    }

    [Fact]
    public void A_passport_reading_keeps_only_sane_values()
    {
        var guess = ClaudePassportReader.Parse("""
            { "surname": "CLARKE", "givenNames": "EMMA JANE", "nationality": "United Kingdom", "passportNumber": "12 345-678", "dateOfBirth": "1990-02-30",
              "sex": "f", "placeOfIssue": "HMPO", "dateOfIssue": "2020-05-01", "dateOfExpiry": "2030-05-01", "visaNumber": null, "visaType": "e-Tourist Visa", "visaExpiry": "soon" }
            """);
        Assert.Equal(("CLARKE", "12345678", (string?)null, "F", "2030-05-01", (string?)null), (guess.Surname, guess.PassportNumber, guess.DateOfBirth, guess.Sex, guess.DateOfExpiry, guess.VisaExpiry));
    }

    [Fact]
    public async Task Reading_a_passport_is_only_for_a_foreign_guest_with_AI_consent()
    {
        var shop = await LodgeAsync();
        var room = Guid.CreateVersion7();
        (await shop.PostJsonAsync("/api/v1/rooms", new { id = room, name = "401", rate = 3000m })).EnsureSuccessStatusCode();
        var today = DateOnly.FromDateTime(IndiaClock.Today);
        var (local, foreign) = (Guid.CreateVersion7(), Guid.CreateVersion7());
        (await shop.PostJsonAsync("/api/v1/stays", new { id = local, roomId = room, checkIn = today, checkOut = today.AddDays(1), guestName = "Local", guests = 1 })).EnsureSuccessStatusCode();
        (await shop.PostJsonAsync("/api/v1/stays", new { id = foreign, roomId = room, checkIn = today.AddDays(1), checkOut = today.AddDays(2), guestName = "Visitor", guests = 1, foreigner = true })).EnsureSuccessStatusCode();
        var photo = new { imageDataUrl = "data:image/png;base64,iVBORw0KGgo=" };
        Assert.Equal(HttpStatusCode.NotFound, (await shop.PostJsonAsync($"/api/v1/stays/{local}/passport-photo", photo)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await shop.PostJsonAsync($"/api/v1/stays/{foreign}/passport-photo", photo)).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await shop.PostJsonAsync("/api/v1/me/ai/consent", new { agree = true })).StatusCode);
        Assert.Equal(HttpStatusCode.ServiceUnavailable, (await shop.PostJsonAsync($"/api/v1/stays/{foreign}/passport-photo", photo)).StatusCode);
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
