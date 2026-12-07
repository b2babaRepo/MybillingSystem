namespace GroceryKhata.Api.Common;

/// <summary>Rules for rupee amounts and quantities (numeric(18,2) and numeric(12,3) in the database).</summary>
public static class Money
{
    public const decimal MaxAmount = 10_000_000m;

    public const decimal MaxQuantity = 100_000m;

    /// <summary>A positive amount in rupees with at most two decimals (paise).</summary>
    public static bool IsValidAmount(decimal amount) =>
        amount > 0 && amount <= MaxAmount && decimal.Round(amount, 2) == amount;

    public static bool IsValidQuantity(decimal quantity) =>
        quantity > 0 && quantity <= MaxQuantity && decimal.Round(quantity, 3) == quantity;

    /// <summary>Line amount, rounded half away from zero to the paisa, as shopkeepers round.</summary>
    public static decimal LineAmount(decimal quantity, decimal unitPrice) =>
        decimal.Round(ExactQuantity(quantity) * unitPrice, 2, MidpointRounding.AwayFromZero);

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
