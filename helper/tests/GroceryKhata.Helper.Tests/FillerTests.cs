using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using GroceryKhata.Helper.Browser;
using GroceryKhata.Helper.Core;
using Microsoft.Playwright;

namespace GroceryKhata.Helper.Tests;

/// <summary>The recipe engine, against a stand-in portal page that behaves like a WebForms form (part-reloads, lookups, an item grid).</summary>
public sealed class FillerTests : IDisposable
{
    private static readonly HostGuard Guard = new(["portal.test"]);
    private readonly string profile = Path.Combine(Path.GetTempPath(), "helper-tests", "profile-" + Guid.NewGuid().ToString("N"));

    public void Dispose()
    {
        try
        {
            Directory.Delete(profile, recursive: true);
        }
        catch (IOException)
        {
        }
    }

    internal static Recipe StandInRecipe(string totalSelector = "#trnTotal") => new(
        Kind: "ebizwiz", Version: 1, Confirmed: true, AllowedHosts: ["portal.test"],
        Login: new RecipeLogin("https://portal.test/login.html", "#user", "#pass", "#login", "#logout"),
        FormUrl: "https://portal.test/form.html", SubmitSelector: "#submit", BusySelector: "#busy",
        Header:
        [
            new("salesType", "#salesType", FieldKind.Select, "salesType", Required: true, Reloads: true),
            new("party", "#party", FieldKind.Lookup, "party", Required: true, Reloads: true),
            new("invoiceNo", "#invoiceNo", FieldKind.Text, "invoiceNo", Required: true),
            new("invoiceDate", "#invoiceDate", FieldKind.Date, "invoiceDate", Required: true),
            new("poNo", "#poNo", FieldKind.Text, "poNo"),
            new("dispatchMode", "#dispatchMode", FieldKind.Select, "dispatchMode"),
            new("remarks", "#remarks", FieldKind.Text, "remarks"),
        ],
        Lines: new RecipeLines("#addLine", "#rows tr",
        [
            new("item", "#item", FieldKind.Lookup, "line.itemCode", Required: true, Reloads: true),
            new("uom", "#uom", FieldKind.Select, "line.uom", Required: true),
            new("qty", "#qty", FieldKind.Text, "line.quantity", Required: true),
            new("rate", "#rate", FieldKind.Text, "line.rate", Required: true),
            new("taxSet", "#taxSet", FieldKind.Select, "line.taxSet", Required: true),
        ], SaveButton: "#saveLine"),
        TotalSelector: totalSelector,
        Lookups: new Dictionary<string, RecipeLookup> { ["party"] = new("#party", "#partyList li"), ["item"] = new("#item", "#itemList li") },
        Search: new RecipeSearch("https://portal.test/search.html", "#q", "#go", "#found tr", "#none:visible", ".inv", ".date", ".trn"),
        Success: new RecipeSuccess("#saved", @"Trn No:\s*(\S+)"));

    internal static Sale Invoice(string party = "SAGAR HOTELS", decimal total = 4720m) => new(
        Guid.NewGuid(), "2026-27/0001", new DateOnly(2026, 11, 14), "Fresh", party, "P-101", null, "PO-77", null, "Road", "VRL", "LR-551", null, null, "Ramesh", null,
        "Our bill 2026-27/0001", 4000m, 720m, total, "pending", null, [],
        [new SaleLine(1, "HHTLFA1", "TASKI R6 2X5L", "34029051", 18m, "S & C GST 18% HSN 34029051", "CASE", 2m, 2000m, 4000m, 720m, 4720m, null)]);

    internal async Task<(PortalFiller Filler, List<string> Blocked)> OpenAsync(Recipe recipe)
    {
        var filler = await PortalFiller.OpenAsync(recipe, Guard, profile, headless: true, pace: Pace.None);
        var blocked = new List<string>();
        filler.Page.RequestFailed += (_, r) => blocked.Add(new Uri(r.Url).Host);
        // The stand-in portal is served from the test's files; every other site still meets the guard.
        await filler.Context.RouteAsync("https://portal.test/**", route => route.FulfillAsync(new RouteFulfillOptions
        {
            ContentType = "text/html",
            Body = File.ReadAllText(Path.Combine(AppContext.BaseDirectory, "StandIn", new Uri(route.Request.Url).Segments[^1])),
        }));
        return (filler, blocked);
    }

    [Fact]
    public async Task In_test_mode_an_invoice_is_filled_line_by_line_checked_against_our_total_and_never_submitted()
    {
        var (filler, blocked) = await OpenAsync(StandInRecipe());
        await using var _ = filler;
        await filler.LoginAsync("dealer", "not-a-real-password");
        Assert.True((await filler.SelfTestAsync()).Ok);

        var result = await filler.FillAsync(FillPlan.For(StandInRecipe(), Invoice()), testMode: true);

        Assert.Equal(new FillResult(true, 4720m, Lines: 1), result);
        var page = filler.Page;
        Assert.Equal(("P-101", "2026-27/0001", "14/11/2026", "Road"),
            (await page.InputValueAsync("#partyCode"), await page.InputValueAsync("#invoiceNo"), await page.InputValueAsync("#invoiceDate"), await page.InputValueAsync("#dispatchMode")));
        Assert.Equal(1, await page.Locator("#rows tr").CountAsync());
        Assert.Equal("HHTLFA1\tCASE\t2\t2000.00\t4720.00", await page.Locator("#rows tr").InnerTextAsync());
        Assert.Equal(1, await page.Locator("#gk-test-shield").CountAsync());
        Assert.False(await page.EvaluateAsync<bool>("() => window.submitted === true"));
        Assert.True(await page.IsVisibleAsync("#gk-test-shield"));
        Assert.Contains("tracker.example", blocked);
    }

    [Fact]
    public async Task A_lookup_with_more_than_one_match_or_a_total_that_differs_stops_the_helper()
    {
        var (filler, _) = await OpenAsync(StandInRecipe());
        await using var __ = filler;
        // "SAGAR" alone is not an exact party in the portal: two parties start with it.
        Assert.Equal(new FillResult(false, null, "lookup", "party"), await filler.FillAsync(FillPlan.For(StandInRecipe(), Invoice(party: "SAGAR")), testMode: true));
        Assert.Equal(new FillResult(false, 4720m, "total", "total", 1), await filler.FillAsync(FillPlan.For(StandInRecipe(), Invoice(total: 4730m)), testMode: true));
    }

    [Fact]
    public async Task The_self_test_names_each_field_the_portal_no_longer_has()
    {
        var recipe = StandInRecipe(totalSelector: "#grandTotal");
        var (filler, _) = await OpenAsync(recipe);
        await using var _ = filler;
        Assert.Equal(["total"], (await filler.SelfTestAsync()).Missing);
    }

    [Fact]
    public void A_recipe_opens_only_with_our_signature_and_only_for_allowed_sites()
    {
        using var key = ECDsa.Create(ECCurve.NamedCurves.nistP256);
        var (priv, pub) = (key.ExportPkcs8PrivateKeyPem(), key.ExportSubjectPublicKeyInfoPem());
        var json = JsonSerializer.SerializeToUtf8Bytes(StandInRecipe(), Recipe.Json);
        var signature = RecipeFile.Sign(json, priv);

        Assert.Equal("https://portal.test/form.html", RecipeFile.Open(json, signature, pub, Guard).FormUrl);
        var changed = Encoding.UTF8.GetBytes(Encoding.UTF8.GetString(json).Replace("#submit", "#other"));
        Assert.Throws<RecipeRefusedException>(() => RecipeFile.Open(changed, signature, pub, Guard));
        // Signed by us, but for a site this helper may not open.
        Assert.Throws<RecipeRefusedException>(() => RecipeFile.Open(json, signature, pub, HostGuard.Portals));

        Assert.True(HostGuard.Portals.Allows("https://indiacrm.solenis.com/eBizWiz/Default.aspx"));
        Assert.False(HostGuard.Portals.Allows("http://indiacrm.solenis.com/"));
        Assert.False(HostGuard.Portals.Allows("https://indiacrm.solenis.com.evil.example/"));
    }

    [Fact]
    public void The_fill_plan_takes_values_from_the_invoice_and_refuses_a_missing_required_one()
    {
        var plan = FillPlan.For(StandInRecipe(), Invoice());
        Assert.Equal(["Fresh", "SAGAR HOTELS", "2026-27/0001", "14/11/2026", "PO-77", "Road", "Our bill 2026-27/0001"], plan.Header.Select(s => s.Value!).ToArray());
        Assert.Equal(["HHTLFA1", "CASE", "2", "2000.00", "S & C GST 18% HSN 34029051"], plan.Lines.Single().Select(s => s.Value!).ToArray());
        Assert.Equal("party", Assert.Throws<MissingValueException>(() => FillPlan.For(StandInRecipe(), Invoice() with { PortalParty = null })).Field);
        Assert.Equal(4720.5m, PortalFiller.Money("₹ 4,720.50"));
    }

    [Fact]
    public void The_shipped_diversey_recipe_is_signed_by_us_for_the_real_portal_and_marked_unconfirmed()
    {
        var folder = Path.Combine(AppContext.BaseDirectory, "..", "..", "..", "..", "..", "recipes");
        var json = File.ReadAllBytes(Path.Combine(folder, "ebizwiz.json"));
        var recipe = RecipeFile.Open(json, File.ReadAllBytes(Path.Combine(folder, "ebizwiz.json.sig")), RecipeKey.PublicPem, HostGuard.Portals);
        Assert.Equal(["indiacrm.solenis.com"], recipe.AllowedHosts);
        // Until a dealer checks the fields on the real portal (plan Step 0), it runs in test mode only.
        Assert.False(recipe.Confirmed);
        Assert.Equal(12, FillPlan.For(recipe, Invoice()).Header.Count);
        Assert.StartsWith("https://indiacrm.solenis.com/", recipe.Search.Url);
        Assert.NotNull(recipe.Success);
    }
}
