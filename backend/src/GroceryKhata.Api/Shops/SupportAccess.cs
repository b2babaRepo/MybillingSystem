using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Shops;

/// <summary><see cref="Until"/>: the team may look until then; null: switched off.</summary>
public sealed record SupportAccessDto(DateTimeOffset? Until);

public sealed record SupportAccessRequest(int Hours);

public sealed record SupportBill(string BillNo, DateTimeOffset At, decimal Total);
public sealed record SupportItem(string Name, decimal SellingPrice, decimal Stock);
public sealed record SupportDue(string Name, string? Phone, decimal Balance);

/// <summary>A read-only look at the shop for helping its owner: recent bills, items, and the biggest dues (numbers hidden).</summary>
public sealed record SupportView(DateTimeOffset Until, int Customers, int Items, IReadOnlyList<SupportBill> Bills, IReadOnlyList<SupportItem> ItemList, IReadOnlyList<SupportDue> Dues);

/// <summary>
/// "Let support help me" (report: Accountable platform admin controls, step 7): the owner switches it on for 1 to 24
/// hours, and only then can the platform team open a read-only look at the shop's bills, items and dues. Each look is
/// in the admin log, so the owner sees it on their access page, and the owner can switch it off at any time. Nobody on
/// the team can sign in as the shop or change its data this way.
/// </summary>
public static class SupportAccess
{
    public static IEndpointRouteBuilder MapSupportAccess(this IEndpointRouteBuilder app)
    {
        var owner = app.MapGroup("/api/v1/shop/support-access").WithTags("Shop").RequireAuthorization(AppPolicies.ShopOwner);
        owner.MapGet("", async (ITenantContext tenant, AppDbContext db, TimeProvider clock, CancellationToken ct) =>
            TypedResults.Ok(new SupportAccessDto(Active(await db.Shops.AsNoTracking().Where(s => s.Id == tenant.ShopId).Select(s => s.SupportAccessUntil).SingleAsync(ct), clock))));
        owner.MapPost("", async (SupportAccessRequest request, ITenantContext tenant, AppDbContext db, TimeProvider clock, IServiceScopeFactory scopes, CancellationToken ct) =>
        {
            if (request.Hours is < 1 or > 24)
            {
                return Results.ValidationProblem(new Dictionary<string, string[]> { ["Hours"] = ["Pick 1 to 24 hours."] });
            }

            var until = clock.GetUtcNow().AddHours(request.Hours);
            await db.Shops.Where(s => s.Id == tenant.ShopId).ExecuteUpdateAsync(x => x.SetProperty(s => s.SupportAccessUntil, until).SetProperty(s => s.AccessAskedAt, (DateTimeOffset?)null), ct);
            // In the same chained log as the team's looks: who opened the door, and for how long.
            await PlatformActivityLog.RecordSecurityAsync(scopes, tenant.UserId, "OWNER support on", new { hours = request.Hours, until }, ct, tenant.ShopId, "owner");
            return Results.Ok(new SupportAccessDto(until));
        });
        owner.MapDelete("", async (ITenantContext tenant, AppDbContext db, IServiceScopeFactory scopes, CancellationToken ct) =>
        {
            await db.Shops.Where(s => s.Id == tenant.ShopId).ExecuteUpdateAsync(x => x.SetProperty(s => s.SupportAccessUntil, (DateTimeOffset?)null), ct);
            await PlatformActivityLog.RecordSecurityAsync(scopes, tenant.UserId, "OWNER support off", new { }, ct, tenant.ShopId, "owner");
            return TypedResults.NoContent();
        });

        app.MapGroup("/api/v1/platform").WithTags("Platform").RequireAuthorization(AppPolicies.PlatformSupport).RecordsActivity()
            .MapGet("/shops/{id:guid}/support-view", ViewAsync);
        return app;
    }

    internal static DateTimeOffset? Active(DateTimeOffset? until, TimeProvider clock) => until is { } u && u > clock.GetUtcNow() ? u : null;

    private static async Task<IResult> ViewAsync(Guid id, AppDbContext db, IServiceScopeFactory scopes, TimeProvider clock, CancellationToken ct)
    {
        var until = Active(await db.Shops.AsNoTracking().Where(s => s.Id == id).Select(s => s.SupportAccessUntil).SingleOrDefaultAsync(ct), clock);
        if (until is null)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status403Forbidden, title: "The owner hasn't switched on support access.",
                detail: "Ask the owner to switch on \"Let support help me\" in Settings.", extensions: new Dictionary<string, object?> { ["code"] = "support.not_granted" });
        }

        // The shop's own rows, read as that shop so row-level security still applies.
        await using var scope = scopes.CreateAsyncScope();
        scope.ServiceProvider.GetRequiredService<TenantContext>().SetShop(id);
        var shopDb = scope.ServiceProvider.GetRequiredService<AppDbContext>();
        var bills = (await shopDb.Bills.AsNoTracking().OrderByDescending(b => b.CreatedAt).Take(20)
                .Select(b => new { b.Prefix, b.FinancialYear, b.Number, b.CreatedAt, b.Total }).ToListAsync(ct))
            .Select(b => new SupportBill(Ledger.Bill.No(b.Prefix, b.FinancialYear, b.Number), b.CreatedAt, b.Total)).ToList();
        var items = await shopDb.Products.AsNoTracking().Where(p => p.IsActive).OrderBy(p => p.Name).Take(50)
            .Select(p => new SupportItem(p.Name, p.SellingPrice, p.Stock)).ToListAsync(ct);
        var dues = (await shopDb.Customers.AsNoTracking().Where(c => c.Balance > 0).OrderByDescending(c => c.Balance).Take(20)
                .Select(c => new { c.Name, c.Phone, c.Balance }).ToListAsync(ct))
            .Select(c => new SupportDue(c.Name, Masking.Phone(c.Phone), c.Balance)).ToList();
        return TypedResults.Ok(new SupportView(until.Value, await shopDb.Customers.CountAsync(ct), await shopDb.Products.CountAsync(p => p.IsActive, ct), bills, items, dues));
    }
}
