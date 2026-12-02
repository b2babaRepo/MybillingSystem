using System.Security.Claims;
using GroceryKhata.Api.Billing;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using GroceryKhata.Api.Planner;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Catalogue;

/// <summary>
/// A customer asks the shop for something it doesn't list: a photo of the pack and/or a note, from the online store.
/// Nothing is read or added on its own: the owner sees it in its own box (never mixed with supplier bills), may have
/// the AI read the photo, and adds the item the usual way, or turns it down.
/// </summary>
public sealed class ItemRequest : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    /// <summary>The customer's mobile number, so the shop can tell them when it has it.</summary>
    public required string Phone { get; set; }

    public string? Note { get; set; }

    /// <summary>The photo as a data URL (JPEG, PNG or WebP), or null for a note only.</summary>
    public string? Image { get; set; }

    /// <summary>Set when the owner adds it or turns it down: it leaves the box.</summary>
    public DateTimeOffset? ClosedAt { get; set; }

    /// <summary>The item the shop added for it, if any.</summary>
    public Guid? ProductId { get; set; }
}

public sealed record ItemRequestRequest(string? Phone, string? Note, string? ImageDataUrl);

public sealed record ItemRequestDto(Guid Id, string Phone, string? Note, bool HasPhoto, DateTimeOffset CreatedAt);

public sealed record ItemRequestCloseRequest(Guid? ProductId);

public static class ItemRequests
{
    /// <summary>Open requests one number can have at a shop, and the shop in all: an open store can't fill its storage.</summary>
    public const int MaxPerPhone = 3;

    public const int MaxOpen = 100;

    public static IEndpointRouteBuilder MapItemRequests(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/v1/store/{slug}/item-requests", AskAsync).WithTags("Online store").AllowAnonymous().RequireRateLimiting(StoreEndpoints.StoreRateLimit)
            .WithMetadata(new Microsoft.AspNetCore.Mvc.RequestSizeLimitAttribute(2_200_000));
        var group = app.MapGroup("/api/v1/item-requests").WithTags("Products").RequireAuthorization(AppPolicies.ShopOwner);
        group.MapGet("", async (AppDbContext db, CancellationToken ct) => await db.ItemRequests.AsNoTracking().Where(r => r.ClosedAt == null).OrderByDescending(r => r.CreatedAt)
            .Select(r => new ItemRequestDto(r.Id, r.Phone, r.Note, r.Image != null, r.CreatedAt)).ToListAsync(ct));
        group.MapGet("/{id:guid}/photo", async (Guid id, AppDbContext db, CancellationToken ct) =>
            await db.ItemRequests.AsNoTracking().Where(r => r.Id == id && r.Image != null).Select(r => r.Image).SingleOrDefaultAsync(ct) is { } image
                ? Results.Ok(new { imageDataUrl = image }) : Results.NotFound());
        group.MapPost("/{id:guid}/read", ReadAsync).RequireFeature(Billing.Features.BillPhoto);
        group.MapPost("/{id:guid}/close", CloseAsync);
        return app;
    }

    private static async Task<IResult> AskAsync(string slug, ItemRequestRequest request, AppDbContext db, TenantContext tenant, Billing.Entitlements entitlements, CancellationToken ct)
    {
        if (await StoreEndpoints.OpenShopAsync(db, tenant, slug, ct) is not { } shop || !(await entitlements.ForShopAsync(shop.Id, ct)).Has(Billing.Features.Store))
        {
            return TypedResults.NotFound();
        }

        var errors = new Dictionary<string, string[]>();
        var phone = PhoneNumber.Normalize(request.Phone);
        var note = request.Note?.Trim();
        if (phone is null) errors["Phone"] = ["Enter a valid mobile number."];
        if (note?.Length > 200) errors["Note"] = ["Keep the note under 200 letters."];
        if (request.ImageDataUrl is not null && OrderDrafts.ParseImage(request.ImageDataUrl).MediaType is null) errors["ImageDataUrl"] = ["Send a JPEG, PNG or WebP photo under 1.5 MB."];
        if (string.IsNullOrEmpty(note) && request.ImageDataUrl is null) errors["Note"] = ["Write what you need, or add a photo of it."];
        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var open = db.ItemRequests.Where(r => r.ClosedAt == null);
        if (await open.CountAsync(r => r.Phone == phone, ct) >= MaxPerPhone || await open.CountAsync(ct) >= MaxOpen)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status429TooManyRequests, title: "The shop has your requests already.", detail: "It will reply when it has them.");
        }

        db.ItemRequests.Add(new ItemRequest { Phone = phone!, Note = string.IsNullOrEmpty(note) ? null : note, Image = request.ImageDataUrl });
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    /// <summary>The AI reads the customer's photo as a label: a draft for the add-item form, nothing saved.</summary>
    private static async Task<IResult> ReadAsync(Guid id, ClaimsPrincipal user, AppDbContext db, ITenantContext tenant, IServiceProvider services, ILogger<ILabelReader> logger, CancellationToken ct)
    {
        if (!await AiPrivacy.HasConsentedAsync(db, user, ct))
        {
            return AiPrivacy.NeedsConsent();
        }

        if (services.GetService<ILabelReader>() is not { } reader)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status503ServiceUnavailable, title: "Reading photos isn't switched on.");
        }

        var image = await db.ItemRequests.AsNoTracking().Where(r => r.Id == id && r.ClosedAt == null).Select(r => r.Image).SingleOrDefaultAsync(ct);
        var (mediaType, base64) = OrderDrafts.ParseImage(image);
        return mediaType is null || base64 is null ? TypedResults.NotFound() : await LabelPhotos.DraftAsync(reader, mediaType, base64, db, tenant, logger, ct);
    }

    /// <summary>Added (with the item) or turned down: it leaves the box and the photo is let go.</summary>
    private static async Task<IResult> CloseAsync(Guid id, ItemRequestCloseRequest request, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var item = await db.ItemRequests.SingleOrDefaultAsync(r => r.Id == id && r.ClosedAt == null, ct);
        if (item is null)
        {
            return TypedResults.NotFound();
        }

        (item.ClosedAt, item.ProductId, item.Image) = (clock.GetUtcNow(), request.ProductId, null);
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }
}
