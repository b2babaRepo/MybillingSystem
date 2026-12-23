using System.Text.RegularExpressions;

namespace GroceryKhata.Api.Ledger;

/// <summary>
/// How a bill number prints: "GE047/26-27", the shop's short name with the number after it. Kept in the prefix column as
/// "+GE"; a prefix without the + is the older way ("MB/2026-27/0047"), which bills and shops that had it keep.
/// </summary>
public static partial class BillNumbers
{
    public const int MaxNumber = 999_999;

    private static readonly HashSet<string> SkippedWords = ["AND", "THE", "OF"];

    [GeneratedRegex(@"^(?:(?<name>[A-Z0-9]{0,2}[A-Z])|(?<name>[A-Z0-9]{0,2}[0-9])-)(?<number>[0-9]{1,6})(?:/(?<year>[0-9]{2}-[0-9]{2}))?$")]
    private static partial Regex Printed();

    public static bool IsShort(string? prefix) => prefix is ['+', ..];

    /// <summary>The short name itself, as the shop typed it: "GE" of "+GE".</summary>
    public static string? Bare(string? prefix) => IsShort(prefix) ? prefix![1..] : prefix;

    /// <summary>At most 16 characters, as GST invoices must be. A name ending in a digit gets a dash, or A1 + 47 would read like A + 147.</summary>
    public static string Text(string? prefix, string year, int number) =>
        prefix is null ? $"{year}/{number:D4}"
        : IsShort(prefix) ? $"{prefix[1..]}{(char.IsAsciiDigit(prefix[^1]) ? "-" : "")}{number:D3}/{year[2..]}"
        : $"{prefix}/{year}/{number:D4}";

    /// <summary>"ge047/26-27" or "GE47" as typed: which bill that is, or null when it isn't written that way.</summary>
    public static (string Prefix, int Number, string? Year)? Read(string? typed)
    {
        var m = Printed().Match((typed ?? "").Trim().ToUpperInvariant());
        return m.Success ? ($"+{m.Groups["name"].Value}", int.Parse(m.Groups["number"].Value), m.Groups["year"].Success ? $"20{m.Groups["year"].Value}" : null) : null;
    }

    /// <summary>A shop's initials: "Girja Enterprises" → GE, "Medico" → ME. Null when the name has no English letters.</summary>
    public static string? ShortName(string? shopName)
    {
        var words = Regex.Replace((shopName ?? "").ToUpperInvariant().Replace("'", "").Replace("\u2019", ""), "[^A-Z0-9]+", " ").Split(' ', StringSplitOptions.RemoveEmptyEntries);
        var kept = words.Where(w => !SkippedWords.Contains(w)).ToList();
        if (!kept.Any(w => w.Any(char.IsAsciiLetterUpper))) return null;
        return kept.Count == 1 ? kept[0][..Math.Min(2, kept[0].Length)] : string.Concat(kept.Take(3).Select(w => w[0]));
    }

    /// <summary>What a new shop's bills start with.</summary>
    public static string? ForNewShop(string? shopName) => ShortName(shopName) is { } s ? $"+{s}" : null;
}
