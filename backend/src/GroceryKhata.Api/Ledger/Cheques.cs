using System.Security.Claims;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// A customer's cheque, as the cheque list shows it. <see cref="Days"/>: how long a cheque in hand has been in hand, or one
/// at the bank has waited there. <see cref="Late"/>: the bank has had it longer than cheques usually take.
/// <see cref="ValidTill"/>: the last day the bank takes a cheque that is still in hand (three months from its date).
/// </summary>
public sealed record ChequeView(
    Guid Id, Guid CustomerId, string Customer, decimal Amount, string? ChequeNo, string? Bank, DateOnly? ChequeDate,
    ChequeStatus Status, DateTimeOffset ReceivedAt, DateTimeOffset? SettledAt, string? BounceNote,
    DateOnly? DepositedOn = null, string? Account = null, int Days = 0, bool Late = false, DateOnly? ValidTill = null, IReadOnlyList<ChequeBill>? Bills = null);

/// <summary>A bill the cheque was given for.</summary>
public sealed record ChequeBill(Guid Id, string BillNo);

/// <summary><c>PostDated*</c>: the pending cheques dated after today, which the bank won't pay yet (part of the pending totals).</summary>
/// <see cref="Accounts"/>: the shop's bank accounts, to say where a cheque was paid in; <see cref="Account"/>: the one cheques usually go to.
public sealed record ChequeListDto(IReadOnlyList<ChequeView> Cheques, decimal PendingAmount, int PendingCount, decimal PostDatedAmount = 0, int PostDatedCount = 0,
    IReadOnlyList<BankAccountView>? Accounts = null, string? Account = null);

/// <summary><see cref="On"/>: the day the bank credited or returned it; null for today.</summary>
public sealed record SettleChequeRequest(string? Reason, DateOnly? On = null);

/// <summary><see cref="On"/> null for today; <see cref="Account"/> null for the account cheques usually go to.</summary>
public sealed record DepositChequeRequest(DateOnly? On = null, string? Account = null);

/// <summary>
/// Customers' cheques: handed over (pending, in hand), paid in at the shop's bank (pending, at the bank), then cleared or
/// bounced. A pending cheque already lowers what the customer owes, but reaches the bank book only when the owner marks it
/// cleared; a bounce puts it back on the khata and opens the bills it was for again.
/// </summary>
public static class Cheques
{
    /// <summary>A cheque usually clears within a working day; after this many the owner is told to ask the bank.</summary>
    public const int UsualWorkingDays = 2;

    public static IEndpointRouteBuilder MapCheques(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/cheques").WithTags("Khata").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("", ListAsync);
        // Settling a cheque changes the books and the customer's khata: the owner's call.
        group.MapPost("/{id:guid}/deposit", async (Guid id, DepositChequeRequest? request, LedgerService ledger, TimeProvider clock, CancellationToken ct) =>
            (await ledger.DepositChequeAsync(id, request?.On ?? IndiaTime.Today(clock), request?.Account, ct)).ToHttp($"/api/v1/cheques/{id}"))
            .RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPost("/{id:guid}/undo-deposit", async (Guid id, LedgerService ledger, CancellationToken ct) =>
            (await ledger.DepositChequeAsync(id, null, null, ct)).ToHttp($"/api/v1/cheques/{id}"))
            .RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPost("/{id:guid}/clear", async (Guid id, SettleChequeRequest? request, ClaimsPrincipal user, LedgerService ledger, ITenantContext tenant, HttpContext http, CancellationToken ct) =>
        {
            var result = await ledger.SettleChequeAsync(id, true, null, user.UserId()!.Value, ct, request?.On);
            // The money is in now, so the customer's WhatsApp receipt goes now (if the shop switched receipts on).
            if (result.Value is not null && !result.Replayed)
            {
                Planner.AutoWhatsApp.Queue(http.RequestServices, new Planner.AutoWhatsAppJob(tenant.ShopId, "receipt", null, id));
            }

            return result.ToHttp($"/api/v1/cheques/{id}");
        }).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPost("/{id:guid}/bounce", async (Guid id, SettleChequeRequest request, ClaimsPrincipal user, LedgerService ledger, CancellationToken ct) =>
            (await ledger.SettleChequeAsync(id, false, request.Reason, user.UserId()!.Value, ct, request.On)).ToHttp($"/api/v1/cheques/{id}"))
            .RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    /// <summary>Cheques not settled yet (and not removed from the khata), what they add up to, and how many are still in hand.</summary>
    public static async Task<(decimal Amount, int Count, int InHand, decimal InHandAmount)> PendingAsync(AppDbContext db, CancellationToken ct)
    {
        var pending = await db.LedgerEntries.AsNoTracking().Where(e => e.ChequeStatus == ChequeStatus.Pending && e.ReversesEntryId == null
            && !db.LedgerEntries.Any(r => r.ReversesEntryId == e.Id)).Select(e => new { Amount = -e.Amount, InHand = e.ChequeDepositedOn == null }).ToListAsync(ct);
        return (pending.Sum(p => p.Amount), pending.Count, pending.Count(p => p.InHand), pending.Where(p => p.InHand).Sum(p => p.Amount));
    }

    /// <summary>The cheques given for a bill, oldest first (one removed from the khata is not among them).</summary>
    internal static async Task<IReadOnlyList<BillChequeDto>?> OfBillAsync(AppDbContext db, Guid billId, CancellationToken ct)
    {
        var rows = await (from a in db.PaymentAllocations.AsNoTracking()
                          where a.BillId == billId
                          join e in db.LedgerEntries.AsNoTracking() on a.LedgerEntryId equals e.Id
                          where e.PaymentMode == PaymentMode.Cheque && e.ChequeStatus != null
                              && !db.LedgerEntries.Any(r => r.ReversesEntryId == e.Id && r.ChequeStatus != ChequeStatus.Bounced)
                          orderby e.OccurredAt
                          select new BillChequeDto(e.ChequeNo, e.ChequeBank, a.Amount, e.ChequeStatus!.Value, e.ChequeDepositedOn, e.ChequeSettledAt)).ToListAsync(ct);
        return rows.Count == 0 ? null : rows;
    }

    /// <summary>
    /// Working days after <paramref name="from"/> up to <paramref name="to"/>: Sundays and the second and fourth Saturdays,
    /// when banks are shut across India, are left out. A state's own holidays are not known here.
    /// </summary>
    public static int WorkingDays(DateOnly from, DateOnly to)
    {
        var count = 0;
        for (var day = from.AddDays(1); day <= to; day = day.AddDays(1))
        {
            var shut = day.DayOfWeek == DayOfWeek.Sunday || (day.DayOfWeek == DayOfWeek.Saturday && (day.Day - 1) / 7 is 1 or 3);
            count += shut ? 0 : 1;
        }

        return count;
    }

    /// <summary>Pending cheques first (oldest cheque date first), then the last 90 days' cleared and bounced ones.</summary>
    private static async Task<ChequeListDto> ListAsync(AppDbContext db, ITenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var since = clock.GetUtcNow().AddDays(-90);
        var rows = await (from e in db.LedgerEntries.AsNoTracking()
                          where e.PaymentMode == PaymentMode.Cheque && e.ReversesEntryId == null && e.Kind == LedgerEntryKind.Payment
                              && !db.LedgerEntries.Any(r => r.ReversesEntryId == e.Id && r.ChequeStatus != ChequeStatus.Bounced)
                              && (e.ChequeStatus == ChequeStatus.Pending || e.ChequeSettledAt >= since)
                          join c in db.Customers.AsNoTracking() on e.CustomerId equals c.Id
                          select new { e, c.Name }).ToListAsync(ct);
        var bounceNotes = await db.LedgerEntries.AsNoTracking()
            .Where(r => r.ChequeStatus == ChequeStatus.Bounced && r.ReversesEntryId != null && r.OccurredAt >= since)
            .ToDictionaryAsync(r => r.ReversesEntryId!.Value, r => r.Note, ct);
        var ids = rows.Select(r => r.e.Id).ToList();
        var bills = (await (from a in db.PaymentAllocations.AsNoTracking()
                            where ids.Contains(a.LedgerEntryId)
                            join b in db.Bills.AsNoTracking() on a.BillId equals b.Id
                            orderby b.OccurredAt
                            select new { a.LedgerEntryId, b.Id, b.Prefix, b.FinancialYear, b.Number }).ToListAsync(ct))
            .ToLookup(b => b.LedgerEntryId, b => new ChequeBill(b.Id, Bill.No(b.Prefix, b.FinancialYear, b.Number)));
        var list = rows.Where(r => r.e.ChequeStatus == ChequeStatus.Pending).OrderBy(r => r.e.ChequeDate ?? IndiaTime.DayOf(r.e.OccurredAt))
            .Concat(rows.Where(r => r.e.ChequeStatus != ChequeStatus.Pending).OrderByDescending(r => r.e.ChequeSettledAt))
            .Select(r =>
            {
                var received = IndiaTime.DayOf(r.e.OccurredAt);
                var waiting = r.e.ChequeStatus == ChequeStatus.Pending;
                return new ChequeView(r.e.Id, r.e.CustomerId, r.Name, -r.e.Amount, r.e.ChequeNo, r.e.ChequeBank, r.e.ChequeDate, r.e.ChequeStatus ?? ChequeStatus.Pending,
                    r.e.OccurredAt, r.e.ChequeSettledAt, bounceNotes.GetValueOrDefault(r.e.Id),
                    r.e.ChequeDepositedOn, r.e.ChequeAccount, waiting ? Math.Max(0, today.DayNumber - (r.e.ChequeDepositedOn ?? received).DayNumber) : 0,
                    waiting && r.e.ChequeDepositedOn is { } paidIn && WorkingDays(paidIn, today) > UsualWorkingDays,
                    waiting && r.e.ChequeDepositedOn is null ? (r.e.ChequeDate ?? received).AddMonths(3) : null,
                    bills[r.e.Id].ToList());
            }).ToList();
        var pending = list.Where(c => c.Status == ChequeStatus.Pending).ToList();
        var postDated = pending.Where(c => c.ChequeDate > today).ToList();
        var setup = await BankBook.SetupAsync(db, tenant, ct);
        return new ChequeListDto(list, pending.Sum(c => c.Amount), pending.Count, postDated.Sum(c => c.Amount), postDated.Count,
            setup.Accounts.Select(a => new BankAccountView(a.Id, a.Name)).ToList(), setup.Cheque);
    }
}
