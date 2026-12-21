using System.Security.Claims;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>A room the lodge lets out: "101", "Deluxe 2". Its rate is the usual per-night price.</summary>
public sealed class Room : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public required string Name { get; set; }

    public string? Kind { get; set; }

    public decimal Rate { get; set; }

    public bool IsActive { get; set; } = true;

    /// <summary>The booking site's calendar link (iCal) for this room: its bookings are brought in from it.</summary>
    public string? IcalImportUrl { get; set; }

    /// <summary>The secret in this room's own calendar link, which booking sites read to block the nights booked here.</summary>
    public string? IcalToken { get; set; }

    /// <summary>Clean and ready, dirty after a guest left, or out of order (no bookings for tonight).</summary>
    public RoomState Housekeeping { get; set; }

    /// <summary>Why it is out of order ("AC repair"), or a note for the cleaner.</summary>
    public string? HousekeepingNote { get; set; }
}

public enum RoomState
{
    Clean,
    Dirty,
    OutOfOrder,
}

/// <summary>
/// A season or date price: from one date to another (both nights included) a room, or every room, goes for this rate a
/// night (Diwali, wedding season, a festival weekend). A room's own period wins over one for all rooms.
/// </summary>
public sealed class RatePeriod : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public required string Name { get; set; }

    public DateOnly From { get; set; }

    public DateOnly To { get; set; }

    public Guid? RoomId { get; set; }

    public decimal Rate { get; set; }

    public bool IsActive { get; set; } = true;
}

/// <summary>
/// A guest's stay in a room from check-in date to check-out date (the nights in between). No two live stays share a
/// room on the same night. Extras (food, extra bed, laundry) run on the stay and the room bill is made at checkout;
/// an advance is a payment on the guest's khata, so the bill takes it off by itself.
/// </summary>
public sealed class Stay : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public int Number { get; set; }

    public Guid RoomId { get; set; }

    public DateOnly CheckIn { get; set; }

    /// <summary>The morning the guest leaves: not a night stayed.</summary>
    public DateOnly CheckOut { get; set; }

    public StayStatus Status { get; set; }

    public Guid? CustomerId { get; set; }

    public required string GuestName { get; set; }

    public string? Phone { get; set; }

    public int Guests { get; set; }

    /// <summary>The ID seen at check-in ("Aadhaar", "Passport"); only the last four characters are kept.</summary>
    public string? IdType { get; set; }

    public string? IdLast4 { get; set; }

    /// <summary>A foreign national: Form C must be filed on the FRRO portal within 24 hours of arrival.</summary>
    public bool Foreigner { get; set; }

    public DateTimeOffset? FormCFiledAt { get; set; }

    public decimal Rate { get; set; }

    /// <summary>All the nights together, each at its own rate (season prices), fixed when booked.</summary>
    public decimal RoomCharge { get; set; }

    /// <summary>The hall function these rooms are for (the baraat's rooms at a wedding): billed with the function.</summary>
    public Guid? BookingId { get; set; }

    public StaySource Source { get; set; }

    /// <summary>The booking site's reference, so its payout can be matched.</summary>
    public string? SourceRef { get; set; }

    /// <summary>The booking site's commission on this stay: a cost, recorded in kharcha at checkout.</summary>
    public decimal Commission { get; set; }

    public DateTimeOffset? CheckedInAt { get; set; }

    public DateTimeOffset? CheckedOutAt { get; set; }

    public Guid? BillId { get; set; }

    public string? Note { get; set; }

    public List<StayCharge> Charges { get; set; } = [];

    /// <summary>Everyone else in the room, each with the ID seen (police registers cover every occupant).</summary>
    public List<StayGuest> Others { get; set; } = [];
}

/// <summary>
/// An extra on a stay: food sent up, an extra bed, laundry. Room service from the restaurant carries the dish, its
/// quantity and the GST it was ordered at, so the checkout bill takes the dish off stock and charges its GST.
/// </summary>
public sealed class StayCharge : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid StayId { get; set; }

    public required string Name { get; set; }

    public decimal Amount { get; set; }

    public Guid? ProductId { get; set; }

    public decimal Quantity { get; set; } = 1;

    public decimal? GstRate { get; set; }

    public string? HsnCode { get; set; }

    /// <summary>The restaurant order sent to this room.</summary>
    public Guid? TableOrderId { get; set; }
}

/// <summary>A guest moved rooms: from this night on they were in <see cref="ToRoomId"/>, before it in <see cref="FromRoomId"/>.</summary>
public sealed class StayMove : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid StayId { get; set; }

    public Guid FromRoomId { get; set; }

    public Guid ToRoomId { get; set; }

    /// <summary>The first night in the new room.</summary>
    public DateOnly From { get; set; }
}

/// <summary>Another guest sharing the room: name and the ID seen (type and last four characters only).</summary>
public sealed class StayGuest : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid StayId { get; set; }

    public required string Name { get; set; }

    public string? IdType { get; set; }

    public string? IdLast4 { get; set; }
}

public enum StayStatus
{
    Booked,
    CheckedIn,
    CheckedOut,
    Cancelled,
}

public enum StaySource
{
    Direct,
    WalkIn,
    MakeMyTrip,
    Goibibo,
    BookingCom,
    Oyo,
    Airbnb,
    Other,
}

public sealed record RoomRequest(Guid Id, string? Name, string? Kind, decimal Rate);

public sealed record RoomDto(Guid Id, string Name, string? Kind, decimal Rate, string? IcalImportUrl = null, string? IcalExportPath = null);

public sealed record RatePeriodRequest(Guid Id, string? Name, DateOnly From, DateOnly To, Guid? RoomId, decimal Rate);

public sealed record RatePeriodDto(Guid Id, string Name, DateOnly From, DateOnly To, Guid? RoomId, decimal Rate);

public sealed record QuoteDto(int Nights, decimal Total, IReadOnlyList<decimal> NightRates);

public sealed record IcalRequest(string? ImportUrl);

public sealed record IcalSyncResult(int Added, int Skipped, IReadOnlyList<string> Problems);

public sealed record StayRequest(
    Guid Id, Guid RoomId, DateOnly CheckIn, DateOnly CheckOut, Guid? CustomerId, string? GuestName, string? Phone, int Guests, decimal? Rate,
    StaySource? Source, string? SourceRef, decimal Commission, bool Foreigner, string? Note, Guid? BookingId = null);

public sealed record OccupantRequest(string? Name, string? IdType, string? IdNumber);

public sealed record CheckInRequest(string? IdType, string? IdNumber, IReadOnlyList<OccupantRequest>? Others = null);

public sealed record HousekeepingRequest(RoomState State, string? Note);

/// <summary>Move a guest to another room: from today for a guest who is in, the whole stay for a booking.</summary>
public sealed record MoveStayRequest(Guid RoomId, bool KeepRate = true);

public sealed record NightRoomDto(string Room, string State, int? Stay, string? Guest, int Guests, decimal Rate);

/// <summary>One night of the hotel: rooms sold, occupancy, average rate (ADR), revenue per available room, arrivals, departures and no-shows.</summary>
public sealed record NightAuditDto(DateOnly Date, int Rooms, int OutOfOrder, int Sold, decimal Occupancy, decimal RoomRevenue, decimal AverageRate, decimal RevPar,
    int Guests, int Arrivals, int Departures, int NoShows, IReadOnlyList<NightRoomDto> RoomList);

public sealed record StayGuestDto(string Name, string? IdType, string? IdLast4);

/// <summary>One line of the guest register the police ask for: every person in every room, with the ID seen.</summary>
public sealed record RegisterRowDto(int Stay, string Room, string Name, bool MainGuest, string? Phone, string? IdType, string? IdLast4, bool Foreigner,
    DateOnly CheckIn, DateOnly CheckOut, DateTimeOffset? CheckedInAt, DateTimeOffset? CheckedOutAt, int Guests);

/// <summary>An advance for a room not yet billed in its month: GST is due on it when received (services, section 13).</summary>
public sealed record AdvanceGstDto(int Stay, string Room, string Guest, DateTimeOffset ReceivedAt, decimal Amount, decimal GstRate, decimal Taxable, decimal Gst, bool BilledLater);

public sealed record StayChargeRequest(Guid Id, string? Name, decimal Amount);

public sealed record StayAdvanceRequest(decimal Amount, PaymentMode? Mode);

public sealed record CheckoutRequest(Guid BillId, decimal PaidAmount, PaymentMode? Mode);

public sealed record StayChargeDto(Guid Id, string Name, decimal Amount, decimal? GstRate = null, bool RoomService = false);

public sealed record StayDto(
    Guid Id, int Number, Guid RoomId, string RoomName, DateOnly CheckIn, DateOnly CheckOut, int Nights, StayStatus Status, Guid? CustomerId, string GuestName,
    string? Phone, int Guests, string? IdType, string? IdLast4, bool Foreigner, DateTimeOffset? FormCFiledAt, bool FormCDue, decimal Rate, StaySource Source,
    string? SourceRef, decimal Commission, decimal RoomTotal, IReadOnlyList<StayChargeDto> Charges, decimal Total, Guid? BillId, string? Note, Guid? BookingId = null,
    IReadOnlyList<StayGuestDto>? Others = null, DateTimeOffset? CheckedInAt = null, DateTimeOffset? CheckedOutAt = null);

/// <summary>Today at a glance: each room free, booked for today or with a guest in; and who arrives and leaves.</summary>
public sealed record RoomBoardRow(RoomDto Room, string State, StayDto? Stay, RoomState Housekeeping = RoomState.Clean, string? HousekeepingNote = null);

public static class Stays
{
    public static IEndpointRouteBuilder MapStays(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1").WithTags("Rooms").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("/rooms", async (AppDbContext db, CancellationToken ct) =>
            await db.Rooms.AsNoTracking().Where(r => r.IsActive).OrderBy(r => r.Name).Select(r => new RoomDto(r.Id, r.Name, r.Kind, r.Rate)).ToListAsync(ct));
        group.MapPost("/rooms", AddRoomAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("/rooms/{id:guid}/quote", QuoteAsync);
        group.MapGet("/room-rates", async (AppDbContext db, CancellationToken ct) =>
            await db.RatePeriods.AsNoTracking().Where(p => p.IsActive).OrderBy(p => p.From).Select(p => new RatePeriodDto(p.Id, p.Name, p.From, p.To, p.RoomId, p.Rate)).ToListAsync(ct));
        group.MapPost("/room-rates", AddRatePeriodAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPost("/room-rates/{id:guid}/remove", async (Guid id, AppDbContext db, CancellationToken ct) =>
        {
            await db.RatePeriods.Where(p => p.Id == id).ExecuteUpdateAsync(s => s.SetProperty(p => p.IsActive, false), ct);
            return TypedResults.NoContent();
        }).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("/rooms/calendars", CalendarsAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPut("/rooms/{id:guid}/ical", SetIcalAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPost("/rooms/{id:guid}/ical/sync", SyncIcalAsync).RequireAuthorization(AppPolicies.ShopOwner);
        app.MapGet("/api/v1/store/{slug}/rooms/{token}.ics", ExportIcalAsync).WithTags("Rooms").AllowAnonymous().RequireRateLimiting(Planner.StoreEndpoints.StoreRateLimit);
        group.MapGet("/rooms/board", BoardAsync);
        group.MapPost("/rooms/{id:guid}/housekeeping", HousekeepingAsync);
        group.MapGet("/stays/register", RegisterAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("/stays/advances", AdvancesAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("/stays/night-audit", NightAuditAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPost("/stays/{id:guid}/move", MoveAsync);
        group.MapGet("/stays", ListAsync);
        group.MapGet("/stays/{id:guid}", GetAsync);
        group.MapPost("/stays", CreateAsync);
        group.MapPost("/stays/{id:guid}/check-in", CheckInAsync);
        group.MapPost("/stays/{id:guid}/form-c", FormCAsync);
        group.MapPost("/stays/{id:guid}/charges", ChargeAsync);
        group.MapPost("/stays/{id:guid}/advance", AdvanceAsync);
        group.MapPost("/stays/{id:guid}/checkout", CheckoutAsync);
        group.MapPost("/stays/{id:guid}/cancel", CancelAsync);
        return app;
    }

    /// <summary>Form C is due within 24 hours of a foreign guest's arrival.</summary>
    public static readonly TimeSpan FormCWithin = TimeSpan.FromHours(24);

    private static bool IsOwner(ClaimsPrincipal user) => user.HasClaim(AppClaims.Role, RoleNames.ToName(ShopRole.Owner));

    private static DateOnly Today(TimeProvider clock) => DateOnly.FromDateTime(clock.GetUtcNow().ToOffset(IndiaTime.Offset).DateTime);

    private static int Nights(Stay s) => s.CheckOut.DayNumber - s.CheckIn.DayNumber;

    private static StayDto ToDto(Stay s, string room)
    {
        var roomTotal = s.RoomCharge > 0 ? s.RoomCharge : Nights(s) * s.Rate;
        var charges = s.Charges.OrderBy(c => c.CreatedAt).Select(c => new StayChargeDto(c.Id, c.Name, c.Amount, c.GstRate, c.TableOrderId != null)).ToList();
        return new StayDto(s.Id, s.Number, s.RoomId, room, s.CheckIn, s.CheckOut, Nights(s), s.Status, s.CustomerId, s.GuestName, s.Phone, s.Guests, s.IdType, s.IdLast4,
            s.Foreigner, s.FormCFiledAt, s.Foreigner && s.Status == StayStatus.CheckedIn && s.FormCFiledAt is null, s.Rate, s.Source, s.SourceRef, s.Commission,
            roomTotal, charges, roomTotal + charges.Sum(c => c.Amount), s.BillId, s.Note, s.BookingId,
            s.Others.OrderBy(g => g.CreatedAt).Select(g => new StayGuestDto(g.Name, g.IdType, g.IdLast4)).ToList(), s.CheckedInAt, s.CheckedOutAt);
    }

    private static async Task<IReadOnlyList<StayDto>> ToDtosAsync(AppDbContext db, IQueryable<Stay> query, CancellationToken ct)
    {
        var stays = await query.AsNoTracking().Include(s => s.Charges).Include(s => s.Others).AsSplitQuery().ToListAsync(ct);
        var rooms = await db.Rooms.AsNoTracking().ToDictionaryAsync(r => r.Id, r => r.Name, ct);
        return stays.Select(s => ToDto(s, rooms.GetValueOrDefault(s.RoomId) ?? "")).ToList();
    }

    private static async Task<IResult> AddRoomAsync(RoomRequest request, AppDbContext db, CancellationToken ct)
    {
        if (request.Name?.Trim() is not { Length: >= 1 and <= 30 })
        {
            return Invalid("Name", "Name or number the room (101, Deluxe 2).");
        }

        if (request.Rate < 0 || (request.Rate > 0 && !Money.IsValidAmount(request.Rate)))
        {
            return Invalid("Rate", "Enter the room's rate per night.");
        }

        if (await db.Rooms.AnyAsync(r => r.IsActive && r.Name.ToLower() == request.Name.Trim().ToLower() && r.Id != request.Id, ct))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "A room with this name already exists.");
        }

        if (!await db.Rooms.AnyAsync(r => r.Id == request.Id, ct))
        {
            db.Rooms.Add(new Room { Id = request.Id, Name = request.Name.Trim(), Kind = string.IsNullOrWhiteSpace(request.Kind) ? null : request.Kind.Trim(), Rate = request.Rate });
            await db.SaveChangesAsync(ct);
        }

        return TypedResults.Ok(new RoomDto(request.Id, request.Name.Trim(), request.Kind, request.Rate));
    }

    /// <summary>Each room today: a guest in, a guest arriving, or free.</summary>
    private static async Task<IReadOnlyList<RoomBoardRow>> BoardAsync(AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = Today(clock);
        var rooms = await db.Rooms.AsNoTracking().Where(r => r.IsActive).OrderBy(r => r.Name).ToListAsync(ct);
        var live = await ToDtosAsync(db, db.Stays.Where(s => (s.Status == StayStatus.CheckedIn) || (s.Status == StayStatus.Booked && s.CheckIn <= today && s.CheckOut > today)), ct);
        return rooms.Select(r =>
        {
            var room = new RoomDto(r.Id, r.Name, r.Kind, r.Rate);
            var stay = live.Where(s => s.RoomId == r.Id).OrderByDescending(s => s.Status == StayStatus.CheckedIn).FirstOrDefault();
            return new RoomBoardRow(room, stay is null ? "free" : stay.Status == StayStatus.CheckedIn ? (stay.CheckOut <= today ? "leaving" : "occupied") : "arriving", stay,
                r.Housekeeping, r.HousekeepingNote);
        }).ToList();
    }

    /// <summary>Housekeeping marks a room clean, dirty, or out of order with the reason.</summary>
    private static async Task<IResult> HousekeepingAsync(Guid id, HousekeepingRequest request, AppDbContext db, CancellationToken ct)
    {
        var room = await db.Rooms.SingleOrDefaultAsync(r => r.Id == id && r.IsActive, ct);
        if (room is null)
        {
            return TypedResults.NotFound();
        }

        var note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();
        if (note?.Length > 60) return Invalid("Note", "Keep the note short.");
        if (request.State == RoomState.OutOfOrder && note is not { Length: >= 3 }) return Invalid("Note", "Say why the room is out of order (AC repair, paint).");
        if (!Enum.IsDefined(request.State)) return Invalid("State", "Choose clean, dirty or out of order.");
        (room.Housekeeping, room.HousekeepingNote) = (request.State, request.State == RoomState.Clean ? null : note);
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    /// <summary>
    /// The guest register for the police: every person who checked in between two dates (default: the last 7 days), the
    /// main guest and each person sharing the room, with the ID seen and the times in and out.
    /// </summary>
    private static async Task<IReadOnlyList<RegisterRowDto>> RegisterAsync(DateOnly? from, DateOnly? to, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var last = to ?? Today(clock);
        var first = from ?? last.AddDays(-6);
        var start = new DateTimeOffset(first.ToDateTime(TimeOnly.MinValue), IndiaTime.Offset).ToUniversalTime();
        var end = new DateTimeOffset(last.AddDays(1).ToDateTime(TimeOnly.MinValue), IndiaTime.Offset).ToUniversalTime();
        var stays = await ToDtosAsync(db, db.Stays.Where(s => s.CheckedInAt >= start && s.CheckedInAt < end), ct);
        return stays.OrderBy(s => s.CheckedInAt).ThenBy(s => s.RoomName).SelectMany(s =>
            new[] { new RegisterRowDto(s.Number, s.RoomName, s.GuestName, true, s.Phone, s.IdType, s.IdLast4, s.Foreigner, s.CheckIn, s.CheckOut, s.CheckedInAt, s.CheckedOutAt, s.Guests) }
                .Concat((s.Others ?? []).Select(g => new RegisterRowDto(s.Number, s.RoomName, g.Name, false, null, g.IdType, g.IdLast4, s.Foreigner, s.CheckIn, s.CheckOut, s.CheckedInAt,
                    s.CheckedOutAt, s.Guests)))).ToList();
    }

    /// <summary>
    /// Advances for rooms taken in a month (default this month) and not billed by its end. GST on a service is due when
    /// the advance comes in, at the room's rate, worked back from the amount (₹1,050 at 5% is ₹1,000 + ₹50); it is
    /// adjusted when the room is billed. For the CA's GSTR-1 Table 11A. To be confirmed by the shop's CA.
    /// </summary>
    private static async Task<IResult> AdvancesAsync(string? month, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var now = clock.GetUtcNow().ToOffset(IndiaTime.Offset);
        var (year, mon) = (now.Year, now.Month);
        if (month is not null && (month.Length != 7 || !int.TryParse(month[..4], out year) || !int.TryParse(month[5..], out mon) || mon is < 1 or > 12))
        {
            return Invalid("month", "Use a month like 2026-12.");
        }

        var (start, end) = IndiaTime.Month(year, mon);
        const string prefix = "Advance: room stay #";
        var entries = await db.LedgerEntries.AsNoTracking()
            .Where(e => e.Kind == LedgerEntryKind.Payment && e.Note != null && e.Note.StartsWith(prefix) && e.OccurredAt >= start && e.OccurredAt < end)
            .Select(e => new { e.Id, e.Note, e.Amount, e.OccurredAt }).ToListAsync(ct);
        var reversed = await db.LedgerEntries.AsNoTracking().Where(e => e.ReversesEntryId != null).Select(e => e.ReversesEntryId!.Value).ToListAsync(ct);
        var numbers = entries.Select(e => int.TryParse(e.Note![prefix.Length..], out var n) ? n : 0).Where(n => n > 0).Distinct().ToList();
        var stays = await db.Stays.AsNoTracking().Where(s => numbers.Contains(s.Number)).ToDictionaryAsync(s => s.Number, ct);
        var billIds = stays.Values.Where(s => s.BillId != null).Select(s => s.BillId!.Value).ToList();
        var billedAt = await db.Bills.AsNoTracking().Where(b => billIds.Contains(b.Id)).ToDictionaryAsync(b => b.Id, b => b.OccurredAt, ct);
        var rooms = await db.Rooms.AsNoTracking().ToDictionaryAsync(r => r.Id, r => r.Name, ct);
        var rows = new List<AdvanceGstDto>();
        foreach (var e in entries.Where(e => !reversed.Contains(e.Id)).OrderBy(e => e.OccurredAt))
        {
            if (!int.TryParse(e.Note![prefix.Length..], out var n) || !stays.TryGetValue(n, out var stay))
            {
                continue;
            }

            // Billed in the same month: the bill itself carries the GST, nothing to pay on the advance.
            var billed = stay.BillId is { } b && billedAt.TryGetValue(b, out var at) ? at : (DateTimeOffset?)null;
            if (billed is { } when && when < end)
            {
                continue;
            }

            // Payments are stored as negative amounts on the khata.
            var amount = Math.Abs(e.Amount);
            var rate = RoomGstRate(stay.Rate);
            var taxable = decimal.Round(amount * 100 / (100 + rate), 2);
            rows.Add(new AdvanceGstDto(stay.Number, rooms.GetValueOrDefault(stay.RoomId) ?? "", stay.GuestName, e.OccurredAt, amount, rate, taxable, amount - taxable, billed is not null));
        }

        return TypedResults.Ok(rows);
    }

    /// <summary>Stays touching the coming days (default: from today, the next 30 days), and any guest still checked in.</summary>
    private static async Task<IReadOnlyList<StayDto>> ListAsync(DateOnly? from, Guid? bookingId, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (bookingId is { } function)
        {
            return (await ToDtosAsync(db, db.Stays.Where(s => s.BookingId == function && s.Status != StayStatus.Cancelled), ct)).OrderBy(s => s.RoomName).ToList();
        }

        var start = from ?? Today(clock);
        var end = start.AddDays(30);
        return (await ToDtosAsync(db, db.Stays.Where(s => s.Status == StayStatus.CheckedIn
                || ((s.Status == StayStatus.Booked) && s.CheckOut > start && s.CheckIn < end)), ct))
            .OrderBy(s => s.CheckIn).ThenBy(s => s.RoomName).ToList();
    }

    private static async Task<IResult> GetAsync(Guid id, AppDbContext db, CancellationToken ct) =>
        (await ToDtosAsync(db, db.Stays.Where(s => s.Id == id), ct)).SingleOrDefault() is { } dto ? TypedResults.Ok(dto) : TypedResults.NotFound();

    /// <summary>Whether a live stay already has this room for any of these nights. Run after locking the room row.</summary>
    private static async Task<string?> ClashAsync(AppDbContext db, Guid stayId, Guid roomId, DateOnly checkIn, DateOnly checkOut, CancellationToken ct)
    {
        await db.Database.ExecuteSqlAsync($"SELECT 1 FROM rooms WHERE id = {roomId} FOR UPDATE", ct);
        var clash = await db.Stays.AsNoTracking()
            .Where(s => s.Id != stayId && s.RoomId == roomId && (s.Status == StayStatus.Booked || s.Status == StayStatus.CheckedIn) && s.CheckIn < checkOut && checkIn < s.CheckOut)
            .Select(s => new { s.Number, s.GuestName }).FirstOrDefaultAsync(ct);
        return clash is null ? null : $"This room is already taken on these nights (stay #{clash.Number}, {clash.GuestName}).";
    }

    private static async Task<IResult> CreateAsync(StayRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (await db.Stays.AnyAsync(s => s.Id == request.Id, ct))
        {
            return await GetAsync(request.Id, db, ct);
        }

        var errors = new Dictionary<string, string[]>();
        if (request.Id == Guid.Empty) errors["Id"] = ["The app must send an ID for every new record."];
        var room = await db.Rooms.AsNoTracking().SingleOrDefaultAsync(r => r.Id == request.RoomId && r.IsActive, ct);
        if (room is null) errors["RoomId"] = ["Choose the room."];
        if (room is { Housekeeping: RoomState.OutOfOrder } && request.CheckIn <= Today(clock)) errors["RoomId"] = [$"Room {room.Name} is out of order ({room.HousekeepingNote})."];
        if (request.CheckIn < Today(clock).AddDays(-1)) errors["CheckIn"] = ["Choose a check-in date from today on."];
        if (request.CheckOut <= request.CheckIn) errors["CheckOut"] = ["Check-out is after check-in."];
        if (request.CheckOut.DayNumber - request.CheckIn.DayNumber > 365) errors["CheckOut"] = ["A stay is up to a year."];
        if (request.Guests is < 1 or > 20) errors["Guests"] = ["How many guests?"];
        if (request.Rate is { } own && (own <= 0 || !Money.IsValidAmount(own))) errors["Rate"] = ["Enter the rate per night."];
        if (room is { Rate: <= 0 } && request.Rate is null) errors["Rate"] = ["Enter the rate per night."];
        if (request.BookingId is { } function && !await db.Bookings.AnyAsync(b => b.Id == function && b.Status != BookingStatus.Cancelled && b.Status != BookingStatus.Settled, ct))
        {
            errors["BookingId"] = ["The function isn't open."];
        }
        if (request.Commission < 0 || (request.Commission > 0 && !Money.IsValidAmount(request.Commission))) errors["Commission"] = ["Enter the booking site's commission."];
        string? name = request.GuestName?.Trim();
        if (request.CustomerId is { } customer)
        {
            name ??= await db.Customers.AsNoTracking().Where(c => c.Id == customer).Select(c => c.Name).SingleOrDefaultAsync(ct);
            if (!await db.Customers.AnyAsync(c => c.Id == customer, ct)) errors["CustomerId"] = ["Customer not found."];
        }

        if (!string.IsNullOrWhiteSpace(request.Phone) && PhoneNumber.Normalize(request.Phone) is null) errors["Phone"] = ["Enter a valid mobile number, or leave it empty."];
        if (name is not { Length: >= 2 and <= 80 }) errors["GuestName"] = ["Whose stay is it?"];
        if (request.SourceRef?.Length > 40 || request.Note?.Length > 200) errors["Note"] = ["Keep the notes short."];
        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        if (await ClashAsync(db, request.Id, request.RoomId, request.CheckIn, request.CheckOut, ct) is { } clash)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: clash);
        }

        static string? Clean(string? s) => string.IsNullOrWhiteSpace(s) ? null : s.Trim();
        var nightRates = request.Rate is { } fixedRate ? Enumerable.Repeat(fixedRate, request.CheckOut.DayNumber - request.CheckIn.DayNumber).ToList()
            : await NightRatesAsync(db, room!, request.CheckIn, request.CheckOut, ct);
        var rate = decimal.Round(nightRates.Average(), 2);
        db.Stays.Add(new Stay
        {
            RoomCharge = nightRates.Sum(), BookingId = request.BookingId,
            Id = request.Id, Number = await db.NextNumberAsync<Stay>(ct), RoomId = request.RoomId, CheckIn = request.CheckIn, CheckOut = request.CheckOut,
            CustomerId = request.CustomerId, GuestName = name!, Phone = PhoneNumber.Normalize(request.Phone) ?? Clean(request.Phone), Guests = request.Guests, Rate = rate,
            Source = request.Source ?? StaySource.Direct, SourceRef = Clean(request.SourceRef), Commission = request.Commission, Foreigner = request.Foreigner, Note = Clean(request.Note),
        });
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return await GetAsync(request.Id, db, ct);
    }

    /// <summary>
    /// The guest arrives: the ID seen is noted (type and last four characters only; the full number is not kept), and so
    /// is everyone sharing the room, as police registers now ask for every occupant.
    /// </summary>
    private static async Task<IResult> CheckInAsync(Guid id, CheckInRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var stay = await db.Stays.SingleOrDefaultAsync(s => s.Id == id, ct);
        if (stay is null)
        {
            return TypedResults.NotFound();
        }

        if (stay.Status == StayStatus.Booked)
        {
            var number = new string((request.IdNumber ?? "").Where(char.IsLetterOrDigit).ToArray());
            if (request.IdType?.Trim() is not { Length: >= 2 and <= 30 } || number.Length < 4)
            {
                return Invalid("IdNumber", "Note the guest's ID (type and number) at check-in.");
            }

            var others = request.Others ?? [];
            if (others.Count > Math.Max(stay.Guests - 1, 0))
            {
                return Invalid("Others", $"The stay is for {stay.Guests} guest(s): change the number of guests first.");
            }

            foreach (var other in others)
            {
                var digits = new string((other.IdNumber ?? "").Where(char.IsLetterOrDigit).ToArray());
                if (other.Name?.Trim() is not { Length: >= 2 and <= 80 } || (digits.Length > 0 && (digits.Length < 4 || other.IdType?.Trim() is not { Length: >= 2 and <= 30 })))
                {
                    return Invalid("Others", "Give each other guest's name, and their ID type and number if seen.");
                }

                db.StayGuests.Add(new StayGuest
                {
                    StayId = stay.Id, Name = other.Name.Trim(), IdType = digits.Length > 0 ? other.IdType!.Trim() : null, IdLast4 = digits.Length > 0 ? digits[^4..].ToUpperInvariant() : null,
                });
            }

            if (await db.Rooms.AsNoTracking().AnyAsync(r => r.Id == stay.RoomId && r.Housekeeping == RoomState.OutOfOrder, ct))
            {
                return Invalid("RoomId", "This room is out of order: move the guest to another room.");
            }

            (stay.Status, stay.CheckedInAt, stay.IdType, stay.IdLast4) = (StayStatus.CheckedIn, clock.GetUtcNow(), request.IdType.Trim(), number[^4..].ToUpperInvariant());
            await db.SaveChangesAsync(ct);
        }

        return await GetAsync(id, db, ct);
    }

    /// <summary>Marks Form C as filed on the FRRO portal for a foreign guest.</summary>
    private static async Task<IResult> FormCAsync(Guid id, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var stay = await db.Stays.SingleOrDefaultAsync(s => s.Id == id && s.Foreigner, ct);
        if (stay is null)
        {
            return TypedResults.NotFound();
        }

        stay.FormCFiledAt ??= clock.GetUtcNow();
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, db, ct);
    }

    private static async Task<IResult> ChargeAsync(Guid id, StayChargeRequest request, AppDbContext db, CancellationToken ct)
    {
        if (!await db.StayCharges.AnyAsync(c => c.Id == request.Id, ct))
        {
            if (!await db.Stays.AnyAsync(s => s.Id == id && (s.Status == StayStatus.Booked || s.Status == StayStatus.CheckedIn), ct))
            {
                return TypedResults.NotFound();
            }

            if (request.Name?.Trim() is not { Length: >= 2 and <= 60 } || request.Amount <= 0 || !Money.IsValidAmount(request.Amount))
            {
                return Invalid("Name", "Say what it is and how much.");
            }

            db.StayCharges.Add(new StayCharge { Id = request.Id, StayId = id, Name = request.Name.Trim(), Amount = request.Amount });
            await db.SaveChangesAsync(ct);
        }

        return await GetAsync(id, db, ct);
    }

    /// <summary>An advance for the room: a payment on the guest's khata, taken off the room bill at checkout.</summary>
    private static async Task<IResult> AdvanceAsync(Guid id, StayAdvanceRequest request, ClaimsPrincipal user, AppDbContext db, LedgerService ledger, CancellationToken ct)
    {
        var stay = await db.Stays.SingleOrDefaultAsync(s => s.Id == id && (s.Status == StayStatus.Booked || s.Status == StayStatus.CheckedIn), ct);
        if (stay is null)
        {
            return TypedResults.NotFound();
        }

        if (request.Amount <= 0 || !Money.IsValidAmount(request.Amount))
        {
            return Invalid("Amount", "Enter the amount.");
        }

        if (stay.CustomerId is not { } customer)
        {
            // Most lodge guests have no khata: the advance opens one in their name (or uses the one with their number), so it comes off the room bill.
            var known = stay.Phone is { } phone ? await db.Customers.Where(c => c.Phone == phone).Select(c => (Guid?)c.Id).FirstOrDefaultAsync(ct) : null;
            if (known is null)
            {
                var guest = new Customer { Id = Guid.CreateVersion7(), Name = stay.GuestName, Phone = PhoneNumber.Normalize(stay.Phone) };
                db.Customers.Add(guest);
                known = guest.Id;
            }

            stay.CustomerId = customer = known.Value;
            await db.SaveChangesAsync(ct);
        }

        var result = await ledger.AddKhataEntryAsync(
            new KhataEntryRequest(Guid.CreateVersion7(), customer, KhataEntryType.Payment, request.Amount, request.Mode, $"Advance: room stay #{stay.Number}", null),
            user.UserId()!.Value, ct, IsOwner(user));
        return result.Value is null ? result.ToHttp("") : await GetAsync(id, db, ct);
    }

    /// <summary>
    /// Checkout: the room bill (nights × rate, then each extra) for the guest; an advance on the khata comes off it, and a
    /// guest without a khata pays it all now. A booking site's commission goes in the kharcha book as a cost.
    /// </summary>
    private static async Task<IResult> CheckoutAsync(Guid id, CheckoutRequest request, ClaimsPrincipal user, AppDbContext db, LedgerService ledger, TimeProvider clock, CancellationToken ct)
    {
        var stay = await db.Stays.Include(s => s.Charges).SingleOrDefaultAsync(s => s.Id == id, ct);
        if (stay is null)
        {
            return TypedResults.NotFound();
        }

        if (stay.Status == StayStatus.CheckedOut)
        {
            return await GetAsync(id, db, ct);
        }

        if (stay.Status != StayStatus.CheckedIn)
        {
            return Invalid("Status", "Check the guest in before checkout.");
        }

        var room = await db.Rooms.AsNoTracking().Where(r => r.Id == stay.RoomId).Select(r => r.Name).SingleAsync(ct);
        var (lines, tax) = await BillLinesAsync(db, stay, room, ct);
        var result = await ledger.CreateBillAsync(new BillRequest(request.BillId, stay.CustomerId, lines, request.PaidAmount, request.Mode, null), user.UserId()!.Value, ct,
            isOwner: IsOwner(user), taxSnapshot: tax);
        if (result.Value is not { } bill)
        {
            return result.ToHttp("");
        }

        if (stay.Commission > 0)
        {
            db.Expenses.Add(new Expense
            {
                OccurredAt = clock.GetUtcNow(), Amount = stay.Commission, Category = ExpenseCategory.Other, Mode = PaymentMode.Upi,
                Note = $"{stay.Source} commission: stay #{stay.Number}{(stay.SourceRef is null ? "" : $" ({stay.SourceRef})")}", CreatedByUserId = user.UserId()!.Value,
            });
        }

        (stay.Status, stay.BillId, stay.CheckedOutAt) = (StayStatus.CheckedOut, bill.Id, clock.GetUtcNow());
        // The room needs cleaning before the next guest.
        await db.Rooms.Where(r => r.Id == stay.RoomId && r.Housekeeping == RoomState.Clean).ExecuteUpdateAsync(s => s.SetProperty(r => r.Housekeeping, RoomState.Dirty), ct);
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, db, ct);
    }

    /// <summary>
    /// GST on a room night by what the guest pays for it, from 22 Sep 2025: up to ₹7,500 5% (no input credit), above
    /// that 18%. The old ₹1,000 exemption ended on 18 Jul 2022, so even a cheap lodge room takes 5%. SAC 996311.
    /// To be confirmed by the shop's CA before relying on it.
    /// </summary>
    /// <summary>The stay an advance was taken for, from its khata note ("Advance: room stay #12"); null for any other entry.</summary>
    public static int? AdvanceStayNumber(string? note) =>
        note is not null && note.StartsWith("Advance: room stay #", StringComparison.Ordinal) && int.TryParse(note["Advance: room stay #".Length..], out var n) ? n : null;

    public static decimal RoomGstRate(decimal nightRate) => nightRate <= 0 ? 0 : nightRate <= 7500 ? 5 : 18;

    public const string RoomSac = "996311";

    /// <summary>
    /// A stay's bill lines: the room, then each extra. Room GST goes by each night's price, so when season rates put some
    /// nights above ₹7,500 and some at or below, the room is billed on two lines, one at 5% and one at 18%. Room service
    /// from the restaurant is billed as the dishes (they leave stock now) at the GST they were ordered at; other extras
    /// take none (the shop sets GST on its own items).
    /// </summary>
    internal static async Task<(List<BillLineRequest> Lines, List<(decimal? GstRate, string? HsnCode)>? Tax)> BillLinesAsync(
        AppDbContext db, Stay stay, string room, CancellationToken ct)
    {
        var nights = Nights(stay);
        var total = stay.RoomCharge > 0 ? stay.RoomCharge : nights * stay.Rate;
        var even = total == nights * stay.Rate;
        var dates = $"{stay.CheckIn:dd MMM} to {stay.CheckOut:dd MMM}";
        var registered = await db.Shops.AsNoTracking().Where(s => s.Id == stay.ShopId).Select(s => s.Gstin != null).SingleAsync(ct);
        var lines = new List<BillLineRequest>();
        var tax = new List<(decimal? GstRate, string? HsnCode)>();
        // Season rates: the nights as booked, when the room's prices still add up to what was quoted.
        List<decimal>? nightRates = null;
        if (!even && await db.Rooms.AsNoTracking().SingleOrDefaultAsync(r => r.Id == stay.RoomId, ct) is { } roomRow
            && await NightRatesAsync(db, roomRow, stay.CheckIn, stay.CheckOut, ct) is { } rates && rates.Sum() == total)
        {
            nightRates = rates;
        }

        if (nightRates is not null && nightRates.Select(RoomGstRate).Distinct().Count() > 1)
        {
            foreach (var slab in nightRates.GroupBy(RoomGstRate).OrderBy(g => g.Key))
            {
                lines.Add(new(null, $"Room {room}: {slab.Count()} night(s) at {(slab.Key == 5 ? "₹7,500 or less" : "above ₹7,500")}, {dates}", 1, Unit.Piece, slab.Sum()));
                tax.Add((slab.Key, RoomSac));
            }
        }
        else
        {
            lines.Add(even ? new(null, $"Room {room}: {nights} night(s), {dates}", nights, Unit.Piece, stay.Rate)
                           : new(null, $"Room {room}: {nights} night(s), {dates} (season rates)", 1, Unit.Piece, total));
            tax.Add((RoomGstRate(nightRates?.Max() ?? decimal.Round(total / Math.Max(nights, 1), 2)), RoomSac));
        }

        foreach (var c in stay.Charges.OrderBy(c => c.CreatedAt))
        {
            var quantity = c.Quantity > 0 ? c.Quantity : 1;
            lines.Add(c.ProductId is { } dish
                ? new BillLineRequest(dish, c.Name, quantity, null, decimal.Round(c.Amount / quantity, 2))
                : new BillLineRequest(null, c.Name, 1, Unit.Piece, c.Amount));
            tax.Add((c.GstRate, c.HsnCode));
        }

        return (lines, registered ? tax : null);
    }

    /// <summary>Each night's rate: a season price for this room, else one for all rooms, else the room's own rate.</summary>
    public static async Task<List<decimal>> NightRatesAsync(AppDbContext db, Room room, DateOnly checkIn, DateOnly checkOut, CancellationToken ct)
    {
        var periods = await db.RatePeriods.AsNoTracking().Where(p => p.IsActive && p.From < checkOut && p.To >= checkIn && (p.RoomId == null || p.RoomId == room.Id))
            .OrderByDescending(p => p.CreatedAt).ToListAsync(ct);
        var rates = new List<decimal>();
        for (var night = checkIn; night < checkOut; night = night.AddDays(1))
        {
            var season = periods.Where(p => p.From <= night && p.To >= night).OrderByDescending(p => p.RoomId != null).FirstOrDefault();
            rates.Add(season?.Rate ?? room.Rate);
        }

        return rates;
    }

    private static async Task<IResult> QuoteAsync(Guid id, DateOnly checkIn, DateOnly checkOut, AppDbContext db, CancellationToken ct)
    {
        var room = await db.Rooms.AsNoTracking().SingleOrDefaultAsync(r => r.Id == id, ct);
        if (room is null || checkOut <= checkIn || checkOut.DayNumber - checkIn.DayNumber > 365)
        {
            return TypedResults.NotFound();
        }

        var rates = await NightRatesAsync(db, room, checkIn, checkOut, ct);
        return TypedResults.Ok(new QuoteDto(rates.Count, rates.Sum(), rates));
    }

    private static async Task<IResult> AddRatePeriodAsync(RatePeriodRequest request, AppDbContext db, CancellationToken ct)
    {
        var errors = new Dictionary<string, string[]>();
        if (request.Name?.Trim() is not { Length: >= 2 and <= 60 }) errors["Name"] = ["Name the season (Diwali, Wedding season)."];
        if (request.To < request.From || request.To.DayNumber - request.From.DayNumber > 366) errors["To"] = ["The last night is on or after the first, within a year."];
        if (request.Rate <= 0 || !Money.IsValidAmount(request.Rate)) errors["Rate"] = ["Enter the rate per night."];
        if (request.RoomId is { } roomId && !await db.Rooms.AnyAsync(r => r.Id == roomId, ct)) errors["RoomId"] = ["Room not found."];
        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        if (!await db.RatePeriods.AnyAsync(p => p.Id == request.Id, ct))
        {
            db.RatePeriods.Add(new RatePeriod { Id = request.Id, Name = request.Name!.Trim(), From = request.From, To = request.To, RoomId = request.RoomId, Rate = request.Rate });
            await db.SaveChangesAsync(ct);
        }

        return TypedResults.Ok(new RatePeriodDto(request.Id, request.Name!.Trim(), request.From, request.To, request.RoomId, request.Rate));
    }

    /// <summary>Booking sites whose calendar links the app reads. Only these, over https: the server fetches the link.</summary>
    private static readonly string[] CalendarHosts =
        ["airbnb.com", "airbnb.co.in", "booking.com", "makemytrip.com", "goibibo.com", "oyorooms.com", "agoda.com", "expedia.com", "vrbo.com", "tripadvisor.com", "google.com"];

    private static StaySource SourceFor(string host) => host switch
    {
        _ when host.EndsWith("airbnb.com") || host.EndsWith("airbnb.co.in") => StaySource.Airbnb,
        _ when host.EndsWith("booking.com") => StaySource.BookingCom,
        _ when host.EndsWith("makemytrip.com") => StaySource.MakeMyTrip,
        _ when host.EndsWith("goibibo.com") => StaySource.Goibibo,
        _ when host.EndsWith("oyorooms.com") => StaySource.Oyo,
        _ => StaySource.Other,
    };

    /// <summary>Each room's calendar links: the booking site's (brought in) and this room's own (for the site to read).</summary>
    private static async Task<IReadOnlyList<RoomDto>> CalendarsAsync(AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var slug = await db.Shops.AsNoTracking().Where(s => s.Id == tenant.ShopId).Select(s => s.Slug).SingleAsync(ct);
        var rooms = await db.Rooms.Where(r => r.IsActive).OrderBy(r => r.Name).ToListAsync(ct);
        foreach (var r in rooms.Where(r => r.IcalToken is null))
        {
            r.IcalToken = Secrets.NewRefreshToken()[..24];
        }

        await db.SaveChangesAsync(ct);
        return rooms.Select(r => new RoomDto(r.Id, r.Name, r.Kind, r.Rate, r.IcalImportUrl, $"/api/v1/store/{slug}/rooms/{r.IcalToken}.ics")).ToList();
    }

    private static async Task<IResult> SetIcalAsync(Guid id, IcalRequest request, AppDbContext db, CancellationToken ct)
    {
        var room = await db.Rooms.SingleOrDefaultAsync(r => r.Id == id, ct);
        if (room is null)
        {
            return TypedResults.NotFound();
        }

        var url = request.ImportUrl?.Trim();
        if (!string.IsNullOrEmpty(url) && (!Uri.TryCreate(url, UriKind.Absolute, out var uri) || uri.Scheme != Uri.UriSchemeHttps
            || !CalendarHosts.Any(h => uri.Host == h || uri.Host.EndsWith("." + h))))
        {
            return Invalid("ImportUrl", "Paste the booking site's calendar (iCal) link: an https link from Airbnb, Booking.com, MakeMyTrip, Goibibo, OYO, Agoda or Expedia.");
        }

        room.IcalImportUrl = string.IsNullOrEmpty(url) ? null : url;
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    /// <summary>
    /// Brings in the booking site's bookings for this room from its calendar link: each new one becomes a booked stay
    /// (named from the calendar, at the room's rates; fill in the guest at check-in). Ones already brought in, past ones,
    /// and ones clashing with a stay here are skipped and reported.
    /// </summary>
    private static async Task<IResult> SyncIcalAsync(Guid id, AppDbContext db, IHttpClientFactory http, TimeProvider clock, CancellationToken ct)
    {
        var room = await db.Rooms.AsNoTracking().SingleOrDefaultAsync(r => r.Id == id, ct);
        if (room?.IcalImportUrl is not { } url)
        {
            return Invalid("ImportUrl", "Add the booking site's calendar link first.");
        }

        string text;
        try
        {
            var client = http.CreateClient();
            client.Timeout = TimeSpan.FromSeconds(15);
            text = await client.GetStringAsync(url, ct);
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status502BadGateway, title: "The booking site's calendar couldn't be read. Check the link and try again.");
        }

        var source = SourceFor(new Uri(url).Host);
        var today = Today(clock);
        var (added, skipped, problems) = (0, 0, new List<string>());
        foreach (var e in Ical.Events(text).Where(e => e.End > today).Take(200))
        {
            var reference = e.Uid.Length > 40 ? e.Uid[..40] : e.Uid;
            if (await db.Stays.AnyAsync(s => s.RoomId == id && s.SourceRef == reference, ct))
            {
                skipped++;
                continue;
            }

            await using var transaction = await db.Database.BeginTransactionAsync(ct);
            if (await ClashAsync(db, Guid.Empty, id, e.Start, e.End, ct) is { } clash)
            {
                problems.Add($"{e.Start:dd MMM}–{e.End:dd MMM}: {clash}");
                continue;
            }

            var rates = await NightRatesAsync(db, room, e.Start, e.End, ct);
            var name = string.IsNullOrWhiteSpace(e.Summary) || e.Summary.Length < 2 ? $"{source} guest" : e.Summary.Trim()[..Math.Min(80, e.Summary.Trim().Length)];
            db.Stays.Add(new Stay
            {
                Number = await db.NextNumberAsync<Stay>(ct), RoomId = id, CheckIn = e.Start, CheckOut = e.End, GuestName = name, Guests = 1,
                Rate = decimal.Round(rates.Average(), 2), RoomCharge = rates.Sum(), Source = source, SourceRef = reference, Note = "Brought in from the booking site's calendar",
            });
            await db.SaveChangesAsync(ct);
            await transaction.CommitAsync(ct);
            added++;
        }

        return TypedResults.Ok(new IcalSyncResult(added, skipped, problems.Take(20).ToList()));
    }

    /// <summary>This room's calendar for booking sites to read: every night booked here shows as taken (no guest details).</summary>
    private static async Task<IResult> ExportIcalAsync(string slug, string token, AppDbContext db, TenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        if (await Planner.StoreEndpoints.OpenShopAsync(db, tenant, slug, ct) is null
            || await db.Rooms.AsNoTracking().SingleOrDefaultAsync(r => r.IcalToken == token, ct) is not { } room)
        {
            return TypedResults.NotFound();
        }

        var today = Today(clock);
        var stays = await db.Stays.AsNoTracking()
            .Where(s => s.RoomId == room.Id && (s.Status == StayStatus.Booked || s.Status == StayStatus.CheckedIn) && s.CheckOut > today).ToListAsync(ct);
        var body = Ical.Write($"Room {room.Name}", stays.Select(s => ($"stay-{s.Id}@groceryapp", s.CheckIn, s.CheckOut)), clock.GetUtcNow());
        return TypedResults.Text(body, "text/calendar; charset=utf-8");
    }

    /// <summary>A booking that won't happen frees its nights. An advance taken stays on the khata, to give back or keep as a charge there.</summary>
    /// <summary>
    /// The guest moves to another room (AC broke, an upgrade). A booking moves whole; a guest who is in moves from today,
    /// the old room waits for cleaning, and the nights left are charged at the new room's prices unless the rate is kept.
    /// </summary>
    private static async Task<IResult> MoveAsync(Guid id, MoveStayRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var stay = await db.Stays.SingleOrDefaultAsync(s => s.Id == id, ct);
        if (stay is null)
        {
            return TypedResults.NotFound();
        }

        if (stay.Status is not (StayStatus.Booked or StayStatus.CheckedIn)) return Invalid("Status", "Only a booking or a guest who is in can move.");
        if (stay.RoomId == request.RoomId) return Invalid("RoomId", "Choose a different room.");
        var room = await db.Rooms.AsNoTracking().SingleOrDefaultAsync(r => r.Id == request.RoomId && r.IsActive, ct);
        if (room is null) return Invalid("RoomId", "Choose the room.");
        if (room.Housekeeping == RoomState.OutOfOrder) return Invalid("RoomId", $"Room {room.Name} is out of order ({room.HousekeepingNote}).");
        var today = Today(clock);
        var from = stay.Status == StayStatus.Booked || stay.CheckIn > today ? stay.CheckIn : today;
        if (from >= stay.CheckOut) return Invalid("RoomId", "The stay ends today: check the guest out instead.");

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        if (await ClashAsync(db, stay.Id, room.Id, from, stay.CheckOut, ct) is { } clash)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: clash);
        }

        var oldRoom = await db.Rooms.SingleAsync(r => r.Id == stay.RoomId, ct);
        if (!request.KeepRate)
        {
            var nights = Nights(stay);
            var total = stay.RoomCharge > 0 ? stay.RoomCharge : nights * stay.Rate;
            var kept = decimal.Round(total * (from.DayNumber - stay.CheckIn.DayNumber) / Math.Max(nights, 1), 2);
            stay.RoomCharge = kept + (await NightRatesAsync(db, room, from, stay.CheckOut, ct)).Sum();
            stay.Rate = decimal.Round(stay.RoomCharge / Math.Max(nights, 1), 2);
        }

        if (stay.Status == StayStatus.CheckedIn && oldRoom.Housekeeping == RoomState.Clean)
        {
            oldRoom.Housekeeping = RoomState.Dirty;
        }

        var moved = $"Moved from room {oldRoom.Name} on {from:dd MMM}.";
        stay.Note = string.IsNullOrEmpty(stay.Note) ? moved : $"{stay.Note} {moved}" is var both && both.Length <= 200 ? both : moved;
        db.StayMoves.Add(new StayMove { StayId = stay.Id, FromRoomId = oldRoom.Id, ToRoomId = room.Id, From = from });
        stay.RoomId = room.Id;
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return await GetAsync(id, db, ct);
    }

    /// <summary>
    /// The night audit for one night (default tonight): every room with who is in it,
    /// rooms sold, occupancy of the rooms that can be sold, average rate (room revenue ÷ rooms sold) and revenue per
    /// available room. A booking for the night that never checked in is a no-show once the night has passed.
    /// </summary>
    private static async Task<NightAuditDto> NightAuditAsync(DateOnly? date, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = Today(clock);
        var night = date ?? today;
        var rooms = await db.Rooms.AsNoTracking().Where(r => r.IsActive).OrderBy(r => r.Name).ToListAsync(ct);
        var stays = await db.Stays.AsNoTracking()
            .Where(s => s.Status != StayStatus.Cancelled && ((s.CheckIn <= night && night < s.CheckOut) || s.CheckOut == night)).ToListAsync(ct);
        // A guest who checked out early didn't stay the nights after: go by when they really left (the bill's time for stays
        // checked out before that was kept).
        var billIds = stays.Where(s => s.Status == StayStatus.CheckedOut && s.CheckedOutAt == null && s.BillId != null).Select(s => s.BillId!.Value).ToList();
        var billed = await db.Bills.AsNoTracking().Where(b => billIds.Contains(b.Id)).ToDictionaryAsync(b => b.Id, b => b.OccurredAt, ct);
        DateOnly? Left(Stay s) => s.Status != StayStatus.CheckedOut ? null
            : (s.CheckedOutAt ?? (s.BillId is { } b && billed.TryGetValue(b, out var at) ? at : null)) is { } when ? DateOnly.FromDateTime(when.ToOffset(IndiaTime.Offset).DateTime) : s.CheckOut;
        // A guest who moved rooms slept that night in the room they were in then.
        var stayIds = stays.Select(s => s.Id).ToList();
        var moves = await db.StayMoves.AsNoTracking().Where(m => stayIds.Contains(m.StayId)).ToListAsync(ct);
        Guid RoomOn(Stay s) => moves.Where(m => m.StayId == s.Id && m.From > night).OrderBy(m => m.From).ThenBy(m => m.CreatedAt).FirstOrDefault()?.FromRoomId ?? s.RoomId;
        var inHouse = stays.Where(s => s.CheckIn <= night && night < s.CheckOut && (s.Status == StayStatus.CheckedIn || (s.Status == StayStatus.CheckedOut && Left(s) > night)))
            .GroupBy(RoomOn).Select(g => g.OrderByDescending(s => s.Status == StayStatus.CheckedIn).First()).ToList();
        decimal NightRate(Stay s) => decimal.Round((s.RoomCharge > 0 ? s.RoomCharge : Nights(s) * s.Rate) / Math.Max(Nights(s), 1), 2);
        var outOfOrder = night == today ? rooms.Count(r => r.Housekeeping == RoomState.OutOfOrder) : 0;
        var sellable = Math.Max(rooms.Count - outOfOrder, 0);
        var revenue = inHouse.Sum(NightRate);
        var list = rooms.Select(r =>
        {
            var s = inHouse.FirstOrDefault(x => RoomOn(x) == r.Id);
            var booked = s is null ? stays.FirstOrDefault(x => RoomOn(x) == r.Id && x.Status == StayStatus.Booked && x.CheckIn <= night && night < x.CheckOut) : null;
            var state = s is not null ? "sold" : booked is not null ? (night < today ? "no_show" : "arriving") : night == today && r.Housekeeping == RoomState.OutOfOrder ? "out_of_order" : "empty";
            var who = s ?? booked;
            return new NightRoomDto(r.Name, state, who?.Number, who?.GuestName, who?.Guests ?? 0, s is null ? 0 : NightRate(s));
        }).ToList();
        return new NightAuditDto(night, rooms.Count, outOfOrder, inHouse.Count, sellable == 0 ? 0 : decimal.Round(inHouse.Count * 100m / sellable, 1), revenue,
            inHouse.Count == 0 ? 0 : decimal.Round(revenue / inHouse.Count, 2), sellable == 0 ? 0 : decimal.Round(revenue / sellable, 2), inHouse.Sum(s => s.Guests),
            inHouse.Count(s => s.CheckIn == night), stays.Count(s => (s.Status == StayStatus.CheckedOut && Left(s) == night) || (s.Status == StayStatus.CheckedIn && s.CheckOut == night)),
            list.Count(r => r.State == "no_show"), list);
    }

    private static async Task<IResult> CancelAsync(Guid id, AppDbContext db, CancellationToken ct)
    {
        var stay = await db.Stays.SingleOrDefaultAsync(s => s.Id == id, ct);
        if (stay is null)
        {
            return TypedResults.NotFound();
        }

        if (stay.Status == StayStatus.Booked)
        {
            stay.Status = StayStatus.Cancelled;
            await db.SaveChangesAsync(ct);
        }

        return await GetAsync(id, db, ct);
    }
}

/// <summary>The little of iCal that booking sites' calendars need: all-day events read, all-day events written.</summary>
public static class Ical
{
    public sealed record Event(string Uid, DateOnly Start, DateOnly End, string Summary);

    /// <summary>VEVENTs with a start and end date (DTSTART;VALUE=DATE:20261105 or a date-time); folded lines are joined.</summary>
    public static IEnumerable<Event> Events(string text)
    {
        var lines = text.Replace("\r\n ", "").Replace("\n ", "").Replace("\r", "").Split('\n');
        string? uid = null, summary = null;
        DateOnly? start = null, end = null;
        foreach (var line in lines)
        {
            var colon = line.IndexOf(':');
            if (colon < 0) continue;
            var (key, value) = (line[..colon].Split(';')[0].ToUpperInvariant(), line[(colon + 1)..].Trim());
            switch (key)
            {
                case "BEGIN" when value == "VEVENT": (uid, summary, start, end) = (null, null, null, null); break;
                case "UID": uid = value; break;
                case "SUMMARY": summary = value; break;
                case "DTSTART": start = Date(value); break;
                case "DTEND": end = Date(value); break;
                case "END" when value == "VEVENT" && start is { } s && end is { } e && e > s:
                    yield return new Event(uid ?? $"{s:yyyyMMdd}-{e:yyyyMMdd}", s, e, summary ?? ""); break;
            }
        }
    }

    private static DateOnly? Date(string value) =>
        value.Length >= 8 && DateOnly.TryParseExact(value[..8], "yyyyMMdd", out var d) ? d : null;

    public static string Write(string name, IEnumerable<(string Uid, DateOnly Start, DateOnly End)> events, DateTimeOffset now)
    {
        var b = new System.Text.StringBuilder();
        b.Append("BEGIN:VCALENDAR\r\nVERSION:2.0\r\nPRODID:-//Apna Kaarobar//Rooms//EN\r\nCALSCALE:GREGORIAN\r\n").Append($"X-WR-CALNAME:{name}\r\n");
        foreach (var (uid, start, end) in events)
        {
            b.Append("BEGIN:VEVENT\r\n").Append($"UID:{uid}\r\n").Append($"DTSTAMP:{now.UtcDateTime:yyyyMMdd'T'HHmmss'Z'}\r\n")
                .Append($"DTSTART;VALUE=DATE:{start:yyyyMMdd}\r\n").Append($"DTEND;VALUE=DATE:{end:yyyyMMdd}\r\n").Append("SUMMARY:Booked\r\n").Append("END:VEVENT\r\n");
        }

        return b.Append("END:VCALENDAR\r\n").ToString();
    }
}
