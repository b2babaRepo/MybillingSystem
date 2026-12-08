using GroceryKhata.Helper.Browser;
using GroceryKhata.Helper.Core;

namespace GroceryKhata.Helper;

/// <summary>
/// One run from the window: open the signed recipe, log in, self-test the form, then hand the invoices to the
/// <see cref="InvoiceRunner"/> (search first, fill, dealer submits, confirm). A recipe not yet checked on the real
/// portal runs in test mode only.
/// </summary>
internal sealed class PortalRun(HelperPaths paths, HelperLog log, HelperApi api, string key, LinkedCompany company, int screenshotDays, IWin32Window owner, Action<string> say)
    : IRunHost
{
    public static Recipe LoadRecipe(string kind)
    {
        var file = Path.Combine(AppContext.BaseDirectory, "recipes", kind + ".json");
        if (!File.Exists(file) || !File.Exists(file + ".sig"))
        {
            throw new RecipeRefusedException("This helper has no portal recipe for this company yet.");
        }

        return RecipeFile.Open(File.ReadAllBytes(file), File.ReadAllBytes(file + ".sig"), RecipeKey.PublicPem, HostGuard.Portals);
    }

    public async Task RunAsync(IReadOnlyList<Sale> sales, string user, string password, bool testMode)
    {
        var recipe = LoadRecipe("ebizwiz");
        testMode |= !recipe.Confirmed;
        log.Write(testMode ? "run.test" : "run.real", company.Id, sales.Count);
        await using var filler = await PortalFiller.OpenAsync(recipe, HostGuard.Portals, Path.Combine(paths.Root, "browser"));
        say("Logging in to the portal… (type the OTP in the browser window if it asks)");
        await filler.LoginAsync(user, password);
        var test = await filler.SelfTestAsync();
        if (!test.Ok)
        {
            log.Write("selftest.failed", company.Id, test.Missing.Count);
            say($"The portal form has changed ({string.Join(", ", test.Missing)} not found). Nothing was typed. Please tell support.");
            return;
        }

        log.Write("selftest.ok", company.Id);
        var journal = new InvoiceJournal(paths, TimeProvider.System);
        var shots = new ScreenshotStore(paths, TimeProvider.System);
        log.Write("shots.pruned", count: shots.Prune(screenshotDays));
        var started = DateTimeOffset.UtcNow;
        var runner = new InvoiceRunner(filler, recipe, journal, company.Id, company.Name, shots, this, Pace.Human);
        var summary = await runner.RunAsync(sales, testMode);
        log.Write("run.done", company.Id, summary.Filled);
        try
        {
            if (await StatusesAsync(filler, recipe) is > 0 and var statuses)
            {
                log.Write("run.statuses", company.Id, statuses);
            }
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or Microsoft.Playwright.PlaywrightException)
        {
            log.Write("run.statuses.failed", company.Id);
        }

        // The app keeps the run's results (no pictures). If it can't be reached now, the results stay in the journal.
        try
        {
            await api.ReportRunAsync(key, company.Id, new RunReport(Guid.CreateVersion7(), started, DateTimeOffset.UtcNow, testMode, Application.ProductVersion,
                summary.StoppedBecause, summary.Items), CancellationToken.None);
            log.Write("run.reported", company.Id, summary.Items.Count);
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException)
        {
            log.Write("run.report.failed", company.Id);
        }
        say((summary.StoppedBecause switch
        {
            "search" => "Stopped: the portal's search did not answer, so the helper could not be sure a bill wasn't already there. Try again later. ",
            "popup" => $"Stopped: the portal showed a message the helper doesn't know (\"{filler.UnknownDialog}\"). Check the portal. ",
            "failures" => $"Stopped after {InvoiceRunner.MaxFailuresInARow} bills in a row could not be filled. ",
            _ => "",
        }) + $"{summary.Filled} filled, {summary.Reported} submitted and marked reported, {summary.Skipped} skipped (still pending), {summary.AlreadyInPortal} were already there, {summary.Failed} could not be filled."
            + (testMode ? " Test mode: nothing submitted." : "") + $" Screenshots: {shots.Root}");
    }

    /// <summary>Logs in, fills the claim header, waits for the dealer's "Claim Is Sent", then marks the claim Raised in the app.</summary>
    public async Task ClaimAsync(PortalClaim claim, string user, string password, bool testMode)
    {
        var recipe = LoadRecipe("ebizwiz");
        testMode |= !recipe.Confirmed;
        log.Write(testMode ? "claim.test" : "claim.real", claim.Id);
        await using var filler = await PortalFiller.OpenAsync(recipe, HostGuard.Portals, Path.Combine(paths.Root, "browser"));
        say("Logging in to the portal… (type the OTP in the browser window if it asks)");
        await filler.LoginAsync(user, password);
        var shots = new ScreenshotStore(paths, TimeProvider.System);
        var folder = shots.FolderFor(company.Name, claim.To, "claim-" + claim.RefNo.Replace('/', '-'));
        var (outcome, stop) = await filler.FillClaimAsync(claim, testMode, folder);
        if (stop is not null)
        {
            log.Write("claim.stopped." + stop.Stop, claim.Id);
            say($"The claim form could not be filled ({stop.Field}: {stop.Stop}). Nothing was sent.");
            return;
        }

        if (outcome!.Choice != DealerChoice.Submitted)
        {
            log.Write("claim.left", claim.Id);
            say(testMode ? "Test mode: the claim was filled, not sent." : "Claim not sent. It stays a draft in the app.");
            return;
        }

        if (outcome.TrnNo is not { } dcNo)
        {
            log.Write("claim.noDc", claim.Id);
            say("The portal saved the claim but the helper couldn't read its DC number. Mark it sent in the app with the DC number from the portal.");
            return;
        }

        await api.ClaimSentAsync(key, company.Id, claim.Id, dcNo, CancellationToken.None);
        log.Write("claim.raised", claim.Id);
        say($"Claim {claim.RefNo} sent: DC No {dcNo}. It shows as Raised in the app. Screenshots: {folder}");
    }

    /// <summary>Logs in and places each order: found already there, or filled and submitted by the dealer, its portal number goes on ours.</summary>
    public async Task OrdersAsync(IReadOnlyList<PortalOrder> orders, string user, string password, bool testMode)
    {
        var recipe = LoadRecipe("ebizwiz");
        testMode |= !recipe.Confirmed;
        log.Write(testMode ? "orders.test" : "orders.real", company.Id, orders.Count);
        await using var filler = await PortalFiller.OpenAsync(recipe, HostGuard.Portals, Path.Combine(paths.Root, "browser"));
        say("Logging in to the portal… (type the OTP in the browser window if it asks)");
        await filler.LoginAsync(user, password);
        var shots = new ScreenshotStore(paths, TimeProvider.System);
        var (placed, found, left) = (0, 0, 0);
        foreach (var order in orders)
        {
            var folder = shots.FolderFor(company.Name, order.PoDate, "order-" + order.PoNo);
            var outcome = await filler.PlaceOrderAsync(order, testMode, folder);
            var number = outcome.Found?.TrnNo ?? (outcome.Dealer?.Choice == DealerChoice.Submitted ? outcome.Dealer.TrnNo : null);
            if (outcome.Found is not null)
            {
                found++;
            }

            if (number is not null)
            {
                await api.OrderPlacedAsync(key, company.Id, order.Id, number, CancellationToken.None);
                log.Write("order.placed", order.Id);
                placed += outcome.Found is null ? 1 : 0;
                continue;
            }

            left++;
            if (outcome.Stop is { } stop)
            {
                log.Write("order.stopped." + stop.Stop, order.Id);
                if (MessageBox.Show(owner, $"Order {order.PoNo} stopped ({stop.Field}: {stop.Stop}). Nothing was submitted.\n\nGo on with the next order?", "Portal helper",
                    MessageBoxButtons.YesNo, MessageBoxIcon.Warning) != DialogResult.Yes)
                {
                    break;
                }
            }
            else if (outcome.Dealer?.Choice == DealerChoice.Submitted)
            {
                log.Write("order.noNumber", order.Id);
                say($"Order {order.PoNo} was saved but the helper couldn't read its number. It will be found by its PO number next time.");
            }
            else if (outcome.Dealer?.Choice == DealerChoice.Stop)
            {
                break;
            }
        }

        var statusesRead = 0;
        try
        {
            statusesRead = await StatusesAsync(filler, recipe);
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException or Microsoft.Playwright.PlaywrightException)
        {
            log.Write("orders.statuses.failed", company.Id);
        }

        say((statusesRead > 0 ? $"Status read for {statusesRead} earlier orders. " : "") + $"{placed} orders submitted, {found} were already in the portal, {left} not sent (still waiting in the app)." + (testMode ? " Test mode: nothing submitted." : "")
            + $" Screenshots: {shots.Root}");
    }

    /// <summary>
    /// Reads, and only reads, the portal status of each order placed there that is due a look (once a day), at human
    /// speed, and tells the app. A status the recipe doesn't know is logged and left alone. Returns how many were read.
    /// </summary>
    public async Task<int> StatusesAsync(PortalFiller filler, Recipe recipe)
    {
        if (recipe.Order?.Status is null)
        {
            return 0;
        }

        var due = await api.StatusDueAsync(key, company.Id, CancellationToken.None);
        var read = 0;
        foreach (var order in due)
        {
            if (read > 0)
            {
                await Task.Delay(Pace.Human.BetweenInvoices());
            }

            OrderStatusRead? status;
            try
            {
                status = await filler.ReadOrderStatusAsync(order.PoNo, order.PoDate);
            }
            catch (SearchFailedException)
            {
                log.Write("status.search.failed", order.Id);
                break;
            }

            if (status?.Code is not { } code)
            {
                log.Write(status is null ? "status.notFound" : "status.unknown", order.Id);
                continue;
            }

            await api.OrderStatusAsync(key, company.Id, order.Id, code, status.Transporter, status.LrNo, status.VehicleNo, CancellationToken.None);
            log.Write("status." + code, order.Id);
            read++;
        }

        return read;
    }

    /// <summary>"Check order status" on its own: log in, read the statuses, nothing else.</summary>
    public async Task CheckStatusesAsync(string user, string password)
    {
        var recipe = LoadRecipe("ebizwiz");
        await using var filler = await PortalFiller.OpenAsync(recipe, HostGuard.Portals, Path.Combine(paths.Root, "browser"));
        say("Logging in to the portal… (type the OTP in the browser window if it asks)");
        await filler.LoginAsync(user, password);
        var read = await StatusesAsync(filler, recipe);
        say(recipe.Order?.Status is null ? "This helper can't read order status from this portal yet." : $"Order status read for {read} orders. Nothing was changed in the portal.");
    }

    public Task<bool> StoppedAsync(Sale sale, string reason)
    {
        log.Write("fill.stopped." + reason, sale.BillId);
        var why = reason switch
        {
            "lookup" => "the portal did not find exactly one match for the party or an item. Check the links in the app.",
            "select" => "the portal has no such choice for a field.",
            "notKept" => "the portal cleared a field after typing.",
            "rowCount" => "an item line did not go in exactly once.",
            "total" => "the portal's total is more than ₹1 off ours.",
            "missing" => "a needed value is missing in the app.",
            "browser" => "the browser or the network stopped. It will be searched for again before any retry.",
            _ => "something on the page was not as expected.",
        };
        return Task.FromResult(MessageBox.Show(owner, $"Bill {sale.BillNo} stopped: {why}\n\nGo on with the next bill?", "Portal helper",
            MessageBoxButtons.YesNo, MessageBoxIcon.Warning) == DialogResult.Yes);
    }

    public Task MarkAsync(Sale sale, string status, string? portalTrnNo, decimal? portalAmount)
    {
        log.Write("mark." + status, sale.BillId);
        return api.MarkAsync(key, company.Id, sale.BillId, status, portalTrnNo, portalAmount, CancellationToken.None);
    }

    public void Say(string text) => say(text);
}
