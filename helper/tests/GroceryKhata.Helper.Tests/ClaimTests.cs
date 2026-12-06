using GroceryKhata.Helper.Browser;
using GroceryKhata.Helper.Core;
using Microsoft.Playwright;

namespace GroceryKhata.Helper.Tests;

/// <summary>The claim header against the stand-in portal: filled, never sent by the helper, DC number read after the dealer's click.</summary>
public sealed class ClaimTests : IDisposable
{
    private readonly FillerTests fillers = new();
    private readonly string shots = Path.Combine(Path.GetTempPath(), "helper-tests", "claim-" + Guid.NewGuid().ToString("N"));

    public void Dispose()
    {
        fillers.Dispose();
        try
        {
            Directory.Delete(shots, recursive: true);
        }
        catch (IOException)
        {
        }
    }

    internal static Recipe WithClaim() => FillerTests.StandInRecipe() with
    {
        Claim = new RecipeClaim("https://portal.test/claim.html",
        [
            new("refNo", "#refNo", FieldKind.Text, "claim.refNo", Required: true),
            new("refDate", "#refDate", FieldKind.Date, "claim.refDate", Required: true),
            new("from", "#from", FieldKind.Date, "claim.from", Required: true),
            new("to", "#to", FieldKind.Date, "claim.to", Required: true),
            new("amount", "#amount", FieldKind.Text, "claim.amount", Required: true),
            new("remarks", "#remarks", FieldKind.Text, "claim.remarks"),
        ], "#claimSent", new RecipeSuccess("#claimSaved", @"DC No:\s*(\S+)")),
    };

    private static PortalClaim Claim(params UnreportedBill[] unreported) => new(Guid.NewGuid(), "CL/2026-27/0007", new DateOnly(2027, 1, 3), new DateOnly(2026, 12, 1),
        new DateOnly(2026, 12, 31), 2681.05m, "Dec price support", unreported);

    [Fact]
    public async Task The_claim_header_is_filled_the_dealer_clicks_claim_is_sent_and_the_dc_number_is_read()
    {
        var (filler, _) = await fillers.OpenAsync(WithClaim());
        await using var _f = filler;
        var page = filler.Page;
        var dealer = Task.Run(async () =>
        {
            await page.Locator("#gk-banner").WaitForAsync(new LocatorWaitForOptions { Timeout = 60_000 });
            Assert.Equal(("CL/2026-27/0007", "03/01/2027", "01/12/2026", "31/12/2026", "2681.05"),
                (await page.InputValueAsync("#refNo"), await page.InputValueAsync("#refDate"), await page.InputValueAsync("#from"), await page.InputValueAsync("#to"),
                    await page.InputValueAsync("#amount")));
            Assert.False(await page.EvaluateAsync<bool>("() => window.sent === true"));
            await page.ClickAsync("#claimSent", new PageClickOptions { Force = true });
        });

        var (outcome, stop) = await filler.FillClaimAsync(Claim(), testMode: false, shots, TimeSpan.FromSeconds(60));
        await dealer;

        Assert.Null(stop);
        Assert.Equal((DealerChoice.Submitted, "DC2612001"), (outcome!.Choice, outcome.TrnNo));
        Assert.True(File.Exists(Path.Combine(shots, "before.png")) && File.Exists(Path.Combine(shots, "after.png")));
    }

    [Fact]
    public async Task Bills_the_portal_lacks_turn_the_banner_red_and_test_mode_covers_claim_is_sent()
    {
        var (filler, _) = await fillers.OpenAsync(WithClaim());
        await using var _f = filler;
        var page = filler.Page;
        var dealer = Task.Run(async () =>
        {
            await page.Locator("#gk-banner").WaitForAsync(new LocatorWaitForOptions { Timeout = 60_000 });
            var banner = await page.Locator("#gk-banner").InnerTextAsync();
            var colour = await page.EvaluateAsync<string>("() => document.getElementById('gk-banner').style.background");
            Assert.Equal(1, await page.Locator("#gk-test-shield").CountAsync());
            await page.ClickAsync("#gk-next");
            return (banner, colour);
        });

        var (outcome, _) = await filler.FillClaimAsync(Claim(new UnreportedBill(Guid.NewGuid(), "2026-27/0042", new DateOnly(2026, 12, 9), "Hotel Sagar")), testMode: true, shots,
            TimeSpan.FromSeconds(60));
        var (text, background) = await dealer;

        Assert.Equal(DealerChoice.Next, outcome!.Choice);
        Assert.Contains("1 bill is not in the portal yet (2026-27/0042)", text, StringComparison.Ordinal);
        Assert.Contains("185, 28, 28", background, StringComparison.Ordinal);
        Assert.False(await page.EvaluateAsync<bool>("() => window.sent === true"));
    }

    [Fact]
    public void A_recipe_without_a_claim_form_refuses_claims()
    {
        Assert.Throws<RecipeRefusedException>(() => FillPlan.ForClaim(FillerTests.StandInRecipe(), Claim()));
        Assert.Equal(["CL/2026-27/0007", "2681.05", "Dec price support"],
            FillPlan.ForClaim(WithClaim(), Claim()).Where(s => s.Field.Kind == FieldKind.Text).Select(s => s.Value));
    }
}
