using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// How a company pays the shop back on what it sells, between two dates. One company can have several (price support all
/// year, plus a festival per-case scheme). A rule applies only to the company's own items (those with its claim prices),
/// and only to some of them when <see cref="ProductIds"/> names any.
/// </summary>
public sealed class ClaimRule : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid SupplierId { get; set; }

    public required string Name { get; set; }

    /// <summary>One of <see cref="ClaimMath.Types"/>.</summary>
    public required string Type { get; set; }

    public DateOnly? From { get; set; }

    public DateOnly? To { get; set; }

    /// <summary>flat_percent: percent of the sale value (before GST).</summary>
    public decimal? Percent { get; set; }

    /// <summary>per_unit: rupees per unit sold.</summary>
    public decimal? PerUnit { get; set; }

    /// <summary>free_goods: for every <see cref="BuyQty"/> sold on a line, <see cref="FreeQty"/> free, valued at DP.</summary>
    public decimal? BuyQty { get; set; }

    public decimal? FreeQty { get; set; }

    /// <summary>Only these items; empty: every item with the company's claim prices.</summary>
    public Guid[] ProductIds { get; set; } = [];

    /// <summary>Stopped early: kept for old claims, applies to nothing new.</summary>
    public DateOnly? StoppedOn { get; set; }

    public bool AppliesOn(DateOnly day) => (From is null || day >= From) && (To is null || day <= To) && (StoppedOn is null || day < StoppedOn);
}

/// <summary>One bill line worked out under one rule. Amounts before GST, rounded to the paisa.</summary>
public sealed record ClaimLineResult(string Type, decimal Rate, decimal Quantity, decimal? Dp, decimal? ListPrice, decimal? Difference, decimal? ClaimedAmount,
    decimal? MarginPercent, decimal? MarginAmount, decimal Claim, decimal? FreeQuantity = null);

/// <summary>
/// The formulas, kept apart from the database so they can be checked against a company's own claim sheet.
/// </summary>
public static class ClaimMath
{
    public const string PriceDifference = "price_difference";
    public const string FlatPercent = "flat_percent";
    public const string PerUnit = "per_unit";
    public const string FreeGoods = "free_goods";

    public static readonly string[] Types = [PriceDifference, FlatPercent, PerUnit, FreeGoods];

    private static decimal Paisa(decimal value) => decimal.Round(value, 2, MidpointRounding.AwayFromZero);

    /// <summary>
    /// Price support (Diversey's "NCR claim"): sold below the list price, the company pays back what the shop lost against
    /// its DP and still guarantees its margin on the selling value: (DP − rate × (1 − m)) × qty. Worked out from the
    /// portal's claim sheet: the list price is DP + margin, "claimed amount" is (list − rate) × qty, "margin amount" is
    /// rate × qty × m. Nothing when sold at the list price or above, or when the rate already leaves the full margin.
    /// </summary>
    public static ClaimLineResult PriceSupport(decimal rate, decimal quantity, decimal dp, decimal listPrice, decimal marginPercent)
    {
        var m = marginPercent / 100;
        var difference = Math.Max(0, listPrice - rate);
        var claim = rate < listPrice ? Math.Max(0, Paisa((dp - rate * (1 - m)) * quantity)) : 0;
        return new ClaimLineResult(PriceDifference, rate, quantity, dp, listPrice, Paisa(difference), Paisa(difference * quantity), marginPercent,
            Paisa(rate * quantity * m), claim);
    }

    public static ClaimLineResult Percent(decimal rate, decimal quantity, decimal percent) =>
        new(FlatPercent, rate, quantity, null, null, null, null, percent, null, Paisa(rate * quantity * percent / 100));

    public static ClaimLineResult Unit(decimal rate, decimal quantity, decimal perUnit) =>
        new(PerUnit, rate, quantity, null, null, null, null, null, null, Paisa(quantity * perUnit));

    /// <summary>Whole sets on the line only: 25 sold on "buy 10 get 1" earns 2 free, valued at DP.</summary>
    public static ClaimLineResult Free(decimal rate, decimal quantity, decimal buy, decimal free, decimal dp)
    {
        var freeQty = Math.Floor(quantity / buy) * free;
        return new ClaimLineResult(FreeGoods, rate, quantity, dp, null, null, null, null, null, Paisa(freeQty * dp), freeQty);
    }

    /// <summary>One line under one rule, or null when the rule can't price it (no DP or list price for price support).</summary>
    public static ClaimLineResult? Apply(ClaimRule rule, decimal rate, decimal quantity, decimal? dp, decimal? listPrice, decimal marginPercent) => rule.Type switch
    {
        PriceDifference when dp is { } d && listPrice is { } l => PriceSupport(rate, quantity, d, l, marginPercent),
        FlatPercent when rule.Percent is { } p => Percent(rate, quantity, p),
        PerUnit when rule.PerUnit is { } u => Unit(rate, quantity, u),
        FreeGoods when rule.BuyQty is { } b && rule.FreeQty is { } f && dp is { } d => Free(rate, quantity, b, f, d),
        _ => null,
    };
}

public sealed record ClaimRuleRequest(Guid Id, string? Name, string? Type, DateOnly? From, DateOnly? To, decimal? Percent, decimal? PerUnit, decimal? BuyQty, decimal? FreeQty,
    IReadOnlyList<Guid>? ProductIds);

public sealed record ClaimRuleDto(Guid Id, string Name, string Type, DateOnly? From, DateOnly? To, decimal? Percent, decimal? PerUnit, decimal? BuyQty, decimal? FreeQty,
    IReadOnlyList<Guid> ProductIds, IReadOnlyList<string> ProductNames, DateOnly? StoppedOn, bool Running);

/// <summary>A sale to try the rules on: the rate is before GST, as on the claim sheet.</summary>
public sealed record ClaimTryRequest(Guid ProductId, decimal Rate, decimal Quantity, DateOnly? On = null);

public sealed record ClaimTryRule(Guid RuleId, string RuleName, ClaimLineResult Result);

public sealed record ClaimTryResult(Guid ProductId, string Name, bool CompanyItem, decimal? Dp, decimal? ListPrice, decimal Margin, IReadOnlyList<ClaimTryRule> Rules, decimal Total);

public static class ClaimRules
{
    public static IEndpointRouteBuilder MapClaimRules(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/suppliers/{id:guid}/claim-rules").WithTags("Suppliers").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("", ListAsync);
        group.MapPost("", SaveAsync);
        group.MapPost("/{ruleId:guid}/stop", StopAsync);
        group.MapPost("/try", TryAsync);
        return app;
    }

    private static async Task<List<ClaimRuleDto>> DtosAsync(AppDbContext db, Guid supplierId, DateOnly today, CancellationToken ct)
    {
        var rules = await db.ClaimRules.AsNoTracking().Where(r => r.SupplierId == supplierId).OrderByDescending(r => r.CreatedAt).ToListAsync(ct);
        var ids = rules.SelectMany(r => r.ProductIds).Distinct().ToList();
        var names = await db.Products.AsNoTracking().Where(p => ids.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.Name, ct);
        return rules.Select(r => new ClaimRuleDto(r.Id, r.Name, r.Type, r.From, r.To, r.Percent, r.PerUnit, r.BuyQty, r.FreeQty, r.ProductIds,
            r.ProductIds.Where(names.ContainsKey).Select(p => names[p]).ToList(), r.StoppedOn, r.AppliesOn(today))).ToList();
    }

    private static async Task<IResult> ListAsync(Guid id, AppDbContext db, TimeProvider clock, CancellationToken ct) =>
        await db.Suppliers.AnyAsync(s => s.Id == id, ct) ? TypedResults.Ok(await DtosAsync(db, id, IndiaTime.Today(clock), ct)) : TypedResults.NotFound();

    /// <summary>Adds a rule, or changes it (same id). The type stays as made: a different kind of scheme is a new rule.</summary>
    private static async Task<IResult> SaveAsync(Guid id, ClaimRuleRequest r, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var company = await db.Suppliers.AsNoTracking().SingleOrDefaultAsync(s => s.Id == id, ct);
        if (company is null)
        {
            return TypedResults.NotFound();
        }

        if (!company.GivesClaims)
        {
            return Invalid("SupplierId", "Turn on “Gives claims” for this company first.");
        }

        var name = r.Name?.Trim();
        static bool Bad(decimal? v, decimal max) => v is not { } x || x <= 0 || x > max || decimal.Round(x, 3) != x;
        if (r.Id == Guid.Empty || name is not { Length: >= 2 and <= 80 } || r.Type is null || !ClaimMath.Types.Contains(r.Type))
        {
            return Invalid("Name", "Give the rule a name and pick its kind.");
        }

        var problem = r.Type switch
        {
            ClaimMath.FlatPercent when Bad(r.Percent, 50) => "Enter the percent of sales, above 0 and up to 50.",
            ClaimMath.PerUnit when Bad(r.PerUnit, Money.MaxAmount) => "Enter the rupees per unit sold, above 0.",
            ClaimMath.FreeGoods when Bad(r.BuyQty, Money.MaxQuantity) || Bad(r.FreeQty, Money.MaxQuantity) => "Enter how many to sell and how many come free.",
            _ => null,
        };
        if (problem is not null)
        {
            return Invalid("Type", problem);
        }

        if (r.From is { } f && r.To is { } t && (t < f || t.DayNumber - f.DayNumber > 800))
        {
            return Invalid("To", "Pick dates in order, at most about two years apart.");
        }

        var productIds = (r.ProductIds ?? []).Distinct().ToArray();
        if (productIds.Length > 500)
        {
            return Invalid("ProductIds", "Pick up to 500 items, or none for all the company's items.");
        }

        if (productIds.Length > 0)
        {
            var mine = await db.SupplierItems.AsNoTracking().Where(s => s.SupplierId == id && productIds.Contains(s.ProductId) && (s.Dp != null || s.ListPrice != null))
                .Select(s => s.ProductId).ToListAsync(ct);
            if (mine.Count != productIds.Length)
            {
                return Invalid("ProductIds", "Pick only items that have this company's claim prices.");
            }
        }

        var rule = await db.ClaimRules.SingleOrDefaultAsync(x => x.Id == r.Id, ct);
        if (rule is not null && (rule.SupplierId != id || rule.Type != r.Type))
        {
            return TypedResults.Conflict(new { message = "This rule belongs to another company or is of another kind: make a new rule." });
        }

        if (rule is null)
        {
            rule = new ClaimRule { Id = r.Id, SupplierId = id, Name = name, Type = r.Type };
            db.ClaimRules.Add(rule);
        }

        rule.Name = name;
        (rule.From, rule.To, rule.ProductIds) = (r.From, r.To, productIds);
        (rule.Percent, rule.PerUnit, rule.BuyQty, rule.FreeQty) = r.Type switch
        {
            ClaimMath.FlatPercent => (r.Percent, null, null, null),
            ClaimMath.PerUnit => (null, r.PerUnit, null, null),
            ClaimMath.FreeGoods => (null, null, r.BuyQty, r.FreeQty),
            _ => ((decimal?)null, (decimal?)null, (decimal?)null, (decimal?)null),
        };
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok((await DtosAsync(db, id, IndiaTime.Today(clock), ct)).Single(x => x.Id == rule.Id));
    }

    /// <summary>Stops a rule from today: sales before today still count. Safe to repeat.</summary>
    private static async Task<IResult> StopAsync(Guid id, Guid ruleId, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var rule = await db.ClaimRules.SingleOrDefaultAsync(r => r.Id == ruleId && r.SupplierId == id, ct);
        if (rule is null)
        {
            return TypedResults.NotFound();
        }

        rule.StoppedOn ??= IndiaTime.Today(clock);
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    /// <summary>
    /// What one sale would bring back from this company under its rules running that day: the owner's check of a
    /// rule before trusting it, and the same sum the bill hint will use.
    /// </summary>
    private static async Task<IResult> TryAsync(Guid id, ClaimTryRequest r, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var company = await db.Suppliers.AsNoTracking().SingleOrDefaultAsync(s => s.Id == id, ct);
        var product = await db.Products.AsNoTracking().Where(p => p.Id == r.ProductId).Select(p => new { p.Id, p.Name }).SingleOrDefaultAsync(ct);
        if (company is null || product is null)
        {
            return TypedResults.NotFound();
        }

        if (r.Rate is <= 0 or > Money.MaxAmount || r.Quantity is <= 0 or > Money.MaxQuantity)
        {
            return Invalid("Rate", "Enter the rate before GST and the quantity, above 0.");
        }

        var day = r.On ?? IndiaTime.Today(clock);
        var price = await db.SupplierItems.AsNoTracking().SingleOrDefaultAsync(s => s.SupplierId == id && s.ProductId == r.ProductId, ct);
        var companyItem = price is { HasClaimPrices: true } && (price.ClaimFrom is null || day >= price.ClaimFrom) && (price.ClaimTo is null || day <= price.ClaimTo);
        var margin = price?.MarginPercent ?? company.DefaultMarginPercent ?? 0;
        var results = new List<ClaimTryRule>();
        if (companyItem)
        {
            var rules = await db.ClaimRules.AsNoTracking().Where(x => x.SupplierId == id).ToListAsync(ct);
            foreach (var rule in rules.Where(x => x.AppliesOn(day) && (x.ProductIds.Length == 0 || x.ProductIds.Contains(r.ProductId))).OrderBy(x => x.CreatedAt))
            {
                if (ClaimMath.Apply(rule, r.Rate, r.Quantity, price!.Dp, price.ListPrice, margin) is { } result)
                {
                    results.Add(new ClaimTryRule(rule.Id, rule.Name, result));
                }
            }
        }

        return TypedResults.Ok(new ClaimTryResult(product.Id, product.Name, companyItem, price?.Dp, price?.ListPrice, margin, results, results.Sum(x => x.Result.Claim)));
    }
}
