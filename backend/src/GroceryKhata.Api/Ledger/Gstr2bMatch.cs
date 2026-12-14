using System.Globalization;
using System.Text.Json;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>How one supplier invoice compares between GSTR-2B (what suppliers filed) and the shop's own purchase bills.</summary>
public enum MatchState
{
    /// <summary>In both, and the value and tax agree (within ₹1).</summary>
    Matched,

    /// <summary>In both, but the value or tax differs: check the bill typed in, or ask the supplier.</summary>
    Mismatch,

    /// <summary>The supplier filed it, but it isn't in the shop's books: a bill not entered yet.</summary>
    NotInBooks,

    /// <summary>In the books, but the supplier hasn't filed it: no input tax credit until they do.</summary>
    NotFiled,
}

public sealed record MatchRow(MatchState State, string Gstin, string? SupplierName, string InvoiceNo, DateOnly? InvoiceDate,
    decimal? PortalValue, decimal? PortalTax, decimal? BooksValue, decimal? BooksTax, Guid? PurchaseId);

/// <summary>The month's comparison, with the input tax credit each state carries.</summary>
public sealed record Gstr2bMatchDto(string? Period, int Matched, int Mismatch, int NotInBooks, int NotFiled, decimal MatchedTax, decimal AtRiskTax, IReadOnlyList<MatchRow> Rows);

/// <summary>
/// GSTR-2B against the purchase bills: the owner downloads the month's GSTR-2B JSON from the GST portal and uploads it;
/// each supplier invoice (by supplier GSTIN and invoice number) is matched with a purchase bill. Bills the supplier hasn't
/// filed are input tax credit at risk; invoices filed but not in the books are bills not entered. Nothing is stored.
/// </summary>
public static class Gstr2bMatch
{
    private const decimal Tolerance = 1m;

    public static IEndpointRouteBuilder MapGstr2bMatch(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/v1/gst/gstr2b/match", MatchAsync).WithTags("Reports").RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    /// <summary>Invoice numbers as the supplier wrote them vary ("INV/0012" and "inv-12"): letters and digits only, leading zeros dropped.</summary>
    public static string Key(string? invoiceNo)
    {
        var plain = new string((invoiceNo ?? "").Where(char.IsLetterOrDigit).ToArray()).ToUpperInvariant();
        var digitsStart = plain.TakeWhile(char.IsLetter).Count();
        var tail = plain[digitsStart..].TrimStart('0');
        return plain[..digitsStart] + (tail.Length == 0 && digitsStart < plain.Length ? "0" : tail);
    }

    private sealed record PortalInvoice(string Gstin, string? Name, string InvoiceNo, DateOnly? Date, decimal Value, decimal Tax);

    /// <summary>Reads GSTR-2B's B2B invoices: data.docdata.b2b[].{ctin, trdnm, inv[].{inum, dt, val, igst, cgst, sgst, cess}}.</summary>
    private static (string? Period, List<PortalInvoice> Invoices)? Read(JsonElement root)
    {
        var data = root.TryGetProperty("data", out var d) ? d : root;
        var period = data.TryGetProperty("rtnprd", out var p) ? p.GetString() : null;
        if (!data.TryGetProperty("docdata", out var docs) || !docs.TryGetProperty("b2b", out var b2b) || b2b.ValueKind != JsonValueKind.Array)
        {
            return docs.ValueKind == JsonValueKind.Object ? (period, []) : null;
        }

        static decimal Num(JsonElement e, string name) => e.TryGetProperty(name, out var v) && v.ValueKind == JsonValueKind.Number ? v.GetDecimal() : 0m;
        var list = new List<PortalInvoice>();
        foreach (var supplier in b2b.EnumerateArray())
        {
            var gstin = supplier.TryGetProperty("ctin", out var c) ? c.GetString()?.Trim().ToUpperInvariant() : null;
            if (gstin is null || !supplier.TryGetProperty("inv", out var invoices)) continue;
            var name = supplier.TryGetProperty("trdnm", out var n) ? n.GetString() : null;
            foreach (var inv in invoices.EnumerateArray())
            {
                var no = inv.TryGetProperty("inum", out var i) ? i.GetString() : null;
                if (string.IsNullOrWhiteSpace(no)) continue;
                DateOnly? date = inv.TryGetProperty("dt", out var dt) && DateOnly.TryParseExact(dt.GetString(), "dd-MM-yyyy", CultureInfo.InvariantCulture, DateTimeStyles.None, out var parsed) ? parsed : null;
                list.Add(new PortalInvoice(gstin, name, no.Trim(), date, Num(inv, "val"), Num(inv, "igst") + Num(inv, "cgst") + Num(inv, "sgst") + Num(inv, "cess")));
            }
        }

        return (period, list);
    }

    private static async Task<IResult> MatchAsync(JsonElement body, AppDbContext db, CancellationToken ct)
    {
        if (Read(body) is not { } read) return Invalid("File", "This isn't a GSTR-2B file. Download the month's GSTR-2B as JSON from the GST portal.");
        var (period, portal) = read;

        // The books: purchase bills of the 2B's month (MMYYYY), or of the months its invoices are dated in.
        DateOnly from, to;
        if (period is { Length: 6 } && int.TryParse(period[..2], out var m) && int.TryParse(period[2..], out var y) && m is >= 1 and <= 12)
        {
            from = new DateOnly(y, m, 1);
            to = from.AddMonths(1);
        }
        else if (portal.Count > 0 && portal.Where(x => x.Date != null).Select(x => x.Date!.Value).DefaultIfEmpty().Min() is var first && first != default)
        {
            from = new DateOnly(first.Year, first.Month, 1);
            to = new DateOnly(portal.Max(x => x.Date ?? first).Year, portal.Max(x => x.Date ?? first).Month, 1).AddMonths(1);
        }
        else
        {
            return Invalid("File", "The file has no invoices or month.");
        }

        var fromAt = new DateTimeOffset(from.ToDateTime(TimeOnly.MinValue), IndiaTime.Offset).ToUniversalTime();
        var toAt = new DateTimeOffset(to.ToDateTime(TimeOnly.MinValue), IndiaTime.Offset).ToUniversalTime();
        var books = await (from p in db.Purchases.AsNoTracking()
                           join s in db.Suppliers.AsNoTracking() on p.SupplierId equals s.Id
                           where p.CancelledAt == null && p.OccurredAt >= fromAt && p.OccurredAt < toAt && s.Gstin != null
                           select new { p.Id, p.BillNo, p.Total, p.OccurredAt, s.Gstin, s.Name, Tax = p.Lines.Sum(l => l.Gst) }).ToListAsync(ct);
        // Jewellery supplier lots are supplier bills on the portal too.
        var lots = await JewelleryLotEndpoints.AsPurchasesAsync(db, fromAt, toAt, ct);
        var lotSuppliers = lots.Select(l => l.SupplierId).Distinct().ToList();
        var lotParties = await db.Suppliers.AsNoTracking().Where(s => lotSuppliers.Contains(s.Id) && s.Gstin != null).ToDictionaryAsync(s => s.Id, s => new { s.Gstin, s.Name }, ct);
        books.AddRange(lots.Where(l => lotParties.ContainsKey(l.SupplierId))
            .Select(l => new { l.Id, l.BillNo, l.Total, l.OccurredAt, lotParties[l.SupplierId].Gstin, lotParties[l.SupplierId].Name, Tax = l.Lines.Sum(x => x.Gst) }));

        var rows = new List<MatchRow>();
        var used = new HashSet<Guid>();
        foreach (var inv in portal)
        {
            var book = books.FirstOrDefault(b => !used.Contains(b.Id) && b.Gstin!.Trim().ToUpperInvariant() == inv.Gstin && Key(b.BillNo) == Key(inv.InvoiceNo));
            if (book is null)
            {
                rows.Add(new(MatchState.NotInBooks, inv.Gstin, inv.Name, inv.InvoiceNo, inv.Date, inv.Value, inv.Tax, null, null, null));
                continue;
            }

            used.Add(book.Id);
            var same = Math.Abs(book.Total - inv.Value) <= Tolerance && Math.Abs(book.Tax - inv.Tax) <= Tolerance;
            rows.Add(new(same ? MatchState.Matched : MatchState.Mismatch, inv.Gstin, book.Name, inv.InvoiceNo, inv.Date, inv.Value, inv.Tax, book.Total, book.Tax, book.Id));
        }

        rows.AddRange(books.Where(b => !used.Contains(b.Id)).Select(b => new MatchRow(MatchState.NotFiled, b.Gstin!, b.Name, b.BillNo ?? "—",
            DateOnly.FromDateTime(b.OccurredAt.ToOffset(IndiaTime.Offset).DateTime), null, null, b.Total, b.Tax, b.Id)));

        var ordered = rows.OrderBy(r => r.State switch { MatchState.Mismatch => 0, MatchState.NotFiled => 1, MatchState.NotInBooks => 2, _ => 3 }).ThenBy(r => r.SupplierName).ToList();
        return TypedResults.Ok(new Gstr2bMatchDto(period,
            rows.Count(r => r.State == MatchState.Matched), rows.Count(r => r.State == MatchState.Mismatch), rows.Count(r => r.State == MatchState.NotInBooks),
            rows.Count(r => r.State == MatchState.NotFiled), rows.Where(r => r.State == MatchState.Matched).Sum(r => r.PortalTax ?? 0),
            rows.Where(r => r.State is MatchState.NotFiled or MatchState.Mismatch).Sum(r => r.BooksTax ?? 0), ordered));
    }
}
