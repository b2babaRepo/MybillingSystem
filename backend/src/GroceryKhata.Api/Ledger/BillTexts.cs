namespace GroceryKhata.Api.Ledger;

/// <summary>What the counter writes on a bill: the comment and the details under an item.</summary>
public static class BillTexts
{
    public const int Max = 300;

    /// <summary>What is one machine's own, in the order that names it (the app writes these labels: lib/itemDetails.ts).</summary>
    private static readonly string[] UnitLabels = ["Serial no.", "Chassis no.", "Engine no.", "IMEI", "IMEI 2", "Vehicle no."];

    /// <summary>
    /// Trimmed, null when empty, and cut to <see cref="Max"/>: a bill made with no internet must not be refused later
    /// because its comment is long. Never cut through the middle of an emoji (half of one can't be stored).
    /// </summary>
    public static string? Clean(string? text)
    {
        var clean = text?.Replace("\r\n", "\n").Replace("\0", "").Trim();
        if (string.IsNullOrEmpty(clean)) return null;
        if (clean.Length <= Max) return clean;
        return clean[..(char.IsHighSurrogate(clean[Max - 1]) ? Max - 1 : Max)].TrimEnd();
    }

    /// <summary>
    /// An item's details parted into what every one of them has (model, colour) and what only one machine has (engine and
    /// chassis number), with the number that names that machine: its serial, else its chassis, engine or IMEI.
    /// </summary>
    public static (string? Common, string? Unit, string? Number) Split(string? details)
    {
        var lines = (Clean(details) ?? "").Split('\n');
        var unit = lines.Where(l => LabelOf(l) is not null).ToList();
        var number = UnitLabels.Select(label => unit.FirstOrDefault(l => LabelOf(l) == label)).FirstOrDefault(l => l is not null);
        return (Clean(string.Join('\n', lines.Except(unit))), Clean(string.Join('\n', unit)), number?[(number.IndexOf(':') + 1)..].Trim());
    }

    /// <summary>The item's details once this machine is sold: its own numbers, as they went on the bill, are not the next one's.</summary>
    public static string? AfterSale(string? details, string? sold)
    {
        if (details is null || sold is null) return details;
        var gone = sold.Split('\n').Select(l => l.Trim()).ToHashSet();
        return Clean(string.Join('\n', details.Split('\n').Where(l => LabelOf(l) is null || !gone.Contains(l.Trim()))));
    }

    private static string? LabelOf(string line) =>
        line.IndexOf(':') is > 0 and var at && line[(at + 1)..].Trim().Length > 0
            ? UnitLabels.FirstOrDefault(l => l.Equals(line[..at].Trim(), StringComparison.OrdinalIgnoreCase)) : null;
}
