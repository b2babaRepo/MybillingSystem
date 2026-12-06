namespace GroceryKhata.Helper.Core;

/// <summary>
/// Our public key for portal recipes: a recipe opens only if signed with the matching private key, which is kept off
/// the repository (tools/RecipeSigner keygen made it in the signer's own profile folder).
/// </summary>
public static class RecipeKey
{
    public const string PublicPem = """
-----BEGIN PUBLIC KEY-----
MFkwEwYHKoZIzj0CAQYIKoZIzj0DAQcDQgAETfwCdugLsZ3iOJ1k7iiWCZwmTDnF
OmOAHVtTh6zHIVHtU6/Qk498/0t8YmYocHxESHGZ7d0N3xk/xPW9PvT9fg==
-----END PUBLIC KEY-----
""";
}
