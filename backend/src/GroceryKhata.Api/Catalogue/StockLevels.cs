using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Catalogue;

/// <summary>An item's levels in one godown: the godown and the shop shelf need different amounts (BUSY's levels per warehouse).</summary>
public sealed class GodownLevel : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid GodownId { get; set; }

    public Guid ProductId { get; set; }

    public decimal? MinStock { get; set; }

    public decimal? ReorderLevel { get; set; }

    public decimal? MaxStock { get; set; }
}

public sealed record PlaceLevel(Guid GodownId, decimal? MinStock, decimal? ReorderLevel, decimal? MaxStock);

/// <summary>An item's critical levels: minimum, reorder (a quantity, or days of sales), maximum, and per godown.</summary>
public sealed record ItemLevels(decimal? MinStock, decimal? ReorderLevel, int? ReorderDays, decimal? MaxStock, IReadOnlyList<PlaceLevel> Godowns);

/// <summary>One item in one place against its levels. Status: short (below minimum), reorder, over (above maximum).</summary>
public sealed record CriticalLine(Guid ProductId, string Name, string? Category, Unit Unit, Guid? GodownId, string Place, decimal Stock,
    decimal? MinStock, decimal? ReorderAt, decimal? MaxStock, string Status, decimal? ToOrder, decimal? Extra, decimal? ExtraValue);

/// <summary>
/// Critical levels (BUSY's "item critical level"): set an item's minimum, reorder and maximum, for the shop and for each
/// godown; the report lists every item short, due to reorder or over its maximum, with how much to order or what is extra.
/// </summary>
public static class StockLevels
{
    public static IEndpointRouteBuilder MapStockLevels(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1").WithTags("Stock").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("/products/{id:guid}/levels", GetAsync);
        group.MapPut("/products/{id:guid}/levels", SaveAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("/reports/critical-levels", ReportAsync);
        return app;
    }

    private static async Task<IResult> GetAsync(Guid id, AppDbContext db, CancellationToken ct)
    {
        var p = await db.Products.AsNoTracking().Where(x => x.Id == id).Select(x => new { x.MinStock, x.ReorderLevel, x.ReorderDays, x.MaxStock }).SingleOrDefaultAsync(ct);
        if (p is null)
        {
            return Results.NotFound();
        }

        var places = await db.GodownLevels.AsNoTracking().Where(l => l.ProductId == id)
            .Select(l => new PlaceLevel(l.GodownId, l.MinStock, l.ReorderLevel, l.MaxStock)).ToListAsync(ct);
        return Results.Ok(new ItemLevels(p.MinStock, p.ReorderLevel, p.ReorderDays, p.MaxStock, places));
    }

    private static async Task<IResult> SaveAsync(Guid id, ItemLevels request, AppDbContext db, ITenantContext tenant, CancellationToken ct)
    {
        var product = await db.Products.SingleOrDefaultAsync(x => x.Id == id, ct);
        if (product is null)
        {
            return Results.NotFound();
        }

        var errors = new Dictionary<string, string[]>();
        string? Check(decimal? min, decimal? reorder, decimal? max) =>
            new[] { min, reorder, max }.Any(v => v is < 0 or > 1_000_000) ? "Levels must be 0 or more."
            : min is { } a && max is { } c && a > c ? "The minimum can't be above the maximum."
            : reorder is { } r && max is { } m && r > m ? "The reorder level can't be above the maximum." : null;
        if (Check(request.MinStock, request.ReorderLevel, request.MaxStock) is { } e)
        {
            errors["Levels"] = [e];
        }

        if (request.ReorderDays is < 1 or > 365)
        {
            errors["ReorderDays"] = ["Enter 1 to 365 days, or leave it empty."];
        }

        var godowns = await db.Godowns.AsNoTracking().Select(g => g.Id).ToListAsync(ct);
        foreach (var g in request.Godowns ?? [])
        {
            if (!godowns.Contains(g.GodownId))
            {
                errors["Godowns"] = ["That godown is not in this shop."];
            }
            else if (Check(g.MinStock, g.ReorderLevel, g.MaxStock) is { } ge)
            {
                errors["Godowns"] = [ge];
            }
        }

        if (errors.Count > 0)
        {
            return Results.ValidationProblem(errors);
        }

        (product.MinStock, product.ReorderLevel, product.ReorderDays, product.MaxStock) = (request.MinStock, request.ReorderLevel, request.ReorderDays, request.MaxStock);
        await db.GodownLevels.Where(l => l.ProductId == id).ExecuteDeleteAsync(ct);
        foreach (var g in (request.Godowns ?? []).Where(g => g.MinStock != null || g.ReorderLevel != null || g.MaxStock != null).DistinctBy(g => g.GodownId))
        {
            db.GodownLevels.Add(new GodownLevel { ShopId = tenant.ShopId, GodownId = g.GodownId, ProductId = id, MinStock = g.MinStock, ReorderLevel = g.ReorderLevel, MaxStock = g.MaxStock });
        }

        await db.SaveChangesAsync(ct);
        return await GetAsync(id, db, ct);
    }

    private static async Task<IResult> ReportAsync(Guid? godownId, System.Security.Claims.ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var products = await db.Products.AsNoTracking().Where(p => p.IsActive && !p.IsService && !p.Uncounted)
            .Select(p => new { p.Id, p.Name, p.Category, p.Unit, p.Stock, p.CostPrice, p.MinStock, p.ReorderLevel, p.ReorderDays, p.MaxStock }).ToListAsync(ct);
        var daily = await Cover.DailyAsync(db, clock, ct);
        var held = await Godowns.HeldAsync(db, ct);
        var names = await db.Godowns.AsNoTracking().ToDictionaryAsync(g => g.Id, g => g.Name, ct);
        var levels = await db.GodownLevels.AsNoTracking().ToListAsync(ct);
        var owner = Ledger.LedgerEndpoints.IsOwner(user);
        var lines = new List<CriticalLine>();

        void Judge(Guid id, string name, string? category, Unit unit, decimal? cost, Guid? place, decimal stock, decimal? min, decimal? reorder, decimal? max)
        {
            var status = min is { } a && stock < a ? "short" : reorder is { } r && stock <= r ? "reorder" : max is { } m && stock > m ? "over" : null;
            if (status is null)
            {
                return;
            }

            var target = max ?? reorder ?? min;
            decimal? toOrder = status != "over" && target is { } t ? Math.Max(0, t - stock) : null;
            decimal? extra = status == "over" ? stock - max!.Value : null;
            lines.Add(new CriticalLine(id, name, category, unit, place, place is { } g ? names.GetValueOrDefault(g) ?? "" : "Shop", stock, min, reorder, max, status,
                toOrder, extra, owner && extra is { } x && cost is { } c ? decimal.Round(x * c, 2) : null));
        }

        foreach (var p in products)
        {
            // The whole shop: a fixed reorder level, else the days of sales asked for.
            var reorderAt = p.ReorderLevel ?? (p.ReorderDays is { } rd && daily.GetValueOrDefault(p.Id) > 0 ? Math.Ceiling(daily[p.Id] * rd) : null);
            if (godownId is null)
            {
                Judge(p.Id, p.Name, p.Category, p.Unit, p.CostPrice, null, p.Stock, p.MinStock, reorderAt, p.MaxStock);
            }

            foreach (var l in levels.Where(l => l.ProductId == p.Id && (godownId == null || l.GodownId == godownId)))
            {
                Judge(p.Id, p.Name, p.Category, p.Unit, p.CostPrice, l.GodownId, held.GetValueOrDefault((l.GodownId, p.Id)), l.MinStock, l.ReorderLevel, l.MaxStock);
            }
        }

        return Results.Ok(lines.OrderBy(l => l.Status switch { "short" => 0, "reorder" => 1, _ => 2 }).ThenBy(l => l.Name).ToList());
    }
}
