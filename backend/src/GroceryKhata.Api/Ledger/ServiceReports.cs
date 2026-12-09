using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>One part of a sales and service shop's business in a period: what it sold, what that cost, and the profit.</summary>
public sealed record SplitPart(string Kind, decimal Sales, decimal Cost, decimal Profit, int Bills);

/// <summary>A technician's jobs: delivered in the period and how long they took, and what is still open with them.</summary>
/// <remarks><see cref="CameBack"/>: of those delivered, how many units were back for repair within 30 days (a repeat visit).</remarks>
public sealed record TechnicianTurnaround(Guid? UserId, string? Name, int Delivered, decimal AverageDays, decimal LongestDays, int Open, int OpenOverWeek, int CameBack = 0);

/// <summary>A contract visit that should have happened by now and hasn't been opened.</summary>
public sealed record OverdueVisit(Guid AmcId, int Number, string Title, string CustomerName, string? SerialNo, DateOnly DueOn, int Visit, int Visits);

/// <summary>AMC visits in the period: falling due, and opened; and every visit late today, across all running contracts.</summary>
public sealed record AmcVisitCount(int Due, int Done, IReadOnlyList<OverdueVisit> Overdue);

public sealed record ServiceReportDto(DateOnly From, DateOnly To, IReadOnlyList<SplitPart> Split, IReadOnlyList<TechnicianTurnaround> Technicians, AmcVisitCount? Amc = null);

/// <summary>A sold machine found by the buyer's phone number, with its warranty.</summary>
public sealed record PhoneWarrantyDto(Guid SerialId, string SerialNo, string ProductName, string CustomerName, DateOnly? SoldOn, DateOnly? WarrantyUntil, bool InWarranty, string? BillNo);

public static class ServiceReports
{
    public static IEndpointRouteBuilder MapServiceReports(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/reports/service", ReportAsync).WithTags("Reports").RequireAuthorization(AppPolicies.ShopOwner);
        app.MapGet("/api/v1/serials/by-phone", ByPhoneAsync).WithTags("Products").RequireAuthorization(AppPolicies.ShopMember);
        return app;
    }

    /// <summary>
    /// The period's sales split four ways, with cost and profit: machines (items kept by serial number), parts (other
    /// stock items), service (repair jobs' bills and service items) and AMC (contract fees). Then each technician's
    /// turnaround: jobs delivered and their average days from opening to delivery, and jobs still open with them.
    /// </summary>
    private static async Task<ServiceReportDto> ReportAsync(DateOnly? from, DateOnly? to, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var end = to ?? today;
        var start = from ?? new DateOnly(end.Year, end.Month, 1);
        var startAt = new DateTimeOffset(start.ToDateTime(TimeOnly.MinValue), IndiaTime.Offset).ToUniversalTime();
        var endAt = new DateTimeOffset(end.AddDays(1).ToDateTime(TimeOnly.MinValue), IndiaTime.Offset).ToUniversalTime();

        var amcBills = (await db.Amcs.AsNoTracking().Select(a => a.BillId).ToListAsync(ct)).ToHashSet();
        var jobBills = (await db.Jobs.AsNoTracking().Where(j => j.BillId != null).Select(j => j.BillId!.Value).ToListAsync(ct)).ToHashSet();
        var lines = await (from l in db.BillLines.AsNoTracking()
                           join b in db.Bills.AsNoTracking() on l.BillId equals b.Id
                           where b.CancelledAt == null && b.OccurredAt >= startAt && b.OccurredAt < endAt
                           join p in db.Products.AsNoTracking() on l.ProductId equals p.Id into products
                           from p in products.DefaultIfEmpty()
                           select new { l.BillId, l.Amount, l.Quantity, l.UnitCost, Serial = p != null && p.TracksSerials, Service = p != null && p.IsService, HasProduct = p != null }).ToListAsync(ct);

        string KindOf(Guid billId, bool serial, bool service, bool hasProduct) =>
            amcBills.Contains(billId) ? "amc"
            : jobBills.Contains(billId) || service || !hasProduct ? "service"
            : serial ? "machines"
            : "parts";

        var split = lines.GroupBy(l => KindOf(l.BillId, l.Serial, l.Service, l.HasProduct)).ToDictionary(g => g.Key, g =>
        {
            var sales = g.Sum(l => l.Amount);
            var cost = g.Sum(l => decimal.Round((l.UnitCost ?? 0) * l.Quantity, 2));
            return new SplitPart(g.Key, sales, cost, sales - cost, g.Select(l => l.BillId).Distinct().Count());
        });
        var parts = new[] { "machines", "parts", "service", "amc" }.Select(k => split.GetValueOrDefault(k) ?? new SplitPart(k, 0, 0, 0, 0)).ToList();

        // Technicians: delivered in the period (time from opening to delivery), and open now.
        var jobs = await db.Jobs.AsNoTracking()
            .Where(j => j.Status != JobStatus.Cancelled && (j.Status != JobStatus.Delivered || (j.DeliveredAt >= startAt && j.DeliveredAt < endAt)))
            .Select(j => new { j.Id, j.AssignedToUserId, j.Status, j.CreatedAt, j.DeliveredAt, j.ProductSerialId, j.SerialNo }).ToListAsync(ct);
        // A repeat visit: the same unit opened again for repair (not a contract visit) within 30 days of being handed back.
        static string? UnitOf(Guid? serialId, string? serialNo) =>
            serialId?.ToString() ?? (string.IsNullOrWhiteSpace(serialNo) ? null : serialNo.Trim().ToUpperInvariant());
        var since = startAt;
        var reopened = (await db.Jobs.AsNoTracking()
                .Where(j => j.Status != JobStatus.Cancelled && j.AmcId == null && j.CreatedAt >= since && (j.ProductSerialId != null || j.SerialNo != null))
                .Select(j => new { j.Id, j.ProductSerialId, j.SerialNo, j.CreatedAt }).ToListAsync(ct))
            .Select(j => (j.Id, Unit: UnitOf(j.ProductSerialId, j.SerialNo), j.CreatedAt)).Where(j => j.Unit != null).ToLookup(j => j.Unit!);
        bool CameBack(Guid id, Guid? serialId, string? serialNo, DateTimeOffset handedBack) =>
            UnitOf(serialId, serialNo) is { } unit && reopened[unit].Any(r => r.Id != id && r.CreatedAt > handedBack && r.CreatedAt <= handedBack.AddDays(30));
        var techIds = jobs.Where(j => j.AssignedToUserId != null).Select(j => j.AssignedToUserId!.Value).Distinct().ToList();
        var names = await db.Users.AsNoTracking().Where(u => techIds.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.FullName, ct);
        var now = clock.GetUtcNow();
        var technicians = jobs.GroupBy(j => j.AssignedToUserId).Select(g =>
        {
            var delivered = g.Where(j => j.Status == JobStatus.Delivered && j.DeliveredAt != null).ToList();
            var done = delivered.Select(j => (decimal)(j.DeliveredAt!.Value - j.CreatedAt).TotalDays).ToList();
            var open = g.Where(j => j.Status != JobStatus.Delivered).ToList();
            return new TechnicianTurnaround(g.Key, g.Key is { } id ? names.GetValueOrDefault(id) : null, done.Count,
                done.Count == 0 ? 0 : decimal.Round(done.Average(), 1), done.Count == 0 ? 0 : decimal.Round(done.Max(), 1),
                open.Count, open.Count(j => now - j.CreatedAt > TimeSpan.FromDays(7)),
                delivered.Count(j => CameBack(j.Id, j.ProductSerialId, j.SerialNo, j.DeliveredAt!.Value)));
        }).OrderByDescending(t => t.Delivered + t.Open).ToList();

        return new ServiceReportDto(start, end, parts, technicians, await AmcVisitsAsync(db, start, end, startAt, endAt, today, ct));
    }

    /// <summary>
    /// Contract visits (Marg and Zoho's PM schedule): each running contract's visits fall due evenly over its term
    /// (<see cref="Amcs.DueOn"/>). Due counts those dated in the period, done the visits opened in it; a visit is late
    /// when fewer have been opened than have fallen due by today, on a contract still running.
    /// </summary>
    private static async Task<AmcVisitCount?> AmcVisitsAsync(AppDbContext db, DateOnly start, DateOnly end, DateTimeOffset startAt, DateTimeOffset endAt, DateOnly today, CancellationToken ct)
    {
        var amcs = (await db.Amcs.AsNoTracking().ToListAsync(ct)).Where(a => Amcs.EndsOn(a) >= start || Amcs.EndsOn(a) >= today).ToList();
        if (amcs.Count == 0) return null;
        var ids = amcs.Select(a => a.Id).ToList();
        var visits = await db.Jobs.AsNoTracking().Where(j => j.AmcId != null && ids.Contains(j.AmcId.Value) && j.Status != JobStatus.Cancelled)
            .Select(j => new { AmcId = j.AmcId!.Value, j.CreatedAt }).ToListAsync(ct);
        var opened = visits.GroupBy(v => v.AmcId).ToDictionary(g => g.Key, g => g.Count());
        var customerIds = amcs.Select(a => a.CustomerId).Distinct().ToList();
        var customers = await db.Customers.AsNoTracking().Where(c => customerIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id, c => c.Name, ct);

        var due = amcs.Sum(a => Enumerable.Range(1, a.Visits).Count(k => Amcs.DueOn(a, k) is var d && d >= start && d <= end));
        var done = visits.Count(v => v.CreatedAt >= startAt && v.CreatedAt < endAt);
        var overdue = amcs.Where(a => Amcs.EndsOn(a) >= today).Select(a =>
        {
            var next = opened.GetValueOrDefault(a.Id) + 1;
            return next <= a.Visits && Amcs.DueOn(a, next) < today
                ? new OverdueVisit(a.Id, a.Number, a.Title, customers.GetValueOrDefault(a.CustomerId) ?? "", a.SerialNo, Amcs.DueOn(a, next), next, a.Visits)
                : null;
        }).OfType<OverdueVisit>().OrderBy(v => v.DueOn).ToList();
        return new AmcVisitCount(due, done, overdue);
    }

    /// <summary>A customer rings about warranty: their machines found by phone number, each with its warranty.</summary>
    private static async Task<IResult> ByPhoneAsync(string? phone, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (PhoneNumber.Normalize(phone) is not { } number) return Problems.Invalid("Phone", "Write the 10-digit mobile number.");
        var customers = (await db.Customers.AsNoTracking().Where(c => c.Phone != null).Select(c => new { c.Id, c.Name, c.Phone }).ToListAsync(ct))
            .Where(c => PhoneNumber.Normalize(c.Phone) == number).ToDictionary(c => c.Id, c => c.Name);
        if (customers.Count == 0) return TypedResults.Ok(Array.Empty<PhoneWarrantyDto>());
        var ids = customers.Keys.ToList();
        var today = IndiaTime.Today(clock);
        var units = await (from s in db.ProductSerials.AsNoTracking()
                           where s.CustomerId != null && ids.Contains(s.CustomerId.Value)
                           join p in db.Products.AsNoTracking() on s.ProductId equals p.Id
                           join b in db.Bills.AsNoTracking() on s.BillId equals b.Id into bills
                           from b in bills.DefaultIfEmpty()
                           orderby s.SoldOn descending
                           select new { s.Id, s.SerialNo, p.Name, s.CustomerId, s.SoldOn, s.WarrantyUntil, b }).ToListAsync(ct);
        return TypedResults.Ok(units.Select(u => new PhoneWarrantyDto(u.Id, u.SerialNo, u.Name, customers[u.CustomerId!.Value], u.SoldOn, u.WarrantyUntil,
            u.WarrantyUntil is { } w && w >= today, u.b is null ? null : Bill.No(u.b.Prefix, u.b.FinancialYear, u.b.Number))).ToList());
    }
}
