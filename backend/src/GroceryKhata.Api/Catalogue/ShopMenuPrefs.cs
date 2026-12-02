using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Catalogue;

/// <summary>
/// A shop's own choice for one category tile of its menu: hidden from this shop (bill screen and online store), or
/// shown under the shop's own name. Other shops keep the platform's menu. No row: the platform's tile as it is.
/// </summary>
public sealed class ShopMenuPref : ITenantOwned
{
    public Guid ShopId { get; set; }

    /// <summary>The category key from the app's category tree ("gold-chain", "dal").</summary>
    public required string Key { get; set; }

    public bool Hidden { get; set; }

    /// <summary>The shop's own name for the tile; null: the platform's names.</summary>
    public string? Name { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }
}

public sealed record ShopMenuPrefDto(string Key, bool Hidden, string? Name);

public sealed record ShopMenuPrefRequest(bool Hidden, string? Name);

public static class ShopMenuPrefEndpoints
{
    public const int MaxName = 60;

    public static IEndpointRouteBuilder MapShopMenuPrefs(this IEndpointRouteBuilder app)
    {
        var shop = app.MapGroup("/api/v1/shop/menu-prefs").WithTags("Items");
        shop.MapGet("", ListAsync).RequireAuthorization(AppPolicies.ShopMember);
        shop.MapPut("/{key}", PutAsync).RequireAuthorization(AppPolicies.ShopOwner);

        // Public: the online store hides and renames tiles the way the shop chose.
        app.MapGet("/api/v1/menu-prefs/{shopId:guid}", ListPublicAsync).WithTags("Items").AllowAnonymous();
        return app;
    }

    private static async Task<List<ShopMenuPrefDto>> ListAsync(AppDbContext db, CancellationToken ct) =>
        await db.ShopMenuPrefs.AsNoTracking().OrderBy(p => p.Key).Select(p => new ShopMenuPrefDto(p.Key, p.Hidden, p.Name)).ToListAsync(ct);

    private static async Task<IResult> ListPublicAsync(Guid shopId, AppDbContext db, TenantContext tenant, CancellationToken ct)
    {
        if (!await db.Shops.AsNoTracking().AnyAsync(s => s.Id == shopId && s.IsActive, ct))
        {
            return TypedResults.NotFound();
        }

        tenant.SetShop(shopId);
        return TypedResults.Ok(await ListAsync(db, ct));
    }

    /// <summary>Hide or rename a tile; not hidden with no name puts the platform's tile back.</summary>
    private static async Task<IResult> PutAsync(string key, ShopMenuPrefRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (!ShopPicture.KeyShape().IsMatch(key))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Key"] = ["Not a menu key."] });
        }

        var name = string.IsNullOrWhiteSpace(request.Name) ? null : request.Name.Trim();
        if (name is { Length: > MaxName })
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Name"] = [$"Keep the name under {MaxName} letters."] });
        }

        var pref = await db.ShopMenuPrefs.SingleOrDefaultAsync(p => p.Key == key, ct);
        if (!request.Hidden && name is null)
        {
            if (pref is not null) db.ShopMenuPrefs.Remove(pref);
            await db.SaveChangesAsync(ct);
            return TypedResults.NoContent();
        }

        if (pref is null)
        {
            db.ShopMenuPrefs.Add(pref = new ShopMenuPref { Key = key });
        }

        (pref.Hidden, pref.Name, pref.UpdatedAt) = (request.Hidden, name, clock.GetUtcNow());
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new ShopMenuPrefDto(key, pref.Hidden, pref.Name));
    }
}
