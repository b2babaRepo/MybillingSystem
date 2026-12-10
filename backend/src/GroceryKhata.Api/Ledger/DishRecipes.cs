using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// One raw material in a dish's recipe: how much of it (in the material's own unit, kg, litre or piece) goes into one
/// portion. Each portion billed takes it off stock with the bill, so paneer, oil and flour run down as dishes sell.
/// </summary>
public sealed class DishRecipeLine : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid DishId { get; set; }

    public Guid IngredientId { get; set; }

    public decimal PerPortion { get; set; }
}

public sealed record DishRecipePart(Guid IngredientId, decimal PerPortion, string? Name = null, Unit? Unit = null, decimal? CostPrice = null);

/// <summary>A dish's recipe and what its raw materials cost per portion (from each material's cost price).</summary>
public sealed record DishRecipeDto(Guid DishId, IReadOnlyList<DishRecipePart> Parts, string? DishName = null, decimal? SellingPrice = null, decimal? CostPerPortion = null);

/// <summary>
/// A raw material for the kitchen count: what the books say is left, and how much the day's dishes used by their
/// recipes. The count itself is saved as a stocktake, so the difference is wastage or theft.
/// </summary>
public sealed record KitchenItemDto(Guid ProductId, string Name, Unit Unit, decimal Books, decimal UsedToday, decimal? CostPrice);

public static class DishRecipes
{
    public static IEndpointRouteBuilder MapDishRecipes(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/dish-recipes").WithTags("Trade").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("", ListAsync);
        group.MapGet("/kitchen-count", KitchenAsync);
        // Recipes move stock on every sale of the dish: the owner's to set.
        group.MapPut("", SetAsync).RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    private static async Task<IReadOnlyList<DishRecipeDto>> ListAsync(AppDbContext db, CancellationToken ct)
    {
        var rows = await (from r in db.DishRecipeLines.AsNoTracking()
                          join p in db.Products.AsNoTracking() on r.IngredientId equals p.Id
                          join d in db.Products.AsNoTracking() on r.DishId equals d.Id
                          orderby d.Name, p.Name
                          select new { r.DishId, Dish = d.Name, d.SellingPrice, Part = new DishRecipePart(r.IngredientId, r.PerPortion, p.Name, p.Unit, p.CostPrice) }).ToListAsync(ct);
        return rows.GroupBy(r => (r.DishId, r.Dish, r.SellingPrice)).Select(g => new DishRecipeDto(g.Key.DishId, g.Select(r => r.Part).ToList(), g.Key.Dish, g.Key.SellingPrice,
            g.All(r => r.Part.CostPrice is not null) ? decimal.Round(g.Sum(r => r.Part.PerPortion * r.Part.CostPrice!.Value), 2) : null)).ToList();
    }

    /// <summary>Replaces the dish's whole recipe; no parts deletes it.</summary>
    private static async Task<IResult> SetAsync(DishRecipeDto request, AppDbContext db, CancellationToken ct)
    {
        var parts = request.Parts ?? [];
        if (request.DishId == Guid.Empty || parts.Count > 30 || parts.Any(p => p.PerPortion is <= 0 or > 1000 || decimal.Round(p.PerPortion, 3) != p.PerPortion)
            || parts.Select(p => p.IngredientId).Distinct().Count() != parts.Count || parts.Any(p => p.IngredientId == request.DishId))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Parts"] = ["Choose the dish, and each raw material once with how much goes in one portion (up to 3 decimals)."] });
        }

        if (!await db.Products.AnyAsync(p => p.Id == request.DishId, ct))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["DishId"] = ["That dish is not on your menu."] });
        }

        var ids = parts.Select(p => p.IngredientId).ToList();
        if (await db.Products.CountAsync(p => ids.Contains(p.Id) && !p.IsService, ct) != ids.Count)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Parts"] = ["Each raw material must be an item in your stock."] });
        }

        // A material that is itself a dish with a recipe would take stock twice over: keep recipes one level deep.
        if (await db.DishRecipeLines.AnyAsync(r => ids.Contains(r.DishId), ct) || (parts.Count > 0 && await db.DishRecipeLines.AnyAsync(r => r.IngredientId == request.DishId, ct)))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Parts"] = ["A dish with its own recipe can't be a raw material of another dish."] });
        }

        db.DishRecipeLines.RemoveRange(await db.DishRecipeLines.Where(r => r.DishId == request.DishId).ToListAsync(ct));
        db.DishRecipeLines.AddRange(parts.Select(p => new DishRecipeLine { DishId = request.DishId, IngredientId = p.IngredientId, PerPortion = p.PerPortion }));
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new DishRecipeDto(request.DishId, parts.Select(p => new DishRecipePart(p.IngredientId, p.PerPortion)).ToList()));
    }

    /// <summary>Raw materials the bill's dishes use, by item, rounded to 3 decimals as stock is.</summary>
    public static async Task<Dictionary<Guid, decimal>> UsedAsync(AppDbContext db, IEnumerable<(Guid ProductId, decimal Quantity)> lines, CancellationToken ct)
    {
        var portions = lines.GroupBy(l => l.ProductId).ToDictionary(g => g.Key, g => g.Sum(l => l.Quantity));
        if (portions.Count == 0)
        {
            return [];
        }

        var ids = portions.Keys.ToList();
        var recipe = await db.DishRecipeLines.AsNoTracking().Where(r => ids.Contains(r.DishId)).ToListAsync(ct);
        var used = new Dictionary<Guid, decimal>();
        foreach (var part in recipe)
        {
            used[part.IngredientId] = used.GetValueOrDefault(part.IngredientId) + part.PerPortion * portions[part.DishId];
        }

        return used.Where(u => u.Value != 0).ToDictionary(u => u.Key, u => decimal.Round(u.Value, 3, MidpointRounding.AwayFromZero));
    }

    /// <summary>Every raw material in a recipe, with what the books hold and what the day's dishes took (IST day).</summary>
    private static async Task<IReadOnlyList<KitchenItemDto>> KitchenAsync(DateOnly? date, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var day = date ?? DateOnly.FromDateTime(clock.GetUtcNow().ToOffset(IndiaTime.Offset).DateTime);
        var from = new DateTimeOffset(day.ToDateTime(TimeOnly.MinValue), IndiaTime.Offset).ToUniversalTime();
        var to = from.AddDays(1);
        var ids = await db.DishRecipeLines.AsNoTracking().Select(l => l.IngredientId).Distinct().ToListAsync(ct);
        var used = await db.StockMovements.AsNoTracking()
            .Where(m => ids.Contains(m.ProductId) && m.Kind == StockMovementKind.Sale && m.OccurredAt >= from && m.OccurredAt < to)
            .GroupBy(m => m.ProductId).Select(g => new { g.Key, Used = -g.Sum(m => m.Quantity) }).ToDictionaryAsync(g => g.Key, g => g.Used, ct);
        return (await db.Products.AsNoTracking().Where(p => ids.Contains(p.Id)).OrderBy(p => p.Name).ToListAsync(ct))
            .Select(p => new KitchenItemDto(p.Id, p.Name, p.Unit, p.Stock, used.GetValueOrDefault(p.Id), p.CostPrice)).ToList();
    }
}
