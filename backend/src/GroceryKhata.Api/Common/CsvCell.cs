namespace GroceryKhata.Api.Common;

/// <summary>One text cell for a CSV file the owner opens in Excel.</summary>
public static class CsvCell
{
    /// <summary>
    /// Quotes the cell when it needs it, and defuses text Excel would run as a formula: a name like "=HYPERLINK(...)"
    /// typed into an online order must open as text, not a link or a command.
    /// </summary>
    public static string Text(string? text)
    {
        if (string.IsNullOrEmpty(text))
        {
            return "";
        }

        var safe = text[0] is '=' or '+' or '-' or '@' or '\t' or '\r' ? "'" + text : text;
        return safe.IndexOfAny([',', '"', '\r', '\n']) >= 0 ? $"\"{safe.Replace("\"", "\"\"")}\"" : safe;
    }
}
