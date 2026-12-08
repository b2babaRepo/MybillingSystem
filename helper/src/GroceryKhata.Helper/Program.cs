using GroceryKhata.Helper.Core;
using Velopack;

namespace GroceryKhata.Helper;

internal static class Program
{
    [STAThread]
    private static void Main()
    {
        // Velopack's install, update and uninstall hooks run first and may exit here.
        VelopackApp.Build().Run();
        ApplicationConfiguration.Initialize();
        var paths = HelperPaths.ForCurrentUser();
        paths.Ensure();
        var log = new HelperLog(paths, TimeProvider.System);
        log.Prune();
        log.Write("start");
        Application.Run(new MainForm(paths, log));
    }
}
