using GroceryKhata.Api.Common;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>A bill in the claim that is not yet marked reported in the company portal: its claim money may be lost.</summary>
public sealed record UnreportedBill(Guid BillId, string BillNo, DateOnly BillDate, string? Customer);

/// <summary>
/// A draft claim as the helper fills the portal's claim header with it: Ref No (our claim no.), Ref Date (the day it
/// was made), the period, the amount and remarks. The portal fills the item list by itself from the period's
/// Distributor Sales, so bills not reported there are listed to warn about.
/// </summary>
public sealed record PortalClaimDto(Guid Id, string RefNo, DateOnly RefDate, DateOnly From, DateOnly To, decimal Amount, string? Remarks, IReadOnlyList<UnreportedBill> Unreported);

/// <summary>The dealer sent the claim in the portal; <see cref="DcNo"/> is the number the portal gave it.</summary>
public sealed record PortalClaimSentRequest(string? DcNo, DateOnly? On = null);

public static class PortalClaims
{
    /// <summary>Bills in these claims with no "reported" mark for the company, by claim.</summary>
    internal static async Task<Dictionary<Guid, List<UnreportedBill>>> UnreportedAsync(AppDbContext db, Guid supplierId, IReadOnlyCollection<Guid> claimIds, CancellationToken ct)
    {
        var bills = await db.CompanyClaimLines.AsNoTracking().Where(l => claimIds.Contains(l.ClaimId))
            .Select(l => new { l.ClaimId, l.BillId, l.BillNo, l.BillDate, l.Customer }).Distinct().ToListAsync(ct);
        var ids = bills.Select(b => b.BillId).Distinct().ToList();
        var reported = (await db.CompanyBillReports.AsNoTracking().Where(m => m.SupplierId == supplierId && ids.Contains(m.BillId) && m.Status == CompanyBillReport.Reported)
            .Select(m => m.BillId).ToListAsync(ct)).ToHashSet();
        return bills.Where(b => !reported.Contains(b.BillId)).GroupBy(b => b.ClaimId)
            .ToDictionary(g => g.Key, g => g.DistinctBy(b => b.BillId).OrderBy(b => b.BillDate).ThenBy(b => b.BillNo).Select(b => new UnreportedBill(b.BillId, b.BillNo, b.BillDate, b.Customer)).ToList());
    }

    /// <summary>The company's draft claims, oldest first, ready for the portal's claim header.</summary>
    internal static async Task<IResult> ListAsync(Guid supplierId, AppDbContext db, CancellationToken ct)
    {
        var claims = await db.CompanyClaims.AsNoTracking().Where(c => c.SupplierId == supplierId && c.Status == CompanyClaims.Draft).OrderBy(c => c.From).ThenBy(c => c.Number).ToListAsync(ct);
        var unreported = await UnreportedAsync(db, supplierId, claims.Select(c => c.Id).ToList(), ct);
        return TypedResults.Ok(claims.Select(c => new PortalClaimDto(c.Id, c.ClaimNo, IndiaTime.DayOf(c.CreatedAt), c.From, c.To, c.Amount, c.Note,
            unreported.GetValueOrDefault(c.Id) ?? [])).ToList());
    }

    /// <summary>
    /// After the dealer's own "Claim Is Sent": the claim becomes Raised, with the portal's DC number as the company's
    /// ref. Sent again with the same number, nothing changes; a claim already raised under another number is refused.
    /// </summary>
    internal static async Task<IResult> SentAsync(Guid supplierId, Guid claimId, PortalClaimSentRequest r, string device, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var dcNo = r.DcNo?.Trim();
        if (dcNo is not { Length: >= 1 and <= 60 })
        {
            return Invalid("DcNo", "The portal's DC number is needed.");
        }

        var claim = await db.CompanyClaims.SingleOrDefaultAsync(c => c.Id == claimId && c.SupplierId == supplierId, ct);
        if (claim is null)
        {
            return TypedResults.NotFound();
        }

        if (claim.Status != CompanyClaims.Draft)
        {
            return claim.CompanyRef == dcNo ? TypedResults.NoContent() : TypedResults.Conflict(new { message = "This claim was already sent." });
        }

        var today = IndiaTime.Today(clock);
        var day = r.On is { } on && on <= today && on >= claim.From ? on : today;
        (claim.Status, claim.RaisedOn, claim.CompanyRef) = (CompanyClaims.Raised, day, dcNo);
        db.CompanyClaimEvents.Add(new CompanyClaimEvent { ClaimId = claim.Id, Kind = "raised", On = day, ByUserId = Guid.Empty, Note = $"In the portal by helper: {device}" });
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }
}
