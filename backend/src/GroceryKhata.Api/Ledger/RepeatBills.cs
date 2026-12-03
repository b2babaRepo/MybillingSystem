using System.Security.Claims;
using System.Text.Json;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// A customer billed the same every month or week (milk, tiffin, a standing wholesale order, rent of a counter). The
/// app never bills on its own: when it falls due it shows in "Due", and the shop makes the bill with one tap at
/// today's prices. Each bill moves the next due date on.
/// </summary>
public sealed class RepeatBill : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid CustomerId { get; set; }

    /// <summary>The lines (JSON, <see cref="RepeatLine"/>).</summary>
    public required string Lines { get; set; }

    /// <summary>"month" or "week".</summary>
    public required string Every { get; set; }

    /// <summary>Monthly: day 1–28. Weekly: 0 Sunday … 6 Saturday.</summary>
    public int Day { get; set; }

    /// <summary>Goes on the customer's khata (unpaid); otherwise it is billed as paid in cash.</summary>
    public bool OnKhata { get; set; } = true;

    public string? Note { get; set; }

    public DateOnly NextDue { get; set; }

    public Guid? LastBillId { get; set; }

    public DateOnly? LastBilledOn { get; set; }

    public DateTimeOffset? StoppedAt { get; set; }
}

/// <summary><see cref="UnitPrice"/>: a fixed price; null takes the item's price on the day of the bill.</summary>
public sealed record RepeatLine(Guid? ProductId, string Name, decimal Quantity, Unit Unit, decimal? UnitPrice);

public sealed record RepeatBillRequest(Guid? CustomerId, IReadOnlyList<RepeatLine>? Lines, string? Every, int Day, bool OnKhata = true, string? Note = null);

public sealed record RepeatBillNow(Guid BillId);

public sealed record RepeatBillDto(Guid Id, Guid CustomerId, string CustomerName, string? Phone, IReadOnlyList<RepeatLine> Lines, string Every, int Day, bool OnKhata, string? Note,
    DateOnly NextDue, bool Due, decimal Total, Guid? LastBillId, DateOnly? LastBilledOn, bool Stopped);

public static class RepeatBills
{
    public static IEndpointRouteBuilder MapRepeatBills(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/repeat-bills").WithTags("Khata").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("", ListAsync);
        group.MapPut("/{id:guid}", SaveAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPost("/{id:guid}/stop", StopAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPost("/{id:guid}/bill", BillAsync);
        return app;
    }

    /// <summary>The first billing day on or after <paramref name="from"/> (monthly days stop at 28, so every month has one).</summary>
    public static DateOnly NextOnOrAfter(string every, int day, DateOnly from)
    {
        if (every == "week")
        {
            return from.AddDays(((day - (int)from.DayOfWeek) % 7 + 7) % 7);
        }

        var thisMonth = new DateOnly(from.Year, from.Month, day);
        return thisMonth >= from ? thisMonth : thisMonth.AddMonths(1);
    }

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    private static async Task<IReadOnlyList<RepeatBillDto>> ListAsync(AppDbContext db, TimeProvider clock, bool? stopped, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var rows = await (from r in db.RepeatBills.AsNoTracking()
                          join c in db.Customers.AsNoTracking() on r.CustomerId equals c.Id
                          where (stopped == true) || r.StoppedAt == null
                          orderby r.NextDue, c.Name
                          select new { r, c.Name, c.Phone }).ToListAsync(ct);
        var ids = rows.SelectMany(x => Parse(x.r.Lines)).Where(l => l.ProductId != null).Select(l => l.ProductId!.Value).Distinct().ToList();
        var prices = await db.Products.AsNoTracking().Where(p => ids.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.SellingPrice, ct);
        return rows.Select(x =>
        {
            var lines = Parse(x.r.Lines);
            var total = lines.Sum(l => decimal.Round(l.Quantity * PriceOf(l, prices), 2));
            return new RepeatBillDto(x.r.Id, x.r.CustomerId, x.Name, x.Phone, lines, x.r.Every, x.r.Day, x.r.OnKhata, x.r.Note, x.r.NextDue,
                x.r.StoppedAt == null && x.r.NextDue <= today, total, x.r.LastBillId, x.r.LastBilledOn, x.r.StoppedAt != null);
        }).ToList();
    }

    private static decimal PriceOf(RepeatLine line, IReadOnlyDictionary<Guid, decimal> prices) =>
        line.UnitPrice ?? (line.ProductId is { } id ? prices.GetValueOrDefault(id) : 0);

    private static IReadOnlyList<RepeatLine> Parse(string json) => JsonSerializer.Deserialize<List<RepeatLine>>(json, Json) ?? [];

    private static async Task<IResult> SaveAsync(Guid id, RepeatBillRequest request, AppDbContext db, ITenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        var errors = new Dictionary<string, string[]>();
        if (request.CustomerId is not { } customerId || !await db.Customers.AnyAsync(c => c.Id == customerId, ct)) errors["CustomerId"] = ["Choose the customer."];
        if (request.Every is not ("month" or "week")) errors["Every"] = ["Choose every month or every week."];
        else if (request.Every == "month" ? request.Day is < 1 or > 28 : request.Day is < 0 or > 6) errors["Day"] = ["Choose the day (1–28 of the month, or a weekday)."];
        var lines = (request.Lines ?? []).Select(l => l with { Name = l.Name?.Trim() ?? "" }).ToList();
        if (lines.Count is 0 or > 50 || lines.Any(l => l.Quantity <= 0 || l.Name.Length is < 1 or > 120 || l.UnitPrice < 0 || (l.ProductId is null && l.UnitPrice is null)))
        {
            errors["Lines"] = ["Add 1 to 50 items, each with a quantity (and a price for one not in your items)."];
        }

        var productIds = lines.Where(l => l.ProductId != null).Select(l => l.ProductId!.Value).Distinct().ToList();
        if (productIds.Count > 0 && await db.Products.CountAsync(p => productIds.Contains(p.Id), ct) != productIds.Count) errors["Lines"] = ["An item isn't in your list."];
        if (request.Note?.Length > 200) errors["Note"] = ["Keep the note under 200 letters."];
        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var today = IndiaTime.Today(clock);
        var plan = await db.RepeatBills.SingleOrDefaultAsync(r => r.Id == id, ct);
        if (plan is null)
        {
            plan = new RepeatBill { Id = id, ShopId = tenant.ShopId, Lines = "[]", Every = request.Every! };
            db.RepeatBills.Add(plan);
        }

        var timingChanged = plan.Every != request.Every || plan.Day != request.Day || plan.StoppedAt != null || plan.NextDue == default;
        (plan.CustomerId, plan.Lines, plan.Every, plan.Day, plan.OnKhata, plan.Note, plan.StoppedAt) =
            (request.CustomerId!.Value, JsonSerializer.Serialize(lines, Json), request.Every!, request.Day, request.OnKhata, request.Note?.Trim(), null);
        if (timingChanged)
        {
            // Billed already this period: the next one is after the last bill.
            plan.NextDue = NextOnOrAfter(plan.Every, plan.Day, plan.LastBilledOn is { } last && last >= today ? last.AddDays(1) : today);
        }

        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    private static async Task<IResult> StopAsync(Guid id, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var changed = await db.RepeatBills.Where(r => r.Id == id && r.StoppedAt == null).ExecuteUpdateAsync(s => s.SetProperty(r => r.StoppedAt, clock.GetUtcNow()), ct);
        return changed == 0 && !await db.RepeatBills.AnyAsync(r => r.Id == id, ct) ? TypedResults.NotFound() : TypedResults.NoContent();
    }

    /// <summary>
    /// Makes this period's bill at today's prices. The client's bill id makes a retried tap return the same bill; a
    /// plan not due yet is refused. A missed month isn't billed twice: the next due date moves past today.
    /// </summary>
    private static async Task<IResult> BillAsync(Guid id, RepeatBillNow request, ClaimsPrincipal user, AppDbContext db, LedgerService ledger, TimeProvider clock, CancellationToken ct)
    {
        var plan = await db.RepeatBills.SingleOrDefaultAsync(r => r.Id == id, ct);
        if (plan is null)
        {
            return TypedResults.NotFound();
        }

        var today = IndiaTime.Today(clock);
        var replay = plan.LastBillId == request.BillId;
        if (!replay && (plan.StoppedAt != null || plan.NextDue > today))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: plan.StoppedAt != null ? "This repeat bill is stopped." : $"Not due till {plan.NextDue:dd MMM}.");
        }

        var lines = Parse(plan.Lines);
        var ids = lines.Where(l => l.ProductId != null).Select(l => l.ProductId!.Value).ToList();
        var prices = await db.Products.AsNoTracking().Where(p => ids.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.SellingPrice, ct);
        var billLines = lines.Select(l => new BillLineRequest(l.ProductId, l.Name, l.Quantity, l.Unit, PriceOf(l, prices))).ToList();
        var total = billLines.Sum(l => decimal.Round(l.Quantity * l.UnitPrice, 2));
        var result = await ledger.CreateBillAsync(new BillRequest(request.BillId, plan.CustomerId, billLines, plan.OnKhata ? 0 : total, plan.OnKhata ? null : PaymentMode.Cash, null),
            user.UserId()!.Value, ct, isOwner: user.HasClaim(AppClaims.Role, RoleNames.ToName(ShopRole.Owner)));
        if (result.Value is not { } bill)
        {
            return result.ToHttp("");
        }

        if (!replay)
        {
            (plan.LastBillId, plan.LastBilledOn) = (bill.Id, today);
            plan.NextDue = NextOnOrAfter(plan.Every, plan.Day, today.AddDays(1));
            await db.SaveChangesAsync(ct);
        }

        return TypedResults.Ok(bill);
    }
}
