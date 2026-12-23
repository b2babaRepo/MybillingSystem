using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>A thing that doesn't add up, named so the owner can find it: a customer, an item or a bill.</summary>
public sealed record DataProblem(string Name, string Detail, Guid? Id = null);

/// <summary>One check: <see cref="Code"/> is khata, stock, billNumbers, billPaid, noCost, negativeStock or hsnRate. <see cref="Warning"/>: a gap, not an error.</summary>
public sealed record DataCheckResult(string Code, int Checked, int Problems, bool Warning, IReadOnlyList<DataProblem> Samples);

public sealed record DataCheckDto(DateTimeOffset CheckedAt, IReadOnlyList<DataCheckResult> Checks);

/// <summary>
/// "Verify my data": rechecks the books on the spot and lists anything that doesn't add up. It only reads; fixing is the
/// owner's (or support's) call. The khata check is the nightly one, run now and kept in its history.
/// </summary>
public static class DataChecks
{
    private const int MaxSamples = 20;

    public static IEndpointRouteBuilder MapDataChecks(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/data-check", RunAsync).WithTags("Reports").RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    private static async Task<IResult> RunAsync(AppDbContext db, LedgerService ledger, TimeProvider clock, CancellationToken ct)
    {
        var checks = new List<DataCheckResult>();

        // 1. Each customer's balance against the sum of their khata entries (read-only here; the nightly check records it).
        var mismatches = await ledger.ReconcileAsync(ct);
        checks.Add(new("khata", await db.Customers.CountAsync(ct), mismatches.Count, false,
            mismatches.Take(MaxSamples).Select(m => new DataProblem(m.Name, $"{m.StoredBalance:0.##} / {m.SumOfEntries:0.##}", m.CustomerId)).ToList()));

        // 2. Each counted item's stock against the sum of its stock movements.
        var products = await db.Products.AsNoTracking().Where(p => !p.IsService && !p.Uncounted).Select(p => new { p.Id, p.Name, p.Stock }).ToListAsync(ct);
        var moved = await db.StockMovements.AsNoTracking().GroupBy(m => m.ProductId).Select(g => new { g.Key, Sum = g.Sum(m => m.Quantity) }).ToDictionaryAsync(x => x.Key, x => x.Sum, ct);
        var stockOff = products.Where(p => Math.Abs(p.Stock - moved.GetValueOrDefault(p.Id)) > 0.001m).ToList();
        checks.Add(new("stock", products.Count, stockOff.Count, false,
            stockOff.Take(MaxSamples).Select(p => new DataProblem(p.Name, $"{p.Stock:0.###} / {moved.GetValueOrDefault(p.Id):0.###}", p.Id)).ToList()));

        // 3. Bill numbers: none twice, none missing, in each series (prefix and financial year). GST wants an unbroken series.
        var numbers = await db.Bills.AsNoTracking().Select(b => new { b.Prefix, b.FinancialYear, b.Number }).ToListAsync(ct);
        var numberProblems = new List<DataProblem>();
        foreach (var series in numbers.GroupBy(b => (b.Prefix, b.FinancialYear)))
        {
            foreach (var twice in series.GroupBy(b => b.Number).Where(g => g.Count() > 1))
            {
                numberProblems.Add(new(Bill.No(series.Key.Prefix, series.Key.FinancialYear, twice.Key), "twice"));
            }

            var used = series.Select(b => b.Number).ToHashSet();
            for (var n = used.Min(); n < used.Max(); n++)
            {
                if (!used.Contains(n)) numberProblems.Add(new(Bill.No(series.Key.Prefix, series.Key.FinancialYear, n), "missing"));
            }
        }

        checks.Add(new("billNumbers", numbers.Count, numberProblems.Count, false, numberProblems.Take(MaxSamples).ToList()));

        // 4. What was paid on each bill: never below zero, never more than the bill.
        var badPaid = await db.Bills.AsNoTracking().Where(b => b.CancelledAt == null && (b.PaidAmount < 0 || b.PaidAmount > b.Total + 0.01m))
            .OrderBy(b => b.OccurredAt).Select(b => new { b.Id, b.Prefix, b.FinancialYear, b.Number, b.PaidAmount, b.Total }).ToListAsync(ct);
        checks.Add(new("billPaid", numbers.Count, badPaid.Count, false,
            badPaid.Take(MaxSamples).Select(b => new DataProblem(Bill.No(b.Prefix, b.FinancialYear, b.Number), $"{b.PaidAmount:0.##} / {b.Total:0.##}", b.Id)).ToList()));

        // 5. Items on sale with no cost: profit can't be worked out on them. A gap to fill, not a broken record.
        var noCost = await db.Products.AsNoTracking().Where(p => p.IsActive && !p.IsService && (p.CostPrice == null || p.CostPrice == 0)).OrderBy(p => p.Name)
            .Select(p => new { p.Id, p.Name }).ToListAsync(ct);
        checks.Add(new("noCost", products.Count, noCost.Count, true, noCost.Take(MaxSamples).Select(p => new DataProblem(p.Name, "", p.Id)).ToList()));

        // 6. Counted items below zero: sold more than ever came in, so a purchase or opening stock wasn't entered. Billing
        // never stops for it; the shelf count and stock value are off until it is. A shop that bills what it orders in is
        // below zero until the goods come, so the check is left out.
        if (Shops.ShopTypes.CountsShelf(await db.Shops.AsNoTracking().Where(s => s.Id == db.ShopIdNow).Select(s => s.Type).SingleAsync(ct)))
        {
            var negative = products.Where(p => p.Stock < 0).OrderBy(p => p.Stock).ToList();
            checks.Add(new("negativeStock", products.Count, negative.Count, true,
                negative.Take(MaxSamples).Select(p => new DataProblem(p.Name, $"{p.Stock:0.###}", p.Id)).ToList()));
        }

        // 7. GST rate against the HSN code: an item whose rate isn't one the master lists use for its HSN. A warning, since
        // the shop (or its CA) may know better; a wrong rate shows up in GSTR-1 and in the customer's tax.
        var taxed = await db.Products.AsNoTracking().Where(p => p.IsActive && p.GstRate != null && p.HsnCode != null).OrderBy(p => p.Name)
            .Select(p => new { p.Id, p.Name, p.HsnCode, p.GstRate }).ToListAsync(ct);
        var known = taxed.Count == 0 ? [] : await Catalogue.HsnRates.LoadAsync(db, null, ct);
        var hsnOff = new List<DataProblem>();
        foreach (var p in taxed)
        {
            if (Catalogue.HsnRates.Mismatch(known, p.HsnCode, p.GstRate, out var usual))
            {
                hsnOff.Add(new(p.Name, $"{p.HsnCode}: {p.GstRate:0.##}% / {string.Join(", ", usual.Select(r => $"{r:0.##}%"))}", p.Id));
            }
        }

        checks.Add(new("hsnRate", taxed.Count, hsnOff.Count, true, hsnOff.Take(MaxSamples).ToList()));

        return TypedResults.Ok(new DataCheckDto(clock.GetUtcNow(), checks));
    }
}
