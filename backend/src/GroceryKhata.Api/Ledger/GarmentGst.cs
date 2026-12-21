namespace GroceryKhata.Api.Ledger;

/// <summary>
/// Clothes and footwear GST depends on the price of each piece (from 22 Sep 2025): 5% when a piece sells at up to
/// ₹2,500 before GST, 18% above. Prices in the app include GST, so the test is the piece price with 5% taken out.
/// Applies to garments (HSN chapters 61 and 62), made-up textiles such as bedsheets and towels (63) and footwear (64)
/// whose item rate is one of the garment slabs; any other rate (an exempt item, a rate the shop set on purpose such as
/// 0%) is left as it is. Fabric and sarees (chapters 50 to 55) are 5% at any price, so they are not touched.
/// Free pieces on a line (buy 1 get 1) share the price paid, so the test is on the price per piece handed over.
/// A CA should confirm the rule for packs and sets sold as one line.
/// </summary>
public static class GarmentGst
{
    public const decimal Threshold = 2500m;

    public static bool IsGarment(string? hsnCode) =>
        hsnCode is { Length: >= 2 } h && (h.StartsWith("61", StringComparison.Ordinal) || h.StartsWith("62", StringComparison.Ordinal)
            || h.StartsWith("63", StringComparison.Ordinal) || h.StartsWith("64", StringComparison.Ordinal));

    /// <summary>The rate for one bill line: the piece rule for garments, else the item's own rate.</summary>
    public static decimal? RateFor(string? hsnCode, decimal? itemRate, decimal unitPrice, decimal quantity = 1, decimal freeQuantity = 0)
    {
        if (!IsGarment(hsnCode) || itemRate is not (5m or 12m or 18m))
        {
            return itemRate;
        }

        var perPiece = quantity > 0 && freeQuantity > 0 ? unitPrice * quantity / (quantity + freeQuantity) : unitPrice;
        return perPiece / 1.05m <= Threshold ? 5m : 18m;
    }

    /// <summary>The same rule for a rate typed before GST ("rate + GST" bills): the ₹2,500 is on that rate itself.</summary>
    public static decimal? RateBeforeGst(string? hsnCode, decimal? itemRate, decimal unitPrice, decimal quantity = 1, decimal freeQuantity = 0)
    {
        if (!IsGarment(hsnCode) || itemRate is not (5m or 12m or 18m))
        {
            return itemRate;
        }

        var perPiece = quantity > 0 && freeQuantity > 0 ? unitPrice * quantity / (quantity + freeQuantity) : unitPrice;
        return perPiece <= Threshold ? 5m : 18m;
    }
}
