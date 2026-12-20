using System.Security.Claims;
using System.Text.Json;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// An estimate (quotation): the prices offered before the customer decides. It moves no stock, puts nothing on the
/// khata and is not a sale or a tax invoice. When the customer agrees, it is loaded into a bill and marked billed.
/// </summary>
public sealed class Estimate : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public int Number { get; set; }

    public Guid? CustomerId { get; set; }

    /// <summary>For a walk-in with no khata: the name to print.</summary>
    public string? PartyName { get; set; }

    /// <summary>The lines (JSON): product, name, quantity, unit, rate.</summary>
    public required string Lines { get; set; }

    public decimal Total { get; set; }

    public DateOnly ValidUntil { get; set; }

    public string? Note { get; set; }

    /// <summary>Which job or site it is for ("Sharma ji house, sector 5"): for the shop's own list, kept apart from the printed note.</summary>
    public string? Site { get; set; }

    /// <summary>A walk-in's mobile number, so the estimate can be found and sent without a khata.</summary>
    public string? PartyPhone { get; set; }

    /// <summary>The bill that billed the last of it. Null: still open (nothing billed yet, or partly billed).</summary>
    public Guid? BillId { get; set; }

    /// <summary>What each bill took from it, line by line (JSON list of <see cref="EstimateBilling"/>).</summary>
    public string Billed { get; set; } = "[]";

    public DateTimeOffset? CancelledAt { get; set; }

    public Guid CreatedByUserId { get; set; }
}

/// <summary><see cref="Description"/>: more about the item (model, size, RAM), printed under its name.</summary>
public sealed record EstimateLine(Guid? ProductId, string Name, decimal Quantity, Unit Unit, decimal UnitPrice, decimal Amount, decimal? Bags = null, string? Description = null, decimal? GstRate = null);

public sealed record EstimateLineRequest(Guid? ProductId, string? Name, decimal Quantity, Unit? Unit, decimal UnitPrice, decimal? Bags = null, string? Description = null);

/// <summary>One bill made (in part) from an estimate: how much of each line it took.</summary>
public sealed record EstimateBilling(Guid BillId, IReadOnlyList<decimal> Quantities);

public sealed record EstimateRequest(Guid Id, Guid? CustomerId, string? PartyName, IReadOnlyList<EstimateLineRequest>? Lines, int? ValidDays = null, string? Note = null, string? Site = null, string? PartyPhone = null);

/// <summary><see cref="Quantities"/>: how much of each line went on the bill; null: all that was left.</summary>
public sealed record EstimateBilledRequest(Guid BillId, IReadOnlyList<decimal>? Quantities = null);

public sealed record EstimateDto(
    Guid Id, int Number, Guid? CustomerId, string? PartyName, IReadOnlyList<EstimateLine> Lines, decimal Total, DateOnly ValidUntil, string? Note,
    Guid? BillId, DateTimeOffset? CancelledAt, DateTimeOffset CreatedAt,
    // How much of each line (same order) has gone on delivery challans so far.
    IReadOnlyList<decimal>? Delivered = null,
    // How much of each line is still to bill, its value, and open / partly / billed / cancelled.
    IReadOnlyList<decimal>? Left = null, decimal LeftAmount = 0, string Status = "open", string? Site = null, string? PartyPhone = null);

public static class Estimates
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static IEndpointRouteBuilder MapEstimates(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/estimates").WithTags("Khata").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("", ListAsync);
        group.MapGet("/{id:guid}", GetAsync);
        // The estimates a bill was made from, so the bill can print "from estimate #N".
        group.MapGet("/for-bill/{billId:guid}", async (Guid billId, AppDbContext db, CancellationToken ct) =>
        {
            var mark = billId.ToString();
            return TypedResults.Ok(await db.Estimates.AsNoTracking()
                .Where(e => e.BillId == billId || e.Billed.Contains(mark))
                .OrderBy(e => e.Number).Select(e => e.Number).ToListAsync(ct));
        });
        group.MapPost("", AddAsync);
        group.MapPost("/{id:guid}/billed", BilledAsync);
        // BUSY's F4: the rest isn't wanted any more; it stops showing as pending (what was billed stays billed).
        group.MapPost("/{id:guid}/close-rest", async (Guid id, AppDbContext db, CancellationToken ct) =>
        {
            var estimate = await db.Estimates.SingleOrDefaultAsync(e => e.Id == id, ct);
            if (estimate is null)
            {
                return Results.NotFound();
            }

            if (estimate.CancelledAt is null && estimate.BillId is null)
            {
                estimate.BillId = Guid.Empty;
                await db.SaveChangesAsync(ct);
            }

            return Results.Ok(ToDto(estimate));
        });
        group.MapPost("/{id:guid}/cancel", CancelAsync);
        return app;
    }

    private static EstimateDto ToDto(Estimate e, Dictionary<string, decimal>? delivered = null)
    {
        var lines = JsonSerializer.Deserialize<List<EstimateLine>>(e.Lines, Json) ?? [];
        // Shared out line by line in order, so two lines of the same item fill up one after the other.
        var pool = delivered is null ? null : new Dictionary<string, decimal>(delivered);
        var done = pool is null ? null : lines.Select(l =>
        {
            var key = Key(l.ProductId, l.Name);
            var take = Math.Min(l.Quantity, pool.GetValueOrDefault(key));
            pool[key] = pool.GetValueOrDefault(key) - take;
            return take;
        }).ToList();
        var left = Left(e, lines);
        var status = e.CancelledAt is not null ? "cancelled" : e.BillId == Guid.Empty ? "closed" : e.BillId is not null ? "billed" : Billings(e).Count > 0 ? "partly" : "open";
        return new(e.Id, e.Number, e.CustomerId, e.PartyName, lines, e.Total, e.ValidUntil, e.Note, e.BillId, e.CancelledAt, e.CreatedAt, done,
            left, lines.Select((l, i) => Money.LineAmount(left[i], l.UnitPrice, l.Unit)).Sum(), status, e.Site, e.PartyPhone);
    }

    internal static List<EstimateBilling> Billings(Estimate e) => JsonSerializer.Deserialize<List<EstimateBilling>>(e.Billed, Json) ?? [];

    /// <summary>Each line's quantity still to bill: none once billed in full or cancelled.</summary>
    internal static decimal[] Left(Estimate e, List<EstimateLine> lines)
    {
        if (e.BillId is not null || e.CancelledAt is not null)
        {
            return new decimal[lines.Count];
        }

        var billed = Billings(e);
        return lines.Select((l, i) => Math.Max(0, l.Quantity - billed.Sum(b => i < b.Quantities.Count ? b.Quantities[i] : 0))).ToArray();
    }

    /// <summary>A bill was cancelled: what it took from estimates is open on them again.</summary>
    internal static async Task UnbillAsync(AppDbContext db, Guid billId, CancellationToken ct)
    {
        var mark = billId.ToString();
        foreach (var estimate in await db.Estimates.Where(e => e.BillId == billId || e.Billed.Contains(mark)).ToListAsync(ct))
        {
            // Whatever bill finished it, something is open again now.
            estimate.Billed = JsonSerializer.Serialize(Billings(estimate).Where(b => b.BillId != billId).ToList(), Json);
            estimate.BillId = null;
        }

        await db.SaveChangesAsync(ct);
    }

    /// <summary>How an estimate line and a challan line are matched: the item, or the typed name for a loose line.</summary>
    internal static string Key(Guid? productId, string name) => productId?.ToString() ?? name.Trim().ToLowerInvariant();

    /// <summary>What has gone on challans against each estimate, by item.</summary>
    private static async Task<Dictionary<Guid, Dictionary<string, decimal>>> DeliveredAsync(AppDbContext db, IReadOnlyCollection<Guid> ids, CancellationToken ct)
    {
        // What came back from the site (a challan reversal) was not delivered after all.
        var challans = await db.Challans.AsNoTracking().Where(c => c.EstimateId != null && ids.Contains(c.EstimateId.Value)).ToListAsync(ct);
        return challans.GroupBy(c => c.EstimateId!.Value).ToDictionary(g => g.Key, g => g
            .SelectMany(c =>
            {
                var back = TradeEndpoints.Settlements(c).Where(s => s.Kind == "back").ToList();
                return TradeEndpoints.Lines(c).Select((l, i) => l with { Quantity = l.Quantity - back.Sum(s => i < s.Quantities.Count ? s.Quantities[i] : 0) });
            })
            .GroupBy(l => Key(l.ProductId, l.Name)).ToDictionary(x => x.Key, x => x.Sum(l => l.Quantity)));
    }

    /// <summary>Each item's quantity on the estimate less what has already gone on challans.</summary>
    internal static async Task<Dictionary<string, decimal>> LeftToDeliverAsync(AppDbContext db, Estimate estimate, CancellationToken ct)
    {
        var sent = (await DeliveredAsync(db, [estimate.Id], ct)).GetValueOrDefault(estimate.Id) ?? [];
        return (JsonSerializer.Deserialize<List<EstimateLine>>(estimate.Lines, Json) ?? [])
            .GroupBy(l => Key(l.ProductId, l.Name)).ToDictionary(g => g.Key, g => g.Sum(l => l.Quantity) - sent.GetValueOrDefault(g.Key));
    }

    /// <summary>The last 100, newest first; <paramref name="open"/>: only those not billed or cancelled.</summary>
    /// <summary>Newest first; <paramref name="take"/> (100 to 1000, in steps the screen asks for) brings older ones in.</summary>
    private static async Task<IReadOnlyList<EstimateDto>> ListAsync(bool? open, int? take, AppDbContext db, CancellationToken ct)
    {
        var list = await db.Estimates.AsNoTracking().Where(e => open != true || (e.BillId == null && e.CancelledAt == null))
            .OrderByDescending(e => e.Number).Take(Math.Clamp(take ?? 100, 1, 1000)).ToListAsync(ct);
        var delivered = await DeliveredAsync(db, list.Select(e => e.Id).ToList(), ct);
        return list.Select(e => ToDto(e, delivered.GetValueOrDefault(e.Id) ?? [])).ToList();
    }

    private static async Task<IResult> GetAsync(Guid id, AppDbContext db, CancellationToken ct) =>
        await db.Estimates.AsNoTracking().SingleOrDefaultAsync(e => e.Id == id, ct) is { } e
            ? TypedResults.Ok(ToDto(e, (await DeliveredAsync(db, [e.Id], ct)).GetValueOrDefault(e.Id) ?? []))
            : TypedResults.NotFound();

    private static async Task<IResult> AddAsync(EstimateRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (await db.Estimates.AsNoTracking().SingleOrDefaultAsync(e => e.Id == request.Id, ct) is { } existing)
        {
            return TypedResults.Ok(ToDto(existing));
        }

        var lines = request.Lines ?? [];
        var ids = lines.Where(l => l.ProductId is not null).Select(l => l.ProductId!.Value).Distinct().ToList();
        var products = await db.Products.AsNoTracking().Where(p => ids.Contains(p.Id)).ToDictionaryAsync(p => p.Id, ct);
        if (request.Id == Guid.Empty || lines.Count is 0 or > 200
            || lines.Any(l => (l.ProductId is { } pid ? !products.ContainsKey(pid) : string.IsNullOrWhiteSpace(l.Name)) || !Money.IsValidQuantity(l.Quantity) || !Money.IsValidAmount(l.UnitPrice)))
        {
            return Invalid("Lines", "Add the items with how many and the price of each.");
        }

        if (request.CustomerId is { } cid && !await db.Customers.AnyAsync(c => c.Id == cid, ct))
        {
            return Invalid("CustomerId", "That customer isn't in this shop.");
        }

        if (request.ValidDays is < 1 or > 365 || request.PartyName?.Trim().Length > 80 || request.Note?.Trim().Length > 300
            || request.Site?.Trim().Length > 120 || (!string.IsNullOrWhiteSpace(request.PartyPhone) && !System.Text.RegularExpressions.Regex.IsMatch(request.PartyPhone.Trim(), @"^\+?[0-9 ]{6,15}$")))
        {
            return Invalid("ValidDays", "Keep it valid for 1 to 365 days, the name under 80 letters and the note under 300.");
        }

        var built = lines.Select(l =>
        {
            var product = l.ProductId is { } pid ? products[pid] : null;
            return new EstimateLine(l.ProductId, product?.Name ?? l.Name!.Trim(), l.Quantity, product?.Unit ?? l.Unit ?? Unit.Piece, l.UnitPrice, Money.LineAmount(l.Quantity, l.UnitPrice, product?.Unit ?? l.Unit),
                // Whole bags, when the item is kept in bags: the bill made from it sells them as bags.
                l.Bags is > 0 and <= 100_000 && product?.BagSize != null ? l.Bags : null,
                string.IsNullOrWhiteSpace(l.Description) ? null : l.Description.Trim()[..Math.Min(l.Description.Trim().Length, 300)],
                // The GST rate on the day of the estimate, so its tax split stays as quoted when the item's rate changes later.
                product?.GstRate);
        }).ToList();
        // One number at a time: two estimates saved at once would otherwise take the same number.
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        await db.Database.ExecuteSqlAsync($"SELECT pg_advisory_xact_lock(hashtext('estimates'))", ct);
        var estimate = new Estimate
        {
            Id = request.Id, CustomerId = request.CustomerId, PartyName = string.IsNullOrWhiteSpace(request.PartyName) ? null : request.PartyName.Trim(),
            Lines = JsonSerializer.Serialize(built, Json), Total = built.Sum(l => l.Amount), ValidUntil = IndiaTime.Today(clock).AddDays(request.ValidDays ?? 15),
            Note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim(),
            Site = string.IsNullOrWhiteSpace(request.Site) ? null : request.Site.Trim(), PartyPhone = string.IsNullOrWhiteSpace(request.PartyPhone) ? null : request.PartyPhone.Trim(), CreatedByUserId = user.UserId()!.Value,
            Number = await db.NextNumberAsync<Estimate>(ct),
        };
        db.Estimates.Add(estimate);
        await db.SaveChangesAsync(ct);
        await transaction.CommitAsync(ct);
        return TypedResults.Created($"/api/v1/estimates/{estimate.Id}", ToDto(estimate));
    }

    /// <summary>The customer agreed and the bill was made from it. Safe to send twice.</summary>
    private static async Task<IResult> BilledAsync(Guid id, EstimateBilledRequest request, AppDbContext db, CancellationToken ct)
    {
        var estimate = await db.Estimates.SingleOrDefaultAsync(e => e.Id == id, ct);
        if (estimate is null)
        {
            return TypedResults.NotFound();
        }

        // Sent again for the same bill: already recorded.
        var billings = Billings(estimate);
        if (estimate.BillId == request.BillId || billings.Any(b => b.BillId == request.BillId))
        {
            return TypedResults.Ok(ToDto(estimate));
        }

        if (estimate.CancelledAt is not null || estimate.BillId is not null)
        {
            return Invalid("Id", "This estimate is already billed or cancelled.");
        }

        // The phone sends this after the bill, in the same queue, so the bill is here first.
        // An order made from the estimate takes its items the same way (BUSY: quotation → order); the order's bill doesn't touch it again.
        if (!await db.Bills.AnyAsync(b => b.Id == request.BillId, ct) && !await db.SaleOrders.AnyAsync(o => o.Id == request.BillId, ct))
        {
            return Invalid("BillId", "That bill isn't in this shop.");
        }

        var lines = JsonSerializer.Deserialize<List<EstimateLine>>(estimate.Lines, Json) ?? [];
        var left = Left(estimate, lines);
        // A bill takes at most what is left of each line (the counter may have sold less, or more of something else).
        var took = request.Quantities is { } q && q.Count == lines.Count && q.All(x => x >= 0)
            ? q.Select((x, i) => Math.Min(x, left[i])).ToArray()
            : left;
        if (took.Sum() <= 0)
        {
            return Invalid("Quantities", "Nothing of this estimate went on the bill.");
        }

        billings.Add(new EstimateBilling(request.BillId, took));
        estimate.Billed = JsonSerializer.Serialize(billings, Json);
        if (left.Select((x, i) => x - took[i]).All(x => x <= 0))
        {
            estimate.BillId = request.BillId;
        }

        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(ToDto(estimate));
    }

    private static async Task<IResult> CancelAsync(Guid id, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var estimate = await db.Estimates.SingleOrDefaultAsync(e => e.Id == id, ct);
        if (estimate is null)
        {
            return TypedResults.NotFound();
        }

        if (estimate.BillId is not null || Billings(estimate).Count > 0)
        {
            return Invalid("Id", "This estimate is already (partly) billed.");
        }

        estimate.CancelledAt ??= clock.GetUtcNow();
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(ToDto(estimate));
    }
}
