using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Planner;

/// <summary>A shop as its online store shows it. <see cref="Phone"/>: the owner's, for "send on WhatsApp".</summary>
public sealed record StoreDto(string Name, string Slug, string? Area, string? Address, string? Phone, IReadOnlyList<StoreItemDto> Items, Guid ShopId = default,
    StoreSettingsDto? Settings = null, string? UpiId = null, Shops.ShopType? Type = null, IReadOnlyList<StoreRateDto>? Rates = null, IReadOnlyList<StorePieceDto>? Pieces = null,
    IReadOnlyList<StoreGroupDto>? Groups = null);

/// <summary>One of the shop's own item groups, sent when the shop has nested them so the store browses the same tree as its bill.</summary>
public sealed record StoreGroupDto(Guid Id, string Name, Guid? ParentId, int SortOrder);

/// <summary>A tagged jewellery piece in stock, priced at today's rate as the counter would bill it (GST included).</summary>
public sealed record StorePieceDto(int TagNo, string Name, string? Category, string Metal, int Purity, string Karat, decimal Gross, decimal Net, string? Huid, decimal Price);

/// <summary>A jewellery shop's selling rate per gram (before GST) for one metal and purity, and when it was set.</summary>
public sealed record StoreRateDto(string Metal, int Purity, decimal PerGram, DateTimeOffset SetAt);

/// <summary><see cref="Available"/>: on the shelf minus what other online orders hold.</summary>
public sealed record StoreItemDto(
    Guid Id, string Name, string? Category, Unit Unit, decimal Price, decimal Available, int? CatalogueItemId = null, DateTimeOffset? ImageAt = null,
    decimal? Mrp = null, decimal? PackSize = null, Unit? PackUnit = null, string? ImageCredit = null,
    decimal? RegularPrice = null, string? OfferName = null, IReadOnlyList<Guid>? ExtraPhotos = null, DateTimeOffset? AddedAt = null, int? ServiceMinutes = null,
    string? Description = null, bool PriceOnRequest = false, Guid? CategoryId = null,
    // The brand from the shop's list, so a customer can narrow a group to one brand.
    string? Brand = null,
    // One design in many sizes and colours: the store shows it once, with these to pick from.
    string? StyleName = null, string? Size = null, string? Colour = null, string? SizeLabel = null, string? ColourLabel = null,
    // A Schedule H or H1 medicine: shown, but sold only at the counter against a prescription, so it can't go in the cart.
    bool NeedsPrescription = false);

/// <summary>A customer's question about an item from the online store; it becomes a lead for the shop to follow up.</summary>
/// <see cref="Place"/>: village or area (optional). <see cref="Website"/>: a field people never see; bots fill it, and such an enquiry is dropped.
public sealed record StoreEnquiryRequest(string? Name, string? Phone, Guid? ProductId, string? Message, bool WantsDemo, string? Place = null, string? Website = null);

public static class StoreStock
{
    /// <summary>What an item the shop doesn't count offers online: more than any one order takes.</summary>
    public const decimal Uncounted = 9999m;

    /// <summary>The most the public store shows as in stock: enough for one order, not the shop's real count.</summary>
    public const decimal Shown = 50m;
}

public sealed record StoreLineRequest(Guid ProductId, decimal Quantity);

public sealed record StoreOrderRequest(
    Guid Id,
    string? Name,
    string? Phone,
    string? Address,
    Fulfilment? Fulfilment,
    string? Slot,
    string? Note,
    IReadOnlyList<StoreLineRequest>? Lines,
    OrderPayment? Payment = null);

/// <summary>Returned once at checkout: <see cref="StatusToken"/> goes in the customer's order-status link.</summary>
public sealed record StoreOrderPlaced(OrderDto Order, string StatusToken);

/// <summary>
/// The shop's public online store at /s/{slug}: catalogue, guest checkout (no account) and a status page reached
/// by a secret link. Anonymous, so every call is rate-limited, and the shop comes only from the slug.
/// </summary>
public sealed record StorePayDto(string Name, string UpiId);

public static class StoreEndpoints
{
    public const string StoreRateLimit = "store";
    public const int MaxLines = 100;

    public static IEndpointRouteBuilder MapStore(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/store/{slug}").WithTags("Online store").AllowAnonymous().RequireRateLimiting(StoreRateLimit);
        group.MapGet("", GetStoreAsync);
        group.MapPost("/orders", PlaceAsync);
        group.MapGet("/orders/{id:guid}", GetOrderAsync);
        group.MapGet("/pay", GetPayAsync);
        group.MapPost("/enquiries", EnquireAsync);
        return app;
    }

    /// <summary>Prescription medicines are handed over only at the counter, with the prescription seen: an order can't hold them. Null when there are none.</summary>
    public static IResult? PrescriptionOnly(IEnumerable<Catalogue.Product> products) =>
        products.Where(p => p.Schedule is Catalogue.DrugSchedule.H or Catalogue.DrugSchedule.H1 or Catalogue.DrugSchedule.X || p.Narcotic).Select(p => p.Name).ToList() is { Count: > 0 } names
            ? TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Lines"] = [$"{string.Join(", ", names)}: prescription medicine. Show the prescription at the shop to buy it."] })
            : null;

    /// <summary>The shop's name and UPI ID, for the pay page a dues reminder links to. 404 when the shop has no UPI ID.</summary>
    private static async Task<IResult> GetPayAsync(string slug, AppDbContext db, TenantContext tenant, CancellationToken ct)
    {
        if (await OpenShopAsync(db, tenant, slug, ct) is not { } shop)
        {
            return TypedResults.NotFound();
        }

        var upi = await db.Shops.AsNoTracking().Where(s => s.Id == shop.Id).Select(s => s.UpiId).SingleOrDefaultAsync(ct);
        return string.IsNullOrWhiteSpace(upi) ? TypedResults.NotFound() : TypedResults.Ok(new StorePayDto(shop.Name, upi));
    }

    private static async Task<IResult> GetStoreAsync(string slug, AppDbContext db, TenantContext tenant, Billing.Entitlements entitlements, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        if (await OpenShopAsync(db, tenant, slug, ct) is not { } shop || !(await entitlements.ForShopAsync(shop.Id, ct)).Has(Billing.Features.Store))
        {
            return TypedResults.NotFound();
        }

        // Only priced, active items: an item without a price can't be ordered online.
        var items = await db.Products.AsNoTracking()
            // Schedule X and narcotic medicines are never offered online.
            .Where(p => p.IsActive && (p.SellingPrice > 0 || p.PriceOnRequest) && p.Schedule != Catalogue.DrugSchedule.X && !p.Narcotic)
            .OrderBy(p => p.Category).ThenBy(p => p.Name)
            .Select(p => new StoreItemDto(p.Id, p.Name, p.Category, p.Unit, p.SellingPrice, p.OutOn == today ? 0 : p.Uncounted || p.IsService ? StoreStock.Uncounted : p.Stock - p.Reserved, p.CatalogueItemId,
                p.ImageAt ?? (p.MasterItem != null ? p.MasterItem.ImageAt : null), p.Mrp, p.PackSize, p.PackUnit,
                p.ImageAt != null ? p.ImageCredit : p.MasterItem != null && p.MasterItem.ImageAt != null ? p.MasterItem.ImageCredit ?? Catalogue.MasterPhotos.Representative : null,
                null, null, null, p.CreatedAt, p.IsService ? p.DurationMinutes ?? Ledger.Appointments.DefaultMinutes : null, p.Description, p.PriceOnRequest, p.CategoryId, p.Manufacturer,
                p.StyleName, p.Size, p.Colour, p.SizeLabel, p.ColourLabel, p.Schedule == Catalogue.DrugSchedule.H || p.Schedule == Catalogue.DrugSchedule.H1))
            .ToListAsync(ct);
        items = items.Select(i => i.CatalogueItemId is null ? i with { CatalogueItemId = Catalogue.CommonCatalogue.Match(i.Name) } : i).ToList();
        // Anyone can open the store, so it doesn't tell the exact count of a well-stocked item (a rival could watch it):
        // up to the most one order takes, which is all the cart needs. A low count still shows as it is.
        items = items.Select(i => i.Available > StoreStock.Shown ? i with { Available = StoreStock.Shown } : i).ToList();
        // The gallery: every photo of an item beyond its main one.
        var photos = await Catalogue.ProductPhotoEndpoints.IdsAsync(db, null, ct);
        items = items.Select(i => photos.TryGetValue(i.Id, out var more) ? i with { ExtraPhotos = more } : i).ToList();

        // The shop's running sale offers: the customer sees the offer price, the regular price struck out, and its name.
        var now = clock.GetUtcNow();
        var running = await Ledger.SaleOffers.RunningAsync(db, now, ct);
        if (running.Count > 0)
        {
            var onSale = await db.Products.AsNoTracking().Where(p => p.IsActive && p.SellingPrice > 0).ToDictionaryAsync(p => p.Id, ct);
            var above = await Catalogue.Categories.AboveAsync(db, ct);
            items = items.Select(i => onSale.TryGetValue(i.Id, out var product) && Ledger.SaleOffers.Best(running, product, now, above) is { } best && best.Price < i.Price
                ? i with { Price = best.Price, RegularPrice = i.Price, OfferName = best.Offer.Name } : i).ToList();
        }

        // Price on request: the price never leaves the server.
        items = items.Select(i => i.PriceOnRequest ? i with { Price = 0, RegularPrice = null, OfferName = null, Mrp = null } : i).ToList();

        var row = await db.Shops.AsNoTracking().SingleAsync(s => s.Id == shop.Id, ct);
        // A jewellery shop's rates of the day, as customers check them before coming in: 24K, 22K, 18K and silver.
        // Only on a jewellery shop's page: a grocery that once tried the jewellery screens shows no gold rate.
        var jewellery = row.Type == Shops.ShopType.Jewellery || row.ExtraTypes.Contains(Shops.ShopTypes.Name(Shops.ShopType.Jewellery));
        IReadOnlyList<StoreRateDto>? rates = null;
        if (jewellery && await db.MetalRates.AnyAsync(ct))
        {
            var shown = new[] { ("gold", 999), ("gold", 916), ("gold", 750), ("silver", 999) };
            rates = (await Ledger.JewelleryEndpoints.CurrentRatesAsync(db, clock, ct)).Current
                .Where(r => shown.Contains((r.Metal, r.Purity)))
                .Select(r => new StoreRateDto(r.Metal, r.Purity, r.SellPerGram, r.SetAt)).ToList();
        }

        // Tagged pieces, when the owner shows them online: priced at today's rate exactly as a bill works them out.
        IReadOnlyList<StorePieceDto>? pieces = null;
        if (jewellery && row.JewelleryShowOnline)
        {
            var current = (await Ledger.JewelleryEndpoints.CurrentRatesAsync(db, clock, ct)).Current.ToDictionary(r => (r.Metal, r.Purity), r => r.SellPerGram);
            var onApproval = await db.ApprovalItems.AsNoTracking().Where(i => i.ReturnedAt == null && i.SoldBillId == null).Select(i => i.PieceId).ToListAsync(ct);
            var inStock = await db.JewelleryPieces.AsNoTracking().Where(p => p.SoldBillId == null && !onApproval.Contains(p.Id)).OrderBy(p => p.Category).ThenBy(p => p.TagNo).Take(500).ToListAsync(ct);
            pieces = inStock
                .Select(p => (p, rate: current.GetValueOrDefault((p.Metal, p.Purity))))
                .Where(x => x.p.FixedPrice is not null || x.rate > 0)
                .Select(x =>
                {
                    var line = Ledger.JewelleryMath.Line(1, x.p.Id, x.p.TagNo, x.p.Name, x.p.Metal, x.p.Purity, x.p.Gross, x.p.Stone, decimal.Round(x.rate, 2), x.p.WastagePercent,
                        x.p.MakingType, x.p.MakingValue, x.p.StoneValue, x.p.HallmarkCharge, x.p.Huid, x.p.FixedPrice);
                    return new StorePieceDto(x.p.TagNo, x.p.Name, x.p.Category, x.p.Metal, x.p.Purity, Ledger.JewelleryMath.Karat(x.p.Metal, x.p.Purity),
                        x.p.Gross, line.Net, null /* the HUID is for the customer who buys the piece, on the bill */, decimal.Round(line.Taxable + line.Gst, 0, MidpointRounding.AwayFromZero));
                }).ToList();
        }

        // The shop's own groups, only once it has put one inside another (a flat list adds nothing the items don't say).
        var groups = await db.Categories.AsNoTracking().Where(c => c.MergedIntoId == null && c.IsActive)
            .Select(c => new StoreGroupDto(c.Id, c.Name, c.ParentId, c.SortOrder)).ToListAsync(ct);
        return TypedResults.Ok(new StoreDto(shop.Name, shop.Slug, shop.Area, shop.Address, shop.OwnerPhone, items, shop.Id,
            OrderUpdates.SettingsOf(row), string.IsNullOrWhiteSpace(row.UpiId) ? null : row.UpiId, row.Type, rates is { Count: > 0 } ? rates : null, pieces,
            groups.Any(g => g.ParentId != null) ? groups : null));
    }

    /// <summary>
    /// Guest checkout. Prices come from the catalogue, never from the request. Each line reserves its quantity on
    /// the product, in the same transaction as the order. Idempotent on the app's order ID.
    /// </summary>
    private static async Task<IResult> PlaceAsync(string slug, StoreOrderRequest request, System.Security.Claims.ClaimsPrincipal user, AppDbContext db, TenantContext tenant, Billing.Entitlements entitlements, TimeProvider clock, CancellationToken ct)
    {
        if (await OpenShopAsync(db, tenant, slug, ct) is not { } shop || !(await entitlements.ForShopAsync(shop.Id, ct)).Has(Billing.Features.Store))
        {
            return TypedResults.NotFound();
        }

        var errors = new Dictionary<string, string[]>();
        var phone = PhoneNumber.Normalize(request.Phone);
        if (request.Id == Guid.Empty)
        {
            errors[nameof(request.Id)] = ["The app must send an ID for every new record."];
        }

        if (string.IsNullOrWhiteSpace(request.Name) || request.Name.Trim().Length > 120)
        {
            errors[nameof(request.Name)] = ["Enter your name."];
        }

        if (phone is null)
        {
            errors[nameof(request.Phone)] = ["Enter a valid mobile number."];
        }

        var fulfilment = request.Fulfilment ?? Fulfilment.Pickup;
        if (fulfilment == Fulfilment.Delivery && string.IsNullOrWhiteSpace(request.Address))
        {
            errors[nameof(request.Address)] = ["Enter the delivery address."];
        }

        if (request.Address?.Length > 300 || request.Note?.Length > 300 || request.Slot?.Length > 80)
        {
            errors[nameof(request.Note)] = ["Keep the address, time and note short."];
        }

        if (request.Lines is not { Count: > 0 and <= MaxLines })
        {
            errors[nameof(request.Lines)] = [$"Add between 1 and {MaxLines} items."];
        }
        else if (request.Lines.Any(l => !Money.IsValidQuantity(l.Quantity)))
        {
            errors[nameof(request.Lines)] = ["Each quantity must be above 0, with at most three decimals."];
        }

        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        // A retry of the same checkout: same order, but the secret link was shown only once, so it is not repeated.
        if (await db.Orders.AsNoTracking().Include(o => o.Lines).SingleOrDefaultAsync(o => o.Id == request.Id, ct) is { } existing)
        {
            return existing.CustomerPhone == phone
                ? TypedResults.Conflict(new { title = "This order was already placed. Open it from the link you got." })
                : TypedResults.Conflict();
        }

        var wanted = request.Lines!.GroupBy(l => l.ProductId).Select(g => (ProductId: g.Key, Quantity: g.Sum(l => l.Quantity))).ToList();
        var ids = wanted.Select(w => w.ProductId).ToList();
        // The tenant filter limits this to the shop from the slug: another shop's product ID simply isn't found.
        var products = await db.Products.AsNoTracking().Where(p => ids.Contains(p.Id) && p.IsActive && p.SellingPrice > 0 && !p.PriceOnRequest).ToDictionaryAsync(p => p.Id, ct);
        if (products.Count != ids.Count)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Lines"] = ["Some items are no longer sold. Please refresh the store."] });
        }

        if (PrescriptionOnly(products.Values) is { } refused)
        {
            return refused;
        }

        // The store screen limits quantities, but only here is it certain. Services have no stock to run out of.
        var today = IndiaTime.Today(clock);
        var unavailable = wanted.Select(w => (Product: products[w.ProductId], w.Quantity))
            .Where(w => !w.Product.IsService && (w.Product.OutOn == today || (!w.Product.Uncounted && w.Product.Stock - w.Product.Reserved < w.Quantity)))
            .Select(w => w.Product.Name).ToList();
        if (unavailable.Count > 0)
        {
            return NotEnough(unavailable);
        }

        // The price the customer saw: a running offer's, when there is one.
        var running = await Ledger.SaleOffers.RunningAsync(db, clock.GetUtcNow(), ct);
        var above = await Catalogue.Categories.AboveAsync(db, ct);
        var itemTotal = wanted.Sum(w => Money.LineAmount(w.Quantity, Ledger.SaleOffers.Best(running, products[w.ProductId], clock.GetUtcNow(), above)?.Price ?? products[w.ProductId].SellingPrice, products[w.ProductId].Unit));

        // The cart showed the minimum and the charge before checkout; here they are made sure of, nothing added on top.
        var shopRow = await db.Shops.AsNoTracking().SingleAsync(s => s.Id == shop.Id, ct);
        var settings = OrderUpdates.SettingsOf(shopRow);
        if (settings.MinOrder is > 0 and var min && itemTotal < min)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Lines"] = [$"{shop.Name} takes online orders of ₹{Money.Rs(min)} or more."] });
        }

        var fee = OrderUpdates.DeliveryFee(settings, fulfilment, itemTotal);
        var payment = request.Payment ?? OrderPayment.Cash;
        if (payment == OrderPayment.Upi && string.IsNullOrWhiteSpace(shopRow.UpiId))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Payment"] = ["This shop has no UPI ID yet. Pay at delivery or pickup."] });
        }

        // On khata: the order is that khata customer's, under the phone the khata is kept against, so delivery posts it there.
        var khata = payment == OrderPayment.Khata ? await OrderUpdates.MyKhataAsync(db, user.UserId(), ct) : null;
        if (payment == OrderPayment.Khata && OrderUpdates.KhataProblem(khata, itemTotal + fee) is { } khataProblem)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Payment"] = [khataProblem] });
        }
        var token = Secrets.NewRefreshToken();
        var lineNo = 0;
        var order = new Order
        {
            Id = request.Id,
            Source = OrderSource.Store,
            // A signed-in customer: the order is theirs too, so it shows in their app's orders. A guest stays null.
            PlacedByUserId = user.UserId(),
            CustomerName = request.Name!.Trim(),
            CustomerPhone = khata?.Phone ?? phone!,
            ListKind = ListKind.Weekly,
            Fulfilment = fulfilment,
            Address = string.IsNullOrWhiteSpace(request.Address) ? null : request.Address.Trim(),
            Slot = string.IsNullOrWhiteSpace(request.Slot) ? null : request.Slot.Trim(),
            Payment = payment,
            DeliveryFee = fee,
            Note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim(),
            StatusTokenHash = Secrets.Sha256Hex(token),
            Lines = wanted.Select(w =>
            {
                var product = products[w.ProductId];
                var best = Ledger.SaleOffers.Best(running, product, clock.GetUtcNow(), above);
                return new OrderLine
                {
                    // Lines carry the customer too: row security lets them read only lines placed by them.
                    PlacedByUserId = user.UserId(),
                    LineNo = ++lineNo,
                    ProductId = product.Id,
                    Name = product.Name,
                    Quantity = w.Quantity,
                    Unit = product.Unit,
                    UnitPrice = best?.Price ?? product.SellingPrice,
                    OfferId = best?.Offer.Id,
                    ReservedQuantity = w.Quantity,
                };
            }).ToList(),
        };

        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        db.Orders.Add(order);
        UsageEvents.Record(db, UsageKind.OrderPlaced, order.ShopId, order.PlacedByUserId, detail: "store");
        await db.SaveChangesAsync(ct);
        foreach (var (productId, quantity) in wanted)
        {
            // Checked again as it is taken, so two customers can't both get the last one. Leaving here undoes the whole order.
            var taken = await db.Products.Where(p => p.Id == productId && (p.IsService || p.Uncounted || p.Stock - p.Reserved >= quantity))
                .ExecuteUpdateAsync(s => s.SetProperty(p => p.Reserved, p => p.Reserved + quantity), ct);
            if (taken == 0)
            {
                return NotEnough([products[productId].Name]);
            }
        }

        await transaction.CommitAsync(ct);
        OrderSignals.Notify(order.ShopId);
        return TypedResults.Created($"/api/v1/store/{slug}/orders/{order.Id}", new StoreOrderPlaced(OrderDto.From(order, shop.Name), token));
    }

    /// <summary>A question or demo request about an item: a new lead from the store, with the message as its first note.</summary>
    private static async Task<IResult> EnquireAsync(string slug, StoreEnquiryRequest request, AppDbContext db, TenantContext tenant, Billing.Entitlements entitlements, TimeProvider clock, CancellationToken ct)
    {
        if (await OpenShopAsync(db, tenant, slug, ct) is not { } shop || !(await entitlements.ForShopAsync(shop.Id, ct)).Has(Billing.Features.Store))
        {
            return TypedResults.NotFound();
        }

        // A bot filled the hidden field: look accepted, keep nothing.
        if (!string.IsNullOrWhiteSpace(request.Website))
        {
            return TypedResults.Accepted((string?)null, new { received = true });
        }

        var errors = new Dictionary<string, string[]>();
        var name = request.Name?.Trim();
        var phone = PhoneNumber.Normalize(request.Phone);
        if (name is not { Length: >= 2 and <= 80 })
        {
            errors[nameof(request.Name)] = ["Enter your name."];
        }

        if (phone is null)
        {
            errors[nameof(request.Phone)] = ["Enter a valid mobile number."];
        }

        if (request.Message?.Trim().Length > 500)
        {
            errors[nameof(request.Message)] = ["Keep the message under 500 letters."];
        }

        if (request.Place?.Trim().Length > 80)
        {
            errors[nameof(request.Place)] = ["Keep the village or area under 80 letters."];
        }

        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        // Another shop's or an unknown item is simply left out.
        var product = request.ProductId is { } pid ? await db.Products.AsNoTracking().Where(p => p.Id == pid && p.IsActive).Select(p => new { p.Id, p.Name }).SingleOrDefaultAsync(ct) : null;
        // No item picked (a shop-wide enquiry): what they typed, cut to a line, is what they want.
        var typed = request.Message?.Trim() is { Length: > 0 } m ? (m.Length > 80 ? m[..80].TrimEnd() + "…" : m) : null;
        var interest = product?.Name ?? typed ?? (request.WantsDemo ? "Demo" : null);
        if (interest is not null && request.WantsDemo && interest != "Demo")
        {
            interest += " — demo wanted";
        }

        if (interest?.Length > 120)
        {
            interest = interest[..120];
        }

        // Sent twice (a double tap, a retry): one lead.
        var since = clock.GetUtcNow().AddMinutes(-10);
        var productId = product?.Id;
        if (await db.Leads.AnyAsync(l => l.Source == Ledger.LeadSource.Store && l.Phone == phone && l.ProductId == productId && l.CreatedAt >= since, ct))
        {
            return TypedResults.Accepted((string?)null, new { received = true });
        }

        var message = string.IsNullOrWhiteSpace(request.Message) ? null : request.Message.Trim();
        var place = request.Place?.Trim();
        if (!string.IsNullOrEmpty(place))
        {
            message = message is null ? $"Village/area: {place}" : $"{message} · Village/area: {place}";
        }

        if (message?.Length > 500)
        {
            message = message[..500];
        }

        await Ledger.Leads.AddAsync(db, clock, Guid.CreateVersion7(), name!, phone!, product?.Id, interest, Ledger.LeadSource.Store, IndiaTime.Today(clock), message, null, ct);
        await db.SaveChangesAsync(ct);
        return TypedResults.Accepted((string?)null, new { received = true });
    }

    /// <summary>The guest's status page. Needs the token from the link; a wrong or missing one looks like no order.</summary>
    private static IResult NotEnough(IEnumerable<string> names) => TypedResults.ValidationProblem(new Dictionary<string, string[]>
    {
        [nameof(StoreOrderRequest.Lines)] = [$"Not available in that quantity: {string.Join(", ", names)}. Please refresh the store."],
    });

    private static async Task<IResult> GetOrderAsync(string slug, Guid id, string? token, AppDbContext db, TenantContext tenant, CancellationToken ct)
    {
        if (string.IsNullOrEmpty(token) || await OpenShopAsync(db, tenant, slug, ct) is not { } shop)
        {
            return TypedResults.NotFound();
        }

        var hash = Secrets.Sha256Hex(token);
        var order = await db.Orders.AsNoTracking().Include(o => o.Lines)
            .SingleOrDefaultAsync(o => o.Id == id && o.Source == OrderSource.Store && o.StatusTokenHash == hash, ct);
        return order is null ? TypedResults.NotFound() : TypedResults.Ok(OrderDto.From(order, shop.Name));
    }

    internal sealed record OpenShop(string Name, string Slug, string? Area, string? Address, string? OwnerPhone, Guid Id);

    /// <summary>Finds an open shop by slug and works as that shop for the rest of the request (tenant + RLS).</summary>
    internal static async Task<OpenShop?> OpenShopAsync(AppDbContext db, TenantContext tenant, string slug, CancellationToken ct)
    {
        var shop = await (from s in db.Shops.AsNoTracking()
                          where s.Slug == slug.ToLowerInvariant() && s.IsActive
                          select new
                          {
                              s.Id,
                              s.Name,
                              s.Slug,
                              s.Area,
                              s.Address,
                              OwnerPhone = (from m in db.Memberships
                                            join u in db.Users on m.UserId equals u.Id
                                            where m.ShopId == s.Id && m.Role == ShopRole.Owner && m.IsActive
                                            orderby m.CreatedAt
                                            select u.Phone).FirstOrDefault(),
                          })
            .SingleOrDefaultAsync(ct);
        if (shop is null)
        {
            return null;
        }

        tenant.SetShop(shop.Id);
        return new OpenShop(shop.Name, shop.Slug, shop.Area, shop.Address, shop.OwnerPhone, shop.Id);
    }
}
