using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Catalogue;

/// <summary>A helper's limits on one item: the most off its price and the least margin over cost, both in percent; null or 0 clears.</summary>
public sealed record ItemDiscountRulesRequest(decimal? MaxDiscountPercent, decimal? MinMarginPercent);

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
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }
}
