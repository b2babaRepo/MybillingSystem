using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using GroceryKhata.Api.Shops;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// A supplier's bill for finished jewellery: one metal and purity, a total weight and a cost. It is split into tagged
/// pieces whose weights must add up to the lot, and each piece keeps its share of the cost (by weight).
/// </summary>
public sealed class JewelleryLot : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    /// <summary>The shop's own lot number: L-1, L-2…</summary>
    public int Number { get; set; }

    public Guid SupplierId { get; set; }

    /// <summary>The number on the supplier's bill.</summary>
    public string? BillNo { get; set; }

    /// <summary>The date on the supplier's bill.</summary>
    public DateOnly BillDate { get; set; }

    public required string Metal { get; set; }

    public int Purity { get; set; }

    /// <summary>Gross grams on the bill; the tags add up to it within what a scale may be out, or there is a reason why not.</summary>
    public decimal Gross { get; set; }

    /// <summary>What the tags weighed together when the lot was entered. Null on lots from before this was kept.</summary>
    public decimal? TaggedGross { get; set; }

    /// <summary>How many pieces the supplier's bill says. Null: not given.</summary>
    public int? BilledPieces { get; set; }

    /// <summary>Why the tags don't add up to the bill: scale, thread, short or returned. Null: they do.</summary>
    public string? DifferenceReason { get; set; }

    /// <summary>What the bill is for ("Gold chain"): the name for the tags still to be made.</summary>
    public string? Item { get; set; }

    /// <summary>When the last tag was made. Null: the bill is in, and some pieces are still waiting to be weighed and tagged.</summary>
    public DateTimeOffset? TagsDoneAt { get; set; }

    /// <summary>Fine grams: gross × purity.</summary>
    public decimal Fine { get; set; }

    /// <summary>What the lot cost before GST.</summary>
    public decimal Cost { get; set; }

    public decimal GstPercent { get; set; }

    /// <summary>GST the supplier charged: the shop's input credit.</summary>
    public decimal Gst { get; set; }

    /// <summary>Cost plus GST: what goes on the supplier's khata.</summary>
    public decimal Total { get; set; }

    public Guid CreatedByUserId { get; set; }
}

/// <summary><see cref="Pieces"/>: each tag cut from the lot. Their metal and purity are the lot's.</summary>
public sealed record JewelleryLotRequest(
    Guid Id, Guid SupplierId, string? BillNo, DateOnly? BillDate, string Metal, int Purity, decimal Gross, decimal Cost, decimal? GstPercent,
    IReadOnlyList<JewelleryPieceRequest>? Pieces,
    // The bill's own piece count, and why the tags differ from the bill (owner only: scale, thread, short or returned).
    int? BilledPieces = null, string? DifferenceReason = null,
    // TagLater: the pieces here are only some of the bill's (or none); the rest wait to be weighed and tagged.
    string? Item = null, bool TagLater = false);

/// <summary>More tags for a lot still waiting. <see cref="TagsBefore"/>: how many it had when opened, so a resend never tags twice.</summary>
public sealed record JewelleryLotTagsRequest(IReadOnlyList<JewelleryPieceRequest>? Pieces, int TagsBefore, bool TagLater = false, string? DifferenceReason = null);

/// <summary>What of a lot is not tagged yet: pieces, grams and their share of the cost.</summary>
public sealed record JewelleryLotWaitingDto(int Pieces, decimal Gross, decimal Cost);

public sealed record JewelleryLotDto(
    Guid Id, int Number, Guid SupplierId, string SupplierName, string? BillNo, DateOnly BillDate, string Metal, int Purity, decimal Gross, decimal Fine,
    decimal Cost, decimal Gst, decimal Total, IReadOnlyList<JewelleryLotPieceDto> Pieces, int Sold, decimal? TaggedGross = null, int? BilledPieces = null, string? DifferenceReason = null,
    string? Item = null, JewelleryLotWaitingDto? Waiting = null);

/// <summary>A tag cut from a lot, with its share of the lot's cost.</summary>
public sealed record JewelleryLotPieceDto(Guid Id, int TagNo, string Name, decimal Gross, decimal Cost, bool Sold);

public static class JewelleryLotEndpoints
{
    /// <summary>
    /// How far the tags may be from the bill's weight with nothing wrong: a 0.01 g scale may be out by half its last digit
    /// on each piece, so more pieces may differ by more; at least 0.010 g and never over 0.100 g.
    /// </summary>
    public static decimal WeightTolerance(int pieces) => Math.Clamp(0.005m * pieces, 0.010m, 0.100m);

    private static readonly string[] DifferenceReasons = ["scale", "thread", "short", "returned"];

    public static void Map(RouteGroupBuilder group)
    {
        group.MapGet("/lots", ListAsync).RequireOwnerOrSupervisor();
        group.MapPost("/lots", AddAsync).RequireOwnerOrSupervisor();
        group.MapPost("/lots/{id:guid}/tags", TagAsync).RequireOwnerOrSupervisor();
    }

    /// <summary>Noon in India on the bill's date: when the lot's bill counts on the khata and in GST.</summary>
    private static DateTimeOffset At(DateOnly billDate) => new DateTimeOffset(billDate.ToDateTime(new TimeOnly(12, 0)), IndiaTime.Offset).ToUniversalTime();

    /// <summary>
    /// The supplier lots whose bill date falls in [start, end), as purchase bills (not saved): one line of the lot's cost
    /// before GST and its GST, so the GST month, the Tally export, the purchase register and the GSTR-2B match count them
    /// with the supplier's other bills. The id is the lot's own, so a re-export updates the same Tally voucher.
    /// </summary>
    internal static async Task<List<Purchase>> AsPurchasesAsync(AppDbContext db, DateTimeOffset start, DateTimeOffset end, CancellationToken ct)
    {
        var from = DateOnly.FromDateTime(start.ToOffset(IndiaTime.Offset).DateTime);
        var to = DateOnly.FromDateTime(end.ToOffset(IndiaTime.Offset).DateTime);
        var lots = await db.JewelleryLots.AsNoTracking().Where(l => l.BillDate >= from && l.BillDate < to).ToListAsync(ct);
        return lots.Select(l => new Purchase
        {
            Id = l.Id, ShopId = l.ShopId, SupplierId = l.SupplierId, BillNo = l.BillNo ?? $"L-{l.Number}", Total = l.Total, OccurredAt = At(l.BillDate), CreatedByUserId = l.CreatedByUserId,
            Lines = [new PurchaseLine { ShopId = l.ShopId, PurchaseId = l.Id, Quantity = l.Gross, UnitCost = l.Gross == 0 ? 0 : decimal.Round(l.Cost / l.Gross, 2), GstRate = l.GstPercent, Taxable = l.Cost, Gst = l.Gst }],
        }).ToList();
    }

    private static string Note(int number, string? billNo)
    {
        var note = $"Jewellery L-{number}" + (billNo is null ? "" : $" {billNo}");
        return note[..Math.Min(note.Length, 40)];
    }

    private static IResult Invalid(string field, string message) => TypedResults.ValidationProblem(new Dictionary<string, string[]> { [field] = [message] });

    private static async Task<IResult> ListAsync(AppDbContext db, CancellationToken ct)
    {
        var lots = await db.JewelleryLots.AsNoTracking().OrderByDescending(l => l.TagsDoneAt == null).ThenByDescending(l => l.Number).Take(200).ToListAsync(ct);
        return TypedResults.Ok(await ToDtosAsync(db, lots.OrderByDescending(l => l.Number).ToList(), ct));
    }

    private static async Task<List<JewelleryLotDto>> ToDtosAsync(AppDbContext db, List<JewelleryLot> lots, CancellationToken ct)
    {
        var ids = lots.Select(l => l.Id).ToList();
        var supplierIds = lots.Select(l => l.SupplierId).Distinct().ToList();
        var names = await db.Suppliers.AsNoTracking().Where(s => supplierIds.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.Name, ct);
        var pieces = (await db.JewelleryPieces.AsNoTracking().Where(p => p.LotId != null && ids.Contains(p.LotId.Value)).Select(p => new { p.LotId, Dto = new JewelleryLotPieceDto(p.Id, p.TagNo, p.Name, p.Gross, p.Cost ?? 0, p.SoldBillId != null) }).ToListAsync(ct))
            .ToLookup(p => p.LotId!.Value);
        return lots.Select(l => new JewelleryLotDto(l.Id, l.Number, l.SupplierId, names.GetValueOrDefault(l.SupplierId, "?"), l.BillNo, l.BillDate, l.Metal, l.Purity, l.Gross, l.Fine,
            l.Cost, l.Gst, l.Total, pieces[l.Id].Select(p => p.Dto).OrderBy(p => p.TagNo).ToList(), pieces[l.Id].Count(p => p.Dto.Sold), l.TaggedGross, l.BilledPieces, l.DifferenceReason, l.Item,
            l.TagsDoneAt is not null ? null : new JewelleryLotWaitingDto((l.BilledPieces ?? 0) - pieces[l.Id].Count(), l.Gross - pieces[l.Id].Sum(p => p.Dto.Gross), l.Cost - pieces[l.Id].Sum(p => p.Dto.Cost)))).ToList();
    }

    /// <summary>What is wrong with these pieces for a lot of this metal and purity, or null.</summary>
    private static async Task<string?> CheckPiecesAsync(AppDbContext db, IReadOnlyList<JewelleryPieceRequest> lines, string metal, int purity, CancellationToken ct)
    {
        for (var i = 0; i < lines.Count; i++)
        {
            var p = lines[i];
            if (p.Metal != metal || p.Purity != purity) return $"Piece {i + 1} must be the lot's metal and purity.";
            if (JewelleryEndpoints.CheckPiece(p) is { } problem) return $"Piece {i + 1}: {problem}";
        }

        var huids = lines.Where(p => !string.IsNullOrWhiteSpace(p.Huid)).Select(p => p.Huid!.Trim().ToUpperInvariant()).ToList();
        if (huids.Count != huids.Distinct().Count()) return "The same HUID is on two pieces.";
        return await db.JewelleryPieces.Where(p => p.Huid != null && huids.Contains(p.Huid)).Select(p => p.Huid).FirstOrDefaultAsync(ct) is { } taken
            ? $"HUID {taken} is already on another piece." : null;
    }

    /// <summary>
    /// Whether a lot with this many tags in all, weighing this much, can be saved: with the rest to tag later, or finished,
    /// when it must match the bill or the owner say why not. Gives the reason to keep, or the problem.
    /// </summary>
    private static (IResult? Problem, string? Reason) Judge(ClaimsPrincipal user, decimal gross, int? billed, int count, decimal tagged, string? why, bool later)
    {
        if (billed is < 1 or > 200) return (Invalid("BilledPieces", "The bill can have 1 to 200 pieces."), null);
        if (billed is { } said && count > said) return (Invalid("BilledPieces", $"There are {count} tags, but the bill has {said} pieces."), null);
        if (later)
        {
            if (billed is null) return (Invalid("BilledPieces", "Enter how many pieces the bill has, to tag some later."), null);
            if (count == billed) return (Invalid("Pieces", "Every piece on the bill has its tag: finish the lot."), null);
            return tagged >= gross ? (Invalid("Pieces", $"The pieces already weigh {tagged:0.000} g and the bill says {gross:0.000} g: nothing is left for the rest. Weigh again."), null) : (null, null);
        }

        if (count == 0) return (Invalid("Pieces", "Add the pieces cut from the lot (1 to 200)."), null);
        var tolerance = WeightTolerance(count);
        var missing = count < (billed ?? count);
        var reason = string.IsNullOrWhiteSpace(why) ? null : why.Trim();
        if (reason is not null && !DifferenceReasons.Contains(reason)) return (Invalid("DifferenceReason", "Choose why the weight differs."), null);
        if (Math.Abs(tagged - gross) <= tolerance && !missing) return (null, null);
        if (reason is null)
            return (Invalid("Pieces", missing
                ? $"The bill has {billed} pieces but there are {count} tags. Tag every piece, or the owner can save it with a reason."
                : $"The pieces weigh {tagged:0.000} g but the bill says {gross:0.000} g. Weigh again: they must match within {tolerance:0.000} g, or the owner can save it with a reason."), null);
        if (!LedgerEndpoints.IsOwner(user)) return (Invalid("DifferenceReason", "Only the owner can save a lot that doesn't match its bill."), null);
        if (missing && !NotHere(reason)) return (Invalid("DifferenceReason", "Pieces are missing: say whether they came short or were sent back."), null);
        return NotHere(reason) && tagged > gross ? (Invalid("DifferenceReason", "The pieces weigh more than the bill, so they did not come short."), null) : (null, reason);
    }

    /// <summary>Fewer or lighter than billed: the rest did not come, or went back.</summary>
    private static bool NotHere(string? reason) => reason is "short" or "returned";

    /// <summary>
    /// Makes the tags. Each costs its own grams' share of the bill; when they finish the lot (and all of it is here) they
    /// share what is left of the cost instead, the last taking the rounding, so the tags add up to the bill.
    /// </summary>
    private static async Task AddTagsAsync(AppDbContext db, JewelleryLot lot, IReadOnlyList<JewelleryPieceRequest> lines, decimal spent, CancellationToken ct)
    {
        var next = (await db.JewelleryPieces.MaxAsync(p => (int?)p.TagNo, ct) ?? 0) + 1;
        var closes = lot.TagsDoneAt is not null && !NotHere(lot.DifferenceReason);
        var (pool, grams) = closes ? (lot.Cost - spent, lines.Sum(p => JewelleryMath.Grams(p.Gross))) : (lot.Cost, lot.Gross);
        var left = pool;
        for (var i = 0; i < lines.Count; i++)
        {
            var piece = new JewelleryPiece { Name = "", Metal = lot.Metal, MakingType = "per_gram", TagNo = next + i, LotId = lot.Id };
            JewelleryEndpoints.Apply(piece, lines[i]);
            piece.Cost = closes && i == lines.Count - 1 ? left : decimal.Round(pool * piece.Gross / grams, 2);
            left -= piece.Cost.Value;
            db.JewelleryPieces.Add(piece);
            await JewelleryWorkshopEndpoints.SetStonesAsync(db, piece, lines[i].Stones, ct);
        }
    }

    /// <summary>Weighs and tags more of a lot whose bill is already in: the rest of it, or some with the rest still later.</summary>
    private static async Task<IResult> TagAsync(Guid id, JewelleryLotTagsRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        // Held until saved, so two counters can't both tag the same pieces.
        if (await db.JewelleryLots.FromSql($"SELECT * FROM jewellery_lots WHERE id = {id} FOR UPDATE").SingleOrDefaultAsync(ct) is not { } lot) return TypedResults.NotFound();
        var made = await db.JewelleryPieces.AsNoTracking().Where(p => p.LotId == id).Select(p => new { p.Gross, p.Cost }).ToListAsync(ct);
        if (lot.TagsDoneAt is not null || made.Count != request.TagsBefore) return Invalid("Pieces", "More tags were made for this lot since you opened it. Open it again.");

        var lines = request.Pieces ?? [];
        if (request.TagLater && lines.Count == 0) return Invalid("Pieces", "Weigh at least one piece.");
        if (await CheckPiecesAsync(db, lines, lot.Metal, lot.Purity, ct) is { } wrong) return Invalid("Pieces", wrong);
        var tagged = made.Sum(p => p.Gross) + lines.Sum(p => JewelleryMath.Grams(p.Gross));
        var (problem, reason) = Judge(user, lot.Gross, lot.BilledPieces, made.Count + lines.Count, tagged, request.DifferenceReason, request.TagLater);
        if (problem is not null) return problem;

        lot.TaggedGross = tagged;
        lot.DifferenceReason = reason;
        lot.TagsDoneAt = request.TagLater ? null : clock.GetUtcNow();
        await AddTagsAsync(db, lot, lines, made.Sum(p => p.Cost ?? 0), ct);
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return TypedResults.Ok((await ToDtosAsync(db, [lot], ct))[0]);
    }

    private static async Task<IResult> AddAsync(JewelleryLotRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (await db.JewelleryLots.AsNoTracking().SingleOrDefaultAsync(l => l.Id == request.Id, ct) is { } saved)
            return TypedResults.Ok((await ToDtosAsync(db, [saved], ct))[0]);

        if (request.Id == Guid.Empty) return Invalid("Id", "Send an id for this lot.");
        var supplier = await db.Suppliers.AsNoTracking().SingleOrDefaultAsync(s => s.Id == request.SupplierId, ct);
        if (supplier is null || !supplier.IsActive) return Invalid("SupplierId", "Choose the supplier the lot came from.");
        var billNo = string.IsNullOrWhiteSpace(request.BillNo) ? null : request.BillNo.Trim();
        if (billNo is { Length: > 40 }) return Invalid("BillNo", "The bill number is up to 40 letters.");
        if (billNo is not null && await db.JewelleryLots.AnyAsync(l => l.SupplierId == supplier.Id && l.BillNo == billNo, ct))
            return Invalid("BillNo", $"Bill {billNo} from {supplier.Name} is already entered.");
        if (!JewelleryMath.ValidPurity(request.Metal, request.Purity)) return Invalid("Purity", "Choose gold or silver and its purity.");
        if (request.Gross <= 0 || request.Gross > 100_000) return Invalid("Gross", "Enter the lot's gross weight in grams.");
        if (request.Cost <= 0 || request.Cost > 1_000_000_000) return Invalid("Cost", "Enter what the lot cost before GST.");
        var gstPercent = request.GstPercent ?? 3;
        if (gstPercent is < 0 or > 5 || decimal.Round(gstPercent, 2) != gstPercent) return Invalid("GstPercent", "GST on jewellery is 3% (0 if the supplier charged none).");
        var today = IndiaTime.Today(clock);
        var billDate = request.BillDate ?? today;
        if (billDate > today || billDate < today.AddYears(-1)) return Invalid("BillDate", "The bill date can't be in the future or over a year old.");

        var lines = request.Pieces ?? [];
        if (await CheckPiecesAsync(db, lines, request.Metal, request.Purity, ct) is { } wrong) return Invalid("Pieces", wrong);
        var gross = JewelleryMath.Grams(request.Gross);
        var tagged = lines.Sum(p => JewelleryMath.Grams(p.Gross));
        if (lines.Count > 200) return Invalid("Pieces", "Add the pieces cut from the lot (1 to 200).");
        var (problem, reason) = Judge(user, gross, request.BilledPieces, lines.Count, tagged, request.DifferenceReason, request.TagLater);
        if (problem is not null) return problem;
        var item = string.IsNullOrWhiteSpace(request.Item) ? null : request.Item.Trim();
        if (item is { Length: > 80 }) return Invalid("Item", "The item name is up to 80 letters.");

        var cost = decimal.Round(request.Cost, 2);
        var gst = decimal.Round(cost * gstPercent / 100, 2);
        var userId = user.UserId()!.Value;
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var lot = new JewelleryLot
        {
            Id = request.Id, Number = (await db.JewelleryLots.MaxAsync(l => (int?)l.Number, ct) ?? 0) + 1, SupplierId = supplier.Id, BillNo = billNo, BillDate = billDate,
            Metal = request.Metal, Purity = request.Purity, Gross = gross, TaggedGross = tagged, BilledPieces = request.BilledPieces, DifferenceReason = reason, Item = item, TagsDoneAt = request.TagLater ? null : clock.GetUtcNow(), Fine = JewelleryMath.Grams(gross * request.Purity / 1000m),
            Cost = cost, GstPercent = gstPercent, Gst = gst, Total = cost + gst, CreatedByUserId = userId,
        };
        db.JewelleryLots.Add(lot);

        await AddTagsAsync(db, lot, lines, 0, ct);

        db.SupplierEntries.Add(new SupplierEntry
        {
            SupplierId = supplier.Id, Kind = SupplierEntryKind.Bill, Amount = lot.Total, PurchaseId = lot.Id,
            Note = Note(lot.Number, billNo),
            OccurredAt = At(billDate), CreatedByUserId = userId,
        });
        await db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);
        return TypedResults.Ok((await ToDtosAsync(db, [lot], ct))[0]);
    }
}
