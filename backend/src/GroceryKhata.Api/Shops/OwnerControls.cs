using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Shops;

/// <summary>One place the person is signed in (a phone or a browser). <see cref="Current"/>: this one.</summary>
public sealed record DeviceDto(Guid Id, DateTimeOffset SignedInAt, DateTimeOffset LastUsedAt, bool PinOnly, bool Current);

/// <summary>The team asking to look at the shop (report C8), waiting for the owner's answer.</summary>
public sealed record AccessAskDto(string Admin, string Reason, DateTimeOffset At, DateTimeOffset ExpiresAt);

public sealed record AccessAskRequest(string? Reason);

/// <summary>"export" (send me all my data) or "delete" (delete my shop's data).</summary>
public sealed record DataRequest(string? Kind);

/// <summary>
/// The owner's controls (report C7–C9): their signed-in devices with "log out everywhere"; the team asking for support
/// access, which only the owner can grant (no standing access); and data requests, a case due in 30 days.
/// </summary>
public static class OwnerControls
{
    public const int AskHours = 24;

    public static IEndpointRouteBuilder MapOwnerControls(this IEndpointRouteBuilder app)
    {
        // Devices: any signed-in person, for their own account.
        var devices = app.MapGroup("/api/v1/profile/devices").WithTags("Sign-in").RequireAuthorization(AppPolicies.AnySession);
        devices.MapGet("", DevicesAsync);
        devices.MapDelete("/{deviceId:guid}", SignOutDeviceAsync);
        devices.MapPost("/sign-out-all", SignOutAllAsync);

        // The team asks; the owner answers through the support-access switch (granting clears the ask).
        app.MapGroup("/api/v1/platform/shops/{id:guid}").WithTags("Platform").RequireAuthorization(AppPolicies.PlatformSupport).RecordsActivity()
            .MapPost("/access-request", AskAsync);
        var owner = app.MapGroup("/api/v1/shop").WithTags("Shop").RequireAuthorization(AppPolicies.ShopOwner);
        owner.MapGet("/access-request", OwnerSeesAskAsync);
        owner.MapDelete("/access-request", async (ITenantContext tenant, AppDbContext db, IServiceScopeFactory scopes, CancellationToken ct) =>
        {
            await db.Shops.Where(s => s.Id == tenant.ShopId).ExecuteUpdateAsync(x => x.SetProperty(s => s.AccessAskedAt, (DateTimeOffset?)null), ct);
            await PlatformActivityLog.RecordSecurityAsync(scopes, tenant.UserId, "OWNER declined access", new { }, ct, tenant.ShopId, "owner");
            return TypedResults.NoContent();
        });
        owner.MapPost("/requests/data", DataRequestAsync);
        return app;
    }

    private static Guid? CurrentSession(ClaimsPrincipal user) => Guid.TryParse(user.FindFirst(AppClaims.Session)?.Value, out var sid) ? sid : null;

    private static async Task<IReadOnlyList<DeviceDto>> DevicesAsync(ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var me = user.UserId()!.Value;
        var now = clock.GetUtcNow();
        var live = await db.RefreshTokens.AsNoTracking().Where(t => t.UserId == me && t.RevokedAt == null && t.ExpiresAt > now)
            .Select(t => new { t.Id, t.CreatedAt, t.UpdatedAt, t.PinOnly }).ToListAsync(ct);
        // The token this request came from may since have been refreshed: the newest live one stands for this device.
        var current = CurrentSession(user);
        return live.OrderByDescending(t => t.UpdatedAt)
            .Select(t => new DeviceDto(t.Id, t.CreatedAt, t.UpdatedAt, t.PinOnly, t.Id == current)).ToList();
    }

    private static async Task<IResult> SignOutDeviceAsync(Guid deviceId, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var me = user.UserId()!.Value;
        var done = await db.RefreshTokens.Where(t => t.Id == deviceId && t.UserId == me && t.RevokedAt == null)
            .ExecuteUpdateAsync(x => x.SetProperty(t => t.RevokedAt, clock.GetUtcNow()), ct);
        return done > 0 ? TypedResults.NoContent() : TypedResults.NotFound();
    }

    /// <summary>Every device signs in again, this one too (a lost phone, a helper who left with the password).</summary>
    private static async Task<IResult> SignOutAllAsync(ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var me = user.UserId()!.Value;
        await db.RefreshTokens.Where(t => t.UserId == me && t.RevokedAt == null).ExecuteUpdateAsync(x => x.SetProperty(t => t.RevokedAt, clock.GetUtcNow()), ct);
        return TypedResults.NoContent();
    }

    /// <summary>The team asks to look (C8): the owner sees who and why, and answers by switching support access on, or declining.</summary>
    private static async Task<IResult> AskAsync(Guid id, AccessAskRequest request, ClaimsPrincipal admin, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var reason = request.Reason?.Trim();
        if (reason is not { Length: >= 5 and <= 200 })
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Reason"] = ["Tell the owner why you need to look (5 to 200 letters)."] });
        }

        var now = clock.GetUtcNow();
        var done = await db.Shops.Where(s => s.Id == id).ExecuteUpdateAsync(x => x
            .SetProperty(s => s.AccessAskedAt, now).SetProperty(s => s.AccessAskedBy, admin.UserId()).SetProperty(s => s.AccessAskReason, reason), ct);
        return done > 0 ? TypedResults.NoContent() : TypedResults.NotFound();
    }

    private static async Task<IResult> OwnerSeesAskAsync(ITenantContext tenant, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var since = clock.GetUtcNow().AddHours(-AskHours);
        var ask = await (from s in db.Shops.AsNoTracking()
                         where s.Id == tenant.ShopId && s.AccessAskedAt != null && s.AccessAskedAt > since
                         join u in db.Users.AsNoTracking() on s.AccessAskedBy equals (Guid?)u.Id
                         select new AccessAskDto(u.FullName, s.AccessAskReason!, s.AccessAskedAt!.Value, s.AccessAskedAt.Value.AddHours(AskHours)))
            .FirstOrDefaultAsync(ct);
        return ask is null ? TypedResults.NoContent() : TypedResults.Ok(ask);
    }

    /// <summary>A copy of all the shop's data, or deleting it (C9): a case due in 30 days, which a legal hold can stop.</summary>
    private static async Task<IResult> DataRequestAsync(DataRequest request, ITenantContext tenant, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (request.Kind is not ("export" or "delete"))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Kind"] = ["Ask for a copy (export) or deletion (delete)."] });
        }

        var title = request.Kind == "export" ? "Owner asks for a copy of all the shop's data" : "Owner asks to delete the shop's data";
        if (await db.SupportCases.AnyAsync(c => c.ShopId == tenant.ShopId && c.Type == "data_request" && c.Status != "done" && c.Title == title, ct))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "This request is already with the team.");
        }

        var item = new SupportCase { Type = "data_request", ShopId = tenant.ShopId, Title = title, CreatedBy = tenant.UserId, DueAt = clock.GetUtcNow().AddDays(30) };
        db.SupportCases.Add(item);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new { number = Cases.Format(item.Number) });
    }
}
