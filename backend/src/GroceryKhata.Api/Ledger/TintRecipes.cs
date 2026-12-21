using System.Globalization;
using System.Text.RegularExpressions;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// One colourant in a shade's recipe, from the tinting machine's card: how much of it goes into each litre of base, in
/// litres when it is kept by the litre, else in ml (loose ml, or bottles whose name states their size). A tinted tin sold in that shade takes it off stock with the base.
/// </summary>
public sealed class TintRecipeLine : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    /// <summary>The machine's shade code ("7B23"), kept upper-case.</summary>
    public required string Shade { get; set; }

    public Guid ColourantId { get; set; }

    public decimal PerLitre { get; set; }
}

public sealed record TintRecipePart(Guid ColourantId, decimal PerLitre, string? Name = null, Unit? Unit = null);

public sealed record TintRecipeDto(string Shade, IReadOnlyList<TintRecipePart> Parts);

public static partial class TintRecipes
{
    public static IEndpointRouteBuilder MapTintRecipes(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/tint-recipes").WithTags("Trade").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("", ListAsync);
        // Recipes change stock on every tinted sale: the owner's to set.
        group.MapPut("", SetAsync).RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    public static string Code(string shade) => shade.Trim().ToUpperInvariant();

    private static async Task<IReadOnlyList<TintRecipeDto>> ListAsync(AppDbContext db, CancellationToken ct)
    {
        var rows = await (from r in db.TintRecipeLines.AsNoTracking()
                          join p in db.Products.AsNoTracking() on r.ColourantId equals p.Id
                          orderby r.Shade, p.Name
                          select new { r.Shade, Part = new TintRecipePart(r.ColourantId, r.PerLitre, p.Name, p.Unit) }).ToListAsync(ct);
        return rows.GroupBy(r => r.Shade).Select(g => new TintRecipeDto(g.Key, g.Select(r => r.Part).ToList())).ToList();
    }

    /// <summary>Replaces the shade's whole recipe; no parts deletes it.</summary>
    private static async Task<IResult> SetAsync(TintRecipeDto request, AppDbContext db, CancellationToken ct)
    {
        var shade = Code(request.Shade ?? "");
        var parts = request.Parts ?? [];
        if (shade.Length is < 1 or > 20 || shade.Contains(' ') || parts.Count > 12 || parts.Any(p => p.PerLitre is <= 0 or > 1000 || decimal.Round(p.PerLitre, 3) != p.PerLitre)
            || parts.Select(p => p.ColourantId).Distinct().Count() != parts.Count)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Parts"] = ["Give the shade code (no spaces) and each colourant once, with how much goes in a litre of base."] });
        }

        var ids = parts.Select(p => p.ColourantId).ToList();
        if (await db.Products.CountAsync(p => ids.Contains(p.Id) && !p.IsService, ct) != ids.Count)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Parts"] = ["Each colourant must be an item in your stock."] });
        }

        db.TintRecipeLines.RemoveRange(await db.TintRecipeLines.Where(r => r.Shade == shade).ToListAsync(ct));
        db.TintRecipeLines.AddRange(parts.Select(p => new TintRecipeLine { Shade = shade, ColourantId = p.ColourantId, PerLitre = p.PerLitre }));
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new TintRecipeDto(shade, parts.Select(p => new TintRecipePart(p.ColourantId, p.PerLitre)).ToList()));
    }

    /// <summary>A tinted line is named "base · Shade CODE": its shade is the last word, after the last " · ".</summary>
    public static string? ShadeOf(string name) =>
        name.LastIndexOf(" · ", StringComparison.Ordinal) is var at and >= 0 && name[(at + 3)..].Split(' ', StringSplitOptions.RemoveEmptyEntries) is [.., var last] ? Code(last) : null;

    /// <summary>Litres in one of the base: its quantity unit when sold by the litre, else the size in its name ("4 L", "500 ml").</summary>
    public static decimal? LitresEach(Product product) => product.Unit switch
    {
        Unit.Litre => 1m,
        Unit.Ml => 0.001m,
        _ => Size().Match(product.Name) is { Success: true } m && decimal.TryParse(m.Groups[1].Value, NumberStyles.Number, CultureInfo.InvariantCulture, out var n) && n > 0
            ? (m.Groups[2].Value.Equals("ml", StringComparison.OrdinalIgnoreCase) ? n / 1000 : n)
            : null,
    };

    [GeneratedRegex(@"(\d+(?:\.\d+)?)\s*(ml|l|lt|ltr|litre|liter|litres|liters)\b", RegexOptions.IgnoreCase)]
    private static partial Regex Size();

    /// <summary>
    /// The colourant the bill's tinted lines use, by colourant: each shade with a recipe, times the litres of base sold.
    /// Rounded to 3 decimals, as stock is.
    /// </summary>
    public static async Task<Dictionary<Guid, decimal>> UsedAsync(AppDbContext db, IEnumerable<(Guid ProductId, string Name, decimal Quantity)> lines, IReadOnlyDictionary<Guid, Product> products, CancellationToken ct)
    {
        var tinted = lines.Select(l => (l.ProductId, l.Quantity, Shade: ShadeOf(l.Name))).Where(l => l.Shade is not null).ToList();
        if (tinted.Count == 0)
        {
            return [];
        }

        var shades = tinted.Select(l => l.Shade!).Distinct().ToList();
        var recipes = (await db.TintRecipeLines.AsNoTracking().Where(r => shades.Contains(r.Shade)).ToListAsync(ct)).ToLookup(r => r.Shade);
        var colourantIds = recipes.SelectMany(r => r).Select(r => r.ColourantId).Distinct().ToList();
        var colourants = await db.Products.AsNoTracking().Where(p => colourantIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, ct);
        var used = new Dictionary<Guid, decimal>();
        foreach (var (productId, quantity, shade) in tinted)
        {
            if (!products.TryGetValue(productId, out var product) || LitresEach(product) is not { } litres)
            {
                continue;
            }

            foreach (var part in recipes[shade!])
            {
                // A colourant kept in bottles ("200 ml") comes off as the part of a bottle its ml are.
                var perUnit = colourants.TryGetValue(part.ColourantId, out var c) && c.Unit is not (Unit.Litre or Unit.Ml) && LitresEach(c) is { } bottle ? bottle * 1000 : 1m;
                used[part.ColourantId] = used.GetValueOrDefault(part.ColourantId) + part.PerLitre * litres * quantity / perUnit;
            }
        }

        return used.Where(u => u.Value > 0).ToDictionary(u => u.Key, u => decimal.Round(u.Value, 3, MidpointRounding.AwayFromZero));
    }
}
