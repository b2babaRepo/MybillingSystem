using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Shops;

/// <summary>
/// A ready reply the team sends often (report C5), in English, Hindi and Gujarati. <see cref="WhatsAppApproved"/>: the
/// same words are an approved WhatsApp "utility" template, so it may be sent even after the 24-hour chat window.
/// </summary>
public sealed class ReplyTemplate : Entity
{
    [System.ComponentModel.DataAnnotations.MaxLength(80)]
    public required string Title { get; set; }

    [System.ComponentModel.DataAnnotations.MaxLength(1000)]
    public required string En { get; set; }

    [System.ComponentModel.DataAnnotations.MaxLength(1000)]
    public string? Hi { get; set; }

    [System.ComponentModel.DataAnnotations.MaxLength(1000)]
    public string? Gu { get; set; }

    public bool WhatsAppApproved { get; set; }
}

public sealed record ReplyTemplateRequest(string? Title, string? En, string? Hi, string? Gu, bool WhatsAppApproved);

public sealed record ReplyTemplateDto(Guid Id, string Title, string En, string? Hi, string? Gu, bool WhatsAppApproved);

/// <summary>A request from a shop to the team, as its owner sees it (report C6).</summary>
public sealed record OwnerRequestDto(string Kind, string Ref, string Title, string Status, DateTimeOffset At, DateTimeOffset? DueAt);

public sealed record OwnerHelpRequest(string? Text);

public static class ReplyTemplates
{
    public static IEndpointRouteBuilder MapReplyTemplates(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/platform/templates").WithTags("Platform").RequireAuthorization(AppPolicies.PlatformAdmin).RecordsActivity();
        group.MapGet("", async (AppDbContext db, CancellationToken ct) =>
            await db.ReplyTemplates.AsNoTracking().OrderBy(t => t.Title).Select(t => new ReplyTemplateDto(t.Id, t.Title, t.En, t.Hi, t.Gu, t.WhatsAppApproved)).ToListAsync(ct));
        group.MapPost("", async (ReplyTemplateRequest request, AppDbContext db, CancellationToken ct) =>
        {
            if (Invalid(request) is { } problem) return problem;
            db.ReplyTemplates.Add(new ReplyTemplate { Title = request.Title!.Trim(), En = request.En!.Trim(), Hi = Clean(request.Hi), Gu = Clean(request.Gu), WhatsAppApproved = request.WhatsAppApproved });
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        }).RequireAuthorization(AppPolicies.PlatformSupport);
        group.MapPut("/{templateId:guid}", async (Guid templateId, ReplyTemplateRequest request, AppDbContext db, CancellationToken ct) =>
        {
            if (Invalid(request) is { } problem) return problem;
            var row = await db.ReplyTemplates.SingleOrDefaultAsync(t => t.Id == templateId, ct);
            if (row is null) return Results.NotFound();
            (row.Title, row.En, row.Hi, row.Gu, row.WhatsAppApproved) = (request.Title!.Trim(), request.En!.Trim(), Clean(request.Hi), Clean(request.Gu), request.WhatsAppApproved);
            await db.SaveChangesAsync(ct);
            return Results.NoContent();
        }).RequireAuthorization(AppPolicies.PlatformSupport);
        group.MapDelete("/{templateId:guid}", async (Guid templateId, AppDbContext db, CancellationToken ct) =>
            await db.ReplyTemplates.Where(t => t.Id == templateId).ExecuteDeleteAsync(ct) > 0 ? Results.NoContent() : Results.NotFound())
            .RequireAuthorization(AppPolicies.PlatformSupport);

        // The owner's side (C6): their requests to the team, and asking for help (which opens a case in the team's queue).
        var owner = app.MapGroup("/api/v1/shop/requests").WithTags("Shop").RequireAuthorization(AppPolicies.ShopOwner);
        owner.MapGet("", OwnerListAsync);
        owner.MapPost("", OwnerAskAsync);
        return app;
    }

    private static string? Clean(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();

    private static IResult? Invalid(ReplyTemplateRequest r) =>
        r.Title?.Trim() is not { Length: >= 2 and <= 80 } || r.En?.Trim() is not { Length: >= 2 and <= 1000 } || (r.Hi?.Length ?? 0) > 1000 || (r.Gu?.Length ?? 0) > 1000
            ? Results.ValidationProblem(new Dictionary<string, string[]> { ["Title"] = ["Give a title and the English words (Hindi and Gujarati if you can)."] })
            : null;

    /// <summary>
    /// Four plain statuses: "received" (nobody has picked it up), "working" (the team is on it), "waiting_you" (the team
    /// asked the shop something) and "done".
    /// </summary>
    private static async Task<IReadOnlyList<OwnerRequestDto>> OwnerListAsync(ITenantContext tenant, AppDbContext db, CancellationToken ct)
    {
        var shopId = tenant.ShopId;
        var list = new List<OwnerRequestDto>();
        var cases = await db.SupportCases.AsNoTracking().Where(c => c.ShopId == shopId).OrderByDescending(c => c.CreatedAt).Take(50)
            .Select(c => new { c.Number, c.Title, c.Status, c.AssignedTo, c.CreatedAt, c.DueAt, c.CreatedBy }).ToListAsync(ct);
        // The team's own case titles are internal; a case the owner opened shows their words.
        var mine = await db.Memberships.AsNoTracking().Where(m => m.ShopId == shopId).Select(m => m.UserId).ToListAsync(ct);
        list.AddRange(cases.Select(c => new OwnerRequestDto("help", Cases.Format(c.Number), mine.Contains(c.CreatedBy) ? c.Title : "",
            c.Status == "done" ? "done" : c.Status == "waiting_shop" ? "waiting_you" : c.AssignedTo is null ? "received" : "working", c.CreatedAt, c.Status == "done" ? null : c.DueAt)));

        var claims = await db.PaymentClaims.AsNoTracking().Where(c => c.ShopId == shopId).OrderByDescending(c => c.CreatedAt).Take(20)
            .Select(c => new { c.UpiRef, c.Amount, c.Status, c.CreatedAt }).ToListAsync(ct);
        list.AddRange(claims.Select(c => new OwnerRequestDto("payment", c.UpiRef, $"₹{c.Amount:0}",
            c.Status == Billing.ClaimStatus.Pending ? "received" : "done", c.CreatedAt, c.Status == Billing.ClaimStatus.Pending ? c.CreatedAt.AddDays(1) : null)));

        if (await db.Shops.AsNoTracking().Where(s => s.Id == shopId && s.RequestedTypes != null).Select(s => new { s.RequestedTypes, s.UpdatedAt }).FirstOrDefaultAsync(ct) is { } trade)
        {
            list.Add(new OwnerRequestDto("trade", "", string.Join(", ", trade.RequestedTypes!), "received", trade.UpdatedAt, trade.UpdatedAt.AddDays(2)));
        }
        return list.OrderByDescending(r => r.At).ToList();
    }

    private static async Task<IResult> OwnerAskAsync(OwnerHelpRequest request, ITenantContext tenant, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var text = request.Text?.Trim();
        if (text is not { Length: >= 5 and <= 200 })
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Text"] = ["Say what you need help with (5 to 200 letters)."] });
        }

        // Too many open requests from one shop are a mistake or spam; the team answers the open ones first.
        if (await db.SupportCases.CountAsync(c => c.ShopId == tenant.ShopId && c.Status != "done", ct) >= 5)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status429TooManyRequests, title: "You already have 5 open requests. The team will answer those first.");
        }

        var item = new SupportCase { Type = "support", ShopId = tenant.ShopId, Title = text, CreatedBy = tenant.UserId, DueAt = clock.GetUtcNow().AddDays(2) };
        db.SupportCases.Add(item);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new { number = Cases.Format(item.Number) });
    }
}
