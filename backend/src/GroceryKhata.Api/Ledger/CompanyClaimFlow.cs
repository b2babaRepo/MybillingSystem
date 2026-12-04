using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;
using static GroceryKhata.Api.Ledger.CompanyClaims;

namespace GroceryKhata.Api.Ledger;

/// <summary><see cref="On"/>: the day it happened (today when not given); the owner often notes it a few days late.</summary>
public sealed record ClaimRaiseRequest(DateOnly? On = null, string? CompanyRef = null);

/// <summary>A company step passed (TM, ASM…), with the amount that level passed if it cut the claim.</summary>
public sealed record ClaimStepRequest(string? Step, DateOnly? On = null, decimal? ApprovedAmount = null, string? Note = null);

public sealed record ClaimApproveRequest(decimal Amount, DateOnly? On = null, string? Note = null);

/// <summary>
/// Money in from the company on its credit note. <see cref="Id"/> makes a retry safe. <see cref="Close"/>: nothing
/// more will come, so whatever is still short is written off as the short payment (amount 0 just closes it).
/// </summary>
public sealed record ClaimReceiveRequest(Guid Id, decimal Amount, string? CreditNoteNo = null, DateOnly? On = null, bool Close = false);

public sealed record ClaimRejectRequest(string? Reason, DateOnly? On = null);

/// <summary>Money still to come from one company on claims it has, by how long ago they were sent.</summary>
public sealed record OpenClaimsRow(Guid SupplierId, string Company, int Claims, decimal Outstanding, decimal Days0To30, decimal Days31To60, decimal Over60, int OldestDays);

public sealed record OpenClaimsDto(IReadOnlyList<OpenClaimsRow> Companies, decimal Outstanding, decimal ShortThisYear);

/// <summary>
/// A claim's life after it is made: sent to the company, passed step by step (TM → ASM → RSM → Finance, as the
/// company set them), approved, then credited (lowering what the shop owes that company, and only that company) or
/// rejected. What was expected and not paid is the short payment.
/// </summary>
public static class CompanyClaimFlow
{
    public static IEndpointRouteBuilder MapCompanyClaimFlow(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/suppliers/{id:guid}/claims/{claimId:guid}").WithTags("Suppliers").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPost("/raise", RaiseAsync);
        group.MapPost("/step", StepAsync);
        group.MapPost("/approve", ApproveAsync);
        group.MapPost("/receive", ReceiveAsync);
        group.MapPost("/reject", RejectAsync);
        app.MapGet("/api/v1/company-claims/open", OpenAsync).WithTags("Suppliers").RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    private static string? Text(string? value, int max) => string.IsNullOrWhiteSpace(value) ? null : value.Trim()[..Math.Min(max, value.Trim().Length)];

    private static bool BadMoney(decimal amount) => amount <= 0 || amount > Money.MaxAmount || decimal.Round(amount, 2) != amount;

    /// <summary>The claim (with its events) and the day asked for, or the problem: not found, or a day before it was sent or after today.</summary>
    private static async Task<(CompanyClaim? Claim, DateOnly Day, IResult? Problem)> LoadAsync(Guid id, Guid claimId, DateOnly? on, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var claim = await db.CompanyClaims.Include(c => c.Events).SingleOrDefaultAsync(c => c.Id == claimId && c.SupplierId == id, ct);
        if (claim is null)
        {
            return (null, default, TypedResults.NotFound());
        }

        var today = IndiaTime.Today(clock);
        var day = on ?? today;
        var earliest = claim.RaisedOn ?? claim.From;
        return day > today || day < earliest
            ? (claim, day, Invalid("On", $"Pick a day from {earliest:dd MMM yyyy} to today."))
            : (claim, day, null);
    }

    private static IResult NotNow(string message) => TypedResults.Conflict(new { message });

    /// <summary>Added to the table itself (a new row with its id already set would otherwise be taken as a change).</summary>
    private static void Note(AppDbContext db, CompanyClaim claim, string kind, DateOnly on, ClaimsPrincipal user, string? step = null, decimal? amount = null, string? note = null)
    {
        var e = new CompanyClaimEvent { ClaimId = claim.Id, Kind = kind, Step = step, Amount = amount, Note = note, On = on, ByUserId = user.UserId()!.Value };
        db.CompanyClaimEvents.Add(e);
        if (!claim.Events.Contains(e))
        {
            claim.Events.Add(e);
        }
    }

    /// <summary>Sent to the company: no longer a draft, so it can't be deleted; its sales stay claimed.</summary>
    private static async Task<IResult> RaiseAsync(Guid id, Guid claimId, ClaimRaiseRequest r, AppDbContext db, ClaimsPrincipal user, TimeProvider clock, CancellationToken ct)
    {
        var (claim, day, problem) = await LoadAsync(id, claimId, r.On, db, clock, ct);
        if (problem is not null)
        {
            return problem;
        }

        if (claim!.Status != Draft)
        {
            return NotNow("This claim was already sent.");
        }

        if (Text(r.CompanyRef, 60) is { } companyRef)
        {
            claim.CompanyRef = companyRef;
        }

        (claim.Status, claim.RaisedOn) = (Raised, day);
        Note(db, claim, "raised", day, user);
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, claimId, db, ct);
    }

    /// <summary>
    /// One of the company's steps passed it. Steps can be marked in any order (a level may be skipped), each once.
    /// The last step passing approves the claim, at the amount a level last passed (or in full).
    /// </summary>
    private static async Task<IResult> StepAsync(Guid id, Guid claimId, ClaimStepRequest r, AppDbContext db, ClaimsPrincipal user, TimeProvider clock, CancellationToken ct)
    {
        var (claim, day, problem) = await LoadAsync(id, claimId, r.On, db, clock, ct);
        if (problem is not null)
        {
            return problem;
        }

        if (claim!.Status is not (Raised or Approved))
        {
            return NotNow(claim.Status == Draft ? "Send the claim to the company first." : "This claim is already being paid or closed.");
        }

        var steps = await db.Suppliers.AsNoTracking().Where(s => s.Id == id).Select(s => s.ClaimSteps).SingleAsync(ct);
        var step = steps.FirstOrDefault(s => string.Equals(s, r.Step?.Trim(), StringComparison.OrdinalIgnoreCase));
        if (step is null)
        {
            return Invalid("Step", steps.Length == 0 ? "This company has no approval steps: add them in its details." : $"Pick one of: {string.Join(", ", steps)}.");
        }

        if (claim.Events.Any(e => e.Kind == "step" && e.Step == step))
        {
            return NotNow($"{step} is already marked on this claim.");
        }

        if (r.ApprovedAmount is { } a && (BadMoney(a) || a > claim.Amount))
        {
            return Invalid("ApprovedAmount", "The amount passed is above 0 and at most what was claimed.");
        }

        claim.ApprovedAmount = r.ApprovedAmount ?? claim.ApprovedAmount;
        Note(db, claim, "step", day, user, step, r.ApprovedAmount, Text(r.Note, 200));
        var done = claim.Events.Where(e => e.Kind == "step").Select(e => e.Step).ToHashSet();
        if (claim.Status == Raised && steps.All(done.Contains))
        {
            claim.Status = Approved;
            claim.ApprovedAmount ??= claim.Amount;
            Note(db, claim, "approved", day, user, amount: claim.ApprovedAmount);
        }

        await db.SaveChangesAsync(ct);
        return await GetAsync(id, claimId, db, ct);
    }

    /// <summary>The company passed the claim, at this amount: for companies without steps, or to note the final figure.</summary>
    private static async Task<IResult> ApproveAsync(Guid id, Guid claimId, ClaimApproveRequest r, AppDbContext db, ClaimsPrincipal user, TimeProvider clock, CancellationToken ct)
    {
        var (claim, day, problem) = await LoadAsync(id, claimId, r.On, db, clock, ct);
        if (problem is not null)
        {
            return problem;
        }

        if (claim!.Status is not (Raised or Approved))
        {
            return NotNow(claim.Status == Draft ? "Send the claim to the company first." : "This claim is already being paid or closed.");
        }

        if (BadMoney(r.Amount) || r.Amount > claim.Amount)
        {
            return Invalid("Amount", "The amount passed is above 0 and at most what was claimed.");
        }

        (claim.Status, claim.ApprovedAmount) = (Approved, r.Amount);
        Note(db, claim, "approved", day, user, amount: r.Amount, note: Text(r.Note, 200));
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, claimId, db, ct);
    }

    /// <summary>
    /// The company credited money on its credit note: it comes off what the shop owes this company (its own khata,
    /// nobody else's). Paid in part, the claim stays open for the rest, unless the owner closes it short.
    /// </summary>
    private static async Task<IResult> ReceiveAsync(Guid id, Guid claimId, ClaimReceiveRequest r, AppDbContext db, ClaimsPrincipal user, TimeProvider clock, CancellationToken ct)
    {
        if (r.Id != Guid.Empty && await db.SupplierEntries.AsNoTracking().AnyAsync(e => e.Id == r.Id, ct))
        {
            return await GetAsync(id, claimId, db, ct);
        }

        var (claim, day, problem) = await LoadAsync(id, claimId, r.On, db, clock, ct);
        if (problem is not null)
        {
            return problem;
        }

        if (claim!.Status is not (Raised or Approved or PartReceived))
        {
            return NotNow(claim.Status == Draft ? "Send the claim to the company first." : "This claim is closed.");
        }

        if (r.Id == Guid.Empty || (r.Amount == 0 ? !r.Close || claim.ReceivedAmount == 0 : BadMoney(r.Amount)))
        {
            return Invalid("Amount", "Enter what the company credited.");
        }

        if (claim.ReceivedAmount + r.Amount > claim.Amount)
        {
            return Invalid("Amount", $"That is more than was claimed: at most {claim.Amount - claim.ReceivedAmount:0.00} more.");
        }

        var noteNo = Text(r.CreditNoteNo, 40);
        if (r.Amount > 0)
        {
            claim.ReceivedAmount += r.Amount;
            claim.CreditNoteNo = noteNo is null ? claim.CreditNoteNo : Text(claim.CreditNoteNo is null ? noteNo : $"{claim.CreditNoteNo}, {noteNo}", 120);
            var now = clock.GetUtcNow();
            var text = $"Claim {claim.ClaimNo}{(noteNo is null ? "" : $" · {noteNo}")}";
            db.SupplierEntries.Add(new SupplierEntry
            {
                Id = r.Id, SupplierId = id, Kind = SupplierEntryKind.CreditNote, Amount = -r.Amount, Note = text[..Math.Min(40, text.Length)],
                OccurredAt = day == IndiaTime.Today(clock) ? now : IndiaTime.Day(day).Start.AddHours(12), CreatedByUserId = user.UserId()!.Value,
            });
        }

        var full = claim.ReceivedAmount >= claim.Expected;
        claim.Status = full || r.Close ? Received : PartReceived;
        if (claim.Status == Received)
        {
            claim.SettledOn = day;
        }

        Note(db, claim, full || !r.Close ? "received" : "closed", day, user, amount: r.Amount, note: noteNo);
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, claimId, db, ct);
    }

    /// <summary>The company turned it down. Its sales stay claimed (the company has seen them); the whole expected amount is short.</summary>
    private static async Task<IResult> RejectAsync(Guid id, Guid claimId, ClaimRejectRequest r, AppDbContext db, ClaimsPrincipal user, TimeProvider clock, CancellationToken ct)
    {
        var (claim, day, problem) = await LoadAsync(id, claimId, r.On, db, clock, ct);
        if (problem is not null)
        {
            return problem;
        }

        if (claim!.Status is not (Raised or Approved))
        {
            return NotNow(claim.Status == Draft ? "Delete a draft instead." : "Money already came on this claim: close it short instead.");
        }

        var reason = Text(r.Reason, 200);
        if (reason is null)
        {
            return Invalid("Reason", "Say why the company rejected it.");
        }

        (claim.Status, claim.RejectReason, claim.SettledOn) = (Rejected, reason, day);
        Note(db, claim, "rejected", day, user, note: reason);
        await db.SaveChangesAsync(ct);
        return await GetAsync(id, claimId, db, ct);
    }

    /// <summary>
    /// Claims sent and not yet closed, per company, aged from the day they were sent (0–30, 31–60, over 60 days):
    /// old open claims are where the money is lost. Also what was lost to short payments this financial year.
    /// </summary>
    private static async Task<OpenClaimsDto> OpenAsync(AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var open = await db.CompanyClaims.AsNoTracking().Where(c => Open.Contains(c.Status))
            .Select(c => new { c.SupplierId, c.RaisedOn, Expected = c.ApprovedAmount ?? c.Amount, c.ReceivedAmount }).ToListAsync(ct);
        var ids = open.Select(c => c.SupplierId).Distinct().ToList();
        var names = await db.Suppliers.AsNoTracking().Where(s => ids.Contains(s.Id)).ToDictionaryAsync(s => s.Id, s => s.Name, ct);
        var rows = open.GroupBy(c => c.SupplierId).Select(g =>
        {
            var items = g.Select(c => (Due: Math.Max(0, c.Expected - c.ReceivedAmount), Days: today.DayNumber - (c.RaisedOn ?? today).DayNumber)).ToList();
            return new OpenClaimsRow(g.Key, names.GetValueOrDefault(g.Key, ""), items.Count, items.Sum(i => i.Due), items.Where(i => i.Days <= 30).Sum(i => i.Due),
                items.Where(i => i.Days is > 30 and <= 60).Sum(i => i.Due), items.Where(i => i.Days > 60).Sum(i => i.Due), items.Max(i => i.Days));
        }).OrderByDescending(r => r.OldestDays).ThenByDescending(r => r.Outstanding).ToList();

        var yearStart = new DateOnly(today.Month >= 4 ? today.Year : today.Year - 1, 4, 1);
        var closed = await db.CompanyClaims.AsNoTracking().Where(c => (c.Status == Received || c.Status == Rejected) && c.SettledOn >= yearStart)
            .Select(c => new { Expected = c.ApprovedAmount ?? c.Amount, c.ReceivedAmount }).ToListAsync(ct);
        return new OpenClaimsDto(rows, rows.Sum(r => r.Outstanding), closed.Sum(c => Math.Max(0, c.Expected - c.ReceivedAmount)));
    }
}
