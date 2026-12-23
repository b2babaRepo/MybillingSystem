using System.Globalization;
using System.IO.Compression;
using System.Security;
using System.Text;
using GroceryKhata.Api.Billing;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>One Tally account the export writes to: its key, the default name, and the name the CA uses.</summary>
public sealed record TallyLedgerDto(string Key, string Default, string Name);

/// <summary>Something the CA would trip on, with how many bills or lines it touches.</summary>
public sealed record GstCheck(string Code, int Count);

/// <summary>One month of GST for the owner: what goes to the CA, and what to fix first.</summary>
/// <summary>A month's sales through one app that pays their GST under section 9(5): GSTR-1 Table 14(b), GSTR-3B 3.1.1(ii).</summary>
public sealed record AppSalesDto(string Operator, string? Gstin, int Bills, decimal Value);

public sealed record GstMonthDto(
    string Month, bool Composition, int Bills, int Cancelled, string? FirstBillNo, string? LastBillNo,
    decimal Sales, decimal Taxable, decimal Cgst, decimal Sgst, decimal Igst, decimal B2bSales, IReadOnlyList<GstCheck> Checks, bool CanDownload,
    int CreditNotes = 0, decimal CreditNoteValue = 0, decimal CreditNoteTax = 0, int Receipts = 0, decimal ReceiptValue = 0,
    // Input tax credit on the month's purchase bills (none for a composition shop), for "collected less credit".
    int PurchaseBills = 0, decimal InputTaxable = 0, decimal InputGst = 0,
    // GSTR-3B (or CMP-08) working and the GSTR-1 HSN table, net of credit notes.
    TaxPayableDto? Payable = null, IReadOnlyList<HsnRow>? Hsn = null,
    // Food sold through Swiggy, Zomato and other apps: the app pays the GST, so it stays out of the tax above.
    IReadOnlyList<AppSalesDto>? AppSales = null);

/// <summary>
/// "GST &amp; Tally": a month's bills as Tally import files (parties first, then sales) and a summary sheet, for the
/// shop's CA. Tally builds GSTR-1, GSTR-3B and the HSN summary from them. Totals are open to every owner; the download is
/// a paid feature. A working aid: the CA checks it and files.
/// </summary>
public static class GstExport
{
    /// <summary>GST state codes and names (the first two digits of a GSTIN).</summary>
    public static readonly IReadOnlyDictionary<string, string> States = new Dictionary<string, string>
    {
        ["01"] = "Jammu and Kashmir", ["02"] = "Himachal Pradesh", ["03"] = "Punjab", ["04"] = "Chandigarh", ["05"] = "Uttarakhand",
        ["06"] = "Haryana", ["07"] = "Delhi", ["08"] = "Rajasthan", ["09"] = "Uttar Pradesh", ["10"] = "Bihar", ["11"] = "Sikkim",
        ["12"] = "Arunachal Pradesh", ["13"] = "Nagaland", ["14"] = "Manipur", ["15"] = "Mizoram", ["16"] = "Tripura", ["17"] = "Meghalaya",
        ["18"] = "Assam", ["19"] = "West Bengal", ["20"] = "Jharkhand", ["21"] = "Odisha", ["22"] = "Chhattisgarh", ["23"] = "Madhya Pradesh",
        ["24"] = "Gujarat", ["26"] = "Dadra and Nagar Haveli and Daman and Diu", ["27"] = "Maharashtra", ["29"] = "Karnataka", ["30"] = "Goa",
        ["31"] = "Lakshadweep", ["32"] = "Kerala", ["33"] = "Tamil Nadu", ["34"] = "Puducherry", ["35"] = "Andaman and Nicobar Islands",
        ["36"] = "Telangana", ["37"] = "Andhra Pradesh", ["38"] = "Ladakh",
    };

    public static IEndpointRouteBuilder MapGstExport(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/gst").WithTags("Reports").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("/month", MonthAsync);
        group.MapGet("/export.zip", ExportAsync).RequireFeature(Features.GstExport);
        group.MapGet("/sales-register.csv", SalesRegisterAsync).RequireFeature(Features.GstExport);
        group.MapGet("/gstr1.json", Gstr1Async).RequireFeature(Features.GstExport);
        group.MapGet("/ledgers", LedgersAsync);
        group.MapPut("/ledgers", SaveLedgersAsync);
        return app;
    }

    /// <summary>The accounts the Tally file writes to, by key, with Tally's usual names as defaults.</summary>
    public static readonly IReadOnlyDictionary<string, string> LedgerDefaults = new Dictionary<string, string>
    {
        ["sales"] = "Sales", ["cgst"] = "Output CGST", ["sgst"] = "Output SGST", ["igst"] = "Output IGST",
        ["roundOff"] = "Round Off", ["cash"] = "Cash", ["upi"] = "UPI Collections",
        // Buying and spending: supplier bills, payments and the kharcha book.
        ["purchases"] = "Purchase", ["inputCgst"] = "Input CGST", ["inputSgst"] = "Input SGST", ["inputIgst"] = "Input IGST",
        ["freight"] = "Freight Inward", ["freightPayable"] = "Freight Payable", ["bank"] = "Bank Account", ["vouchers"] = "Gift Vouchers", ["capital"] = "Capital Account", ["tds"] = "TDS Receivable",
        ["tea"] = "Staff Welfare", ["transport"] = "Conveyance", ["rent"] = "Rent", ["electricity"] = "Electricity Charges", ["salary"] = "Salary",
        ["packaging"] = "Packing Material", ["repair"] = "Repairs and Maintenance", ["other"] = "Miscellaneous Expenses",
        ["home"] = "Drawings", ["tax"] = "Taxes Paid", ["loan"] = "Loan Repayment", ["equipment"] = "Furniture and Equipment", ["advance"] = "Staff Advance",
    };

    /// <summary>Where each kharcha heading sits in Tally: its account key and the group it belongs to. Bank deposits are a Contra, not an account.</summary>
    private static readonly Dictionary<ExpenseCategory, (string Key, string Group)> ExpenseLedgers = new()
    {
        [ExpenseCategory.Tea] = ("tea", "Indirect Expenses"), [ExpenseCategory.Transport] = ("transport", "Indirect Expenses"),
        [ExpenseCategory.Rent] = ("rent", "Indirect Expenses"), [ExpenseCategory.Electricity] = ("electricity", "Indirect Expenses"),
        [ExpenseCategory.Salary] = ("salary", "Indirect Expenses"), [ExpenseCategory.Packaging] = ("packaging", "Direct Expenses"),
        [ExpenseCategory.Repair] = ("repair", "Indirect Expenses"), [ExpenseCategory.Other] = ("other", "Indirect Expenses"),
        [ExpenseCategory.Purchase] = ("purchases", "Purchase Accounts"), [ExpenseCategory.Home] = ("home", "Capital Account"),
        [ExpenseCategory.Tax] = ("tax", "Duties & Taxes"), [ExpenseCategory.Loan] = ("loan", "Loans (Liability)"),
        [ExpenseCategory.Equipment] = ("equipment", "Fixed Assets"), [ExpenseCategory.Advance] = ("advance", "Loans & Advances (Asset)"),
    };

    /// <summary>The shop's account names: the CA's where set, else the defaults.</summary>
    public static Dictionary<string, string> LedgerNames(string? json)
    {
        var saved = new Dictionary<string, string>();
        try
        {
            saved = string.IsNullOrWhiteSpace(json) ? saved : System.Text.Json.JsonSerializer.Deserialize<Dictionary<string, string>>(json) ?? saved;
        }
        catch (System.Text.Json.JsonException)
        {
            // An unreadable value: the defaults.
        }

        return LedgerDefaults.ToDictionary(x => x.Key, x => saved.TryGetValue(x.Key, out var name) && !string.IsNullOrWhiteSpace(name) ? name.Trim() : x.Value);
    }

    /// <summary>
    /// B2CL: an invoice to an unregistered buyer in another state above this value is reported invoice by invoice
    /// (₹1 lakh since 1 Aug 2024; it was ₹2.5 lakh). Below it, B2C sales go in B2CS, summed by state and rate.
    /// </summary>
    /// <summary>B2CL: an unregistered buyer in another state above ₹1 lakh for bills from 1 Aug 2024 (₹2.5 lakh before).</summary>
    private static decimal B2clLimitOn(DateTimeOffset at) => at < new DateTimeOffset(2024, 8, 1, 0, 0, 0, IndiaTime.Offset) ? 250_000m : 100_000m;

    /// <summary>
    /// GSTR-1 as the JSON the GST portal's offline tool imports: B2B invoice by invoice, B2CL, B2CS (net of the month's
    /// small B2C credit notes), credit notes to registered buyers (CDNR) and on B2CL bills (CDNUR), the HSN summary split
    /// B2B/B2C, and the documents issued (table 13). A working aid, as the Tally files are: the CA checks it and files.
    /// </summary>
    private static async Task<IResult> Gstr1Async(string? month, AppDbContext db, ITenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        if (IndiaTime.ParseMonth(month ?? IndiaTime.Today(clock).ToString("yyyy-MM", CultureInfo.InvariantCulture)) is not { } period)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["month"] = ["Use a month like 2026-10."] });
        }

        var d = await LoadAsync(db, tenant, period, ct);
        if (d.ShopGstin is null || d.Composition)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["month"] = [d.Composition ? "A composition shop files CMP-08 and GSTR-4, not GSTR-1." : "Add the shop's GSTIN first: GSTR-1 is for GST-registered shops."] });
        }

        var home = d.ShopGstin[..2];
        static decimal R(decimal x) => decimal.Round(x, 2, MidpointRounding.AwayFromZero);
        static string Day(DateTimeOffset at) => at.ToOffset(IndiaTime.Offset).ToString("dd-MM-yyyy", CultureInfo.InvariantCulture);
        var taxed = d.Bills.Where(b => b.Gstin != null && !b.BillOfSupply && b.EcoOperator == null).ToList();
        object Items(Bill b, bool inter) => b.Lines.GroupBy(l => l.GstRate ?? 0).OrderBy(g => g.Key).Select((g, i) =>
        {
            var t = g.Select(LineTax).ToList();
            var (txval, c, s2, ig) = (R(t.Sum(x => x.Taxable)), R(t.Sum(x => x.Cgst)), R(t.Sum(x => x.Sgst)), R(t.Sum(x => x.Igst)));
            return (object)new Dictionary<string, object>
            {
                ["num"] = i + 1,
                ["itm_det"] = inter
                    ? new Dictionary<string, object> { ["txval"] = txval, ["rt"] = g.Key, ["iamt"] = ig, ["csamt"] = 0 }
                    : new Dictionary<string, object> { ["txval"] = txval, ["rt"] = g.Key, ["camt"] = c, ["samt"] = s2, ["csamt"] = 0 },
            };
        }).ToList();
        string Pos(Bill b) => b.PlaceOfSupply is { Length: 2 } p ? p : b.BuyerGstin is { Length: >= 2 } g && IsValidGstin(g) ? g[..2] : home;
        bool Registered(Bill b) => b.BuyerGstin is { } g && IsValidGstin(g);

        var b2b = taxed.Where(Registered).GroupBy(b => b.BuyerGstin!).OrderBy(g => g.Key).Select(g => new Dictionary<string, object>
        {
            ["ctin"] = g.Key,
            ["inv"] = g.Select(b => new Dictionary<string, object>
            {
                ["inum"] = b.BillNo, ["idt"] = Day(b.OccurredAt), ["val"] = R(b.Total), ["pos"] = Pos(b), ["rchrg"] = "N", ["inv_typ"] = "R", ["itms"] = Items(b, Pos(b) != home),
            }).ToList(),
        }).ToList();
        var large = taxed.Where(b => !Registered(b) && Pos(b) != home && b.Total > B2clLimitOn(b.OccurredAt)).ToList();
        var b2cl = large.GroupBy(Pos).OrderBy(g => g.Key).Select(g => new Dictionary<string, object>
        {
            ["pos"] = g.Key,
            ["inv"] = g.Select(b => new Dictionary<string, object> { ["inum"] = b.BillNo, ["idt"] = Day(b.OccurredAt), ["val"] = R(b.Total), ["itms"] = Items(b, true) }).ToList(),
        }).ToList();

        // B2CS: the rest of the unregistered sales, by state and rate, less the month's credit notes on such bills.
        var small = taxed.Where(b => !Registered(b) && !large.Contains(b)).SelectMany(b => b.Lines.Select(l => (Pos: Pos(b), Rate: l.GstRate ?? 0, Tax: LineTax(l), Sign: 1m)));
        var smallReturns = d.Notes.Where(n => d.NoteBills.TryGetValue(n.BillId, out var nb) && nb.Gstin != null && !nb.BillOfSupply && nb.EcoOperator == null && !Registered(nb) && !(Pos(nb) != home && nb.Total > B2clLimitOn(nb.OccurredAt)))
            .SelectMany(n => n.Lines.Select(l => (Pos: Pos(d.NoteBills[n.BillId]), Rate: l.GstRate ?? 0, Tax: (l.TaxableValue, l.Cgst, l.Sgst, l.Igst), Sign: -1m)));
        var b2cs = small.Concat(smallReturns).GroupBy(x => (x.Pos, x.Rate)).OrderBy(g => g.Key.Pos).ThenBy(g => g.Key.Rate).Select(g =>
        {
            var inter = g.Key.Pos != home;
            var row = new Dictionary<string, object> { ["sply_ty"] = inter ? "INTER" : "INTRA", ["pos"] = g.Key.Pos, ["typ"] = "OE", ["rt"] = g.Key.Rate, ["txval"] = R(g.Sum(x => x.Sign * x.Tax.Item1)) };
            if (inter) row["iamt"] = R(g.Sum(x => x.Sign * x.Tax.Item4));
            else { row["camt"] = R(g.Sum(x => x.Sign * x.Tax.Item2)); row["samt"] = R(g.Sum(x => x.Sign * x.Tax.Item3)); }
            row["csamt"] = 0;
            return row;
        }).Where(r => (decimal)r["txval"] != 0).ToList();

        var hsn = GstReturns.Hsn(SaleLines(d), ReturnLines(d));
        List<Dictionary<string, object>> HsnRows(string section) => hsn.Where(h => h.Section == section).Select((h, i) => new Dictionary<string, object>
        {
            ["num"] = i + 1, ["hsn_sc"] = h.Hsn == "No HSN" ? "" : h.Hsn, ["uqc"] = h.Uqc, ["qty"] = h.Quantity, ["rt"] = h.Rate ?? 0,
            ["txval"] = R(h.Taxable), ["iamt"] = R(h.Igst), ["camt"] = R(h.Cgst), ["samt"] = R(h.Sgst), ["csamt"] = 0,
        }).ToList();

        // Credit notes (goods back or a price cut), by rate, as the note's own lines carry them.
        object NoteItems(CreditNote n, bool inter) => n.Lines.GroupBy(l => l.GstRate ?? 0).OrderBy(g => g.Key).Select((g, i) =>
        {
            var (txval, c, s2, ig) = (R(g.Sum(l => l.TaxableValue)), R(g.Sum(l => l.Cgst)), R(g.Sum(l => l.Sgst)), R(g.Sum(l => l.Igst)));
            return (object)new Dictionary<string, object>
            {
                ["num"] = i + 1,
                ["itm_det"] = inter
                    ? new Dictionary<string, object> { ["txval"] = txval, ["rt"] = g.Key, ["iamt"] = ig, ["csamt"] = 0 }
                    : new Dictionary<string, object> { ["txval"] = txval, ["rt"] = g.Key, ["camt"] = c, ["samt"] = s2, ["csamt"] = 0 },
            };
        }).ToList();
        var taxedNotes = d.Notes.Where(n => !n.TaxFree && d.NoteBills.TryGetValue(n.BillId, out var nb) && nb.Gstin != null && !nb.BillOfSupply)
            .OrderBy(n => n.FinancialYear).ThenBy(n => n.Number).ToList();
        var cdnr = taxedNotes.Where(n => Registered(d.NoteBills[n.BillId])).GroupBy(n => d.NoteBills[n.BillId].BuyerGstin!).OrderBy(g => g.Key).Select(g => new Dictionary<string, object>
        {
            ["ctin"] = g.Key,
            ["nt"] = g.Select(n =>
            {
                var pos = Pos(d.NoteBills[n.BillId]);
                return new Dictionary<string, object>
                {
                    ["ntty"] = "C", ["nt_num"] = n.NoteNo, ["nt_dt"] = Day(n.OccurredAt), ["val"] = R(n.Total), ["pos"] = pos, ["rchrg"] = "N", ["inv_typ"] = "R", ["itms"] = NoteItems(n, pos != home),
                };
            }).ToList(),
        }).ToList();
        // CDNUR: notes on an unregistered buyer's B2CL bill (other state, above the limit); smaller ones are in B2CS.
        var cdnur = taxedNotes.Where(n => d.NoteBills[n.BillId] is var nb && !Registered(nb) && Pos(nb) != home && nb.Total > B2clLimitOn(nb.OccurredAt)).Select(n => new Dictionary<string, object>
        {
            ["typ"] = "B2CL", ["ntty"] = "C", ["nt_num"] = n.NoteNo, ["nt_dt"] = Day(n.OccurredAt), ["val"] = R(n.Total), ["pos"] = Pos(d.NoteBills[n.BillId]), ["itms"] = NoteItems(n, true),
        }).ToList();

        // Table 13, documents issued: the tax invoices (cancelled ones counted) and the credit notes, first to last number.
        Dictionary<string, object> Docs(int kind, IReadOnlyList<(string No, bool Cancelled)> docs) => new()
        {
            ["doc_num"] = kind,
            ["docs"] = docs.Count == 0 ? new List<object>() : new List<object> { new Dictionary<string, object>
            {
                ["num"] = 1, ["from"] = docs[0].No, ["to"] = docs[^1].No, ["totnum"] = docs.Count, ["cancel"] = docs.Count(x => x.Cancelled), ["net_issue"] = docs.Count(x => !x.Cancelled),
            } },
        };
        var invoices = d.Bills.Concat(d.Cancelled).Where(b => b.Gstin != null && !b.BillOfSupply).OrderBy(b => b.FinancialYear).ThenBy(b => b.Number).Select(b => (b.BillNo, b.CancelledAt != null)).ToList();
        var docIssue = new Dictionary<string, object> { ["doc_det"] = new List<object> { Docs(1, invoices), Docs(5, taxedNotes.Select(n => (n.NoteNo, false)).ToList()) } };

        var warnings = new List<string>();
        // Table 14(b): supplies through an app that pays the tax under section 9(5), by the app's GSTIN; value only.
        var apps = AppSales(d);
        var paytx = apps.Where(a => a.Gstin is not null).GroupBy(a => a.Gstin!).OrderBy(g => g.Key).Select(g => new Dictionary<string, object>
        {
            ["etin"] = g.Key, ["suppval"] = R(g.Sum(a => a.Value)), ["igst"] = 0, ["cgst"] = 0, ["sgst"] = 0, ["cess"] = 0, ["flag"] = "N",
        }).ToList();
        var noAppGstin = apps.Where(a => a.Gstin is null).ToList();
        if (noAppGstin.Count > 0) warnings.Add($"{noAppGstin.Sum(a => a.Bills)} app order bill(s) ({string.Join(", ", noAppGstin.Select(a => a.Operator))}) have no app GSTIN, so Table 14(b) leaves them out: the CA adds the app's GSTIN for your state.");
        var noHsn = hsn.Count(h => h.Hsn == "No HSN");
        if (noHsn > 0) warnings.Add($"{noHsn} HSN row(s) have no HSN code: add HSN codes to those items before filing.");
        var file = new Dictionary<string, object>
        {
            ["gstin"] = d.ShopGstin, ["fp"] = $"{period.Month:D2}{period.Year}", ["b2b"] = b2b, ["b2cl"] = b2cl, ["b2cs"] = b2cs, ["cdnr"] = cdnr, ["cdnur"] = cdnur,
            ["hsn"] = new Dictionary<string, object> { ["hsn_b2b"] = HsnRows("B2B"), ["hsn_b2c"] = HsnRows("B2C") }, ["doc_issue"] = docIssue,
        };
        if (paytx.Count > 0) file["supeco"] = new Dictionary<string, object> { ["paytx"] = paytx };
        return TypedResults.Ok(new
        {
            file, warnings,
            counts = new { b2b = b2b.Sum(x => ((List<Dictionary<string, object>>)x["inv"]).Count), b2cl = large.Count, b2cs = b2cs.Count, cdnr = cdnr.Sum(x => ((List<Dictionary<string, object>>)x["nt"]).Count), cdnur = cdnur.Count },
        });
    }

    private static async Task<IResult> LedgersAsync(AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var names = LedgerNames(await db.Shops.AsNoTracking().Where(s => s.Id == tenant.ShopId).Select(s => s.TallyLedgers).SingleAsync(ct));
        return TypedResults.Ok(LedgerDefaults.Select(x => new TallyLedgerDto(x.Key, x.Value, names[x.Key])).ToList());
    }

    /// <summary>Saves the CA's names: each different from the others, up to 100 characters; blank keeps the default.</summary>
    private static async Task<IResult> SaveLedgersAsync(Dictionary<string, string?> request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var kept = request.Where(x => LedgerDefaults.ContainsKey(x.Key) && !string.IsNullOrWhiteSpace(x.Value) && x.Value!.Trim() != LedgerDefaults[x.Key])
            .ToDictionary(x => x.Key, x => x.Value!.Trim());
        if (kept.Values.Any(v => v.Length > 100))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["names"] = ["Keep each account name under 100 characters."] });
        }

        var all = LedgerDefaults.Select(x => kept.TryGetValue(x.Key, out var name) ? name : x.Value).ToList();
        if (all.Distinct(StringComparer.OrdinalIgnoreCase).Count() != all.Count)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["names"] = ["Two accounts have the same name: give each its own."] });
        }

        var shop = await db.Shops.SingleAsync(s => s.Id == tenant.ShopId, ct);
        shop.TallyLedgers = kept.Count == 0 ? null : System.Text.Json.JsonSerializer.Serialize(kept);
        await db.SaveChangesAsync(ct);
        return await LedgersAsync(db, tenant, ct);
    }

    /// <summary>The GSTIN check digit (the 15th character), as the GST portal works it out.</summary>
    public static bool IsValidGstin(string? gstin)
    {
        const string chars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
        if (gstin is not { Length: 15 } || !States.ContainsKey(gstin[..2]) || gstin.Any(c => chars.IndexOf(c) < 0))
        {
            return false;
        }

        var sum = 0;
        for (var i = 0; i < 14; i++)
        {
            var product = chars.IndexOf(gstin[i]) * (i % 2 == 0 ? 1 : 2);
            sum += (product / 36) + (product % 36);
        }

        return chars[(36 - (sum % 36)) % 36] == gstin[14];
    }

    private sealed record MonthData(List<Bill> Bills, List<Bill> Cancelled, Dictionary<Guid, (string Name, string? Gstin)> Customers, bool Composition, string? ShopGstin, int Returns, List<CreditNote> Notes, List<LedgerEntry> Receipts, Dictionary<string, string> Names,
        List<Purchase> Purchases, List<SupplierEntry> SupplierPayments, Dictionary<Guid, (string Name, string? Gstin)> Suppliers, List<Expense> Expenses,
        List<SupplierEntry> SupplierCredits, HashSet<Guid> FreightExpenses, List<(PurchaseCharge Charge, Purchase Bill)> UnpaidFreight,
        Dictionary<(Guid Bill, int Line), BillLine> NoteSources, Dictionary<Guid, Bill> NoteBills, Dictionary<Guid, string> Users, List<CashMove> CashMoves, (decimal Cgst, decimal Sgst, decimal Igst) ReverseCharge = default);

    private static async Task<MonthData> LoadAsync(AppDbContext db, ITenantContext tenant, (int Year, int Month) period, CancellationToken ct)
    {
        var (start, end) = IndiaTime.Month(period.Year, period.Month);
        var all = await db.Bills.AsNoTracking().Include(b => b.Lines).Where(b => b.OccurredAt >= start && b.OccurredAt < end)
            .OrderBy(b => b.FinancialYear).ThenBy(b => b.Number).ToListAsync(ct);
        var notes = await db.CreditNotes.AsNoTracking().Include(n => n.Lines).Where(n => n.OccurredAt >= start && n.OccurredAt < end).OrderBy(n => n.FinancialYear).ThenBy(n => n.Number).ToListAsync(ct);
        // Money received on khata (cash or UPI; kept as a negative khata amount, exported as a positive receipt), leaving out payments later reversed: Receipt vouchers, so the CA's
        // party balances match the shop's khata.
        var reversed = db.LedgerEntries.AsNoTracking().Where(e => e.ReversesEntryId != null).Select(e => e.ReversesEntryId!.Value);
        var receipts = await db.LedgerEntries.AsNoTracking()
            .Where(e => ((e.Kind == LedgerEntryKind.Payment && (e.PaymentMode == PaymentMode.Cheque ? e.ChequeStatus == ChequeStatus.Cleared && (e.ReversesEntryId == null ? e.ChequeSettledAt >= start && e.ChequeSettledAt < end : e.OccurredAt >= start && e.OccurredAt < end) : e.OccurredAt >= start && e.OccurredAt < end))
                    // TDS the customer kept back: a receipt into TDS Receivable, so the party's balance still matches.
                    || (e.Kind == LedgerEntryKind.Tds && e.OccurredAt >= start && e.OccurredAt < end)) && !reversed.Contains(e.Id))
            .OrderBy(e => e.OccurredAt).ToListAsync(ct);
        var ids = all.Where(b => b.CustomerId != null).Select(b => b.CustomerId!.Value).Concat(notes.Where(n => n.CustomerId != null).Select(n => n.CustomerId!.Value))
            .Concat(receipts.Select(e => e.CustomerId)).Distinct().ToList();
        var customers = await db.Customers.AsNoTracking().Where(c => ids.Contains(c.Id)).ToDictionaryAsync(c => c.Id, c => (c.Name, c.Gstin), ct);
        var shop = await db.Shops.AsNoTracking().Where(s => s.Id == tenant.ShopId).Select(s => new { s.GstComposition, s.Gstin, s.TallyLedgers }).SingleAsync(ct);
        // Returns from order disputes have no credit note: they still need one from the CA.
        var returns = await db.LedgerEntries.AsNoTracking().CountAsync(e => e.Kind == LedgerEntryKind.Return && e.OccurredAt >= start && e.OccurredAt < end && (e.Note == null || !(e.Note.StartsWith("CN/") || e.Note.StartsWith("RN/"))), ct);
        // Buying and spending. Supplier payments also write a "Supplier payment" kharcha line, and a credit-note refund is in the
        // credit note, so those lines are left out of the kharcha here: nothing goes into Tally twice.
        // Jewellery supplier lots are supplier bills too: their GST is input credit like any other.
        var purchases = (await db.Purchases.AsNoTracking().Include(p => p.Lines).Where(p => p.OccurredAt >= start && p.OccurredAt < end && p.CancelledAt == null).ToListAsync(ct))
            .Concat(await JewelleryLotEndpoints.AsPurchasesAsync(db, start, end, ct)).OrderBy(p => p.OccurredAt).ToList();
        var payments = await db.SupplierEntries.AsNoTracking().Where(e => e.Kind == SupplierEntryKind.Payment && e.OccurredAt >= start && e.OccurredAt < end).OrderBy(e => e.OccurredAt).ToListAsync(ct);
        // Supplier credit notes (goods sent back, rate differences): the supplier owes the shop that much less.
        var credits = await db.SupplierEntries.AsNoTracking().Where(e => e.Kind == SupplierEntryKind.CreditNote && e.OccurredAt >= start && e.OccurredAt < end).OrderBy(e => e.OccurredAt).ToListAsync(ct);
        // Freight, hamali and commission on the month's supplier bills: paid ones are kharcha lines that belong to
        // Freight Inward, not Purchase; unpaid ones are owed to the transporter.
        var billIds = purchases.Select(p => p.Id).ToList();
        var charges = await db.PurchaseCharges.AsNoTracking().Where(c => billIds.Contains(c.PurchaseId)).ToListAsync(ct);
        var paidFreight = (await db.PurchaseCharges.AsNoTracking().Where(c => c.ExpenseId != null).Select(c => c.ExpenseId!.Value).ToListAsync(ct)).ToHashSet();
        var unpaid = charges.Where(c => c.ExpenseId == null).Select(c => (c, purchases.First(p => p.Id == c.PurchaseId))).ToList();
        var supplierIds = purchases.Select(p => p.SupplierId).Concat(payments.Select(e => e.SupplierId)).Concat(credits.Select(e => e.SupplierId)).Distinct().ToList();
        // The bills the month's credit notes turn round (perhaps from an earlier month): their units and buyer.
        var noteBillIds = notes.Select(n => n.BillId).Distinct().ToList();
        var noteBills = await db.Bills.AsNoTracking().Include(b => b.Lines).Where(b => noteBillIds.Contains(b.Id)).ToDictionaryAsync(b => b.Id, ct);
        var sources = noteBills.Values.SelectMany(b => b.Lines.Select(l => (b.Id, l))).ToDictionary(x => (x.Id, x.l.LineNo), x => x.l);
        var makers = all.Select(b => b.CreatedByUserId).Distinct().ToList();
        var users = await db.Users.AsNoTracking().Where(u => makers.Contains(u.Id)).ToDictionaryAsync(u => u.Id, u => u.FullName, ct);
        var suppliers = await db.Suppliers.AsNoTracking().Where(x => supplierIds.Contains(x.Id)).ToDictionaryAsync(x => x.Id, x => (x.Name, x.Gstin), ct);
        var expenses = await db.Expenses.AsNoTracking()
            .Where(e => e.OccurredAt >= start && e.OccurredAt < end && e.StruckAt == null && (e.Note == null || (e.Note != "Supplier payment" && !(e.Note.StartsWith("Refund CN/") || e.Note.StartsWith("Refund RN/")))))
            .OrderBy(e => e.OccurredAt).ToListAsync(ct);
        return new MonthData(all.Where(b => b.CancelledAt == null).ToList(), all.Where(b => b.CancelledAt != null).ToList(), customers, shop.GstComposition, shop.Gstin, returns, notes, receipts, LedgerNames(shop.TallyLedgers),
            purchases, payments, suppliers, expenses, credits, paidFreight, unpaid, sources, noteBills, users,
            await db.CashMoves.AsNoTracking().Where(m => m.OccurredAt >= start && m.OccurredAt < end && m.StruckAt == null).OrderBy(m => m.OccurredAt).ToListAsync(ct),
            ReverseCharge(charges));
    }

    private static (decimal Taxable, decimal Cgst, decimal Sgst, decimal Igst) Tax(Bill b) =>
        b.Gstin is null || b.BillOfSupply
            ? (b.Total, 0, 0, 0)
            : b.Lines.Select(LineTax).Aggregate((Taxable: 0m, Cgst: 0m, Sgst: 0m, Igst: 0m), (t, l) => (t.Taxable + l.Taxable, t.Cgst + l.Cgst, t.Sgst + l.Sgst, t.Igst + l.Igst));

    /// <summary>A line's tax as kept when billed; lines from before tax was kept are worked out from their rate (within the state).</summary>
    /// <summary>GST rates in law (goods): nil to 28%, the 40% slab and the special 0.1/0.25/1.5/3/6/7.5 rates.</summary>
    private static readonly HashSet<decimal> ValidRates = [0m, 0.1m, 0.25m, 1m, 1.5m, 3m, 5m, 6m, 7.5m, 12m, 18m, 28m, 40m];

    /// <summary>From 22 Sep 2025 most goods moved to 5/18/40%: 40% before that date, or 12% after it, needs a second look.</summary>
    private static readonly DateTimeOffset RateReform = new(2025, 9, 22, 0, 0, 0, IndiaTime.Offset);

    private static bool SlabOff(decimal rate, DateTimeOffset at) => (rate == 40m && at < RateReform) || (rate == 12m && at >= RateReform);

    /// <summary>The portal takes an invoice number of up to 16 letters, digits, / and -.</summary>
    internal static bool InvoiceNoOk(string no) => no.Length is > 0 and <= 16 && no.All(c => char.IsAsciiLetterOrDigit(c) || c is '/' or '-');

    /// <summary>HSN is 4, 6 or 8 digits (4 is enough up to ₹5 crore turnover); services (SAC) start with 99.</summary>
    internal static bool HsnOk(string hsn) => hsn.Length is 4 or 6 or 8 && hsn.All(char.IsAsciiDigit);

    /// <summary>IGST within the shop's state, or CGST+SGST to another state.</summary>
    private static bool WrongTaxType(Bill b, string? shopGstin)
    {
        if (shopGstin is not { Length: >= 2 }) return false;
        var pos = b.PlaceOfSupply is { Length: 2 } p ? p : b.BuyerGstin is { Length: >= 2 } g && IsValidGstin(g) ? g[..2] : shopGstin[..2];
        var t = b.Lines.Select(LineTax).ToList();
        return pos == shopGstin[..2] ? t.Any(x => x.Igst != 0) : t.Any(x => x.Cgst != 0 || x.Sgst != 0);
    }

    public static (decimal Taxable, decimal Cgst, decimal Sgst, decimal Igst) LineTax(BillLine l)
    {
        if (l.TaxableValue is { } kept)
        {
            return (kept, l.Cgst ?? 0, l.Sgst ?? 0, l.Igst ?? 0);
        }

        if (l.GstRate is not { } rate)
        {
            return (l.Amount, 0, 0, 0);
        }

        var taxable = decimal.Round(l.Amount / (1 + (rate / 100)), 2);
        var half = decimal.Round((l.Amount - taxable) / 2, 2);
        return (taxable, half, l.Amount - taxable - half, 0);
    }

    internal static async Task<IResult> MonthAsync(string? month, AppDbContext db, ITenantContext tenant, Entitlements entitlements, TimeProvider clock, CancellationToken ct)
    {
        if (IndiaTime.ParseMonth(month ?? IndiaTime.Today(clock).ToString("yyyy-MM", CultureInfo.InvariantCulture)) is not { } period)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["month"] = ["Use a month like 2026-10."] });
        }

        var d = await LoadAsync(db, tenant, period, ct);
        var lines = d.Bills.Where(b => b.Gstin != null && !b.BillOfSupply && b.EcoOperator == null).SelectMany(b => b.Lines).ToList();
        var checks = new List<GstCheck>
        {
            new("noGstin", d.Bills.Count(b => b.Gstin is null)),
            new("noRate", lines.Count(l => l.GstRate is null)),
            new("noHsn", lines.Count(l => string.IsNullOrEmpty(l.HsnCode))),
            new("oldTax", lines.Count(l => l.GstRate is not null && l.TaxableValue is null)),
            new("badBuyerGstin", d.Bills.Count(b => b.BuyerGstin is not null && !IsValidGstin(b.BuyerGstin))),
            new("returns", d.Returns),
            // A bill dated earlier than one numbered before it (a backdated bill takes the next number): the CA should know.
            new("outOfOrder", d.Bills.Concat(d.Cancelled).OrderBy(b => b.FinancialYear).ThenBy(b => b.Number)
                .Aggregate((Latest: DateTimeOffset.MinValue, Count: 0), (acc, b) => b.OccurredAt < acc.Latest ? (acc.Latest, acc.Count + 1) : (b.OccurredAt, acc.Count)).Count),
            // Stricter checks before GSTR-1, the ones the portal's offline tool rejects or a CA would query.
            new("badInvoiceNo", d.Bills.Count(b => !InvoiceNoOk(b.BillNo))),
            new("wrongTaxType", d.Bills.Count(b => b.Gstin != null && !b.BillOfSupply && WrongTaxType(b, d.ShopGstin))),
            new("rateNotValid", lines.Count(l => l.GstRate is { } r && !ValidRates.Contains(r))),
            new("oldSlab", d.Bills.Where(b => b.Gstin != null && !b.BillOfSupply).Sum(b => b.Lines.Count(l => l.GstRate is { } r && SlabOff(r, b.OccurredAt)))),
            new("shortHsn", lines.Count(l => !string.IsNullOrEmpty(l.HsnCode) && !HsnOk(l.HsnCode))),
            new("taxMath", lines.Count(l => l.GstRate is { } r && l.TaxableValue is { } tv && Math.Abs(LineTax(l) is var x ? x.Cgst + x.Sgst + x.Igst - tv * r / 100m : 0) > 1m)),
        }.Where(c => c.Count > 0).ToList();
        var taxes = d.Bills.Select(Tax).ToList();
        var (saleLines, returnLines) = (SaleLines(d), ReturnLines(d));
        var payable = GstReturns.Payable(d.Composition, d.Bills.Sum(b => b.Total) - d.Notes.Sum(n => n.Total), saleLines, returnLines, InputTax(d), d.ReverseCharge);
        return TypedResults.Ok(new GstMonthDto(
            $"{period.Year:D4}-{period.Month:D2}", d.Composition, d.Bills.Count, d.Cancelled.Count,
            d.Bills.Concat(d.Cancelled).OrderBy(b => b.FinancialYear).ThenBy(b => b.Number).FirstOrDefault()?.BillNo,
            d.Bills.Concat(d.Cancelled).OrderBy(b => b.FinancialYear).ThenBy(b => b.Number).LastOrDefault()?.BillNo,
            d.Bills.Sum(b => b.Total), taxes.Sum(x => x.Taxable), taxes.Sum(x => x.Cgst), taxes.Sum(x => x.Sgst), taxes.Sum(x => x.Igst),
            d.Bills.Where(b => b.BuyerGstin is not null && IsValidGstin(b.BuyerGstin)).Sum(b => b.Total), checks,
            (await entitlements.ForShopAsync(tenant.ShopId, ct)).Has(Features.GstExport),
            d.Notes.Count, d.Notes.Sum(n => n.Total), d.Notes.Sum(n => n.Lines.Sum(l => l.Cgst + l.Sgst + l.Igst)), d.Receipts.Count(e => e.Kind == LedgerEntryKind.Payment), d.Receipts.Where(e => e.Kind == LedgerEntryKind.Payment).Sum(e => Math.Abs(e.Amount)),
            d.Purchases.Count, d.Purchases.Sum(p => p.Lines.Sum(l => l.Taxable)), InputTax(d) is var input ? input.Cgst + input.Sgst + input.Igst : 0, payable, d.Composition ? [] : GstReturns.Hsn(saleLines, returnLines), AppSales(d)));
    }

    /// <summary>The month's app-order sales (section 9(5)) by app and GSTIN, less credit notes on them.</summary>
    private static List<AppSalesDto> AppSales(MonthData d) =>
        d.Bills.Where(b => b.EcoOperator != null).Select(b => (b.EcoOperator!, b.EcoGstin, Bill: 1, Value: b.Total))
            .Concat(d.Notes.Where(n => d.NoteBills.TryGetValue(n.BillId, out var nb) && nb.EcoOperator != null)
                .Select(n => (d.NoteBills[n.BillId].EcoOperator!, d.NoteBills[n.BillId].EcoGstin, Bill: 0, Value: -n.Total)))
            .GroupBy(x => (x.Item1, x.EcoGstin)).OrderBy(g => g.Key.Item1)
            .Select(g => new AppSalesDto(g.Key.Item1, g.Key.EcoGstin, g.Sum(x => x.Bill), g.Sum(x => x.Value))).ToList();

    private static async Task<IResult> ExportAsync(string? month, AppDbContext db, ITenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        if (IndiaTime.ParseMonth(month ?? IndiaTime.Today(clock).ToString("yyyy-MM", CultureInfo.InvariantCulture)) is not { } period)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["month"] = ["Use a month like 2026-10."] });
        }

        var d = await LoadAsync(db, tenant, period, ct);
        var name = $"{period.Year:D4}-{period.Month:D2}";
        using var zip = new MemoryStream();
        using (var archive = new ZipArchive(zip, ZipArchiveMode.Create, leaveOpen: true))
        {
            Add(archive, "1-masters.xml", Masters(d));
            Add(archive, "2-vouchers.xml", Vouchers(d));
            Add(archive, $"summary-{name}.csv", Summary(d));
            Add(archive, "READ-ME.txt", """
                Apna Kaarobar: a month of sales for your CA.
                In TallyPrime: Import > Masters > 1-masters.xml first, then Import > Vouchers > 2-vouchers.xml.
                Account names follow the ones set on the GST & Tally screen (or Tally's usual names). Cancelled bills are listed in the summary, not imported.
                Money received on khata comes in as Receipt vouchers, so customer balances match the shop's khata.
                Walk-in sales paid by UPI or card go straight to the UPI or bank account, so cash in Tally matches the cash box.
                Input tax is taken only on bills from suppliers with a valid GSTIN; other suppliers' GST stays in the purchase cost.
                Supplier credit notes come in as Debit Notes. Freight, hamali and commission paid on a supplier bill go to Freight
                Inward; those not yet paid are a Journal to Freight Payable (pay it against that account).
                Supplier bills come in as Purchase vouchers and supplier payments as Payment vouchers; the kharcha book comes in as
                Payment vouchers to each heading's account (cash put in the bank as a Contra). Check the expense accounts with your CA.
                Bills made before the shop had GST on its plan carry no GSTIN and are marked in the summary.
                This is a working aid: check it before filing.
                """);
        }

        return TypedResults.File(zip.ToArray(), "application/zip", $"gst-tally-{name}.zip");
    }

    private static void Add(ZipArchive archive, string name, string text)
    {
        using var writer = new StreamWriter(archive.CreateEntry(name).Open(), new UTF8Encoding(false));
        writer.Write(text);
    }

    /// <summary>When a receipt counts: a cheque on the day the bank cleared it, other money on the day it came in.</summary>
    private static DateTimeOffset ReceivedAt(LedgerEntry e) => e.PaymentMode == PaymentMode.Cheque ? e.ChequeSettledAt ?? e.OccurredAt : e.OccurredAt;

    private static string X(string? text) => SecurityElement.Escape(text ?? "") ?? "";

    private static string Amount(decimal value) => value.ToString("0.00", CultureInfo.InvariantCulture);

    private static string Party(Bill b, MonthData d) => b.CustomerId is { } id && d.Customers.TryGetValue(id, out var c) ? c.Name : d.Names["cash"];

    private static string StateOf(string? gstin, string? fallback) =>
        gstin is { Length: >= 2 } && States.TryGetValue(gstin[..2], out var state) ? state : fallback is { Length: >= 2 } && States.TryGetValue(fallback[..2], out var own) ? own : "";

    private static string Envelope(string request, string body) =>
        $"<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>{request}</REPORTNAME></REQUESTDESC><REQUESTDATA>\n{body}</REQUESTDATA></IMPORTDATA></BODY></ENVELOPE>\n";

    /// <summary>Ledgers the vouchers use: sales, the tax heads, round off, cash, and one party per customer billed.</summary>
    private static string Masters(MonthData d)
    {
        var body = new StringBuilder();
        void Ledger(string name, string parent, string extra = "") =>
            body.Append($"<TALLYMESSAGE><LEDGER NAME=\"{X(name)}\" ACTION=\"Create\"><NAME>{X(name)}</NAME><PARENT>{X(parent)}</PARENT>{extra}</LEDGER></TALLYMESSAGE>\n");
        var n = d.Names;
        Ledger(n["sales"], "Sales Accounts");
        foreach (var head in new[] { "CGST", "SGST", "IGST" })
        {
            Ledger(n[head.ToLowerInvariant()], "Duties & Taxes", $"<TAXTYPE>GST</TAXTYPE><GSTDUTYHEAD>{(head == "SGST" ? "State Tax" : head == "CGST" ? "Central Tax" : "Integrated Tax")}</GSTDUTYHEAD>");
        }

        Ledger(n["roundOff"], "Indirect Expenses");
        Ledger(n["cash"], "Cash-in-Hand");
        if (d.Receipts.Any(e => e.Kind == LedgerEntryKind.Tds))
        {
            Ledger(n["tds"], "Current Assets");
        }

        var walkIn = d.Bills.Where(b => b.CustomerId is null).SelectMany(b => b.Parts()).Select(p => p.Mode).Concat(d.Notes.Where(n => n.RefundMode != null).Select(n => n.RefundMode!.Value)).ToList();
        var upiUsed = d.Receipts.Any(e => e.PaymentMode == PaymentMode.Upi) || walkIn.Contains(PaymentMode.Upi);
        if (upiUsed)
        {
            Ledger(n["upi"], "Bank Accounts");
        }

        if (d.UnpaidFreight.Count > 0)
        {
            Ledger(n["freightPayable"], "Sundry Creditors");
        }
        if (d.Purchases.Count > 0)
        {
            Ledger(n["purchases"], "Purchase Accounts");
            if (!d.Composition)
            {
                foreach (var head in new[] { "CGST", "SGST", "IGST" })
                {
                    Ledger(n[$"input{head[0]}{head[1..].ToLowerInvariant()}"], "Duties & Taxes", $"<TAXTYPE>GST</TAXTYPE><GSTDUTYHEAD>{(head == "SGST" ? "State Tax" : head == "CGST" ? "Central Tax" : "Integrated Tax")}</GSTDUTYHEAD>");
                }
            }

            if (d.Purchases.Any(p => p.ExtraCharges != 0) || d.UnpaidFreight.Count > 0 || d.Expenses.Any(e => d.FreightExpenses.Contains(e.Id)))
            {
                Ledger(n["freight"], "Direct Expenses");
            }
        }

        var money = d.SupplierPayments.Select(e => e.Mode).Concat(d.Expenses.Select(e => (PaymentMode?)e.Mode)).ToList();
        if (money.Contains(PaymentMode.Upi) && !upiUsed)
        {
            Ledger(n["upi"], "Bank Accounts");
        }

        if (d.CashMoves.Any(m => m.Kind == CashMoveKind.Added))
        {
            Ledger(n["capital"], "Capital Account");
        }

        if (d.CashMoves.Any(m => m.Kind == CashMoveKind.Removed) && !d.Expenses.Any(e => e.Category == ExpenseCategory.Home))
        {
            Ledger(n["home"], "Capital Account");
        }

        if (money.Contains(PaymentMode.Bank) || money.Contains(PaymentMode.Finance) || d.Expenses.Any(e => e.Category == ExpenseCategory.Deposit) || d.CashMoves.Any(m => m.Kind is CashMoveKind.ToBank or CashMoveKind.FromBank) || d.Receipts.Any(e => e.PaymentMode is PaymentMode.Card or PaymentMode.Cheque)
            || walkIn.Any(m => m is PaymentMode.Card or PaymentMode.Cheque or PaymentMode.Bank or PaymentMode.Finance))
        {
            Ledger(n["bank"], "Bank Accounts");
        }

        foreach (var (key, group) in d.Expenses.Where(e => ExpenseLedgers.ContainsKey(e.Category) && e.Category != ExpenseCategory.Purchase).Select(e => ExpenseLedgers[e.Category]).Distinct())
        {
            Ledger(n[key], group);
        }

        if (d.Expenses.Any(e => e.Category == ExpenseCategory.Purchase) && d.Purchases.Count == 0)
        {
            Ledger(n["purchases"], "Purchase Accounts");
        }

        foreach (var (_, sup) in d.Suppliers.OrderBy(x => x.Value.Name))
        {
            var gst = sup.Gstin is not null && IsValidGstin(sup.Gstin) ? $"<PARTYGSTIN>{sup.Gstin}</PARTYGSTIN><GSTREGISTRATIONTYPE>Regular</GSTREGISTRATIONTYPE>" : "<GSTREGISTRATIONTYPE>Unregistered/Consumer</GSTREGISTRATIONTYPE>";
            Ledger(sup.Name, "Sundry Creditors", $"{gst}<LEDSTATENAME>{X(StateOf(sup.Gstin, d.ShopGstin))}</LEDSTATENAME><ISBILLWISEON>Yes</ISBILLWISEON>");
        }

        foreach (var (_, c) in d.Customers.OrderBy(x => x.Value.Name))
        {
            var gst = c.Gstin is not null && IsValidGstin(c.Gstin) ? $"<PARTYGSTIN>{c.Gstin}</PARTYGSTIN><GSTREGISTRATIONTYPE>Regular</GSTREGISTRATIONTYPE>" : "<GSTREGISTRATIONTYPE>Unregistered/Consumer</GSTREGISTRATIONTYPE>";
            Ledger(c.Name, "Sundry Debtors", $"{gst}<LEDSTATENAME>{X(StateOf(c.Gstin, d.ShopGstin))}</LEDSTATENAME><ISBILLWISEON>Yes</ISBILLWISEON>");
        }

        return Envelope("All Masters", body.ToString());
    }

    /// <summary>One sales voucher per bill: the party debited with the total, sales and tax credited, round off to balance.</summary>
    private static string Vouchers(MonthData d)
    {
        var body = new StringBuilder();
        foreach (var b in d.Bills)
        {
            var (taxable, cgst, sgst, igst) = Tax(b);
            var party = Party(b, d);
            var date = b.OccurredAt.ToOffset(IndiaTime.Offset).ToString("yyyyMMdd", CultureInfo.InvariantCulture);
            var credits = new List<(string Ledger, decimal Amount)> { (d.Names["sales"], taxable), (d.Names["cgst"], cgst), (d.Names["sgst"], sgst), (d.Names["igst"], igst) };
            var roundOff = b.Total - credits.Sum(x => x.Amount);
            body.Append($"<TALLYMESSAGE><VOUCHER VCHTYPE=\"Sales\" ACTION=\"Create\"><GUID>gk-{b.Id}</GUID><DATE>{date}</DATE><VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>")
                .Append($"<VOUCHERNUMBER>{X(b.BillNo)}</VOUCHERNUMBER><PARTYLEDGERNAME>{X(party)}</PARTYLEDGERNAME>")
                .Append(b.BuyerGstin is { } g ? $"<PARTYGSTIN>{g}</PARTYGSTIN>" : "")
                .Append($"<PLACEOFSUPPLY>{X(b.PlaceOfSupply is { } pos && States.TryGetValue(pos, out var posName) ? posName : StateOf(b.BuyerGstin, b.Gstin ?? d.ShopGstin))}</PLACEOFSUPPLY><PERSISTEDVIEW>Accounting Voucher View</PERSISTEDVIEW>")
                ;
            // A khata customer is debited with the bill (what they paid at the counter comes in as a Receipt). A walk-in
            // sale's money goes straight where it went: cash to Cash, UPI to the UPI account, card or cheque to the bank.
            foreach (var (ledger, amount) in Debits(b, party, d))
            {
                body.Append($"<ALLLEDGERENTRIES.LIST><LEDGERNAME>{X(ledger)}</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-{Amount(amount)}</AMOUNT></ALLLEDGERENTRIES.LIST>");
            }

            foreach (var (ledger, amount) in credits.Where(x => x.Amount != 0))
            {
                body.Append($"<ALLLEDGERENTRIES.LIST><LEDGERNAME>{X(ledger)}</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>{Amount(amount)}</AMOUNT></ALLLEDGERENTRIES.LIST>");
            }

            if (roundOff != 0)
            {
                body.Append($"<ALLLEDGERENTRIES.LIST><LEDGERNAME>{X(d.Names["roundOff"])}</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>{Amount(roundOff)}</AMOUNT></ALLLEDGERENTRIES.LIST>");
            }

            body.Append("</VOUCHER></TALLYMESSAGE>\n");
        }

        // Credit notes: the sale turned round. The party is credited; sales and tax are debited.
        foreach (var n in d.Notes)
        {
            // A khata customer is credited; a walk-in's refund comes out of the account it went back from.
            var party = n.CustomerId is { } id && d.Customers.TryGetValue(id, out var c) ? c.Name : n.RefundMode is { } refund ? Into(refund, d) : d.Names["cash"];
            var debits = new List<(string Ledger, decimal Amount)> { (d.Names["sales"], n.Lines.Sum(l => l.TaxableValue)), (d.Names["cgst"], n.Lines.Sum(l => l.Cgst)), (d.Names["sgst"], n.Lines.Sum(l => l.Sgst)), (d.Names["igst"], n.Lines.Sum(l => l.Igst)) };
            var roundOff = n.Total - debits.Sum(x => x.Amount);
            body.Append($"<TALLYMESSAGE><VOUCHER VCHTYPE=\"Credit Note\" ACTION=\"Create\"><GUID>gk-{n.Id}</GUID><DATE>{n.OccurredAt.ToOffset(IndiaTime.Offset):yyyyMMdd}</DATE><VOUCHERTYPENAME>Credit Note</VOUCHERTYPENAME>")
                .Append($"<VOUCHERNUMBER>{X(n.NoteNo)}</VOUCHERNUMBER><PARTYLEDGERNAME>{X(party)}</PARTYLEDGERNAME><NARRATION>{X(n.Reason)}</NARRATION><PERSISTEDVIEW>Accounting Voucher View</PERSISTEDVIEW>")
                .Append($"<ALLLEDGERENTRIES.LIST><LEDGERNAME>{X(party)}</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>{Amount(n.Total)}</AMOUNT></ALLLEDGERENTRIES.LIST>");
            foreach (var (ledger, amount) in debits.Where(x => x.Amount != 0))
            {
                body.Append($"<ALLLEDGERENTRIES.LIST><LEDGERNAME>{X(ledger)}</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-{Amount(amount)}</AMOUNT></ALLLEDGERENTRIES.LIST>");
            }

            if (roundOff != 0)
            {
                body.Append($"<ALLLEDGERENTRIES.LIST><LEDGERNAME>{X(d.Names["roundOff"])}</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-{Amount(roundOff)}</AMOUNT></ALLLEDGERENTRIES.LIST>");
            }

            body.Append("</VOUCHER></TALLYMESSAGE>\n");
        }

        // Receipts: money received on khata. Cash or the UPI bank account is debited, the party credited.
        foreach (var e in d.Receipts)
        {
            var party = d.Customers.TryGetValue(e.CustomerId, out var c) ? c.Name : d.Names["cash"];
            // Card and cheque money lands in the bank account; UPI in its own; the rest in cash.
            var into = e.Kind == LedgerEntryKind.Tds ? d.Names["tds"]
                : e.PaymentMode switch { PaymentMode.Upi => d.Names["upi"], PaymentMode.Card or PaymentMode.Cheque => d.Names["bank"], _ => d.Names["cash"] };
            var note = string.Join(" · ", new[] { e.Note, e.UpiRef is { } upi ? $"UPI {upi}" : null, e.ChequeNo is { } cheque ? $"Cheque {cheque}" : null }.Where(x => !string.IsNullOrWhiteSpace(x)));
            body.Append($"<TALLYMESSAGE><VOUCHER VCHTYPE=\"Receipt\" ACTION=\"Create\"><GUID>gk-{e.Id}</GUID><DATE>{ReceivedAt(e).ToOffset(IndiaTime.Offset):yyyyMMdd}</DATE><VOUCHERTYPENAME>Receipt</VOUCHERTYPENAME>")
                .Append($"<PARTYLEDGERNAME>{X(party)}</PARTYLEDGERNAME>{(note.Length > 0 ? $"<NARRATION>{X(note)}</NARRATION>" : "")}<PERSISTEDVIEW>Accounting Voucher View</PERSISTEDVIEW>")
                .Append($"<ALLLEDGERENTRIES.LIST><LEDGERNAME>{X(into)}</LEDGERNAME><ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><AMOUNT>-{Amount(Math.Abs(e.Amount))}</AMOUNT></ALLLEDGERENTRIES.LIST>")
                .Append($"<ALLLEDGERENTRIES.LIST><LEDGERNAME>{X(party)}</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>{Amount(Math.Abs(e.Amount))}</AMOUNT></ALLLEDGERENTRIES.LIST>")
                .Append("</VOUCHER></TALLYMESSAGE>\n");
        }

        Buying(d, body);
        return Envelope("Vouchers", body.ToString());
    }

    /// <summary>Every taxed sale line of the month, for the HSN table and the tax summary.</summary>
    private static List<GstReturns.TaxLine> SaleLines(MonthData d) =>
        d.Bills.Where(b => b.Gstin != null && !b.BillOfSupply && b.EcoOperator == null).SelectMany(b => b.Lines.Select(l =>
        {
            var t = LineTax(l);
            return new GstReturns.TaxLine(b.BuyerGstin is { } g && IsValidGstin(g), l.HsnCode, l.GstRate, l.Unit, l.Quantity, t.Taxable, t.Cgst, t.Sgst, t.Igst);
        })).ToList();

    /// <summary>The month's credit notes on taxed bills, line by line, with the unit and buyer of the bill they turn round.</summary>
    private static List<GstReturns.TaxLine> ReturnLines(MonthData d) =>
        d.Notes.Where(n => d.NoteBills.TryGetValue(n.BillId, out var b) && b.Gstin != null && !b.BillOfSupply && b.EcoOperator == null).SelectMany(n => n.Lines.Select(l =>
        {
            var bill = d.NoteBills[n.BillId];
            var unit = d.NoteSources.TryGetValue((n.BillId, l.BillLineNo), out var source) ? source.Unit : Catalogue.Unit.Piece;
            return new GstReturns.TaxLine(bill.BuyerGstin is { } g && IsValidGstin(g), l.HsnCode, l.GstRate, unit, l.Quantity, l.TaxableValue, l.Cgst, l.Sgst, l.Igst);
        })).ToList();

    /// <summary>Input tax the month's bills give, by head: only claimable bills; another state's supplier charges IGST.</summary>
    /// <summary>
    /// GST under reverse charge on the month's freight and other charges (a GTA's freight at 5%): within the state, so
    /// half CGST and half SGST. The transporter's state is not kept; a CA moves it to IGST for an inter-state GTA.
    /// </summary>
    internal static (decimal Cgst, decimal Sgst, decimal Igst) ReverseCharge(IEnumerable<PurchaseCharge> charges)
    {
        var tax = charges.Where(c => c.ReverseChargeRate is > 0).Sum(c => decimal.Round(c.Amount * c.ReverseChargeRate!.Value / 100m, 2));
        var half = decimal.Round(tax / 2, 2);
        return (half, tax - half, 0);
    }

    private static (decimal Cgst, decimal Sgst, decimal Igst) InputTax(MonthData d)
    {
        var shopState = d.ShopGstin is { Length: 15 } sg ? sg[..2] : null;
        decimal c = 0, s = 0, i = 0;
        // Supplier credit notes take back the input tax on what went back.
        foreach (var e in d.SupplierCredits.Where(e => e.Gst is { } g && g != 0 && ClaimableFrom(e.SupplierId, d)))
        {
            var gstin = d.Suppliers[e.SupplierId].Gstin!;
            if (shopState is not null && gstin[..2] != shopState)
            {
                i -= e.Gst!.Value;
            }
            else
            {
                var half = decimal.Round(e.Gst!.Value / 2, 2);
                (c, s) = (c - half, s - (e.Gst.Value - half));
            }
        }

        foreach (var p in d.Purchases.Where(p => Claimable(p, d)))
        {
            var gst = p.Lines.Sum(l => l.Gst);
            var gstin = d.Suppliers[p.SupplierId].Gstin!;
            if (shopState is not null && gstin[..2] != shopState)
            {
                i += gst;
            }
            else
            {
                var half = decimal.Round(gst / 2, 2);
                (c, s) = (c + half, s + gst - half);
            }
        }

        return (c, s, i);
    }

    /// <summary>
    /// The sales register for the CA: every bill of the month in number order (cancelled ones too, with who cancelled
    /// and why), then the credit notes, with the tax by head, how it was paid, what went on khata, the counter and who
    /// made it, and a totals row of what stands.
    /// </summary>
    private static async Task<IResult> SalesRegisterAsync(string? month, AppDbContext db, ITenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        if (IndiaTime.ParseMonth(month ?? IndiaTime.Today(clock).ToString("yyyy-MM", CultureInfo.InvariantCulture)) is not { } period)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["month"] = ["Use a month like 2026-10."] });
        }

        var d = await LoadAsync(db, tenant, period, ct);
        static string C(string? text) => text is null ? "" : text.Contains(',') || text.Contains('"') || text.Contains('\n') ? $"\"{text.Replace("\"", "\"\"")}\"" : text;
        var csv = new StringBuilder("Date,Time,Bill no,Party,Buyer GSTIN,Type,Status,Taxable,CGST,SGST,IGST,Bill total,Cash,UPI,Card or bank,On khata,Counter,Made by,Cancelled by reason,Cancelled on\n");
        decimal tT = 0, tC = 0, tS = 0, tI = 0, tTotal = 0, tCash = 0, tUpi = 0, tBank = 0, tKhata = 0;
        foreach (var b in d.Bills.Concat(d.Cancelled).OrderBy(b => b.FinancialYear).ThenBy(b => b.Number))
        {
            var (taxable, cgst, sgst, igst) = Tax(b);
            var at = b.OccurredAt.ToOffset(IndiaTime.Offset);
            var type = b.Gstin is null ? "No GSTIN" : b.BillOfSupply ? "Bill of supply" : b.BuyerGstin is not null && IsValidGstin(b.BuyerGstin) ? "B2B" : "B2C";
            var (cash, upi) = (b.PaidBy(PaymentMode.Cash), b.PaidBy(PaymentMode.Upi));
            var bank = b.PaidAmount - cash - upi;
            var khata = b.CustomerId is null ? 0 : Math.Max(0, b.Total - b.PaidAmount - b.ExchangeCredit);
            var live = b.CancelledAt is null;
            if (live)
            {
                (tT, tC, tS, tI, tTotal, tCash, tUpi, tBank, tKhata) = (tT + taxable, tC + cgst, tS + sgst, tI + igst, tTotal + b.Total, tCash + cash, tUpi + upi, tBank + bank, tKhata + khata);
            }

            csv.AppendJoin(',', at.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), at.ToString("HH:mm", CultureInfo.InvariantCulture), b.BillNo, C(Party(b, d)), b.BuyerGstin ?? "", type,
                live ? "Active" : "Cancelled", Amount(taxable), Amount(cgst), Amount(sgst), Amount(igst), Amount(b.Total), Amount(cash), Amount(upi), Amount(bank), Amount(khata),
                C(b.Counter), C(d.Users.GetValueOrDefault(b.CreatedByUserId)), C(b.CancelReason),
                b.CancelledAt?.ToOffset(IndiaTime.Offset).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture) ?? "").Append('\n');
        }

        csv.AppendJoin(',', "Total (bills that stand)", "", "", "", "", "", "", Amount(tT), Amount(tC), Amount(tS), Amount(tI), Amount(tTotal), Amount(tCash), Amount(tUpi), Amount(tBank), Amount(tKhata)).Append('\n');
        csv.Append("\nCredit note,Date,Against bill,Party,Reason,Taxable,CGST,SGST,IGST,Total\n");
        foreach (var n in d.Notes)
        {
            var party = n.CustomerId is { } id && d.Customers.TryGetValue(id, out var cust) ? cust.Name : "Cash";
            csv.AppendJoin(',', n.NoteNo, n.OccurredAt.ToOffset(IndiaTime.Offset).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), d.NoteBills.GetValueOrDefault(n.BillId)?.BillNo ?? "", C(party), C(n.Reason),
                Amount(n.Lines.Sum(l => l.TaxableValue)), Amount(n.Lines.Sum(l => l.Cgst)), Amount(n.Lines.Sum(l => l.Sgst)), Amount(n.Lines.Sum(l => l.Igst)), Amount(n.Total)).Append('\n');
        }

        var name = $"{period.Year:D4}-{period.Month:D2}";
        return TypedResults.File(Encoding.UTF8.GetPreamble().Concat(Encoding.UTF8.GetBytes(csv.ToString())).ToArray(), "text/csv", $"sales-register-{name}.csv");
    }

    /// <summary>What a sale debits: the khata party with the whole bill, or for a walk-in the accounts the money went into.</summary>
    private static List<(string Ledger, decimal Amount)> Debits(Bill b, string party, MonthData d)
    {
        if (b.CustomerId is not null)
        {
            return [(party, b.Total)];
        }

        var parts = b.Parts().Where(p => p.Amount > 0).GroupBy(p => Into(p.Mode, d)).Select(g => (Ledger: g.Key, Amount: g.Sum(p => p.Amount))).ToList();
        var rest = b.Total - parts.Sum(p => p.Amount);
        if (rest != 0)
        {
            // Not paid in money (an exchange credit, a rounding): it stays against cash, as before.
            var cash = parts.FindIndex(p => p.Ledger == d.Names["cash"]);
            if (cash >= 0) parts[cash] = (parts[cash].Ledger, parts[cash].Amount + rest);
            else parts.Add((d.Names["cash"], rest));
        }

        return parts.Where(p => p.Amount != 0).ToList();
    }

    /// <summary>The account money comes into: UPI to its own, card, cheque and bank transfer to the bank, the rest to cash.</summary>
    private static string Into(PaymentMode? mode, MonthData d) => mode switch
    {
        PaymentMode.Upi => d.Names["upi"],
        PaymentMode.Card or PaymentMode.Cheque or PaymentMode.Bank or PaymentMode.Finance => d.Names["bank"],
        // Paid with a gift voucher: it settles what the shop owes the voucher's holder.
        PaymentMode.Voucher => d.Names.GetValueOrDefault("vouchers") ?? "Gift Vouchers",
        _ => d.Names["cash"],
    };

    /// <summary>
    /// Whether the shop gets back the GST it pays when it buys: only a registered shop, and not on composition. For any
    /// other, that GST is part of what the goods cost.
    /// </summary>
    internal static Task<bool> ClaimsInputTaxAsync(AppDbContext db, CancellationToken ct) =>
        db.Shops.AsNoTracking().AnyAsync(s => s.Id == db.ShopIdNow && s.Gstin != null && s.Gstin != "" && !s.GstComposition, ct);

    /// <summary>
    /// Input tax can be claimed only by a registered, regular (not composition) shop, and only on a bill from a supplier with
    /// a valid GSTIN: an unregistered supplier's "GST" is part of the cost.
    /// </summary>
    private static bool Claimable(Purchase p, MonthData d) => ClaimableFrom(p.SupplierId, d);

    private static bool ClaimableFrom(Guid supplierId, MonthData d) =>
        !d.Composition && !string.IsNullOrEmpty(d.ShopGstin) && d.Suppliers.TryGetValue(supplierId, out var s) && s.Gstin is not null && IsValidGstin(s.Gstin);

    /// <summary>Money paid out comes from cash, the UPI account or the bank, as it was paid.</summary>
    private static string PaidFrom(PaymentMode? mode, MonthData d) => mode switch
    {
        PaymentMode.Upi => d.Names["upi"],
        PaymentMode.Bank => d.Names["bank"],
        _ => d.Names["cash"],
    };

    /// <summary>
    /// Supplier bills as Purchase vouchers (the supplier credited; purchase, input tax and freight debited), supplier
    /// payments as Payment vouchers, and the kharcha book as Payment vouchers to each heading's account. A composition
    /// shop can't claim input tax, so its tax stays in the purchase cost. Cash put in the bank is a Contra.
    /// </summary>
    private static void Buying(MonthData d, StringBuilder body)
    {
        var shopState = d.ShopGstin is { Length: 15 } sg ? sg[..2] : null;
        void Entry(string ledger, decimal amount, bool debit) =>
            body.Append($"<ALLLEDGERENTRIES.LIST><LEDGERNAME>{X(ledger)}</LEDGERNAME><ISDEEMEDPOSITIVE>{(debit ? "Yes" : "No")}</ISDEEMEDPOSITIVE><AMOUNT>{(debit ? "-" : "")}{Amount(amount)}</AMOUNT></ALLLEDGERENTRIES.LIST>");
        string Day(DateTimeOffset at) => at.ToOffset(IndiaTime.Offset).ToString("yyyyMMdd", CultureInfo.InvariantCulture);

        foreach (var p in d.Purchases)
        {
            var (name, gstin) = d.Suppliers.GetValueOrDefault(p.SupplierId, ("Supplier", null));
            var taxable = p.Lines.Sum(l => l.Taxable);
            var gst = p.Lines.Sum(l => l.Gst);
            var interState = shopState is not null && gstin is { Length: 15 } && gstin[..2] != shopState;
            var debits = new List<(string Ledger, decimal Amount)>();
            if (!Claimable(p, d))
            {
                debits.Add((d.Names["purchases"], taxable + gst));
            }
            else
            {
                debits.Add((d.Names["purchases"], taxable));
                var half = decimal.Round(gst / 2, 2);
                debits.AddRange(interState ? [(d.Names["inputIgst"], gst)] : [(d.Names["inputCgst"], half), (d.Names["inputSgst"], gst - half)]);
            }

            debits.Add((d.Names["freight"], p.ExtraCharges));
            var roundOff = p.Total - debits.Sum(x => x.Amount);
            body.Append($"<TALLYMESSAGE><VOUCHER VCHTYPE=\"Purchase\" ACTION=\"Create\"><GUID>gk-{p.Id}</GUID><DATE>{Day(p.OccurredAt)}</DATE><VOUCHERTYPENAME>Purchase</VOUCHERTYPENAME>")
                .Append($"<REFERENCE>{X(p.BillNo ?? "")}</REFERENCE><PARTYLEDGERNAME>{X(name)}</PARTYLEDGERNAME>{(gstin is not null ? $"<PARTYGSTIN>{gstin}</PARTYGSTIN>" : "")}<PERSISTEDVIEW>Accounting Voucher View</PERSISTEDVIEW>");
            Entry(name, p.Total, debit: false);
            foreach (var (ledger, amount) in debits.Where(x => x.Amount != 0))
            {
                Entry(ledger, amount, debit: true);
            }

            if (roundOff != 0)
            {
                Entry(d.Names["roundOff"], Math.Abs(roundOff), debit: roundOff > 0);
            }

            body.Append("</VOUCHER></TALLYMESSAGE>\n");
        }

        foreach (var e in d.SupplierPayments)
        {
            var name = d.Suppliers.GetValueOrDefault(e.SupplierId, ("Supplier", null)).Name;
            var note = string.Join(" · ", new[] { e.Note, e.Reference }.Where(x => !string.IsNullOrWhiteSpace(x)));
            body.Append($"<TALLYMESSAGE><VOUCHER VCHTYPE=\"Payment\" ACTION=\"Create\"><GUID>gk-{e.Id}</GUID><DATE>{Day(e.OccurredAt)}</DATE><VOUCHERTYPENAME>Payment</VOUCHERTYPENAME>")
                .Append($"<PARTYLEDGERNAME>{X(name)}</PARTYLEDGERNAME>{(note.Length > 0 ? $"<NARRATION>{X(note)}</NARRATION>" : "")}<PERSISTEDVIEW>Accounting Voucher View</PERSISTEDVIEW>");
            Entry(name, Math.Abs(e.Amount), debit: true);
            Entry(PaidFrom(e.Mode, d), Math.Abs(e.Amount), debit: false);
            body.Append("</VOUCHER></TALLYMESSAGE>\n");
        }

        // Supplier credit notes as Debit Notes: the supplier is debited (owed less), purchases credited.
        foreach (var e in d.SupplierCredits)
        {
            // A note undone (its goods receipt cancelled) has the opposite sign: the same voucher with every side turned over.
            var undo = e.Amount > 0;
            var name = d.Suppliers.GetValueOrDefault(e.SupplierId, ("Supplier", null)).Name;
            var note = string.Join(" · ", new[] { e.Note, e.Reference }.Where(x => !string.IsNullOrWhiteSpace(x)));
            body.Append($"<TALLYMESSAGE><VOUCHER VCHTYPE=\"{(undo ? "Credit Note" : "Debit Note")}\" ACTION=\"Create\"><GUID>gk-{e.Id}</GUID><DATE>{Day(e.OccurredAt)}</DATE><VOUCHERTYPENAME>{(undo ? "Credit Note" : "Debit Note")}</VOUCHERTYPENAME>{(e.Reference is { Length: > 0 } no ? $"<VOUCHERNUMBER>{X(no)}</VOUCHERNUMBER>" : "")}")
                .Append($"<PARTYLEDGERNAME>{X(name)}</PARTYLEDGERNAME>{(note.Length > 0 ? $"<NARRATION>{X(note)}</NARRATION>" : "")}<PERSISTEDVIEW>Accounting Voucher View</PERSISTEDVIEW>");
            Entry(name, Math.Abs(e.Amount), debit: !undo);
            // The GST in it reverses the input tax taken on those goods (only where it was claimable).
            var back = e.Gst is { } g && g != 0 && ClaimableFrom(e.SupplierId, d) ? Math.Abs(g) : 0;
            Entry(d.Names["purchases"], Math.Abs(e.Amount) - back, debit: undo);
            if (back > 0)
            {
                var sGstin = d.Suppliers[e.SupplierId].Gstin!;
                if (shopState is not null && sGstin[..2] != shopState)
                {
                    Entry(d.Names["inputIgst"], back, debit: undo);
                }
                else
                {
                    var half = decimal.Round(back / 2, 2);
                    Entry(d.Names["inputCgst"], half, debit: undo);
                    Entry(d.Names["inputSgst"], back - half, debit: undo);
                }
            }
            body.Append("</VOUCHER></TALLYMESSAGE>\n");
        }

        // Freight, hamali or commission not paid yet: in the goods' cost, and owed to the transporter until paid.
        foreach (var (charge, bill) in d.UnpaidFreight)
        {
            body.Append($"<TALLYMESSAGE><VOUCHER VCHTYPE=\"Journal\" ACTION=\"Create\"><GUID>gk-{charge.Id}</GUID><DATE>{Day(bill.OccurredAt)}</DATE><VOUCHERTYPENAME>Journal</VOUCHERTYPENAME>")
                .Append($"<NARRATION>{X($"{charge.Label} on supplier bill {bill.BillNo}".Trim())}</NARRATION><PERSISTEDVIEW>Accounting Voucher View</PERSISTEDVIEW>");
            Entry(d.Names["freight"], charge.Amount, debit: true);
            Entry(d.Names["freightPayable"], charge.Amount, debit: false);
            body.Append("</VOUCHER></TALLYMESSAGE>\n");
        }

        // Cash moved by hand: into or out of the bank is a Contra; cash brought in is capital, cash taken out drawings.
        foreach (var m in d.CashMoves)
        {
            var (kind, debit, credit) = m.Kind switch
            {
                CashMoveKind.ToBank => ("Contra", d.Names["bank"], d.Names["cash"]),
                CashMoveKind.FromBank => ("Contra", d.Names["cash"], d.Names["bank"]),
                CashMoveKind.Added => ("Receipt", d.Names["cash"], d.Names["capital"]),
                _ => ("Payment", d.Names["home"], d.Names["cash"]),
            };
            body.Append($"<TALLYMESSAGE><VOUCHER VCHTYPE=\"{kind}\" ACTION=\"Create\"><GUID>gk-{m.Id}</GUID><DATE>{Day(m.OccurredAt)}</DATE><VOUCHERTYPENAME>{kind}</VOUCHERTYPENAME>")
                .Append($"{(string.IsNullOrWhiteSpace(m.Note) ? "" : $"<NARRATION>{X(m.Note)}</NARRATION>")}<PERSISTEDVIEW>Accounting Voucher View</PERSISTEDVIEW>");
            Entry(debit, m.Amount, debit: true);
            Entry(credit, m.Amount, debit: false);
            body.Append("</VOUCHER></TALLYMESSAGE>\n");
        }

        foreach (var e in d.Expenses)
        {
            var deposit = e.Category == ExpenseCategory.Deposit;
            var kind = deposit ? "Contra" : "Payment";
            var to = deposit ? d.Names["bank"] : d.FreightExpenses.Contains(e.Id) ? d.Names["freight"] : d.Names[(ExpenseLedgers.TryGetValue(e.Category, out var where) ? where.Key : "other")];
            body.Append($"<TALLYMESSAGE><VOUCHER VCHTYPE=\"{kind}\" ACTION=\"Create\"><GUID>gk-{e.Id}</GUID><DATE>{Day(e.OccurredAt)}</DATE><VOUCHERTYPENAME>{kind}</VOUCHERTYPENAME>")
                .Append($"{(string.IsNullOrWhiteSpace(e.Note) ? "" : $"<NARRATION>{X(e.Note)}</NARRATION>")}<PERSISTEDVIEW>Accounting Voucher View</PERSISTEDVIEW>");
            Entry(to, e.Amount, debit: true);
            Entry(deposit ? d.Names["cash"] : PaidFrom(e.Mode, d), e.Amount, debit: false);
            body.Append("</VOUCHER></TALLYMESSAGE>\n");
        }
    }


    /// <summary>The sheet for the CA: every bill, then GST by rate, then by HSN. Opens in Excel.</summary>
    private static string Summary(MonthData d)
    {
        static string C(string? text) => text is null ? "" : text.Contains(',') || text.Contains('"') ? $"\"{text.Replace("\"", "\"\"")}\"" : text;
        var csv = new StringBuilder("Bill no,Date,Party,Buyer GSTIN,Type,Status,Total,Taxable,CGST,SGST,IGST\n");
        foreach (var b in d.Bills.Concat(d.Cancelled).OrderBy(b => b.FinancialYear).ThenBy(b => b.Number))
        {
            var (taxable, cgst, sgst, igst) = Tax(b);
            var type = b.Gstin is null ? "No GSTIN (before GST plan)" : b.BillOfSupply ? "Bill of supply" : b.BuyerGstin is not null && IsValidGstin(b.BuyerGstin) ? "B2B" : "B2C";
            csv.AppendJoin(',', b.BillNo, b.OccurredAt.ToOffset(IndiaTime.Offset).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), C(Party(b, d)), b.BuyerGstin ?? "", type,
                b.CancelledAt is null ? "Active" : "Cancelled", Amount(b.Total), Amount(taxable), Amount(cgst), Amount(sgst), Amount(igst)).Append('\n');
        }

        var taxed = d.Bills.Where(b => b.Gstin != null && !b.BillOfSupply).SelectMany(b => b.Lines).ToList();
        csv.Append("\nGST rate,Taxable,CGST,SGST,IGST\n");
        foreach (var g in taxed.GroupBy(l => l.GstRate).OrderBy(g => g.Key))
        {
            csv.AppendJoin(',', g.Key is { } r ? $"{r:0.##}%" : "Rate not set", Amount(g.Sum(l => LineTax(l).Taxable)), Amount(g.Sum(l => LineTax(l).Cgst)), Amount(g.Sum(l => LineTax(l).Sgst)), Amount(g.Sum(l => LineTax(l).Igst))).Append('\n');
        }

        csv.Append("\nCredit note,Date,Against bill,Party,Reason,Total,Taxable,CGST,SGST,IGST\n");
        foreach (var n in d.Notes)
        {
            var bill = d.Bills.Concat(d.Cancelled).FirstOrDefault(b => b.Id == n.BillId)?.BillNo ?? "(earlier month)";
            var party = n.CustomerId is { } id && d.Customers.TryGetValue(id, out var cust) ? cust.Name : "Cash";
            csv.AppendJoin(',', n.NoteNo, n.OccurredAt.ToOffset(IndiaTime.Offset).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), bill, C(party), C(n.Reason),
                Amount(n.Total), Amount(n.Lines.Sum(l => l.TaxableValue)), Amount(n.Lines.Sum(l => l.Cgst)), Amount(n.Lines.Sum(l => l.Sgst)), Amount(n.Lines.Sum(l => l.Igst))).Append('\n');
        }

        // GSTR-1 Table 12: B2B and B2C apart, by HSN, rate and unit code, with credit notes taken off.
        var (saleLines, returnLines) = (SaleLines(d), ReturnLines(d));
        csv.Append("\nHSN table (GSTR-1 Table 12),HSN,GST rate,UQC,Quantity,Taxable,CGST,SGST,IGST\n");
        foreach (var h in GstReturns.Hsn(saleLines, returnLines))
        {
            csv.AppendJoin(',', h.Section, h.Hsn, h.Rate is { } r ? $"{r:0.##}%" : "", h.Uqc, h.Quantity.ToString(CultureInfo.InvariantCulture),
                Amount(h.Taxable), Amount(h.Cgst), Amount(h.Sgst), Amount(h.Igst)).Append('\n');
        }

        var pay = GstReturns.Payable(d.Composition, d.Bills.Sum(b => b.Total) - d.Notes.Sum(n => n.Total), saleLines, returnLines, InputTax(d), d.ReverseCharge);
        if (d.Composition)
        {
            csv.Append($"\nCMP-08 working,Turnover {Amount(pay.CompositionTurnover ?? 0)},Tax at 1% {Amount(pay.CompositionTax ?? 0)},CGST {Amount(pay.PayCgst)},SGST {Amount(pay.PaySgst)}\n");
        }
        else
        {
            csv.Append("\nGSTR-3B working,CGST,SGST,IGST\n");
            csv.AppendJoin(',', "Tax on sales (less credit notes)", Amount(pay.OutputCgst), Amount(pay.OutputSgst), Amount(pay.OutputIgst)).Append('\n');
            csv.AppendJoin(',', "Input tax claimable", Amount(pay.InputCgst), Amount(pay.InputSgst), Amount(pay.InputIgst)).Append('\n');
            csv.AppendJoin(',', "To pay", Amount(pay.PayCgst), Amount(pay.PaySgst), Amount(pay.PayIgst)).Append('\n');
            csv.AppendJoin(',', "Credit carried forward", Amount(pay.CarryCgst), Amount(pay.CarrySgst), Amount(pay.CarryIgst)).Append('\n');
        }

        csv.Append("\nReceipt (money received),Date,Party,Mode,UPI ref,Amount\n");
        foreach (var e in d.Receipts)
        {
            var party = d.Customers.TryGetValue(e.CustomerId, out var c) ? c.Name : "Cash";
            csv.AppendJoin(',', "Receipt", ReceivedAt(e).ToOffset(IndiaTime.Offset).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture), C(party),
                e.Kind == LedgerEntryKind.Tds ? "TDS" : e.PaymentMode switch { PaymentMode.Upi => "UPI", PaymentMode.Card => "Card", PaymentMode.Cheque => "Cheque", _ => "Cash" }, e.UpiRef ?? e.ChequeNo ?? "", Amount(Math.Abs(e.Amount))).Append('\n');
        }

        return csv.ToString();
    }
}
