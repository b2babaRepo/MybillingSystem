using System.Security.Cryptography;
using GroceryKhata.Helper.Core;

// Our side only. keygen: makes the signing key (keep it off the repo) and prints the public key for RecipeKey.cs.
// sign: writes <recipe>.sig next to the recipe after checking it opens with that key for the real portals.
switch (args)
{
    case ["keygen", var privatePath]:
        if (File.Exists(privatePath))
        {
            Console.Error.WriteLine("A key is already there: not replaced.");
            return 1;
        }

        using (var key = ECDsa.Create(ECCurve.NamedCurves.nistP256))
        {
            Directory.CreateDirectory(Path.GetDirectoryName(Path.GetFullPath(privatePath))!);
            File.WriteAllText(privatePath, key.ExportPkcs8PrivateKeyPem());
            Console.WriteLine(key.ExportSubjectPublicKeyInfoPem());
        }

        return 0;
    case ["sign", var recipePath, var privatePath]:
        var json = File.ReadAllBytes(recipePath);
        var signature = RecipeFile.Sign(json, File.ReadAllText(privatePath));
        RecipeFile.Open(json, signature, RecipeKey.PublicPem, HostGuard.Portals);
        File.WriteAllBytes(recipePath + ".sig", signature);
        Console.WriteLine($"Signed {recipePath}");
        return 0;
    default:
        Console.Error.WriteLine("Use: RecipeSigner keygen <private.pem> | RecipeSigner sign <recipe.json> <private.pem>");
        return 2;
}
