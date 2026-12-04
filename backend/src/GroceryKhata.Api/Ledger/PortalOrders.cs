using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;
using static GroceryKhata.Api.Common.Problems;

namespace GroceryKhata.Api.Ledger;

/// <summary>An item on the order the portal can't take yet: no company code, or no portal unit (set them in Claim prices).</summary>
public sealed record PortalOrderGap(Guid ProductId, string Name, bool NoCode, bool NoUnit);

/// <summary>One line as the portal's Place Order takes it: the company's code, its unit, and the quantity in that unit (10 pieces = 2.5 cases).</summary>
public sealed record PortalOrderLineDto(Guid ProductId, string Code, string ItemName, string Uom, decimal Quantity, decimal? Rate);

/// <summary>
/// An order waiting to go into the portal: our PO number and date, the company's Order To / Order Type / Order Pl.
/// Type, remarks, and the lines in the portal's units. <see cref="Total"/>: at the company's distributor price, when
/// every line has one (null otherwise), before GST.
/// </summary>
public sealed record PortalOrderDto(Guid Id, string PoNo, DateOnly PoDate, string? OrderTo, string? OrderType, string? OrderPlType, string? Remarks,
    IReadOnlyList<PortalOrderLineDto> Lines, decimal? Total);

/// <summary>An order whose status is due a look in the portal: our PO number (to search by), its day, and the portal's number.</summary>
public sealed record PortalStatusDueDto(Guid Id, string PoNo, DateOnly PoDate, string PortalOrderNo);

/// <summary>What the helper read in the portal: one of <see cref="PortalOrders.Statuses"/>, and the transport when shown.</summary>
public sealed record PortalStatusRequest(string? Status, string? Transporter = null, string? LrNo = null, string? VehicleNo = null);

/// <summary>The dealer submitted the order in the portal; <see cref="OrderNo"/> is its Trn No there.</summary>
public sealed record PortalOrderPlacedRequest(string? OrderNo);

/// <summary>
/// Orders to a company with a portal, put there by the portal helper (plan Step 14). The owner asks for an order to
/// be sent; the helper searches the portal for our PO number first, fills Place Order, and the dealer clicks Submit.
/// There is no setting to submit orders by itself: an order is money and stock.
/// </summary>
public static class PortalOrders
{
    public static IEndpointRouteBuilder MapPortalOrders(this IEndpointRouteBuilder app)
    {
        var owner = app.MapGroup("/api/v1/suppliers/orders/{id:guid}").WithTags("Suppliers").RequireAuthorization(AppPolicies.ShopOwner);
        owner.MapPost("/send-to-portal", AskAsync);
        owner.MapDelete("/send-to-portal", async (Guid id, AppDbContext db, CancellationToken ct) =>
        {
            var order = await db.PurchaseOrders.SingleOrDefaultAsync(o => o.Id == id, ct);
            if (order is null)
            {
                return TypedResults.NotFound();
            }

            if (order.PortalOrderNo is null)
            {
                order.PortalSendAt = null;
                await db.SaveChangesAsync(ct);
            }

            return Results.NoContent();
        });
        return app;
    }

    public const string NotReceived = "notReceived";
    public const string PartInTransit = "partInTransit";
    public const string PartDelivered = "partDelivered";
    public const string FullInTransit = "fullInTransit";
    public const string Fulfilled = "fulfilled";
    public const string Cancelled = "cancelled";

    /// <summary>The portal's order statuses: Not Received → Part Delivery Under Transit → Part Delivery → Full Delivery Under Transit → Fulfilled / Cancelled.</summary>
    public static readonly string[] Statuses = [NotReceived, PartInTransit, PartDelivered, FullInTransit, Fulfilled, Cancelled];

    /// <summary>The helper looks at each order at most once a day, to be gentle on the portal.</summary>
    private static readonly TimeSpan CheckEvery = TimeSpan.FromHours(20);

    /// <summary>Our PO number as the portal gets it, and as the helper searches for it.</summary>
    public static string PoNo(int number) => $"PO-{number}";

    private static async Task<(PurchaseOrder? Order, PortalSettings? Settings, List<PortalOrderGap> Gaps, List<PortalOrderLineDto> Lines)> LoadAsync(AppDbContext db, Guid id, CancellationToken ct)
    {
        var order = await db.PurchaseOrders.Include(o => o.Lines).SingleOrDefaultAsync(o => o.Id == id, ct);
        if (order is null)
        {
            return (null, null, [], []);
        }

        var json = await db.Suppliers.AsNoTracking().Where(s => s.Id == order.SupplierId).Select(s => s.PortalSettings).SingleOrDefaultAsync(ct);
        var settings = json is null ? null : PortalSettings.Read(json);
        var productIds = order.Lines.Select(l => l.ProductId).ToList();
        var names = await db.Products.AsNoTracking().Where(p => productIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, p => p.Name, ct);
        var items = await db.SupplierItems.AsNoTracking().Where(s => s.SupplierId == order.SupplierId && productIds.Contains(s.ProductId))
            .ToDictionaryAsync(s => s.ProductId, s => new { s.SupplierCode, s.PortalUom, s.PortalFactor, s.Dp }, ct);
        var gaps = new List<PortalOrderGap>();
        var lines = new List<PortalOrderLineDto>();
        foreach (var l in order.Lines.Where(l => l.Quantity > 0))
        {
            var item = items.GetValueOrDefault(l.ProductId);
            var name = names.GetValueOrDefault(l.ProductId) ?? "";
            if (item?.SupplierCode is not { } code || item.PortalUom is not { } uom)
            {
                gaps.Add(new PortalOrderGap(l.ProductId, name, item?.SupplierCode is null, item?.PortalUom is null));
                continue;
            }

            var factor = item.PortalFactor ?? 1m;
            lines.Add(new PortalOrderLineDto(l.ProductId, code, name, uom, decimal.Round(l.Quantity / factor, 4, MidpointRounding.AwayFromZero),
                item.Dp is { } dp ? decimal.Round(dp * factor, 2, MidpointRounding.AwayFromZero) : null));
        }

        return (order, settings, gaps, lines);
    }

    /// <summary>
    /// "Send to Diversey": only an open order, to a company whose portal address is set, with a company code and a
    /// portal unit on every item. Otherwise the items to fix are listed.
    /// </summary>
    private static async Task<IResult> AskAsync(Guid id, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var (order, settings, gaps, lines) = await LoadAsync(db, id, ct);
        if (order is null)
        {
            return TypedResults.NotFound();
        }

        if (order.Status != PurchaseOrderStatus.Open)
        {
            return TypedResults.Conflict(new { message = "Place the order first; a closed or cancelled order can't be sent." });
        }

        if (settings?.Url is null)
        {
            return Invalid("Portal", "This company has no portal set. Fill its portal settings on the Claims tab first.");
        }

        if (gaps.Count > 0)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status400BadRequest, title: "Items need a company code or unit",
                detail: "Set these items' company code and portal unit in Claim prices first: " + string.Join(", ", gaps.Select(g => g.Name)) + ".",
                extensions: new Dictionary<string, object?> { ["gaps"] = gaps });
        }

        if (lines.Count == 0)
        {
            return Invalid("Lines", "The order has no items.");
        }

        order.PortalSendAt ??= clock.GetUtcNow();
        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    /// <summary>The company's orders waiting for the portal, oldest first (for the helper).</summary>
    internal static async Task<IResult> ListAsync(Guid supplierId, AppDbContext db, CancellationToken ct)
    {
        var ids = await db.PurchaseOrders.AsNoTracking()
            .Where(o => o.SupplierId == supplierId && o.Status == PurchaseOrderStatus.Open && o.PortalSendAt != null && o.PortalOrderNo == null)
            .OrderBy(o => o.PortalSendAt).Select(o => o.Id).Take(50).ToListAsync(ct);
        var list = new List<PortalOrderDto>();
        foreach (var id in ids)
        {
            var (order, settings, gaps, lines) = await LoadAsync(db, id, ct);
            // An item's code or unit taken away since it was asked for: it waits until fixed.
            if (gaps.Count > 0 || lines.Count == 0)
            {
                continue;
            }

            list.Add(new PortalOrderDto(order!.Id, PoNo(order.Number), IndiaTime.DayOf(order.CreatedAt), settings?.OrderTo, settings?.OrderType, settings?.OrderPlType ?? "Fresh",
                order.Note, lines, lines.All(l => l.Rate is not null) ? lines.Sum(l => decimal.Round(l.Rate!.Value * l.Quantity, 2, MidpointRounding.AwayFromZero)) : null));
        }

        return TypedResults.Ok(list);
    }

    /// <summary>
    /// After the dealer's Submit (or when the search found it already there): the portal's order number goes on our
    /// order, which moves to Sent, via the portal. Sent again with the same number, nothing changes.
    /// </summary>
    internal static async Task<IResult> PlacedAsync(Guid supplierId, Guid orderId, PortalOrderPlacedRequest r, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var no = r.OrderNo?.Trim();
        if (no is not { Length: >= 1 and <= 40 })
        {
            return Invalid("OrderNo", "The portal's order number is needed.");
        }

        var order = await db.PurchaseOrders.SingleOrDefaultAsync(o => o.Id == orderId && o.SupplierId == supplierId, ct);
        if (order is null)
        {
            return TypedResults.NotFound();
        }

        if (order.PortalOrderNo is { } had)
        {
            return had == no ? TypedResults.NoContent() : TypedResults.Conflict(new { message = "This order already has a portal order number." });
        }

        order.PortalOrderNo = no;
        order.PortalSendAt ??= clock.GetUtcNow();
        if (order.Stage < OrderStage.Sent)
        {
            order.Stage = OrderStage.Sent;
        }

        if (order.SentAt is null)
        {
            (order.SentAt, order.SentVia) = (clock.GetUtcNow(), ContactChannel.Portal);
        }

        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }

    /// <summary>Open orders placed in the portal whose status wasn't read in the last day, oldest look first.</summary>
    internal static async Task<IResult> StatusDueAsync(Guid supplierId, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var since = clock.GetUtcNow() - CheckEvery;
        var orders = await db.PurchaseOrders.AsNoTracking()
            .Where(o => o.SupplierId == supplierId && o.Status == PurchaseOrderStatus.Open && o.PortalOrderNo != null && (o.PortalCheckedAt == null || o.PortalCheckedAt < since))
            .OrderBy(o => o.PortalCheckedAt).ThenBy(o => o.Number).Take(50).ToListAsync(ct);
        return TypedResults.Ok(orders.Select(o => new PortalStatusDueDto(o.Id, PoNo(o.Number), IndiaTime.DayOf(o.CreatedAt), o.PortalOrderNo!)).ToList());
    }

    /// <summary>
    /// What the portal shows for an order, mapped to our stages. Under transit → Dispatched, with the lorry noted once
    /// (by its LR number). Delivered → Dispatched too; the person still receives the goods against the order, so stock
    /// and the company's account stay right. Cancelled → shown to the owner to look at; our order is not cancelled.
    /// Not received → stays Sent.
    /// </summary>
    internal static async Task<IResult> StatusAsync(Guid supplierId, Guid orderId, PortalStatusRequest r, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (r.Status is not { } status || !Statuses.Contains(status) || r.Transporter is { Length: > 80 } || r.LrNo is { Length: > 40 } || r.VehicleNo is { Length: > 20 })
        {
            return Invalid("Status", "The order status is not one the helper knows.");
        }

        var order = await db.PurchaseOrders.SingleOrDefaultAsync(o => o.Id == orderId && o.SupplierId == supplierId && o.PortalOrderNo != null, ct);
        if (order is null)
        {
            return TypedResults.NotFound();
        }

        (order.PortalStatus, order.PortalCheckedAt) = (status, clock.GetUtcNow());
        var moving = status is PartInTransit or FullInTransit or PartDelivered or Fulfilled;
        if (order.Status == PurchaseOrderStatus.Open && moving && order.Stage < OrderStage.Dispatched)
        {
            order.Stage = OrderStage.Dispatched;
        }

        static string? Clean(string? text) => string.IsNullOrWhiteSpace(text) ? null : text.Trim();
        var (lr, transporter) = (Clean(r.LrNo), Clean(r.Transporter));
        if (order.Status == PurchaseOrderStatus.Open && moving && (lr is not null || transporter is not null)
            && !await db.OrderShipments.AnyAsync(s => s.OrderId == order.Id && (lr == null ? s.LrNo == null && s.Transporter == transporter : s.LrNo == lr), ct))
        {
            db.OrderShipments.Add(new OrderShipment
            {
                OrderId = order.Id, DispatchedOn = IndiaTime.Today(clock), Transporter = transporter, LrNo = lr, VehicleNo = Clean(r.VehicleNo)?.ToUpperInvariant(),
                CreatedByUserId = Guid.Empty,
            });
        }

        await db.SaveChangesAsync(ct);
        return TypedResults.NoContent();
    }
}
