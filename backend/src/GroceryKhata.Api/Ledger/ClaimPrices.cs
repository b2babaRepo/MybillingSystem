using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>One item's claim prices with a company: its code there, DP, list price (ECP) and margin.</summary>
public sealed record ClaimPriceDto(Guid ProductId, string Name, Catalogue.Unit Unit, string? Code, decimal? Dp, decimal? ListPrice, decimal? MarginPercent,
    decimal? Margin, DateOnly? From, DateOnly? To, string? PortalUom = null, decimal? PortalFactor = null);

/// <summary>The item's unit in the company's portal; an empty unit goes back to ours.</summary>
public sealed record PortalUnitRequest(string? PortalUom, decimal? PortalFactor);

/// <summary>Empty DP and list price take the item off the company's claims (its code stays).</summary>
public sealed record ClaimPriceRequest(string? Code, decimal? Dp, decimal? ListPrice, decimal? MarginPercent, DateOnly? From = null, DateOnly? To = null);

/// <summary>One line of a company's price list: its item code and/or the item's name, DP, list price, and margin if it differs.</summary>
public sealed record ClaimPriceRow(string? Code, string? Name, decimal? Dp, decimal? ListPrice, decimal? MarginPercent, string? PortalUom = null, decimal? PortalFactor = null);

/// <summary><see cref="Save"/> false: only check the list and show what would change.</summary>
public sealed record ClaimPriceImport(IReadOnlyList<ClaimPriceRow> Rows, bool Save, DateOnly? From = null, DateOnly? To = null);

/// <summary>
/// What happens to one line: "new" (prices added), "changed", "same", "not_found" (no such item), "ambiguous" (two items
/// with that name), "other_company" (the item is on another company's claims), "repeat" (the item is earlier in the list),
/// "bad" (a price is missing or wrong).
/// </summary>
public sealed record ClaimPriceImportLine(int Line, string? Code, string? Name, Guid? ProductId, string? ProductName, string Status, string? OtherCompany);

public sealed record ClaimPriceImportResult(IReadOnlyList<ClaimPriceImportLine> Lines, int New, int Changed, int Same, int Skipped, bool Saved);

/// <summary>
/// A claim company's prices per item. They live on the item's row with that supplier, so the company's own item code
/// comes along. An item carries claim prices with one company only: a bill line can then never be claimed from two.
/// </summary>
public static class ClaimPrices
{
    private const int MaxRows = 3000;

    public static IEndpointRouteBuilder MapClaimPrices(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/suppliers/{id:guid}/claim-prices").WithTags("Suppliers").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("", ListAsync);
        group.MapPut("/{productId:guid}", SetAsync);
        group.MapPost("/import", ImportAsync);
        group.MapPut("/{productId:guid}/portal-unit", SetUnitAsync);
        return app;
    }

    private static async Task<IResult> ListAsync(Guid id, AppDbContext db, CancellationToken ct)
    {
        var company = await db.Suppliers.AsNoTracking().SingleOrDefaultAsync(s => s.Id == id, ct);
        if (company is null)
        {
            return TypedResults.NotFound();
        }

        var rows = await (from si in db.SupplierItems.AsNoTracking()
                          join p in db.Products.AsNoTracking() on si.ProductId equals p.Id
                          where si.SupplierId == id && (si.Dp != null || si.ListPrice != null)
                          orderby p.Name
                          select new { p.Id, p.Name, p.Unit, si.SupplierCode, si.Dp, si.ListPrice, si.MarginPercent, si.ClaimFrom, si.ClaimTo, si.PortalUom, si.PortalFactor }).ToListAsync(ct);
        return TypedResults.Ok(rows.Select(r => new ClaimPriceDto(r.Id, r.Name, r.Unit, r.SupplierCode, r.Dp, r.ListPrice, r.MarginPercent,
            r.MarginPercent ?? company.DefaultMarginPercent, r.ClaimFrom, r.ClaimTo, r.PortalUom, r.PortalFactor)).ToList());
    }

    private static IResult? Problem(string? code, decimal? dp, decimal? listPrice, decimal? margin, DateOnly? from, DateOnly? to)
    {
        static bool BadPrice(decimal? v) => v is { } x && (x <= 0 || x > Money.MaxAmount || decimal.Round(x, 2) != x);
        if (code?.Trim().Length > 40)
        {
            return Invalid("Code", "Keep the company's item code under 40 letters.");
        }

        if (BadPrice(dp) || BadPrice(listPrice))
        {
            return Invalid("Dp", "Enter the DP and list price in rupees above 0 (up to 2 decimals).");
        }

        if (margin is < 0 or > 50)
        {
            return Invalid("MarginPercent", "Enter the margin from 0 to 50%, or leave it empty for the company's own.");
        }

        return from is { } f && to is { } t && t < f ? Invalid("To", "The last day comes after the first.") : null;
    }

    /// <summary>"case", 2 → ("CASE", 2); a unit with no factor counts 1 of ours to 1 of theirs; no unit → (null, null).</summary>
    internal static (string? Uom, decimal? Factor) PortalUnit(string? uom, decimal? factor) =>
        string.IsNullOrWhiteSpace(uom) ? (null, null) : (uom.Trim().ToUpperInvariant(), factor ?? 1m);

    private static IResult? UnitProblem(string? uom, decimal? factor) =>
        uom?.Trim().Length > 20 || factor is { } f && (f <= 0 || f > 10000 || decimal.Round(f, 4) != f)
            ? Invalid("PortalFactor", "Give the portal's unit (up to 20 letters) and how many of your units make one (above 0, up to 4 decimals).")
            : null;

    /// <summary>Sets the unit the company's portal counts this item in, and how many of ours make one.</summary>
    private static async Task<IResult> SetUnitAsync(Guid id, Guid productId, PortalUnitRequest r, AppDbContext db, CancellationToken ct)
    {
        var row = await db.SupplierItems.SingleOrDefaultAsync(s => s.ProductId == productId && s.SupplierId == id, ct);
        if (row is null || !await db.Suppliers.AsNoTracking().AnyAsync(s => s.Id == id, ct))
        {
            return TypedResults.NotFound();
        }

        if (UnitProblem(r.PortalUom, r.PortalFactor) is { } problem)
        {
            return problem;
        }

        (row.PortalUom, row.PortalFactor) = PortalUnit(r.PortalUom, r.PortalFactor);
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    /// <summary>The company the item already has claim prices with, if it isn't this one.</summary>
    private static async Task<Dictionary<Guid, string>> OtherCompaniesAsync(AppDbContext db, Guid id, IReadOnlyCollection<Guid> productIds, CancellationToken ct) =>
        await (from si in db.SupplierItems.AsNoTracking()
               join s in db.Suppliers.AsNoTracking() on si.SupplierId equals s.Id
               where si.SupplierId != id && productIds.Contains(si.ProductId) && (si.Dp != null || si.ListPrice != null)
               select new { si.ProductId, s.Name }).ToDictionaryAsync(x => x.ProductId, x => x.Name, ct);

    private static async Task<IResult> SetAsync(Guid id, Guid productId, ClaimPriceRequest request, AppDbContext db, CancellationToken ct)
    {
        var company = await db.Suppliers.AsNoTracking().SingleOrDefaultAsync(s => s.Id == id, ct);
        if (company is null || !await db.Products.AnyAsync(p => p.Id == productId, ct))
        {
            return TypedResults.NotFound();
        }

        if (!company.GivesClaims)
        {
            return Invalid("SupplierId", "Turn on “Gives claims” for this company first.");
        }

        if (Problem(request.Code, request.Dp, request.ListPrice, request.MarginPercent, request.From, request.To) is { } problem)
        {
            return problem;
        }

        var pricing = request.Dp != null || request.ListPrice != null;
        if (pricing && (await OtherCompaniesAsync(db, id, [productId], ct)).TryGetValue(productId, out var other))
        {
            return TypedResults.Conflict(new { message = $"This item is already on {other}'s claims. Clear it there first: one item, one company." });
        }

        var row = await db.SupplierItems.SingleOrDefaultAsync(s => s.ProductId == productId && s.SupplierId == id, ct);
        if (row is null)
        {
            row = new SupplierItem { ProductId = productId, SupplierId = id };
            db.SupplierItems.Add(row);
        }

        row.SupplierCode = string.IsNullOrWhiteSpace(request.Code) ? row.SupplierCode : request.Code.Trim();
        (row.Dp, row.ListPrice) = (request.Dp, request.ListPrice);
        row.MarginPercent = pricing ? request.MarginPercent : null;
        (row.ClaimFrom, row.ClaimTo) = pricing ? (request.From, request.To) : (null, null);
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    /// <summary>
    /// A company's price list, line by line. Each line finds its item by the company's code (saved earlier), then the
    /// barcode, then the exact name. Nothing is saved unless asked, so the owner sees every line's fate first.
    /// </summary>
    private static async Task<IResult> ImportAsync(Guid id, ClaimPriceImport request, AppDbContext db, CancellationToken ct)
    {
        var company = await db.Suppliers.AsNoTracking().SingleOrDefaultAsync(s => s.Id == id, ct);
        if (company is null)
        {
            return TypedResults.NotFound();
        }

        if (!company.GivesClaims)
        {
            return Invalid("SupplierId", "Turn on “Gives claims” for this company first.");
        }

        if (request.Rows is not { Count: > 0 and <= MaxRows })
        {
            return Invalid("Rows", $"Send from 1 to {MaxRows} lines.");
        }

        if (request.From is { } f && request.To is { } t && t < f)
        {
            return Invalid("To", "The last day comes after the first.");
        }

        var products = await db.Products.AsNoTracking().Where(p => p.IsActive)
            .Select(p => new { p.Id, p.Name, p.Barcode, p.ExtraBarcodes }).ToListAsync(ct);
        var rows = await db.SupplierItems.Where(s => s.SupplierId == id).ToListAsync(ct);
        var byCode = rows.Where(r => r.SupplierCode != null).GroupBy(r => r.SupplierCode!.ToUpperInvariant()).ToDictionary(g => g.Key, g => g.First().ProductId);
        var byBarcode = products.SelectMany(p => (p.Barcode is null ? p.ExtraBarcodes : p.ExtraBarcodes.Append(p.Barcode)).Select(b => (b, p.Id)))
            .GroupBy(x => x.b).Where(g => g.Count() == 1).ToDictionary(g => g.Key, g => g.First().Id);
        var byName = products.ToLookup(p => p.Name.Trim().ToUpperInvariant(), p => p.Id);
        var names = products.ToDictionary(p => p.Id, p => p.Name);

        var found = new List<(int Line, ClaimPriceRow Row, Guid? ProductId, string? Status)>();
        for (var i = 0; i < request.Rows.Count; i++)
        {
            var r = request.Rows[i];
            var code = r.Code?.Trim();
            Guid? productId = null;
            string? status = null;
            if (!string.IsNullOrEmpty(code) && byCode.TryGetValue(code.ToUpperInvariant(), out var c) && names.ContainsKey(c))
            {
                productId = c;
            }
            else if (!string.IsNullOrEmpty(code) && byBarcode.TryGetValue(code, out var b))
            {
                productId = b;
            }
            else if (!string.IsNullOrWhiteSpace(r.Name))
            {
                var matches = byName[r.Name.Trim().ToUpperInvariant()].ToList();
                (productId, status) = matches.Count switch { 1 => ((Guid?)matches[0], (string?)null), 0 => (null, "not_found"), _ => (null, "ambiguous") };
            }
            else
            {
                status = "not_found";
            }

            if (Problem(code, r.Dp, r.ListPrice, r.MarginPercent, null, null) is not null || UnitProblem(r.PortalUom, r.PortalFactor) is not null || (r.Dp is null && r.ListPrice is null))
            {
                status = "bad";
            }

            found.Add((i + 1, r, productId, status));
        }

        var others = await OtherCompaniesAsync(db, id, found.Where(x => x.ProductId != null).Select(x => x.ProductId!.Value).Distinct().ToList(), ct);
        var seen = new HashSet<Guid>();
        var lines = new List<ClaimPriceImportLine>();
        var (added, changed, same) = (0, 0, 0);
        foreach (var (line, r, productId, early) in found)
        {
            var status = early;
            string? other = null;
            if (status is null && productId is { } pid)
            {
                if (others.TryGetValue(pid, out other))
                {
                    status = "other_company";
                }
                else if (!seen.Add(pid))
                {
                    status = "repeat";
                }
                else
                {
                    var row = rows.SingleOrDefault(x => x.ProductId == pid);
                    // A code that is the saved one in other letters keeps the saved spelling.
                    var code = string.IsNullOrWhiteSpace(r.Code) || string.Equals(r.Code.Trim(), row?.SupplierCode, StringComparison.OrdinalIgnoreCase) ? row?.SupplierCode : r.Code.Trim();
                    var from = request.From ?? row?.ClaimFrom;
                    var to = request.To ?? row?.ClaimTo;
                    // A list without a unit column keeps the units already set.
                    var (uom, factor) = string.IsNullOrWhiteSpace(r.PortalUom) ? (row?.PortalUom, row?.PortalFactor) : PortalUnit(r.PortalUom, r.PortalFactor);
                    status = row is null || !row.HasClaimPrices ? "new"
                        : row.Dp == r.Dp && row.ListPrice == r.ListPrice && row.MarginPercent == r.MarginPercent && row.SupplierCode == code && row.ClaimFrom == from && row.ClaimTo == to
                          && row.PortalUom == uom && row.PortalFactor == factor ? "same"
                        : "changed";
                    if (request.Save && status != "same")
                    {
                        if (row is null)
                        {
                            row = new SupplierItem { ProductId = pid, SupplierId = id };
                            db.SupplierItems.Add(row);
                            rows.Add(row);
                        }

                        (row.SupplierCode, row.Dp, row.ListPrice, row.MarginPercent, row.ClaimFrom, row.ClaimTo) = (code, r.Dp, r.ListPrice, r.MarginPercent, from, to);
                        (row.PortalUom, row.PortalFactor) = (uom, factor);
                    }
                }
            }

            (added, changed, same) = status switch { "new" => (added + 1, changed, same), "changed" => (added, changed + 1, same), "same" => (added, changed, same + 1), _ => (added, changed, same) };
            lines.Add(new ClaimPriceImportLine(line, r.Code?.Trim(), r.Name?.Trim(), productId, productId is { } p ? names[p] : null, status ?? "bad", other));
        }

        if (request.Save)
        {
            await db.SaveChangesAsync(ct);
        }

        return TypedResults.Ok(new ClaimPriceImportResult(lines, added, changed, same, lines.Count - added - changed - same, request.Save));
    }
}
