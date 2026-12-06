using System.Text.Json;

namespace GroceryKhata.Helper.Core;

public sealed record LinkedCompany(Guid Id, string Name, string? PortalUrl);

/// <summary>
/// The helper's plain settings (no secrets): which server and shop it is linked to, the companies it fills, and
/// whether the portal password is kept or typed every time.
/// </summary>
public sealed record HelperSettings
{
    public string ServerUrl { get; init; } = "https://app.groceryKhata.in";

    public string? Shop { get; init; }

    public string? Device { get; init; }

    public bool CanReport { get; init; }

    public IReadOnlyList<LinkedCompany> Companies { get; init; } = [];

    /// <summary>"Type it myself every time": the portal password is never kept on this PC.</summary>
    public bool AskPasswordEveryTime { get; init; }

    /// <summary>How long screenshots and traces stay on this PC.</summary>
    public int ScreenshotDays { get; init; } = 90;

    private static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { WriteIndented = true };

    public static HelperSettings Load(HelperPaths paths) =>
        File.Exists(paths.Settings) ? JsonSerializer.Deserialize<HelperSettings>(File.ReadAllText(paths.Settings), Json) ?? new() : new();

    public void Save(HelperPaths paths)
    {
        paths.Ensure();
        File.WriteAllText(paths.Settings, JsonSerializer.Serialize(this, Json));
    }
}
