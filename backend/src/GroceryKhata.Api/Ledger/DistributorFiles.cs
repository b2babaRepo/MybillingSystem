using System.Globalization;
using System.Text.RegularExpressions;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary><see cref="Text"/>: the distributor's bill file as text (CSV, or tab, semicolon or pipe separated).</summary>
public sealed record DistributorFileRequest(Guid SupplierId, string? Text);

/// <summary>
/// A distributor's bill as a file (the CSV or text export pharma distributors send, or an Excel sheet saved as CSV):
/// read by its column names, no AI. It becomes the same draft as a bill photo, for the owner to check and save.
/// </summary>
public static partial class DistributorFiles
{
    /// <summary>Column names distributors use, cleaned to letters and digits, for each field.</summary>
    private static readonly Dictionary<string, string[]> Columns = new()
    {
        ["name"] = ["item", "itemname", "itemdescription", "product", "productname", "description", "particulars", "medicine", "medicinename", "name"],
        ["batch"] = ["batch", "batchno", "batchnumber", "bno"],
        ["expiry"] = ["exp", "expiry", "expdate", "expirydate", "expdt"],
        ["mrp"] = ["mrp", "mrprs"],
        ["qty"] = ["qty", "quantity", "billedqty", "billqty", "qtys", "sqty"],
        ["free"] = ["free", "freeqty", "fqty", "sch", "scheme", "schqty", "bonus"],
        ["rate"] = ["rate", "ptr", "purchaserate", "prate", "netrate", "rateperunit"],
        ["disc"] = ["disc", "discount", "disc%", "cd", "td", "discper", "tradedisc"],
        ["gst"] = ["gst", "gst%", "gstper", "gstrate", "tax", "tax%", "taxper", "igst", "igst%", "igstper"],
        ["cgst"] = ["cgst", "cgst%", "cgstper"],
        ["hsn"] = ["hsn", "hsncode", "hsnsac"],
        ["pack"] = ["pack", "packing", "packsize", "pck"],
        ["billno"] = ["billno", "invoiceno", "invno", "billnumber", "invoicenumber"],
    };

    public static IEndpointRouteBuilder MapDistributorFiles(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/v1/suppliers/purchases/file", ReadAsync).WithTags("Suppliers").RequireAuthorization(Identity.AppPolicies.ShopOwner)
            .WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(1_100_000));
        return app;
    }

    private static string Clean(string header) => new(header.ToLowerInvariant().Where(c => char.IsLetterOrDigit(c) || c == '%').ToArray());

    /// <summary>
    /// The file's lines as a read bill. The header row is the first of the top 15 rows naming an item column and a
    /// quantity column. Rows without a name or a quantity (totals, notes) are skipped. Null when no header is found.
    /// </summary>
    public static InvoiceGuess? Parse(string text, string? supplierName = null)
    {
        var rows = text.Replace("\r\n", "\n").Replace('\r', '\n').Split('\n').Where(l => l.Trim().Length > 0).ToList();
        for (var h = 0; h < Math.Min(rows.Count, 15); h++)
        {
            var separator = new[] { '\t', ';', '|', ',' }.OrderByDescending(c => rows[h].Count(x => x == c)).First();
            var headers = MasterItems.SplitCsv(rows[h], separator).Select(Clean).ToList();
            int Find(string field) => headers.FindIndex(x => Columns[field].Contains(x));
            var at = Columns.Keys.ToDictionary(k => k, Find);
            if (at["name"] < 0 || at["qty"] < 0)
            {
                continue;
            }

            string? billNo = null;
            var lines = new List<InvoiceLineGuess>();
            foreach (var row in rows.Skip(h + 1).Take(200))
            {
                var f = MasterItems.SplitCsv(row, separator);
                string? Cell(string field) => at[field] is >= 0 and var i && i < f.Length && f[i].Trim() is { Length: > 0 } v ? v : null;
                decimal? Number(string field, decimal max) =>
                    Cell(field) is { } v && decimal.TryParse(v.Replace("%", "").Replace("₹", "").Trim(), NumberStyles.Number, CultureInfo.InvariantCulture, out var d) && d >= 0 && d <= max ? decimal.Round(d, 3) : null;
                var name = Cell("name");
                var qty = Number("qty", Money.MaxQuantity);
                if (name is null || qty is null or 0)
                {
                    continue;
                }

                billNo ??= Cell("billno");
                // A pack column ("10X10", "15'S") goes on the name, so tablets per strip can be read off it.
                if (Cell("pack") is { } pack && !name.Contains(pack, StringComparison.OrdinalIgnoreCase))
                {
                    name = $"{name} {pack}";
                }

                var gst = Number("gst", 40) ?? (Number("cgst", 20) is { } half ? half * 2 : null);
                var hsn = Cell("hsn") is { } hs && new string(hs.Where(char.IsDigit).ToArray()) is { Length: >= 4 and <= 8 } digits ? digits : null;
                lines.Add(new InvoiceLineGuess(name[..Math.Min(name.Length, 120)], Cell("batch")?.ToUpperInvariant() is { } b ? b[..Math.Min(b.Length, 30)] : null,
                    Expiry(Cell("expiry")), Number("mrp", Money.MaxAmount), qty, Number("free", Money.MaxQuantity) ?? 0, Number("rate", Money.MaxAmount),
                    Number("disc", 99) ?? 0, gst, hsn));
            }

            return new InvoiceGuess(supplierName, billNo?[..Math.Min(billNo.Length, 40)], null, lines);
        }

        return null;
    }

    /// <summary>An expiry as distributors write it ("05/27", "5/2027", "2027-05", "MAY-27", "31/05/2027") as "2027-05", or null.</summary>
    public static string? Expiry(string? text)
    {
        if (text is null)
        {
            return null;
        }

        var t = text.Trim().ToUpperInvariant();
        if (IsoMonth().Match(t) is { Success: true } iso)
        {
            return $"{iso.Groups[1].Value}-{int.Parse(iso.Groups[2].Value, CultureInfo.InvariantCulture):00}";
        }

        var named = NamedMonth().Match(t);
        var (month, year) = named.Success
            ? (DateTime.ParseExact(named.Groups[1].Value[..3], "MMM", CultureInfo.InvariantCulture).Month, named.Groups[2].Value)
            : SlashMonth().Match(t) is { Success: true } m ? (int.Parse(m.Groups[1].Value, CultureInfo.InvariantCulture), m.Groups[2].Value) : (0, "");
        if (month is < 1 or > 12 || year.Length is not (2 or 4))
        {
            return null;
        }

        return $"{(year.Length == 2 ? "20" + year : year)}-{month:00}";
    }

    [GeneratedRegex(@"^(\d{4})[-/](\d{1,2})(?:[-/]\d{1,2})?$")]
    private static partial Regex IsoMonth();

    [GeneratedRegex(@"^([A-Z]{3,9})[-/ ]?(\d{2}|\d{4})$")]
    private static partial Regex NamedMonth();

    /// <summary>MM/YY, MM/YYYY, or DD/MM/YYYY (the day is dropped).</summary>
    [GeneratedRegex(@"^(?:\d{1,2}[-/.])?(\d{1,2})[-/.](\d{2}|\d{4})$")]
    private static partial Regex SlashMonth();

    private static async Task<IResult> ReadAsync(DistributorFileRequest request, Persistence.AppDbContext db, ITenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        if (await db.Suppliers.AsNoTracking().Where(s => s.Id == request.SupplierId).Select(s => s.Name).SingleOrDefaultAsync(ct) is not { } supplier)
        {
            return TypedResults.NotFound();
        }

        if (string.IsNullOrWhiteSpace(request.Text) || request.Text.Length > 1_000_000)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Text"] = ["Send the distributor's CSV file, under 1 MB."] });
        }

        if (Parse(request.Text, supplier) is not { Lines.Count: > 0 } guess)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Text"] = ["No item lines found. The file needs columns for the item name and quantity (an Excel sheet: save it as CSV first)."] });
        }

        return TypedResults.Ok(await InvoicePhotos.DraftForShopAsync(guess, db, tenant, clock, ct));
    }
}
