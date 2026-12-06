namespace GroceryKhata.Helper.Core;

/// <summary>
/// Where the helper keeps its things: one folder per Windows user under %LocalAppData%, so no admin rights are needed
/// and another user on the same PC sees nothing. Tests give their own folder.
/// </summary>
public sealed class HelperPaths(string root)
{
    public static HelperPaths ForCurrentUser() =>
        new(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "GroceryKhata", "PortalHelper"));

    public string Root { get; } = root;

    public string Secrets => Path.Combine(Root, "secrets");

    public string Logs => Path.Combine(Root, "logs");

    public string Settings => Path.Combine(Root, "settings.json");

    public void Ensure()
    {
        Directory.CreateDirectory(Root);
        Directory.CreateDirectory(Secrets);
        Directory.CreateDirectory(Logs);
    }
}
