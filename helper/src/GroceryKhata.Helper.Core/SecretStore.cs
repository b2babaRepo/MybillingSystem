using System.Security.Cryptography;
using System.Text;

namespace GroceryKhata.Helper.Core;

/// <summary>
/// Secrets kept on this PC only, locked to this Windows user with DPAPI (CurrentUser). The portal password and the
/// helper's key to our server are separate files, each with its own extra entropy, so one is never read as the other.
/// Nothing here is ever sent to our server, written to a log, or put on a command line.
/// </summary>
public sealed class SecretStore(HelperPaths paths)
{
    public const string PortalPassword = "portal-password";
    public const string HelperKey = "helper-key";

    /// <summary>The portal's login is per company: "portal-password:{companyId}".</summary>
    public static string PortalPasswordFor(Guid companyId) => $"{PortalPassword}:{companyId:N}";

    public static string PortalUserFor(Guid companyId) => $"portal-user:{companyId:N}";

    public void Save(string name, string secret)
    {
        ArgumentException.ThrowIfNullOrEmpty(secret);
        paths.Ensure();
        var bytes = Encoding.UTF8.GetBytes(secret);
        try
        {
            File.WriteAllBytes(FileFor(name), ProtectedData.Protect(bytes, Entropy(name), DataProtectionScope.CurrentUser));
        }
        finally
        {
            CryptographicOperations.ZeroMemory(bytes);
        }
    }

    /// <summary>The secret, or null when none is kept (or it can't be opened: another user, another PC).</summary>
    public string? Read(string name)
    {
        var file = FileFor(name);
        if (!File.Exists(file))
        {
            return null;
        }

        try
        {
            var bytes = ProtectedData.Unprotect(File.ReadAllBytes(file), Entropy(name), DataProtectionScope.CurrentUser);
            try
            {
                return Encoding.UTF8.GetString(bytes);
            }
            finally
            {
                CryptographicOperations.ZeroMemory(bytes);
            }
        }
        catch (CryptographicException)
        {
            return null;
        }
    }

    public bool Has(string name) => File.Exists(FileFor(name));

    /// <summary>"Forget my portal password": the file is overwritten, then removed.</summary>
    public void Forget(string name)
    {
        var file = FileFor(name);
        if (File.Exists(file))
        {
            File.WriteAllBytes(file, new byte[new FileInfo(file).Length]);
            File.Delete(file);
        }
    }

    private string FileFor(string name) =>
        Path.Combine(paths.Secrets, Convert.ToHexString(SHA256.HashData(Encoding.UTF8.GetBytes(name)))[..24].ToLowerInvariant() + ".bin");

    private static byte[] Entropy(string name) => SHA256.HashData(Encoding.UTF8.GetBytes("GroceryKhata.PortalHelper/" + name));
}
