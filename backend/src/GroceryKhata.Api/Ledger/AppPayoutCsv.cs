using System.Globalization;
using System.Text;
using System.Text.RegularExpressions;

namespace GroceryKhata.Api.Ledger;

/// <summary>One payout read off an app's statement: the orders' dates it covers, when and how much reached the bank, its UTR.</summary>
public sealed record AppPayoutDraft(DateOnly From, DateOnly To, DateOnly? PaidOn, decimal Received, string? Reference, int Rows);

/// <summary>
/// Reads the payout statements Swiggy and Zomato's partner apps let a restaurant download. Their columns change name
/// from time to time, so the header is read by the words used for each field. A statement with one row per payout
/// (a period and the amount) and one with a row per order (the order's date and its net payout) both work: rows are
/// grouped by UTR, or by payout date when there is none.
/// </summary>
public static class AppPayoutCsv
{
    public const int MaxChars = 500_000;

    // Checked in this order, so "payout date" is the date paid and not the amount, and "order date" is not the period.
    private static readonly (string Key, string[] Words)[] Columns =
    [
        ("paidOn", ["payout date", "settlement date", "utr date", "paid on", "credited on", "credit date", "transfer date", "payment date"]),
        ("from", ["period start", "start date", "from date", "week start", "from", "cycle start"]),
        ("to", ["period end", "end date", "to date", "week end", "to", "cycle end"]),
        ("orderDate", ["order date", "order time", "ordered at", "date"]),
        ("reference", ["utr", "utr no", "utr number", "payout id", "settlement id", "transaction id", "reference", "ref no"]),
        ("amount", ["net payout", "final payout", "payout amount", "settlement amount", "amount credited", "amount transferred", "net amount", "net payable", "amount paid", "payout", "amount"]),
    ];

    private static readonly string[] DateFormats =
    [
        "yyyy-MM-dd", "dd-MM-yyyy", "dd/MM/yyyy", "d/M/yyyy", "d-M-yyyy", "dd-MMM-yyyy", "d-MMM-yyyy", "dd MMM yyyy", "d MMM yyyy", "dd-MMM-yy", "dd/MM/yy",
        "MMM d, yyyy", "yyyy/MM/dd",
    ];

    public static (List<AppPayoutDraft> Found, string? Problem) Read(string text)
    {
        var lines = text.Replace("\r\n", "\n").Replace('\r', '\n').Split('\n').Where(l => l.Trim().Length > 0).ToList();
        Dictionary<string, int>? header = null;
        var separator = ',';
        var start = 0;
        for (var i = 0; i < Math.Min(lines.Count, 15) && header is null; i++)
        {
            separator = new[] { ',', '\t', ';' }.OrderByDescending(c => lines[i].Count(x => x == c)).First();
            header = Header(Cells(lines[i], separator));
            start = i + 1;
        }

        if (header is null || !header.ContainsKey("amount"))
        {
            return ([], "No payout columns found: the file needs a header with the payout amount and the dates (like Net payout, UTR, Payout date, Order date).");
        }

        if (!header.ContainsKey("orderDate") && !(header.ContainsKey("from") && header.ContainsKey("to")))
        {
            return ([], "The file needs the orders' dates: an order date, or a period from and to.");
        }

        var rows = new List<(DateOnly From, DateOnly To, DateOnly? PaidOn, decimal Amount, string? Reference)>();
        foreach (var line in lines.Skip(start))
        {
            var cells = Cells(line, separator);
            string? Cell(string key) => header.TryGetValue(key, out var at) && at < cells.Count && cells[at].Length > 0 ? cells[at] : null;
            if (Number(Cell("amount")) is not { } amount)
            {
                continue; // totals, notes, blank rows
            }

            var from = Date(Cell("from")) ?? Date(Cell("orderDate"));
            var to = Date(Cell("to")) ?? Date(Cell("orderDate"));
            if (from is null || to is null)
            {
                continue;
            }

            var reference = Cell("reference") is { } r ? Regex.Replace(r, @"\s+", "") is var clean && clean.Length > 40 ? clean[..40] : clean : null;
            rows.Add((from.Value, to.Value, Date(Cell("paidOn")), amount, reference));
        }

        if (rows.Count == 0)
        {
            return ([], "No payout rows with a date and an amount were found.");
        }

        var found = rows.GroupBy(r => r.Reference ?? $"paid:{r.PaidOn}")
            .Select(g => new AppPayoutDraft(g.Min(r => r.From), g.Max(r => r.To), g.Select(r => r.PaidOn).FirstOrDefault(p => p is not null), g.Sum(r => r.Amount),
                g.First().Reference, g.Count()))
            .Where(d => d.Received > 0)
            .OrderBy(d => d.From).ToList();
        return found.Count > 200 ? ([], "More than 200 payouts in one file: split it.") : (found, null);
    }

    private static Dictionary<string, int>? Header(IReadOnlyList<string> cells)
    {
        var found = new Dictionary<string, int>();
        for (var i = 0; i < cells.Count; i++)
        {
            var cell = Regex.Replace(cells[i].ToLowerInvariant().Replace("_", " ").Replace(".", " ").Replace("(", " ").Replace(")", " ").Replace("₹", " "), @"\s+", " ").Trim();
            if (cell.Length == 0) continue;
            foreach (var (key, words) in Columns)
            {
                if (!found.ContainsKey(key) && words.Any(w => cell == w || cell.StartsWith(w + " ", StringComparison.Ordinal) || (w.Contains(' ') && cell.Contains(w, StringComparison.Ordinal))))
                {
                    found[key] = i;
                    break;
                }
            }
        }

        return found.Count >= 2 ? found : null;
    }

    private static List<string> Cells(string line, char separator)
    {
        var cells = new List<string>();
        var cell = new StringBuilder();
        var quoted = false;
        for (var i = 0; i < line.Length; i++)
        {
            var c = line[i];
            if (quoted)
            {
                if (c == '"' && i + 1 < line.Length && line[i + 1] == '"') { cell.Append('"'); i++; }
                else if (c == '"') quoted = false;
                else cell.Append(c);
            }
            else if (c == '"') quoted = true;
            else if (c == separator) { cells.Add(cell.ToString().Trim()); cell.Clear(); }
            else cell.Append(c);
        }

        cells.Add(cell.ToString().Trim());
        return cells;
    }

    private static decimal? Number(string? text)
    {
        if (text is null) return null;
        var clean = text.Replace("₹", "").Replace("INR", "").Replace(",", "").Replace(" ", "").Trim();
        var negative = clean.StartsWith('(') && clean.EndsWith(')');
        clean = clean.Trim('(', ')');
        return decimal.TryParse(clean, NumberStyles.Number, CultureInfo.InvariantCulture, out var n) && Math.Abs(n) <= Common.Money.MaxAmount
            ? decimal.Round(negative ? -n : n, 2) : null;
    }

    private static DateOnly? Date(string? text)
    {
        if (text is null) return null;
        // A date with a time ("2026-12-09 21:14:05" or "09-12-2026 9:14 PM"): the date part is enough.
        var part = text.Trim().Split(' ', 'T') is var bits && bits.Length > 1 && !char.IsLetter(bits[1].FirstOrDefault()) ? bits[0] : text.Trim();
        foreach (var candidate in new[] { part, text.Trim() })
        {
            if (DateTime.TryParseExact(candidate, DateFormats, CultureInfo.InvariantCulture, DateTimeStyles.AllowWhiteSpaces, out var d)) return DateOnly.FromDateTime(d);
        }

        return null;
    }
}
