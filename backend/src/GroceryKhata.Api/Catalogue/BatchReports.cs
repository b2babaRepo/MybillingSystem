using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Catalogue;

/// <summary>One batch: what came in, what sold in the period, what is left and its worth at cost, and who supplied it.</summary>
public sealed record BatchAnalysisRow(
    Guid BatchId, string Medicine, string BatchNo, DateOnly Expiry, decimal Mrp, decimal? Cost, decimal Received, decimal Sold, decimal InHand, decimal Value,
    string? Supplier, int DaysLeft);

/// <summary>A supplier's batches that are expired or expiring soon, with their value: what to send back to them.</summary>
public sealed record ExpiringBySupplier(string Supplier, Guid? SupplierId, decimal Value, IReadOnlyList<BatchAnalysisRow> Batches);

/// <summary>A batch with stock, for counting it on the shelf.</summary>
public sealed record BatchStockRow(Guid BatchId, Guid ProductId, string BatchNo, DateOnly Expiry, decimal Quantity);

/// <summary>Marg's batch-wise stock and sales analysis, and near-expiry stock by the supplier it came from.</summary>
public static class BatchReports
{
    public static IEndpointRouteBuilder MapBatchReports(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/batches").WithTags("Catalogue").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("/analysis", AnalysisAsync);
        group.MapGet("/expiring-by-supplier", BySupplierAsync);
        group.MapGet("/in-stock", InStockAsync);
        return app;
    }

    private static async Task<List<BatchAnalysisRow>> RowsAsync(AppDbContext db, DateTimeOffset periodStart, DateTimeOffset periodEnd, DateOnly today, CancellationToken ct)
    {
        var batches = await (from b in db.ProductBatches.AsNoTracking() join p in db.Products.AsNoTracking() on b.ProductId equals p.Id
                             select new { b.Id, p.Name, b.BatchNo, b.Expiry, b.Mrp, b.CostPrice, b.Quantity }).Take(5000).ToListAsync(ct);
        var received = await db.StockMovements.AsNoTracking().Where(m => m.BatchId != null && m.Quantity > 0)
            .GroupBy(m => m.BatchId!.Value).Select(g => new { g.Key, Qty = g.Sum(m => m.Quantity) }).ToDictionaryAsync(x => x.Key, x => x.Qty, ct);
        var sold = await (from s in db.BatchSales.AsNoTracking() join bill in db.Bills.AsNoTracking() on s.BillId equals bill.Id
                          where bill.CancelledAt == null && bill.OccurredAt >= periodStart && bill.OccurredAt < periodEnd
                          group s by s.BatchId into g select new { g.Key, Qty = g.Sum(x => x.Quantity) }).ToDictionaryAsync(x => x.Key, x => x.Qty, ct);
        // The supplier is whoever's bill last brought the batch in.
        var suppliers = (await (from l in db.PurchaseLines.AsNoTracking() join pu in db.Purchases.AsNoTracking() on l.PurchaseId equals pu.Id
                                join su in db.Suppliers.AsNoTracking() on pu.SupplierId equals su.Id
                                where l.BatchId != null && pu.CancelledAt == null
                                select new { BatchId = l.BatchId!.Value, su.Id, su.Name, pu.OccurredAt }).ToListAsync(ct))
            .GroupBy(x => x.BatchId).ToDictionary(g => g.Key, g => g.MaxBy(x => x.OccurredAt)!);
        return batches.Select(b => new BatchAnalysisRow(b.Id, b.Name, b.BatchNo, b.Expiry, b.Mrp, b.CostPrice, received.GetValueOrDefault(b.Id), sold.GetValueOrDefault(b.Id),
                b.Quantity, Money.LineAmount(b.Quantity, b.CostPrice ?? 0), suppliers.GetValueOrDefault(b.Id)?.Name, b.Expiry.DayNumber - today.DayNumber))
            .OrderBy(r => r.Medicine).ThenBy(r => r.Expiry).ToList();
    }

    /// <summary>Every batch, with its sales between <paramref name="from"/> and <paramref name="to"/> (this month by default).</summary>
    private static async Task<IReadOnlyList<BatchAnalysisRow>> AnalysisAsync(DateOnly? from, DateOnly? to, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var start = from ?? new DateOnly(today.Year, today.Month, 1);
        var end = (to ?? today).AddDays(1);
        static DateTimeOffset At(DateOnly d) => new DateTimeOffset(d.ToDateTime(TimeOnly.MinValue), IndiaTime.Offset).ToUniversalTime();
        return await RowsAsync(db, At(start), At(end), today, ct);
    }

    /// <summary>Batches with stock that are expired or expire within <paramref name="days"/> (90 by default), grouped by supplier, most value first.</summary>
    private static async Task<IReadOnlyList<ExpiringBySupplier>> BySupplierAsync(int? days, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var within = days is > 0 and <= 730 ? days.Value : 90;
        var rows = (await RowsAsync(db, new DateTimeOffset(2000, 1, 1, 0, 0, 0, TimeSpan.Zero), new DateTimeOffset(2100, 1, 1, 0, 0, 0, TimeSpan.Zero), today, ct)).Where(r => r.InHand > 0 && r.DaysLeft <= within).ToList();
        var ids = await db.Suppliers.AsNoTracking().Select(s => new { s.Id, s.Name }).ToListAsync(ct);
        return rows.GroupBy(r => r.Supplier ?? "").Select(g => new ExpiringBySupplier(g.Key, ids.FirstOrDefault(s => s.Name == g.Key)?.Id, g.Sum(r => r.Value), g.OrderBy(r => r.Expiry).ToList()))
            .OrderByDescending(g => g.Value).ToList();
    }

    /// <summary>Every batch with stock (the stocktake counts medicines batch by batch).</summary>
    private static async Task<IReadOnlyList<BatchStockRow>> InStockAsync(AppDbContext db, CancellationToken ct) =>
        await db.ProductBatches.AsNoTracking().Where(b => b.Quantity > 0).OrderBy(b => b.Expiry)
            .Select(b => new BatchStockRow(b.Id, b.ProductId, b.BatchNo, b.Expiry, b.Quantity)).Take(10_000).ToListAsync(ct);
}
