using GroceryKhata.Api.Common;
using GroceryKhata.Api.Persistence;
using GroceryKhata.Api.Planner;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Billing;

public sealed record AiPerson(string Name, string Role, DateTimeOffset? ConsentedAt);

public sealed record ShopAiPrivacyView(bool Off, DateTimeOffset? OffAt, int KeepDays, int UsedThisMonth, int Allowance, IReadOnlyList<AiPerson> People);

public sealed record ShopAiSwitch(bool Off);

/// <summary>
/// The owner's one view of AI in the shop (DPDP: notice and control): who in the shop agreed to AI and when, how
/// long AI records are kept, this month's use, and one switch that stops all AI for the shop. Which company gets
/// what is fixed text on the screen.
/// </summary>
public static class ShopAiPrivacy
{
    public static IEndpointRouteBuilder MapShopAiPrivacy(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/shop/ai-privacy", ViewAsync).WithTags("Shops").RequireAuthorization(Identity.AppPolicies.ShopOwner);
        app.MapPut("/api/v1/shop/ai-privacy", SwitchAsync).WithTags("Shops").RequireAuthorization(Identity.AppPolicies.ShopOwner);
        return app;
    }

    private static async Task<IResult> ViewAsync(AppDbContext db, ITenantContext tenant, Entitlements entitlements, IConfiguration configuration, TimeProvider clock, CancellationToken ct)
    {
        var offAt = await db.Shops.AsNoTracking().Where(s => s.Id == tenant.ShopId).Select(s => s.AiOffAt).SingleAsync(ct);
        var people = await (from m in db.Memberships.AsNoTracking()
                            join u in db.Users.AsNoTracking() on m.UserId equals u.Id
                            where m.ShopId == tenant.ShopId && m.IsActive
                            orderby m.Role, u.FullName
                            select new AiPerson(u.FullName, m.Role.ToString(), u.AiConsentAt)).ToListAsync(ct);
        var month = AiAddOn.MonthOf(clock.GetUtcNow());
        var used = await db.AiUsageMonths.AsNoTracking().Where(u => u.ShopId == tenant.ShopId && u.Month == month).Select(u => u.Calls).SingleOrDefaultAsync(ct);
        var allowance = (await entitlements.ForShopAsync(tenant.ShopId, ct)).AiCallsPerMonth;
        return TypedResults.Ok(new ShopAiPrivacyView(offAt != null, offAt, AiPrivacy.KeepDays(configuration), used, allowance, people));
    }

    private static async Task<IResult> SwitchAsync(ShopAiSwitch request, AppDbContext db, ITenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        DateTimeOffset? at = request.Off ? clock.GetUtcNow() : null;
        await db.Shops.Where(s => s.Id == tenant.ShopId && (s.AiOffAt == null) == request.Off).ExecuteUpdateAsync(s => s.SetProperty(x => x.AiOffAt, at), ct);
        return TypedResults.NoContent();
    }
}
