using System.Security.Claims;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// The shop's memory of a supplier's bill: these words (<see cref="InvoicePhotos.Key"/>) on this supplier's bill are
/// this item. Written when the owner saves a read bill or adds an item from it, so the next bill matches by itself.
/// </summary>
public sealed class SupplierItemLink : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid SupplierId { get; set; }

    /// <summary>The line's words, lower case, as <see cref="InvoicePhotos.Key"/> makes them.</summary>
    public required string ReadKey { get; set; }

    public Guid ProductId { get; set; }
}

/// <summary>
/// One line of a read bill the owner adds as a new item. <see cref="Id"/> is made by the app, so a repeated tap adds
/// it once. <see cref="Read"/>: the words on the bill, remembered for this supplier.
/// </summary>
public sealed record NewBillItem(Guid Id, string? Read, string? Name, Unit? Unit, decimal SellingPrice, decimal? Mrp = null, decimal? GstRate = null, string? HsnCode = null,
    string? Category = null, int? MasterItemId = null, int? UnitsPerPack = null, DrugSchedule? Schedule = null,
    string? StyleName = null, string? Size = null, string? Colour = null);

public sealed record NewBillItemsRequest(Guid? SupplierId, IReadOnlyList<NewBillItem>? Items);

public sealed record NewBillItemAdded(Guid Id, string Name);

/// <summary><see cref="Errors"/>: each line that wasn't added, by its ID, with why.</summary>
public sealed record NewBillItemsResult(IReadOnlyList<NewBillItemAdded> Added, IReadOnlyDictionary<Guid, string> Errors);

public static class BillItems
{
    public static IEndpointRouteBuilder MapBillItems(this IEndpointRouteBuilder app)
    {
        // The owner's choice, line by line: the AI only suggested these. Owner only, as new items carry prices.
        app.MapPost("/api/v1/suppliers/purchases/photo/new-items", AddAsync).WithTags("Suppliers").RequireAuthorization(Identity.AppPolicies.ShopOwner);
        return app;
    }

    /// <summary>Saves "these words on this supplier's bill are this item", replacing an older link for the same words.</summary>
    public static async Task RememberAsync(AppDbContext db, Guid supplierId, IEnumerable<(string Read, Guid ProductId)> lines, DateTimeOffset now, CancellationToken ct)
    {
        var links = lines.Select(l => (Key: InvoicePhotos.Key(l.Read), l.ProductId)).Where(l => l.Key.Length > 0).GroupBy(l => l.Key).Select(g => g.Last()).ToList();
        if (links.Count == 0)
        {
            return;
        }

        var keys = links.Select(l => l.Key).ToList();
        var existing = await db.SupplierItemLinks.Where(k => k.SupplierId == supplierId && keys.Contains(k.ReadKey)).ToDictionaryAsync(k => k.ReadKey, ct);
        foreach (var (key, productId) in links)
        {
            if (existing.TryGetValue(key, out var link))
            {
                (link.ProductId, link.UpdatedAt) = (productId, now);
            }
            else
            {
                db.SupplierItemLinks.Add(new SupplierItemLink { SupplierId = supplierId, ReadKey = key, ProductId = productId });
            }
        }
    }

    private static async Task<IResult> AddAsync(NewBillItemsRequest request, ClaimsPrincipal user, AppDbContext db, StockService stock, ITenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        var items = request.Items ?? [];
        if (items.Count is 0 or > 60)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Items"] = ["Pick 1 to 60 lines to add."] });
        }

        if (request.SupplierId is { } sid && !await db.Suppliers.AnyAsync(s => s.Id == sid, ct))
        {
            return TypedResults.NotFound();
        }

        // Only common-list items of the shop's own trades can be linked.
        var shop = await db.Shops.AsNoTracking().Where(s => s.Id == tenant.ShopId).Select(s => new { s.Type, s.ExtraTypes }).SingleAsync(ct);
        var trades = shop.ExtraTypes.Append(Shops.ShopTypes.Name(shop.Type)).ToList();
        var masterIds = items.Where(i => i.MasterItemId is not null).Select(i => i.MasterItemId!.Value).Distinct().ToList();
        var master = await db.MasterItems.AsNoTracking().Where(m => masterIds.Contains(m.Id) && m.IsActive && trades.Contains(m.Trade))
            .ToDictionaryAsync(m => m.Id, m => m.Category, ct);

        var (userId, now) = (user.UserId()!.Value, clock.GetUtcNow());
        var added = new List<NewBillItemAdded>();
        var errors = new Dictionary<Guid, string>();
        var remember = new List<(string, Guid)>();
        foreach (var item in items.DistinctBy(i => i.Id))
        {
            int? masterId = item.MasterItemId is { } m && master.ContainsKey(m) ? m : null;
            var category = string.IsNullOrWhiteSpace(item.Category) ? masterId is { } mid ? master[mid] : null : item.Category.Trim();
            var (product, problems, _) = await stock.CreateAsync(
                new ProductRequest(item.Id, item.Name?.Trim(), item.Unit ?? Unit.Piece, item.SellingPrice, null, category, GstRate: item.GstRate, HsnCode: item.HsnCode, Mrp: item.Mrp,
                    Schedule: item.Schedule, UnitsPerPack: item.UnitsPerPack, StyleName: item.StyleName, Size: item.Size, Colour: item.Colour), userId, ct);
            if (product is null)
            {
                errors[item.Id] = problems?.Values.SelectMany(v => v).FirstOrDefault() ?? "This item couldn't be added.";
                continue;
            }

            if (masterId is not null)
            {
                await db.Products.Where(p => p.Id == product.Id && p.MasterItemId == null).ExecuteUpdateAsync(s => s.SetProperty(p => p.MasterItemId, masterId), ct);
            }

            added.Add(new NewBillItemAdded(product.Id, product.Name));
            if (masterId is null)
            {
                // Not on the common list: the admins hear of it, and many shops adding it makes it a candidate.
                await MasterItems.NoteNewItemAsync(db, tenant.ShopId, product.Name, category, item.Unit ?? Unit.Piece, MasterItems.FromBillNote, ct);
            }
            if (!string.IsNullOrWhiteSpace(item.Read))
            {
                remember.Add((item.Read, product.Id));
            }
        }

        if (request.SupplierId is { } supplierId && remember.Count > 0)
        {
            await RememberAsync(db, supplierId, remember, now, ct);
            await db.SaveChangesAsync(ct);
        }

        return TypedResults.Ok(new NewBillItemsResult(added, errors));
    }
}
