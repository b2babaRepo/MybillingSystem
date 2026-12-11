using System.Globalization;
using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// A month's GSTR-1 marked as filed on the portal, with its ARN (BUSY's dashboard files it; we record that it went in).
/// After this, a bill of that month changed or cancelled needs an amendment in a later return, so the app warns.
/// </summary>
public sealed class GstFiling : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    /// <summary>yyyy-MM.</summary>
    public required string Month { get; set; }

    /// <summary>The acknowledgement number the portal gave, if noted.</summary>
    public string? Arn { get; set; }

    public DateOnly FiledOn { get; set; }

    /// <summary>A nil return: no sales that month.</summary>
    public bool Nil { get; set; }

    public DateTimeOffset MarkedAt { get; set; }

    public Guid MarkedByUserId { get; set; }
}

public sealed record GstFilingRequest(string Month, string? Arn, DateOnly? FiledOn, bool Nil = false);

/// <summary>A filed month; <see cref="ChangedAfter"/>: its bills cancelled, or added with its date, since it was marked filed.</summary>
public sealed record GstFilingDto(string Month, string? Arn, DateOnly FiledOn, bool Nil, DateTimeOffset MarkedAt, int ChangedAfter);

public static class GstFilings
{
    public static IEndpointRouteBuilder MapGstFilings(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/gst/filings").WithTags("Reports").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("", ListAsync);
        group.MapPost("", MarkAsync);
        group.MapDelete("/{month}", async (string month, AppDbContext db, CancellationToken ct) =>
        {
            await db.GstFilings.Where(f => f.Month == month).ExecuteDeleteAsync(ct);
            return Results.NoContent();
        });
        return app;
    }

    private static async Task<IReadOnlyList<GstFilingDto>> ListAsync(AppDbContext db, CancellationToken ct)
    {
        var filings = await db.GstFilings.AsNoTracking().OrderByDescending(f => f.Month).Take(36).ToListAsync(ct);
        var result = new List<GstFilingDto>();
        foreach (var f in filings)
        {
            var (year, month) = IndiaTime.ParseMonth(f.Month)!.Value;
            var (start, end) = IndiaTime.Month(year, month);
            var changed = await db.Bills.AsNoTracking().CountAsync(b => b.OccurredAt >= start && b.OccurredAt < end
                && ((b.CancelledAt != null && b.CancelledAt > f.MarkedAt) || b.CreatedAt > f.MarkedAt), ct);
            result.Add(new GstFilingDto(f.Month, f.Arn, f.FiledOn, f.Nil, f.MarkedAt, changed));
        }

        return result;
    }

    private static async Task<IResult> MarkAsync(GstFilingRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        if (IndiaTime.ParseMonth(request.Month) is not { } period || new DateOnly(period.Year, period.Month, 1) > today)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Month"] = ["Use a month that has started, like 2026-10."] });
        }

        var arn = string.IsNullOrWhiteSpace(request.Arn) ? null : request.Arn.Trim().ToUpperInvariant();
        if (arn is { Length: > 20 })
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Arn"] = ["An ARN is 15 letters and digits."] });
        }

        var month = new DateOnly(period.Year, period.Month, 1).ToString("yyyy-MM", CultureInfo.InvariantCulture);
        var filing = await db.GstFilings.SingleOrDefaultAsync(f => f.Month == month, ct);
        if (filing is null)
        {
            filing = new GstFiling { Month = month };
            db.GstFilings.Add(filing);
        }

        (filing.Arn, filing.FiledOn, filing.Nil, filing.MarkedAt, filing.MarkedByUserId) =
            (arn, request.FiledOn is { } on && on <= today ? on : today, request.Nil, clock.GetUtcNow(), user.UserId()!.Value);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new GstFilingDto(filing.Month, filing.Arn, filing.FiledOn, filing.Nil, filing.MarkedAt, 0));
    }

}
