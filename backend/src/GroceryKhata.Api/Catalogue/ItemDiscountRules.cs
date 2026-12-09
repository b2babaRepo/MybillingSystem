using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Catalogue;

/// <summary>A helper's limits on one item: the most off its price and the least margin over cost, both in percent; null or 0 clears.</summary>
/// <summary><paramref name="NoOffers"/>: kept out of shop-wide and category offers and the bill offer; null leaves it as it is.</summary>
/// <param name="BonusPoints">Extra loyalty points per piece sold, 0 to 1000; null leaves it, 0 clears it.</param>
public sealed record ItemDiscountRulesRequest(decimal? MaxDiscountPercent, decimal? MinMarginPercent, bool? NoOffers = null, int? BonusPoints = null);

/// <summary>Marg's item max discount % and minimum margin %: the owner sets them per item, the counter keeps helpers to them.</summary>
public static class ItemDiscountRules
{
    public static IEndpointRouteBuilder MapItemDiscountRules(this IEndpointRouteBuilder app)
    {
        app.MapPut("/api/v1/products/{id:guid}/discount-rules", SetAsync).WithTags("Catalogue").RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    private static async Task<IResult> SetAsync(Guid id, ItemDiscountRulesRequest request, AppDbContext db, CancellationToken ct)
    {
        static bool Ok(decimal? v) => v is null || (v is >= 0 and < 100 && decimal.Round(v.Value, 2) == v);
        if (request.BonusPoints is < 0 or > 1000)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["BonusPoints"] = ["Extra points are 0 to 1000 for each piece."] });
        }

        if (!Ok(request.MaxDiscountPercent) || !Ok(request.MinMarginPercent))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["MaxDiscountPercent"] = ["Enter a percent from 0 to 99, or leave it empty for none."] });
        }

        var product = await db.Products.SingleOrDefaultAsync(p => p.Id == id, ct);
        if (product is null)
        {
            return TypedResults.NotFound();
        }

        // 0% off is a real limit ("no discount on sugar"); 0% margin is no limit at all.
        product.MaxDiscountPercent = request.MaxDiscountPercent;
        product.MinMarginPercent = request.MinMarginPercent is > 0 ? request.MinMarginPercent : null;
        product.NoOffers = request.NoOffers ?? product.NoOffers;
        product.BonusPoints = request.BonusPoints is { } bonus ? bonus > 0 ? bonus : null : product.BonusPoints;
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }
}
