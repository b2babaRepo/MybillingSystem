using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// One sale bill as entered (or not) in a company's portal as a distributor sale. A bill with no row is still to
/// report. It stands on its own, before any claim is made: the company wants every sale entered through the month,
/// and the month's claim is built from them later. A claim's portal check reads and writes these same rows.
/// </summary>
public sealed class CompanyBillReport : Entity, ITenantOwned
{
    public const string Filled = "filled";
    public const string Reported = "reported";
    public const string Failed = "failed";
    public const string Skipped = "skipped";
    public const string Pending = "pending";
    public static readonly string[] Statuses = [Filled, Reported, Failed, Skipped];

    public Guid ShopId { get; set; }

    public Guid SupplierId { get; set; }

    public Guid BillId { get; set; }

    /// <summary>filled (typed in, not yet submitted), reported, failed or skipped.</summary>
    public string Status { get; set; } = Reported;

    /// <summary>The portal's own number for the sale (its "Trn No", e.g. SA261).</summary>
    public string? PortalTrnNo { get; set; }

    /// <summary>The total the portal worked out for this sale (its "Trn Total"). Null: not typed.</summary>
    public decimal? PortalAmount { get; set; }

    /// <summary>This company's share of the bill when it was reported: a later change or return shows against it.</summary>
    public decimal? SentAmount { get; set; }

    public DateOnly? ReportedOn { get; set; }

    public Guid? ByUserId { get; set; }

    public string? Note { get; set; }
}

/// <summary>
/// One bill with this company's items. <see cref="CompanyTotal"/>: those items only, GST included, less goods taken
/// back — what the portal's total should be. <see cref="ChangedAfter"/>: reported, then cancelled or changed (a return,
/// an edit), so the portal entry no longer matches the bill. <see cref="PortalParty"/>: the customer's party in this
/// company's portal; null when the bill has no customer or the customer isn't linked yet.
/// </summary>
public sealed record PortalBillDto(Guid BillId, string BillNo, DateOnly BillDate, string? Customer, Guid? CustomerId, string? PortalParty, bool PartyApproved, decimal BillTotal, decimal CompanyTotal, string Status, string? PortalTrnNo,
    decimal? PortalAmount, decimal? SentAmount, DateOnly? ReportedOn, string? Note, bool Mismatch, bool ChangedAfter, bool Cancelled);

public sealed record PortalBillsDto(IReadOnlyList<PortalBillDto> Bills, int Reported, int ToReport, int Failed, int Mismatches, int ChangedAfter, decimal ReportedAmount,
    decimal ToReportAmount, int NeedParty);

/// <summary><see cref="Status"/>: reported, filled, failed, skipped, or pending to clear the mark.</summary>
public sealed record PortalBillRequest(string? Status, string? PortalTrnNo = null, decimal? PortalAmount = null, string? Note = null);

public static class CompanyBillReports
{
    public static IEndpointRouteBuilder MapCompanyBillReports(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/suppliers/{id:guid}/portal-bills").WithTags("Suppliers").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("", ListAsync);
        group.MapPut("/{billId:guid}", MarkAsync);
        return app;
    }

    /// <summary>
    /// What this company's items came to on each bill, GST included, less goods taken back. Bills without its items
    /// are left out.
    /// </summary>
    internal static async Task<Dictionary<Guid, decimal>> CompanySharesAsync(AppDbContext db, Guid supplierId, IReadOnlyCollection<Guid> billIds, CancellationToken ct)
    {
        var items = await db.SupplierItems.AsNoTracking().Where(s => s.SupplierId == supplierId && (s.Dp != null || s.ListPrice != null)).Select(s => s.ProductId).ToListAsync(ct);
        var lines = await db.BillLines.AsNoTracking().Where(l => billIds.Contains(l.BillId) && l.ProductId != null && items.Contains(l.ProductId.Value))
            .Select(l => new { l.BillId, l.LineNo, l.Quantity, l.Amount }).ToListAsync(ct);
        var returned = (await (from nl in db.CreditNoteLines.AsNoTracking()
                               join n in db.CreditNotes.AsNoTracking() on nl.CreditNoteId equals n.Id
                               where billIds.Contains(n.BillId)
                               select new { n.BillId, nl.BillLineNo, nl.Quantity }).ToListAsync(ct))
            .GroupBy(x => (x.BillId, x.BillLineNo)).ToDictionary(g => g.Key, g => g.Sum(x => x.Quantity));
        return lines.GroupBy(l => l.BillId).ToDictionary(g => g.Key, g => g.Sum(l =>
            l.Quantity > 0 ? decimal.Round(l.Amount * Math.Max(0, l.Quantity - returned.GetValueOrDefault((l.BillId, l.LineNo))) / l.Quantity, 2, MidpointRounding.AwayFromZero) : 0));
    }

    /// <summary>Reported, then cancelled, or this company's share moved by more than a paisa since.</summary>
    internal static bool ChangedSince(CompanyBillReport? mark, decimal companyTotal, bool cancelled) =>
        mark is { Status: CompanyBillReport.Reported } && (cancelled || (mark.SentAmount is { } sent && Math.Abs(sent - companyTotal) >= 0.01m));

    /// <summary>
    /// Every bill in the dates with this company's items, each with its portal mark. A cancelled bill shows only when it
    /// was already reported (the portal entry has to be taken back).
    /// </summary>
    private static async Task<IResult> ListAsync(Guid id, DateOnly from, DateOnly to, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (!await db.Suppliers.AsNoTracking().AnyAsync(s => s.Id == id, ct))
        {
            return TypedResults.NotFound();
        }

        if (CompanyClaims.PeriodProblem(from, to, IndiaTime.Today(clock)) is { } problem)
        {
            return problem;
        }

        var items = await db.SupplierItems.AsNoTracking().Where(s => s.SupplierId == id && (s.Dp != null || s.ListPrice != null)).Select(s => s.ProductId).ToListAsync(ct);
        var (start, end) = (IndiaTime.Day(from).Start, IndiaTime.Day(to).End);
        var bills = await db.Bills.AsNoTracking()
            .Where(b => b.OccurredAt >= start && b.OccurredAt < end && db.BillLines.Any(l => l.BillId == b.Id && l.ProductId != null && items.Contains(l.ProductId.Value)))
            .OrderBy(b => b.OccurredAt).ThenBy(b => b.Number)
            .Select(b => new { b.Id, b.Prefix, b.FinancialYear, b.Number, b.OccurredAt, b.CustomerId, b.Total, b.CancelledAt })
            .ToListAsync(ct);
        var billIds = bills.Select(b => b.Id).ToList();
        var marks = await db.CompanyBillReports.AsNoTracking().Where(r => r.SupplierId == id && billIds.Contains(r.BillId)).ToDictionaryAsync(r => r.BillId, ct);
        bills = bills.Where(b => b.CancelledAt == null || marks.GetValueOrDefault(b.Id)?.Status == CompanyBillReport.Reported).ToList();
        var shares = await CompanySharesAsync(db, id, billIds, ct);
        var customerIds = bills.Where(b => b.CustomerId != null).Select(b => b.CustomerId!.Value).Distinct().ToList();
        var customers = await db.Customers.AsNoTracking().Where(c => customerIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id, c => c.Name, ct);
        var parties = await CompanyParties.LinksAsync(db, id, customerIds, ct);

        var rows = bills.Select(b =>
        {
            var mark = marks.GetValueOrDefault(b.Id);
            var mine = shares.GetValueOrDefault(b.Id);
            var cancelled = b.CancelledAt != null;
            var mismatch = mark is { Status: CompanyBillReport.Reported, PortalAmount: { } portal } && Math.Abs(portal - mine) > CompanyClaimInsights.MatchTolerance;
            var party = b.CustomerId is { } p ? parties.GetValueOrDefault(p) : null;
            return new PortalBillDto(b.Id, Bill.No(b.Prefix, b.FinancialYear, b.Number), IndiaTime.DayOf(b.OccurredAt), b.CustomerId is { } c ? customers.GetValueOrDefault(c) : null,
                b.CustomerId, party?.PortalName, party?.Approved ?? false, b.Total, mine, mark?.Status ?? CompanyBillReport.Pending, mark?.PortalTrnNo, mark?.PortalAmount, mark?.SentAmount, mark?.ReportedOn, mark?.Note, mismatch,
                ChangedSince(mark, mine, cancelled), cancelled);
        }).ToList();
        var open = rows.Where(r => !r.Cancelled && r.Status is not CompanyBillReport.Reported and not CompanyBillReport.Skipped).ToList();
        var done = rows.Where(r => r.Status == CompanyBillReport.Reported).ToList();
        return TypedResults.Ok(new PortalBillsDto(rows, done.Count, open.Count, rows.Count(r => r.Status == CompanyBillReport.Failed), rows.Count(r => r.Mismatch),
            rows.Count(r => r.ChangedAfter), done.Sum(r => r.CompanyTotal), open.Sum(r => r.CompanyTotal), open.Count(r => r.PortalParty is null || !r.PartyApproved)));
    }

    private static async Task<IResult> MarkAsync(Guid id, Guid billId, PortalBillRequest r, AppDbContext db, ClaimsPrincipal user, TimeProvider clock, CancellationToken ct)
    {
        if (!await db.Suppliers.AsNoTracking().AnyAsync(s => s.Id == id, ct))
        {
            return TypedResults.NotFound();
        }

        return await SaveAsync(db, id, billId, r, user, clock, ct);
    }

    /// <summary>
    /// Marks a bill for this company: reported keeps today's date and this company's share as sent; pending clears the
    /// mark. The bill must carry the company's items.
    /// </summary>
    internal static async Task<IResult> SaveAsync(AppDbContext db, Guid supplierId, Guid billId, PortalBillRequest r, ClaimsPrincipal user, TimeProvider clock, CancellationToken ct)
    {
        var status = r.Status?.Trim().ToLowerInvariant();
        if (status != CompanyBillReport.Pending && !CompanyBillReport.Statuses.Contains(status))
        {
            return Invalid("Status", "Pick reported, filled, failed, skipped or pending.");
        }

        var trn = string.IsNullOrWhiteSpace(r.PortalTrnNo) ? null : r.PortalTrnNo.Trim();
        var note = string.IsNullOrWhiteSpace(r.Note) ? null : r.Note.Trim();
        if (trn is { Length: > 30 } || note is { Length: > 200 })
        {
            return Invalid("PortalTrnNo", "Keep the portal's number to 30 letters and the note to 200.");
        }

        if (r.PortalAmount is { } a && (a < 0 || a > Money.MaxAmount || decimal.Round(a, 2) != a))
        {
            return Invalid("PortalAmount", "Enter the total the portal shows, in rupees.");
        }

        var shares = await CompanySharesAsync(db, supplierId, [billId], ct);
        if (!shares.TryGetValue(billId, out var share))
        {
            return TypedResults.NotFound();
        }

        var mark = await db.CompanyBillReports.SingleOrDefaultAsync(b => b.SupplierId == supplierId && b.BillId == billId, ct);
        if (status == CompanyBillReport.Pending)
        {
            if (mark is not null)
            {
                db.CompanyBillReports.Remove(mark);
                await db.SaveChangesAsync(ct);
            }

            return TypedResults.NoContent();
        }

        if (mark is null)
        {
            mark = new CompanyBillReport { SupplierId = supplierId, BillId = billId };
            db.CompanyBillReports.Add(mark);
        }

        var wasReported = mark.Status == CompanyBillReport.Reported && mark.ReportedOn is not null;
        mark.Status = status!;
        mark.PortalTrnNo = trn ?? mark.PortalTrnNo;
        mark.PortalAmount = r.PortalAmount;
        mark.Note = note;
        mark.ByUserId = user.UserId();
        if (status == CompanyBillReport.Reported)
        {
            mark.ReportedOn = wasReported ? mark.ReportedOn : IndiaTime.Today(clock);
            mark.SentAmount = share;
        }
        else
        {
            mark.ReportedOn = null;
            mark.SentAmount = null;
        }

        try
        {
            await db.SaveChangesAsync(ct);
        }
        catch (DbUpdateException exception) when (exception.IsUniqueViolation())
        {
            return TypedResults.Conflict(new { message = "This bill was just marked: open the list again." });
        }

        return TypedResults.NoContent();
    }
}
