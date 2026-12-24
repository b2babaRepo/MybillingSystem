using System.Security.Claims;
using System.Text.Json;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// A jewellery estimate: the pieces, old metal and price offered at today's rate. The rate per gram of each piece is
/// locked, so when the customer comes back (within the valid days) the bill is made at the estimate's rate even if
/// the day's rate has moved. It moves no stock and is not a sale.
/// </summary>
public sealed class JewelleryEstimate : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public int Number { get; set; }

    public Guid? CustomerId { get; set; }

    /// <summary>The request with each line's rate locked (JSON): what the bill is made from.</summary>
    public required string Request { get; set; }

    /// <summary>The worked quote as shown to the customer (JSON).</summary>
    public required string Quote { get; set; }

    public decimal Total { get; set; }

    public DateOnly ValidUntil { get; set; }

    /// <summary>The bill it became. Null: still open.</summary>
    public Guid? BillId { get; set; }

    public DateTimeOffset? CancelledAt { get; set; }

    public Guid CreatedByUserId { get; set; }
}

public sealed record JewelleryEstimateRequest(
    Guid Id, Guid? CustomerId, IReadOnlyList<JewelleryLineRequest>? Lines, IReadOnlyList<OldMetalRequest>? OldMetal, int? ValidDays = null, bool WithoutGst = false, bool GstIncluded = false);

public sealed record JewelleryEstimateDto(
    Guid Id, int Number, Guid? CustomerId, JewelleryQuoteRequest Request, JewelleryQuoteDto Quote, decimal Total, DateOnly ValidUntil,
    Guid? BillId, DateTimeOffset? CancelledAt, DateTimeOffset CreatedAt, string Status);

public static class JewelleryEstimateEndpoints
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static void Map(RouteGroupBuilder group)
    {
        group.MapGet("/estimates", ListAsync);
        group.MapGet("/estimates/{id:guid}", GetAsync);
        group.MapPost("/estimates", AddAsync);
        group.MapPost("/estimates/{id:guid}/cancel", CancelAsync);
    }

    private static IResult Invalid(string field, string message) => TypedResults.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });

    internal static string StatusOf(JewelleryEstimate e, DateOnly today) =>
        e.BillId is not null ? "billed" : e.CancelledAt is not null ? "cancelled" : e.ValidUntil < today ? "expired" : "open";

    private static JewelleryEstimateDto ToDto(JewelleryEstimate e, DateOnly today) => new(
        e.Id, e.Number, e.CustomerId, JsonSerializer.Deserialize<JewelleryQuoteRequest>(e.Request, Json)!, JsonSerializer.Deserialize<JewelleryQuoteDto>(e.Quote, Json)!,
        e.Total, e.ValidUntil, e.BillId, e.CancelledAt, e.CreatedAt, StatusOf(e, today));

    /// <summary>The lines with their locked rates, for the bill. Null when the estimate can't be billed, with the reason.</summary>
    internal static async Task<(JewelleryEstimate? Estimate, IReadOnlyList<JewelleryLineRequest>? Lines, string? Problem)> LockedAsync(
        Guid id, IReadOnlyList<JewelleryLineRequest>? lines, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var e = await db.JewelleryEstimates.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (e is null) return (null, null, "That estimate was not found.");
        var status = StatusOf(e, IndiaTime.Today(clock));
        if (status != "open") return (null, null, $"Estimate EST-{e.Number} is {status}: make a new estimate at today's rate.");
        var locked = JsonSerializer.Deserialize<JewelleryQuoteRequest>(e.Request, Json)!.Lines ?? [];
        var rates = locked.Where(l => l.PieceId is not null && l.RatePerGram is not null).ToDictionary(l => l.PieceId!.Value, l => l.RatePerGram!.Value);
        // A piece on the estimate keeps the estimate's rate; anything added at the counter goes at today's rate.
        var withRates = (lines ?? []).Select(l => l.PieceId is { } pid && rates.TryGetValue(pid, out var r) ? l with { RatePerGram = r } : l).ToList();
        return (e, withRates, null);
    }

    private static async Task<IResult> ListAsync(string? status, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var query = db.JewelleryEstimates.AsNoTracking();
        if (status == "open") query = query.Where(e => e.BillId == null && e.CancelledAt == null && e.ValidUntil >= today);
        var list = await query.OrderByDescending(e => e.Number).Take(200).ToListAsync(ct);
        return TypedResults.Ok(list.Select(e => ToDto(e, today)).ToList());
    }

    private static async Task<IResult> GetAsync(Guid id, AppDbContext db, TimeProvider clock, CancellationToken ct) =>
        await db.JewelleryEstimates.AsNoTracking().SingleOrDefaultAsync(e => e.Id == id, ct) is { } e ? TypedResults.Ok(ToDto(e, IndiaTime.Today(clock))) : TypedResults.NotFound();

    private static async Task<IResult> AddAsync(JewelleryEstimateRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (await db.JewelleryEstimates.AsNoTracking().AnyAsync(e => e.Id == request.Id, ct)) return await GetAsync(request.Id, db, clock, ct);
        var days = request.ValidDays ?? 7;
        if (days is < 1 or > 30) return Invalid("ValidDays", "An estimate holds its rate for 1 to 30 days.");
        var (worked, problem) = await JewelleryEndpoints.WorkAsync(request.CustomerId, request.Lines, request.OldMetal, db, clock, ct, null, request.WithoutGst, request.GstIncluded);
        if (worked is null) return Invalid("Lines", problem!);
        var q = worked.Quote;
        // Lock each line at the rate it was worked at (the order's booked rate included).
        var lines = request.Lines!.Select((l, i) => l.FixedPrice is null && q.Lines[i].FixedPrice is false ? l with { RatePerGram = q.Lines[i].RatePerGram } : l).ToList();
        var locked = new JewelleryQuoteRequest(request.CustomerId, lines, request.OldMetal, null, request.WithoutGst, GstIncluded: request.GstIncluded);
        var today = IndiaTime.Today(clock);
        var e = new JewelleryEstimate
        {
            Id = request.Id, Number = await db.NextNumberAsync<JewelleryEstimate>(ct), CustomerId = request.CustomerId,
            Request = JsonSerializer.Serialize(locked, Json), Quote = JsonSerializer.Serialize(q, Json), Total = q.Total,
            ValidUntil = today.AddDays(days), CreatedByUserId = user.UserId()!.Value,
        };
        db.JewelleryEstimates.Add(e);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(ToDto(e, today));
    }

    private static async Task<IResult> CancelAsync(Guid id, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var e = await db.JewelleryEstimates.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (e is null) return TypedResults.NotFound();
        if (e.BillId is not null) return Invalid("Id", "This estimate is already billed.");
        e.CancelledAt ??= clock.GetUtcNow();
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(ToDto(e, IndiaTime.Today(clock)));
    }
}
