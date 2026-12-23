using System.Globalization;
using System.Text.Json;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// One thing in the day the owner should look at. <see cref="Kind"/>: "discount" (more off than the limit, no offer),
/// "below_cost" (sold under cost), "rate_changed" (a selling price changed), "cost_jump" (a buying cost up more than 5%),
/// "cancelled" (a bill cancelled), "credit_override" (credit given past a customer's limit), "short_stock" (sold more
/// than was in hand). From and To are the two numbers the kind compares; Percent its percent, where it has one.
/// </summary>
public sealed record DayException(string Kind, string Name, Guid? BillId = null, string? BillNo = null, decimal? From = null, decimal? To = null, decimal? Percent = null, string? Note = null);

/// <summary>One bill's profit: sales before GST less the cost of what it sold. Null cost: none of its items has a cost.</summary>
public sealed record DayProfitBill(Guid Id, string? BillNo, DateTimeOffset At, string? Customer, decimal Sales, decimal? Cost, decimal? Profit, decimal? MarginPercent);

public sealed record DayExceptionsDto(DateOnly Date, decimal Sales, decimal? Profit, decimal? MarginPercent, IReadOnlyList<DayProfitBill> Bills, IReadOnlyList<DayException> Exceptions);

/// <summary>
/// The owner's close of the day on exceptions (Marg's daily analysis): what went outside the rules today, and today's
/// profit bill by bill. Owners only: it shows costs.
/// </summary>
public static class DayExceptions
{
    /// <summary>A buying cost up by more than this, in percent, is worth a look.</summary>
    public const decimal CostJumpPercent = 5m;

    public static IEndpointRouteBuilder MapDayExceptions(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/reports/day/exceptions", GetAsync).WithTags("Reports").RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    private static async Task<IResult> GetAsync(string? date, AppDbContext db, ITenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var day = today;
        if (!string.IsNullOrEmpty(date) && !DateOnly.TryParseExact(date, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out day) || day > today)
        {
            return Invalid("date", "Use a past date like 2026-11-09.");
        }

        return TypedResults.Ok(await BuildAsync(db, tenant.ShopId, day, ct));
    }

    public static async Task<DayExceptionsDto> BuildAsync(AppDbContext db, Guid shopId, DateOnly day, CancellationToken ct)
    {
        var (start, end) = IndiaTime.Day(day);
        var bills = await (from b in db.Bills.AsNoTracking().Include(b => b.Lines)
                           where b.OccurredAt >= start && b.OccurredAt < end && b.CancelledAt == null
                           join c in db.Customers.AsNoTracking() on b.CustomerId equals c.Id into customers
                           from c in customers.DefaultIfEmpty()
                           orderby b.OccurredAt
                           select new { b, Customer = c == null ? null : c.Name }).ToListAsync(ct);
        var productIds = bills.SelectMany(x => x.b.Lines).Where(l => l.ProductId != null).Select(l => l.ProductId!.Value).Distinct().ToList();
        var products = await db.Products.AsNoTracking().Where(p => productIds.Contains(p.Id))
            .Select(p => new { p.Id, p.CostPrice, p.MaxDiscountPercent }).ToDictionaryAsync(p => p.Id, ct);
        var freeOffers = (await db.SaleOffers.AsNoTracking().Where(o => o.Kind == SaleOfferKind.BillFreeItem).Select(o => o.Id).ToListAsync(ct)).ToHashSet();
        var shopLimit = await db.Shops.AsNoTracking().Where(s => s.Id == shopId).Select(s => s.StaffMaxDiscountPercent).SingleAsync(ct);
        decimal? Cost(BillLine l) => l.UnitCost ?? (l.ProductId is { } id && products.TryGetValue(id, out var p) ? p.CostPrice : null);
        static decimal Sales(BillLine l) => l.TaxableValue ?? l.Amount;

        var exceptions = new List<DayException>();
        var profitBills = new List<DayProfitBill>();
        foreach (var x in bills)
        {
            var costed = x.b.Lines.Where(l => Cost(l) is not null).ToList();
            decimal? cost = costed.Count == 0 ? null : costed.Sum(l => Money.LineAmount(l.Quantity, Cost(l)!.Value, l.Unit));
            decimal? profit = cost is null ? null : costed.Sum(Sales) - cost;
            var costedSales = costed.Sum(Sales);
            profitBills.Add(new DayProfitBill(x.b.Id, x.b.BillNo, x.b.OccurredAt, x.Customer, x.b.Lines.Sum(Sales), cost, profit,
                profit is null || costedSales == 0 ? null : decimal.Round(profit.Value / costedSales * 100, 1)));

            foreach (var l in x.b.Lines.OrderBy(l => l.LineNo))
            {
                var givenFree = l.UnitPrice == 0 && l.OfferId is { } o && freeOffers.Contains(o);
                if (l.ListPrice is { } list && list > 0 && l.OfferId is null && l.UnitPrice < list)
                {
                    var off = decimal.Round((list - l.UnitPrice) / list * 100, 1);
                    var limit = l.ProductId is { } pid && products.TryGetValue(pid, out var p) && p.MaxDiscountPercent is { } own ? own : shopLimit;
                    if (off > limit)
                    {
                        exceptions.Add(new DayException("discount", l.Name, x.b.Id, x.b.BillNo, list, l.UnitPrice, off, limit.ToString("0.##", CultureInfo.InvariantCulture)));
                    }
                }

                if (!givenFree && Cost(l) is { } unitCost && unitCost > 0 && l.UnitPrice > 0
                    && (l.TaxableValue is { } taxable ? taxable / l.Quantity : l.UnitPrice) < unitCost)
                {
                    exceptions.Add(new DayException("below_cost", l.Name, x.b.Id, x.b.BillNo, unitCost, l.TaxableValue is { } t ? decimal.Round(t / l.Quantity, 2) : l.UnitPrice));
                }
            }
        }

        // Bills made today and cancelled since, and bills cancelled today.
        var cancelled = await db.Bills.AsNoTracking()
            .Where(b => b.CancelledAt != null && ((b.CancelledAt >= start && b.CancelledAt < end) || (b.OccurredAt >= start && b.OccurredAt < end)))
            .Select(b => new { b.Id, b.BillNo, b.Total, b.CancelReason }).ToListAsync(ct);
        exceptions.AddRange(cancelled.Select(b => new DayException("cancelled", b.BillNo ?? "", b.Id, b.BillNo, To: b.Total, Note: b.CancelReason)));

        // Price and cost changes, and credit past a limit, from the day's audit log.
        var audit = await db.AuditEntries.AsNoTracking()
            .Where(a => a.CreatedAt >= start && a.CreatedAt < end && ((a.Table == "products" && a.Action == "update") || a.Table == "credit_override"))
            .OrderBy(a => a.CreatedAt).ToListAsync(ct);
        var names = await NamesAsync(db, audit, ct);
        foreach (var a in audit)
        {
            if (a.Table == "credit_override")
            {
                exceptions.Add(new DayException("credit_override", names.GetValueOrDefault(a.RecordId) ?? "", Note: a.Reason));
                continue;
            }

            var changes = JsonSerializer.Deserialize<Dictionary<string, JsonElement>>(a.Changes) ?? [];
            if (Pair(changes, "selling_price") is ({ } oldPrice, { } newPrice) && oldPrice != newPrice)
            {
                exceptions.Add(new DayException("rate_changed", names.GetValueOrDefault(a.RecordId) ?? "", From: oldPrice, To: newPrice, Note: a.Reason));
            }

            if (Pair(changes, "cost_price") is ({ } oldCost and > 0, { } newCost) && (newCost - oldCost) / oldCost * 100 > CostJumpPercent)
            {
                exceptions.Add(new DayException("cost_jump", names.GetValueOrDefault(a.RecordId) ?? "", From: oldCost, To: newCost, Percent: decimal.Round((newCost - oldCost) / oldCost * 100, 1)));
            }
        }

        // Sold more than was in hand: stock now below zero on an item counted, sold today. Not for a shop that bills what it orders in.
        var countsShelf = Shops.ShopTypes.CountsShelf(await db.Shops.AsNoTracking().Where(s => s.Id == shopId).Select(s => s.Type).SingleAsync(ct));
        var short_ = await db.Products.AsNoTracking().Where(p => countsShelf && productIds.Contains(p.Id) && p.Stock < 0 && !p.Uncounted && !p.IsService)
            .Select(p => new { p.Name, p.Stock }).ToListAsync(ct);
        exceptions.AddRange(short_.Select(p => new DayException("short_stock", p.Name, To: p.Stock)));

        var withCost = profitBills.Where(b => b.Profit is not null).ToList();
        decimal? total = withCost.Count == 0 ? null : withCost.Sum(b => b.Profit!.Value);
        var costedTotal = withCost.Sum(b => b.Sales);
        return new DayExceptionsDto(day, profitBills.Sum(b => b.Sales), total, total is null || costedTotal == 0 ? null : decimal.Round(total.Value / costedTotal * 100, 1),
            profitBills.OrderByDescending(b => b.At).ToList(), exceptions);
    }

    private static (decimal? Old, decimal? New) Pair(Dictionary<string, JsonElement> changes, string key) =>
        changes.TryGetValue(key, out var pair) && pair.ValueKind == JsonValueKind.Array && pair.GetArrayLength() == 2
            ? (Number(pair[0]), Number(pair[1]))
            : (null, null);

    private static decimal? Number(JsonElement e) => e.ValueKind == JsonValueKind.Number ? e.GetDecimal() : null;

    /// <summary>The products' and customers' names for the log's record ids.</summary>
    private static async Task<Dictionary<Guid, string>> NamesAsync(AppDbContext db, List<AuditEntry> audit, CancellationToken ct)
    {
        var productIds = audit.Where(a => a.Table == "products").Select(a => a.RecordId).Distinct().ToList();
        var customerIds = audit.Where(a => a.Table == "credit_override").Select(a => a.RecordId).Distinct().ToList();
        var names = await db.Products.AsNoTracking().Where(p => productIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.Name, ct);
        foreach (var (id, name) in await db.Customers.AsNoTracking().Where(c => customerIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id, c => c.Name, ct))
        {
            names[id] = name;
        }

        return names;
    }
}
