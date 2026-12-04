using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

public sealed record FarmRequest(decimal? Acres, IReadOnlyList<string>? Crops);

public sealed record FarmDto(decimal? Acres, IReadOnlyList<string> Crops);

public sealed record FarmerRow(Guid CustomerId, string Name, string? Phone, decimal? Acres, IReadOnlyList<string> Crops, decimal Balance);

/// <summary>
/// A krishi kendra's farmers: land and crops per customer, and the list of those who grow a crop, so the shop can tell
/// them when that season's seed and fertiliser are in. Messages go from the owner's own WhatsApp, one tap each.
/// </summary>
public static class Farmers
{
    public const int MaxCrops = 8;

    public static IEndpointRouteBuilder MapFarmers(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1").WithTags("Khata").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("/customers/{id:guid}/farm", async (Guid id, AppDbContext db, CancellationToken ct) =>
            await db.Customers.AsNoTracking().Where(c => c.Id == id).Select(c => new FarmDto(c.Acres, c.Crops)).SingleOrDefaultAsync(ct) is { } dto
                ? Results.Ok(dto) : Results.NotFound());
        group.MapPut("/customers/{id:guid}/farm", SetAsync).RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("/farmers", ListAsync).RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    internal static string[] CleanCrops(IEnumerable<string>? crops) =>
        (crops ?? []).Select(c => c.Trim().ToLowerInvariant()).Where(c => c.Length > 0).Distinct().ToArray();

    private static async Task<IResult> SetAsync(Guid id, FarmRequest request, AppDbContext db, CancellationToken ct)
    {
        var crops = CleanCrops(request.Crops);
        if (request.Acres is < 0 or > 10_000 || crops.Length > MaxCrops || crops.Any(c => c.Length > 30))
        {
            return Problems.Invalid("Crops", $"Land up to 10,000 acres and up to {MaxCrops} crops, each under 30 letters.");
        }

        var customer = await db.Customers.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (customer is null)
        {
            return TypedResults.NotFound();
        }

        (customer.Acres, customer.Crops) = (request.Acres is { } a ? decimal.Round(a, 2) : null, crops);
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new FarmDto(customer.Acres, customer.Crops));
    }

    /// <summary>Farmers with a crop noted; <paramref name="crop"/>: only those who grow it. Most land first.</summary>
    private static async Task<IReadOnlyList<FarmerRow>> ListAsync(string? crop, AppDbContext db, CancellationToken ct)
    {
        var wanted = string.IsNullOrWhiteSpace(crop) ? null : crop.Trim().ToLowerInvariant();
        var rows = await db.Customers.AsNoTracking().Where(c => c.Crops.Length > 0 || c.Acres != null)
            .Where(c => wanted == null || c.Crops.Contains(wanted))
            .OrderByDescending(c => c.Acres).ThenBy(c => c.Name).Take(500)
            .Select(c => new FarmerRow(c.Id, c.Name, c.Phone, c.Acres, c.Crops, c.Balance)).ToListAsync(ct);
        return rows;
    }
}
