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

    /// <summary>Gross grams on the bill; the tags add up to it within 0.010 g.</summary>
    public decimal Gross { get; set; }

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
    IReadOnlyList<JewelleryPieceRequest>? Pieces);

public sealed record JewelleryLotDto(
    Guid Id, int Number, Guid SupplierId, string SupplierName, string? BillNo, DateOnly BillDate, string Metal, int Purity, decimal Gross, decimal Fine,
    decimal Cost, decimal Gst, decimal Total, IReadOnlyList<JewelleryLotPieceDto> Pieces, int Sold);

/// <summary>A tag cut from a lot, with its share of the lot's cost.</summary>
public sealed record JewelleryLotPieceDto(Guid Id, int TagNo, string Name, decimal Gross, decimal Cost, bool Sold);

public static class JewelleryLotEndpoints
{
    /// <summary>The tags may differ from the bill's weight by this much at most (a scale's last digit, twice).</summary>
    public const decimal WeightTolerance = 0.010m;

    public static void Map(RouteGroupBuilder group)
    {
        group.MapGet("/lots", ListAsync).RequireOwnerOrSupervisor();
        group.MapPost("/lots", AddAsync).RequireOwnerOrSupervisor();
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
        var lots = await db.JewelleryLots.AsNoTracking().OrderByDescending(l => l.Number).Take(200).ToListAsync(ct);
        return TypedResults.Ok(await ToDtosAsync(db, lots, ct));
    }

    private static async Task<List<JewelleryLotDto>> ToDtosAsync(AppDbContext db, List<JewelleryLot> lots, CancellationToken ct)
    {
        var ids = lots.Select(l => l.Id).ToList();
        var supplierIds = lots.Select(l => l.SupplierId).Distinct().ToList();
        var names = await db.Suppliers.AsNoTracking().Where(s => supplierIds.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.Name, ct);
        var pieces = (await db.JewelleryPieces.AsNoTracking().Where(p => p.LotId != null && ids.Contains(p.LotId.Value)).Select(p => new { p.LotId, Dto = new JewelleryLotPieceDto(p.Id, p.TagNo, p.Name, p.Gross, p.Cost ?? 0, p.SoldBillId != null) }).ToListAsync(ct))
            .ToLookup(p => p.LotId!.Value);
        return lots.Select(l => new JewelleryLotDto(l.Id, l.Number, l.SupplierId, names.GetValueOrDefault(l.SupplierId, "?"), l.BillNo, l.BillDate, l.Metal, l.Purity, l.Gross, l.Fine,
            l.Cost, l.Gst, l.Total, pieces[l.Id].Select(p => p.Dto).OrderBy(p => p.TagNo).ToList(), pieces[l.Id].Count(p => p.Dto.Sold))).ToList();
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
        if (lines.Count is 0 or > 200) return Invalid("Pieces", "Add the pieces cut from the lot (1 to 200).");
        for (var i = 0; i < lines.Count; i++)
        {
            var p = lines[i];
            if (p.Metal != request.Metal || p.Purity != request.Purity) return Invalid("Pieces", $"Piece {i + 1} must be the lot's metal and purity.");
            if (JewelleryEndpoints.CheckPiece(p) is { } problem) return Invalid("Pieces", $"Piece {i + 1}: {problem}");
        }

        var gross = JewelleryMath.Grams(request.Gross);
        var tagged = lines.Sum(p => JewelleryMath.Grams(p.Gross));
        if (Math.Abs(tagged - gross) > WeightTolerance)
            return Invalid("Pieces", $"The pieces weigh {tagged:0.000} g but the bill says {gross:0.000} g. Weigh again: they must match within {WeightTolerance:0.000} g.");

        var huids = lines.Where(p => !string.IsNullOrWhiteSpace(p.Huid)).Select(p => p.Huid!.Trim().ToUpperInvariant()).ToList();
        if (huids.Count != huids.Distinct().Count()) return Invalid("Pieces", "The same HUID is on two pieces.");
        if (await db.JewelleryPieces.Where(p => p.Huid != null && huids.Contains(p.Huid)).Select(p => p.Huid).FirstOrDefaultAsync(ct) is { } taken)
            return Invalid("Pieces", $"HUID {taken} is already on another piece.");

        var cost = decimal.Round(request.Cost, 2);
        var gst = decimal.Round(cost * gstPercent / 100, 2);
        var userId = user.UserId()!.Value;
        await using var tx = await db.Database.BeginTransactionAsync(ct);
        var lot = new JewelleryLot
        {
            Id = request.Id, Number = (await db.JewelleryLots.MaxAsync(l => (int?)l.Number, ct) ?? 0) + 1, SupplierId = supplier.Id, BillNo = billNo, BillDate = billDate,
            Metal = request.Metal, Purity = request.Purity, Gross = gross, Fine = JewelleryMath.Grams(gross * request.Purity / 1000m),
            Cost = cost, GstPercent = gstPercent, Gst = gst, Total = cost + gst, CreatedByUserId = userId,
        };
        db.JewelleryLots.Add(lot);

        // Each piece's share of the cost by its weight; the last takes what rounding left, so the shares add up to the bill.
        var next = (await db.JewelleryPieces.MaxAsync(p => (int?)p.TagNo, ct) ?? 0) + 1;
        var left = cost;
        for (var i = 0; i < lines.Count; i++)
        {
            var piece = new JewelleryPiece { Name = "", Metal = request.Metal, MakingType = "per_gram", TagNo = next + i, LotId = lot.Id };
            JewelleryEndpoints.Apply(piece, lines[i]);
            piece.Cost = i == lines.Count - 1 ? left : decimal.Round(cost * piece.Gross / tagged, 2);
            left -= piece.Cost.Value;
            db.JewelleryPieces.Add(piece);
            await JewelleryWorkshopEndpoints.SetStonesAsync(db, piece, lines[i].Stones, ct);
        }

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
