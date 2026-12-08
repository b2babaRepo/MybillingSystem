using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// What a distributor calls one of the shop's items ("DOLO-650 TAB 15'S" for "Dolo 650"), remembered from the shop's own
/// pick so their next bill matches by itself. Kept per distributor: two of them name the same item differently.
/// </summary>
public sealed class SupplierItemName : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid SupplierId { get; set; }

    /// <summary>The distributor's name for it, folded (upper case, single spaces) so small differences still match.</summary>
    public required string Name { get; set; }

    public Guid ProductId { get; set; }
}

public sealed record PurchaseCsvRequest(string Text);

public sealed record ItemNamePick(string Name, Guid ProductId);

public sealed record ItemNamesRequest(IReadOnlyList<ItemNamePick>? Picks);

/// <summary>
/// A distributor's purchase bill as a CSV file (the export Marg, Tally and most distributor software give) turned into the
/// same draft a bill photo gives: lines matched to the shop's items, with what to check. Nothing is saved from it directly.
/// </summary>
public static class PurchaseCsv
{
    public const int MaxChars = 500_000;

    public static IEndpointRouteBuilder MapPurchaseCsv(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/suppliers").WithTags("Suppliers").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPost("/{id:guid}/purchases/csv", ReadAsync);
        group.MapPost("/{id:guid}/item-names", RememberAsync);
        return app;
    }

    // The column a header means, by the words distributors use for it. Checked in this order: "free qty" is free, not quantity.
    private static readonly (string Key, string[] Words)[] Columns =
    [
        ("free", ["free", "fr qty", "frqty", "sch qty", "scheme qty", "bonus"]),
        ("name", ["item name", "product name", "description", "particulars", "item", "product", "medicine", "name"]),
        ("batch", ["batch", "batch no", "b no", "bno", "lot"]),
        ("expiry", ["expiry", "exp", "exp dt", "exp date", "expiry date"]),
        ("mrp", ["mrp", "m.r.p"]),
        ("disc", ["disc", "dis", "discount", "cd", "td"]),
        ("gst", ["gst", "gst %", "tax", "tax %", "igst", "gst rate"]),
        ("rate", ["rate", "ptr", "pur rate", "purchase rate", "p rate", "price", "net rate"]),
        ("qty", ["qty", "quantity", "qnty", "billed qty", "units"]),
    ];

    /// <summary>Which column each field is in, read off a header row; null when the row isn't a header (fewer than three known columns).</summary>
    private static Dictionary<string, int>? Header(IReadOnlyList<string> cells)
    {
        var found = new Dictionary<string, int>();
        for (var i = 0; i < cells.Count; i++)
        {
            var cell = Regex.Replace(cells[i].Trim().ToLowerInvariant().Replace("%", " %").Replace("_", " ").Replace(".", " ").Replace("  ", " "), @"\s+", " ").Trim();
            if (cell.Length == 0) continue;
            foreach (var (key, words) in Columns)
            {
                if (found.ContainsKey(key)) continue;
                // "disc %" and "disc" both mean the discount; a word inside another ("rate" in "gst rate") doesn't count unless whole.
                if (words.Any(w => cell == w || cell == w + " %" || cell.StartsWith(w + " ", StringComparison.Ordinal) && key != "rate" && key != "qty"))
                {
                    found[key] = i;
                    break;
                }
            }
        }

        return found.ContainsKey("name") && found.Count >= 3 ? found : null;
    }

    /// <summary>One CSV line into cells: quoted cells may hold the separator and doubled quotes.</summary>
    private static List<string> Cells(string line, char separator)
    {
        var cells = new List<string>();
        var cell = new StringBuilder();
        var quoted = false;
        for (var i = 0; i < line.Length; i++)
        {
            var c = line[i];
            if (quoted)
            {
                if (c == '"' && i + 1 < line.Length && line[i + 1] == '"') { cell.Append('"'); i++; }
                else if (c == '"') quoted = false;
                else cell.Append(c);
            }
            else if (c == '"') quoted = true;
            else if (c == separator) { cells.Add(cell.ToString().Trim()); cell.Clear(); }
            else cell.Append(c);
        }

        cells.Add(cell.ToString().Trim());
        return cells;
    }

    private static decimal? Number(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return null;
        var clean = text.Replace("₹", "").Replace(",", "").Replace("%", "").Trim();
        return decimal.TryParse(clean, NumberStyles.Number, CultureInfo.InvariantCulture, out var value) ? value : null;
    }

    private static readonly string[] Months = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

    /// <summary>An expiry as distributors print it ("03/27", "3-2027", "MAR-27", "2027-03", "31/03/2027") into yyyy-MM.</summary>
    public static string? Expiry(string? text)
    {
        if (string.IsNullOrWhiteSpace(text)) return null;
        var t = text.Trim().ToUpperInvariant();
        static int Year(string y) => y.Length == 2 ? 2000 + int.Parse(y, CultureInfo.InvariantCulture) : int.Parse(y, CultureInfo.InvariantCulture);
        Match m;
        if ((m = Regex.Match(t, @"^(\d{4})[-/.](\d{1,2})(?:[-/.]\d{1,2})?$")).Success) return Month(int.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture), int.Parse(m.Groups[2].Value, CultureInfo.InvariantCulture));
        if ((m = Regex.Match(t, @"^\d{1,2}[-/.](\d{1,2})[-/.](\d{4}|\d{2})$")).Success) return Month(Year(m.Groups[2].Value), int.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture));
        if ((m = Regex.Match(t, @"^(\d{1,2})[-/.]?(\d{4}|\d{2})$")).Success) return Month(Year(m.Groups[2].Value), int.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture));
        if ((m = Regex.Match(t, @"^([A-Z]{3})[A-Z]*[-/. ]?'?(\d{4}|\d{2})$")).Success && Array.IndexOf(Months, m.Groups[1].Value) is var mi and >= 0) return Month(Year(m.Groups[2].Value), mi + 1);
        return null;
        static string? Month(int year, int month) => month is >= 1 and <= 12 && year is >= 2000 and <= 2100 ? $"{year:D4}-{month:D2}" : null;
    }

    /// <summary>The distributor's name for an item, folded for matching.</summary>
    public static string Fold(string name) => Regex.Replace(name.ToUpperInvariant().Replace("'", "").Replace("’", ""), @"[^A-Z0-9]+", " ").Trim();

    /// <summary>The CSV's lines and bill number. A header row is looked for in the first 30 lines (distributors put their name and address above it).</summary>
    public static InvoiceGuess Parse(string text)
    {
        var lines = text.Replace("\r\n", "\n").Replace('\r', '\n').Split('\n');
        var top = lines.Take(30).ToList();
        // The separator: whichever of comma, semicolon or tab splits the most header-like line.
        var separator = new[] { ',', ';', '\t' }.MaxBy(s => top.Max(l => Header(Cells(l, s))?.Count ?? 0));
        string? billNo = null;
        Dictionary<string, int>? header = null;
        var at = 0;
        for (; at < top.Count; at++)
        {
            var cells = Cells(lines[at], separator);
            if ((header = Header(cells)) is not null) break;
            // "Invoice No: GT/1234" or "Bill No,GT/1234" above the table.
            var joined = string.Join(" ", cells.Where(c => c.Length > 0));
            if (billNo is null && Regex.Match(joined, @"(?i)\b(?:invoice|inv|bill)\s*(?:no|number|#)\.?\s*[:\-]?\s*([A-Z0-9][A-Z0-9/\-]{1,29})") is { Success: true } bm) billNo = bm.Groups[1].Value;
        }

        if (header is null) return new InvoiceGuess(null, billNo, null, []);
        string? Cell(List<string> cells, string key) => header.TryGetValue(key, out var i) && i < cells.Count ? cells[i] : null;
        var read = new List<InvoiceLineGuess>();
        foreach (var line in lines.Skip(at + 1))
        {
            var cells = Cells(line, separator);
            var name = Cell(cells, "name")?.Trim();
            var qty = Number(Cell(cells, "qty"));
            // Totals, blank and sub-heading rows: no name, or a name but no quantity and no rate.
            if (string.IsNullOrWhiteSpace(name) || (qty is null && Number(Cell(cells, "rate")) is null)) continue;
            if (Regex.IsMatch(name, @"(?i)^(total|grand total|sub ?total|net amount|round)")) continue;
            var batch = Cell(cells, "batch")?.Trim();
            read.Add(new InvoiceLineGuess(name[..Math.Min(name.Length, 120)], string.IsNullOrEmpty(batch) ? null : batch[..Math.Min(batch.Length, 30)], Expiry(Cell(cells, "expiry")),
                Number(Cell(cells, "mrp")), qty, Number(Cell(cells, "free")), Number(Cell(cells, "rate")), Number(Cell(cells, "disc")), Number(Cell(cells, "gst"))));
            if (read.Count == 500) break;
        }

        return new InvoiceGuess(null, billNo, null, read);
    }

    private static async Task<IResult> ReadAsync(Guid id, PurchaseCsvRequest request, AppDbContext db, ITenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Text) || request.Text.Length > MaxChars)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Text"] = ["Send the distributor's CSV file, under 500 KB."] });
        }

        var supplier = await db.Suppliers.AsNoTracking().Where(s => s.Id == id).Select(s => new { s.Id, s.Name }).SingleOrDefaultAsync(ct);
        if (supplier is null) return TypedResults.NotFound();
        var guess = Parse(request.Text);
        if (guess.Lines.Count == 0)
        {
            return TypedResults.Problem(statusCode: 400, title: "No item lines found in this file.", detail: "It needs a header row with at least the item name and the quantity or rate (CSV, comma, semicolon or tab separated).");
        }

        var shop = await db.Shops.AsNoTracking().Where(s => s.Id == tenant.ShopId).Select(s => new { s.Type, s.ExtraTypes }).SingleAsync(ct);
        var medical = shop.Type == Shops.ShopType.Medical || shop.ExtraTypes.Contains("medical", StringComparer.OrdinalIgnoreCase);
        var products = (await db.Products.AsNoTracking().Where(p => p.IsActive && !p.IsService).Select(p => new { p.Id, p.Name, p.Mrp }).ToListAsync(ct))
            .Select(p => (p.Id, p.Name, p.Mrp)).ToList();
        var draft = InvoicePhotos.Draft(guess, products, [(supplier.Id, supplier.Name)], IndiaTime.Today(clock), medical);

        // What this distributor's names were matched to before wins over the guess by words.
        var known = await db.Set<SupplierItemName>().AsNoTracking().Where(n => n.SupplierId == id).ToDictionaryAsync(n => n.Name, n => n.ProductId, ct);
        var names = products.ToDictionary(p => p.Id, p => p.Name);
        var lines = draft.Lines.Select(l => known.TryGetValue(Fold(l.Read.Name), out var pid) && names.TryGetValue(pid, out var pname)
            ? l with { ProductId = pid, ProductName = pname, Problems = l.Problems.Where(p => p != "noMatch").ToList() }
            : l).ToList();
        return TypedResults.Ok(draft with { SupplierName = supplier.Name, SupplierId = supplier.Id, Lines = lines });
    }

    /// <summary>Remembers which item each of the distributor's names is, after the owner saved a bill read from their file.</summary>
    private static async Task<IResult> RememberAsync(Guid id, ItemNamesRequest request, AppDbContext db, CancellationToken ct)
    {
        if (!await db.Suppliers.AnyAsync(s => s.Id == id, ct)) return TypedResults.NotFound();
        var picks = (request.Picks ?? []).Where(p => !string.IsNullOrWhiteSpace(p.Name)).Take(500)
            .Select(p => (Name: Fold(p.Name)[..Math.Min(Fold(p.Name).Length, 120)], p.ProductId)).Where(p => p.Name.Length > 0).DistinctBy(p => p.Name).ToList();
        var ids = picks.Select(p => p.ProductId).Distinct().ToList();
        var real = await db.Products.Where(p => ids.Contains(p.Id)).Select(p => p.Id).ToListAsync(ct);
        var keys = picks.Select(p => p.Name).ToList();
        var existing = await db.Set<SupplierItemName>().Where(n => n.SupplierId == id && keys.Contains(n.Name)).ToDictionaryAsync(n => n.Name, ct);
        foreach (var (name, productId) in picks.Where(p => real.Contains(p.ProductId)))
        {
            if (existing.TryGetValue(name, out var row)) row.ProductId = productId;
            else db.Set<SupplierItemName>().Add(new SupplierItemName { SupplierId = id, Name = name, ProductId = productId });
        }

        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }
}
