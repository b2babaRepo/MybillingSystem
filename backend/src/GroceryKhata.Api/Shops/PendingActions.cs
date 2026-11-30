using System.Security.Claims;
using System.Text.Json;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Shops;

/// <summary>
/// A risky admin action waiting before it runs (report: Platform admin gaps and AI features, B8): money going out,
/// free plans, removing accounts, admin and role changes, and edits that reach every shop. With three or more admins
/// (and another super admin) a second super admin must approve; with fewer, it waits 24 hours and any admin can cancel.
/// Then the admin who asked sends it again with <see cref="PendingActions.Header"/>, and it runs exactly as asked.
/// </summary>
public sealed class PendingAdminAction : Entity
{
    public Guid RequestedBy { get; set; }

    /// <summary>"POST /payments/{id:guid}/refund".</summary>
    [System.ComponentModel.DataAnnotations.MaxLength(160)]
    public required string Action { get; set; }

    /// <summary>The real path asked for, ids filled in: the run must use the same one.</summary>
    [System.ComponentModel.DataAnnotations.MaxLength(400)]
    public required string Path { get; set; }

    [System.ComponentModel.DataAnnotations.MaxLength(10)]
    public required string Method { get; set; }

    /// <summary>What was sent, as JSON, to send again and to check the run sends the same.</summary>
    public string? Body { get; set; }

    public Guid? ShopId { get; set; }

    [System.ComponentModel.DataAnnotations.MaxLength(30)]
    public string? Reason { get; set; }

    [System.ComponentModel.DataAnnotations.MaxLength(300)]
    public string? ReasonNote { get; set; }

    /// <summary>"approval" (a second super admin) or "delay" (24 hours).</summary>
    [System.ComponentModel.DataAnnotations.MaxLength(10)]
    public required string Mode { get; set; }

    /// <summary>Delay: may run from then.</summary>
    public DateTimeOffset? ReadyAt { get; set; }

    public Guid? ApprovedBy { get; set; }
    public DateTimeOffset? ApprovedAt { get; set; }
    public Guid? CancelledBy { get; set; }
    public DateTimeOffset? CancelledAt { get; set; }
    public DateTimeOffset? UsedAt { get; set; }
}

public sealed record PendingActionDto(Guid Id, DateTimeOffset At, Guid RequestedBy, string RequestedByName, string Action, string Method, string Path, string? Body,
    Guid? ShopId, string? Reason, string? ReasonNote, string Mode, DateTimeOffset? ReadyAt, string? ApprovedByName, string Status);

public static class PendingActions
{
    public const string Header = "X-Approved-Request";
    public const int DelayHours = 24;

    /// <summary>The routes that wait (method + pattern under /api/v1/platform).</summary>
    public static readonly HashSet<string> Risky =
    [
        "POST /payments/{id:guid}/refund",
        "POST /shops/{id:guid}/complimentary",
        "DELETE /users/{id:guid}",
        "POST /admins", "PUT /admins/{userId:guid}", "DELETE /admins/{userId:guid}", "POST /admins/{userId:guid}/reset-two-step",
        "POST /roles", "PUT /roles/{id:guid}", "DELETE /roles/{id:guid}",
        "PUT /plans/{code}", "POST /plans/{code}/active",
        "POST /master-items/import",
        "PUT /menu/{trade}/{key}", "DELETE /menu/{trade}/{key}",
    ];

    public static IEndpointRouteBuilder MapPendingActions(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/platform/pending").WithTags("Platform").RequireAuthorization(AppPolicies.PlatformAdmin);
        group.MapGet("", ListAsync);
        group.MapPost("/{id:guid}/approve", ApproveAsync).RequireAuthorization(AppPolicies.PlatformSuper);
        group.MapPost("/{id:guid}/cancel", CancelAsync);
        return app;
    }

    /// <summary>
    /// Called by the admin-log filter for a risky route. Null: go ahead (approved and unused, or waits are off).
    /// Otherwise the answer to send instead: 202 "held", or a refusal.
    /// </summary>
    internal static async Task<IResult?> GateAsync(HttpContext http, Guid adminId, string action, string? body, Guid? shopId, string? reason, string? note)
    {
        if (!http.RequestServices.GetRequiredService<Microsoft.Extensions.Options.IOptions<AuthOptions>>().Value.AdminApprovals)
        {
            return null;
        }

        var db = http.RequestServices.GetRequiredService<AppDbContext>();
        var now = http.RequestServices.GetRequiredService<TimeProvider>().GetUtcNow();
        var path = http.Request.Path.Value ?? "";
        if (Guid.TryParse(http.Request.Headers[Header].ToString(), out var approvedId))
        {
            var pending = await db.PendingAdminActions.SingleOrDefaultAsync(p => p.Id == approvedId, http.RequestAborted);
            var problem = pending is null ? "No such waiting request."
                : pending.RequestedBy != adminId ? "Only the admin who asked can run it."
                : pending.UsedAt is not null ? "It has already run."
                : pending.CancelledAt is not null ? "It was cancelled."
                : pending.Method != http.Request.Method || pending.Path != path || pending.Body != body ? "It must be sent exactly as it was asked."
                : pending.Mode == "approval" && pending.ApprovedAt is null ? "It is still waiting for a second admin to approve."
                : pending.Mode == "delay" && pending.ReadyAt > now ? $"It can run after {pending.ReadyAt:dd MMM HH:mm} UTC."
                : null;
            if (problem is not null)
            {
                return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: problem, extensions: new Dictionary<string, object?> { ["code"] = "admin.pending_not_ready" });
            }

            pending!.UsedAt = now;
            await db.SaveChangesAsync(http.RequestAborted);
            return null;
        }

        // How many people could check it: another super admin among three or more admins, else wait a day.
        var admins = await db.PlatformAdmins.CountAsync(http.RequestAborted);
        var otherSupers = await db.PlatformAdmins.CountAsync(a => a.UserId != adminId && a.Role == AdminRole.Super, http.RequestAborted);
        var approval = admins >= 3 && otherSupers >= 1;
        var held = new PendingAdminAction
        {
            RequestedBy = adminId, Action = action, Path = path, Method = http.Request.Method, Body = body, ShopId = shopId,
            Reason = reason, ReasonNote = note, Mode = approval ? "approval" : "delay", ReadyAt = approval ? null : now.AddHours(DelayHours),
        };
        db.PendingAdminActions.Add(held);
        await db.SaveChangesAsync(http.RequestAborted);
        await PlatformActivityLog.RecordSecurityAsync(http.RequestServices.GetRequiredService<IServiceScopeFactory>(), adminId, $"HELD {action}",
            new { pending = held.Id, mode = held.Mode, readyAt = held.ReadyAt }, http.RequestAborted, shopId, "held");
        return TypedResults.Json(new { code = "admin.held", pendingId = held.Id, mode = held.Mode, readyAt = held.ReadyAt,
            title = approval ? "Sent to another super admin to approve." : $"This waits {DelayHours} hours before it can run; any admin can cancel it." },
            statusCode: StatusCodes.Status202Accepted);
    }

    private static async Task<IReadOnlyList<PendingActionDto>> ListAsync(AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var since = clock.GetUtcNow().AddDays(-14);
        var rows = await (from p in db.PendingAdminActions.AsNoTracking()
                          where p.CreatedAt > since
                          join u in db.Users.AsNoTracking() on p.RequestedBy equals u.Id
                          join a in db.Users.AsNoTracking() on p.ApprovedBy equals (Guid?)a.Id into approvers
                          from a in approvers.DefaultIfEmpty()
                          orderby p.CreatedAt descending
                          select new { p, Name = u.FullName, Approver = a == null ? null : a.FullName }).Take(100).ToListAsync(ct);
        var now = clock.GetUtcNow();
        return rows.Select(r => new PendingActionDto(r.p.Id, r.p.CreatedAt, r.p.RequestedBy, r.Name, r.p.Action, r.p.Method, r.p.Path, r.p.Body, r.p.ShopId,
            r.p.Reason, r.p.ReasonNote, r.p.Mode, r.p.ReadyAt, r.Approver,
            r.p.UsedAt is not null ? "done" : r.p.CancelledAt is not null ? "cancelled"
            : (r.p.Mode == "approval" ? r.p.ApprovedAt is not null : r.p.ReadyAt <= now) ? "ready" : "waiting")).ToList();
    }

    /// <summary>A second super admin says yes. Never the one who asked.</summary>
    private static async Task<IResult> ApproveAsync(Guid id, ClaimsPrincipal admin, AppDbContext db, TimeProvider clock, IServiceScopeFactory scopes, CancellationToken ct)
    {
        var me = admin.UserId()!.Value;
        var pending = await db.PendingAdminActions.SingleOrDefaultAsync(p => p.Id == id, ct);
        if (pending is null) return TypedResults.NotFound();
        if (pending.RequestedBy == me) return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "You can't approve your own request.");
        if (pending.Mode != "approval" || pending.ApprovedAt is not null || pending.CancelledAt is not null || pending.UsedAt is not null)
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "This request isn't waiting for approval.");

        (pending.ApprovedBy, pending.ApprovedAt) = (me, clock.GetUtcNow());
        await db.SaveChangesAsync(ct);
        await PlatformActivityLog.RecordSecurityAsync(scopes, me, $"APPROVED {pending.Action}", new { pending = id, requestedBy = pending.RequestedBy }, ct, pending.ShopId, "approved");
        return TypedResults.NoContent();
    }

    /// <summary>Any admin can stop a waiting request (that is the point of the wait).</summary>
    private static async Task<IResult> CancelAsync(Guid id, ClaimsPrincipal admin, AppDbContext db, TimeProvider clock, IServiceScopeFactory scopes, CancellationToken ct)
    {
        var me = admin.UserId()!.Value;
        var pending = await db.PendingAdminActions.SingleOrDefaultAsync(p => p.Id == id, ct);
        if (pending is null) return TypedResults.NotFound();
        if (pending.UsedAt is not null || pending.CancelledAt is not null)
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "This request has already run or been cancelled.");

        (pending.CancelledBy, pending.CancelledAt) = (me, clock.GetUtcNow());
        await db.SaveChangesAsync(ct);
        await PlatformActivityLog.RecordSecurityAsync(scopes, me, $"CANCELLED {pending.Action}", new { pending = id, requestedBy = pending.RequestedBy }, ct, pending.ShopId, "cancelled");
        return TypedResults.NoContent();
    }
}
