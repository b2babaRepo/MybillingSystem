using System.Text.Json;
using System.Text.Json.Serialization;

namespace GroceryKhata.Helper.Core;

/// <summary>Where one invoice stands in the portal, as this PC saw it.</summary>
[JsonConverter(typeof(JsonStringEnumConverter<InvoiceState>))]
public enum InvoiceState
{
    Pending,
    Checking,
    Filling,
    WaitingForDealer,
    Submitted,
    Reported,
    AlreadyInPortal,
    Failed,
    Skipped,
}

public sealed record JournalEntry(InvoiceState State, DateTimeOffset At, string? PortalTrnNo = null, string? Stop = null);

/// <summary>
/// Each invoice's state on this PC, keyed by company + invoice no. + date, saved after every change so a crash or a
/// dropped network leaves a true record. An invoice left in Filling, WaitingForDealer or Submitted is in doubt: it is
/// searched for in the portal again before anything is retried.
/// </summary>
public sealed class InvoiceJournal(HelperPaths paths, TimeProvider clock)
{
    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { WriteIndented = true };
    private Dictionary<string, JournalEntry>? entries;

    public static string Key(Guid companyId, string invoiceNo, DateOnly date) => $"{companyId:N}|{invoiceNo}|{date:yyyy-MM-dd}";

    private string File => Path.Combine(paths.Root, "journal.json");

    private Dictionary<string, JournalEntry> Entries => entries ??= System.IO.File.Exists(File)
        ? JsonSerializer.Deserialize<Dictionary<string, JournalEntry>>(System.IO.File.ReadAllText(File), Json) ?? []
        : [];

    public JournalEntry? Get(string key) => Entries.GetValueOrDefault(key);

    /// <summary>Left mid-way by a crash or a dropped line: the portal may or may not have it.</summary>
    public bool InDoubt(string key) => Get(key)?.State is InvoiceState.Checking or InvoiceState.Filling or InvoiceState.WaitingForDealer or InvoiceState.Submitted;

    public void Set(string key, InvoiceState state, string? trnNo = null, string? stop = null)
    {
        Entries[key] = new JournalEntry(state, clock.GetUtcNow(), trnNo ?? Get(key)?.PortalTrnNo, stop);
        paths.Ensure();
        // Written whole to a new file, then swapped in: a crash mid-write never leaves half a journal.
        var temp = File + ".tmp";
        System.IO.File.WriteAllText(temp, JsonSerializer.Serialize(Entries, Json));
        System.IO.File.Move(temp, File, overwrite: true);
    }
}
