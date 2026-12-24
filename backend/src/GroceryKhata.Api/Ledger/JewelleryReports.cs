using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

// Phase 4 of the jewellery counter: the reports that keep a jeweller on the right side of the law, and stock by karat.
// Cash taken from each customer is added up by month and by financial year (April–March): PMLA asks a jeweller to keep
// and report cash dealings of ₹10 lakh or more with one person, and the yearly SFT return lists people who paid more
// than ₹2 lakh in cash. Kerala asks for an e-way bill to move gold worth ₹10 lakh or more inside the state.

public sealed record StockByKaratDto(string Metal, int Purity, int Pieces, int OnApproval, decimal Gross, decimal Net, decimal Fine, decimal? RatePerGram, decimal? Value);
public sealed record MetalTotalsDto(string Metal, int Pieces, decimal Gross, decimal Net, decimal Fine, decimal Value, decimal Loose, decimal WithParties, decimal OwedToParties);
public sealed record StockReportDto(IReadOnlyList<StockByKaratDto> Lines, IReadOnlyList<MetalTotalsDto> Totals, bool RatesMissing, IReadOnlyList<WaitingMetalDto>? Waiting = null);

/// <summary>Supplier lots' pieces not weighed and tagged yet: not in the lines or totals.</summary>
public sealed record WaitingMetalDto(string Metal, int Purity, int Pieces, decimal Gross);
public sealed record SalesByKaratDto(string Metal, int Purity, int Pieces, decimal Gross, decimal Net, decimal Fine, decimal Taxable, decimal Gst);
public sealed record SalesReportDto(int Fy, DateOnly From, DateOnly To, IReadOnlyList<SalesByKaratDto> Lines, decimal OldMetalBought, decimal OldMetalFine);
public sealed record CashCustomerDto(
    Guid? CustomerId, string Name, string? Phone, string? Pan, int Bills, decimal BillsCash, decimal KhataCash, decimal GirviCash, decimal Total,
    IReadOnlyList<decimal> Months, bool PmlaMonth, bool PmlaYear, bool Sft);
/// <summary>One lot of old metal bought: on a sale bill (<see cref="Source"/> "bill") or a purchase voucher ("voucher").</summary>
public sealed record OldMetalRowDto(
    DateTimeOffset At, string Source, string Ref, Guid? BillId, string Name, string? Pan, string? Description, string Metal,
    decimal Gross, decimal Reading, decimal Fine, decimal RatePerGram, decimal DeductionPercent, decimal Value);
public sealed record OldMetalTotalsDto(string Metal, int Lots, decimal Gross, decimal Fine, decimal Value, decimal OnBills, decimal OnVouchers);
public sealed record OldMetalRegisterDto(int Fy, DateOnly From, DateOnly To, IReadOnlyList<OldMetalRowDto> Rows, IReadOnlyList<OldMetalTotalsDto> Totals);
public sealed record CashReportDto(int Fy, DateOnly From, DateOnly To, decimal PmlaLimit, decimal SftLimit, IReadOnlyList<CashCustomerDto> Customers, decimal WalkInCash);

public static class JewelleryReportEndpoints
{
    /// <summary>PMLA: cash dealings of ₹10 lakh or more with one person, in one go or linked (here: a month, and a year).</summary>
    public const decimal PmlaLimit = 1_000_000m;

    /// <summary>SFT (Rule 114E): cash of more than ₹2 lakh from one person for goods.</summary>
    public const decimal SftLimit = 200_000m;

    /// <summary>Kerala: an e-way bill for gold moved inside the state when the consignment is worth ₹10 lakh or more.</summary>
    public const decimal KeralaEwayFrom = 1_000_000m;

    public static bool IsKerala(string? state, string? gstin) =>
        (state is not null && state.Trim().Equals("Kerala", StringComparison.OrdinalIgnoreCase)) || (gstin is { Length: >= 2 } g && g.StartsWith("32", StringComparison.Ordinal));

    /// <summary>The financial year starting in April of <paramref name="fy"/>; by default the one running today.</summary>
    public static (int Fy, DateOnly From, DateOnly To) Year(int? fy, TimeProvider clock)
    {
        var today = IndiaTime.Today(clock);
        var year = fy ?? (today.Month >= 4 ? today.Year : today.Year - 1);
        return (year, new DateOnly(year, 4, 1), new DateOnly(year + 1, 3, 31));
    }

    public static IEndpointRouteBuilder MapJewelleryReports(this IEndpointRouteBuilder app)
    {
        var g = app.MapGroup("/api/v1/jewellery/reports").WithTags("Jewellery").RequireAuthorization(AppPolicies.ShopMember);
        g.MapGet("/stock", StockAsync);
        g.MapGet("/sales", SalesAsync);
        // Each customer's yearly cash and PAN: the owner's to see, not the counter staff's.
        g.MapGet("/cash", CashAsync).RequireAuthorization(AppPolicies.ShopOwner);
        // Names and PANs of sellers: the owner's register.
        g.MapGet("/old-metal", OldMetalAsync).RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    private static decimal Fine(decimal net, int purity) => JewelleryMath.Grams(net * purity / 1000m);

    /// <summary>Pieces in stock by metal and purity, with fine weight and today's value; then loose metal and metal with karigars and traders.</summary>
    private static async Task<IResult> StockAsync(AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var pieces = await db.JewelleryPieces.AsNoTracking().Where(p => p.SoldBillId == null).Select(p => new { p.Id, p.Metal, p.Purity, p.Gross, p.Stone }).ToListAsync(ct);
        var ids = pieces.Select(p => p.Id).ToList();
        var out_ = (await db.ApprovalItems.AsNoTracking().Where(i => ids.Contains(i.PieceId) && i.ReturnedAt == null && i.SoldBillId == null).Select(i => i.PieceId).ToListAsync(ct)).ToHashSet();
        var rates = (await JewelleryEndpoints.CurrentRatesAsync(db, clock, ct)).Current.ToDictionary(r => (r.Metal, r.Purity), r => r.SellPerGram);
        var lines = pieces.GroupBy(p => (p.Metal, p.Purity)).OrderBy(x => x.Key.Metal).ThenByDescending(x => x.Key.Purity).Select(x =>
        {
            var net = x.Sum(p => p.Gross - p.Stone);
            decimal? rate = rates.TryGetValue(x.Key, out var r) ? r : null;
            return new StockByKaratDto(x.Key.Metal, x.Key.Purity, x.Count(), x.Count(p => out_.Contains(p.Id)), JewelleryMath.Grams(x.Sum(p => p.Gross)), JewelleryMath.Grams(net), Fine(net, x.Key.Purity),
                rate, rate is { } v ? decimal.Round(net * v, 0) : null);
        }).ToList();

        var loose = (await JewelleryWorkshopEndpoints.LooseMetalAsync(db, ct)).ToDictionary(l => l.Metal, l => l.Fine);
        var balances = await db.MetalMoves.AsNoTracking().Where(m => m.PartyId != null).GroupBy(m => new { m.PartyId, m.Metal }).Select(x => new { x.Key.Metal, Fine = x.Sum(m => m.BalanceEffect) }).ToListAsync(ct);
        var totals = new[] { "gold", "silver" }.Select(metal =>
        {
            var ls = lines.Where(l => l.Metal == metal).ToList();
            return new MetalTotalsDto(metal, ls.Sum(l => l.Pieces), ls.Sum(l => l.Gross), ls.Sum(l => l.Net), ls.Sum(l => l.Fine), ls.Sum(l => l.Value ?? 0), loose.GetValueOrDefault(metal),
                JewelleryMath.Grams(balances.Where(b => b.Metal == metal && b.Fine > 0).Sum(b => b.Fine)), JewelleryMath.Grams(-balances.Where(b => b.Metal == metal && b.Fine < 0).Sum(b => b.Fine)));
        }).ToList();
        var waiting = (await db.JewelleryLots.AsNoTracking().Where(l => l.TagsDoneAt == null)
                .Select(l => new { l.Metal, l.Purity, Pieces = (l.BilledPieces ?? 0) - db.JewelleryPieces.Count(p => p.LotId == l.Id), Gross = l.Gross - (l.TaggedGross ?? 0) }).ToListAsync(ct))
            .GroupBy(l => (l.Metal, l.Purity)).OrderBy(x => x.Key.Metal).ThenByDescending(x => x.Key.Purity)
            .Select(x => new WaitingMetalDto(x.Key.Metal, x.Key.Purity, x.Sum(l => l.Pieces), x.Sum(l => l.Gross))).ToList();
        return TypedResults.Ok(new StockReportDto(lines, totals, lines.Any(l => l.RatePerGram is null), waiting));
    }

    /// <summary>Jewellery sold in a financial year by metal and purity (cancelled bills and pieces taken back left out), and the old metal bought in.</summary>
    private static async Task<IResult> SalesAsync(int? fy, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var (year, from, to) = Year(fy, clock);
        var start = IndiaTime.Day(from).Start;
        var end = IndiaTime.Day(to).End;
        var sold = await (from l in db.JewelleryBillLines.AsNoTracking()
                          join b in db.Bills.AsNoTracking() on l.BillId equals b.Id
                          where b.CancelledAt == null && b.CreatedAt >= start && b.CreatedAt < end
                              // A piece taken back (credit note on its line) is no longer sold.
                              && !db.CreditNoteLines.Any(c => c.BillLineNo == l.LineNo && db.CreditNotes.Any(n => n.Id == c.CreditNoteId && n.BillId == l.BillId))
                          select new { l.Metal, l.Purity, l.Gross, l.Net, l.Taxable, l.Gst }).ToListAsync(ct);
        var lines = sold.GroupBy(l => (l.Metal, l.Purity)).OrderBy(x => x.Key.Metal).ThenByDescending(x => x.Key.Purity)
            .Select(x => new SalesByKaratDto(x.Key.Metal, x.Key.Purity, x.Count(), x.Sum(l => l.Gross), x.Sum(l => l.Net), Fine(x.Sum(l => l.Net), x.Key.Purity), x.Sum(l => l.Taxable), x.Sum(l => l.Gst))).ToList();
        var old = await db.OldMetalPurchases.AsNoTracking().Where(o => o.CreatedAt >= start && o.CreatedAt < end).ToListAsync(ct);
        return TypedResults.Ok(new SalesReportDto(year, from, to, lines, old.Sum(o => o.Value), JewelleryMath.Grams(old.Where(o => o.Metal == "gold").Sum(o => o.Fine))));
    }

    /// <summary>
    /// The old gold register: every lot of old gold and silver bought in a financial year, on sale bills and on purchase
    /// vouchers, newest first, with who sold it, their PAN, the test reading, fine weight, rate and value, and totals by
    /// metal. Old metal on a cancelled bill is left out (it was handed back).
    /// </summary>
    private static async Task<IResult> OldMetalAsync(int? fy, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var (year, from, to) = Year(fy, clock);
        var start = IndiaTime.Day(from).Start;
        var end = IndiaTime.Day(to).End;
        var old = await db.OldMetalPurchases.AsNoTracking().Where(o => o.CreatedAt >= start && o.CreatedAt < end).OrderByDescending(o => o.CreatedAt).ToListAsync(ct);

        var billIds = old.Where(o => o.BillId != null).Select(o => o.BillId!.Value).Distinct().ToList();
        var bills = await (from b in db.Bills.AsNoTracking()
                           join j in db.JewelleryBills.AsNoTracking() on b.Id equals j.BillId into jb
                           from j in jb.DefaultIfEmpty()
                           where billIds.Contains(b.Id)
                           select new { b.Id, b.Prefix, b.FinancialYear, b.Number, b.CancelledAt, b.CustomerId, Pan = j == null ? null : j.Pan }).ToDictionaryAsync(b => b.Id, ct);
        var voucherIds = old.Where(o => o.VoucherId != null).Select(o => o.VoucherId!.Value).Distinct().ToList();
        var vouchers = await db.OldMetalVouchers.AsNoTracking().Where(v => voucherIds.Contains(v.Id)).ToDictionaryAsync(v => v.Id, ct);
        var customerIds = old.Select(o => o.CustomerId).Concat(bills.Values.Select(b => b.CustomerId)).Where(c => c != null).Select(c => c!.Value).Distinct().ToList();
        var names = await db.Customers.AsNoTracking().Where(c => customerIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id, c => c.Name, ct);

        var rows = new List<OldMetalRowDto>();
        foreach (var o in old)
        {
            if (o.BillId is { } billId)
            {
                if (!bills.TryGetValue(billId, out var b) || b.CancelledAt is not null) continue;
                var who = (o.CustomerId ?? b.CustomerId) is { } c && names.TryGetValue(c, out var n) ? n : "Walk-in";
                rows.Add(Row(o, "bill", Bill.No(b.Prefix, b.FinancialYear, b.Number), billId, who, b.Pan));
            }
            else if (o.VoucherId is { } voucherId && vouchers.TryGetValue(voucherId, out var v))
                rows.Add(Row(o, "voucher", $"V-{v.Number}", null, v.SellerName, v.Pan));
        }

        var totals = rows.GroupBy(r => r.Metal).OrderBy(x => x.Key).Select(x => new OldMetalTotalsDto(x.Key, x.Count(), JewelleryMath.Grams(x.Sum(r => r.Gross)), JewelleryMath.Grams(x.Sum(r => r.Fine)),
            x.Sum(r => r.Value), x.Where(r => r.Source == "bill").Sum(r => r.Value), x.Where(r => r.Source == "voucher").Sum(r => r.Value))).ToList();
        return TypedResults.Ok(new OldMetalRegisterDto(year, from, to, rows, totals));

        static OldMetalRowDto Row(OldMetalPurchase o, string source, string reference, Guid? billId, string name, string? pan) =>
            new(o.CreatedAt, source, reference, billId, name, pan, o.Description, o.Metal, o.Gross, o.Reading, o.Fine, o.RatePerGram, o.DeductionPercent, o.Value);
    }

    /// <summary>
    /// Cash from each customer in a financial year: cash paid on jewellery bills, cash khata payments (scheme
    /// instalments, order advances, udhaar paid back) and cash paid back on girvi. Bills without a customer count by PAN.
    /// </summary>
    private static async Task<IResult> CashAsync(int? fy, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var (year, from, to) = Year(fy, clock);
        var start = IndiaTime.Day(from).Start;
        var end = IndiaTime.Day(to).End;
        var bills = await (from j in db.JewelleryBills.AsNoTracking()
                           join b in db.Bills.AsNoTracking() on j.BillId equals b.Id
                           where j.MoneyPaid > 0 && b.CancelledAt == null && j.CreatedAt >= start && j.CreatedAt < end
                           select new { j.CustomerId, j.Pan, j.MoneyPaid, j.Mode, b.Payments, Goods = j.OldMetalValue + j.DepositValue, j.CreatedAt }).ToListAsync(ct);
        var khata = await db.LedgerEntries.AsNoTracking()
            .Where(e => e.PaymentMode == PaymentMode.Cash && e.BillId == null && (e.Kind == LedgerEntryKind.Payment || e.Kind == LedgerEntryKind.Reversal) && e.OccurredAt >= start && e.OccurredAt < end)
            .Select(e => new { e.CustomerId, e.Amount, e.OccurredAt }).ToListAsync(ct);
        var girvi = await (from p in db.GirviPayments.AsNoTracking()
                           join l in db.GirviLoans.AsNoTracking() on p.LoanId equals l.Id
                           where p.Mode == PaymentMode.Cash && p.Amount > 0 && p.At >= start && p.At < end
                           select new { l.CustomerId, p.Amount, p.At }).ToListAsync(ct);

        // Who: a customer, or a PAN on a bill with no customer.
        var rows = new Dictionary<string, CashRow>();
        var walkIn = 0m;
        int Month(DateTimeOffset at) { var d = IndiaTime.DayOf(at); return (d.Month + 8) % 12; } // April = 0 … March = 11
        void Add(string key, Guid? customer, string? pan, DateTimeOffset at, decimal amount, int kind)
        {
            if (!rows.TryGetValue(key, out var r)) rows[key] = r = new CashRow { Customer = customer };
            r.Months[Month(at)] += amount;
            if (kind == 0) { r.Bills++; r.Bill += amount; } else if (kind == 1) r.Khata += amount; else r.Girvi += amount;
            if (pan is not null) r.Pan = pan;
        }

        foreach (var b in bills)
        {
            // A bill paid part in cash and part by UPI counts its cash, whichever part was bigger.
            var cash = JewelleryMoney.CashOn(b.Mode, b.MoneyPaid, b.Payments, b.Goods);
            if (cash <= 0) continue;
            var pan = string.IsNullOrWhiteSpace(b.Pan) ? null : b.Pan.Trim().ToUpperInvariant();
            if (b.CustomerId is { } c) Add(c.ToString(), c, pan, b.CreatedAt, cash, 0);
            else if (pan is not null) Add("PAN:" + pan, null, pan, b.CreatedAt, cash, 0);
            else walkIn += cash;
        }

        foreach (var e in khata) Add(e.CustomerId.ToString(), e.CustomerId, null, e.OccurredAt, -e.Amount, 1);
        foreach (var p in girvi) Add(p.CustomerId.ToString(), p.CustomerId, null, p.At, p.Amount, 2);

        var custIds = rows.Values.Where(r => r.Customer is not null).Select(r => r.Customer!.Value).Distinct().ToList();
        var people = await db.Customers.AsNoTracking().Where(c => custIds.Contains(c.Id)).ToDictionaryAsync(c => c.Id, c => new { c.Name, c.Phone }, ct);
        var list = rows.Values.Select(r =>
        {
            var total = r.Bill + r.Khata + r.Girvi;
            var who = r.Customer is { } id ? people.GetValueOrDefault(id) : null;
            return new CashCustomerDto(r.Customer, who?.Name ?? (r.Pan is null ? "—" : $"PAN {r.Pan}"), who?.Phone, r.Pan, r.Bills, r.Bill, r.Khata, r.Girvi, total, r.Months,
                r.Months.Any(m => m >= PmlaLimit), total >= PmlaLimit, total > SftLimit);
        }).Where(c => c.Total > 0).OrderByDescending(c => c.Total).Take(1000).ToList();
        return TypedResults.Ok(new CashReportDto(year, from, to, PmlaLimit, SftLimit, list, walkIn));
    }

    private sealed class CashRow
    {
        public Guid? Customer;
        public string? Pan;
        public int Bills;
        public decimal Bill, Khata, Girvi;
        public decimal[] Months = new decimal[12];
    }
}
