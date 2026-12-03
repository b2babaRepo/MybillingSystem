using System.Globalization;
using System.Text.Json;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Planner;

namespace GroceryKhata.Api.Common;

/// <summary>One field compared on one line: what was expected, what the reader gave, and whether they agree.</summary>
public sealed record FieldCheck(string Field, string? Expected, string? Got, bool Right);

/// <summary>How one sample read: every field checked, plus lines the reader made up (in its read, not in the answer).</summary>
public sealed record SampleScore(string Sample, IReadOnlyList<FieldCheck> Checks, int ExtraLines)
{
    public int Right => Checks.Count(c => c.Right);

    public decimal Percent => Checks.Count == 0 ? 100 : decimal.Round(100m * Right / Checks.Count, 1);
}

/// <summary>
/// Scores the AI readers against a golden set: real lists and bills with the right answer written down. Lines are
/// paired by name (shared words), each expected field is compared (numbers to the paisa, text ignoring case and
/// spaces), a missing line fails all its fields, and lines the reader invented are counted. Only fields the answer
/// gives are checked, so an answer can be as short as the names and quantities.
/// </summary>
public static class AiAccuracy
{
    public static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web);

    /// <summary>The right answer for a customer's list: each line's common name, quantity and unit.</summary>
    public sealed record ListAnswer(IReadOnlyList<ListAnswerLine> Lines);

    public sealed record ListAnswerLine(string Name, decimal? Quantity = null, string? Unit = null);

    /// <summary>The right answer for a supplier bill. <see cref="Medical"/>: read as a medical shop's bill.</summary>
    public sealed record BillAnswer(IReadOnlyList<BillAnswerLine> Lines, string? SupplierName = null, string? BillNo = null, decimal? GrandTotal = null, bool Medical = false);

    public sealed record BillAnswerLine(string Name, decimal? Quantity = null, decimal? Rate = null, decimal? Mrp = null, decimal? GstRate = null, string? BatchNo = null, string? ExpiryMonth = null, decimal? DiscountPercent = null);

    public static SampleScore ScoreList(string sample, ListAnswer answer, IReadOnlyList<ReadLine> read)
    {
        var checks = new List<FieldCheck>();
        var used = new HashSet<int>();
        foreach (var want in answer.Lines)
        {
            var at = Pair(want.Name, read.Select(r => r.Name + " " + r.Said).ToList(), used);
            var got = at is { } i ? read[i] : null;
            checks.Add(new("item", want.Name, got?.Name, got is not null));
            if (want.Quantity is { } q) checks.Add(Number($"{want.Name}: quantity", q, got?.Quantity));
            if (want.Unit is { } u) checks.Add(Text($"{want.Name}: unit", u, got?.Unit?.ToString()));
        }

        return new(sample, checks, read.Count - used.Count);
    }

    public static SampleScore ScoreBill(string sample, BillAnswer answer, InvoiceGuess read)
    {
        var checks = new List<FieldCheck>();
        if (answer.SupplierName is { } s) checks.Add(new("supplier", s, read.SupplierName, read.SupplierName is { } g && Shares(s, g)));
        if (answer.BillNo is { } b) checks.Add(Text("bill no", b, read.BillNo));
        if (answer.GrandTotal is { } t) checks.Add(Number("grand total", t, read.GrandTotal));
        var used = new HashSet<int>();
        foreach (var want in answer.Lines)
        {
            var at = Pair(want.Name, read.Lines.Select(l => l.Name).ToList(), used);
            var got = at is { } i ? read.Lines[i] : null;
            checks.Add(new("line", want.Name, got?.Name, got is not null));
            void Num(string field, decimal? expected, decimal? value)
            {
                if (expected is { } e) checks.Add(Number($"{want.Name}: {field}", e, value));
            }

            Num("quantity", want.Quantity, got?.Quantity);
            Num("rate", want.Rate, got?.Rate);
            Num("mrp", want.Mrp, got?.Mrp);
            Num("gst", want.GstRate, got?.GstRate);
            Num("discount", want.DiscountPercent, got?.DiscountPercent);
            if (want.BatchNo is { } batch) checks.Add(Text($"{want.Name}: batch", batch, got?.BatchNo));
            if (want.ExpiryMonth is { } expiry) checks.Add(new($"{want.Name}: expiry", expiry, got?.ExpiryMonth,
                got?.ExpiryMonth is { } e2 && MonthOf(e2) is { } a && MonthOf(expiry) is { } b2 && a == b2));
        }

        return new(sample, checks, read.Lines.Count - used.Count);
    }

    /// <summary>Per field kind across samples ("quantity", "rate", …): right out of checked.</summary>
    public static IReadOnlyList<(string Field, int Right, int Of)> ByField(IEnumerable<SampleScore> scores) =>
        scores.SelectMany(s => s.Checks).GroupBy(c => c.Field.Contains(": ") ? c.Field[(c.Field.LastIndexOf(": ", StringComparison.Ordinal) + 2)..] : c.Field)
            .Select(g => (g.Key, g.Count(c => c.Right), g.Count())).OrderBy(x => x.Key).ToList();

    /// <summary>The unused read line sharing most words with the name (at least one real word), or null.</summary>
    private static int? Pair(string name, IReadOnlyList<string> read, HashSet<int> used)
    {
        var want = Words(name);
        var best = Enumerable.Range(0, read.Count).Where(i => !used.Contains(i))
            .Select(i => (i, Shared: Words(read[i]).Intersect(want).Count())).Where(x => x.Shared > 0)
            .OrderByDescending(x => x.Shared).Select(x => (int?)x.i).FirstOrDefault();
        if (best is { } b) used.Add(b);
        return best;
    }

    /// <summary>An expiry month in any common form: 2027-11, 11/2027, 11/27, NOV-27, Nov 2027.</summary>
    public static DateOnly? MonthOf(string text)
    {
        var t = text.Trim().ToUpperInvariant().Replace('.', '/').Replace(' ', '-');
        string[] forms = ["yyyy-MM", "MM/yyyy", "M/yyyy", "MM/yy", "M/yy", "MM-yyyy", "MM-yy", "MMM-yy", "MMM-yyyy", "MMM/yy", "MMM/yyyy", "MMMyy", "MMMyyyy"];
        return DateTime.TryParseExact(t, forms, CultureInfo.InvariantCulture, DateTimeStyles.None, out var d) ? new DateOnly(d.Year, d.Month, 1) : null;
    }

    private static bool Shares(string a, string b) => Words(a).Intersect(Words(b)).Any();

    private static HashSet<string> Words(string text) =>
        text.ToLowerInvariant().Split([' ', ',', '.', '-', '/', '(', ')', '\'', '"'], StringSplitOptions.RemoveEmptyEntries).Where(w => w.Length > 1 || char.IsDigit(w[0])).ToHashSet();

    private static FieldCheck Number(string field, decimal expected, decimal? got) =>
        new(field, expected.ToString(CultureInfo.InvariantCulture), got?.ToString(CultureInfo.InvariantCulture), got is { } g && Math.Abs(g - expected) < 0.01m);

    private static FieldCheck Text(string field, string expected, string? got) =>
        new(field, expected, got, got is { } g && Squash(g) == Squash(expected));

    private static string Squash(string s) => new(s.Where(char.IsLetterOrDigit).Select(char.ToLowerInvariant).ToArray());
}
