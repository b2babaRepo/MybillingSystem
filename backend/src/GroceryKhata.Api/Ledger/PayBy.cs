using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

public sealed record PayByRequest(DateOnly? PayBy, string? Note);

public sealed record PayByDto(DateOnly? PayBy, string? Note);

/// <summary>A customer whose promised day has come (or is within the week) and who still owes.</summary>
public sealed record PayByDue(Guid CustomerId, string Name, string? Phone, decimal Balance, DateOnly PayBy, string? Note, int DaysLate);

/// <summary>
/// Crop-season credit: a farmer buys seed and fertiliser on khata and pays after the harvest. The shop notes the day
/// they promised, and the home screen lists those whose day has come and who still owe.
/// </summary>
public static class PayByDates
{
    public static IEndpointRouteBuilder MapPayBy(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1").WithTags("Khata").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("/customers/{id:guid}/pay-by", async (Guid id, AppDbContext db, CancellationToken ct) =>
            await db.Customers.AsNoTracking().Where(c => c.Id == id).Select(c => new PayByDto(c.PayBy, c.PayByNote)).SingleOrDefaultAsync(ct) is { } dto
                ? Results.Ok(dto) : Results.NotFound());
        group.MapPut("/customers/{id:guid}/pay-by", SetAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("/khata/pay-by-due", DueAsync);
        return app;
    }

    private static async Task<IResult> SetAsync(Guid id, PayByRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();
        var today = IndiaTime.Today(clock);
        if (note?.Length > 60 || request.PayBy is { } d && (d < today.AddDays(-1) || d > today.AddYears(2)))
        {
            return Problems.Invalid("PayBy", "Choose a day from today up to two years ahead, with a note under 60 letters.");
        }

        var customer = await db.Customers.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (customer is null)
        {
            return TypedResults.NotFound();
        }

        (customer.PayBy, customer.PayByNote) = (request.PayBy, request.PayBy is null ? null : note);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new PayByDto(customer.PayBy, customer.PayByNote));
    }

    /// <summary>Who still owes with their day within <paramref name="days"/> (default 7) or past: latest first.</summary>
    private static async Task<IResult> DueAsync(int? days, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var until = today.AddDays(Math.Clamp(days ?? 7, 0, 60));
        var list = await db.Customers.AsNoTracking().Where(c => c.Balance > 0 && c.PayBy != null && c.PayBy <= until)
            .OrderBy(c => c.PayBy).Take(200).Select(c => new { c.Id, c.Name, c.Phone, c.Balance, c.PayBy, c.PayByNote }).ToListAsync(ct);
        return TypedResults.Ok(list.Select(c => new PayByDue(c.Id, c.Name, c.Phone, c.Balance, c.PayBy!.Value, c.PayByNote, today.DayNumber - c.PayBy.Value.DayNumber)).ToList());
    }
}
