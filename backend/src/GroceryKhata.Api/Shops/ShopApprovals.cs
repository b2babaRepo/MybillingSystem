using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Shops;

public enum ShopApprovalStatus
{
    Waiting,
    Approved,
    Rejected,
    Used,
}

/// <summary>
/// A helper's request for something the owner has stopped them doing (cancel a bill, change a price, give udhaar…),
/// sent to the owner when the owner isn't at the counter. The owner approves or rejects it in the app; once approved
/// the helper runs it once, exactly as asked (same request, same data). The supervisor PIN covers approval in person.
/// </summary>
public sealed class ShopApproval : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid RequestedBy { get; set; }

    /// <summary>The limit it ran into (Identity.StaffLimits).</summary>
    public required string Limit { get; set; }

    public required string Method { get; set; }

    public required string Path { get; set; }

    public string? Body { get; set; }

    public required string BodyHash { get; set; }

    /// <summary>What the helper wrote: why it's needed.</summary>
    public string? Reason { get; set; }

    public ShopApprovalStatus Status { get; set; }

    public Guid? DecidedBy { get; set; }

    public DateTimeOffset? DecidedAt { get; set; }

    public DateTimeOffset? UsedAt { get; set; }
}

public sealed record ShopApprovalDto(Guid Id, string Limit, string Method, string Path, string? Body, string? Reason, ShopApprovalStatus Status,
    DateTimeOffset At, Guid RequestedBy, string? RequestedByName, string? DecidedByName, DateTimeOffset? DecidedAt);

public static class ShopApprovals
{
    /// <summary>Sent with a stopped request: send it to the owner instead (the value is the helper's reason, URL-encoded).</summary>
    public const string AskHeader = "X-Ask-Owner";

    /// <summary>Sent with the same request again, once the owner approved it: the approval's id.</summary>
    public const string ApprovedHeader = "X-Shop-Approval";

    /// <summary>Approved requests must be used within this time.</summary>
    public static readonly TimeSpan Valid = TimeSpan.FromHours(24);

    public static IEndpointRouteBuilder MapShopApprovals(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/shop/approvals").WithTags("Shop").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("", ListAsync);
        group.MapPost("/{id:guid}/approve", (Guid id, ClaimsPrincipal u, AppDbContext db, TimeProvider c, CancellationToken ct) => DecideAsync(id, true, u, db, c, ct)).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPost("/{id:guid}/reject", (Guid id, ClaimsPrincipal u, AppDbContext db, TimeProvider c, CancellationToken ct) => DecideAsync(id, false, u, db, c, ct)).RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    public static string Hash(string? body) => Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(body ?? "")));

    /// <summary>
    /// Called by the tenant middleware for a request a helper's limit stops. Returns true when it may go ahead (an
    /// approved request sent again unchanged), else writes the answer: the request sent to the owner (202), or the refusal.
    /// </summary>
    internal static async Task<bool> GateAsync(HttpContext http, AppDbContext db, Guid userId, string limit, CancellationToken ct)
    {
        var approvedId = http.Request.Headers[ApprovedHeader].ToString();
        var asking = http.Request.Headers.ContainsKey(AskHeader);
        if (approvedId.Length == 0 && !asking)
        {
            return false;
        }

        http.Request.EnableBuffering();
        string body;
        using (var reader = new StreamReader(http.Request.Body, Encoding.UTF8, leaveOpen: true))
        {
            body = await reader.ReadToEndAsync(ct);
        }

        http.Request.Body.Position = 0;
        var path = http.Request.Path.Value ?? "";
        var now = http.RequestServices.GetRequiredService<TimeProvider>().GetUtcNow();
        if (Guid.TryParse(approvedId, out var id))
        {
            var approval = await db.ShopApprovals.SingleOrDefaultAsync(a => a.Id == id, ct);
            var problem = approval is null ? "No such request."
                : approval.RequestedBy != userId ? "Only the helper who asked can use it."
                : approval.Status == ShopApprovalStatus.Used ? "It has already been used."
                : approval.Status != ShopApprovalStatus.Approved ? "The owner hasn't approved it."
                : approval.DecidedAt < now - Valid ? "The approval has run out. Ask again."
                : approval.Method != http.Request.Method || approval.Path != path || approval.BodyHash != Hash(body) ? "It must be sent exactly as it was asked."
                : null;
            if (problem is not null)
            {
                await Results.Problem(statusCode: StatusCodes.Status409Conflict, title: problem, extensions: new Dictionary<string, object?> { ["code"] = "shop.approval_not_ready" }).ExecuteAsync(http);
                return false;
            }

            (approval!.Status, approval.UsedAt) = (ShopApprovalStatus.Used, now);
            await db.SaveChangesAsync(ct);
            return true;
        }

        var reason = Uri.UnescapeDataString(http.Request.Headers[AskHeader].ToString()).Trim();
        var asked = new ShopApproval
        {
            RequestedBy = userId, Limit = limit, Method = http.Request.Method, Path = path, Body = body.Length is > 0 and <= 20_000 ? body : null, BodyHash = Hash(body),
            Reason = reason.Length == 0 ? null : reason[..Math.Min(reason.Length, 200)], Status = ShopApprovalStatus.Waiting,
        };
        db.ShopApprovals.Add(asked);
        await db.SaveChangesAsync(ct);
        await Results.Json(new { code = "shop.asked", approvalId = asked.Id, title = "Sent to the owner. You can do it once they approve." }, statusCode: StatusCodes.Status202Accepted).ExecuteAsync(http);
        return false;
    }

    /// <summary>The owner sees what's waiting (and the last few decided); a helper sees their own.</summary>
    private static async Task<IReadOnlyList<ShopApprovalDto>> ListAsync(ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var me = user.UserId()!.Value;
        var owner = user.HasClaim(AppClaims.Role, RoleNames.ToName(ShopRole.Owner));
        var since = clock.GetUtcNow().AddDays(-7);
        var rows = await db.ShopApprovals.AsNoTracking()
            .Where(a => (owner || a.RequestedBy == me) && (a.Status == ShopApprovalStatus.Waiting || a.CreatedAt > since))
            .OrderByDescending(a => a.CreatedAt).Take(50).ToListAsync(ct);
        var ids = rows.Select(r => r.RequestedBy).Concat(rows.Where(r => r.DecidedBy != null).Select(r => r.DecidedBy!.Value)).Distinct().ToList();
        var names = await db.Users.AsNoTracking().Where(u => ids.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.FullName, ct);
        return rows.Select(a => new ShopApprovalDto(a.Id, a.Limit, a.Method, a.Path, a.Body, a.Reason, a.Status, a.CreatedAt, a.RequestedBy, names.GetValueOrDefault(a.RequestedBy),
            a.DecidedBy is { } d ? names.GetValueOrDefault(d) : null, a.DecidedAt)).ToList();
    }

    private static async Task<IResult> DecideAsync(Guid id, bool approve, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var approval = await db.ShopApprovals.SingleOrDefaultAsync(a => a.Id == id, ct);
        if (approval is null) return TypedResults.NotFound();
        if (approval.Status != ShopApprovalStatus.Waiting) return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "Already decided.");
        (approval.Status, approval.DecidedBy, approval.DecidedAt) = (approve ? ShopApprovalStatus.Approved : ShopApprovalStatus.Rejected, user.UserId(), clock.GetUtcNow());
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }
}
