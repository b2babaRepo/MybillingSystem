namespace GroceryKhata.Api.Shops;

/// <summary>Shop types as the app writes them ("water_supply"), for the shop's extra trades kept as text.</summary>
public static class ShopTypes
{
    public static string Name(ShopType type) => string.Concat(type.ToString().Select((c, i) => i > 0 && char.IsUpper(c) ? "_" + char.ToLowerInvariant(c) : char.ToLowerInvariant(c).ToString()));

    public static IReadOnlyList<ShopType> Parse(IEnumerable<string> names) =>
        names.Select(n => Enum.TryParse<ShopType>(n.Replace("_", ""), ignoreCase: true, out var t) ? (ShopType?)t : null).OfType<ShopType>().ToList();

    /// <summary>
    /// Hardware and paint are one kind of shop ("Hardware &amp; paint"). Paint is still accepted, from an app not updated yet, and
    /// is kept as hardware.
    /// </summary>
    public static ShopType Current(ShopType type) => type == ShopType.Paint ? ShopType.Hardware : type;

    /// <summary>
    /// Whether a shop of this kind sells off a shelf it counts. Farm equipment and hygiene (Diversey) shops bill what they
    /// order in: an item at or below zero is their usual day, not something to be warned about.
    /// </summary>
    public static bool CountsShelf(ShopType type) => type is not (ShopType.AgriEquipment or ShopType.Hygiene);

    /// <summary>Whether a bill is stopped at an item's stock.</summary>
    public static bool StopsAtStock(ShopType type, bool blockBelowStock) => blockBelowStock && CountsShelf(type);

    /// <summary>Trades as stored, each once, with paint kept as hardware.</summary>
    public static string[] Kept(IEnumerable<string> names) => names.Select(n => n == Name(ShopType.Paint) ? Name(ShopType.Hardware) : n).Distinct().ToArray();

    /// <summary>The item lists a shop of these trades picks from. There are two for a hardware and paint shop, each with its own groups.</summary>
    public static List<string> Lists(ShopType main, IEnumerable<string> others)
    {
        var lists = Kept(others.Prepend(Name(main))).ToList();
        if (lists.IndexOf(Name(ShopType.Hardware)) is >= 0 and var at) lists.Insert(at + 1, Name(ShopType.Paint));
        return lists;
    }
}
