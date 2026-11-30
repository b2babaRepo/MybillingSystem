using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Options;

namespace GroceryKhata.Api.Shops;

/// <summary>A change the Apna Kaarobar team made to the shop that the owner hasn't read yet (from the admin log).</summary>
public sealed record ShopNoticeDto(long Seq, DateTimeOffset At, string Admin, string Action, string? Reason, string? ReasonNote, string? Message = null);

public sealed record NoticesSeenRequest(long UpTo);

/// <summary>
/// Telling the shop when the platform team changes something (report: Accountable platform admin controls, step 5).
/// Every change shows in the app until the owner taps OK; big ones (block, unblock, shop type, plan, payments, refund)
/// also go to the owner's verified email, with how to appeal a block.
/// </summary>
public static class ShopNotices
{
    public static IEndpointRouteBuilder MapShopNotices(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/shop/admin-notices").WithTags("Shop").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("", async (ITenantContext tenant, AppDbContext db, CancellationToken ct) =>
        {
            var shopId = tenant.ShopId;
            var seen = await SeenAsync(db, tenant, ct);
            // A change that then failed isn't news: drop rows a "failed" row points back at, before picking the newest 20.
            var failed = await db.PlatformActivities.AsNoTracking().Where(a => a.ShopId == shopId && a.Seq > seen && a.Outcome == "failed").Select(a => a.Detail).ToListAsync(ct);
            var failedSeqs = failed.Select(d => System.Text.Json.JsonDocument.Parse(d).RootElement.TryGetProperty("failedSeq", out var s) ? s.GetInt64() : 0).ToList();
            var rows = await (from a in db.PlatformActivities.AsNoTracking()
                              where a.ShopId == shopId && a.Seq > seen && a.Outcome == null && !failedSeqs.Contains(a.Seq)
                              orderby a.Seq descending
                              join user in db.Users.AsNoTracking() on a.AdminUserId equals user.Id
                              select new { Notice = new ShopNoticeDto(a.Seq, a.CreatedAt, user.FullName, a.Action, a.Reason, a.ReasonNote, null), a.Detail })
                .Take(20).ToListAsync(ct);
            // A message to the shop (C3): its words come from the change's own log row.
            return TypedResults.Ok(rows.Select(r => r.Notice with
            {
                ReasonNote = PrivateNote(r.Notice.Reason, r.Notice.ReasonNote),
                Message = r.Notice.Action.EndsWith("/message", StringComparison.Ordinal) ? MessageText(r.Detail) : null,
            }).ToList());
        });
        group.MapPost("/seen", async (NoticesSeenRequest request, ITenantContext tenant, AppDbContext db, CancellationToken ct) =>
        {
            // Each owner reads their own notices: one co-owner's OK doesn't hide them from the others.
            await db.Memberships.Where(m => m.ShopId == tenant.ShopId && m.UserId == tenant.UserId && m.AdminNoticesSeenSeq < request.UpTo)
                .ExecuteUpdateAsync(x => x.SetProperty(m => m.AdminNoticesSeenSeq, request.UpTo), ct);
            return TypedResults.NoContent();
        });
        return app;
    }

    private static string? MessageText(string detail)
    {
        using var doc = System.Text.Json.JsonDocument.Parse(detail);
        return doc.RootElement.TryGetProperty("body", out var body) && body.TryGetProperty("text", out var text) ? text.GetString() : null;
    }

    private static async Task<long> SeenAsync(AppDbContext db, ITenantContext tenant, CancellationToken ct) =>
        await db.Memberships.AsNoTracking().Where(m => m.ShopId == tenant.ShopId && m.UserId == tenant.UserId).Select(m => (long?)m.AdminNoticesSeenSeq).FirstOrDefaultAsync(ct) ?? 0;

    /// <summary>A fraud check or legal request: the admin's own words stay private, so the person being checked isn't tipped off.</summary>
    internal static string? PrivateNote(string? reason, string? note) => reason is "fraud_check" or "legal" ? null : note;

    /// <summary>Emails the shop's owner about a big change, when they have a verified email. Never fails the change.</summary>
    internal static async Task EmailOwnerAsync(IServiceScopeFactory scopes, Guid shopId, string kind, string? reason, string? note, long seq = 0, string? hash = null)
    {
        await using var scope = scopes.CreateAsyncScope();
        var services = scope.ServiceProvider;
        var logger = services.GetRequiredService<ILogger<ShopNoticeDto>>();
        try
        {
            var db = services.GetRequiredService<AppDbContext>();
            var owner = await (from m in db.Memberships.AsNoTracking()
                               join u in db.Users.AsNoTracking() on m.UserId equals u.Id
                               join s in db.Shops.AsNoTracking() on m.ShopId equals s.Id
                               where m.ShopId == shopId && m.Role == ShopRole.Owner && u.Email != null && u.EmailVerifiedAt != null
                               orderby m.CreatedAt
                               select new { u.Email, u.FullName, Shop = s.Name }).FirstOrDefaultAsync();
            if (owner is null)
            {
                return;
            }

            var support = services.GetRequiredService<IOptions<EmailOptions>>().Value.SupportAddress;
            var (subject, line, lineHi) = kind switch
            {
                "block" => ("Your shop has been paused", "The Apna Kaarobar team paused your shop.", "Apna Kaarobar टीम ने आपकी दुकान रोक दी है।"),
                "unblock" => ("Your shop is open again", "The Apna Kaarobar team opened your shop again.", "Apna Kaarobar टीम ने आपकी दुकान फिर चालू कर दी है।"),
                "trades" => ("Your shop type was changed", "The Apna Kaarobar team changed what your shop sells.", "Apna Kaarobar टीम ने आपकी दुकान का प्रकार बदला है।"),
                "refund" => ("A refund was made", "The Apna Kaarobar team refunded a payment for your plan.", "Apna Kaarobar टीम ने आपके प्लान का पेमेंट वापस किया है।"),
                "claimConfirmed" => ("Your payment was confirmed", "The Apna Kaarobar team confirmed your plan payment.", "Apna Kaarobar टीम ने आपका प्लान पेमेंट पक्का किया है।"),
                "claimRejected" => ("Your payment could not be confirmed", "The Apna Kaarobar team could not confirm your plan payment.", "Apna Kaarobar टीम आपका प्लान पेमेंट पक्का नहीं कर पाई।"),
                _ => ("Your plan was changed", "The Apna Kaarobar team changed your plan or payment.", "Apna Kaarobar टीम ने आपका प्लान या पेमेंट बदला है।"),
            };

            note = PrivateNote(reason, note);
            var why = reason is null ? null : $"Reason: {reason.Replace('_', ' ')}{(string.IsNullOrWhiteSpace(note) ? "" : $" — {note}")}";
            var body = string.Join("\n\n", new[]
            {
                $"Namaste {owner.FullName},",
                $"{line} ({owner.Shop})\n{lineHi}",
                why,
                kind == "block" && support.Length > 0
                    ? $"To appeal, write to {support} and we will reply within 48 hours.\nअपील के लिए {support} पर लिखें, हम 48 घंटे में जवाब देंगे।"
                    : support.Length > 0 ? $"Questions? Write to {support}." : null,
                "See every change: Settings → Who opened my shop.\nहर बदलाव: सेटिंग्स → किसने मेरी दुकान खोली।",
                // A receipt: the change's entry number and fingerprint in the locked admin log (report B2).
                seq > 0 ? $"Admin log entry #{seq}, fingerprint {hash?[..Math.Min(16, hash.Length)]}" : null,
                "Apna Kaarobar",
            }.Where(x => x is not null));
            if (services.GetService<IEmailSender>() is { } sender) await sender.SendAsync(owner.Email!, $"Apna Kaarobar: {subject}", body, CancellationToken.None);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Could not email the owner of shop {ShopId} about {Kind}", shopId, kind);
        }
    }
}
