using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// A machine sold under a government subsidy scheme (SMAM, a state DBT portal). The subsidy is paid by DBT into the
/// farmer's bank account after the officials verify the sale, so it never changes the bill: this only tracks the
/// paperwork the dealer does on the portal (serial picked, invoice, receipt and joint photo uploaded) until it is paid.
/// </summary>
public sealed class BillSubsidy : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid BillId { get; set; }

    /// <summary>"SMAM", "State DBT", "CHC".</summary>
    public required string Scheme { get; set; }

    public string? ApplicationNo { get; set; }

    /// <summary>The farmer on the application, when not the bill's customer.</summary>
    public string? FarmerName { get; set; }

    public decimal? SubsidyAmount { get; set; }

    public SubsidyStatus Status { get; set; }

    /// <summary>The day the status last changed.</summary>
    public DateOnly StatusOn { get; set; }

    public string? Note { get; set; }
}

public enum SubsidyStatus
{
    Applied,
    DocumentsUploaded,
    Verified,
    Paid,
    Rejected,
}

public sealed record SubsidyRequest(string? Scheme, string? ApplicationNo, string? FarmerName, decimal? SubsidyAmount, SubsidyStatus? Status, string? Note);

public sealed record SubsidyDto(
    Guid Id, Guid BillId, string? BillNo, DateTimeOffset BillAt, decimal BillTotal, Guid? CustomerId, string? CustomerName, string? CustomerPhone,
    IReadOnlyList<string> Serials, string Scheme, string? ApplicationNo, string? FarmerName, decimal? SubsidyAmount, SubsidyStatus Status, DateOnly StatusOn,
    int DaysInStatus, string? Note, DateTimeOffset UpdatedAt);

public sealed record SubsidySummaryDto(int Applied, int DocumentsUploaded, int Verified, int Paid, int Rejected, decimal PendingAmount);

public sealed record DueOnRequest(DateOnly? DueOn);

public static class Subsidies
{
    public static IEndpointRouteBuilder MapSubsidies(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1").WithTags("Subsidies").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("/subsidies", ListAsync);
        group.MapGet("/subsidies/summary", SummaryAsync);
        group.MapPut("/bills/{billId:guid}/subsidy", PutAsync);
        group.MapDelete("/bills/{billId:guid}/subsidy", DeleteAsync);
        group.MapPut("/bills/{billId:guid}/due-on", PutDueOnAsync);
        return app;
    }

    private static string? Clean(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();

    private static async Task<IReadOnlyList<SubsidyDto>> ListAsync(AppDbContext db, TimeProvider clock, SubsidyStatus? status, CancellationToken ct)
    {
        var query = db.BillSubsidies.AsNoTracking();
        if (status is { } st) query = query.Where(s => s.Status == st);
        var list = await query.OrderBy(s => s.StatusOn).ThenByDescending(s => s.UpdatedAt).Take(500).ToListAsync(ct);
        return await ToDtosAsync(db, clock, list, ct);
    }

    private static async Task<IReadOnlyList<SubsidyDto>> ToDtosAsync(AppDbContext db, TimeProvider clock, List<BillSubsidy> list, CancellationToken ct)
    {
        var billIds = list.Select(s => s.BillId).ToList();
        var bills = await db.Bills.AsNoTracking().Where(b => billIds.Contains(b.Id))
            .Select(b => new { b.Id, b.Prefix, b.FinancialYear, b.Number, b.OccurredAt, b.Total, b.CustomerId }).ToDictionaryAsync(b => b.Id, ct);
        var customerIds = bills.Values.Where(b => b.CustomerId != null).Select(b => b.CustomerId!.Value).Distinct().ToList();
        var customers = await db.Customers.AsNoTracking().Where(c => customerIds.Contains(c.Id)).Select(c => new { c.Id, c.Name, c.Phone }).ToDictionaryAsync(c => c.Id, ct);
        var serials = (await db.ProductSerials.AsNoTracking().Where(s => s.BillId != null && billIds.Contains(s.BillId.Value))
            .Select(s => new { BillId = s.BillId!.Value, s.SerialNo }).ToListAsync(ct)).ToLookup(s => s.BillId, s => s.SerialNo);
        var today = IndiaTime.Today(clock);
        return list.Where(s => bills.ContainsKey(s.BillId)).Select(s =>
        {
            var b = bills[s.BillId];
            var c = b.CustomerId is { } cid ? customers.GetValueOrDefault(cid) : null;
            return new SubsidyDto(s.Id, s.BillId, Bill.No(b.Prefix, b.FinancialYear, b.Number), b.OccurredAt, b.Total, b.CustomerId, c?.Name, c?.Phone,
                serials[s.BillId].ToList(), s.Scheme, s.ApplicationNo, s.FarmerName, s.SubsidyAmount, s.Status, s.StatusOn, Math.Max(0, today.DayNumber - s.StatusOn.DayNumber),
                s.Note, s.UpdatedAt);
        }).ToList();
    }

    private static async Task<SubsidySummaryDto> SummaryAsync(AppDbContext db, CancellationToken ct)
    {
        var rows = await db.BillSubsidies.AsNoTracking().GroupBy(s => s.Status)
            .Select(g => new { Status = g.Key, Count = g.Count(), Amount = g.Sum(s => s.SubsidyAmount ?? 0) }).ToListAsync(ct);
        int Count(SubsidyStatus st) => rows.FirstOrDefault(r => r.Status == st)?.Count ?? 0;
        var pending = rows.Where(r => r.Status is not (SubsidyStatus.Paid or SubsidyStatus.Rejected)).Sum(r => r.Amount);
        return new SubsidySummaryDto(Count(SubsidyStatus.Applied), Count(SubsidyStatus.DocumentsUploaded), Count(SubsidyStatus.Verified), Count(SubsidyStatus.Paid),
            Count(SubsidyStatus.Rejected), pending);
    }

    private static async Task<IResult> PutAsync(Guid billId, SubsidyRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var bill = await db.Bills.AsNoTracking().Where(b => b.Id == billId).Select(b => new { b.CancelledAt, b.CustomerId }).SingleOrDefaultAsync(ct);
        if (bill is null) return TypedResults.NotFound();
        if (bill.CancelledAt is not null) return Invalid("BillId", "This bill was cancelled.");
        if (Clean(request.Scheme) is not { Length: >= 2 and <= 80 } scheme) return Invalid("Scheme", "Enter the scheme (SMAM, State DBT…).");
        if (Clean(request.ApplicationNo) is { Length: > 60 }) return Invalid("ApplicationNo", "The application number is at most 60 letters.");
        if (Clean(request.FarmerName) is { Length: > 80 }) return Invalid("FarmerName", "The farmer's name is at most 80 letters.");
        if (Clean(request.Note) is { Length: > 300 }) return Invalid("Note", "A note is at most 300 letters.");
        if (request.SubsidyAmount is { } amount && (amount < 0 || amount > 99_999_999 || decimal.Round(amount, 2) != amount))
        {
            return Invalid("SubsidyAmount", "Enter the subsidy amount in rupees.");
        }

        var now = clock.GetUtcNow();
        var today = IndiaTime.Today(clock);
        var status = request.Status ?? SubsidyStatus.Applied;
        var farmer = Clean(request.FarmerName);
        if (farmer is null && bill.CustomerId is { } cid)
        {
            farmer = await db.Customers.AsNoTracking().Where(c => c.Id == cid).Select(c => c.Name).SingleOrDefaultAsync(ct);
        }

        var row = await db.BillSubsidies.SingleOrDefaultAsync(s => s.BillId == billId, ct);
        if (row is null)
        {
            row = new BillSubsidy { BillId = billId, Scheme = scheme, Status = status, StatusOn = today, CreatedAt = now };
            db.BillSubsidies.Add(row);
        }
        else if (row.Status != status)
        {
            row.Status = status;
            row.StatusOn = today;
        }

        row.Scheme = scheme;
        row.ApplicationNo = Clean(request.ApplicationNo);
        row.FarmerName = farmer is { Length: > 80 } ? farmer[..80] : farmer;
        row.SubsidyAmount = request.SubsidyAmount;
        row.Note = Clean(request.Note);
        row.UpdatedAt = now;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok((await ToDtosAsync(db, clock, [row], ct))[0]);
    }

    private static async Task<IResult> DeleteAsync(Guid billId, AppDbContext db, CancellationToken ct)
    {
        await db.BillSubsidies.Where(s => s.BillId == billId).ExecuteDeleteAsync(ct);
        return TypedResults.NoContent();
    }

    /// <summary>Sets or clears when a bill's khata part is due (harvest-time credit): not before the bill, at most 400 days after it.</summary>
    private static async Task<IResult> PutDueOnAsync(Guid billId, DueOnRequest request, AppDbContext db, CancellationToken ct)
    {
        var bill = await db.Bills.SingleOrDefaultAsync(b => b.Id == billId, ct);
        if (bill is null) return TypedResults.NotFound();
        if (bill.CancelledAt is not null) return Invalid("BillId", "This bill was cancelled.");
        var billDay = DateOnly.FromDateTime(bill.OccurredAt.ToOffset(IndiaTime.Offset).DateTime);
        if (request.DueOn is { } due && (due < billDay || due > billDay.AddDays(400)))
        {
            return Invalid("DueOn", "The due date can't be before the bill, or more than 400 days after it.");
        }

        bill.DueOn = request.DueOn;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new DueOnRequest(bill.DueOn));
    }
}
