using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

public enum OtherIncomeKind
{
    /// <summary>Rent received (a shutter, a room, a counter let out).</summary>
    Rent,

    /// <summary>Commission (a company scheme, a mobile recharge or bill-pay counter).</summary>
    Commission,

    /// <summary>Interest received (bank, a loan given).</summary>
    Interest,

    /// <summary>Scrap, cartons, empty tins sold.</summary>
    Scrap,

    /// <summary>A discount or scheme money from a company or supplier, received as money.</summary>
    Scheme,

    Other,
}

/// <summary>
/// Money in that is not a sale or a khata payment: rent, commission, interest, scrap. It counts in the cash book
/// (cash) or the bank book (UPI, bank, card, cheque) and adds to the month's profit. Struck, never deleted.
/// </summary>
public sealed class OtherIncome : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public DateTimeOffset OccurredAt { get; set; }

    public decimal Amount { get; set; }

    public OtherIncomeKind Kind { get; set; }

    public string? Note { get; set; }

    public PaymentMode Mode { get; set; }

    public Guid CreatedByUserId { get; set; }

    public DateTimeOffset? StruckAt { get; set; }
}

public sealed record OtherIncomeRequest(Guid Id, decimal Amount, OtherIncomeKind? Kind, PaymentMode? Mode, string? Note, DateTimeOffset? OccurredAt = null);

public sealed record OtherIncomeDto(Guid Id, DateTimeOffset OccurredAt, decimal Amount, OtherIncomeKind Kind, string? Note, PaymentMode Mode, bool Struck);

public static class OtherIncomes
{
    public static IEndpointRouteBuilder MapOtherIncome(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/other-income").WithTags("Khata").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("", ListAsync);
        group.MapPost("", AddAsync);
        group.MapPost("/{id:guid}/strike", StrikeAsync);
        return app;
    }

    /// <summary>A month's entries ("2026-12"; this month when not given), newest first, struck ones included and marked.</summary>
    private static async Task<IResult> ListAsync(string? month, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var first = month is { } m && DateOnly.TryParseExact(m + "-01", "yyyy-MM-dd", out var f) ? f : new DateOnly(today.Year, today.Month, 1);
        var (start, _) = IndiaTime.Day(first);
        var (end, _) = IndiaTime.Day(first.AddMonths(1));
        return TypedResults.Ok(await db.OtherIncomes.AsNoTracking().Where(i => i.OccurredAt >= start && i.OccurredAt < end).OrderByDescending(i => i.OccurredAt)
            .Select(i => new OtherIncomeDto(i.Id, i.OccurredAt, i.Amount, i.Kind, i.Note, i.Mode, i.StruckAt != null)).ToListAsync(ct));
    }

    private static async Task<IResult> AddAsync(OtherIncomeRequest request, ClaimsPrincipal user, AppDbContext db, ITenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        if (await db.OtherIncomes.AsNoTracking().FirstOrDefaultAsync(i => i.Id == request.Id, ct) is { } same)
        {
            return TypedResults.Ok(new OtherIncomeDto(same.Id, same.OccurredAt, same.Amount, same.Kind, same.Note, same.Mode, same.StruckAt != null));
        }

        var now = clock.GetUtcNow();
        var errors = new Dictionary<string, string[]>();
        if (request.Id == Guid.Empty) errors["Id"] = ["Send an id."];
        if (request.Amount is <= 0 or > 10_000_000) errors["Amount"] = ["Enter the amount."];
        if (request.Kind is null) errors["Kind"] = ["Choose what it is."];
        if (request.Note?.Trim().Length > 120) errors["Note"] = ["Keep the note under 120 letters."];
        if (request.OccurredAt is { } at && (at > now.AddMinutes(5) || at < now.AddDays(-400))) errors["OccurredAt"] = ["Choose a date in the last year."];
        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var income = new OtherIncome
        {
            Id = request.Id, ShopId = tenant.ShopId, Amount = decimal.Round(request.Amount, 2), Kind = request.Kind!.Value, Mode = request.Mode ?? PaymentMode.Cash,
            Note = request.Note?.Trim() is { Length: > 0 } n ? n : null, OccurredAt = request.OccurredAt ?? now, CreatedByUserId = user.UserId()!.Value,
        };
        db.OtherIncomes.Add(income);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new OtherIncomeDto(income.Id, income.OccurredAt, income.Amount, income.Kind, income.Note, income.Mode, false));
    }

    private static async Task<IResult> StrikeAsync(Guid id, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var changed = await db.OtherIncomes.Where(i => i.Id == id && i.StruckAt == null).ExecuteUpdateAsync(s => s.SetProperty(i => i.StruckAt, clock.GetUtcNow()), ct);
        return changed == 0 && !await db.OtherIncomes.AnyAsync(i => i.Id == id, ct) ? TypedResults.NotFound() : TypedResults.NoContent();
    }

    /// <summary>A period's other income (struck left out), by kind.</summary>
    internal static async Task<Dictionary<OtherIncomeKind, decimal>> ByKindAsync(AppDbContext db, DateTimeOffset start, DateTimeOffset end, CancellationToken ct) =>
        await db.OtherIncomes.AsNoTracking().Where(i => i.OccurredAt >= start && i.OccurredAt < end && i.StruckAt == null)
            .GroupBy(i => i.Kind).Select(g => new { g.Key, Total = g.Sum(i => i.Amount) }).ToDictionaryAsync(g => g.Key, g => g.Total, ct);
}
