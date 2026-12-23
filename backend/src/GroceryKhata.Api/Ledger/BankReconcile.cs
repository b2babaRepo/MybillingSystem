using System.Globalization;
using System.Text.RegularExpressions;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Identity;
using GroceryKhata.Api.Persistence;
using Microsoft.AspNetCore.Http.HttpResults;

namespace GroceryKhata.Api.Ledger;

/// <summary>One line of the bank's statement, as read from its file: money in is positive, money out negative.</summary>
public sealed record BankStatementLine(DateOnly Date, string Narration, string? Reference, decimal Amount, decimal? Balance);

/// <summary>A statement line and the bank book line it matched.</summary>
public sealed record ReconciledPair(BankStatementLine Bank, BankBookLine Book);

/// <summary>
/// The bank reconciliation for a period: what matched, what the bank has that the books don't (bank charges, interest,
/// a card settlement, a payment not entered), and what the books have that the bank doesn't yet (a cheque not cleared,
/// a UPI entered twice). <see cref="Difference"/> is the bank's closing balance less the books', 0 when all is explained.
/// </summary>
public sealed record BankReconciliation(
    DateOnly From, DateOnly To, string Account, decimal BookClosing, decimal? BankClosing, int Rows,
    IReadOnlyList<ReconciledPair> Matched, IReadOnlyList<BankStatementLine> OnlyInBank, IReadOnlyList<BankBookLine> OnlyInBooks,
    decimal OnlyInBankTotal, decimal OnlyInBooksTotal, decimal? Difference, IReadOnlyList<string> Skipped);

public sealed record BankReconcileRequest(string? From, string? To, string? Account, string? Csv);

/// <summary>
/// Bank reconciliation (BRS): the owner downloads the bank statement as CSV from net banking and the app ticks it
/// against the bank book. Nothing is saved: the same file gives the same answer, and a new file a fresh one.
/// </summary>
public static class BankReconcile
{
    /// <summary>A statement line and a book line this many days apart can still be the same money (UPI settles next day).</summary>
    private const int DaysApart = 3;

    public static IEndpointRouteBuilder MapBankReconcile(this IEndpointRouteBuilder app)
    {
        app.MapPost("/api/v1/bank-book/reconcile", ReconcileAsync).WithTags("Khata").RequireAuthorization(AppPolicies.ShopOwner);
        return app;
    }

    private static async Task<IResult> ReconcileAsync(BankReconcileRequest request, AppDbContext db, ITenantContext tenant, TimeProvider clock, CancellationToken ct)
    {
        if (request.Csv is not { Length: > 0 and <= 2_000_000 })
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Csv"] = ["Choose the bank statement file (CSV, up to 2 MB)."] });
        }

        var (rows, skipped) = Parse(request.Csv);
        if (rows.Count == 0)
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Csv"] = ["No statement lines found: the file needs date, narration and debit/credit (or amount) columns."] });
        }

        // The period: as asked, else the statement's own first and last day.
        var from = request.From ?? rows.Min(r => r.Date).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        var to = request.To ?? rows.Max(r => r.Date).ToString("yyyy-MM-dd", CultureInfo.InvariantCulture);
        if (await BankBook.GetAsync(from, to, request.Account, db, tenant, clock, ct) is not Ok<BankBookDto> { Value: { } book } )
        {
            return TypedResults.ValidationProblem(new Dictionary<string, string[]> { ["Account"] = ["Pick one of the shop's bank accounts and a period of up to a year."] });
        }

        var inPeriod = rows.Where(r => r.Date >= book.From && r.Date <= book.To).ToList();
        var (matched, onlyBank, onlyBooks) = Match(inPeriod, book.Lines);
        var bankClosing = inPeriod.LastOrDefault(r => r.Balance is not null)?.Balance;
        return TypedResults.Ok(new BankReconciliation(
            book.From, book.To, book.Account, book.Closing, bankClosing, inPeriod.Count, matched, onlyBank, onlyBooks,
            onlyBank.Sum(r => r.Amount), onlyBooks.Sum(l => l.Amount), bankClosing is { } bc ? bc - book.Closing : null, skipped));
    }

    /// <summary>
    /// Pairs each statement line with one book line of the same amount: one that carries the same reference (UTR or
    /// cheque number) first, else the nearest date within <see cref="DaysApart"/> days. Each line is used once.
    /// </summary>
    public static (List<ReconciledPair> Matched, List<BankStatementLine> OnlyInBank, List<BankBookLine> OnlyInBooks) Match(IReadOnlyList<BankStatementLine> bank, IReadOnlyList<BankBookLine> books)
    {
        var free = books.ToList();
        var matched = new List<ReconciledPair>();
        var onlyBank = new List<BankStatementLine>();
        static DateOnly Day(BankBookLine l) => DateOnly.FromDateTime(l.At.ToOffset(IndiaTime.Offset).DateTime);
        // "RTGS SBIN0012345" is kept with how it was sent: the bank prints only the number, so that is looked for.
        static bool Mentions(BankStatementLine r, BankBookLine l) => l.Reference?.Trim().Split(' ')[^1] is { Length: >= 4 } refNo
            && (r.Narration.Contains(refNo, StringComparison.OrdinalIgnoreCase) || (r.Reference?.Contains(refNo, StringComparison.OrdinalIgnoreCase) ?? false));

        // Lines with a reference match go first, so a plain amount match can't take their partner.
        foreach (var row in bank.OrderByDescending(r => free.Any(l => l.Amount == r.Amount && Mentions(r, l))))
        {
            var candidates = free.Where(l => l.Amount == row.Amount && Math.Abs(Day(l).DayNumber - row.Date.DayNumber) <= DaysApart).ToList();
            var best = candidates.FirstOrDefault(l => Mentions(row, l)) ?? candidates.OrderBy(l => Math.Abs(Day(l).DayNumber - row.Date.DayNumber)).FirstOrDefault();
            if (best is null)
            {
                onlyBank.Add(row);
                continue;
            }

            free.Remove(best);
            matched.Add(new ReconciledPair(row, best));
        }

        return (matched.OrderBy(m => m.Bank.Date).ToList(), onlyBank.OrderBy(r => r.Date).ToList(), free);
    }

    /// <summary>
    /// Reads a bank's CSV statement. Banks differ, so columns are found by their headings: a date, a narration
    /// (description, particulars, remarks), a reference (cheque, ref, UTR), withdrawal/debit and deposit/credit amounts
    /// (or one amount with a Dr/Cr column), and the balance. Lines above the heading row and lines that don't read are skipped.
    /// </summary>
    public static (List<BankStatementLine> Rows, List<string> Skipped) Parse(string csv)
    {
        var lines = csv.Replace("\r\n", "\n").Replace('\r', '\n').Split('\n').Select(Split).ToList();
        var headerAt = lines.FindIndex(cells => cells.Any(c => Is(c, "date")) && cells.Any(c => Is(c, "debit", "withdrawal", "credit", "deposit", "amount")));
        var rows = new List<BankStatementLine>();
        var skipped = new List<string>();
        if (headerAt < 0)
        {
            return (rows, ["No heading row with a date and debit/credit columns."]);
        }

        var head = lines[headerAt];
        int Col(params string[] words) => head.FindIndex(c => Is(c, words));
        var date = head.FindIndex(c => Is(c, "date") && !Is(c, "value"));
        if (date < 0) date = Col("date");
        var narration = Col("narration", "description", "particulars", "remarks", "details", "transaction");
        var reference = Col("ref", "cheque", "chq", "utr");
        var debit = Col("debit", "withdrawal");
        var credit = Col("credit", "deposit");
        var amount = debit < 0 && credit < 0 ? Col("amount") : -1;
        var drCr = amount >= 0 ? head.FindIndex(c => Is(c, "dr/cr", "cr/dr", "type", "dr / cr")) : -1;
        var balance = Col("balance");

        for (var i = headerAt + 1; i < lines.Count; i++)
        {
            var cells = lines[i];
            if (cells.All(string.IsNullOrWhiteSpace)) continue;
            string Cell(int c) => c >= 0 && c < cells.Count ? cells[c].Trim() : "";
            if (!TryDate(Cell(date), out var day))
            {
                // Totals and footers at the end of a statement have no date: not a line.
                if (cells.Count(c => c.Trim().Length > 0) > 2 && skipped.Count < 20) skipped.Add($"Line {i + 1}: no date we could read");
                continue;
            }

            decimal? money;
            if (amount >= 0)
            {
                money = Money(Cell(amount)) is { } a ? (Cell(drCr).StartsWith("D", StringComparison.OrdinalIgnoreCase) || Cell(amount).Contains("Dr", StringComparison.OrdinalIgnoreCase) ? -Math.Abs(a) : Math.Abs(a)) : null;
            }
            else
            {
                var dr = Money(Cell(debit)) ?? 0;
                var cr = Money(Cell(credit)) ?? 0;
                money = dr == 0 && cr == 0 ? null : cr - dr;
            }

            if (money is not { } value || value == 0)
            {
                if (skipped.Count < 20) skipped.Add($"Line {i + 1}: no amount");
                continue;
            }

            rows.Add(new BankStatementLine(day, Cell(narration), reference >= 0 && Cell(reference).Length > 0 ? Cell(reference) : null, value, Money(Cell(balance))));
        }

        return (rows, skipped);
    }

    private static bool Is(string cell, params string[] words) => words.Any(w => cell.Trim().Contains(w, StringComparison.OrdinalIgnoreCase));

    private static readonly string[] DateFormats =
        ["dd/MM/yyyy", "d/M/yyyy", "dd-MM-yyyy", "d-M-yyyy", "dd/MM/yy", "dd-MM-yy", "dd-MMM-yyyy", "d-MMM-yyyy", "dd MMM yyyy", "d MMM yyyy", "dd-MMM-yy", "yyyy-MM-dd", "dd.MM.yyyy"];

    private static bool TryDate(string text, out DateOnly day)
    {
        var first = text.Split(' ', 'T') is { Length: > 2 } parts && parts[1].Length == 3 ? text : text.Split(' ', 'T')[0];
        return DateOnly.TryParseExact(first, DateFormats, CultureInfo.InvariantCulture, DateTimeStyles.None, out day)
            || DateOnly.TryParseExact(text, DateFormats, CultureInfo.InvariantCulture, DateTimeStyles.None, out day);
    }

    private static decimal? Money(string text)
    {
        var clean = Regex.Replace(text, @"[^\d.\-]", "");
        return clean.Length > 0 && decimal.TryParse(clean, NumberStyles.Number, CultureInfo.InvariantCulture, out var v) ? decimal.Round(v, 2) : null;
    }

    /// <summary>One CSV line into cells: quoted cells may hold commas and doubled quotes.</summary>
    private static List<string> Split(string line)
    {
        var cells = new List<string>();
        var cell = new System.Text.StringBuilder();
        var quoted = false;
        for (var i = 0; i < line.Length; i++)
        {
            var ch = line[i];
            if (quoted)
            {
                if (ch == '"' && i + 1 < line.Length && line[i + 1] == '"') { cell.Append('"'); i++; }
                else if (ch == '"') quoted = false;
                else cell.Append(ch);
            }
            else if (ch == '"') quoted = true;
            else if (ch == ',') { cells.Add(cell.ToString()); cell.Clear(); }
            else cell.Append(ch);
        }

        cells.Add(cell.ToString());
        return cells;
    }
}
