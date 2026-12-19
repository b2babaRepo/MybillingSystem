using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Catalogue;

/// <summary>The buttons the bill shows for an item sold loose: "50,100|5,10", grams (or ml), then rupees. Null or empty: the usual ones.</summary>
public sealed record LooseButtonsRequest(string? Buttons);

/// <summary>Goods weighed over the counter ("50 g", "₹10 worth"): the owner picks which weights and amounts an item offers.</summary>
public static class LooseSale
{
    public const int MaxLength = 120;

    private const int MostOfEach = 8;

    public static IEndpointRouteBuilder MapLooseSale(this IEndpointRouteBuilder app)
    {
        app.MapPut("/api/v1/products/{id:guid}/loose-buttons", SetAsync).WithTags("Catalogue").RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    /// <summary>Two lists of whole numbers from 1 to 100,000, up to eight in each, with at least one number in all.</summary>
    public static bool IsValid(string text)
    {
        var parts = text.Split('|');
        if (text.Length > MaxLength || parts.Length != 2)
        {
            return false;
        }

        var lists = parts.Select(p => p.Split(',', StringSplitOptions.RemoveEmptyEntries)).ToList();
        return lists.Any(l => l.Length > 0) && lists.All(l => l.Length <= MostOfEach
            && l.All(n => n.All(char.IsAsciiDigit) && int.TryParse(n, out var value) && value is > 0 and <= 100_000));
    }

    private static async Task<IResult> SetAsync(Guid id, LooseButtonsRequest request, AppDbContext db, CancellationToken ct)
    {
        var buttons = request.Buttons?.Trim();
        if (!string.IsNullOrEmpty(buttons) && !IsValid(buttons))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Buttons"] = ["Choose up to 8 weights and 8 amounts, in whole numbers."] });
        }

        var product = await db.Products.SingleOrDefaultAsync(p => p.Id == id, ct);
        if (product is null)
        {
            return TypedResults.NotFound();
        }

        product.LooseButtons = string.IsNullOrEmpty(buttons) ? null : buttons;
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }
}
