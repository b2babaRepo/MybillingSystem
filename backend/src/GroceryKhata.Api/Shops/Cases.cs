using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Shops;

/// <summary>
/// A support case (report C1): one shop's problem or request, with a number (CASE-000123), an owner and a due time.
/// Admin changes made for it carry its number (header X-Admin-Case), which is kept in the locked admin log, so every
/// action can be traced back to why it was done.
/// </summary>
public sealed class SupportCase : Entity
{
    /// <summary>1, 2, 3…: shown as CASE-000001. Set by the database.</summary>
    public long Number { get; set; }

    /// <summary>"support", "payment", "data_request", "complaint", "other".</summary>
    [System.ComponentModel.DataAnnotations.MaxLength(20)]
    public required string Type { get; set; }

    public Guid? ShopId { get; set; }

    [System.ComponentModel.DataAnnotations.MaxLength(200)]
    public required string Title { get; set; }

    /// <summary>"open", "waiting_shop" (we asked the shop something), "done".</summary>
    [System.ComponentModel.DataAnnotations.MaxLength(20)]
    public string Status { get; set; } = "open";

    /// <summary>"normal" (2 days) or "urgent" (4 hours).</summary>
    [System.ComponentModel.DataAnnotations.MaxLength(10)]
    public string Priority { get; set; } = "normal";

    public Guid? AssignedTo { get; set; }

    public Guid CreatedBy { get; set; }

    public DateTimeOffset DueAt { get; set; }

    public DateTimeOffset? ClosedAt { get; set; }

    /// <summary>A legal hold (report C9): nothing in this case's request (a deletion above all) may be carried out while set.</summary>
    public bool LegalHold { get; set; }

    /// <summary>Internal notes, newest last ("Ramesh: called the owner, he will send the UTR").</summary>
    public string Notes { get; set; } = "";
}

public sealed record CaseRequest(string? Type, Guid? ShopId, string? Title, string? Priority, string? Note);

public sealed record CaseUpdate(string? Status, Guid? AssignedTo, string? Note, string? Priority, bool? LegalHold = null);

public sealed record CaseDto(Guid Id, string Number, string Type, Guid? ShopId, string? ShopName, string Title, string Status, string Priority,
    Guid? AssignedTo, string? AssignedName, DateTimeOffset CreatedAt, DateTimeOffset DueAt, bool Overdue, string Notes, bool LegalHold = false);

/// <summary>One thing waiting in the queue (report C2), from whichever screen it lives on, with when it's due.</summary>
public sealed record QueueItem(string Kind, string Ref, string Title, Guid? ShopId, string? ShopName, DateTimeOffset Since, DateTimeOffset DueAt, bool Overdue, string? Assigned, string Go);

public static class Cases
{
    public const string Header = "X-Admin-Case";
    public static readonly string[] Types = ["support", "payment", "data_request", "complaint", "other"];

    public static string Format(long number) => $"CASE-{number:D6}";

    public static IEndpointRouteBuilder MapCases(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/platform/cases").WithTags("Platform").RequireAuthorization(AppPolicies.PlatformAdmin).RecordsActivity();
        group.MapGet("", ListAsync);
        group.MapPost("", CreateAsync);
        group.MapPut("/{caseId:guid}", UpdateAsync);
        app.MapGroup("/api/v1/platform").WithTags("Platform").RequireAuthorization(AppPolicies.PlatformAdmin).RecordsActivity()
            .MapGet("/queue", QueueAsync);
        return app;
    }

    private static DateTimeOffset Due(DateTimeOffset from, string priority) => priority == "urgent" ? from.AddHours(4) : from.AddDays(2);

    private static async Task<IReadOnlyList<CaseDto>> ListAsync(string? status, Guid? shopId, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var query = db.SupportCases.AsNoTracking();
        query = status switch { "all" => query, "done" => query.Where(c => c.Status == "done"), _ => query.Where(c => c.Status != "done") };
        if (shopId is { } s) query = query.Where(c => c.ShopId == s);
        var now = clock.GetUtcNow();
        return await (from c in query.OrderBy(c => c.DueAt).Take(200)
                      join shop in db.Shops.AsNoTracking() on c.ShopId equals (Guid?)shop.Id into shops
                      from shop in shops.DefaultIfEmpty()
                      join user in db.Users.AsNoTracking() on c.AssignedTo equals (Guid?)user.Id into users
                      from user in users.DefaultIfEmpty()
                      select new { c, ShopName = shop == null ? null : shop.Name, Assigned = user == null ? null : user.FullName })
            .ToListAsync(ct)
            .ContinueWith(t => (IReadOnlyList<CaseDto>)t.Result.Select(r => new CaseDto(r.c.Id, Format(r.c.Number), r.c.Type, r.c.ShopId, r.ShopName, r.c.Title, r.c.Status,
                r.c.Priority, r.c.AssignedTo, r.Assigned, r.c.CreatedAt, r.c.DueAt, r.c.Status != "done" && r.c.DueAt < now, r.c.Notes, r.c.LegalHold)).ToList(), ct);
    }

    private static async Task<IResult> CreateAsync(CaseRequest request, ClaimsPrincipal admin, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var title = request.Title?.Trim();
        if (title is not { Length: >= 3 and <= 200 } || !Types.Contains(request.Type))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Title"] = ["Give the case a type and a short title."] });
        }

        var me = admin.UserId()!.Value;
        var now = clock.GetUtcNow();
        var priority = request.Priority == "urgent" ? "urgent" : "normal";
        var item = new SupportCase
        {
            Type = request.Type!, ShopId = request.ShopId, Title = title, Priority = priority, CreatedBy = me, AssignedTo = me, DueAt = Due(now, priority),
            Notes = string.IsNullOrWhiteSpace(request.Note) ? "" : await NoteLineAsync(db, me, request.Note, now, ct),
        };
        db.SupportCases.Add(item);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new { id = item.Id, number = Format(item.Number) });
    }

    private static async Task<IResult> UpdateAsync(Guid caseId, CaseUpdate request, ClaimsPrincipal admin, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var item = await db.SupportCases.SingleOrDefaultAsync(c => c.Id == caseId, ct);
        if (item is null) return TypedResults.NotFound();
        var now = clock.GetUtcNow();
        if (request.LegalHold is { } hold) item.LegalHold = hold;
        // A held deletion can't be closed as done until the hold is lifted.
        if (request.Status == "done" && item.LegalHold && item.Type == "data_request" && item.Title.Contains("delete", StringComparison.OrdinalIgnoreCase))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "This deletion is on legal hold. Lift the hold first.");
        }
        if (request.Status is "open" or "waiting_shop" or "done")
        {
            item.Status = request.Status;
            item.ClosedAt = request.Status == "done" ? now : null;
        }
        if (request.AssignedTo is { } to) item.AssignedTo = to;
        if (request.Priority is "urgent" or "normal" && request.Priority != item.Priority)
        {
            item.Priority = request.Priority;
            item.DueAt = Due(item.CreatedAt, item.Priority);
        }
        if (!string.IsNullOrWhiteSpace(request.Note))
        {
            item.Notes += (item.Notes.Length > 0 ? "\n" : "") + await NoteLineAsync(db, admin.UserId()!.Value, request.Note, now, ct);
        }
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    private static async Task<string> NoteLineAsync(AppDbContext db, Guid who, string note, DateTimeOffset at, CancellationToken ct)
    {
        var name = await db.Users.AsNoTracking().Where(u => u.Id == who).Select(u => u.FullName).SingleAsync(ct);
        var text = note.Trim();
        return $"{at.ToOffset(IndiaTime.Offset):dd MMM HH:mm} {name}: {text[..Math.Min(text.Length, 1000)]}";
    }

    /// <summary>
    /// Everything waiting on the team, oldest due first: open cases, agent sign-ups to review (2 days), UPI payment
    /// claims (1 day), shop-type requests (2 days) and risky changes waiting for approval.
    /// </summary>
    private static async Task<IReadOnlyList<QueueItem>> QueueAsync(AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var now = clock.GetUtcNow();
        var items = new List<QueueItem>();
        var shopNames = new Dictionary<Guid, string>();

        foreach (var c in await ListAsync(null, null, db, clock, ct))
        {
            items.Add(new QueueItem("case", c.Number, c.Title, c.ShopId, c.ShopName, c.CreatedAt, c.DueAt, c.Overdue, c.AssignedName, "cases"));
        }

        var registrations = await db.ShopRegistrations.AsNoTracking().Where(r => r.Status == Agents.RegistrationStatus.Submitted)
            .Select(r => new { r.Id, r.ShopName, r.CreatedAt }).ToListAsync(ct);
        items.AddRange(registrations.Select(r => new QueueItem("registration", r.Id.ToString()[..8], r.ShopName, null, null, r.CreatedAt, r.CreatedAt.AddDays(2), r.CreatedAt.AddDays(2) < now, null, "registrations")));

        var claims = await (from c in db.PaymentClaims.AsNoTracking()
                            where c.Status == Billing.ClaimStatus.Pending
                            join s in db.Shops.AsNoTracking() on c.ShopId equals s.Id
                            select new { c.Id, c.ShopId, s.Name, c.Amount, c.UpiRef, c.CreatedAt }).ToListAsync(ct);
        items.AddRange(claims.Select(c => new QueueItem("claim", c.UpiRef, $"₹{c.Amount:0} UPI {c.UpiRef}", c.ShopId, c.Name, c.CreatedAt, c.CreatedAt.AddDays(1), c.CreatedAt.AddDays(1) < now, null, "billing")));

        var trades = await db.Shops.AsNoTracking().Where(s => s.RequestedTypes != null).Select(s => new { s.Id, s.Name, s.UpdatedAt }).ToListAsync(ct);
        items.AddRange(trades.Select(s => new QueueItem("trade", s.Id.ToString()[..8], s.Name, s.Id, s.Name, s.UpdatedAt, s.UpdatedAt.AddDays(2), s.UpdatedAt.AddDays(2) < now, null, "shops")));

        var pending = await db.PendingAdminActions.AsNoTracking().Where(p => p.UsedAt == null && p.CancelledAt == null)
            .Select(p => new { p.Id, p.Action, p.ShopId, p.CreatedAt, p.ReadyAt, p.Mode }).ToListAsync(ct);
        items.AddRange(pending.Select(p => new QueueItem("approval", p.Id.ToString()[..8], p.Action, p.ShopId, null, p.CreatedAt,
            p.ReadyAt ?? p.CreatedAt.AddDays(1), (p.ReadyAt ?? p.CreatedAt.AddDays(1)) < now, null, "pending")));

        _ = shopNames;
        return items.OrderBy(i => i.DueAt).ToList();
    }
}
