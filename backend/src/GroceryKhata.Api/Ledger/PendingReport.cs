using System.Text.Json;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// One line of the pending report: a document (estimate, order, challan, purchase order, goods receipt), one of its items,
/// how much was asked, how much is done and how much is still pending. <see cref="Close"/>: the API path that closes the rest.
/// </summary>
public sealed record PendingRow(string Kind, Guid Id, int? Number, DateTimeOffset Date, string Party, string Item, decimal Asked, decimal Done, decimal Pending,
    decimal PendingValue, string? Close);

/// <summary>
/// BUSY's pending report (webinar 31:34–33:20): everything still open across sales and purchase documents, item by item, with
/// asked / done / pending, filtered by party, item and dates.
/// </summary>
public static class PendingReport
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    public static IEndpointRouteBuilder MapPendingReport(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/reports/pending", ListAsync).WithTags("Reports").RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    private static async Task<IReadOnlyList<PendingRow>> ListAsync(DateOnly? from, DateOnly? to, string? party, string? item, string? kind, AppDbContext db, CancellationToken ct)
    {
        var rows = new List<PendingRow>();
        var customers = await db.Customers.AsNoTracking().ToDictionaryAsync(c => c.Id, c => c.Name, ct);
        string Who(Guid? id, string? name) => id is { } c ? customers.GetValueOrDefault(c) ?? "" : name ?? "";

        foreach (var e in await db.Estimates.AsNoTracking().Where(e => e.BillId == null && e.CancelledAt == null).ToListAsync(ct))
        {
            var lines = JsonSerializer.Deserialize<List<EstimateLine>>(e.Lines, Json) ?? [];
            var left = Estimates.Left(e, lines);
            rows.AddRange(lines.Select((l, i) => new PendingRow("estimate", e.Id, e.Number, e.CreatedAt, Who(e.CustomerId, e.PartyName), l.Name, l.Quantity, l.Quantity - left[i], left[i],
                Money.LineAmount(left[i], l.UnitPrice, l.Unit), $"/v1/estimates/{e.Id}/close-rest")));
        }

        foreach (var o in await db.SaleOrders.AsNoTracking().Where(o => o.ClosedAt == null && o.CancelledAt == null).ToListAsync(ct))
        {
            rows.AddRange(SaleOrders.LinesOf(o).Select(l => new PendingRow("order", o.Id, o.Number, o.CreatedAt, Who(o.CustomerId, o.PartyName), l.Name, l.Quantity, l.Delivered, l.Pending,
                Money.LineAmount(l.Pending, l.UnitPrice, l.Unit), $"/v1/sale-orders/{o.Id}/close")));
        }

        // Goods out on a challan, not yet invoiced: nothing to close (bring them back, or bill them).
        foreach (var c in await db.Challans.AsNoTracking().Where(c => c.ClosedAt == null).ToListAsync(ct))
        {
            var left = TradeEndpoints.Left(c);
            rows.AddRange(TradeEndpoints.Lines(c).Select((l, i) => new PendingRow("challan", c.Id, null, c.OccurredAt, Who(c.CustomerId, null), l.Name, l.Quantity, l.Quantity - left[i], left[i],
                Money.LineAmount(left[i], l.UnitPrice, l.Unit), null)));
        }

        var suppliers = await db.Suppliers.AsNoTracking().ToDictionaryAsync(s => s.Id, s => s.Name, ct);
        var products = await db.Products.AsNoTracking().ToDictionaryAsync(p => p.Id, p => (p.Name, p.SellingPrice), ct);
        foreach (var po in await db.PurchaseOrders.AsNoTracking().Include(p => p.Lines).Where(p => p.Status == PurchaseOrderStatus.Open).ToListAsync(ct))
        {
            rows.AddRange(po.Lines.Select(l =>
            {
                var pending = Math.Max(0, l.Quantity - l.Received - l.ShortClosed);
                return new PendingRow("purchase-order", po.Id, po.Number, po.CreatedAt, suppliers.GetValueOrDefault(po.SupplierId) ?? "", products.GetValueOrDefault(l.ProductId).Name ?? "",
                    l.Quantity, l.Received + l.ShortClosed, pending, Money.LineAmount(pending, l.Rate ?? 0), $"/v1/suppliers/orders/{po.Id}/close");
            }));
        }

        // Goods in, waiting for the supplier's bill.
        var receipts = await db.GoodsReceipts.AsNoTracking().Where(g => g.PurchaseId == null && g.CancelledAt == null).ToListAsync(ct);
        var receiptLines = await GoodsReceipts.LinesAsync(db, receipts.Select(g => g.Id).ToList(), ct);
        foreach (var g in receipts)
        {
            rows.AddRange(receiptLines[g.Id].Select(l => new PendingRow("goods-receipt", g.Id, g.Number, g.ReceivedAt, suppliers.GetValueOrDefault(g.SupplierId) ?? "", l.Name,
                l.Quantity, 0, l.Quantity, 0, null)));
        }

        return rows
            .Where(r => r.Pending > 0)
            .Where(r => from is null || DateOnly.FromDateTime(r.Date.UtcDateTime) >= from)
            .Where(r => to is null || DateOnly.FromDateTime(r.Date.UtcDateTime) <= to)
            .Where(r => string.IsNullOrWhiteSpace(party) || r.Party.Contains(party.Trim(), StringComparison.OrdinalIgnoreCase))
            .Where(r => string.IsNullOrWhiteSpace(item) || r.Item.Contains(item.Trim(), StringComparison.OrdinalIgnoreCase))
            .Where(r => string.IsNullOrWhiteSpace(kind) || r.Kind == kind)
            .OrderBy(r => r.Date).ThenBy(r => r.Number)
            .Take(2000).ToList();
    }
}
