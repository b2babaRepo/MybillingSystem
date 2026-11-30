using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Shops;

public sealed record AdminReviewRow(Guid AdminUserId, string Name, string Role, bool CodeSetUp, DateTimeOffset? LastActive,
    int Changes, int Reads, int NumberLooks, int AtNight, int Failed, int Held);

public sealed record AdminReview(string Month, IReadOnlyList<AdminReviewRow> Admins, int CustomRoles, DateTimeOffset? LastReviewedAt, string? LastReviewedBy, long LogRows);

/// <summary>
/// Someone watching (report B9). Alerts: every admin with a verified email hears at once about a change made at night
/// (10 pm to 7 am India time), a burst of number looks, admin and role changes, code resets and lockouts, recovery
/// codes and settings-file admins. Review: a month's summary per admin, and "reviewed" recorded in the chained log.
/// </summary>
public static class AdminAlerts
{
    public const int BurstLooks = 10;

    /// <summary>Checks one new admin-log row against the alert rules; emails every admin when one matches. Never fails the action.</summary>
    internal static async Task CheckAsync(IServiceProvider services, PlatformActivity row)
    {
        try
        {
            var db = services.GetRequiredService<AppDbContext>();
            var clock = services.GetRequiredService<TimeProvider>();
            var now = clock.GetUtcNow();
            var india = now.ToOffset(IndiaTime.Offset);
            string? why = null;

            if (row.Action.StartsWith("DEPLOY ", StringComparison.Ordinal))
            {
                why = $"New release running: {row.Action[7..]}.";
            }
            else if (row.Action.StartsWith("TWO-STEP", StringComparison.Ordinal) && row.Action != "TWO-STEP set up" || row.Action.StartsWith("CONFIG", StringComparison.Ordinal))
            {
                why = $"Security event: {row.Action}.";
            }
            else if (row.Outcome is null && (row.Action.Contains("/admins", StringComparison.Ordinal) || row.Action.Contains("/roles", StringComparison.Ordinal)))
            {
                why = $"Admin or role change: {row.Action}.";
            }
            else if (row.Outcome is null && (row.Action == Reveals.RevealAction || row.Action == Reveals.SearchAction))
            {
                var hourAgo = now.AddHours(-1);
                var looks = await db.PlatformActivities.CountAsync(a => a.AdminUserId == row.AdminUserId && (a.Action == Reveals.RevealAction || a.Action == Reveals.SearchAction) && a.Outcome == null && a.CreatedAt > hourAgo);
                if (looks == BurstLooks)
                {
                    why = $"{BurstLooks} phone numbers looked at within an hour.";
                }
            }
            else if (row.Outcome is null or "held" && !row.Action.StartsWith("GET", StringComparison.Ordinal) && (india.Hour >= 22 || india.Hour < 7))
            {
                why = $"Change at night ({india:HH:mm} India time): {row.Action}.";
            }

            if (why is null)
            {
                return;
            }

            var who = row.AdminUserId == Guid.Empty ? "the system"
                : await db.Users.AsNoTracking().Where(u => u.Id == row.AdminUserId).Select(u => u.FullName).FirstOrDefaultAsync() ?? "someone";
            await SendToAdminsAsync(services, "Apna Kaarobar admin alert",
                $"{why}\nBy: {who}\nWhen: {india:dd MMM yyyy HH:mm} India time\n\nIf this was not expected, look at Admin activity at once (entry #{row.Seq}).");
        }
        catch (Exception ex)
        {
            services.GetRequiredService<ILogger<AdminReview>>().LogWarning(ex, "Admin alert for {Action} could not be sent", row.Action);
        }
    }

    /// <summary>The same email to every admin with a verified address.</summary>
    public static async Task SendToAdminsAsync(IServiceProvider services, string subject, string body)
    {
        var db = services.GetRequiredService<AppDbContext>();
        var to = await (from a in db.PlatformAdmins.AsNoTracking()
                        join u in db.Users.AsNoTracking() on a.UserId equals u.Id
                        where u.Email != null && u.EmailVerifiedAt != null
                        select u.Email!).ToListAsync();
        // No email set up on the server: the alert stays on the admin's screen only.
        if (services.GetService<IEmailSender>() is not { } email)
        {
            return;
        }

        foreach (var address in to)
        {
            await email.SendAsync(address, subject, body, CancellationToken.None);
        }
    }

    public static IEndpointRouteBuilder MapAdminReview(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/platform/review").WithTags("Platform").RequireAuthorization(AppPolicies.PlatformSuper).RecordsActivity();
        group.MapGet("", ReviewAsync);
        group.MapPost("/done", async (string month, ClaimsPrincipal admin, IServiceScopeFactory scopes, CancellationToken ct) =>
        {
            await PlatformActivityLog.RecordSecurityAsync(scopes, admin.UserId()!.Value, $"REVIEW done {month}", new { month }, ct, outcome: "review");
            return TypedResults.NoContent();
        });
        return app;
    }

    /// <summary>One month (India time) per admin, plus who the admins are: the monthly 30-minute look and the quarterly role check.</summary>
    private static async Task<AdminReview> ReviewAsync(string? month, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var (year, number) = IndiaTime.ParseMonth(month) ?? (clock.GetUtcNow().ToOffset(IndiaTime.Offset).Year, clock.GetUtcNow().ToOffset(IndiaTime.Offset).Month);
        var start = new DateTimeOffset(year, number, 1, 0, 0, 0, IndiaTime.Offset).ToUniversalTime();
        var end = new DateTimeOffset(year, number, 1, 0, 0, 0, IndiaTime.Offset).AddMonths(1).ToUniversalTime();
        var rows = await db.PlatformActivities.AsNoTracking().Where(a => a.CreatedAt >= start && a.CreatedAt < end)
            .Select(a => new { a.AdminUserId, a.Action, a.Outcome, a.CreatedAt }).ToListAsync(ct);
        var admins = await (from a in db.PlatformAdmins.AsNoTracking()
                            join u in db.Users.AsNoTracking() on a.UserId equals u.Id
                            select new { a.UserId, u.FullName, a.Role, CodeSetUp = u.TotpEnabledAt != null }).ToListAsync(ct);
        var last = await db.PlatformActivities.AsNoTracking().GroupBy(a => a.AdminUserId).Select(g => new { g.Key, At = g.Max(a => a.CreatedAt) }).ToDictionaryAsync(x => x.Key, x => x.At, ct);
        bool Night(DateTimeOffset at) { var h = at.ToOffset(IndiaTime.Offset).Hour; return h >= 22 || h < 7; }
        var list = admins.Select(a =>
        {
            var mine = rows.Where(r => r.AdminUserId == a.UserId).ToList();
            return new AdminReviewRow(a.UserId, a.FullName, a.Role.ToString(), a.CodeSetUp, last.TryGetValue(a.UserId, out var at) ? at : null,
                mine.Count(r => r.Outcome == null && !r.Action.StartsWith("GET", StringComparison.Ordinal) && r.Action != Reveals.SearchAction),
                mine.Count(r => r.Outcome == "viewed"),
                mine.Count(r => r.Outcome == null && (r.Action == Reveals.RevealAction || r.Action == Reveals.SearchAction)),
                mine.Count(r => r.Outcome == null && !r.Action.StartsWith("GET", StringComparison.Ordinal) && Night(r.CreatedAt)),
                mine.Count(r => r.Outcome == "failed"),
                mine.Count(r => r.Outcome == "held"));
        }).OrderByDescending(r => r.Changes).ToList();
        var review = await (from a in db.PlatformActivities.AsNoTracking()
                            where a.Outcome == "review"
                            orderby a.Seq descending
                            join u in db.Users.AsNoTracking() on a.AdminUserId equals u.Id
                            select new { a.CreatedAt, u.FullName }).FirstOrDefaultAsync(ct);
        return new AdminReview($"{year:D4}-{number:D2}", list, await db.PlatformRoles.CountAsync(ct), review?.CreatedAt, review?.FullName, await db.PlatformActivities.LongCountAsync(ct));
    }
}
