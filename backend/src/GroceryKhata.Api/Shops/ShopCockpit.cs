using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Shops;

/// <summary>One thing about a shop that needs the team (report C3). <see cref="Level"/>: "red" (act now) or "amber" (soon).</summary>
public sealed record AttentionItem(string Kind, string Level, string? Detail);

/// <summary>One event in a shop's merged history.</summary>
public sealed record TimelineItem(DateTimeOffset At, string Kind, string Title, string? By, string? Detail);

public sealed record ShopMessageRequest(string? Text);

/// <summary>
/// The admin's shop page as one place (report C3): what needs attention now, and one merged timeline of admin changes
/// and looks, support cases, payment claims and payments. And a message to the shop (the second kind of note, next to
/// the team's private note): the owner sees it in their notice bar, and it is in the locked log like any change.
/// </summary>
public static class ShopCockpit
{
    public static IEndpointRouteBuilder MapShopCockpit(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/platform/shops/{id:guid}").WithTags("Platform").RequireAuthorization(AppPolicies.PlatformAdmin).RecordsActivity();
        group.MapGet("/attention", AttentionAsync);
        group.MapGet("/timeline", TimelineAsync);
        group.MapPost("/message", (Guid id, ShopMessageRequest request, AppDbContext db, CancellationToken ct) => MessageAsync(id, request, db, ct))
            .RequireAuthorization(AppPolicies.PlatformSupport);
        return app;
    }

    private static async Task<IReadOnlyList<AttentionItem>> AttentionAsync(Guid id, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var shop = await db.Shops.AsNoTracking().Where(s => s.Id == id)
            .Select(s => new { s.IsActive, s.ApprovedAt, s.BlockedReason, s.RequestedTypes, s.SupportAccessUntil }).SingleOrDefaultAsync(ct);
        if (shop is null) return [];
        var now = clock.GetUtcNow();
        var items = new List<AttentionItem>();
        if (!shop.IsActive) items.Add(new("blocked", "red", shop.BlockedReason));
        if (shop.IsActive && shop.ApprovedAt is null) items.Add(new("notApproved", "red", null));
        if (shop.RequestedTypes is { Length: > 0 } wanted) items.Add(new("tradeRequest", "amber", string.Join(", ", wanted)));

        var claims = await db.PaymentClaims.AsNoTracking().Where(c => c.ShopId == id && c.Status == Billing.ClaimStatus.Pending).Select(c => new { c.Amount, c.UpiRef }).ToListAsync(ct);
        items.AddRange(claims.Select(c => new AttentionItem("paymentClaim", "red", $"₹{c.Amount:0} · UTR {c.UpiRef}")));

        var cases = await db.SupportCases.AsNoTracking().Where(c => c.ShopId == id && c.Status != "done").Select(c => new { c.Number, c.Title, c.DueAt }).ToListAsync(ct);
        items.AddRange(cases.Select(c => new AttentionItem("openCase", c.DueAt < now ? "red" : "amber", $"{Cases.Format(c.Number)} {c.Title}")));

        var waiting = await db.PendingAdminActions.AsNoTracking().CountAsync(p => p.ShopId == id && p.UsedAt == null && p.CancelledAt == null, ct);
        if (waiting > 0) items.Add(new("pendingChange", "amber", waiting.ToString(System.Globalization.CultureInfo.InvariantCulture)));

        if (SupportAccess.Active(shop.SupportAccessUntil, clock) is { } until) items.Add(new("supportOpen", "amber", until.ToString("O")));

        var plans = await Billing.BillingEndpoints.ShopPlansAsync(db, clock, ct);
        if (plans.TryGetValue(id, out var plan))
        {
            if (plan.Status == Billing.SubscriptionStatus.OnHold) items.Add(new("planOnHold", "red", plan.PlanCode));
            else if (plan.EndsAt is { } ends && ends > now && ends < now.AddDays(7)) items.Add(new("planEnding", "amber", ends.ToString("O")));
        }
        return items;
    }

    private static async Task<IReadOnlyList<TimelineItem>> TimelineAsync(Guid id, AppDbContext db, CancellationToken ct)
    {
        var log = await (from a in db.PlatformActivities.AsNoTracking()
                         where a.ShopId == id
                         orderby a.Seq descending
                         join u in db.Users.AsNoTracking() on a.AdminUserId equals u.Id into users
                         from u in users.DefaultIfEmpty()
                         select new { a.CreatedAt, a.Action, a.Outcome, a.Reason, Name = u == null ? "System" : u.FullName }).Take(100).ToListAsync(ct);
        var items = log.Select(a => new TimelineItem(a.CreatedAt, a.Outcome == "viewed" ? "look" : a.Outcome ?? "change", a.Action, a.Name, a.Reason)).ToList();

        var cases = await db.SupportCases.AsNoTracking().Where(c => c.ShopId == id).Select(c => new { c.Number, c.Title, c.CreatedAt, c.ClosedAt }).ToListAsync(ct);
        foreach (var c in cases)
        {
            items.Add(new(c.CreatedAt, "case", $"{Cases.Format(c.Number)} opened: {c.Title}", null, null));
            if (c.ClosedAt is { } closed) items.Add(new(closed, "case", $"{Cases.Format(c.Number)} closed", null, null));
        }

        var claims = await db.PaymentClaims.AsNoTracking().Where(c => c.ShopId == id).Select(c => new { c.CreatedAt, c.Amount, c.UpiRef, c.Status }).ToListAsync(ct);
        items.AddRange(claims.Select(c => new TimelineItem(c.CreatedAt, "claim", $"Paid ₹{c.Amount:0} by UPI (UTR {c.UpiRef}): {c.Status.ToString().ToLowerInvariant()}", "Shop", null)));

        var payments = await db.SubscriptionPayments.AsNoTracking().Where(p => p.ShopId == id).Select(p => new { p.PaidAt, p.Amount, p.PlanCode, p.InvoiceNo }).ToListAsync(ct);
        items.AddRange(payments.Select(p => new TimelineItem(p.PaidAt, "payment", $"₹{p.Amount:0} for {p.PlanCode} ({p.InvoiceNo})", null, null)));

        return items.OrderByDescending(i => i.At).Take(150).ToList();
    }

    /// <summary>The words are in the admin log (this request's body); the owner reads them in the notice bar.</summary>
    private static async Task<IResult> MessageAsync(Guid id, ShopMessageRequest request, AppDbContext db, CancellationToken ct)
    {
        var text = request.Text?.Trim();
        if (text is not { Length: >= 2 and <= 500 })
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Text"] = ["Write a message of up to 500 letters."] });
        }

        return await db.Shops.AnyAsync(s => s.Id == id, ct) ? TypedResults.NoContent() : TypedResults.NotFound();
    }
}
