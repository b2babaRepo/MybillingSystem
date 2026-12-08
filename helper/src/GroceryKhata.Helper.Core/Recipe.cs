using System.Security.Cryptography;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace GroceryKhata.Helper.Core;

/// <summary>How one field is filled: typed text, a picked option, a tick, a date, or a lookup that must find exactly one match.</summary>
[JsonConverter(typeof(JsonStringEnumConverter<FieldKind>))]
public enum FieldKind
{
    Text,
    Select,
    Check,
    Date,
    Lookup,
}

/// <param name="Name">Our name for the field ("party"), for the self-test report.</param>
/// <param name="Source">Where the value comes from (see <see cref="FillPlan"/>): "party", "line.quantity", or "=Fixed text".</param>
/// <param name="Required">Stop when there is no value for it; otherwise an empty value leaves the field alone.</param>
/// <param name="Reloads">The page reloads part of itself after this field changes (WebForms): wait before the next one.</param>
public sealed record RecipeField(string Name, string Selector, FieldKind Kind, string Source, bool Required = false, bool Reloads = false, string? DateFormat = null);

/// <param name="Input">Where the lookup text is typed.</param>
/// <param name="Suggestions">The suggestion items that appear; exactly one must match the value, or the helper stops.</param>
public sealed record RecipeLookup(string Input, string Suggestions);

/// <summary>
/// The portal's own search for a sale already entered (Quick Search → Distributor Sales). After a search the page
/// must show either result rows or the "no records" sign: anything else means the search failed, and the helper stops.
/// The cells are read from each result row.
/// </summary>
public sealed record RecipeSearch(string Url, string InvoiceInput, string SearchButton, string ResultRows, string NoResults, string InvoiceCell, string DateCell,
    string TrnNoCell, string? PartyCell = null, string DateFormat = "dd/MM/yyyy");

/// <summary>
/// How the portal says a sale was saved after the dealer's Submit: the element that appears, and how to read the new
/// Trn No from it (<see cref="TrnNoPattern"/>: a regular expression whose first group is the number).
/// </summary>
public sealed record RecipeSuccess(string Selector, string TrnNoPattern);

/// <summary>
/// The portal's claim form. The portal fills the claim's item list by itself from the period's Distributor Sales, so
/// only the header is filled (Ref No, Ref Date, period, amount, remarks). <see cref="SentSelector"/> is the portal's
/// "Claim Is Sent" button: the helper never clicks it. <see cref="Success"/> reads the DC number the portal gives.
/// </summary>
public sealed record RecipeClaim(string FormUrl, IReadOnlyList<RecipeField> Fields, string SentSelector, RecipeSuccess Success);

/// <summary>
/// The portal's Place Order screen: header fields, item lines (the same engine as sales), the total to read back, and
/// Submit, which the helper never clicks. <see cref="Search"/> finds an order already placed with our PO number
/// (its invoice input and cell hold the PO number here), so an order is never placed twice.
/// </summary>
public sealed record RecipeOrder(string FormUrl, IReadOnlyList<RecipeField> Header, RecipeLines Lines, string TotalSelector, string SubmitSelector, RecipeSearch Search,
    RecipeSuccess Success, RecipeOrderStatus? Status = null);

/// <summary>
/// Where an order's status is in the order search's result row, and the portal's words for each status mapped to
/// ours (notReceived, partInTransit, partDelivered, fullInTransit, fulfilled, cancelled). Read only.
/// </summary>
public sealed record RecipeOrderStatus(string StatusCell, IReadOnlyDictionary<string, string> Statuses, string? TransporterCell = null, string? LrNoCell = null,
    string? VehicleCell = null);

public sealed record RecipeLogin(string Url, string UserSelector, string PasswordSelector, string SubmitSelector, string LoggedInSelector);

/// <param name="AddButton">Adds an empty item row (or opens the item form).</param>
/// <param name="Rows">Each item row already added: counted after every line, to be sure it went in once.</param>
/// <param name="SaveButton">Saves the item into the grid (null when the row is typed in place).</param>
public sealed record RecipeLines(string AddButton, string Rows, IReadOnlyList<RecipeField> Fields, string? SaveButton = null);

/// <summary>
/// How a company's portal form is filled, field by field, in order: where each field is, what goes in it, where to wait
/// for the page to reload. It is data, not code, signed by us so the helper can tell if anyone changed it.
/// <see cref="SubmitSelector"/> marks the Submit button: the helper never clicks it.
/// <see cref="ExpectedDialogs"/>: words of the pop-ups the portal is known to show ("Record saved"); any other pop-up stops the helper.
/// <see cref="Confirmed"/>: the field locations were checked on the real portal with a dealer (plan Step 0).
/// </summary>
public sealed record Recipe(
    string Kind, int Version, bool Confirmed, IReadOnlyList<string> AllowedHosts, RecipeLogin Login, string FormUrl, string SubmitSelector, string BusySelector,
    IReadOnlyList<RecipeField> Header, RecipeLines Lines, string TotalSelector, IReadOnlyDictionary<string, RecipeLookup> Lookups, RecipeSearch Search,
    RecipeSuccess Success, IReadOnlyList<string>? ExpectedDialogs = null, int Width = 1366, int Height = 768, RecipeClaim? Claim = null, RecipeOrder? Order = null)
{
    internal static readonly JsonSerializerOptions Json = new(JsonSerializerDefaults.Web) { WriteIndented = true };

    public IEnumerable<RecipeField> AllFields => Header.Concat(Lines.Fields);
}

/// <summary>A recipe was changed after we signed it, or names a site the helper may not open.</summary>
public sealed class RecipeRefusedException(string message) : Exception(message);

public static class RecipeFile
{
    /// <summary>
    /// Reads a recipe only if <paramref name="signature"/> is our ECDSA P-256 / SHA-256 signature over its exact bytes,
    /// and every site it names is one the helper may open.
    /// </summary>
    public static Recipe Open(byte[] json, byte[] signature, string publicKeyPem, HostGuard guard)
    {
        using var key = ECDsa.Create();
        key.ImportFromPem(publicKeyPem);
        if (!key.VerifyData(json, signature, HashAlgorithmName.SHA256))
        {
            throw new RecipeRefusedException("The portal recipe was changed after it was signed. Download the helper again.");
        }

        var recipe = JsonSerializer.Deserialize<Recipe>(json, Recipe.Json) ?? throw new RecipeRefusedException("The portal recipe is empty.");
        foreach (var url in new[] { recipe.Login.Url, recipe.FormUrl, recipe.Claim?.FormUrl, recipe.Order?.FormUrl, recipe.Order?.Search.Url }.OfType<string>())
        {
            if (!guard.Allows(url))
            {
                throw new RecipeRefusedException($"The portal recipe names a site the helper may not open.");
            }
        }

        if (recipe.AllowedHosts.Any(h => !guard.AllowsHost(h)))
        {
            throw new RecipeRefusedException("The portal recipe names a site the helper may not open.");
        }

        return recipe;
    }

    /// <summary>Signs a recipe's exact bytes (our side only; the private key never ships with the helper).</summary>
    public static byte[] Sign(byte[] json, string privateKeyPem)
    {
        using var key = ECDsa.Create();
        key.ImportFromPem(privateKeyPem);
        return key.SignData(json, HashAlgorithmName.SHA256);
    }
}

/// <summary>
/// The only sites the helper's browser may open: the company portals it fills, over https. Everything else
/// (adverts, trackers, a link in the portal) is blocked before it loads.
/// </summary>
public sealed class HostGuard(IEnumerable<string> hosts)
{
    /// <summary>Diversey's eBizWiz portal.</summary>
    public static readonly HostGuard Portals = new(["indiacrm.solenis.com"]);

    private readonly HashSet<string> hosts = hosts.Select(h => h.ToLowerInvariant()).ToHashSet();

    public bool AllowsHost(string host) => hosts.Contains(host.ToLowerInvariant());

    public bool Allows(string url) => Uri.TryCreate(url, UriKind.Absolute, out var uri) && uri.Scheme == Uri.UriSchemeHttps && AllowsHost(uri.Host);
}
