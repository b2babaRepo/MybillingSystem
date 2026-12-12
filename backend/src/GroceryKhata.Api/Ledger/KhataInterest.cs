using System.Globalization;
using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

public sealed record InterestRateRequest(decimal? Rate);

/// <summary>One piece of late udhaar: given on <see cref="Given"/>, due on <see cref="DueOn"/>, charged for <see cref="Days"/> days.</summary>
public sealed record InterestPiece(DateOnly Given, DateOnly DueOn, decimal Amount, int Days, decimal Interest);

/// <summary>
/// Interest on a customer's late udhaar up to <see cref="AsOf"/>, at <see cref="Rate"/>% a month, simple interest by the
/// day (a month counted as 30 days). Counted from each piece's due date (credit days after it was given), or from
/// <see cref="PostedTo"/> when interest was last added, so no day is charged twice.
/// </summary>
public sealed record InterestDto(decimal? Rate, int CreditDays, DateOnly? PostedTo, DateOnly AsOf, decimal Interest, IReadOnlyList<InterestPiece> Pieces);

/// <summary>
/// Interest on overdue khata (the "byaj" many wholesalers charge): the owner sets a rate per customer, sees what is due
/// on what was not paid in time, and adds it to the khata as an udhaar line. It is worked out on what is unpaid today.
/// </summary>
public static class KhataInterest
{
    public static IEndpointRouteBuilder MapKhataInterest(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/customers/{id:guid}").WithTags("Khata").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("/interest", GetAsync);
        group.MapPut("/interest-rate", SetRateAsync);
        group.MapPost("/interest/post", PostAsync);
        return app;
    }

    private static async Task<IResult> GetAsync(Guid id, AppDbContext db, TimeProvider clock, CancellationToken ct) =>
        await WorkOutAsync(id, db, IndiaTime.Today(clock), ct) is { } dto ? TypedResults.Ok(dto) : TypedResults.NotFound();

    private static async Task<IResult> SetRateAsync(Guid id, InterestRateRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (request.Rate is { } r && (r < 0 || r > 5 || decimal.Round(r, 2) != r))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Rate"] = ["Enter up to 5% a month (two decimals at most), or leave it empty for none."] });
        }

        var customer = await db.Customers.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (customer is null)
        {
            return TypedResults.NotFound();
        }

        // A rate set today charges from today: interest isn't worked out backwards for days nobody agreed to.
        var wasOff = customer.InterestRate is not > 0;
        customer.InterestRate = request.Rate is > 0 ? request.Rate : null;
        if (wasOff && customer.InterestRate is not null)
        {
            customer.InterestPostedTo = IndiaTime.Today(clock);
        }

        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(await WorkOutAsync(id, db, IndiaTime.Today(clock), ct));
    }

    /// <summary>Adds the interest due to the khata as an udhaar line, and starts the next count from today.</summary>
    private static async Task<IResult> PostAsync(Guid id, ClaimsPrincipal user, AppDbContext db, LedgerService ledger, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        if (await WorkOutAsync(id, db, today, ct) is not { } due)
        {
            return TypedResults.NotFound();
        }

        if (due.Interest < 1)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "No interest to add: nothing is overdue since it was last added.");
        }

        var note = string.Create(CultureInfo.InvariantCulture, $"Interest to {today:dd MMM yyyy} @ {due.Rate:0.##}% a month");
        var result = await ledger.AddKhataEntryAsync(new KhataEntryRequest(Guid.CreateVersion7(), id, KhataEntryType.Credit, due.Interest, null, note, null), user.UserId()!.Value, ct);
        if (result.Value is null)
        {
            return result.ToHttp($"/api/v1/customers/{id}/statement");
        }

        await db.Customers.Where(c => c.Id == id).ExecuteUpdateAsync(s => s.SetProperty(c => c.InterestPostedTo, today), ct);
        return TypedResults.Ok(await WorkOutAsync(id, db, today, ct));
    }

    public static async Task<InterestDto?> WorkOutAsync(Guid id, AppDbContext db, DateOnly today, CancellationToken ct)
    {
        var customer = await db.Customers.AsNoTracking().Where(c => c.Id == id).Select(c => new { c.InterestRate, c.InterestPostedTo, c.CreditDays }).SingleOrDefaultAsync(ct);
        if (customer is null)
        {
            return null;
        }

        var days = customer.CreditDays ?? 0;
        if (customer.InterestRate is not { } rate)
        {
            return new InterestDto(null, days, customer.InterestPostedTo, today, 0, []);
        }

        var entries = (await Ageing.EntriesAsync(db, [id], ct)).GetValueOrDefault(id) ?? [];
        var pieces = Ageing.Unpaid(entries).Select(p =>
        {
            var given = DateOnly.FromDateTime(p.At.ToOffset(IndiaTime.Offset).DateTime);
            var dueOn = given.AddDays(days);
            var from = customer.InterestPostedTo is { } posted && posted > dueOn ? posted : dueOn;
            var late = Math.Max(0, today.DayNumber - from.DayNumber);
            return new InterestPiece(given, dueOn, p.Amount, late, decimal.Round(p.Amount * rate / 100 * late / 30, 2, MidpointRounding.AwayFromZero));
        }).Where(p => p.Days > 0).ToList();
        return new InterestDto(rate, days, customer.InterestPostedTo, today, pieces.Sum(p => p.Interest), pieces);
    }
}
