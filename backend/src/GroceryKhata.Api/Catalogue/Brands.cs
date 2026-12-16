using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Catalogue;

/// <summary>
/// One of the shop's brands ("Aashirvaad", "Asian Paints", "Cipla"): a list of its own, not a level of the item groups,
/// so a brand is typed once and filters across every group (reports/Shop product category hierarchy.md). Typing a new
/// brand on an item makes it. <see cref="Product.Manufacturer"/> keeps a copy of the name for older phones and the
/// brand reports that group by it. A merged brand is kept, pointing at the one it went into.
/// </summary>
public sealed class Brand : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public required string Name { get; set; }

    /// <summary>Lower case, trimmed, single spaces: what makes two spellings the same brand.</summary>
    public required string NormalisedName { get; set; }

    public Guid? MergedIntoId { get; set; }
}

public sealed record BrandDto(Guid Id, string Name, int Items);

/// <summary>An item with no brand whose name says one from the list.</summary>
public sealed record BrandFromNameDto(Guid ProductId, string Name, Guid BrandId, string Brand);

public sealed record FillBrandsRequest(IReadOnlyList<Guid>? ProductIds);

/// <summary>An item with no pack size whose name states one ("Aashirvaad atta 5 kg").</summary>
public sealed record PackFromNameDto(Guid ProductId, string Name, decimal Size, Unit Unit);

public sealed record BrandRequest(string? Name);

public sealed record MergeBrandRequest(Guid IntoId);

public static class Brands
{
    public static IEndpointRouteBuilder MapBrands(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/brands").WithTags("Items").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("", ListAsync);
        group.MapPut("/{id:guid}", RenameAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPost("/{id:guid}/merge", MergeAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("/from-names", FromNamesAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapPost("/from-names", FillFromNamesAsync).RequireAuthorization(AppPolicies.ShopOwner);
        var packs = app.MapGroup("/api/v1/products/packs-from-names").WithTags("Items").RequireAuthorization(AppPolicies.ShopOwner);
        packs.MapGet("", PacksFromNamesAsync);
        packs.MapPost("", FillPacksAsync);
        return app;
    }

    private static string Tidy(string name) => string.Join(' ', name.Split((char[]?)null, StringSplitOptions.RemoveEmptyEntries));

    /// <summary>
    /// Points the item at the brand its <see cref="Product.Manufacturer"/> names (made on the spot if new, following a
    /// merge) and copies the brand's own spelling back, so "AASHIRVAAD" and "Aashirvaad" are one brand.
    /// </summary>
    public static async Task LinkAsync(AppDbContext db, Product product, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(product.Manufacturer))
        {
            (product.BrandId, product.Manufacturer) = (null, null);
            return;
        }

        var tidy = Tidy(product.Manufacturer);
        tidy = tidy[..Math.Min(80, tidy.Length)];
        var norm = Categories.Normalise(tidy);
        var found = await db.Brands.AsNoTracking().FirstOrDefaultAsync(b => b.NormalisedName == norm && b.MergedIntoId == null, ct);
        if (found is null && await db.Brands.AsNoTracking().Where(b => b.NormalisedName == norm && b.MergedIntoId != null).Select(b => b.MergedIntoId).FirstOrDefaultAsync(ct) is { } into)
        {
            found = await db.Brands.AsNoTracking().FirstOrDefaultAsync(b => b.Id == into && b.MergedIntoId == null, ct);
        }

        if (found is null)
        {
            await db.Database.ExecuteSqlAsync($"""
                INSERT INTO brands (id, shop_id, name, normalised_name, created_at, updated_at)
                VALUES (gen_random_uuid(), NULLIF(current_setting('app.shop_id', true), '')::uuid, {tidy}, {norm}, now(), now())
                ON CONFLICT DO NOTHING
                """, ct);
            found = await db.Brands.AsNoTracking().FirstAsync(b => b.NormalisedName == norm && b.MergedIntoId == null, ct);
        }

        (product.BrandId, product.Manufacturer) = (found.Id, found.Name);
    }

    /// <summary>The shop's brands A–Z with how many active items each has.</summary>
    private static async Task<IReadOnlyList<BrandDto>> ListAsync(AppDbContext db, CancellationToken ct)
    {
        var counts = await db.Products.AsNoTracking().Where(p => p.IsActive && p.BrandId != null)
            .GroupBy(p => p.BrandId!.Value).Select(g => new { g.Key, Count = g.Count() }).ToDictionaryAsync(x => x.Key, x => x.Count, ct);
        var rows = await db.Brands.AsNoTracking().Where(b => b.MergedIntoId == null).OrderBy(b => b.Name).ToListAsync(ct);
        return rows.OrderBy(b => b.Name, StringComparer.OrdinalIgnoreCase).Select(b => new BrandDto(b.Id, b.Name, counts.GetValueOrDefault(b.Id))).ToList();
    }

    /// <summary>Rename: every item of the brand follows. Renaming onto another brand's name is refused (merge instead).</summary>
    private static async Task<IResult> RenameAsync(Guid id, BrandRequest request, AppDbContext db, CancellationToken ct)
    {
        if (request.Name is null || Tidy(request.Name).Length is < 1 or > 80)
        {
            return Invalid("Name", "Enter a name up to 80 letters.");
        }

        var brand = await db.Brands.FirstOrDefaultAsync(b => b.Id == id && b.MergedIntoId == null, ct);
        if (brand is null)
        {
            return TypedResults.NotFound();
        }

        var name = Tidy(request.Name);
        var norm = Categories.Normalise(name);
        if (await db.Brands.AnyAsync(b => b.Id != id && b.NormalisedName == norm && b.MergedIntoId == null, ct))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "There is already a brand with that name: merge into it instead.");
        }

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        (brand.Name, brand.NormalisedName) = (name, norm);
        await db.SaveChangesAsync(ct);
        await db.Products.Where(p => p.BrandId == id).ExecuteUpdateAsync(s => s.SetProperty(p => p.Manufacturer, name), ct);
        await transaction.CommitAsync(ct);
        return TypedResults.Ok(new BrandDto(brand.Id, brand.Name, await db.Products.CountAsync(p => p.IsActive && p.BrandId == id, ct)));
    }

    /// <summary>
    /// Items with no brand whose names contain one from the list as whole words ("Aashirvaad atta 10 kg"), the longest
    /// when several do ("Tata Sampann" over "Tata"): the same match the item form suggests (frontend lib/brands.ts).
    /// </summary>
    private static async Task<List<BrandFromNameDto>> MatchesAsync(AppDbContext db, IReadOnlyCollection<Guid>? only, CancellationToken ct)
    {
        var brands = (await db.Brands.AsNoTracking().Where(b => b.MergedIntoId == null).Select(b => new { b.Id, b.Name }).ToListAsync(ct))
            .Select(b => (b.Id, b.Name, Words: Words(b.Name))).Where(b => b.Words.Length >= 2).OrderByDescending(b => b.Words.Length).ToList();
        if (brands.Count == 0)
        {
            return [];
        }

        var items = db.Products.AsNoTracking().Where(p => p.IsActive && p.BrandId == null && (p.Manufacturer == null || p.Manufacturer == ""));
        if (only is not null)
        {
            items = items.Where(p => only.Contains(p.Id));
        }

        var found = new List<BrandFromNameDto>();
        foreach (var item in await items.OrderBy(p => p.Name).Select(p => new { p.Id, p.Name }).Take(2000).ToListAsync(ct))
        {
            var words = $" {Words(item.Name)} ";
            if (brands.FirstOrDefault(b => words.Contains($" {b.Words} ", StringComparison.Ordinal)) is { Name: not null } hit)
            {
                found.Add(new BrandFromNameDto(item.Id, item.Name, hit.Id, hit.Name));
            }
        }

        return found;
    }

    /// <summary>Lower case, every run of non-letters and non-digits made one space.</summary>
    private static string Words(string text) =>
        string.Join(' ', System.Text.RegularExpressions.Regex.Split(text.ToLowerInvariant(), @"[^\p{L}\p{N}]+").Where(w => w.Length > 0));

    private static async Task<IReadOnlyList<BrandFromNameDto>> FromNamesAsync(AppDbContext db, CancellationToken ct) => await MatchesAsync(db, null, ct);

    /// <summary>Fills in the brand of the items asked for (from the preview), still only where the name says it and none is set.</summary>
    private static async Task<IResult> FillFromNamesAsync(FillBrandsRequest request, AppDbContext db, CancellationToken ct)
    {
        var ids = (request.ProductIds ?? []).Distinct().Take(2000).ToList();
        var matches = ids.Count == 0 ? [] : await MatchesAsync(db, ids, ct);
        foreach (var group in matches.GroupBy(m => (m.BrandId, m.Brand)))
        {
            var these = group.Select(m => m.ProductId).ToList();
            await db.Products.Where(p => these.Contains(p.Id) && p.BrandId == null)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.BrandId, group.Key.BrandId).SetProperty(p => p.Manufacturer, group.Key.Brand), ct);
        }

        return TypedResults.Ok(new { Filled = matches.Count });
    }

    private static readonly (System.Text.RegularExpressions.Regex Word, Unit Unit)[] PackUnits =
    [
        (new(@"^(kg|kgs|kilo)$"), Unit.Kg), (new(@"^(g|gm|gms|gram|grams)$"), Unit.G), (new(@"^(l|ltr|litre|liter|litres)$"), Unit.Litre),
        (new(@"^ml$"), Unit.Ml), (new(@"^(pc|pcs|piece|pieces|n)$"), Unit.Piece), (new(@"^(m|mtr|metre|meter)$"), Unit.Metre),
    ];

    /// <summary>The pack the name states, the last when there are several: the same reading as the item form (frontend lib/brands.ts).</summary>
    public static (decimal Size, Unit Unit)? PackInName(string name)
    {
        (decimal, Unit)? found = null;
        foreach (System.Text.RegularExpressions.Match m in System.Text.RegularExpressions.Regex.Matches(name.ToLowerInvariant(), @"(\d+(?:\.\d+)?)\s*([a-z]+)\b"))
        {
            var unit = PackUnits.FirstOrDefault(u => u.Word.IsMatch(m.Groups[2].Value));
            if (unit.Word is not null && decimal.TryParse(m.Groups[1].Value, System.Globalization.NumberStyles.Number, System.Globalization.CultureInfo.InvariantCulture, out var size) && size is > 0 and < 100_000)
            {
                found = (size, unit.Unit);
            }
        }

        return found;
    }

    private static async Task<List<PackFromNameDto>> PackMatchesAsync(AppDbContext db, IReadOnlyCollection<Guid>? only, CancellationToken ct)
    {
        var items = db.Products.AsNoTracking().Where(p => p.IsActive && p.PackSize == null);
        if (only is not null)
        {
            items = items.Where(p => only.Contains(p.Id));
        }

        return (await items.OrderBy(p => p.Name).Select(p => new { p.Id, p.Name }).Take(5000).ToListAsync(ct))
            .Select(p => (p, pack: PackInName(p.Name))).Where(x => x.pack is not null)
            .Select(x => new PackFromNameDto(x.p.Id, x.p.Name, x.pack!.Value.Size, x.pack.Value.Unit)).Take(2000).ToList();
    }

    private static async Task<IReadOnlyList<PackFromNameDto>> PacksFromNamesAsync(AppDbContext db, CancellationToken ct) => await PackMatchesAsync(db, null, ct);

    /// <summary>Fills the pack size of the items asked for (from the preview), still only where the name states one and none is set.</summary>
    private static async Task<IResult> FillPacksAsync(FillBrandsRequest request, AppDbContext db, CancellationToken ct)
    {
        var ids = (request.ProductIds ?? []).Distinct().Take(2000).ToList();
        var matches = ids.Count == 0 ? [] : await PackMatchesAsync(db, ids, ct);
        foreach (var group in matches.GroupBy(m => (m.Size, m.Unit)))
        {
            var these = group.Select(m => m.ProductId).ToList();
            await db.Products.Where(p => these.Contains(p.Id) && p.PackSize == null)
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.PackSize, group.Key.Size).SetProperty(p => p.PackUnit, group.Key.Unit), ct);
        }

        return TypedResults.Ok(new { Filled = matches.Count });
    }

    /// <summary>Two spellings of one brand ("Amul", "AMUL Dairy"): every item moves into the other.</summary>
    private static async Task<IResult> MergeAsync(Guid id, MergeBrandRequest request, AppDbContext db, CancellationToken ct)
    {
        var from = await db.Brands.FirstOrDefaultAsync(b => b.Id == id && b.MergedIntoId == null, ct);
        var into = await db.Brands.FirstOrDefaultAsync(b => b.Id == request.IntoId && b.MergedIntoId == null, ct);
        if (from is null || into is null || from.Id == into.Id)
        {
            return Invalid("IntoId", "Pick another brand to merge into.");
        }

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        from.MergedIntoId = into.Id;
        await db.SaveChangesAsync(ct);
        await db.Products.Where(p => p.BrandId == id).ExecuteUpdateAsync(s => s.SetProperty(p => p.BrandId, into.Id).SetProperty(p => p.Manufacturer, into.Name), ct);
        await db.Brands.Where(b => b.MergedIntoId == id).ExecuteUpdateAsync(s => s.SetProperty(b => b.MergedIntoId, into.Id), ct);
        await transaction.CommitAsync(ct);
        return TypedResults.NoContent();
    }
}
