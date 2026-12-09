using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>One TDS entry: when, how much, and the note (section, certificate number).</summary>
public sealed record TdsReceivedEntryDto(Guid Id, DateOnly On, decimal Amount, string? Note);

/// <summary>A customer's TDS in the year: the total to find against their TAN in Form 26AS, and each entry.</summary>
public sealed record TdsReceivedCustomerDto(Guid CustomerId, string Name, string? Gstin, decimal Total, IReadOnlyList<TdsReceivedEntryDto> Entries);

public sealed record TdsReceivedDto(string FinancialYear, decimal Total, IReadOnlyList<TdsReceivedCustomerDto> Customers);

/// <summary>
/// TDS the shop's customers deducted from what they paid (a company paying for a repair or a contract, a business
/// buyer): the shop's tax credit, claimed in its return. The CA matches this list with Form 26AS / AIS, customer by
/// customer, before filing; a deduction missing there means the customer hasn't paid it in yet.
/// </summary>
public static class TdsReceived
{
    public static IEndpointRouteBuilder MapTdsReceived(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/reports/tds-received", ReportAsync).WithTags("Reports").RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    /// <param name="year">The financial year by its first year (2026 for 2026-27); the current one when left out.</param>
    private static async Task<IResult> ReportAsync(int? year, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var fy = year ?? (today.Month >= 4 ? today.Year : today.Year - 1);
        if (fy is < 2017 or > 2100) return Problems.Invalid("Year", "Choose a financial year.");
        var start = new DateTimeOffset(new DateTime(fy, 4, 1), IndiaTime.Offset).ToUniversalTime();
        var end = new DateTimeOffset(new DateTime(fy + 1, 4, 1), IndiaTime.Offset).ToUniversalTime();

        var reversed = db.LedgerEntries.AsNoTracking().Where(e => e.ReversesEntryId != null).Select(e => e.ReversesEntryId!.Value);
        var entries = await db.LedgerEntries.AsNoTracking()
            .Where(e => e.Kind == LedgerEntryKind.Tds && e.OccurredAt >= start && e.OccurredAt < end && !reversed.Contains(e.Id))
            .OrderBy(e => e.OccurredAt).Select(e => new { e.Id, e.CustomerId, e.OccurredAt, e.Amount, e.Note }).ToListAsync(ct);
        var ids = entries.Select(e => e.CustomerId).Distinct().ToList();
        var customers = await db.Customers.AsNoTracking().Where(c => ids.Contains(c.Id)).ToDictionaryAsync(c => c.Id, c => new { c.Name, c.Gstin }, ct);

        var list = entries.GroupBy(e => e.CustomerId).Select(g => new TdsReceivedCustomerDto(g.Key, customers.GetValueOrDefault(g.Key)?.Name ?? "", customers.GetValueOrDefault(g.Key)?.Gstin,
                g.Sum(e => -e.Amount), g.Select(e => new TdsReceivedEntryDto(e.Id, IndiaTime.DayOf(e.OccurredAt), -e.Amount, e.Note)).ToList()))
            .OrderByDescending(c => c.Total).ToList();
        return TypedResults.Ok(new TdsReceivedDto($"{fy}-{(fy + 1) % 100:D2}", list.Sum(c => c.Total), list));
    }
}
