using System.Security.Claims;
using System.Text.Json;
using GroceryKhata.Api.Billing;
using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// A delivery challan: goods sent to a contractor's site before the invoice. Stock leaves the shelf now; nothing goes
/// on the khata (and nothing counts as a sale) until challans are made into one invoice. Kept apart from bills so
/// reports never count the same cement twice.
/// </summary>
public sealed class Challan : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid CustomerId { get; set; }

    public DateTimeOffset OccurredAt { get; set; }

    /// <summary>The lines (JSON): product, name, quantity, unit, rate.</summary>
    public required string Lines { get; set; }

    public decimal Total { get; set; }

    public string? Site { get; set; }

    public string? VehicleNumber { get; set; }

    /// <summary>The state the goods went to (two-digit GST code), when it isn't the shop's own. The invoice made from it keeps it.</summary>
    public string? PlaceOfSupply { get; set; }

    /// <summary>The invoice these goods were billed on. Null: still open.</summary>
    public Guid? InvoiceId { get; set; }

    /// <summary>The estimate (quotation) this delivery is part of, so the estimate shows what has gone and what is left.</summary>
    public Guid? EstimateId { get; set; }

    /// <summary>The customer order it delivers (BUSY: challan from a pending order). Its quantities count as delivered on the order.</summary>
    public Guid? SaleOrderId { get; set; }

    /// <summary>
    /// What has been billed or has come back, line by line (JSON list of <see cref="ChallanSettlement"/>). A line's
    /// quantity less these is what is still out at the site and unbilled.
    /// </summary>
    public string Settled { get; set; } = "[]";

    /// <summary>When nothing was left to bill or bring back. Null: still open (pending, or partly billed).</summary>
    public DateTimeOffset? ClosedAt { get; set; }

    public Guid CreatedByUserId { get; set; }
}

/// <summary>A painter who brings customers to a paint shop, paid a commission on what they bring.</summary>
public sealed class Painter : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public required string Name { get; set; }

    public string? Phone { get; set; }

    public decimal CommissionPercent { get; set; }

    /// <summary>What kind of influencer: one of <see cref="TradeEndpoints.InfluencerKinds"/> (painter, plumber, electrician, mason, carpenter).</summary>
    public string Kind { get; set; } = "painter";
}

/// <summary>Commission handed to a painter (or electrician, carpenter): what was earned less these is still owed.</summary>
public sealed class PainterPayout : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid PainterId { get; set; }

    public decimal Amount { get; set; }

    /// <summary>Set for company tokens cashed at the counter (Asian Paints, Ashirvad…): the company pays it back, so it
    /// is not commission and doesn't lower what the shop owes the influencer.</summary>
    public string? TokenBrand { get; set; }

    public int? TokenCount { get; set; }

    public DateOnly PaidOn { get; set; }

    public PaymentMode Mode { get; set; }

    public string? Note { get; set; }

    public Guid CreatedByUserId { get; set; }
}

public sealed record PainterPayoutRequest(Guid Id, decimal Amount, PaymentMode? Mode, string? Note, string? TokenBrand = null, int? TokenCount = null);

public sealed record PainterPayoutDto(Guid Id, decimal Amount, DateOnly PaidOn, PaymentMode Mode, string? Note, string? TokenBrand = null, int? TokenCount = null)
{
    public static PainterPayoutDto From(PainterPayout x) => new(x.Id, x.Amount, x.PaidOn, x.Mode, x.Note, x.TokenBrand, x.TokenCount);
}

/// <summary>Company tokens cashed for influencers in a month, by brand: what to claim back from each company.</summary>
public sealed record TokenClaimRow(string Brand, int Tokens, decimal Amount, int Payouts);

/// <summary>A tinted tin a customer bought before: the base tin, the shade code and the rate, for "repeat last shade".</summary>
public sealed record ShadeHistoryDto(Guid ProductId, string Name, string Shade, decimal UnitPrice, decimal Quantity, DateTimeOffset BoughtAt);

public sealed record ChallanRequest(Guid Id, Guid CustomerId, IReadOnlyList<BillLineRequest>? Lines, string? Site, string? VehicleNumber, DateTimeOffset? OccurredAt, string? PlaceOfSupply = null, Guid? EstimateId = null, Guid? SaleOrderId = null);

/// <summary>
/// <see cref="Left"/>: each line's quantity still out and unbilled. <see cref="Status"/>: pending (nothing billed yet),
/// partly (some billed or back, some left) or cleared.
/// </summary>
public sealed record ChallanDto(
    Guid Id, Guid CustomerId, DateTimeOffset OccurredAt, IReadOnlyList<BillLineDto> Lines, decimal Total, string? Site, string? VehicleNumber, Guid? InvoiceId, string? PlaceOfSupply = null,
    IReadOnlyList<decimal>? Left = null, string Status = "pending", decimal LeftAmount = 0, IReadOnlyList<ChallanSettlement>? Settled = null);

/// <summary>Part of a challan billed (<see cref="Kind"/> "bill", <see cref="RefId"/> the bill) or brought back ("back").</summary>
public sealed record ChallanSettlement(string Kind, Guid RefId, DateTimeOffset At, IReadOnlyList<decimal> Quantities);

/// <summary>One line of one challan, and how much of it to bill or bring back.</summary>
public sealed record ChallanPick(Guid ChallanId, int Index, decimal Quantity);

/// <summary>
/// Make open challans into one invoice (the bill that goes on the khata). <see cref="Lines"/>: bill only these
/// quantities (the rest stays open); null bills everything still left on the chosen challans.
/// </summary>
public sealed record InvoiceChallansRequest(Guid Id, IReadOnlyList<Guid>? ChallanIds, decimal PaidAmount, PaymentMode? PaymentMode, IReadOnlyList<ChallanPick>? Lines = null);

/// <summary>Goods on a challan that the site didn't take: they come back on the shelf. <see cref="Lines"/> null: all that is left.</summary>
public sealed record ChallanBackRequest(Guid Id, IReadOnlyList<ChallanPick>? Lines, string? Note = null);

public sealed record CreditLimitRequest(decimal? CreditLimit, string? Mode = null);

public sealed record CreditDaysRequest(int? CreditDays);

public sealed record CustomerGstinRequest(string? Gstin);

public sealed record CustomerAddressRequest(string? Address);

public sealed record CustomerDetailsRequest(string? Name, string? Phone);

public sealed record CustomerStateRequest(string? State);

public sealed record PriceGroupRequest(string? PriceGroup);

public sealed record CustomerDiscountRequest(decimal? DiscountPercent);

/// <summary>
/// A party's own rate for one item (Marg's party-wise rate): the bill offers it for this customer, and a helper may
/// bill at it. One per customer and item.
/// </summary>
public sealed class CustomerItemRate : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid CustomerId { get; set; }

    public Guid ProductId { get; set; }

    public decimal Rate { get; set; }
}

/// <summary><see cref="Rate"/> null or 0 removes the item's rate for this customer.</summary>
public sealed record CustomerItemRateRequest(Guid ProductId, decimal? Rate);

public sealed record CustomerItemRateDto(Guid ProductId, string Name, decimal Rate, decimal? ListPrice);

/// <summary>
/// A party's discount on one brand (Marg's company-wise party discount: 12% off Supreme for this contractor). On the
/// bill it takes the place of their general discount for that brand's items, and a helper may bill at it.
/// </summary>
public sealed class CustomerBrandDiscount : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public Guid CustomerId { get; set; }

    /// <summary>As typed; matched to the item's brand (<see cref="Catalogue.Product.Manufacturer"/>) ignoring case.</summary>
    public required string Brand { get; set; }

    public decimal Percent { get; set; }
}

/// <summary><see cref="Percent"/> null or 0 removes the brand's discount for this customer.</summary>
public sealed record CustomerBrandDiscountDto(string Brand, decimal? Percent);

public sealed record CustomerRouteRequest(string? Route);

/// <summary>What a bill needs to know about its customer: where the tax goes, and whether the bill has an address.</summary>
public sealed record CustomerBillDetails(string? Gstin, string? Address, string? State, DateTimeOffset? LastBillAt = null, int Bills = 0);

/// <summary>What a contractor's khata adds up to at one site.</summary>
public sealed record SiteTotal(string Site, int Bills, decimal Billed, int OpenChallans);

public sealed record PainterRequest(Guid Id, string? Name, string? Phone, decimal CommissionPercent, string? Kind = null);

public sealed record PainterDto(Guid Id, string Name, string? Phone, decimal CommissionPercent, string Kind = "painter");

/// <summary>One painter's month: bills tagged to them, the paint sold on them, and the commission due.</summary>
public sealed record PainterCommission(Guid PainterId, string Name, string? Phone, decimal CommissionPercent, int Bills, decimal Sales, decimal Commission,
    decimal EarnedAllTime = 0, decimal PaidAllTime = 0, decimal Due = 0, IReadOnlyList<PainterPayoutDto>? Payouts = null, string Kind = "painter", decimal TokensPaidAllTime = 0);

/// <summary>
/// The extra features other trades need: delivery challans, site-wise totals and credit limits for contractors
/// (building material), and painters with their commission (paint).
/// </summary>
public static class TradeEndpoints
{
    public static IEndpointRouteBuilder MapTrades(this IEndpointRouteBuilder app)
    {
        var shop = app.MapGroup("/api/v1").WithTags("Trades").RequireAuthorization(AppPolicies.ShopMember);
        // Challans, sites and painters are trade features (Pro); the plan check runs on every call.
        shop.MapGet("/challans", ListChallansAsync).RequireFeature(Billing.Features.Trade);
        shop.MapPost("/challans", AddChallanAsync).RequireFeature(Billing.Features.Trade);
        shop.MapPost("/challans/invoice", InvoiceAsync).RequireFeature(Billing.Features.Trade);
        shop.MapPost("/challans/{id:guid}/back", BackAsync).RequireFeature(Billing.Features.Trade);
        shop.MapGet("/customers/{id:guid}/sites", SitesAsync);
        shop.MapPut("/customers/{id:guid}/credit-limit", SetLimitAsync).RequireAuthorization(AppPolicies.ShopOwner);
        shop.MapPut("/customers/{id:guid}/credit-days", SetCreditDaysAsync).RequireAuthorization(AppPolicies.ShopOwner);
        shop.MapPut("/customers/{id:guid}", SetDetailsAsync).RequireAuthorization(AppPolicies.ShopOwner);
        shop.MapGet("/customers/{id:guid}/gstin", async (Guid id, AppDbContext db, CancellationToken ct) =>
            Results.Ok(new CustomerGstinRequest(await db.Customers.AsNoTracking().Where(c => c.Id == id).Select(c => c.Gstin).SingleOrDefaultAsync(ct))));
        shop.MapPut("/customers/{id:guid}/gstin", SetGstinAsync).RequireAuthorization(AppPolicies.ShopOwner);
        shop.MapGet("/customers/{id:guid}/address", async (Guid id, AppDbContext db, CancellationToken ct) =>
            Results.Ok(new CustomerAddressRequest(await db.Customers.AsNoTracking().Where(c => c.Id == id).Select(c => c.Address).SingleOrDefaultAsync(ct))));
        shop.MapPut("/customers/{id:guid}/address", SetAddressAsync).RequireAuthorization(AppPolicies.ShopOwner);
        shop.MapGet("/customers/{id:guid}/bill-details", async (Guid id, AppDbContext db, CancellationToken ct) =>
            await db.Customers.AsNoTracking().Where(c => c.Id == id).Select(c => new CustomerBillDetails(c.Gstin, c.Address, c.State,
                db.Bills.Where(b => b.CustomerId == c.Id && b.CancelledAt == null).Max(b => (DateTimeOffset?)b.OccurredAt), db.Bills.Count(b => b.CustomerId == c.Id && b.CancelledAt == null))).SingleOrDefaultAsync(ct) is { } details
                ? Results.Ok(details) : Results.NotFound());
        shop.MapPut("/customers/{id:guid}/state", SetStateAsync).RequireAuthorization(AppPolicies.ShopOwner);
        shop.MapPut("/customers/{id:guid}/price-group", SetPriceGroupAsync).RequireAuthorization(AppPolicies.ShopOwner);
        shop.MapPut("/customers/{id:guid}/discount", SetCustomerDiscountAsync).RequireAuthorization(AppPolicies.ShopOwner);
        shop.MapPut("/customers/{id:guid}/route", SetCustomerRouteAsync).RequireAuthorization(AppPolicies.ShopOwner);
        // Anyone billing needs to see the party's rates; only the owner sets them.
        shop.MapGet("/customers/{id:guid}/rates", CustomerRatesAsync);
        shop.MapPut("/customers/{id:guid}/rates", SetCustomerRateAsync).RequireAuthorization(AppPolicies.ShopOwner);
        shop.MapGet("/customers/{id:guid}/brand-discounts", BrandDiscountsAsync);
        shop.MapPut("/customers/{id:guid}/brand-discounts", SetBrandDiscountAsync).RequireAuthorization(AppPolicies.ShopOwner);
        shop.MapGet("/painters", (AppDbContext db, CancellationToken ct) =>
            db.Painters.AsNoTracking().OrderBy(p => p.Name).Select(p => new PainterDto(p.Id, p.Name, p.Phone, p.CommissionPercent, p.Kind)).ToListAsync(ct));
        shop.MapPost("/painters", AddPainterAsync).RequireAuthorization(AppPolicies.ShopOwner).RequireFeature(Billing.Features.Trade);
        shop.MapGet("/painters/commission", CommissionAsync).RequireAuthorization(AppPolicies.ShopOwner);
        shop.MapGet("/painters/tokens", TokensAsync).RequireAuthorization(AppPolicies.ShopOwner);
        shop.MapPost("/painters/{id:guid}/payouts", PayPainterAsync).RequireAuthorization(AppPolicies.ShopOwner).RequireFeature(Billing.Features.Trade);
        shop.MapGet("/customers/{id:guid}/shades", ShadesAsync);
        return app;
    }

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    /// <summary>
    /// A customer's challans, or the shop's. <paramref name="status"/>: open (default: pending and partly), pending,
    /// partly, cleared or all. Cleared and all are the last 200.
    /// </summary>
    private static async Task<IReadOnlyList<ChallanDto>> ListChallansAsync(Guid? customerId, string? status, AppDbContext db, CancellationToken ct)
    {
        var query = db.Challans.AsNoTracking().Where(c => customerId == null || c.CustomerId == customerId);
        var list = status is "cleared" or "all"
            ? (await query.Where(c => status == "all" || c.ClosedAt != null).OrderByDescending(c => c.OccurredAt).Take(200).ToListAsync(ct))
            : await query.Where(c => c.ClosedAt == null).OrderBy(c => c.OccurredAt).ToListAsync(ct);
        return list.Select(ToDto).Where(d => status is null or "open" or "all" or "cleared" || d.Status == status).ToList();
    }

    private static async Task<IResult> AddChallanAsync(ChallanRequest request, ClaimsPrincipal user, AppDbContext db, ITenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        if (await db.Challans.AsNoTracking().SingleOrDefaultAsync(c => c.Id == request.Id, ct) is { } existing)
        {
            return TypedResults.Ok(ToDto(existing));
        }

        var errors = new Dictionary<string, string[]>();
        if (request.Id == Guid.Empty)
        {
            errors["Id"] = ["The app must send an ID for every new record."];
        }

        if (request.Lines is not { Count: > 0 and <= 200 } lines
            || lines.Any(l => !Money.IsValidQuantity(l.Quantity) || l.UnitPrice < 0 || decimal.Round(l.UnitPrice, 2) != l.UnitPrice))
        {
            errors["Lines"] = ["Add between 1 and 200 items with a quantity and rate."];
        }

        if (request.Site?.Length > 80 || request.VehicleNumber?.Length > 15)
        {
            errors["Site"] = ["Keep the site and vehicle number short."];
        }

        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        if (!await db.Customers.AnyAsync(c => c.Id == request.CustomerId, ct))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["CustomerId"] = ["A challan goes to a customer: choose one."] });
        }

        var productIds = request.Lines!.Where(l => l.ProductId is not null).Select(l => l.ProductId!.Value).Distinct().ToList();
        var products = await db.Products.AsNoTracking().Where(p => productIds.Contains(p.Id)).ToDictionaryAsync(p => p.Id, ct);
        if (productIds.Any(id => !products.ContainsKey(id)))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Lines"] = ["Product not found."] });
        }

        // Anything the invoice would refuse is stopped here, before the goods leave: a challan can't be taken back.
        var isOwner = LedgerEndpoints.IsOwner(user);
        var maxDiscount = isOwner ? 100m : await db.Shops.Where(s => s.Id == tenant.ShopId).Select(s => s.StaffMaxDiscountPercent).SingleAsync(ct);
        foreach (var line in request.Lines!.Where(l => l.ProductId is not null))
        {
            var product = products[line.ProductId!.Value];
            var problem = product.TracksSerials || product.Schedule is DrugSchedule.H or DrugSchedule.H1 or DrugSchedule.X
                ? $"{product.Name} needs a serial number or prescription: make a bill for it, not a challan."
                : product.Mrp is > 0 && line.UnitPrice > product.Mrp ? $"{product.Name} has MRP ₹{Money.Rs(product.Mrp)}: the price can't be above it."
                : isOwner ? null : LedgerService.DiscountProblem(product.Name, product, line.UnitPrice, maxDiscount);
            if (problem is not null)
            {
                return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Lines"] = [problem] });
            }
        }

        if (!isOwner && request.OccurredAt < clock.GetUtcNow() - LedgerService.HelperBackdateLimit)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["OccurredAt"] = ["Only the owner can enter something older than 7 days. Ask the owner to add it."] });
        }

        var dtoLines = request.Lines!.Select(l =>
        {
            var product = l.ProductId is { } id ? products[id] : null;
            var name = string.IsNullOrWhiteSpace(l.Name) ? product?.Name ?? "Item" : l.Name.Trim()[..Math.Min(l.Name.Trim().Length, 120)];
            return new BillLineDto(l.ProductId, name, l.Quantity, l.Unit ?? product?.Unit ?? Unit.Piece, l.UnitPrice, Money.LineAmount(l.Quantity, l.UnitPrice, l.Unit ?? product?.Unit),
                product?.GstRate, product?.HsnCode);
        }).ToList();

        // Delivered against an estimate: it must be this customer's open estimate, and no line may send more than is left.
        if (request.EstimateId is { } estimateId)
        {
            var estimate = await db.Estimates.AsNoTracking().SingleOrDefaultAsync(e => e.Id == estimateId, ct);
            if (estimate is null || estimate.CancelledAt is not null || estimate.BillId is not null || estimate.CustomerId != request.CustomerId)
            {
                return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["EstimateId"] = ["That estimate isn't open for this customer."] });
            }

            var left = await Estimates.LeftToDeliverAsync(db, estimate, ct);
            foreach (var line in dtoLines)
            {
                var key = Estimates.Key(line.ProductId, line.Name);
                if (!left.TryGetValue(key, out var room) || line.Quantity > room)
                {
                    return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Lines"] = [$"{line.Name}: only {Math.Max(0, left.GetValueOrDefault(key)):0.###} left to deliver on this estimate."] });
                }

                left[key] = room - line.Quantity;
            }
        }

        // Delivered against an order: this customer's open order, and not more than it still has to go (so not a second challan by mistake).
        if (request.SaleOrderId is { } orderId)
        {
            var order = await db.SaleOrders.SingleOrDefaultAsync(o => o.Id == orderId, ct);
            if (order is null || order.CancelledAt is not null || order.ClosedAt is not null || order.CustomerId != request.CustomerId)
            {
                return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["SaleOrderId"] = ["That order isn't open for this customer."] });
            }

            if (SaleOrders.Move(order, dtoLines.Select(l => (l.ProductId, l.Name, l.Quantity))) is { } wrong)
            {
                return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Lines"] = [wrong] });
            }
        }

        var now = clock.GetUtcNow();
        var challan = new Challan
        {
            EstimateId = request.EstimateId,
            SaleOrderId = request.SaleOrderId,
            Id = request.Id,
            CustomerId = request.CustomerId,
            OccurredAt = request.OccurredAt is { } at && at <= now ? at.ToUniversalTime() : now,
            Lines = JsonSerializer.Serialize(dtoLines, Json),
            Total = dtoLines.Sum(l => l.Amount),
            Site = string.IsNullOrWhiteSpace(request.Site) ? null : request.Site.Trim(),
            VehicleNumber = string.IsNullOrWhiteSpace(request.VehicleNumber) ? null : request.VehicleNumber.Trim().ToUpperInvariant().Replace(" ", ""),
            PlaceOfSupply = request.PlaceOfSupply?.Trim() is { Length: 2 } state && GstExport.States.ContainsKey(state) ? state : null,
            CreatedByUserId = user.UserId()!.Value,
        };

        // The goods leave now: one sale movement per product, and the shelf count, in the same transaction.
        var sold = dtoLines.Where(l => l.ProductId is not null).GroupBy(l => l.ProductId!.Value).Select(g => (Id: g.Key, Qty: g.Sum(l => l.Quantity))).OrderBy(x => x.Id).ToList();
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        db.Challans.Add(challan);
        foreach (var (productId, quantity) in sold)
        {
            db.StockMovements.Add(new StockMovement
            {
                RefType = "challan", RefId = challan.Id, ProductId = productId, Kind = StockMovementKind.Sale, Quantity = -quantity, OccurredAt = challan.OccurredAt,
                CreatedByUserId = challan.CreatedByUserId, Note = "Delivery challan",
            });
        }

        await db.SaveChangesAsync(ct);
        if (sold.Count > 0)
        {
            var ids = sold.Select(x => x.Id).ToArray();
            var quantities = sold.Select(x => x.Qty).ToArray();
            await db.Database.ExecuteSqlAsync(
                $"UPDATE products AS p SET stock = p.stock - v.q FROM unnest({ids}, {quantities}) AS v(id, q) WHERE p.id = v.id", ct);
        }

        await transaction.CommitAsync(ct);
        return TypedResults.Created($"/api/v1/challans/{challan.Id}", ToDto(challan));
    }

    /// <summary>
    /// One invoice from a customer's open challans: the lines are copied, the total goes on the khata like any bill,
    /// and the stock isn't moved again. Safe to repeat (the invoice's ID).
    /// </summary>
    private static async Task<IResult> InvoiceAsync(InvoiceChallansRequest request, ClaimsPrincipal user, AppDbContext db, LedgerService ledger, CancellationToken ct)
    {
        var challans = request.ChallanIds is { Count: > 0 and <= 100 } ids
            ? await db.Challans.AsNoTracking().Where(c => ids.Contains(c.Id)).OrderBy(c => c.OccurredAt).ToListAsync(ct)
            : [];
        if (challans.Count == 0 || challans.Count != request.ChallanIds!.Distinct().Count())
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["ChallanIds"] = ["Choose the challans to bill."] });
        }

        if (challans.Select(c => c.CustomerId).Distinct().Count() > 1)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["ChallanIds"] = ["An invoice is for one customer: pick challans of one customer."] });
        }

        // Asked again with the same invoice ID: it was made, so answer as before.
        if (await db.Bills.AsNoTracking().AnyAsync(b => b.Id == request.Id, ct))
        {
            return TypedResults.Ok(new { request.Id });
        }

        if (challans.Any(c => c.ClosedAt is not null))
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "Some of these challans are already billed.");
        }

        if (Take(challans, request.Lines) is not { } take)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Lines"] = ["Bill at most what is left on each challan line, and something more than nothing."] });
        }

        var challanLines = challans.SelectMany(c => Lines(c).Select((l, i) => (Line: l, Qty: take[c.Id][i]))).Where(x => x.Qty > 0)
            .Select(x => x.Line with { Quantity = x.Qty, Amount = Money.LineAmount(x.Qty, x.Line.UnitPrice, x.Line.Unit) }).ToList();
        var lines = challanLines.Select(l => new BillLineRequest(l.ProductId, l.Name, l.Quantity, l.Unit, l.UnitPrice)).ToList();
        var sites = challans.Select(c => c.Site).Distinct().ToList();
        // The vehicle and the state the goods went to carry onto the invoice when every challan agrees.
        var vehicles = challans.Select(c => c.VehicleNumber).Distinct().ToList();
        var states = challans.Select(c => c.PlaceOfSupply).Distinct().ToList();
        var challanIds = challans.Select(c => c.Id).ToList();
        var result = await ledger.CreateBillAsync(
            new BillRequest(request.Id, challans[0].CustomerId, lines, request.PaidAmount, request.PaymentMode, null, sites.Count == 1 ? sites[0] : null,
                vehicles.Count == 1 ? vehicles[0] : null, PlaceOfSupply: states.Count == 1 ? states[0] : null),
            user.UserId()!.Value, ct, stockAlreadyOut: true, taxSnapshot: challanLines.Select(l => (l.GstRate, l.HsnCode)).ToList(),
            // In the bill's transaction, with the challans locked: of two invoices at once, the second finds the quantities
            // gone and its bill is undone.
            beforeCommit: () => SettleAsync(db, "bill", request.Id, take, ct));
        return result.ToHttp($"/api/v1/bills/{request.Id}");
    }

    /// <summary>
    /// Goods on a challan that the site didn't take come back on the shelf (BUSY's challan reversal). Only what is still
    /// left can come back, never what was billed; the khata doesn't move. Safe to repeat (the request's ID).
    /// </summary>
    private static async Task<IResult> BackAsync(Guid id, ChallanBackRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var challan = await db.Challans.AsNoTracking().SingleOrDefaultAsync(c => c.Id == id, ct);
        if (challan is null)
        {
            return TypedResults.NotFound();
        }

        if (Settlements(challan).Any(s => s.RefId == request.Id))
        {
            return TypedResults.Ok(ToDto(challan));
        }

        if (challan.ClosedAt is not null)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: "Nothing is left on this challan to bring back.");
        }

        if (request.Lines?.Any(l => l.ChallanId != id) == true || Take([challan], request.Lines) is not { } take)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Lines"] = ["Bring back at most what is left on each line, and something more than nothing."] });
        }

        var back = Lines(challan).Select((l, i) => (l.ProductId, Qty: take[id][i])).Where(x => x.ProductId is not null && x.Qty > 0)
            .GroupBy(x => x.ProductId!.Value).Select(g => (Id: g.Key, Qty: g.Sum(x => x.Qty))).OrderBy(x => x.Id).ToList();
        var now = clock.GetUtcNow();
        await using var transaction = await db.Database.BeginTransactionAsync(ct);
        if (await SettleAsync(db, "back", request.Id, take, ct) is { } problem)
        {
            return TypedResults.Problem(statusCode: StatusCodes.Status409Conflict, title: problem);
        }

        // What came back is still to go on its order.
        if (challan.SaleOrderId is { } fromOrder && await db.SaleOrders.SingleOrDefaultAsync(o => o.Id == fromOrder, ct) is { } order)
        {
            SaleOrders.Move(order, Lines(challan).Select((l, i) => (l.ProductId, l.Name, take[id][i])).Where(x => x.Item3 > 0), back: true);
        }

        foreach (var (productId, quantity) in back)
        {
            db.StockMovements.Add(new StockMovement
            {
                RefType = "challan-back", RefId = request.Id, ProductId = productId, Kind = StockMovementKind.Sale, Quantity = quantity, OccurredAt = now,
                CreatedByUserId = user.UserId()!.Value, Note = string.IsNullOrWhiteSpace(request.Note) ? "Came back on a challan" : request.Note.Trim()[..Math.Min(request.Note.Trim().Length, 120)],
            });
        }

        await db.SaveChangesAsync(ct);
        if (back.Count > 0)
        {
            var ids = back.Select(x => x.Id).ToArray();
            var quantities = back.Select(x => x.Qty).ToArray();
            await db.Database.ExecuteSqlAsync($"UPDATE products AS p SET stock = p.stock + v.q FROM unnest({ids}, {quantities}) AS v(id, q) WHERE p.id = v.id", ct);
        }

        await transaction.CommitAsync(ct);
        return TypedResults.Ok(ToDto(await db.Challans.AsNoTracking().SingleAsync(c => c.Id == id, ct)));
    }

    internal static List<BillLineDto> Lines(Challan c) => JsonSerializer.Deserialize<List<BillLineDto>>(c.Lines, Json) ?? [];

    internal static List<ChallanSettlement> Settlements(Challan c) => JsonSerializer.Deserialize<List<ChallanSettlement>>(c.Settled, Json) ?? [];

    /// <summary>Each line's quantity still out: none once closed, else the quantity less everything billed or back.</summary>
    internal static decimal[] Left(Challan c)
    {
        var lines = Lines(c);
        if (c.ClosedAt is not null)
        {
            return new decimal[lines.Count];
        }

        var done = Settlements(c);
        return lines.Select((l, i) => l.Quantity - done.Sum(s => i < s.Quantities.Count ? s.Quantities[i] : 0)).ToArray();
    }

    /// <summary>
    /// The quantity to take from each line of each challan: everything left when no lines are named, else just those.
    /// Null when a pick is for another challan, a missing line, more than is left, or nothing at all.
    /// </summary>
    private static Dictionary<Guid, decimal[]>? Take(IReadOnlyList<Challan> challans, IReadOnlyList<ChallanPick>? picks)
    {
        var left = challans.ToDictionary(c => c.Id, Left);
        if (picks is null)
        {
            return left.Values.Sum(l => l.Sum()) > 0 ? left : null;
        }

        var take = challans.ToDictionary(c => c.Id, c => new decimal[left[c.Id].Length]);
        foreach (var pick in picks)
        {
            if (!take.TryGetValue(pick.ChallanId, out var row) || pick.Index < 0 || pick.Index >= row.Length || pick.Quantity < 0 || !Money.IsValidQuantity(pick.Quantity) && pick.Quantity != 0)
            {
                return null;
            }

            row[pick.Index] += pick.Quantity;
            if (row[pick.Index] > left[pick.ChallanId][pick.Index])
            {
                return null;
            }
        }

        return take.Values.Sum(r => r.Sum()) > 0 ? take : null;
    }

    /// <summary>
    /// Records a bill or a return against challans, with them locked: the quantities must still be left. A challan with
    /// nothing left is closed (and keeps the bill that closed it). Returns why not, or null.
    /// </summary>
    private static async Task<string?> SettleAsync(AppDbContext db, string kind, Guid refId, Dictionary<Guid, decimal[]> take, CancellationToken ct)
    {
        var ids = take.Keys.ToArray();
        await db.Database.ExecuteSqlAsync($"SELECT 1 FROM challans WHERE id = ANY({ids}) FOR UPDATE", ct);
        var now = DateTimeOffset.UtcNow;
        foreach (var challan in await db.Challans.AsNoTracking().Where(c => ids.Contains(c.Id)).ToListAsync(ct))
        {
            var left = Left(challan);
            var quantities = take[challan.Id];
            if (quantities.Sum() == 0)
            {
                continue;
            }

            if (quantities.Where((q, i) => q > left[i]).Any())
            {
                return "Some of these challans are already billed.";
            }

            var settled = Settlements(challan);
            settled.Add(new ChallanSettlement(kind, refId, now, quantities));
            var closed = left.Select((q, i) => q - quantities[i]).All(q => q <= 0);
            var json = JsonSerializer.Serialize(settled, Json);
            await db.Challans.Where(c => c.Id == challan.Id).ExecuteUpdateAsync(s => s
                .SetProperty(c => c.Settled, json)
                .SetProperty(c => c.ClosedAt, closed ? now : (DateTimeOffset?)null)
                .SetProperty(c => c.InvoiceId, closed && kind == "bill" ? refId : challan.InvoiceId), ct);
        }

        return null;
    }

    /// <summary>A bill was cancelled: what it billed is open on its challans again.</summary>
    internal static async Task UnbillAsync(AppDbContext db, Guid billId, CancellationToken ct)
    {
        var mark = billId.ToString();
        foreach (var challan in await db.Challans.Where(c => c.InvoiceId == billId || c.Settled.Contains(mark)).ToListAsync(ct))
        {
            challan.Settled = JsonSerializer.Serialize(Settlements(challan).Where(s => s.RefId != billId).ToList(), Json);
            challan.ClosedAt = null;
            challan.InvoiceId = challan.InvoiceId == billId ? null : challan.InvoiceId;
        }

        await db.SaveChangesAsync(ct);
    }

    /// <summary>A contractor's khata by site: what was billed at each, and challans still to bill there.</summary>
    private static async Task<IReadOnlyList<SiteTotal>> SitesAsync(Guid id, AppDbContext db, CancellationToken ct)
    {
        var billed = await db.Bills.AsNoTracking().Where(b => b.CustomerId == id && b.CancelledAt == null)
            .GroupBy(b => b.Site ?? "")
            .Select(g => new { Site = g.Key, Bills = g.Count(), Billed = g.Sum(b => b.Total) })
            .ToListAsync(ct);
        var open = await db.Challans.AsNoTracking().Where(c => c.CustomerId == id && c.ClosedAt == null)
            .GroupBy(c => c.Site ?? "").Select(g => new { Site = g.Key, Count = g.Count() }).ToListAsync(ct);
        return billed.Select(b => b.Site).Union(open.Select(o => o.Site))
            .Select(site => new SiteTotal(site, billed.FirstOrDefault(b => b.Site == site)?.Bills ?? 0, billed.FirstOrDefault(b => b.Site == site)?.Billed ?? 0,
                open.FirstOrDefault(o => o.Site == site)?.Count ?? 0))
            .OrderBy(s => s.Site == "" ? 1 : 0).ThenBy(s => s.Site).ToList();
    }

    private static async Task<IResult> SetLimitAsync(Guid id, CreditLimitRequest request, AppDbContext db, CancellationToken ct)
    {
        if (request.CreditLimit is < 0 || request.CreditLimit > Money.MaxAmount)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["CreditLimit"] = ["Enter a limit in rupees, or leave it empty for none."] });
        }

        var customer = await db.Customers.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (customer is null)
        {
            return TypedResults.NotFound();
        }

        if (request.Mode is not (null or "staff" or "block" or "warn"))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Mode"] = ["Choose what a bill past the limit does: stop helpers, stop everyone, or only warn."] });
        }

        customer.CreditLimit = request.CreditLimit is > 0 ? request.CreditLimit : null;
        customer.CreditLimitMode = request.Mode ?? customer.CreditLimitMode;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new CustomerDto(customer.Id, customer.Name, customer.Phone, customer.Balance, customer.CreditLimit, CreditLimitMode: customer.CreditLimitMode));
    }

    /// <summary>How many days the customer has to pay (1 to 365); null or 0 clears it.</summary>
    private static async Task<IResult> SetCreditDaysAsync(Guid id, CreditDaysRequest request, AppDbContext db, CancellationToken ct)
    {
        if (request.CreditDays is < 0 or > 365)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["CreditDays"] = ["Enter 1 to 365 days, or leave it empty for none."] });
        }

        var customer = await db.Customers.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (customer is null)
        {
            return TypedResults.NotFound();
        }

        customer.CreditDays = request.CreditDays is > 0 ? request.CreditDays : null;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new CustomerDto(customer.Id, customer.Name, customer.Phone, customer.Balance, customer.CreditLimit, customer.NameLater, customer.CreditDays));
    }

    /// <summary>A business customer's GSTIN, for their tax invoices. Empty clears it.</summary>
    private static async Task<IResult> SetGstinAsync(Guid id, CustomerGstinRequest request, AppDbContext db, CancellationToken ct)
    {
        var gstin = string.IsNullOrWhiteSpace(request.Gstin) ? null : request.Gstin.Trim().ToUpperInvariant();
        if (gstin is not null && !GstExport.IsValidGstin(gstin))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Gstin"] = ["This GSTIN isn't valid: check each letter and digit (the last one is a check digit)."] });
        }

        var customer = await db.Customers.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (customer is null)
        {
            return TypedResults.NotFound();
        }

        customer.Gstin = gstin;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(request with { Gstin = gstin });
    }

    /// <summary>
    /// Puts right a customer's name or phone. A new number is a new person as far as the khata can tell: the old link
    /// stops and they must confirm again, so a wrong number that once had access keeps none. Both changes are audited.
    /// </summary>
    private static async Task<IResult> SetDetailsAsync(Guid id, CustomerDetailsRequest request, AppDbContext db, CancellationToken ct)
    {
        var errors = new Dictionary<string, string[]>();
        var name = request.Name?.Trim();
        if (string.IsNullOrEmpty(name) || name.Length > 120)
        {
            errors[nameof(request.Name)] = ["Enter the customer's name."];
        }

        var phone = PhoneNumber.Normalize(request.Phone);
        if (!string.IsNullOrWhiteSpace(request.Phone) && phone is null)
        {
            errors[nameof(request.Phone)] = ["Enter a valid mobile number, or leave it empty."];
        }

        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var customer = await db.Customers.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (customer is null)
        {
            return TypedResults.NotFound();
        }

        if (customer.Phone != phone)
        {
            (customer.Phone, customer.PhoneConfirmedAt, customer.ConfirmCodeHash, customer.ConfirmCodeAt, customer.ConfirmCodeTries) = (phone, null, null, null, 0);
            (customer.KhataToken, customer.KhataTokenAt) = (null, null);
            // The agreement was for the old number.
            customer.ReminderConsentAt = null;
        }

        // Named at last: no longer a "name later" khata.
        if (customer.Name != name || phone is not null)
        {
            customer.NameLater = false;
        }

        customer.Name = name!;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new CustomerDto(customer.Id, customer.Name, customer.Phone, customer.Balance, customer.CreditLimit, customer.NameLater));
    }

    /// <summary>The state a customer lives in, by its GST code. Empty clears it.</summary>
    /// <summary>Retail (empty), contractor or dealer (a percent off the list price), or rate B or C (the batch's own rate, as in Marg).</summary>
    private static async Task<IResult> SetPriceGroupAsync(Guid id, PriceGroupRequest request, AppDbContext db, CancellationToken ct)
    {
        var group = string.IsNullOrWhiteSpace(request.PriceGroup) || request.PriceGroup == "retail" ? null : request.PriceGroup.Trim().ToLowerInvariant();
        if (group is not (null or "contractor" or "dealer" or "rate_b" or "rate_c"))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["PriceGroup"] = ["Choose retail, contractor, dealer, rate B or rate C."] });
        }

        var customer = await db.Customers.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (customer is null)
        {
            return TypedResults.NotFound();
        }

        customer.PriceGroup = group;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new PriceGroupRequest(group ?? "retail"));
    }

    /// <summary>The customer's own percent off list on every bill (0 or empty clears it, back to their group's).</summary>
    public static async Task<IResult> SetCustomerDiscountAsync(Guid id, CustomerDiscountRequest request, AppDbContext db, CancellationToken ct)
    {
        var percent = request.DiscountPercent is null or 0 ? (decimal?)null : request.DiscountPercent;
        if (percent is < 0 or > 90 || (percent is { } p && decimal.Round(p, 2) != p))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["DiscountPercent"] = ["Discount must be between 0 and 90%, with at most two decimals."] });
        }

        var customer = await db.Customers.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (customer is null)
        {
            return TypedResults.NotFound();
        }

        customer.DiscountPercent = percent;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new CustomerDiscountRequest(percent));
    }

    public static async Task<IReadOnlyList<CustomerItemRateDto>> CustomerRatesAsync(Guid id, AppDbContext db, CancellationToken ct) =>
        await (from r in db.CustomerItemRates.AsNoTracking()
               where r.CustomerId == id
               join p in db.Products.AsNoTracking() on r.ProductId equals p.Id
               orderby p.Name
               select new CustomerItemRateDto(r.ProductId, p.Name, r.Rate, p.SellingPrice)).ToListAsync(ct);

    public static async Task<IResult> SetCustomerRateAsync(Guid id, CustomerItemRateRequest request, AppDbContext db, CancellationToken ct)
    {
        var product = await db.Products.AsNoTracking().Where(p => p.Id == request.ProductId).Select(p => new { p.Mrp }).SingleOrDefaultAsync(ct);
        if (product is null || !await db.Customers.AnyAsync(c => c.Id == id, ct))
        {
            return TypedResults.NotFound();
        }

        var rate = request.Rate is null or 0 ? (decimal?)null : request.Rate;
        if (rate is < 0 or > Money.MaxAmount || (rate is { } r && decimal.Round(r, 2) != r))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Rate"] = ["Give a rate in rupees, with at most two decimals."] });
        }

        if (rate > product.Mrp && product.Mrp > 0)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Rate"] = [$"The MRP is ₹{Money.Rs(product.Mrp)}: the rate can't be above it."] });
        }

        var row = await db.CustomerItemRates.SingleOrDefaultAsync(x => x.CustomerId == id && x.ProductId == request.ProductId, ct);
        if (rate is null)
        {
            if (row is not null)
            {
                db.CustomerItemRates.Remove(row);
            }
        }
        else if (row is null)
        {
            db.CustomerItemRates.Add(new CustomerItemRate { CustomerId = id, ProductId = request.ProductId, Rate = rate.Value });
        }
        else
        {
            row.Rate = rate.Value;
        }

        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new CustomerItemRateRequest(request.ProductId, rate));
    }

    public static async Task<IReadOnlyList<CustomerBrandDiscountDto>> BrandDiscountsAsync(Guid id, AppDbContext db, CancellationToken ct) =>
        await db.CustomerBrandDiscounts.AsNoTracking().Where(d => d.CustomerId == id).OrderBy(d => d.Brand)
            .Select(d => new CustomerBrandDiscountDto(d.Brand, d.Percent)).ToListAsync(ct);

    public static async Task<IResult> SetBrandDiscountAsync(Guid id, CustomerBrandDiscountDto request, AppDbContext db, CancellationToken ct)
    {
        if (!await db.Customers.AnyAsync(c => c.Id == id, ct))
        {
            return TypedResults.NotFound();
        }

        var brand = string.Join(' ', (request.Brand ?? "").Split(' ', StringSplitOptions.RemoveEmptyEntries));
        var percent = request.Percent is null or 0 ? (decimal?)null : request.Percent;
        if (brand.Length is < 1 or > 60 || percent is < 0 or > 90 || (percent is { } p && decimal.Round(p, 2) != p))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Percent"] = ["Give the brand and a discount from 0 to 90%."] });
        }

        var key = brand.ToLower();
        var row = await db.CustomerBrandDiscounts.SingleOrDefaultAsync(x => x.CustomerId == id && x.Brand.ToLower() == key, ct);
        if (percent is null)
        {
            if (row is not null)
            {
                db.CustomerBrandDiscounts.Remove(row);
            }
        }
        else if (row is null)
        {
            db.CustomerBrandDiscounts.Add(new CustomerBrandDiscount { CustomerId = id, Brand = brand, Percent = percent.Value });
        }
        else
        {
            (row.Brand, row.Percent) = (brand, percent.Value);
        }

        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new CustomerBrandDiscountDto(brand, percent));
    }

    /// <summary>The customer's route or beat; empty clears it.</summary>
    public static async Task<IResult> SetCustomerRouteAsync(Guid id, CustomerRouteRequest request, AppDbContext db, CancellationToken ct)
    {
        var route = string.IsNullOrWhiteSpace(request.Route) ? null : string.Join(' ', request.Route.Split(' ', StringSplitOptions.RemoveEmptyEntries));
        if (route?.Length > 40)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Route"] = ["Keep the route name to 40 letters."] });
        }

        var customer = await db.Customers.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (customer is null)
        {
            return TypedResults.NotFound();
        }

        customer.Route = route;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(new CustomerRouteRequest(route));
    }

    private static async Task<IResult> SetStateAsync(Guid id, CustomerStateRequest request, AppDbContext db, CancellationToken ct)
    {
        var state = string.IsNullOrWhiteSpace(request.State) ? null : request.State.Trim();
        if (state is not null && !GstExport.States.ContainsKey(state))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["State"] = ["Choose a state from the list."] });
        }

        var customer = await db.Customers.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (customer is null)
        {
            return TypedResults.NotFound();
        }

        customer.State = state;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(request with { State = state });
    }

    /// <summary>The customer's address, for their bills. Empty clears it.</summary>
    private static async Task<IResult> SetAddressAsync(Guid id, CustomerAddressRequest request, AppDbContext db, CancellationToken ct)
    {
        var address = string.IsNullOrWhiteSpace(request.Address) ? null : request.Address.Trim();
        if (address?.Length > 200)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Address"] = ["Keep the address under 200 letters."] });
        }

        var customer = await db.Customers.SingleOrDefaultAsync(c => c.Id == id, ct);
        if (customer is null)
        {
            return TypedResults.NotFound();
        }

        customer.Address = address;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(request with { Address = address });
    }

    private static async Task<IResult> AddPainterAsync(PainterRequest request, AppDbContext db, CancellationToken ct)
    {
        var name = request.Name?.Trim();
        var phone = PhoneNumber.Normalize(request.Phone);
        var kind = string.IsNullOrWhiteSpace(request.Kind) ? "painter" : request.Kind.Trim().ToLowerInvariant();
        if (name is not { Length: >= 2 and <= 120 } || request.CommissionPercent is < 0 or > 50 || (!string.IsNullOrWhiteSpace(request.Phone) && phone is null))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Name"] = ["Enter the painter's name, a valid phone (or none) and a commission from 0 to 50%."] });
        }

        if (!InfluencerKinds.Contains(kind))
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Kind"] = [$"Kind is one of: {string.Join(", ", InfluencerKinds)}."] });
        }

        if (await db.Painters.AsNoTracking().SingleOrDefaultAsync(p => p.Id == request.Id, ct) is { } existing)
        {
            return TypedResults.Ok(new PainterDto(existing.Id, existing.Name, existing.Phone, existing.CommissionPercent, existing.Kind));
        }

        var painter = new Painter { Id = request.Id, Name = name, Phone = phone, CommissionPercent = request.CommissionPercent, Kind = kind };
        db.Painters.Add(painter);
        await db.SaveChangesAsync(ct);
        return TypedResults.Created($"/api/v1/painters/{painter.Id}", new PainterDto(painter.Id, painter.Name, painter.Phone, painter.CommissionPercent, painter.Kind));
    }

    /// <summary>Each painter's month: the bills tagged to them and the commission on their total.</summary>
    private static async Task<IResult> CommissionAsync(string? month, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var (year, m) = IndiaTime.ParseMonth(month) ?? (today.Year, today.Month);
        var (start, end) = IndiaTime.Month(year, m);
        var sales = await db.Bills.AsNoTracking()
            .Where(b => b.PainterId != null && b.OccurredAt >= start && b.OccurredAt < end && b.CancelledAt == null)
            .GroupBy(b => b.PainterId!.Value).Select(g => new { PainterId = g.Key, Bills = g.Count(), Sales = g.Sum(b => b.Total) })
            .ToListAsync(ct);
        var allSales = await db.Bills.AsNoTracking().Where(b => b.PainterId != null && b.CancelledAt == null)
            .GroupBy(b => b.PainterId!.Value).Select(g => new { PainterId = g.Key, Sales = g.Sum(b => b.Total) }).ToListAsync(ct);
        // Goods that came back (and price cuts) earn nothing: they come off in the month they came back.
        var backs = await (from n in db.CreditNotes.AsNoTracking() join b in db.Bills.AsNoTracking() on n.BillId equals b.Id
                           where b.PainterId != null && b.CancelledAt == null
                           select new { PainterId = b.PainterId!.Value, n.Total, n.OccurredAt }).ToListAsync(ct);
        var payouts = await db.PainterPayouts.AsNoTracking().OrderByDescending(x => x.PaidOn).ThenByDescending(x => x.Id).ToListAsync(ct);
        var painters = await db.Painters.AsNoTracking().OrderBy(p => p.Name).ToListAsync(ct);
        return TypedResults.Ok(painters.Select(p =>
        {
            var s = sales.FirstOrDefault(x => x.PainterId == p.Id);
            var back = backs.Where(x => x.PainterId == p.Id).ToList();
            var total = (s?.Sales ?? 0) - back.Where(x => x.OccurredAt >= start && x.OccurredAt < end).Sum(x => x.Total);
            var earned = decimal.Round((allSales.Where(x => x.PainterId == p.Id).Sum(x => x.Sales) - back.Sum(x => x.Total)) * p.CommissionPercent / 100, 2);
            var mine = payouts.Where(x => x.PainterId == p.Id).ToList();
            var paid = mine.Where(x => x.TokenBrand == null).Sum(x => x.Amount);
            return new PainterCommission(p.Id, p.Name, p.Phone, p.CommissionPercent, s?.Bills ?? 0, total, decimal.Round(total * p.CommissionPercent / 100, 2),
                earned, paid, earned - paid, mine.Take(5).Select(PainterPayoutDto.From).ToList(), p.Kind, mine.Where(x => x.TokenBrand != null).Sum(x => x.Amount));
        }).ToList());
    }

    /// <summary>Kinds of influencer a shop tags on bills: who brought the customer.</summary>
    public static readonly string[] InfluencerKinds = ["painter", "plumber", "electrician", "mason", "carpenter"];

    /// <summary>The month's company tokens cashed at the counter, by brand (spelling as most often typed): the claim to send each company.</summary>
    private static async Task<IReadOnlyList<TokenClaimRow>> TokensAsync(string? month, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        var today = IndiaTime.Today(clock);
        var (year, m) = IndiaTime.ParseMonth(month) ?? (today.Year, today.Month);
        var from = new DateOnly(year, m, 1);
        var rows = await db.PainterPayouts.AsNoTracking().Where(x => x.TokenBrand != null && x.PaidOn >= from && x.PaidOn < from.AddMonths(1))
            .Select(x => new { x.TokenBrand, x.TokenCount, x.Amount }).ToListAsync(ct);
        return rows.GroupBy(x => x.TokenBrand!.ToLowerInvariant())
            .Select(g => new TokenClaimRow(g.GroupBy(x => x.TokenBrand!).OrderByDescending(n => n.Count()).ThenBy(n => n.Key, StringComparer.Ordinal).First().Key,
                g.Sum(x => x.TokenCount ?? 0), g.Sum(x => x.Amount), g.Count()))
            .OrderByDescending(r => r.Amount).ToList();
    }

    /// <summary>Record commission handed over. More than is still owed is refused, so the books never show a painter in credit.</summary>
    private static async Task<IResult> PayPainterAsync(Guid id, PainterPayoutRequest request, ClaimsPrincipal user, AppDbContext db, TimeProvider clock, CancellationToken ct)
    {
        if (await db.PainterPayouts.AsNoTracking().SingleOrDefaultAsync(x => x.Id == request.Id, ct) is { } again)
        {
            return TypedResults.Ok(PainterPayoutDto.From(again));
        }

        if (await db.Painters.AsNoTracking().SingleOrDefaultAsync(p => p.Id == id, ct) is not { } painter)
        {
            return TypedResults.NotFound();
        }

        var sales = await db.Bills.AsNoTracking().Where(b => b.PainterId == id && b.CancelledAt == null).SumAsync(b => (decimal?)b.Total, ct) ?? 0;
        sales -= await (from n in db.CreditNotes.AsNoTracking() join b in db.Bills.AsNoTracking() on n.BillId equals b.Id
                        where b.PainterId == id && b.CancelledAt == null select (decimal?)n.Total).SumAsync(ct) ?? 0;
        var paid = await db.PainterPayouts.AsNoTracking().Where(x => x.PainterId == id && x.TokenBrand == null).SumAsync(x => (decimal?)x.Amount, ct) ?? 0;
        var due = decimal.Round(sales * painter.CommissionPercent / 100, 2) - paid;
        var note = string.IsNullOrWhiteSpace(request.Note) ? null : request.Note.Trim();
        var brand = string.IsNullOrWhiteSpace(request.TokenBrand) ? null : string.Join(' ', request.TokenBrand.Split(' ', StringSplitOptions.RemoveEmptyEntries));
        if (brand is not null)
        {
            // Tokens: the company pays them back, so they don't come out of commission owed; only a sane amount and count.
            if (brand.Length > 60 || request.Amount is <= 0 or > 100000 || request.TokenCount is < 1 or > 100000 || note?.Length > 120)
            {
                return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["TokenBrand"] = ["Enter the company (up to 60 letters), the token cash paid and how many tokens."] });
            }
        }
        else if (request.Amount <= 0 || request.Amount > due || note?.Length > 120)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Amount"] = [$"Enter an amount up to the ₹{Money.Rs(due)} still owed."] });
        }

        var payout = new PainterPayout
        {
            Id = request.Id, PainterId = id, Amount = request.Amount, PaidOn = IndiaTime.Today(clock),
            Mode = request.Mode ?? PaymentMode.Cash, Note = note, CreatedByUserId = user.UserId()!.Value,
            TokenBrand = brand, TokenCount = brand is null ? null : request.TokenCount,
        };
        db.PainterPayouts.Add(payout);
        // The money leaves the drawer (or the UPI account) like any kharcha, so the day's cash count and the month's
        // expenses both show it. Commission is a business cost, so it counts in profit.
        db.Expenses.Add(new Expense
        {
            Id = payout.Id, OccurredAt = clock.GetUtcNow(), Amount = payout.Amount, Category = ExpenseCategory.Other,
            Note = Cut(brand is null ? $"Commission: {painter.Name}" : $"Tokens ({brand}): {painter.Name}"), Mode = payout.Mode, CreatedByUserId = payout.CreatedByUserId,
        });
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(PainterPayoutDto.From(payout));

        static string Cut(string s) => s[..Math.Min(120, s.Length)];
    }

    /// <summary>A customer's tinted tins, newest first, one per base and shade: the lines named "base · shade CODE".</summary>
    private static async Task<IReadOnlyList<ShadeHistoryDto>> ShadesAsync(Guid id, AppDbContext db, CancellationToken ct)
    {
        var lines = await (from l in db.BillLines.AsNoTracking()
                           join b in db.Bills.AsNoTracking() on l.BillId equals b.Id
                           where b.CustomerId == id && b.CancelledAt == null && l.ProductId != null && l.Name.Contains(" · ")
                           orderby b.OccurredAt descending
                           select new { ProductId = l.ProductId!.Value, l.Name, l.UnitPrice, l.Quantity, b.OccurredAt })
            .Take(200).ToListAsync(ct);
        return lines
            .Select(l => new ShadeHistoryDto(l.ProductId, l.Name[..l.Name.LastIndexOf(" · ", StringComparison.Ordinal)], l.Name.Split(' ')[^1], l.UnitPrice, l.Quantity, l.OccurredAt))
            .DistinctBy(l => (l.ProductId, l.Shade)).Take(10).ToList();
    }

    private static ChallanDto ToDto(Challan c)
    {
        var lines = Lines(c);
        var left = Left(c);
        var settled = Settlements(c);
        var status = c.ClosedAt is not null ? "cleared" : settled.Count > 0 ? "partly" : "pending";
        return new(c.Id, c.CustomerId, c.OccurredAt, lines, c.Total, c.Site, c.VehicleNumber, c.InvoiceId, c.PlaceOfSupply,
            left, status, lines.Select((l, i) => Money.LineAmount(left[i], l.UnitPrice, l.Unit)).Sum(), settled);
    }
}
