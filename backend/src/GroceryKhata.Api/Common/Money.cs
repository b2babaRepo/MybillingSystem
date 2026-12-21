using GroceryKhata.Api.Catalogue;

namespace GroceryKhata.Api.Common;

/// <summary>Rules for rupee amounts and quantities (numeric(18,2) and numeric(12,3) in the database).</summary>
public static class Money
{
    public const decimal MaxAmount = 10_000_000m;

    public const decimal MaxQuantity = 100_000m;

    private static readonly System.Globalization.NumberFormatInfo Lakhs = new() { NumberGroupSizes = [3, 2], NumberGroupSeparator = ",", NumberDecimalSeparator = "." };

    /// <summary>An amount for a message: ₹ as India writes it, with paise only when there are any (3,200 or 3,200.50).</summary>
    public static string Rs(decimal amount) => Inr(amount, decimal.Round(amount, 0) == amount ? 0 : 2);

    /// <summary>The same, nothing when there is no amount.</summary>
    public static string Rs(decimal? amount) => amount is { } a ? Rs(a) : "";

    /// <summary>An amount as India writes it, with so many decimals: 1,34,848, never 134,848.</summary>
    public static string Inr(decimal amount, int decimals = 0) => amount.ToString("N" + decimals, Lakhs);

    /// <summary>A positive amount in rupees with at most two decimals (paise).</summary>
    public static bool IsValidAmount(decimal amount) =>
        amount > 0 && amount <= MaxAmount && decimal.Round(amount, 2) == amount;

    public static bool IsValidQuantity(decimal quantity) =>
        quantity > 0 && quantity <= MaxQuantity && decimal.Round(quantity, 3) == quantity;

    /// <summary>
    /// Line amount, rounded half away from zero to the paisa, as shopkeepers round. Weighed and measured goods count as the
    /// scale says (55 g at ₹240 a kg is ₹13.20); only counted ones (a strip, a box) can stand for a part of a pack.
    /// </summary>
    public static decimal LineAmount(decimal quantity, decimal unitPrice, Unit? unit = null) =>
        decimal.Round((IsMeasured(unit) ? quantity : ExactQuantity(quantity)) * unitPrice, 2, MidpointRounding.AwayFromZero);

    /// <summary>Goods weighed or measured: three decimals are the gram, the ml or the mm, never a part of a pack.</summary>
    public static bool IsMeasured(Unit? unit) =>
        unit is Unit.Kg or Unit.G or Unit.Litre or Unit.Ml or Unit.Tonne or Unit.Quintal or Unit.Metre;

    /// <summary>
    /// A quantity kept to 3 places that stands for a fraction of a pack, like 1 strip and 5 of 15 tablets (1.333), taken
    /// as the exact fraction (4/3), so 1 strip + 5 tablets at ₹30 a strip is ₹40.00, not ₹39.99. Packs of up to 100.
    /// </summary>
    public static decimal ExactQuantity(decimal quantity)
    {
        if (decimal.Round(quantity, 3) != quantity || decimal.Round(quantity, 2) == quantity)
        {
            return quantity;
        }

        for (var d = 3; d <= 100; d++)
        {
            var n = decimal.Round(quantity * d);
            var exact = n / d;
            if (Math.Abs(exact - quantity) <= 0.0005m && decimal.Round(exact, 3, MidpointRounding.AwayFromZero) == quantity)
            {
                return exact;
            }
        }

        return quantity;
    }
}
