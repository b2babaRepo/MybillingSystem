using GroceryKhata.Api.Catalogue;
using GroceryKhata.Api.Common;

namespace GroceryKhata.Api.Planner;

public sealed record ListItemDto(Guid Id, string Name, decimal Quantity, Unit Unit, bool Checked, string? Note, int? CatalogueItemId = null, ReadConfidence? AiConfidence = null);

public sealed record ListDto(ListKind Kind, IReadOnlyList<ListItemDto> Items);

/// <summary>Creates or replaces one item (PUT by the app's own ID, so a retry is harmless).</summary>
public sealed record UpsertItemRequest(string? Name, decimal Quantity, Unit? Unit, bool Checked, string? Note, int? CatalogueItemId = null, ReadConfidence? AiConfidence = null)
{
    public Dictionary<string, string[]> Validate()
    {
        var errors = new Dictionary<string, string[]>();
        if (string.IsNullOrWhiteSpace(Name) || Name.Trim().Length > 120)
        {
            errors[nameof(Name)] = ["Enter the item's name."];
        }

        if (!Money.IsValidQuantity(Quantity))
        {
            errors[nameof(Quantity)] = ["Quantity must be above 0, with at most three decimals."];
        }

        if (CatalogueItemId is { } id && CommonCatalogue.Items.All(i => i.Id != id))
        {
            errors[nameof(CatalogueItemId)] = ["Unknown catalogue item."];
        }

        if (Note?.Length > 200)
        {
            errors[nameof(Note)] = ["Keep the note under 200 characters."];
        }

        return errors;
    }
}

/// <summary><see cref="Slug"/> opens the shop's item list (its online store page); <see cref="Number"/> is its ID, GKS-000042.</summary>
public sealed record ShopDirectoryDto(Guid Id, string Name, string? Area, string? Address, Shops.ShopType Type = Shops.ShopType.Kirana, double? DistanceKm = null, string? Slug = null, long? Number = null);

/// <summary>For one list item: the exact option picked at this shop (or none: the shop chooses), and what the shop may do.</summary>
public sealed record LineChoice(Guid ListItemId, Guid? ProductId, ReplacePreference? Preference);

public sealed record PlaceOrderRequest(
    Guid Id,
    Guid ShopId,
    ListKind? Kind,
    Fulfilment? Fulfilment,
    string? Slot,
    OrderPayment? Payment,
    string? Note,
    IReadOnlyList<LineChoice>? Choices = null,
    string? Address = null);

public sealed record OrderLineDto(
    Guid Id,
    int LineNo,
    string Name,
    decimal Quantity,
    Unit Unit,
    string? Note,
    decimal? PackedQuantity,
    decimal? UnitPrice,
    bool Removed,
    string? ShopNote,
    decimal? Amount,
    Guid? ProductId = null,
    Guid? RequestedProductId = null,
    string? RequestedName = null,
    ReplacePreference Preference = ReplacePreference.ShopChooses,
    decimal? ExpectedAmount = null,
    LineApproval Approval = LineApproval.None,
    ReadConfidence? AiConfidence = null);

public sealed record OrderDto(
    Guid Id,
    Guid ShopId,
    string ShopName,
    string CustomerName,
    string CustomerPhone,
    ListKind ListKind,
    Fulfilment Fulfilment,
    string? Slot,
    OrderPayment Payment,
    string? Note,
    OrderStatus Status,
    decimal? FinalAmount,
    DateTimeOffset CreatedAt,
    DateTimeOffset? PackedAt,
    DateTimeOffset? DeliveredAt,
    DateTimeOffset? CancelledAt,
    IReadOnlyList<OrderLineDto> Lines,
    OrderSource Source,
    string? Address,
    string? ShopSlug = null,
    string? ShopPhone = null,
    decimal DeliveryFee = 0,
    DateTimeOffset? AcceptedAt = null,
    DateTimeOffset? ReadyAt = null,
    Guid? BillId = null,
    string? ShopAddress = null,
    decimal? PaidAmount = null)
{
    public static OrderDto From(Order o, string shopName, string? shopSlug = null, string? shopPhone = null, string? shopAddress = null) => new(
        o.Id, o.ShopId, shopName, o.CustomerName, o.CustomerPhone, o.ListKind, o.Fulfilment, o.Slot, o.Payment, o.Note,
        o.Status, o.FinalAmount, o.CreatedAt, o.PackedAt, o.DeliveredAt, o.CancelledAt,
        o.Lines.OrderBy(l => l.LineNo).Select(l => new OrderLineDto(
            l.Id, l.LineNo, l.Name, l.Quantity, l.Unit, l.Note, l.PackedQuantity, l.UnitPrice, l.Removed, l.ShopNote,
            l.Removed || l.UnitPrice is null ? null : Money.LineAmount(l.PackedQuantity ?? l.Quantity, l.UnitPrice.Value, l.Unit),
            l.ProductId, l.RequestedProductId, l.RequestedName, l.Preference, l.ExpectedAmount, l.Approval, l.AiConfidence)).ToList(),
        o.Source,
        o.Address,
        shopSlug,
        shopPhone,
        o.DeliveryFee,
        o.AcceptedAt,
        o.ReadyAt,
        o.BillId,
        shopAddress,
        o.PaidAmount);
}

/// <summary>One packed line. <see cref="ProductId"/>: the shop's option actually packed, when it differs from the line's.</summary>
public sealed record PackLineRequest(Guid Id, decimal? PackedQuantity, decimal? UnitPrice, bool Removed, string? ShopNote, Guid? ProductId = null);

public sealed record ApproveLineRequest(bool Approve);

public sealed record PackRequest(IReadOnlyList<PackLineRequest>? Lines);

public sealed record DeliverRequest(decimal? PaidAmount, Ledger.PaymentMode? PaymentMode);
