using GroceryKhata.Api.Common;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Billing;

/// <summary>One shop's AI reads in one month (India time). Platform data, like the plans: not under the shop's RLS.</summary>
public sealed class AiUsageMonth
{
    public Guid ShopId { get; set; }

    /// <summary>202612 for December 2026.</summary>
    public int Month { get; set; }

    public int Calls { get; set; }
}

/// <summary>The shop's AI allowance this month, for its plan screen and the AI buttons.</summary>
public sealed record AiUsageView(int Allowance, int Used, int Left, DateTimeOffset? Until, bool OnTrial, PlanDto? AddOn);

/// <summary>
/// The AI add-on: every AI feature a shop uses (reading bills, labels and slips, voice and photo billing, questions)
/// is sold separately from the plans, per shop, with a monthly number of AI reads. It is a plan row marked
/// <see cref="Plan.IsAddOn"/>, so its prices, offers, UPI claims, payments, invoices and refunds use the same machinery
/// as plans; paying for it moves <see cref="Subscription.AiPaidUntil"/>, never the shop's plan.
/// </summary>
public static class AiAddOn
{
    public const string Code = "ai";

    /// <summary>₹99 a month or ₹999 a year for 300 AI reads a month: Claude costs a few paise to about a rupee a read.</summary>
    public static Plan DefaultPlan() => new()
    {
        Code = Code, Name = "AI assistant", SortOrder = 90, PriceMonthly = 99, PriceYear1 = 999, PriceYear3 = 2499, IsAddOn = true,
        FeatureKeys = [Features.Ai, Features.BillPhoto], AiCallsPerMonth = 300, MaxStaff = 0, MaxOwners = 1,
    };

    public static int MonthOf(DateTimeOffset now)
    {
        var india = now.ToOffset(TimeSpan.FromHours(5.5));
        return india.Year * 100 + india.Month;
    }

    public static IEndpointRouteBuilder MapAiAddOn(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/ai/usage", UsageAsync).WithTags("Subscription").RequireAuthorization(Identity.AppPolicies.ShopMember);
        return app;
    }

    private static async Task<AiUsageView> UsageAsync(AppDbContext db, ITenantContext tenant, Entitlements entitlements, TimeProvider clock, CancellationToken ct)
    {
        var e = await entitlements.ForShopAsync(tenant.ShopId, ct);
        var month = MonthOf(clock.GetUtcNow());
        var used = await db.AiUsageMonths.AsNoTracking().Where(u => u.ShopId == tenant.ShopId && u.Month == month).Select(u => u.Calls).SingleOrDefaultAsync(ct);
        var addOn = await db.Plans.AsNoTracking().Where(p => p.Code == Code && p.IsActive).SingleOrDefaultAsync(ct);
        return new AiUsageView(e.AiCallsPerMonth, used, Math.Max(0, e.AiCallsPerMonth - used), e.AiUntil, e.Status == SubscriptionStatus.Trial && e.AiUntil == e.EndsAt,
            addOn is null ? null : new PlanDto(addOn.Code, addOn.Name, addOn.PriceMonthly, addOn.PriceYear1, addOn.PriceYear3, addOn.PriceYear5, addOn.FeatureKeys,
                null, 0, 0, true, 0, 1, addOn.AiCallsPerMonth));
    }

    /// <summary>One statement, so two reads at once can't both take the last of the month's allowance.</summary>
    public static async Task<bool> TryTakeAsync(AppDbContext db, Guid shopId, int month, int limit, CancellationToken ct) =>
        limit > 0 && (await db.Database.SqlQuery<int>($"""
            INSERT INTO ai_usage_months (shop_id, month, calls) VALUES ({shopId}, {month}, 1)
            ON CONFLICT (shop_id, month) DO UPDATE SET calls = ai_usage_months.calls + 1 WHERE ai_usage_months.calls < {limit}
            RETURNING calls AS "Value"
            """).ToListAsync(ct)).Count > 0;

    /// <summary>Gives a read back when the AI failed on our side, so a shop never pays for an error.</summary>
    public static Task GiveBackAsync(AppDbContext db, Guid shopId, int month, CancellationToken ct) =>
        db.AiUsageMonths.Where(u => u.ShopId == shopId && u.Month == month && u.Calls > 0)
            .ExecuteUpdateAsync(u => u.SetProperty(x => x.Calls, x => x.Calls - 1), ct);

    /// <summary>
    /// An AI endpoint: the shop needs the AI add-on (or its trial) with reads left this month. Each request takes one
    /// read; it is given back when the request fails on our side (5xx), so errors cost nothing. Answered with 402 and
    /// what to buy, for the app to open the add-on.
    /// </summary>
    public static TBuilder RequireAi<TBuilder>(this TBuilder builder)
        where TBuilder : IEndpointConventionBuilder =>
        builder.AddEndpointFilter(async (context, next) =>
        {
            var services = context.HttpContext.RequestServices;
            var tenant = services.GetRequiredService<ITenantContext>();
            if (!tenant.HasShop)
            {
                return await next(context);
            }

            var ct = context.HttpContext.RequestAborted;
            var db = services.GetRequiredService<AppDbContext>();
            if (await db.Shops.AsNoTracking().AnyAsync(s => s.Id == tenant.ShopId && s.AiOffAt != null, ct))
            {
                return TypedResults.Problem(statusCode: StatusCodes.Status403Forbidden, title: "AI is switched off for this shop.",
                    detail: "The owner can switch it on again in Settings → AI and privacy.", extensions: new Dictionary<string, object?> { ["aiOff"] = true });
            }

            var entitlement = await services.GetRequiredService<Entitlements>().ForShopAsync(tenant.ShopId, ct);
            if (entitlement.AiCallsPerMonth <= 0)
            {
                return await NeedsAddOnAsync(db, "The AI assistant is an add-on.", "Open My plan to add it: it reads bills, labels, lists and voice for you.", ct);
            }

            var month = MonthOf(services.GetRequiredService<TimeProvider>().GetUtcNow());
            if (!await TryTakeAsync(db, tenant.ShopId, month, entitlement.AiCallsPerMonth, ct))
            {
                return await NeedsAddOnAsync(db, $"This month's {entitlement.AiCallsPerMonth} AI reads are used up.",
                    "They start again on the 1st. Type the details for now, or ask us for a bigger AI pack.", ct);
            }

            try
            {
                var result = await next(context);
                if (result is IStatusCodeHttpResult { StatusCode: >= 500 })
                {
                    await GiveBackAsync(db, tenant.ShopId, month, CancellationToken.None);
                }

                return result;
            }
            catch
            {
                await GiveBackAsync(db, tenant.ShopId, month, CancellationToken.None);
                throw;
            }
        });

    private static async Task<IResult> NeedsAddOnAsync(AppDbContext db, string title, string detail, CancellationToken ct)
    {
        var addOn = await db.Plans.AsNoTracking().Where(p => p.Code == Code && p.IsActive).Select(p => new { p.Name, p.PriceMonthly, p.PriceYear1 }).SingleOrDefaultAsync(ct);
        return TypedResults.Problem(statusCode: StatusCodes.Status402PaymentRequired, title: title, detail: detail,
            extensions: new Dictionary<string, object?> { ["feature"] = Features.Ai, ["addOn"] = Code, ["plan"] = addOn?.Name, ["priceMonthly"] = addOn?.PriceMonthly, ["priceYear"] = addOn?.PriceYear1 });
    }
}
