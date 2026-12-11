using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

public sealed record RegisterItem(string Name, decimal Quantity, decimal? Rate, decimal? Amount);

/// <summary>One document in a register: a sale bill, a supplier bill or a godown move.</summary>
public sealed record RegisterRow(Guid Id, DateTimeOffset OccurredAt, string Doc, string Party, decimal? Taxable, decimal? Tax, decimal? Total, IReadOnlyList<RegisterItem> Items);

public sealed record RegisterDto(string Kind, DateOnly From, DateOnly To, int Count, decimal Taxable, decimal Tax, decimal Total, decimal Quantity, IReadOnlyList<RegisterRow> Rows);

/// <summary>
/// The sales, purchase and godown-move registers (BUSY's "inventory registers"), for any dates, each document with
/// its item lines. Cancelled documents are left out. One shape for all three, so one screen prints them all.
/// </summary>
public static class Registers
{
    private const int MaxDays = 400;
    private const int MaxRows = 5000;

    public static IEndpointRouteBuilder MapRegisters(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/reports/register", RegisterAsync).WithTags("Reports").RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    private static async Task<IResult> RegisterAsync(string? kind, DateOnly? from, DateOnly? to, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        kind = kind is "purchase" or "transfer" ? kind : "sale";
        var end = to ?? IndiaTime.Today(clock);
        var startDay = from ?? new DateOnly(end.Year, end.Month, 1);
        if (startDay > end || end.DayNumber - startDay.DayNumber > MaxDays)
        {
            return Results.ValidationProblem(new Dictionary<string, string[]> { ["From"] = [$"Pick dates in order, at most {MaxDays} days apart."] });
        }

        var (start, stop) = (IndiaTime.Day(startDay).Start, IndiaTime.Day(end).End);
        var rows = kind switch
        {
            "purchase" => await PurchasesAsync(db, start, stop, ct),
            "transfer" => await TransfersAsync(db, start, stop, ct),
            _ => await SalesAsync(db, start, stop, ct),
        };
        return Results.Ok(new RegisterDto(kind, startDay, end, rows.Count, rows.Sum(r => r.Taxable ?? 0), rows.Sum(r => r.Tax ?? 0), rows.Sum(r => r.Total ?? 0),
            rows.Sum(r => r.Items.Sum(i => i.Quantity)), rows));
    }

    private static async Task<List<RegisterRow>> SalesAsync(AppDbContext db, DateTimeOffset start, DateTimeOffset stop, CancellationToken ct)
    {
        var bills = await db.Bills.AsNoTracking().Include(b => b.Lines).Where(b => b.CancelledAt == null && b.OccurredAt >= start && b.OccurredAt < stop)
            .OrderBy(b => b.OccurredAt).Take(MaxRows).ToListAsync(ct);
        var ids = bills.Where(b => b.CustomerId != null).Select(b => b.CustomerId!.Value).Distinct().ToList();
        var customers = await db.Customers.AsNoTracking().Where(c => ids.Contains(c.Id)).ToDictionaryAsync(c => c.Id, c => c.Name, ct);
        return bills.Select(b =>
        {
            var taxed = b.Lines.Any(l => l.TaxableValue != null);
            var tax = b.Lines.Sum(l => (l.Cgst ?? 0) + (l.Sgst ?? 0) + (l.Igst ?? 0));
            return new RegisterRow(b.Id, b.OccurredAt, b.BillNo, b.CustomerId is { } c ? customers.GetValueOrDefault(c) ?? "" : "",
                taxed ? b.Lines.Sum(l => l.TaxableValue ?? l.Amount) : null, taxed ? tax : null, b.Total,
                b.Lines.OrderBy(l => l.LineNo).Select(l => new RegisterItem(l.Name, l.Quantity, l.UnitPrice, l.Amount)).ToList());
        }).ToList();
    }

    private static async Task<List<RegisterRow>> PurchasesAsync(AppDbContext db, DateTimeOffset start, DateTimeOffset stop, CancellationToken ct)
    {
        var bills = await db.Purchases.AsNoTracking().Include(p => p.Lines).Where(p => p.CancelledAt == null && p.OccurredAt >= start && p.OccurredAt < stop)
            .OrderBy(p => p.OccurredAt).Take(MaxRows).ToListAsync(ct);
        var supplierIds = bills.Select(b => b.SupplierId).Distinct().ToList();
        var suppliers = await db.Suppliers.AsNoTracking().Where(s => supplierIds.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.Name, ct);
        var productIds = bills.SelectMany(b => b.Lines).Select(l => l.ProductId).Distinct().ToList();
        var names = await db.Products.AsNoTracking().Where(p => productIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.Name, ct);
        return bills.Select(b => new RegisterRow(b.Id, b.OccurredAt, b.BillNo ?? "", suppliers.GetValueOrDefault(b.SupplierId) ?? "",
            b.Lines.Any(l => l.GstRate != null) ? b.Lines.Sum(l => l.Taxable) : null, b.Lines.Any(l => l.GstRate != null) ? b.Lines.Sum(l => l.Gst) : null, b.Total,
            b.Lines.Select(l => new RegisterItem(names.GetValueOrDefault(l.ProductId) ?? "", l.Quantity + l.FreeQuantity, l.UnitCost,
                decimal.Round(l.Quantity * l.UnitCost * (1 - (l.DiscountPercent / 100)), 2))).ToList())).ToList();
    }

    private static async Task<List<RegisterRow>> TransfersAsync(AppDbContext db, DateTimeOffset start, DateTimeOffset stop, CancellationToken ct)
    {
        var moves = await db.StockTransfers.AsNoTracking().Include(t => t.Lines).Where(t => t.CancelledAt == null && t.OccurredAt >= start && t.OccurredAt < stop)
            .OrderBy(t => t.OccurredAt).Take(MaxRows).ToListAsync(ct);
        var places = await db.Godowns.AsNoTracking().ToDictionaryAsync(g => g.Id, g => g.Name, ct);
        var productIds = moves.SelectMany(t => t.Lines).Select(l => l.ProductId).Distinct().ToList();
        var names = await db.Products.AsNoTracking().Where(p => productIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.Name, ct);
        string Place(Guid? id) => id is { } g ? places.GetValueOrDefault(g) ?? "" : "Shop";
        return moves.Select(t => new RegisterRow(t.Id, t.OccurredAt, $"#{t.Number}", $"{Place(t.FromGodownId)} → {Place(t.ToGodownId)}", null, null, null,
            t.Lines.Select(l => new RegisterItem(names.GetValueOrDefault(l.ProductId) ?? "", l.Quantity, null, null)).ToList())).ToList();
    }
}
