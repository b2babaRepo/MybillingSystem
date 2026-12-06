using System.Globalization;
using System.IO.Compression;

namespace GroceryKhata.Helper.Core;

/// <summary>
/// The helper's log. By its shape it can hold only a step name, an ID and a count: never a party name, an amount or a
/// password. One file a day; files older than 14 days are deleted. Nothing is uploaded: the dealer can export a zip
/// ("Export diagnostics") and send it if asked.
/// </summary>
public sealed class HelperLog(HelperPaths paths, TimeProvider clock)
{
    public const int KeepDays = 14;

    /// <summary>A step name is a short code like "pair.ok" or "fill.bill": letters, digits, dots, dashes only.</summary>
    public void Write(string step, Guid? id = null, int? count = null)
    {
        if (step.Length is 0 or > 40 || !step.All(c => char.IsAsciiLetterOrDigit(c) || c is '.' or '-' or '_'))
        {
            throw new ArgumentException("A log step is a short code, never free text.", nameof(step));
        }

        paths.Ensure();
        var now = clock.GetUtcNow();
        var line = string.Join(' ', new[] { now.ToString("O", CultureInfo.InvariantCulture), step, id is { } i ? $"id={i:N}" : null, count is { } c ? $"n={c}" : null }.OfType<string>());
        File.AppendAllText(Path.Combine(paths.Logs, $"{now:yyyy-MM-dd}.log"), line + Environment.NewLine);
    }

    /// <summary>Deletes log files older than <see cref="KeepDays"/> days; returns how many went.</summary>
    public int Prune()
    {
        if (!Directory.Exists(paths.Logs))
        {
            return 0;
        }

        var oldest = DateOnly.FromDateTime(clock.GetUtcNow().UtcDateTime).AddDays(-KeepDays);
        var gone = 0;
        foreach (var file in Directory.GetFiles(paths.Logs, "*.log"))
        {
            if (DateOnly.TryParseExact(Path.GetFileNameWithoutExtension(file), "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var day) && day < oldest)
            {
                File.Delete(file);
                gone++;
            }
        }

        return gone;
    }

    /// <summary>A zip of the logs and the helper's version, for support. Settings and secrets are never in it.</summary>
    public void ExportDiagnostics(string zipPath, string version)
    {
        paths.Ensure();
        using var zip = ZipFile.Open(zipPath, ZipArchiveMode.Create);
        foreach (var file in Directory.GetFiles(paths.Logs, "*.log"))
        {
            zip.CreateEntryFromFile(file, "logs/" + Path.GetFileName(file));
        }

        using var about = new StreamWriter(zip.CreateEntry("about.txt").Open());
        about.WriteLine($"Portal helper {version}");
        about.WriteLine($"Windows {Environment.OSVersion.Version}");
        about.WriteLine($"Made {clock.GetUtcNow():O}");
    }
}
