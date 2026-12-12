using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>One charge on a bill: freight, packing or loading added to a sale; transport, hamali or the supplier's freight on a purchase.</summary>
public sealed record ChargeLine(DateTimeOffset OccurredAt, string Side, string Name, string? Party, string Doc, string DocType, Guid DocId, decimal Amount, Guid? SupplierId = null);

public sealed record ChargeTotal(string Side, string Name, decimal Amount, int Count);

public sealed record ChargesLedgerDto(DateOnly From, DateOnly To, decimal Collected, decimal Paid, IReadOnlyList<ChargeTotal> Totals, IReadOnlyList<ChargeLine> Lines);

/// <summary>
/// The charges ledger (BUSY's "bill sundry ledger"): every charge put on a bill in chosen dates, what customers paid
/// for freight and packing against what the shop paid to bring goods in. Cancelled bills are left out.
/// </summary>
public static class ChargesLedger
{
    private const int MaxDays = 400;
    private static readonly string[] SaleCharges = ["Freight", "Packing", "Loading"];

    public static IEndpointRouteBuilder MapChargesLedger(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/reports/charges", ChargesAsync).WithTags("Reports").RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    private static async Task<IResult> ChargesAsync(DateOnly? from, DateOnly? to, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var end = to ?? IndiaTime.Today(clock);
        var startDay = from ?? new DateOnly(end.Year, end.Month, 1);
        if (startDay > end || end.DayNumber - startDay.DayNumber > MaxDays)
        {
            return Results.ValidationProblem(new Dictionary<string, string[]> { ["From"] = [$"Pick dates in order, at most {MaxDays} days apart."] });
        }

        var (start, stop) = (IndiaTime.Day(startDay).Start, IndiaTime.Day(end).End);
        var sale = await (from l in db.BillLines.AsNoTracking()
                          join b in db.Bills.AsNoTracking() on l.BillId equals b.Id
                          where l.ProductId == null && (l.Charge != null || SaleCharges.Contains(l.Name)) && b.CancelledAt == null && b.OccurredAt >= start && b.OccurredAt < stop
                          select new { b.Id, b.OccurredAt, b.CustomerId, l.Name, l.Amount }).ToListAsync(ct);
        var billIds = sale.Select(s => s.Id).Distinct().ToList();
        var billNos = (await db.Bills.AsNoTracking().Where(b => billIds.Contains(b.Id)).ToListAsync(ct)).ToDictionary(b => b.Id, b => b.BillNo);
        var customerIds = sale.Where(s => s.CustomerId != null).Select(s => s.CustomerId!.Value).Distinct().ToList();
        var customers = await db.Customers.AsNoTracking().Where(c => customerIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id, c => c.Name, ct);

        var bought = await (from x in db.Purchases.AsNoTracking()
                            join s in db.Suppliers.AsNoTracking() on x.SupplierId equals s.Id
                            where x.CancelledAt == null && x.OccurredAt >= start && x.OccurredAt < stop
                            select new { x.Id, x.SupplierId, x.OccurredAt, x.BillNo, x.ExtraCharges, Supplier = s.Name, Charges = x.Charges.Select(c => new { c.Label, c.Amount }).ToList() }).ToListAsync(ct);

        var lines = sale.Select(s => new ChargeLine(s.OccurredAt, "sale", s.Name, s.CustomerId is { } c ? customers.GetValueOrDefault(c) : null,
                billNos.GetValueOrDefault(s.Id) ?? "", "bill", s.Id, s.Amount))
            .Concat(bought.SelectMany(p => p.Charges.Select(c => new ChargeLine(p.OccurredAt, "purchase", c.Label, p.Supplier, p.BillNo ?? "", "purchase", p.Id, c.Amount, p.SupplierId))
                .Concat(p.ExtraCharges > 0 ? [new ChargeLine(p.OccurredAt, "purchase", "Freight on bill", p.Supplier, p.BillNo ?? "", "purchase", p.Id, p.ExtraCharges, p.SupplierId)] : [])))
            .OrderBy(l => l.OccurredAt).ToList();
        var totals = lines.GroupBy(l => (l.Side, l.Name)).Select(g => new ChargeTotal(g.Key.Side, g.Key.Name, g.Sum(l => l.Amount), g.Count()))
            .OrderBy(t => t.Side).ThenByDescending(t => t.Amount).ToList();
        return Results.Ok(new ChargesLedgerDto(startDay, end, lines.Where(l => l.Side == "sale").Sum(l => l.Amount), lines.Where(l => l.Side == "purchase").Sum(l => l.Amount), totals, lines));
    }
}
