using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// The photo of one tagged piece, for the counter's collection view. Shrunk on the phone and kept in the database like
/// an item's photo (<see cref="ProductImage"/>): backed up, exported and deleted with the shop's other data.
/// </summary>
public sealed class JewelleryPiecePhoto : ITenantOwned
{
    /// <summary>The piece's id: one photo per piece.</summary>
    public Guid PieceId { get; set; }

    public Guid ShopId { get; set; }

    public required string ContentType { get; set; }

    public required byte[] Data { get; set; }

    /// <summary>The small copy for the tiles (about 320 px).</summary>
    public string? ThumbType { get; set; }

    public byte[]? ThumbData { get; set; }

    public DateTimeOffset UpdatedAt { get; set; }
}

public static class JewelleryPhotoEndpoints
{
    private const int MaxBytes = 150_000;
    private const int MaxThumbBytes = 40_000;

    public static IEndpointRouteBuilder MapJewelleryPhotos(this IEndpointRouteBuilder app)
    {
        var shop = app.MapGroup("/api/v1/jewellery/pieces/{id:guid}/photo").WithTags("Jewellery").RequireAuthorization(AppPolicies.ShopMember);
        shop.MapPut("", PutAsync);
        shop.MapDelete("", DeleteAsync);
        // Served like an item's photo: an <img> can't sign in. The id can't be guessed, and the URL carries the photo's time.
        app.MapGet("/api/v1/images/{shopId:guid}/pieces/{id:guid}", GetAsync).WithTags("Jewellery").AllowAnonymous().DisableRateLimiting();
        return app;
    }

    private static async Task<IResult> PutAsync(Guid id, ProductImageRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (Photos.Decode(request.DataUrl, MaxBytes) is not { } full)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["DataUrl"] = ["Send a WebP, JPEG or PNG photo under 150 KB."] });
        }

        if (await db.JewelleryPieces.SingleOrDefaultAsync(p => p.Id == id, ct) is not { } piece) return TypedResults.NotFound();
        var thumb = Photos.Decode(request.ThumbDataUrl, MaxThumbBytes);
        var photo = await db.JewelleryPiecePhotos.SingleOrDefaultAsync(p => p.PieceId == id, ct);
        if (photo is null) db.JewelleryPiecePhotos.Add(photo = new JewelleryPiecePhoto { PieceId = id, ContentType = full.ContentType, Data = full.Data });
        (photo.ContentType, photo.Data, photo.ThumbType, photo.ThumbData, photo.UpdatedAt) = (full.ContentType, full.Data, thumb?.ContentType, thumb?.Data, clock.GetUtcNow());
        piece.PhotoAt = photo.UpdatedAt;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new { photoAt = photo.UpdatedAt });
    }

    private static async Task<IResult> DeleteAsync(Guid id, AppDbContext db, CancellationToken ct)
    {
        await db.JewelleryPiecePhotos.Where(p => p.PieceId == id).ExecuteDeleteAsync(ct);
        await db.JewelleryPieces.Where(p => p.Id == id).ExecuteUpdateAsync(s => s.SetProperty(p => p.PhotoAt, (DateTimeOffset?)null), ct);
        return TypedResults.NoContent();
    }

    private static async Task<IResult> GetAsync(Guid shopId, Guid id, string? size, HttpContext http, AppDbContext db, TenantContext tenant, CancellationToken ct)
    {
        if (!await db.Shops.AsNoTracking().AnyAsync(s => s.Id == shopId && s.IsActive, ct)) return TypedResults.NotFound();
        tenant.SetShop(shopId);
        if (await db.JewelleryPiecePhotos.AsNoTracking().SingleOrDefaultAsync(p => p.PieceId == id, ct) is not { } photo) return TypedResults.NotFound();
        http.Response.Headers.CacheControl = "public, max-age=31536000, immutable";
        return size == "thumb" && photo.ThumbData is { } small
            ? TypedResults.File(small, photo.ThumbType ?? photo.ContentType, lastModified: photo.UpdatedAt)
            : TypedResults.File(photo.Data, photo.ContentType, lastModified: photo.UpdatedAt);
    }
}
