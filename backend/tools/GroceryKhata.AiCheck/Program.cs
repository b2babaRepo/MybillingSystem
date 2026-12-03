// Scores the app's AI readers against a golden set of real lists and bills, so a prompt or model change can be
// checked before it ships. Usage:
//   dotnet run --project backend/tools/GroceryKhata.AiCheck -- <samples folder> [--report out.md] [--min 90]
// The folder holds lists/ and bills/; each sample (a .txt list, or a .jpg/.png/.webp/.pdf) has <name>.expected.json
// beside it. With ANTHROPIC_API_KEY set, the Claude readers run (the same models and prompts as the app; Ai__Model,
// Ai__PhotoModel and Ai__QuickPhotoModel pick others). Without it, typed lists run through the rules reader and
// photos are skipped. Exit code 1 when the overall score is under --min.
using System.Globalization;
using System.Text;
using System.Text.Json;
using Anthropic;
using GroceryKhata.Api.Common;
using GroceryKhata.Api.Ledger;
using GroceryKhata.Api.Planner;

var folder = args.FirstOrDefault(a => !a.StartsWith("--", StringComparison.Ordinal)) ?? "ai-samples";
string? Option(string name) => args.SkipWhile(a => a != name).Skip(1).FirstOrDefault();
var reportPath = Option("--report");
var min = decimal.TryParse(Option("--min"), CultureInfo.InvariantCulture, out var m) ? m : 0;
if (!Directory.Exists(folder))
{
    Console.Error.WriteLine($"No samples folder at {Path.GetFullPath(folder)}.");
    return 2;
}

var key = Environment.GetEnvironmentVariable("ANTHROPIC_API_KEY");
string Env(string name, string fallback) => Environment.GetEnvironmentVariable(name) is { Length: > 0 } v ? v : fallback;
IOrderReader listReader = key is { Length: > 0 }
    ? new ClaudeOrderReader(new AnthropicClient { ApiKey = key }, Env("Ai__Model", "claude-haiku-5-5"), Env("Ai__PhotoModel", "claude-sonnet-5-5"))
    : new RuleOrderReader();
IInvoiceReader? billReader = key is { Length: > 0 }
    ? new ClaudeInvoiceReader(new AnthropicClient { ApiKey = key }, Env("Ai__QuickPhotoModel", "claude-haiku-5-5"), Env("Ai__PhotoModel", "claude-sonnet-5-5"))
    : null;

var media = new Dictionary<string, string> { [".jpg"] = "image/jpeg", [".jpeg"] = "image/jpeg", [".png"] = "image/png", [".webp"] = "image/webp", [".pdf"] = "application/pdf" };
var scores = new List<(string Kind, SampleScore Score)>();
var skipped = new List<string>();

foreach (var kind in new[] { "lists", "bills" })
{
    var dir = Path.Combine(folder, kind);
    if (!Directory.Exists(dir)) continue;
    foreach (var answerFile in Directory.GetFiles(dir, "*.expected.json").Order())
    {
        var name = Path.GetFileName(answerFile)[..^".expected.json".Length];
        var sample = Directory.GetFiles(dir, name + ".*").FirstOrDefault(f => f != answerFile);
        if (sample is null) { skipped.Add($"{kind}/{name}: no sample file"); continue; }
        var ext = Path.GetExtension(sample).ToLowerInvariant();
        try
        {
            if (kind == "lists")
            {
                var answer = JsonSerializer.Deserialize<AiAccuracy.ListAnswer>(await File.ReadAllTextAsync(answerFile), AiAccuracy.Json)!;
                OrderInput input;
                if (ext == ".txt") input = new(await File.ReadAllTextAsync(sample), null, null);
                else if (media.TryGetValue(ext, out var type) && listReader.CanReadImages) input = new(null, type, Convert.ToBase64String(await File.ReadAllBytesAsync(sample)));
                else { skipped.Add($"{kind}/{name}: photos need ANTHROPIC_API_KEY"); continue; }
                scores.Add((kind, AiAccuracy.ScoreList(name, answer, await listReader.ReadAsync(input, CancellationToken.None))));
            }
            else
            {
                if (billReader is null || !media.TryGetValue(ext, out var type)) { skipped.Add($"{kind}/{name}: bills need ANTHROPIC_API_KEY and a photo or PDF"); continue; }
                var answer = JsonSerializer.Deserialize<AiAccuracy.BillAnswer>(await File.ReadAllTextAsync(answerFile), AiAccuracy.Json)!;
                var b64 = Convert.ToBase64String(await File.ReadAllBytesAsync(sample));
                // As the app does: the quick read, then the careful one when the quick read doesn't add up.
                var guess = await billReader.ReadAsync(type, b64, answer.Medical, careful: false, CancellationToken.None);
                if (InvoicePhotos.NeedsCareful(guess) && await billReader.ReadAsync(type, b64, answer.Medical, careful: true, CancellationToken.None) is { Lines.Count: > 0 } second) guess = second;
                scores.Add((kind, AiAccuracy.ScoreBill(name, answer, guess)));
            }
        }
        catch (Exception e)
        {
            skipped.Add($"{kind}/{name}: {e.GetType().Name}: {e.Message}");
        }
    }
}

var all = scores.Select(s => s.Score).ToList();
var right = all.Sum(s => s.Right);
var of = all.Sum(s => s.Checks.Count);
var overall = of == 0 ? 0 : decimal.Round(100m * right / of, 1);
var md = new StringBuilder();
md.AppendLine("# AI reader accuracy").AppendLine();
md.AppendLine($"Readers: lists `{listReader.Name}`, bills `{(billReader is null ? "skipped (no key)" : Env("Ai__QuickPhotoModel", "claude-haiku-5-5") + " → " + Env("Ai__PhotoModel", "claude-sonnet-5-5"))}`. {all.Count} samples, {right} of {of} fields right: **{overall}%**.").AppendLine();
md.AppendLine("| Field | Right | Of | % |").AppendLine("|---|---:|---:|---:|");
foreach (var (field, r, n) in AiAccuracy.ByField(all)) md.AppendLine($"| {field} | {r} | {n} | {(n == 0 ? 0 : decimal.Round(100m * r / n, 1))} |");
md.AppendLine().AppendLine("| Sample | % | Made-up lines | Wrong |").AppendLine("|---|---:|---:|---|");
foreach (var (kind, s) in scores)
{
    var wrong = string.Join("; ", s.Checks.Where(c => !c.Right).Select(c => $"{c.Field}: want {c.Expected}, got {c.Got ?? "nothing"}"));
    md.AppendLine($"| {kind}/{s.Sample} | {s.Percent} | {s.ExtraLines} | {wrong.Replace("|", "/")} |");
}

if (skipped.Count > 0) md.AppendLine().AppendLine("Skipped:").AppendLine(string.Join("\n", skipped.Select(x => "- " + x)));
Console.WriteLine(md.ToString());
if (reportPath is not null) await File.WriteAllTextAsync(reportPath, md.ToString());
return overall < min ? 1 : 0;
