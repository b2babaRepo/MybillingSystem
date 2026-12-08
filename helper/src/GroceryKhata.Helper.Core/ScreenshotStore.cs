using System.Text;

namespace GroceryKhata.Helper.Core;

/// <summary>
/// Screenshots and debug traces on the dealer's PC only, under screenshots\company\month\invoice (traces in the same
/// folder). Deleted after <see cref="HelperSettings.ScreenshotDays"/> days (90 unless changed). Never sent to our server.
/// </summary>
public sealed class ScreenshotStore(HelperPaths paths, TimeProvider clock)
{
    public string Root => Path.Combine(paths.Root, "screenshots");

    /// <summary>"Diversey India" · 2026-11 · "2026-27/0457" → screenshots\Diversey India\2026-11\2026-27-0457.</summary>
    public string FolderFor(string company, DateOnly billDate, string billNo) =>
        Path.Combine(Root, Safe(company), billDate.ToString("yyyy-MM", System.Globalization.CultureInfo.InvariantCulture), Safe(billNo));

    /// <summary>Deletes files older than <paramref name="days"/> days and any folders left empty; returns how many files went.</summary>
    public int Prune(int days)
    {
        if (!Directory.Exists(Root))
        {
            return 0;
        }

        var cutoff = clock.GetUtcNow().UtcDateTime.AddDays(-days);
        var gone = 0;
        foreach (var file in Directory.EnumerateFiles(Root, "*", SearchOption.AllDirectories).ToList())
        {
            if (File.GetLastWriteTimeUtc(file) < cutoff)
            {
                File.Delete(file);
                gone++;
            }
        }

        foreach (var dir in Directory.EnumerateDirectories(Root, "*", SearchOption.AllDirectories).OrderByDescending(d => d.Length).ToList())
        {
            if (!Directory.EnumerateFileSystemEntries(dir).Any())
            {
                Directory.Delete(dir);
            }
        }

        return gone;
    }

    private static string Safe(string name)
    {
        var bad = Path.GetInvalidFileNameChars();
        var text = new StringBuilder();
        foreach (var c in name.Trim())
        {
            text.Append(bad.Contains(c) ? '-' : c);
        }

        return text.Length == 0 ? "-" : text.ToString().TrimEnd('.', ' ');
    }
}
