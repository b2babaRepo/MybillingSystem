using GroceryKhata.Helper.Core;
using Microsoft.Playwright;

namespace GroceryKhata.Helper.Browser;

/// <summary>The helper's window, as the run sees it: asks the dealer, marks bills in the app, shows progress.</summary>
public interface IRunHost
{
    /// <summary>A bill stopped; true goes on with the next.</summary>
    Task<bool> StoppedAsync(Sale sale, string reason);

    Task MarkAsync(Sale sale, string status, string? portalTrnNo, decimal? portalAmount);

    void Say(string text);
}

public sealed record RunSummary(int Filled, int Reported, int AlreadyInPortal, int Failed, string? StoppedBecause, int Skipped = 0)
{
    /// <summary>Each invoice's result, in order, for the run history in the app. Not part of comparing two summaries.</summary>
    public IReadOnlyList<RunItem> Items { get; init; } = [];

    public bool Equals(RunSummary? other) => other is not null && (Filled, Reported, AlreadyInPortal, Failed, StoppedBecause, Skipped)
        == (other.Filled, other.Reported, other.AlreadyInPortal, other.Failed, other.StoppedBecause, other.Skipped);

    public override int GetHashCode() => HashCode.Combine(Filled, Reported, AlreadyInPortal, Failed, StoppedBecause, Skipped);
}

/// <summary>
/// One invoice at a time: search the portal for it first (found: note its Trn No, mark it, skip); fill it; let the
/// dealer check it under the banner and click the portal's Submit themselves; read the Trn No from the portal's success
/// message (or search for it) and mark the bill reported. A skipped bill is left pending in the app. Every state is written to the journal on the
/// PC before the next step, so a crash or a dropped network leaves a true record and the next run searches before
/// retrying. Stops on a failed search, an unknown pop-up, or 3 failures in a row.
/// </summary>
/// <remarks>
/// Pictures go to the invoice's own folder (see <see cref="ScreenshotStore"/>). A debug trace is recorded while each
/// invoice is filled (never during login) and kept only when that invoice fails.
/// </remarks>
public sealed class InvoiceRunner(PortalFiller filler, Recipe recipe, InvoiceJournal journal, Guid companyId, string companyName, ScreenshotStore shots, IRunHost host,
    Pace pace, TimeSpan? patience = null)
{
    public const int MaxFailuresInARow = 3;

    public async Task<RunSummary> RunAsync(IReadOnlyList<Sale> sales, bool testMode)
    {
        int filled = 0, reported = 0, found = 0, failed = 0, skipped = 0, inARow = 0;
        var items = new List<RunItem>();
        for (var i = 0; i < sales.Count; i++)
        {
            var sale = sales[i];
            var key = InvoiceJournal.Key(companyId, sale.BillNo, sale.BillDate);
            var screenshotFolder = shots.FolderFor(companyName, sale.BillDate, sale.BillNo);
            if (i > 0)
            {
                await Task.Delay(pace.BetweenInvoices());
            }

            host.Say($"Checking the portal for bill {sale.BillNo} ({i + 1} of {sales.Count})…");
            journal.Set(key, InvoiceState.Checking);
            FoundInPortal? there;
            try
            {
                there = await filler.FindAsync(sale, screenshotFolder);
            }
            catch (SearchFailedException)
            {
                journal.Set(key, InvoiceState.Failed, stop: "search");
                failed++;
                items.Add(new RunItem(sale.BillId, "failed", Stop: "search"));
                return Summary("search");
            }

            if (there is not null)
            {
                found++;
                journal.Set(key, InvoiceState.AlreadyInPortal, there.TrnNo);
                items.Add(new RunItem(sale.BillId, "alreadyInPortal", there.TrnNo));
                if (!testMode)
                {
                    await host.MarkAsync(sale, "reported", there.TrnNo, null);
                }

                continue;
            }

            journal.Set(key, InvoiceState.Filling);
            FillResult result;
            await filler.Context.Tracing.StartAsync(new TracingStartOptions { Screenshots = true, Snapshots = true });
            try
            {
                result = await filler.FillAsync(FillPlan.For(recipe, sale), testMode);
            }
            catch (MissingValueException e)
            {
                result = new FillResult(false, null, "missing", e.Field);
            }
            catch (Exception e) when (e is PlaywrightException or TimeoutException)
            {
                result = new FillResult(false, null, "browser");
            }

            // The trace is kept only for a bill that failed, beside its screenshots; otherwise it is thrown away.
            var keepTrace = !result.Filled && result.Stop != "total";
            try
            {
                if (keepTrace)
                {
                    Directory.CreateDirectory(screenshotFolder);
                }

                await filler.Context.Tracing.StopAsync(keepTrace ? new TracingStopOptions { Path = Path.Combine(screenshotFolder, "trace.zip") } : new TracingStopOptions());
            }
            catch (PlaywrightException)
            {
            }

            // A total that differs is shown to the dealer in red rather than thrown away: they decide.
            if (!result.Filled && result.Stop != "total")
            {
                items.Add(new RunItem(sale.BillId, "failed", Stop: result.Stop));
                failed++;
                inARow++;
                journal.Set(key, InvoiceState.Failed, stop: result.Stop);
                if (!testMode)
                {
                    await TryMarkAsync(sale, "failed", null, null);
                }

                if (result.Stop == "popup")
                {
                    return Summary("popup");
                }

                if (inARow >= MaxFailuresInARow)
                {
                    return Summary("failures");
                }

                if (!await host.StoppedAsync(sale, result.Stop ?? "unknown"))
                {
                    return Summary("dealer");
                }

                continue;
            }

            inARow = 0;
            filled++;
            journal.Set(key, InvoiceState.WaitingForDealer);
            host.Say($"Bill {sale.BillNo} is filled: check it in the portal window.");
            var outcome = await filler.AwaitDealerAsync(sale, result, testMode, screenshotFolder, patience);
            switch (outcome.Choice)
            {
                case DealerChoice.Submitted:
                    journal.Set(key, InvoiceState.Submitted);
                    var trn = outcome.TrnNo;
                    if (trn is null)
                    {
                        // The portal said saved but showed no number: find it.
                        try
                        {
                            trn = (await filler.FindAsync(sale, screenshotFolder))?.TrnNo;
                        }
                        catch (SearchFailedException)
                        {
                            return Summary("search");
                        }
                    }

                    journal.Set(key, InvoiceState.Reported, trn);
                    items.Add(new RunItem(sale.BillId, "reported", trn));
                    await host.MarkAsync(sale, "reported", trn, result.PortalTotal);
                    reported++;
                    break;
                case DealerChoice.Skip:
                    // Left pending in the app: it comes up again next run.
                    journal.Set(key, InvoiceState.Skipped);
                    items.Add(new RunItem(sale.BillId, "skipped"));
                    skipped++;
                    break;
                case DealerChoice.Next:
                    journal.Set(key, InvoiceState.Pending);
                    items.Add(new RunItem(sale.BillId, "filled"));
                    break;
                default:
                    // Stopped (or no answer): in doubt until searched for again.
                    return Summary("dealer");
            }
        }

        return Summary(null);

        RunSummary Summary(string? why) => new(filled, reported, found, failed, why, skipped) { Items = items };
    }

    /// <summary>A mark the app can't take now (network) is not worth stopping the dealer for: the next run sets it.</summary>
    private async Task TryMarkAsync(Sale sale, string status, string? trn, decimal? amount)
    {
        try
        {
            await host.MarkAsync(sale, status, trn, amount);
        }
        catch (HttpRequestException)
        {
        }
    }
}
