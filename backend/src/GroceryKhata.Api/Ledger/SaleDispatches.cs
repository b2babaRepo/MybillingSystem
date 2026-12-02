using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GroceryKhata.Api.Ledger;

/// <summary>How sold goods leave the shop: the customer takes them, the shop's own staff deliver, or a transporter carries them.</summary>
public enum DispatchMode
{
    Pickup,
    OwnDelivery,
    Transport,
}

/// <summary>Where the goods have got to: packed at the shop, on the way, or with the customer.</summary>
public enum DispatchStatus
{
    Packed,
    InTransit,
    Delivered,
}

/// <summary>Who pays the transporter: already paid by the shop, or "to pay" by the customer on arrival.</summary>
public enum FreightTerms
{
    Paid,
    ToPay,
}

/// <summary>Which document the goods went out on.</summary>
public enum DispatchDoc
{
    Bill,
    Challan,
}

/// <summary>
/// The dispatch of one sales bill or delivery challan: how it went (pickup, own staff, transporter), the transporter,
/// LR (bilty) and vehicle, the e-way bill, freight paid or to pay, who received it and where it has got to.
/// One per document; changes are kept by the audit log like every shop table.
/// </summary>
public sealed class SaleDispatch : Entity, ITenantOwned
{
    public Guid ShopId { get; set; }

    public DispatchDoc Doc { get; set; }

    public Guid DocId { get; set; }

    public DispatchMode Mode { get; set; }

    public DispatchStatus Status { get; set; }

    public string? Transporter { get; set; }

    public string? LrNo { get; set; }

    public string? VehicleNo { get; set; }

    public string? EwayBillNo { get; set; }

    public DateOnly? EwayValidUntil { get; set; }

    public decimal? Freight { get; set; }

    public FreightTerms? FreightTerms { get; set; }

    public string? RecipientName { get; set; }

    public string? RecipientPhone { get; set; }

    public DateTimeOffset? DispatchedAt { get; set; }

    public DateTimeOffset? DeliveredAt { get; set; }

    public Guid UpdatedByUserId { get; set; }
}

public sealed record SaleDispatchRequest(
    DispatchMode Mode, DispatchStatus Status, string? Transporter, string? LrNo, string? VehicleNo, string? EwayBillNo, DateOnly? EwayValidUntil,
    decimal? Freight, FreightTerms? FreightTerms, string? RecipientName, string? RecipientPhone);

/// <param name="EwayNeeded">The goods are worth over ₹50,000 and no e-way bill number is written yet.</param>
public sealed record SaleDispatchDto(
    DispatchDoc Doc, Guid DocId, DispatchMode Mode, DispatchStatus Status, string? Transporter, string? LrNo, string? VehicleNo, string? EwayBillNo,
    DateOnly? EwayValidUntil, decimal? Freight, FreightTerms? FreightTerms, string? RecipientName, string? RecipientPhone,
    DateTimeOffset? DispatchedAt, DateTimeOffset? DeliveredAt, decimal Value, bool EwayNeeded);

public static class SaleDispatchEndpoints
{
    /// <summary>Goods worth more than this need an e-way bill to move (CGST Rule 138), whether on a bill or a challan.</summary>
    public const decimal EwayThreshold = 50_000m;

    public static IEndpointRouteBuilder MapSaleDispatches(this IEndpointRouteBuilder app)
    {
        var group = app.MapGroup("/api/v1/dispatch/{kind}/{id:guid}").WithTags("Ledger").RequireAuthorization(AppPolicies.ShopMember);
        group.MapGet("", GetAsync);
        group.MapPut("", PutAsync);
        return app;
    }

    private static DispatchDoc? DocOf(string kind) => kind switch { "bill" => DispatchDoc.Bill, "challan" => DispatchDoc.Challan, _ => null };

    /// <summary>The document's value and that it exists (not a cancelled bill). Null: no such document.</summary>
    private static async Task<decimal?> ValueAsync(DispatchDoc doc, Guid id, AppDbContext db, CancellationToken ct) => doc switch
    {
        DispatchDoc.Bill => await db.Bills.AsNoTracking().Where(b => b.Id == id && b.CancelledAt == null).Select(b => (decimal?)b.Total).SingleOrDefaultAsync(ct),
        _ => await db.Challans.AsNoTracking().Where(c => c.Id == id).Select(c => (decimal?)c.Total).SingleOrDefaultAsync(ct),
    };

    private static SaleDispatchDto Dto(DispatchDoc doc, Guid id, decimal value, SaleDispatch? d) => d is null
        ? new(doc, id, DispatchMode.Pickup, DispatchStatus.Packed, null, null, null, null, null, null, null, null, null, null, null, value, value > EwayThreshold)
        : new(doc, id, d.Mode, d.Status, d.Transporter, d.LrNo, d.VehicleNo, d.EwayBillNo, d.EwayValidUntil, d.Freight, d.FreightTerms, d.RecipientName, d.RecipientPhone,
            d.DispatchedAt, d.DeliveredAt, value, value > EwayThreshold && d.Mode != DispatchMode.Pickup && d.EwayBillNo is null);

    private static async Task<IResult> GetAsync(string kind, Guid id, AppDbContext db, CancellationToken ct)
    {
        if (DocOf(kind) is not { } doc) return TypedResults.NotFound();
        if (await ValueAsync(doc, id, db, ct) is not { } value)
        {
            return TypedResults.NotFound();
        }

        var d = await db.SaleDispatches.AsNoTracking().SingleOrDefaultAsync(x => x.Doc == doc && x.DocId == id, ct);
        return TypedResults.Ok(Dto(doc, id, value, d));
    }

    private static async Task<IResult> PutAsync(string kind, Guid id, SaleDispatchRequest request, AppDbContext db, HttpContext http, TimeProvider clock, CancellationToken ct)
    {
        if (DocOf(kind) is not { } doc || await ValueAsync(doc, id, db, ct) is not { } value)
        {
            return TypedResults.NotFound();
        }

        static string? Clean(string? s, int max) => string.IsNullOrWhiteSpace(s) ? null : s.Trim()[..Math.Min(s.Trim().Length, max)];
        var eway = Clean(request.EwayBillNo, 20)?.Replace(" ", "", StringComparison.Ordinal);
        var errors = new Dictionary<string, string[]>();
        if (eway is not null && (eway.Length != 12 || !eway.All(char.IsAsciiDigit))) errors["EwayBillNo"] = ["An e-way bill number is 12 digits."];
        if (request.Freight is < 0) errors["Freight"] = ["Freight can't be less than zero."];
        var phone = Clean(request.RecipientPhone, 15);
        if (phone is not null && phone.Count(char.IsAsciiDigit) < 10) errors["RecipientPhone"] = ["Write the full 10-digit number."];
        if (request.Mode == DispatchMode.Transport && request.Status != DispatchStatus.Packed && Clean(request.Transporter, 80) is null && Clean(request.LrNo, 40) is null)
        {
            errors["Transporter"] = ["Write the transporter or the LR number."];
        }

        if (errors.Count > 0)
        {
            return TypedResults.ValidationProblem(errors);
        }

        var now = clock.GetUtcNow();
        var d = await db.SaleDispatches.SingleOrDefaultAsync(x => x.Doc == doc && x.DocId == id, ct);
        if (d is null)
        {
            db.SaleDispatches.Add(d = new SaleDispatch { Doc = doc, DocId = id });
        }

        var transport = request.Mode == DispatchMode.Transport;
        d.Mode = request.Mode;
        d.Transporter = transport ? Clean(request.Transporter, 80) : null;
        d.LrNo = transport ? Clean(request.LrNo, 40) : null;
        d.VehicleNo = request.Mode == DispatchMode.Pickup ? null : Clean(request.VehicleNo, 20)?.ToUpperInvariant().Replace(" ", "", StringComparison.Ordinal);
        d.EwayBillNo = eway;
        d.EwayValidUntil = eway is null ? null : request.EwayValidUntil;
        d.Freight = transport ? request.Freight : null;
        d.FreightTerms = transport && request.Freight is > 0 ? request.FreightTerms ?? FreightTerms.Paid : null;
        d.RecipientName = Clean(request.RecipientName, 80);
        d.RecipientPhone = phone;
        // A pickup is with the customer as soon as it is handed over.
        var status = request.Mode == DispatchMode.Pickup && request.Status == DispatchStatus.InTransit ? DispatchStatus.Delivered : request.Status;
        if (status != DispatchStatus.Packed) d.DispatchedAt ??= now;
        d.DeliveredAt = status == DispatchStatus.Delivered ? d.DeliveredAt ?? now : null;
        if (status == DispatchStatus.Packed) d.DispatchedAt = null;
        d.Status = status;
        d.UpdatedByUserId = http.User.UserId() ?? Guid.Empty;
        await db.SaveChangesAsync(ct);
        return TypedResults.Ok(Dto(doc, id, value, d));
    }
}
