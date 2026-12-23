using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>Credit stops by count and age (Marg's limit by bills and by days); null or 0 clears each.</summary>
public sealed record CreditRulesRequest(int? CreditLimitBills, int? CreditLimitDays);

/// <summary>The customer's birthday and wedding anniversary; only the month and day are used.</summary>
public sealed record OccasionsRequest(DateOnly? Birthday, DateOnly? Anniversary);

/// <summary>
/// A credit rule a bill breaks: <see cref="Kind"/> "rupees" (balance after the bill over the limit), "bills" (unpaid
/// bills already at the most allowed) or "days" (udhaar older than the limit still unpaid), with the limit and what it is.
/// </summary>
public sealed record CreditBreach(string Kind, decimal Limit, decimal Actual)
{
    public string Message => Kind switch
    {
        "rupees" => $"This bill takes the customer past their ₹{Money.Rs(Limit)} credit limit",
        "bills" => $"The customer already has {Actual:0} unpaid bills, and the most allowed is {Limit:0}",
        _ => $"Udhaar from {Actual:0} days ago is still unpaid, and credit stops after {Limit:0} days",
    };
}

/// <summary>One birthday or anniversary coming up: <see cref="Kind"/> is "birthday" or "anniversary".</summary>
public sealed record OccasionDto(Guid CustomerId, string Name, string? Phone, string Kind, DateOnly On, int DaysAway, bool Consent);

/// <summary>
/// Credit rules beyond rupees, and the customer's birthday and anniversary with the morning list of who has one soon.
/// A greeting goes out only by the shop's own hand (WhatsApp), and only to customers who agreed to messages.
/// </summary>
public static class CustomerOccasions
{
    public static IEndpointRouteBuilder MapCustomerOccasions(this IEndpointRouteBuilder app)
    {
        var shop = app.MapGroup("/api/v1").WithTags("Customers").RequireAuthorization(AppPolicies.ShopMember);
        shop.MapPut("/customers/{id:guid}/credit-rules", SetRulesAsync).RequireAuthorization(AppPolicies.ShopOwner);
        shop.MapPut("/customers/{id:guid}/occasions", SetOccasionsAsync);
        shop.MapGet("/customers/occasions", UpcomingAsync);
        // Before the owner saves a credit bill: which rule it would break (none: 204), so the counter asks why.
        shop.MapGet("/customers/{id:guid}/credit-check", async (Guid id, decimal onKhata, LedgerService ledger, CancellationToken ct) =>
            await ledger.CreditCheckAsync(id, onKhata, ct) is { } breach ? Results.Ok(breach) : Results.NoContent()).RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    private static async Task<IResult> SetRulesAsync(Guid id, CreditRulesRequest request, AppDbContext db, CancellationToken ct)
    {
        if (request.CreditLimitBills is < 0 or > 999)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["CreditLimitBills"] = ["Enter 1 to 999 unpaid bills, or leave it empty for none."] });
        }

        if (request.CreditLimitDays is < 0 or > 365)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["CreditLimitDays"] = ["Enter 1 to 365 days, or leave it empty for none."] });
        }

        var customer = await db.Customers.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (customer is null)
        {
            return TypedResults.NotFound();
        }

        customer.CreditLimitBills = request.CreditLimitBills is > 0 ? request.CreditLimitBills : null;
        customer.CreditLimitDays = request.CreditLimitDays is > 0 ? request.CreditLimitDays : null;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new CustomerDto(customer.Id, customer.Name, customer.Phone, customer.Balance, customer.CreditLimit, CreditLimitMode: customer.CreditLimitMode,
            CreditLimitBills: customer.CreditLimitBills, CreditLimitDays: customer.CreditLimitDays));
    }

    internal const string DateProblem = "Pick a date that has already passed.";

    internal static bool AreValid(DateOnly? birthday, DateOnly? anniversary, DateOnly today) =>
        new[] { birthday, anniversary }.All(d => d is not { } day || (day <= today && day.Year >= 1900));

    /// <summary>Anyone at the counter may note a birthday the customer mentions; the dates are not money.</summary>
    private static async Task<IResult> SetOccasionsAsync(Guid id, OccasionsRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (!AreValid(request.Birthday, request.Anniversary, IndiaTime.Today(clock)))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Birthday"] = [DateProblem] });
        }

        var customer = await db.Customers.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (customer is null)
        {
            return TypedResults.NotFound();
        }

        customer.Birthday = request.Birthday;
        customer.Anniversary = request.Anniversary;
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    /// <summary>Birthdays and anniversaries from today to <paramref name="days"/> ahead (7 by default, 31 at most), soonest first.</summary>
    private static async Task<IResult> UpcomingAsync(AppDbContext db, TimeProvider clock, CancellationToken ct, int days = 7)
    {
        days = Math.Clamp(days, 0, 31);
        var today = IndiaTime.Today(clock);
        var people = await db.Customers.AsNoTracking().Where(c => c.Birthday != null || c.Anniversary != null)
            .Select(c => new { c.Id, c.Name, c.Phone, c.Birthday, c.Anniversary, Consent = c.ReminderConsentAt != null }).ToListAsync(ct);
        var list = new List<OccasionDto>();
        foreach (var c in people)
        {
            foreach (var (kind, date) in new[] { ("birthday", c.Birthday), ("anniversary", c.Anniversary) })
            {
                if (date is { } d && Next(d, today) is var on && on.DayNumber - today.DayNumber <= days)
                {
                    list.Add(new OccasionDto(c.Id, c.Name, c.Phone, kind, on, on.DayNumber - today.DayNumber, c.Consent));
                }
            }
        }

        return TypedResults.Ok(list.OrderBy(o => o.DaysAway).ThenBy(o => o.Name).ToList());
    }

    /// <summary>The next time this month and day comes round, today included. 29 February falls on the 28th in other years.</summary>
    public static DateOnly Next(DateOnly date, DateOnly today)
    {
        DateOnly In(int year) => new(year, date.Month, Math.Min(date.Day, DateTime.DaysInMonth(year, date.Month)));
        return In(today.Year) is var thisYear && thisYear >= today ? thisYear : In(today.Year + 1);
    }
}
