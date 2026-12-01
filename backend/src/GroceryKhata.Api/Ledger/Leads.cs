using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// A customer enquiry (a lead): someone who asked about a machine or item and is followed up until they buy or drop out.
/// Each follow-up call or visit leaves a <see cref="LeadNote"/>; the next follow-up date puts it on the "due" list.
/// </summary>
public sealed class Lead : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public int Number { get; set; }

    public required string Name { get; set; }

    /// <summary>E.164.</summary>
    public required string Phone { get; set; }

    /// <summary>The shop's khata customer with the same phone, when there is one.</summary>
    public Guid? CustomerId { get; set; }

    public Guid? ProductId { get; set; }

    /// <summary>What they asked about ("Rotavator 6 ft").</summary>
    public string? Interest { get; set; }

    public LeadSource Source { get; set; }

    public LeadStatus Status { get; set; }

    public DateOnly? NextFollowUpOn { get; set; }

    public string? LostReason { get; set; }

    /// <summary>The bill the sale was made on, when won.</summary>
    public Guid? BillId { get; set; }
}

/// <summary>One follow-up note on a lead.</summary>
public sealed class LeadNote : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid LeadId { get; set; }

    public required string Text { get; set; }

    public DateTimeOffset At { get; set; }

    /// <summary>Null for a note left by the customer on the online store.</summary>
    public Guid? ByUserId { get; set; }
}

public enum LeadSource
{
    Walkin,
    Call,
    WhatsApp,
    Store,
    Mela,
    Referral,
    Other,
}

public enum LeadStatus
{
    New,
    FollowUp,
    Demo,
    Won,
    Lost,
}

public sealed record LeadRequest(Guid Id, string? Name, string? Phone, Guid? ProductId, string? Interest, LeadSource? Source, DateOnly? NextFollowUpOn, string? Note);

/// <summary>Null fields keep what the lead has; <paramref name="ClearFollowUp"/> removes the next follow-up date.</summary>
public sealed record LeadUpdate(LeadStatus? Status, DateOnly? NextFollowUpOn, string? Interest, string? LostReason, Guid? BillId, bool ClearFollowUp = false);

public sealed record LeadNoteRequest(string? Text, DateOnly? NextFollowUpOn);

public sealed record LeadNoteDto(Guid Id, string Text, DateTimeOffset At, Guid? ByUserId);

public sealed record LeadDto(
    Guid Id, int Number, string Name, string Phone, Guid? CustomerId, Guid? ProductId, string? ProductName, string? Interest, LeadSource Source, LeadStatus Status,
    DateOnly? NextFollowUpOn, string? LostReason, Guid? BillId, DateTimeOffset CreatedAt, DateTimeOffset UpdatedAt, int NotesCount, string? LastNote,
    IReadOnlyList<LeadNoteDto>? Notes = null);

public sealed record LeadSummaryDto(int DueToday, int Open, int WonThisMonth);

public static class Leads
{
    public static IEndpointRouteBuilder MapLeads(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/leads").WithTags("Leads").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("", ListAsync);
        group.MapGet("/summary", SummaryAsync);
        group.MapGet("/{id:guid}", GetAsync);
        group.MapPost("", CreateAsync);
        group.MapPut("/{id:guid}", UpdateAsync);
        group.MapPost("/{id:guid}/notes", AddNoteAsync);
        return app;
    }

    private static DateOnly Today(TimeProvider clock) => DateOnly.FromDateTime(clock.GetUtcNow().ToOffset(IndiaTime.Offset).DateTime);

    private static string? Clean(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();

    private static bool IsOpen(LeadStatus s) => s is not (LeadStatus.Won or LeadStatus.Lost);

    private static async Task<IReadOnlyList<LeadDto>> ListAsync(AppDbContext db, TimeProvider clock, LeadStatus? status, bool? due, string? q, CancellationToken ct)
    {
        var query = db.Leads.AsNoTracking();
        if (status is { } st) query = query.Where(l => l.Status == st);
        if (due == true)
        {
            var today = Today(clock);
            query = query.Where(l => l.Status != LeadStatus.Won && l.Status != LeadStatus.Lost && l.NextFollowUpOn != null && l.NextFollowUpOn <= today);
        }

        if (Clean(q) is { } term)
        {
            var like = $"%{term.Replace("\\", "\\\\").Replace("%", "\\%").Replace("_", "\\_")}%";
            query = query.Where(l => EF.Functions.ILike(l.Name, like) || EF.Functions.ILike(l.Phone, like) || (l.Interest != null && EF.Functions.ILike(l.Interest, like)));
        }

        var list = await query.OrderBy(l => l.NextFollowUpOn == null).ThenBy(l => l.NextFollowUpOn).ThenByDescending(l => l.UpdatedAt).Take(500).ToListAsync(ct);
        return await ToDtosAsync(db, list, false, ct);
    }

    private static async Task<IReadOnlyList<LeadDto>> ToDtosAsync(AppDbContext db, List<Lead> list, bool withNotes, CancellationToken ct)
    {
        var ids = list.Select(l => l.Id).ToList();
        var productIds = list.Where(l => l.ProductId != null).Select(l => l.ProductId!.Value).Distinct().ToList();
        var names = await db.Products.AsNoTracking().Where(p => productIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.Name, ct);
        var notes = await db.LeadNotes.AsNoTracking().Where(n => ids.Contains(n.LeadId)).OrderBy(n => n.At).ToListAsync(ct);
        var byLead = notes.GroupBy(n => n.LeadId).ToDictionary(g => g.Key, g => g.ToList());
        return list.Select(l =>
        {
            var mine = byLead.GetValueOrDefault(l.Id) ?? [];
            return new LeadDto(l.Id, l.Number, l.Name, l.Phone, l.CustomerId, l.ProductId, l.ProductId is { } pid ? names.GetValueOrDefault(pid) : null, l.Interest, l.Source,
                l.Status, l.NextFollowUpOn, l.LostReason, l.BillId, l.CreatedAt, l.UpdatedAt, mine.Count, mine.LastOrDefault()?.Text,
                withNotes ? mine.OrderByDescending(n => n.At).Select(n => new LeadNoteDto(n.Id, n.Text, n.At, n.ByUserId)).ToList() : null);
        }).ToList();
    }

    private static async Task<IResult> OneAsync(AppDbContext db, Guid id, CancellationToken ct) =>
        await db.Leads.AsNoTracking().SingleOrDefaultAsync(l => l.Id == id, ct) is { } lead
            ? TypedResults.Ok((await ToDtosAsync(db, [lead], true, ct))[0])
            : TypedResults.NotFound();

    private static Task<IResult> GetAsync(Guid id, AppDbContext db, CancellationToken ct) => OneAsync(db, id, ct);

    private static async Task<LeadSummaryDto> SummaryAsync(AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = Today(clock);
        var monthStart = new DateTimeOffset(today.Year, today.Month, 1, 0, 0, 0, IndiaTime.Offset).ToUniversalTime();
        var due = await db.Leads.CountAsync(l => l.Status != LeadStatus.Won && l.Status != LeadStatus.Lost && l.NextFollowUpOn != null && l.NextFollowUpOn <= today, ct);
        var open = await db.Leads.CountAsync(l => l.Status != LeadStatus.Won && l.Status != LeadStatus.Lost, ct);
        var won = await db.Leads.CountAsync(l => l.Status == LeadStatus.Won && l.UpdatedAt >= monthStart, ct);
        return new LeadSummaryDto(due, open, won);
    }

    private static async Task<IResult> CreateAsync(LeadRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (await db.Leads.AnyAsync(l => l.Id == request.Id, ct)) return await OneAsync(db, request.Id, ct);
        if (request.Id == Guid.Empty) return Invalid("Id", "The app must send an ID for every new record.");
        if (Clean(request.Name) is not { Length: >= 2 and <= 80 } name) return Invalid("Name", "Enter the customer's name.");
        if (PhoneNumber.Normalize(request.Phone) is not { } phone) return Invalid("Phone", "Enter a valid mobile number.");
        if (Clean(request.Interest) is { Length: > 120 }) return Invalid("Interest", "Keep what they want short (120 letters).");
        if (Clean(request.Note) is { Length: > 500 }) return Invalid("Note", "A note is at most 500 letters.");
        var productId = request.ProductId is { } pid && await db.Products.AnyAsync(p => p.Id == pid, ct) ? pid : (Guid?)null;
        await AddAsync(db, clock, request.Id, name, phone, productId, Clean(request.Interest), request.Source ?? LeadSource.Walkin, request.NextFollowUpOn, Clean(request.Note), user.UserId(), ct);
        await db.SaveChangesAsync(ct);
        return await OneAsync(db, request.Id, ct);
    }

    /// <summary>Adds a lead (not saved), linked to the shop's customer with the same phone, with an optional first note.</summary>
    internal static async Task AddAsync(AppDbContext db, TimeProvider clock, Guid id, string name, string phone, Guid? productId, string? interest, LeadSource source,
        DateOnly? nextFollowUpOn, string? note, Guid? byUserId, CancellationToken ct)
    {
        var customerId = await db.Customers.AsNoTracking().Where(c => c.Phone == phone).OrderBy(c => c.CreatedAt).Select(c => (Guid?)c.Id).FirstOrDefaultAsync(ct);
        var now = clock.GetUtcNow();
        db.Leads.Add(new Lead
        {
            Id = id, Number = await db.NextNumberAsync<Lead>(ct), Name = name, Phone = phone, CustomerId = customerId, ProductId = productId, Interest = interest,
            Source = source, Status = LeadStatus.New, NextFollowUpOn = nextFollowUpOn, CreatedAt = now, UpdatedAt = now,
        });
        if (note is not null)
        {
            db.LeadNotes.Add(new LeadNote { LeadId = id, Text = note, At = now, ByUserId = byUserId });
        }
    }

    private static async Task<IResult> UpdateAsync(Guid id, LeadUpdate request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (await db.Leads.SingleOrDefaultAsync(l => l.Id == id, ct) is not { } lead) return TypedResults.NotFound();
        if (Clean(request.Interest) is { Length: > 120 }) return Invalid("Interest", "Keep what they want short (120 letters).");
        if (Clean(request.LostReason) is { Length: > 120 }) return Invalid("LostReason", "Keep the reason short (120 letters).");
        if (request.BillId is { } billId && !await db.Bills.AnyAsync(b => b.Id == billId, ct)) return Invalid("BillId", "That bill was not found.");

        if (request.Status is { } status)
        {
            lead.Status = status;
            if (!IsOpen(status)) lead.NextFollowUpOn = null;
            lead.LostReason = status == LeadStatus.Lost ? Clean(request.LostReason) ?? lead.LostReason : null;
            lead.BillId = status == LeadStatus.Won ? request.BillId ?? lead.BillId : lead.BillId;
        }

        if (request.Interest is not null) lead.Interest = Clean(request.Interest);
        if (request.ClearFollowUp) lead.NextFollowUpOn = null;
        else if (request.NextFollowUpOn is { } next && IsOpen(lead.Status)) lead.NextFollowUpOn = next;
        lead.UpdatedAt = clock.GetUtcNow();
        await db.SaveChangesAsync(ct);
        return await OneAsync(db, id, ct);
    }

    private static async Task<IResult> AddNoteAsync(Guid id, LeadNoteRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (await db.Leads.SingleOrDefaultAsync(l => l.Id == id, ct) is not { } lead) return TypedResults.NotFound();
        if (Clean(request.Text) is not { Length: <= 500 } text) return Invalid("Text", "Write the note (at most 500 letters).");
        var now = clock.GetUtcNow();
        db.LeadNotes.Add(new LeadNote { LeadId = id, Text = text, At = now, ByUserId = user.UserId() });
        if (request.NextFollowUpOn is { } next && IsOpen(lead.Status))
        {
            lead.NextFollowUpOn = next;
            if (lead.Status == LeadStatus.New) lead.Status = LeadStatus.FollowUp;
        }

        lead.UpdatedAt = now;
        await db.SaveChangesAsync(ct);
        return await OneAsync(db, id, ct);
    }
}
