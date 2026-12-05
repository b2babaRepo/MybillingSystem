using System.Text;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// One run of the portal helper for one company, as the helper reports it when the run ends: when, in test mode or
/// not, and what happened to each invoice. Only results and portal numbers come here: screenshots and traces stay on
/// the dealer's PC.
/// </summary>
public sealed class PortalRun : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid SupplierId { get; set; }

    public Guid HelperDeviceId { get; set; }

    public DateTimeOffset StartedAt { get; set; }

    public DateTimeOffset EndedAt { get; set; }

    public bool TestMode { get; set; }

    public string? HelperVersion { get; set; }

    /// <summary>Why the run stopped early (search, popup, failures, dealer); null: it went through.</summary>
    public string? StoppedBecause { get; set; }

    public List<PortalRunItem> Items { get; set; } = [];
}

/// <summary>One invoice in a run. <see cref="Result"/>: reported, alreadyInPortal, skipped, failed or filled (test mode).</summary>
public sealed class PortalRunItem : Entity, ITenantOwned
{
    public const string Reported = "reported";
    public const string AlreadyInPortal = "alreadyInPortal";
    public const string Skipped = "skipped";
    public const string Failed = "failed";
    public const string Filled = "filled";
    public static readonly string[] Results = [Reported, AlreadyInPortal, Skipped, Failed, Filled];

    public Guid ShopId { get; set; }

    public Guid RunId { get; set; }

    public Guid BillId { get; set; }

    public required string Result { get; set; }

    public string? PortalTrnNo { get; set; }

    /// <summary>Why it failed, as a short code (lookup, total, browser…).</summary>
    public string? Stop { get; set; }
}

public sealed record PortalRunItemRequest(Guid BillId, string? Result, string? PortalTrnNo = null, string? Stop = null);

public sealed record PortalRunRequest(Guid Id, DateTimeOffset StartedAt, DateTimeOffset EndedAt, bool TestMode, string? HelperVersion, string? StoppedBecause,
    IReadOnlyList<PortalRunItemRequest>? Items);

public sealed record PortalRunItemDto(Guid BillId, string? BillNo, DateOnly? BillDate, string? Customer, string Result, string? PortalTrnNo, string? Stop);

/// <summary>A run as the owner sees it: "12 entered, 3 already there, 2 need attention", and the ones that need attention.</summary>
public sealed record PortalRunDto(Guid Id, DateTimeOffset StartedAt, DateTimeOffset EndedAt, bool TestMode, string? Device, string? StoppedBecause, int Entered, int AlreadyThere,
    int Skipped, int NeedAttention, int Filled, IReadOnlyList<PortalRunItemDto> Attention);

public static class PortalRuns
{
    private const int MaxItems = 500;

    public static IEndpointRouteBuilder MapPortalRuns(this IEndpointRouteBuilder app)
    {
        var owner = app.MapGroup("/api/v1/suppliers/{id:guid}/portal-runs").WithTags("Suppliers").RequireAuthorization(AppPolicies.ShopOwner);
        owner.MapGet("", ListAsync);
        owner.MapGet("/{runId:guid}/items.csv", ExportAsync);
        owner.MapPost("/{runId:guid}/retry-failed", RetryFailedAsync);
        return app;
    }

    /// <summary>Saves a run the helper reports (called from <see cref="PortalHelpers"/> with the helper's key, as its shop). Sent twice, it is kept once.</summary>
    internal static async Task<IResult> SaveAsync(Guid supplierId, Guid deviceId, PortalRunRequest r, AppDbContext db, CancellationToken ct)
    {
        var items = r.Items ?? [];
        if (r.Id == Guid.Empty || r.EndedAt < r.StartedAt || items.Count > MaxItems || items.Any(i => !PortalRunItem.Results.Contains(i.Result))
            || items.Any(i => i.PortalTrnNo is { Length: > 30 } || i.Stop is { Length: > 30 }) || r.HelperVersion is { Length: > 20 } || r.StoppedBecause is { Length: > 30 })
        {
            return Invalid("Items", "The run report is not in the expected form.");
        }

        if (await db.PortalRuns.AnyAsync(x => x.Id == r.Id, ct))
        {
            return TypedResults.NoContent();
        }

        // Only this shop's own bills are kept.
        var billIds = items.Select(i => i.BillId).Distinct().ToList();
        var known = (await db.Bills.Where(b => billIds.Contains(b.Id)).Select(b => b.Id).ToListAsync(ct)).ToHashSet();
        var run = new PortalRun
        {
            Id = r.Id, SupplierId = supplierId, HelperDeviceId = deviceId, StartedAt = r.StartedAt, EndedAt = r.EndedAt, TestMode = r.TestMode,
            HelperVersion = r.HelperVersion, StoppedBecause = r.StoppedBecause,
            Items = items.Where(i => known.Contains(i.BillId)).Select(i => new PortalRunItem { RunId = r.Id, BillId = i.BillId, Result = i.Result!, PortalTrnNo = i.PortalTrnNo, Stop = i.Stop })
                .ToList(),
        };
        db.PortalRuns.Add(run);
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    private static async Task<IResult> ListAsync(Guid id, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        if (!await db.Suppliers.AsNoTracking().AnyAsync(s => s.Id == id, ct))
        {
            return TypedResults.NotFound();
        }

        var runs = await db.PortalRuns.AsNoTracking().Include(x => x.Items).Where(x => x.SupplierId == id).OrderByDescending(x => x.StartedAt).Take(20).ToListAsync(ct);
        var deviceIds = runs.Select(x => x.HelperDeviceId).Distinct().ToList();
        var devices = await db.HelperDevices.AsNoTracking().Where(d => d.ShopId == tenant.ShopId && deviceIds.Contains(d.Id)).ToDictionaryAsync(d => d.Id, d => d.Name, ct);
        var bills = await BillsAsync(db, runs.SelectMany(x => x.Items).Where(i => i.Result == PortalRunItem.Failed).Select(i => i.BillId), ct);
        return TypedResults.Ok(runs.Select(x => new PortalRunDto(x.Id, x.StartedAt, x.EndedAt, x.TestMode, devices.GetValueOrDefault(x.HelperDeviceId), x.StoppedBecause,
            x.Items.Count(i => i.Result == PortalRunItem.Reported), x.Items.Count(i => i.Result == PortalRunItem.AlreadyInPortal), x.Items.Count(i => i.Result == PortalRunItem.Skipped),
            x.Items.Count(i => i.Result == PortalRunItem.Failed), x.Items.Count(i => i.Result == PortalRunItem.Filled),
            x.Items.Where(i => i.Result == PortalRunItem.Failed).Select(i => Item(i, bills)).ToList())).ToList());
    }

    private static PortalRunItemDto Item(PortalRunItem i, Dictionary<Guid, (string No, DateOnly Day, string? Customer)> bills)
    {
        var bill = bills.GetValueOrDefault(i.BillId);
        return new PortalRunItemDto(i.BillId, bill.No, bills.ContainsKey(i.BillId) ? bill.Day : null, bill.Customer, i.Result, i.PortalTrnNo, i.Stop);
    }

    private static async Task<Dictionary<Guid, (string No, DateOnly Day, string? Customer)>> BillsAsync(AppDbContext db, IEnumerable<Guid> ids, CancellationToken ct)
    {
        var list = ids.Distinct().ToList();
        var rows = await (from b in db.Bills.AsNoTracking()
                          where list.Contains(b.Id)
                          join c in db.Customers.AsNoTracking() on b.CustomerId equals c.Id into cs
                          from c in cs.DefaultIfEmpty()
                          select new { b.Id, b.Prefix, b.FinancialYear, b.Number, b.OccurredAt, Customer = c == null ? null : c.Name }).ToListAsync(ct);
        return rows.ToDictionary(r => r.Id, r => (No: Bill.No(r.Prefix, r.FinancialYear, r.Number), Day: IndiaTime.DayOf(r.OccurredAt), Customer: (string?)r.Customer));
    }

    /// <summary>Every invoice in the run, as a file: bill, date, customer, result, portal number, reason.</summary>
    private static async Task<IResult> ExportAsync(Guid id, Guid runId, AppDbContext db, CancellationToken ct)
    {
        var run = await db.PortalRuns.AsNoTracking().Include(x => x.Items).SingleOrDefaultAsync(x => x.Id == runId && x.SupplierId == id, ct);
        if (run is null)
        {
            return TypedResults.NotFound();
        }

        var bills = await BillsAsync(db, run.Items.Select(i => i.BillId), ct);
        var csv = new StringBuilder("Invoice No,Invoice Date,Party,Result,Portal Trn No,Reason\r\n");
        foreach (var i in run.Items.Select(i => Item(i, bills)).OrderBy(i => i.BillDate).ThenBy(i => i.BillNo))
        {
            csv.Append(string.Join(',', CsvCell.Text(i.BillNo), i.BillDate?.ToString("dd-MM-yyyy") ?? "", CsvCell.Text(i.Customer), i.Result, CsvCell.Text(i.PortalTrnNo), CsvCell.Text(i.Stop))).Append("\r\n");
        }

        return TypedResults.File(Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(csv.ToString())).ToArray(), "text/csv", $"portal-run-{run.StartedAt:yyyy-MM-dd-HHmm}.csv");
    }

    /// <summary>
    /// "Retry failed": the bills that failed in this run and are still marked failed go back to pending, so the helper's
    /// next run takes them again (it searches the portal first, as always).
    /// </summary>
    private static async Task<IResult> RetryFailedAsync(Guid id, Guid runId, AppDbContext db, CancellationToken ct)
    {
        var failed = await db.PortalRunItems.AsNoTracking().Where(i => i.RunId == runId && i.Result == PortalRunItem.Failed).Select(i => i.BillId).ToListAsync(ct);
        if (!await db.PortalRuns.AnyAsync(x => x.Id == runId && x.SupplierId == id, ct))
        {
            return TypedResults.NotFound();
        }

        var cleared = await db.CompanyBillReports.Where(m => m.SupplierId == id && failed.Contains(m.BillId) && m.Status == CompanyBillReport.Failed).ExecuteDeleteAsync(ct);
        return TypedResults.Ok(new { cleared });
    }
}
