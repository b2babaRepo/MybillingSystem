using Velopack;
using Velopack.Sources;

namespace GroceryKhata.Helper;

/// <summary>Checks our server for a newer helper and applies it on the next start. Any failure just leaves this version running.</summary>
internal static class Updates
{
    public static async Task<string?> CheckAsync(string serverUrl)
    {
        try
        {
            var manager = new UpdateManager(new SimpleWebSource(serverUrl.TrimEnd('/') + "/helper/updates"));
            if (!manager.IsInstalled)
            {
                return null;
            }

            var update = await manager.CheckForUpdatesAsync();
            if (update is null)
            {
                return null;
            }

            await manager.DownloadUpdatesAsync(update);
            manager.WaitExitThenApplyUpdates(update, silent: true, restart: false);
            return update.TargetFullRelease.Version.ToString();
        }
        catch (Exception)
        {
            return null;
        }
    }
}
