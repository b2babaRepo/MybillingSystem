using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Shops;

/// <summary>
/// How the shop's bills look on paper: its logo, the owner's signature over "Authorised signatory", a print style and a
/// few lines of terms ("Goods once sold…", bank details). The pictures are small (the phone shrinks them before upload)
/// and kept apart from the shop row, so only bill printing ever loads them.
/// </summary>
public sealed class PrintLook : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    /// <summary>A data URL (WebP, JPEG or PNG), at most <see cref="PrintLooks.MaxImageBytes"/>. Null: no logo.</summary>
    public string? Logo { get; set; }

    public string? Signature { get; set; }

    /// <summary>One of <see cref="PrintLooks.Themes"/>. Null: classic.</summary>
    public string? Theme { get; set; }

    /// <summary>Printed at the foot of every bill. Null: nothing.</summary>
    public string? Terms { get; set; }

    /// <summary>Which bill format opens on the print page: one of <see cref="PrintLooks.Formats"/>. Null: simple.</summary>
    public string? Format { get; set; }

    /// <summary>Print a UPI QR for the amount still due (needs the shop's UPI ID). On unless switched off.</summary>
    public bool HideUpiQr { get; set; }

    /// <summary>Print a PAID or CANCELLED stamp across a fully paid or cancelled bill. On unless switched off.</summary>
    public bool HideStamp { get; set; }

    /// <summary>The shop's PAN, printed under its name (asked on high-value and B2B bills).</summary>
    public string? Pan { get; set; }

    /// <summary>A jeweller's BIS registration number (hallmarking), printed under its name.</summary>
    public string? BisNo { get; set; }

    /// <summary>A food business's 14-digit FSSAI licence or registration number: the law wants it on every bill and cash memo.</summary>
    public string? FssaiNo { get; set; }

    /// <summary>The language bills print in (en, hi, gu), whatever the app's. Null: the app's language.</summary>
    public string? BillLanguage { get; set; }

    /// <summary>Parts of the bill the shop leaves off, space-separated (from <see cref="PrintLooks.Parts"/>). Null: all shown.</summary>
    public string? HiddenParts { get; set; }

    /// <summary>The bill's colour, #RRGGBB, for headings and bands. Null: each format's own.</summary>
    public string? Accent { get; set; }
}

/// <summary>On a bill: what to print it with.</summary>
public sealed record BillPrintDto(string? Logo, string? Signature, string Theme, string? Terms, string Format = "simple", bool UpiQr = true, bool Stamp = true, string? UpiId = null, string? Pan = null, string? BisNo = null, string? BillLanguage = null,
    IReadOnlyList<string>? Hide = null, string? Accent = null, string? FssaiNo = null);

/// <summary>A null picture removes it; a missing one (<see cref="KeepLogo"/>, <see cref="KeepSignature"/>) leaves it as it is.</summary>
public sealed record PrintLookRequest(string? Logo, string? Signature, string? Theme, string? Terms, bool KeepLogo = false, bool KeepSignature = false, string? Format = null, bool? UpiQr = null, bool? Stamp = null, string? Pan = null, string? BisNo = null, string? BillLanguage = null,
    IReadOnlyList<string>? Hide = null, string? Accent = null, string? FssaiNo = null);

public static class PrintLooks
{
    public const int MaxImageBytes = 60_000;
    public const int MaxTerms = 400;
    public static readonly string[] Themes = ["classic", "modern", "compact"];
    public static readonly string[] Formats = ["simple", "tally", "billbook", "modern", "bold", "elegant"];

    /// <summary>Parts a shop may leave off its bills. Nothing the law asks for (GSTIN, HSN on a tax invoice, HUID, tax) is here.</summary>
    public static readonly string[] Parts = ["logo", "address", "ids", "buyer", "words", "terms", "signature", "customerSign", "thanks"];

    public static IEndpointRouteBuilder MapPrintLook(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/shop/print").WithTags("Shop").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("", async (AppDbContext db, CancellationToken ct) => TypedResults.Ok(await ForBillAsync(db, ct)));
        group.MapPut("", SetAsync).RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    /// <summary>The current shop's print look (the tenant filter picks the shop).</summary>
    public static async Task<BillPrintDto> ForBillAsync(AppDbContext db, CancellationToken ct)
    {
        var look = await db.PrintLooks.AsNoTracking().SingleOrDefaultAsync(ct);
        var upi = await db.Shops.AsNoTracking().Where(s => s.Id == db.ShopIdNow).Select(s => s.UpiId).SingleOrDefaultAsync(ct);
        return new BillPrintDto(look?.Logo, look?.Signature, look?.Theme ?? "classic", look?.Terms, look?.Format ?? "simple", !(look?.HideUpiQr ?? false), !(look?.HideStamp ?? false), upi, look?.Pan, look?.BisNo, look?.BillLanguage,
            look?.HiddenParts?.Split(' ', StringSplitOptions.RemoveEmptyEntries) ?? [], look?.Accent, look?.FssaiNo);
    }

    private static async Task<IResult> SetAsync(PrintLookRequest request, AppDbContext db, CancellationToken ct)
    {
        var errors = new Dictionary<string, string[]>();
        foreach (var (field, picture, keep) in new[] { ("Logo", request.Logo, request.KeepLogo), ("Signature", request.Signature, request.KeepSignature) })
        {
            if (!keep && picture is not null && Photos.Decode(picture, MaxImageBytes) is null)
            {
                errors[field] = ["Send a WebP, JPEG or PNG picture under 60 KB."];
            }
        }

        var theme = string.IsNullOrWhiteSpace(request.Theme) ? "classic" : request.Theme.Trim().ToLowerInvariant();
        if (!Themes.Contains(theme)) errors["Theme"] = [$"Choose one of: {string.Join(", ", Themes)}."];
        var terms = string.IsNullOrWhiteSpace(request.Terms) ? null : request.Terms.Trim();
        if (terms?.Length > MaxTerms) errors["Terms"] = [$"Keep the terms under {MaxTerms} characters."];
        var format = string.IsNullOrWhiteSpace(request.Format) ? null : request.Format.Trim().ToLowerInvariant();
        if (format is not null && !Formats.Contains(format)) errors["Format"] = [$"Choose one of: {string.Join(", ", Formats)}."];
        // Missing: left as it is; empty: removed.
        var pan = request.Pan?.Trim().ToUpperInvariant();
        if (!string.IsNullOrEmpty(pan) && !System.Text.RegularExpressions.Regex.IsMatch(pan, "^[A-Z]{5}[0-9]{4}[A-Z]$")) errors["Pan"] = ["A PAN is 10 characters: 5 letters, 4 digits, 1 letter (ABCDE1234F)."];
        var bis = request.BisNo?.Trim();
        // Missing: left as it is; empty: the app's language.
        var billLanguage = request.BillLanguage?.Trim().ToLowerInvariant();
        if (!string.IsNullOrEmpty(billLanguage) && billLanguage is not ("en" or "hi" or "gu")) errors["BillLanguage"] = ["Choose en, hi or gu."];
        var hide = request.Hide?.Select(h => h.Trim()).Where(h => h.Length > 0).Distinct().ToArray();
        if (hide?.FirstOrDefault(h => !Parts.Contains(h)) is { } badPart) errors["Hide"] = [$"Unknown part '{badPart}'. Choose from: {string.Join(", ", Parts)}."];
        // Missing: left as it is; empty: each format's own colour.
        var accent = request.Accent?.Trim().ToLowerInvariant();
        if (!string.IsNullOrEmpty(accent) && !System.Text.RegularExpressions.Regex.IsMatch(accent, "^#[0-9a-f]{6}$")) errors["Accent"] = ["Give the colour as #RRGGBB."];
        if (bis?.Length > 40) errors["BisNo"] = ["Keep the BIS number under 40 characters."];
        var fssai = request.FssaiNo is null ? null : new string(request.FssaiNo.Where(char.IsDigit).ToArray());
        if (!string.IsNullOrWhiteSpace(request.FssaiNo) && fssai!.Length != 14) errors["FssaiNo"] = ["An FSSAI licence or registration number has 14 digits."];
        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var look = await db.PrintLooks.SingleOrDefaultAsync(ct);
        if (look is null)
        {
            db.PrintLooks.Add(look = new PrintLook());
        }

        if (!request.KeepLogo) look.Logo = request.Logo;
        if (!request.KeepSignature) look.Signature = request.Signature;
        (look.Theme, look.Terms) = (theme, terms);
        if (format is not null) look.Format = format;
        if (request.UpiQr is { } qr) look.HideUpiQr = !qr;
        if (request.Stamp is { } stamp) look.HideStamp = !stamp;
        if (pan is not null) look.Pan = pan.Length == 0 ? null : pan;
        if (billLanguage is not null) look.BillLanguage = billLanguage.Length == 0 ? null : billLanguage;
        if (hide is not null) look.HiddenParts = hide.Length == 0 ? null : string.Join(' ', hide);
        if (accent is not null) look.Accent = accent.Length == 0 ? null : accent;
        if (bis is not null) look.BisNo = bis.Length == 0 ? null : bis;
        if (fssai is not null) look.FssaiNo = fssai.Length == 0 ? null : fssai;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(await ForBillAsync(db, ct));
    }
}
