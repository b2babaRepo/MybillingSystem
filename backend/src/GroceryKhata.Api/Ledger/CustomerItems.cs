using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>One item a customer bought in the period: how much, for how much, on how many bills, and the last time and rate.</summary>
public sealed record CustomerItemRow(Guid? ProductId, string Name, Unit Unit, decimal Quantity, decimal Amount, int Bills, DateTimeOffset LastAt, decimal LastRate, decimal? LowRate, decimal? HighRate);

public sealed record CustomerItemsDto(Guid CustomerId, int Days, decimal Total, int Bills, IReadOnlyList<CustomerItemRow> Items);

/// <summary>
/// What one customer bought, item by item (owner only): their usual order, and the rate they last got, for when they
/// ask "what did you charge me last time?".
/// </summary>
public static class CustomerItems
{
    public static IEndpointRouteBuilder MapCustomerItems(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/customers/{id:guid}/items", GetAsync).WithTags("Khata").RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    private static async Task<IResult> GetAsync(Guid id, int? days, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var window = days ?? 90;
        if (window is < 7 or > 730)
        {
            return Problems.Invalid("days", "Look back between 7 and 730 days.");
        }

        if (!await db.Customers.AnyAsync(c => c.Id == id, ct))
        {
            return TypedResults.NotFound();
        }

        var since = clock.GetUtcNow().AddDays(-window);
        var lines = await (from l in db.BillLines.AsNoTracking()
                           join b in db.Bills.AsNoTracking() on l.BillId equals b.Id
                           where b.CustomerId == id && b.CancelledAt == null && b.OccurredAt >= since
                           select new { l.ProductId, l.Name, l.Unit, l.Quantity, l.UnitPrice, l.Amount, l.BillId, b.OccurredAt }).ToListAsync(ct);
        var ids = lines.Where(l => l.ProductId != null).Select(l => l.ProductId!.Value).Distinct().ToList();
        var names = await db.Products.AsNoTracking().Where(p => ids.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.Name, ct);

        // Items typed by name group by the name; the same item sold in two units shows twice.
        var items = lines.GroupBy(l => (Key: l.ProductId?.ToString() ?? l.Name.Trim().ToLowerInvariant(), l.Unit)).Select(g =>
        {
            var last = g.OrderByDescending(l => l.OccurredAt).First();
            var rates = g.Where(l => l.Quantity > 0).Select(l => l.UnitPrice).ToList();
            var name = last.ProductId is { } pid && names.TryGetValue(pid, out var n) ? n : last.Name;
            return new CustomerItemRow(last.ProductId, name, g.Key.Unit, g.Sum(l => l.Quantity), g.Sum(l => l.Amount), g.Select(l => l.BillId).Distinct().Count(),
                last.OccurredAt, last.UnitPrice, rates.Count > 0 ? rates.Min() : null, rates.Count > 0 ? rates.Max() : null);
        }).OrderByDescending(r => r.Amount).ToList();
        return TypedResults.Ok(new CustomerItemsDto(id, window, items.Sum(i => i.Amount), lines.Select(l => l.BillId).Distinct().Count(), items));
    }
}
