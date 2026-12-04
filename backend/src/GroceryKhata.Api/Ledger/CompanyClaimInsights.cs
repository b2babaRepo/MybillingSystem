using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

public sealed record ClaimBillDto(Guid BillId, string BillNo, DateOnly BillDate, string? Customer, decimal BillTotal, decimal CompanyTotal, bool Entered, DateOnly? EnteredOn,
    decimal? PortalAmount, bool Mismatch);

public sealed record ClaimBillsDto(IReadOnlyList<ClaimBillDto> Bills, int Entered, int Mismatches);

public sealed record ClaimBillRequest(bool Entered, decimal? PortalAmount = null);

public sealed record ClaimHintRule(Guid Id, string Name, string Type, decimal? Percent, decimal? PerUnit, decimal? BuyQty, decimal? FreeQty, IReadOnlyList<Guid> ProductIds);

/// <summary>A company item's claim prices and the company's rules running today: the bill works out the claim from these.</summary>
public sealed record ClaimHint(Guid ProductId, Guid SupplierId, string Company, decimal? Dp, decimal? ListPrice, decimal Margin, IReadOnlyList<ClaimHintRule> Rules);

/// <summary>
/// One company on the claims dashboard. <see cref="Unclaimed"/>: earned on the month's sales and in no claim yet;
/// <see cref="Draft"/>: made, not sent; <see cref="Waiting"/>: sent, still to come. Received and short: this
/// financial year. Profit: the month's sales of its items (before GST) less their DP, plus what they earn in claims.
/// </summary>
public sealed record ClaimDashboardRow(Guid SupplierId, string Company, decimal Unclaimed, decimal Draft, decimal Waiting, int OpenClaims, int OldestOpenDays,
    decimal ReceivedThisYear, decimal ShortThisYear, decimal Sales, decimal DpCost, decimal ClaimsEarned, decimal ProfitAfterClaims);

public sealed record ClaimDashboardDto(string Month, IReadOnlyList<ClaimDashboardRow> Companies, decimal Unclaimed, decimal Draft, decimal Waiting, decimal ReceivedThisYear,
    decimal ShortThisYear);

public static class CompanyClaimInsights
{
    /// <summary>Within a rupee counts as matching: the portal rounds its own way.</summary>
    public const decimal MatchTolerance = 1m;

    public static IEndpointRouteBuilder MapCompanyClaimInsights(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1").WithTags("Suppliers").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("/company-claims/hints", HintsAsync);
        group.MapGet("/company-claims/dashboard", DashboardAsync);
        group.MapGet("/suppliers/{id:guid}/claims/{claimId:guid}/bills", BillsAsync);
        group.MapPut("/suppliers/{id:guid}/claims/{claimId:guid}/bills/{billId:guid}", MarkBillAsync);
        return app;
    }

    /// <summary>For the bill screen: every item with claim prices from a claim-giving company, valid today, with its rules running today.</summary>
    private static async Task<IReadOnlyList<ClaimHint>> HintsAsync(AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var companies = await db.Suppliers.AsNoTracking().Where(s => s.GivesClaims && s.IsActive).ToDictionaryAsync(s => s.Id, ct);
        var ids = companies.Keys.ToList();
        var prices = await db.SupplierItems.AsNoTracking()
            .Where(s => ids.Contains(s.SupplierId) && (s.Dp != null || s.ListPrice != null) && (s.ClaimFrom == null || s.ClaimFrom <= today) && (s.ClaimTo == null || s.ClaimTo >= today))
            .ToListAsync(ct);
        var rules = (await db.ClaimRules.AsNoTracking().Where(r => ids.Contains(r.SupplierId)).OrderBy(r => r.CreatedAt).ToListAsync(ct)).Where(r => r.AppliesOn(today))
            .GroupBy(r => r.SupplierId).ToDictionary(g => g.Key, g => g.ToList());
        return prices.Where(p => rules.ContainsKey(p.SupplierId)).Select(p =>
        {
            var company = companies[p.SupplierId];
            var mine = rules[p.SupplierId].Where(r => r.ProductIds.Length == 0 || r.ProductIds.Contains(p.ProductId))
                .Select(r => new ClaimHintRule(r.Id, r.Name, r.Type, r.Percent, r.PerUnit, r.BuyQty, r.FreeQty, r.ProductIds)).ToList();
            return new ClaimHint(p.ProductId, p.SupplierId, company.Name, p.Dp, p.ListPrice, p.MarginPercent ?? company.DefaultMarginPercent ?? 0, mine);
        }).Where(h => h.Rules.Count > 0).ToList();
    }

    /// <summary>
    /// The bills in a claim, each with what this company's items on it came to (less goods taken back): the figure the
    /// portal's distributor sale should show. A portal total more than a rupee off is flagged.
    /// </summary>
    private static async Task<IResult> BillsAsync(Guid id, Guid claimId, AppDbContext db, CancellationToken ct)
    {
        var claim = await db.CompanyClaims.AsNoTracking().Where(c => c.Id == claimId && c.SupplierId == id).Select(c => new { c.Id }).SingleOrDefaultAsync(ct);
        if (claim is null)
        {
            return TypedResults.NotFound();
        }

        var heads = (await db.CompanyClaimLines.AsNoTracking().Where(l => l.ClaimId == claimId).Select(l => new { l.BillId, l.BillNo, l.BillDate, l.Customer }).ToListAsync(ct))
            .DistinctBy(l => l.BillId).OrderBy(l => l.BillDate).ThenBy(l => l.BillNo).ToList();
        var billIds = heads.Select(h => h.BillId).ToList();
        var totals = await db.Bills.AsNoTracking().Where(b => billIds.Contains(b.Id)).ToDictionaryAsync(b => b.Id, b => b.Total, ct);
        var company = await CompanyBillReports.CompanySharesAsync(db, id, billIds, ct);
        var marks = await db.CompanyBillReports.AsNoTracking().Where(b => b.SupplierId == id && billIds.Contains(b.BillId) && b.Status == CompanyBillReport.Reported)
            .ToDictionaryAsync(b => b.BillId, ct);
        var bills = heads.Select(h =>
        {
            var mark = marks.GetValueOrDefault(h.BillId);
            var mine = company.GetValueOrDefault(h.BillId);
            var mismatch = mark?.PortalAmount is { } portal && Math.Abs(portal - mine) > MatchTolerance;
            return new ClaimBillDto(h.BillId, h.BillNo, h.BillDate, h.Customer, totals.GetValueOrDefault(h.BillId), mine, mark is not null, mark?.ReportedOn,
                mark?.PortalAmount, mismatch);
        }).ToList();
        return TypedResults.Ok(new ClaimBillsDto(bills, bills.Count(b => b.Entered), bills.Count(b => b.Mismatch)));
    }

    /// <summary>Ticks a bill as entered in the portal (or not), with the total the portal shows for it.</summary>
    private static async Task<IResult> MarkBillAsync(Guid id, Guid claimId, Guid billId, ClaimBillRequest r, AppDbContext db, ClaimsPrincipal user, TimeProvider clock, CancellationToken ct)
    {
        if (!await db.CompanyClaimLines.AsNoTracking().AnyAsync(l => l.ClaimId == claimId && l.BillId == billId, ct)
            || !await db.CompanyClaims.AsNoTracking().AnyAsync(c => c.Id == claimId && c.SupplierId == id, ct))
        {
            return TypedResults.NotFound();
        }

        if (r.PortalAmount is { } a && (a < 0 || a > Money.MaxAmount || decimal.Round(a, 2) != a))
        {
            return Invalid("PortalAmount", "Enter the total the portal shows, in rupees.");
        }

        // The same mark as the company's portal list: a bill reported before the claim shows ticked here, and the other way round.
        return await CompanyBillReports.SaveAsync(db, id, billId, new PortalBillRequest(r.Entered ? CompanyBillReport.Reported : CompanyBillReport.Pending, PortalAmount: r.PortalAmount),
            user, clock, ct);
    }

    /// <summary>Every claim company on one screen: what the month earned and is not claimed yet, what waits with the company, and what came.</summary>
    private static async Task<IResult> DashboardAsync(string? month, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var (year, m) = string.IsNullOrEmpty(month) ? (today.Year, today.Month) : IndiaTime.ParseMonth(month) ?? (0, 0);
        if (year == 0)
        {
            return Invalid("Month", "Give the month as 2026-10.");
        }

        var from = new DateOnly(year, m, 1);
        if (from > today)
        {
            return Invalid("Month", "That month hasn't started yet.");
        }

        var to = from.AddMonths(1).AddDays(-1);
        to = to > today ? today : to;
        var yearStart = new DateOnly(today.Month >= 4 ? today.Year : today.Year - 1, 4, 1);
        var companies = await db.Suppliers.AsNoTracking().Where(s => s.GivesClaims).OrderBy(s => s.Name).ToListAsync(ct);
        var claims = await db.CompanyClaims.AsNoTracking()
            .Select(c => new { c.SupplierId, c.Status, c.Amount, c.ApprovedAmount, c.ReceivedAmount, c.RaisedOn, c.SettledOn }).ToListAsync(ct);
        // Money in this financial year, on whichever claim: from the receipts themselves.
        var receipts = (await (from e in db.CompanyClaimEvents.AsNoTracking()
                               join c in db.CompanyClaims.AsNoTracking() on e.ClaimId equals c.Id
                               where (e.Kind == "received" || e.Kind == "closed") && e.On >= yearStart && e.Amount != null
                               select new { c.SupplierId, Amount = e.Amount!.Value }).ToListAsync(ct))
            .GroupBy(x => x.SupplierId).ToDictionary(g => g.Key, g => g.Sum(x => x.Amount));
        var (start, end) = (IndiaTime.Day(from).Start, IndiaTime.Day(to).End);
        var rows = new List<ClaimDashboardRow>();
        foreach (var company in companies)
        {
            var mine = claims.Where(c => c.SupplierId == company.Id).ToList();
            var open = mine.Where(c => CompanyClaims.Open.Contains(c.Status)).ToList();
            var (lines, _) = await CompanyClaims.GatherAsync(db, company, from, to, ct, includeClaimed: true);
            var (fresh, _) = await CompanyClaims.GatherAsync(db, company, from, to, ct);

            // The month's sales of the company's items (before GST, less goods taken back) and what they cost at DP.
            var prices = await db.SupplierItems.AsNoTracking().Where(s => s.SupplierId == company.Id && s.Dp != null).ToDictionaryAsync(s => s.ProductId, s => s.Dp!.Value, ct);
            var ids = prices.Keys.ToList();
            var sold = await (from l in db.BillLines.AsNoTracking()
                              join b in db.Bills.AsNoTracking() on l.BillId equals b.Id
                              where b.CancelledAt == null && b.OccurredAt >= start && b.OccurredAt < end && l.ProductId != null && ids.Contains(l.ProductId.Value)
                              select new { b.Id, l.LineNo, ProductId = l.ProductId!.Value, l.Quantity, Value = l.TaxableValue ?? l.Amount }).ToListAsync(ct);
            var billIds = sold.Select(s => s.Id).Distinct().ToList();
            var returned = (await (from nl in db.CreditNoteLines.AsNoTracking()
                                   join n in db.CreditNotes.AsNoTracking() on nl.CreditNoteId equals n.Id
                                   where billIds.Contains(n.BillId)
                                   select new { n.BillId, nl.BillLineNo, nl.Quantity }).ToListAsync(ct))
                .GroupBy(x => (x.BillId, x.BillLineNo)).ToDictionary(g => g.Key, g => g.Sum(x => x.Quantity));
            decimal sales = 0, cost = 0;
            foreach (var s in sold.Where(s => s.Quantity > 0))
            {
                var kept = Math.Max(0, s.Quantity - returned.GetValueOrDefault((s.Id, s.LineNo)));
                sales += s.Value * kept / s.Quantity;
                cost += prices[s.ProductId] * kept;
            }

            var earned = lines.Sum(l => l.Claim);
            var closed = mine.Where(c => c.Status is CompanyClaims.Received or CompanyClaims.Rejected && c.SettledOn >= yearStart).ToList();
            rows.Add(new ClaimDashboardRow(company.Id, company.Name, fresh.Sum(l => l.Claim), mine.Where(c => c.Status == CompanyClaims.Draft).Sum(c => c.Amount),
                open.Sum(c => Math.Max(0, (c.ApprovedAmount ?? c.Amount) - c.ReceivedAmount)), open.Count,
                open.Count == 0 ? 0 : open.Max(c => today.DayNumber - (c.RaisedOn ?? today).DayNumber),
                receipts.GetValueOrDefault(company.Id),
                closed.Sum(c => Math.Max(0, (c.ApprovedAmount ?? c.Amount) - c.ReceivedAmount)),
                Round(sales), Round(cost), earned, Round(sales - cost + earned)));
        }

        return TypedResults.Ok(new ClaimDashboardDto($"{year:D4}-{m:D2}", rows, rows.Sum(r => r.Unclaimed), rows.Sum(r => r.Draft), rows.Sum(r => r.Waiting),
            rows.Sum(r => r.ReceivedThisYear), rows.Sum(r => r.ShortThisYear)));
    }

    private static decimal Round(decimal value) => decimal.Round(value, 2, MidpointRounding.AwayFromZero);
}
