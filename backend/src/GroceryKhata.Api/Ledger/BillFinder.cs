using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>One bill in the search: enough to recognise it before opening it to cancel, return or exchange.</summary>
public sealed record FoundBill(Guid Id, string BillNo, DateTimeOffset OccurredAt, decimal Total, string? CustomerName, string? CustomerPhone,
    int Lines, string Items, bool Cancelled, decimal Due = 0, string Status = "paid", string Sale = "cash", string? Mode = null,
    // "pending": a cheque given for it hasn't cleared; "bounced": one came back and money is due again.
    string? Cheque = null);

/// <summary>A bill with money still due on it, for a payment against chosen bills.</summary>
public sealed record UnpaidBill(Guid Id, string BillNo, DateTimeOffset OccurredAt, decimal Total, decimal Due);

/// <summary>
/// The bills of a period with what came in and what is still due on them: <see cref="Received"/> + <see cref="Due"/> =
/// <see cref="Total"/> (cancelled bills left out). <see cref="Bills"/> is newest first, at most 200.
/// </summary>
/// <see cref="CashCount"/> and <see cref="CreditCount"/>: bills paid in full at the counter, and bills that put something on the khata.
public sealed record BillList(decimal Total, decimal Received, decimal Due, int Count, int PaidCount, int PartialCount, int DueCount, int CancelledCount, IReadOnlyList<FoundBill> Bills,
    int CashCount = 0, int CreditCount = 0, decimal CashTotal = 0, decimal CreditTotal = 0);

/// <summary>
/// Find an old bill when a customer comes back: by bill number, customer name or mobile, or an item on the bill,
/// within a date range. Newest first, at most 50.
/// </summary>
public static class BillFinder
{
    private static readonly TimeSpan India = TimeSpan.FromHours(5.5);

    public static IEndpointRouteBuilder MapBillFinder(this IEndpointRouteBuilder app)
    {
        app.MapGet("/api/v1/bills/find", FindAsync).WithTags("Khata").RequireAuthorization(AppPolicies.ShopMember);
        app.MapGet("/api/v1/bills/list", ListAsync).WithTags("Khata").RequireAuthorization(AppPolicies.ShopMember);
        app.MapGet("/api/v1/customers/{id:guid}/unpaid-bills", UnpaidAsync).WithTags("Khata").RequireAuthorization(AppPolicies.ShopMember);
        return app;
    }

    /// <summary>A customer's bills with money still due today, oldest first: what a payment can be set against.</summary>
    private static async Task<IReadOnlyList<UnpaidBill>> UnpaidAsync(Guid id, AppDbContext db, CancellationToken ct)
    {
        var due = await DueNowAsync(db, [id], ct);
        var ids = due.Where(d => d.Value > 0).Select(d => d.Key).ToList();
        return (await db.Bills.AsNoTracking().Where(b => ids.Contains(b.Id)).OrderBy(b => b.OccurredAt)
                .Select(b => new { b.Id, b.Prefix, b.FinancialYear, b.Number, b.OccurredAt, b.Total }).ToListAsync(ct))
            .Select(b => new UnpaidBill(b.Id, Bill.No(b.Prefix, b.FinancialYear, b.Number), b.OccurredAt, b.Total, due[b.Id])).ToList();
    }

    /// <summary>
    /// The bill list: every bill of the period (and search) with its status today. A credit bill's due is what is still
    /// unpaid of its khata part, khata payments settling the oldest udhaar first (the same rule as dues by age), so a
    /// bill paid off later through the khata shows Paid. Walk-in bills are paid at the counter.
    /// </summary>
    /// <param name="sale">"cash": paid in full when sold; "credit": part or all went on the khata (a credit sale).</param>
    private static async Task<BillList> ListAsync(string? q, DateOnly? from, DateOnly? to, string? status, string? sale, AppDbContext db, CancellationToken ct)
    {
        var bills = Filter(db, q, from, to);
        var rows = await bills.OrderByDescending(b => b.OccurredAt)
            .Select(b => new
            {
                b.Id, b.Prefix, b.FinancialYear, b.Number, b.OccurredAt, b.Total, b.CustomerId, Cancelled = b.CancelledAt != null,
                b.PaidAmount, b.ExchangeCredit, b.PaymentMode, Split = b.Payments != null,
                Customer = db.Customers.Where(c => c.Id == b.CustomerId).Select(c => new { c.Name, c.Phone }).FirstOrDefault(),
                Lines = b.Lines.Count,
                Names = b.Lines.OrderBy(l => l.LineNo).Select(l => l.Name).Take(3).ToList(),
            }).Take(2000).ToListAsync(ct);

        var dueOf = await DueNowAsync(db, rows.Where(r => r.CustomerId != null).Select(r => r.CustomerId!.Value).Distinct().ToList(), ct);
        var billIds = rows.Select(r => r.Id).ToList();
        var cheques = (await (from a in db.PaymentAllocations.AsNoTracking()
                              where billIds.Contains(a.BillId)
                              join e in db.LedgerEntries.AsNoTracking() on a.LedgerEntryId equals e.Id
                              where (e.ChequeStatus == ChequeStatus.Pending && !db.LedgerEntries.Any(r => r.ReversesEntryId == e.Id)) || e.ChequeStatus == ChequeStatus.Bounced
                              select new { a.BillId, e.ChequeStatus }).ToListAsync(ct)).ToLookup(x => x.BillId, x => x.ChequeStatus);
        var found = rows.Select(b =>
        {
            var due = b.Cancelled ? 0 : dueOf.GetValueOrDefault(b.Id);
            var state = b.Cancelled ? "cancelled" : due <= 0 ? "paid" : due < b.Total ? "partial" : "due";
            // A walk-in bill is always paid at the counter; a customer's bill is a credit sale when less than its total was paid then.
            var credit = b.CustomerId != null && b.PaidAmount + b.ExchangeCredit < b.Total;
            var mode = b.Split ? "split" : b.PaidAmount > 0 || b.CustomerId == null ? (b.PaymentMode ?? PaymentMode.Cash).ToString().ToLowerInvariant() : null;
            return new FoundBill(b.Id, Bill.No(b.Prefix, b.FinancialYear, b.Number), b.OccurredAt, b.Total, b.Customer?.Name, b.Customer?.Phone,
                b.Lines, string.Join(", ", b.Names) + (b.Lines > 3 ? $" +{b.Lines - 3}" : ""), b.Cancelled, due, state, credit ? "credit" : "cash", mode,
                b.Cancelled ? null : cheques[b.Id].Contains(ChequeStatus.Pending) ? "pending" : due > 0 && cheques[b.Id].Contains(ChequeStatus.Bounced) ? "bounced" : null);
        }).ToList();

        var live = found.Where(b => !b.Cancelled).ToList();
        var total = live.Sum(b => b.Total);
        var dueTotal = live.Sum(b => b.Due);
        var shown = string.IsNullOrEmpty(status) || status == "all" ? found : found.Where(b => b.Status == status).ToList();
        if (sale is "cash" or "credit")
        {
            shown = shown.Where(b => b.Sale == sale).ToList();
        }

        return new BillList(total, total - dueTotal, dueTotal, live.Count, found.Count(b => b.Status == "paid"), found.Count(b => b.Status == "partial"),
            found.Count(b => b.Status == "due"), found.Count(b => b.Cancelled), shown.Take(200).ToList(),
            live.Count(b => b.Sale == "cash"), live.Count(b => b.Sale == "credit"), live.Where(b => b.Sale == "cash").Sum(b => b.Total), live.Where(b => b.Sale == "credit").Sum(b => b.Total));
    }

    /// <summary>
    /// What is still unpaid today of each bill's khata part, for these customers: their khata worked through oldest first,
    /// payments clearing the oldest udhaar, except the parts a customer set against bills they chose, which pay those
    /// bills first (<see cref="Ageing"/>). A cancelled bill's entries cancel each other and are left out.
    /// </summary>
    internal static async Task<Dictionary<Guid, decimal>> DueNowAsync(AppDbContext db, List<Guid> customerIds, CancellationToken ct)
    {
        var due = new Dictionary<Guid, decimal>();
        if (customerIds.Count == 0)
        {
            return due;
        }

        foreach (var (_, entries) in await Ageing.EntriesAsync(db, customerIds, ct))
        {
            foreach (var piece in Ageing.Unpaid(entries).Where(p => p.Bill is not null))
            {
                due[piece.Bill!.Value] = due.GetValueOrDefault(piece.Bill.Value) + piece.Amount;
            }
        }

        return due;
    }

    private static IQueryable<Bill> Filter(AppDbContext db, string? q, DateOnly? from, DateOnly? to)
    {
        var bills = db.Bills.AsNoTracking().AsQueryable();
        if (from is { } f)
        {
            var start = new DateTimeOffset(f.ToDateTime(TimeOnly.MinValue), India).ToUniversalTime();
            bills = bills.Where(b => b.OccurredAt >= start);
        }

        if (to is { } t)
        {
            var end = new DateTimeOffset(t.AddDays(1).ToDateTime(TimeOnly.MinValue), India).ToUniversalTime();
            bills = bills.Where(b => b.OccurredAt < end);
        }

        var text = q?.Trim() ?? "";
        if (text.Length > 0)
        {
            var parts = text.Split('/');
            int? number = int.TryParse(parts[^1], out var n) && n > 0 ? n : null;
            var year = parts.Length >= 2 ? parts[^2] : null;
            var (shortName, shortNumber, shortYear) = BillNumbers.Read(text) ?? default;
            var like = $"%{text.Replace("%", "").Replace("_", "")}%";
            bills = bills.Where(b =>
                (number != null && b.Number == number && (year == null || b.FinancialYear == year))
                || (shortName != null && b.Prefix == shortName && b.Number == shortNumber && (shortYear == null || b.FinancialYear == shortYear))
                || db.Customers.Any(c => c.Id == b.CustomerId && (EF.Functions.ILike(c.Name, like) || (c.Phone != null && EF.Functions.ILike(c.Phone, like))))
                || b.Lines.Any(l => EF.Functions.ILike(l.Name, like)));
        }

        return bills;
    }

    private static async Task<IReadOnlyList<FoundBill>> FindAsync(string? q, DateOnly? from, DateOnly? to, AppDbContext db, CancellationToken ct)
    {
        // "0042", "42", "2026-27/0042" or "MB/2026-27/0042" or "GE042/26-27": the bill number. Digits also match a mobile number.
        var bills = Filter(db, q, from, to);
        var found = await bills.OrderByDescending(b => b.OccurredAt).Take(50)
            .Select(b => new
            {
                b.Id, b.Prefix, b.FinancialYear, b.Number, b.OccurredAt, b.Total, Cancelled = b.CancelledAt != null,
                Customer = db.Customers.Where(c => c.Id == b.CustomerId).Select(c => new { c.Name, c.Phone }).FirstOrDefault(),
                Lines = b.Lines.Count,
                Names = b.Lines.OrderBy(l => l.LineNo).Select(l => l.Name).Take(3).ToList(),
            }).ToListAsync(ct);
        return found.Select(b => new FoundBill(b.Id, Bill.No(b.Prefix, b.FinancialYear, b.Number), b.OccurredAt, b.Total, b.Customer?.Name, b.Customer?.Phone,
            b.Lines, string.Join(", ", b.Names) + (b.Lines > 3 ? $" +{b.Lines - 3}" : ""), b.Cancelled)).ToList();
    }
}
