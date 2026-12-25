namespace GroceryKhata.Api.Catalogue;

/// <summary>
/// One spelling per barcode, so the same pack always matches: a 12-digit UPC-A is the same code as the 13-digit EAN
/// with a leading 0 (cameras and scanners report either), so it is kept in the 13-digit form. The phone matches the
/// same way (frontend lib/barcode.ts normBarcode).
/// </summary>
public static class Barcodes
{
    /// <summary>Letters and digits only; a 12-digit code gets its leading 0.</summary>
    public static string Normalize(string? code)
    {
        // A camera's symbology mark ("]C1" GS1-128, "]E0" EAN-13) isn't part of the code: the scanner gun types it without.
        var raw = (code ?? "").Trim();
        raw = raw.Length > 3 && raw[0] == ']' && char.IsAsciiLetter(raw[1]) && char.IsAsciiDigit(raw[2]) ? raw[3..] : raw;
        var clean = new string(raw.Where(char.IsAsciiLetterOrDigit).ToArray());
        return clean.Length == 12 && clean.All(char.IsAsciiDigit) ? "0" + clean : clean;
    }

    /// <summary>
    /// For an all-digit EAN-8 or EAN-13 code: does its last digit match? A wrong one is a misread or a typing slip.
    /// Other codes (Code 128 shop labels, letters) have no check digit to test.
    /// </summary>
    public const int MaxExtra = 10;

    /// <summary>
    /// Another active item already scans as this code, as its main barcode or one of its extra ones. Checked under the
    /// shop's barcode lock (<see cref="LockAsync"/>) where two saves could race.
    /// </summary>
    public static Task<bool> TakenAsync(Persistence.AppDbContext db, string code, Guid exceptId, CancellationToken ct) =>
        Microsoft.EntityFrameworkCore.EntityFrameworkQueryableExtensions.AnyAsync(db.Products,
            p => p.Id != exceptId && p.IsActive && (p.Barcode == code || p.ExtraBarcodes.Contains(code)), ct);

    /// <summary>One barcode change at a time in a shop (inside a transaction), so two items can't take one code at once.</summary>
    public static Task LockAsync(Persistence.AppDbContext db, CancellationToken ct) =>
        Microsoft.EntityFrameworkCore.RelationalDatabaseFacadeExtensions.ExecuteSqlAsync(db.Database, $"SELECT pg_advisory_xact_lock(hashtext('shop_barcodes'))", ct);

    /// <summary>
    /// The next short shop code: 5 digits from 10001, then 6, then 7. After the highest already used, removed items and extra
    /// codes included, so a label still on the shelf never becomes another item's. Null when every number is taken.
    /// </summary>
    public static string? NextShopCode(IEnumerable<string> used)
    {
        var taken = used.Where(c => c.Length is >= 5 and <= 7 && c.All(char.IsAsciiDigit)).Select(int.Parse).ToHashSet();
        for (var (first, last) = (10_001, 99_999); last <= 9_999_999; (first, last) = (first * 10 - 9, last * 10 + 9))
        {
            var next = taken.Where(n => n >= first && n <= last).DefaultIfEmpty(first - 1).Max() + 1;
            if (next <= last)
            {
                return next.ToString();
            }
        }

        // The shop typed the highest numbers itself: the first gap.
        var free = Enumerable.Range(10_001, 9_989_999).FirstOrDefault(n => !taken.Contains(n));
        return free == 0 ? null : free.ToString();
    }

    /// <summary>A new short code for the shop, under its barcode lock.</summary>
    public static async Task<string?> NewShopCodeAsync(Persistence.AppDbContext db, CancellationToken ct)
    {
        var codes = await Microsoft.EntityFrameworkCore.EntityFrameworkQueryableExtensions.ToListAsync(
            db.Products.Where(p => (p.Barcode != null && p.Barcode.Length >= 5 && p.Barcode.Length <= 7) || p.ExtraBarcodes.Length > 0).Select(p => new { p.Barcode, p.ExtraBarcodes }), ct);
        return NextShopCode(codes.SelectMany(c => c.ExtraBarcodes.Append(c.Barcode ?? "")));
    }

    public static bool CheckDigitOk(string code)
    {
        if (!code.All(char.IsAsciiDigit) || code.Length is not (8 or 13))
        {
            return true;
        }

        var body = code[..^1];
        // Weights 3,1 from the right of the body (EAN-13 and EAN-8 alike).
        var sum = body.Reverse().Select((c, i) => (c - '0') * (i % 2 == 0 ? 3 : 1)).Sum();
        return (10 - (sum % 10)) % 10 == code[^1] - '0';
    }
}
