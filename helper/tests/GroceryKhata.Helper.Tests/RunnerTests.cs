using GroceryKhata.Helper.Browser;
using GroceryKhata.Helper.Core;
using Microsoft.Playwright;

namespace GroceryKhata.Helper.Tests;

/// <summary>One invoice at a time, against the stand-in portal: search first, never twice, a clean restart after a dropped line.</summary>
public sealed class RunnerTests : IDisposable
{
    private readonly HelperPaths paths = new(Path.Combine(Path.GetTempPath(), "helper-tests", "run-" + Guid.NewGuid().ToString("N")));
    private readonly FillerTests fillers = new();
    private static readonly Guid Company = Guid.NewGuid();

    public void Dispose()
    {
        fillers.Dispose();
        try
        {
            Directory.Delete(paths.Root, recursive: true);
        }
        catch (IOException)
        {
        }
    }

    /// <summary>The app's side, played by the test: keeps the marks.</summary>
    private sealed class App : IRunHost
    {
        public List<(string Bill, string Status, string? Trn)> Marks { get; } = [];

        public Task<bool> StoppedAsync(Sale sale, string reason) => Task.FromResult(true);

        public Task MarkAsync(Sale sale, string status, string? portalTrnNo, decimal? portalAmount)
        {
            Marks.Add((sale.BillNo, status, portalTrnNo));
            return Task.CompletedTask;
        }

        public void Say(string text)
        {
        }
    }

    /// <summary>
    /// The dealer, played by the test in the browser: for each banner, in turn, clicks the given button ("#submit" is the
    /// portal's own Submit; "#gk-skip", "#gk-next", "#gk-stop" are on the banner). Counts the banners seen.
    /// </summary>
    private static Task<int> DealerAsync(IPage page, params string[] clicks) => Task.Run(async () =>
    {
        var seen = 0;
        foreach (var click in clicks)
        {
            var banner = page.Locator("#gk-banner");
            try
            {
                await banner.WaitForAsync(new LocatorWaitForOptions { Timeout = 60_000 });
            }
            catch (TimeoutException)
            {
                break;
            }

            seen++;
            await page.ClickAsync(click, new PageClickOptions { Force = click == "#submit" });
            await banner.WaitForAsync(new LocatorWaitForOptions { State = WaitForSelectorState.Detached, Timeout = 60_000 });
        }

        return seen;
    });

    private InvoiceRunner Runner(PortalFiller filler, IRunHost dealer) =>
        new(filler, FillerTests.StandInRecipe(), new InvoiceJournal(paths, TimeProvider.System), Company, "Diversey India", new ScreenshotStore(paths, TimeProvider.System), dealer,
            Pace.None, TimeSpan.FromSeconds(60));

    private string Folder(Sale sale) => new ScreenshotStore(paths, TimeProvider.System).FolderFor("Diversey India", sale.BillDate, sale.BillNo);

    [Fact]
    public async Task The_dealer_submits_the_portal_shows_the_trn_no_and_the_bill_is_marked_reported_once_even_if_the_month_runs_twice()
    {
        var (filler, _) = await fillers.OpenAsync(FillerTests.StandInRecipe());
        await using var _ = filler;
        await filler.LoginAsync("dealer", "x");
        var sale = FillerTests.Invoice();

        var app = new App();
        var dealer = DealerAsync(filler.Page, "#submit");
        var first = await Runner(filler, app).RunAsync([sale], testMode: false);
        Assert.Equal(new RunSummary(1, 1, 0, 0, null), first);
        Assert.Equal(1, await dealer);
        Assert.Equal([("2026-27/0001", "reported", "SA300")], app.Marks);
        // Before and after Submit, in Diversey India6-116-27-0001; no trace for a bill that went well.
        Assert.Equal(["after.png", "before.png"], Directory.GetFiles(Folder(sale)).Select(f => Path.GetFileName(f)!).Order().ToArray());
        Assert.EndsWith(Path.Combine("Diversey India", "2026-11", "2026-27-0001"), Folder(sale));
        Assert.Equal([new RunItem(sale.BillId, "reported", "SA300")], first.Items);

        var again = new App();
        var nobody = DealerAsync(filler.Page);
        var second = await Runner(filler, again).RunAsync([sale], testMode: false);
        Assert.Equal(new RunSummary(0, 0, 1, 0, null), second);
        Assert.Equal([new RunItem(sale.BillId, "alreadyInPortal", "SA300")], second.Items);
        Assert.True(File.Exists(Path.Combine(Folder(sale), "found.png")));
        Assert.Equal([("2026-27/0001", "reported", "SA300")], again.Marks);
        Assert.Equal(1, await filler.Page.EvaluateAsync<int>("() => JSON.parse(localStorage.getItem('sales')).length"));
        var entry = new InvoiceJournal(paths, TimeProvider.System).Get(InvoiceJournal.Key(Company, sale.BillNo, sale.BillDate))!;
        Assert.Equal((InvoiceState.AlreadyInPortal, "SA300"), (entry.State, entry.PortalTrnNo));
        await nobody;
    }

    [Fact]
    public async Task The_banner_shows_the_read_back_red_when_it_differs_and_a_skipped_bill_stays_pending()
    {
        var (filler, _) = await fillers.OpenAsync(FillerTests.StandInRecipe());
        await using var _ = filler;
        var ours = FillerTests.Invoice();
        var off = FillerTests.Invoice(total: 4730m) with { BillId = Guid.NewGuid(), BillNo = "2026-27/0002" };

        var app = new App();
        var banners = new List<(string Text, string Colour)>();
        var dealer = Task.Run(async () =>
        {
            foreach (var click in new[] { "#gk-skip", "#gk-skip" })
            {
                var banner = filler.Page.Locator("#gk-banner");
                await banner.WaitForAsync(new LocatorWaitForOptions { Timeout = 60_000 });
                banners.Add((await banner.InnerTextAsync(), await banner.EvaluateAsync<string>("b => b.style.background")));
                await filler.Page.ClickAsync(click);
                await banner.WaitForAsync(new LocatorWaitForOptions { State = WaitForSelectorState.Detached, Timeout = 60_000 });
            }
        });
        Assert.Equal(new RunSummary(2, 0, 0, 0, null, Skipped: 2), await Runner(filler, app).RunAsync([ours, off], testMode: false));
        await dealer;

        Assert.StartsWith("Invoice 2026-27/0001 filled: 1 line, ₹4,720.00. Check the form, then click the portal's SUBMIT.", banners[0].Text);
        Assert.Equal("rgb(21, 128, 61)", banners[0].Colour);
        Assert.Contains("ours is ₹4,730.00: check before submitting!", banners[1].Text);
        Assert.Equal("rgb(185, 28, 28)", banners[1].Colour);
        // Nothing was marked in the app: both stay pending there.
        Assert.Empty(app.Marks);
        Assert.Equal(InvoiceState.Skipped, new InvoiceJournal(paths, TimeProvider.System).Get(InvoiceJournal.Key(Company, ours.BillNo, ours.BillDate))!.State);
    }

    [Fact]
    public async Task A_dropped_line_mid_invoice_fails_that_invoice_and_the_next_run_searches_then_fills_it_cleanly()
    {
        var (filler, _) = await fillers.OpenAsync(FillerTests.StandInRecipe());
        await using var _ = filler;
        await filler.LoginAsync("dealer", "x");
        var sale = FillerTests.Invoice();
        // The line drops as the form opens: the search before it worked, the fill does not.
        var drop = true;
        await filler.Context.RouteAsync("https://portal.test/form.html*", async route =>
        {
            if (drop)
            {
                drop = false;
                await route.AbortAsync("internetdisconnected");
            }
            else
            {
                await route.FallbackAsync();
            }
        });

        var app = new App();
        Assert.Equal(new RunSummary(0, 0, 0, 1, null), await Runner(filler, app).RunAsync([sale], testMode: false));
        Assert.Equal([("2026-27/0001", "failed", null)], app.Marks);
        Assert.Equal(InvoiceState.Failed, new InvoiceJournal(paths, TimeProvider.System).Get(InvoiceJournal.Key(Company, sale.BillNo, sale.BillDate))!.State);
        // The failed bill keeps its trace (what the page did) for support, on this PC.
        Assert.True(File.Exists(Path.Combine(Folder(sale), "trace.zip")));

        var retry = new App();
        var dealer = DealerAsync(filler.Page, "#submit");
        Assert.Equal(new RunSummary(1, 1, 0, 0, null), await Runner(filler, retry).RunAsync([sale], testMode: false));
        await dealer;
        Assert.Equal(1, await filler.Page.EvaluateAsync<int>("() => JSON.parse(localStorage.getItem('sales')).length"));
    }

    [Fact]
    public async Task A_search_that_gives_no_clear_answer_stops_the_run_before_anything_is_typed()
    {
        var (filler, _) = await fillers.OpenAsync(FillerTests.StandInRecipe());
        await using var _ = filler;
        await filler.Context.RouteAsync("https://portal.test/search.html", route => route.FulfillAsync(new RouteFulfillOptions { ContentType = "text/html", Body = "<p>Server error</p>" }));
        var app = new App();
        Assert.Equal("search", (await Runner(filler, app).RunAsync([FillerTests.Invoice()], testMode: false)).StoppedBecause);
        Assert.Equal(0, await filler.Page.Locator("#gk-banner").CountAsync());
        Assert.Empty(app.Marks);
    }

    [Fact]
    public async Task An_unknown_pop_up_stops_the_run_and_three_failures_in_a_row_stop_it_too()
    {
        var (filler, _) = await fillers.OpenAsync(FillerTests.StandInRecipe());
        await using var _ = filler;
        var popup = FillerTests.Invoice() with { Remarks = "POPUP" };
        var summary = await Runner(filler, new App()).RunAsync([popup, FillerTests.Invoice()], testMode: true);
        Assert.Equal(new RunSummary(0, 0, 0, 1, "popup"), summary);
        Assert.Contains("Session expired", filler.UnknownDialog);

        // Four invoices whose party the portal can't pin down: the run gives up after three.
        var unclear = Enumerable.Range(1, 4).Select(n => FillerTests.Invoice(party: "SAGAR") with { BillId = Guid.NewGuid(), BillNo = $"2026-27/00{n + 10}" }).ToList();
        Assert.Equal(new RunSummary(0, 0, 0, 3, "failures"), await Runner(filler, new App()).RunAsync(unclear, testMode: true));

        // Test mode: the banner offers Next, Submit stays covered, nothing is marked.
        var app = new App();
        var dealer = DealerAsync(filler.Page, "#gk-next");
        Assert.Equal(new RunSummary(1, 0, 0, 0, null), await Runner(filler, app).RunAsync([FillerTests.Invoice() with { BillNo = "2026-27/0099" }], testMode: true));
        Assert.Equal(1, await dealer);
        Assert.Empty(app.Marks);
    }

    [Fact]
    public void The_journal_survives_a_restart_and_knows_which_invoices_are_in_doubt()
    {
        var journal = new InvoiceJournal(paths, TimeProvider.System);
        var key = InvoiceJournal.Key(Company, "2026-27/0001", new DateOnly(2026, 11, 14));
        journal.Set(key, InvoiceState.Submitted);
        var reopened = new InvoiceJournal(paths, TimeProvider.System);
        Assert.True(reopened.InDoubt(key));
        reopened.Set(key, InvoiceState.Reported, "SA300");
        Assert.False(new InvoiceJournal(paths, TimeProvider.System).InDoubt(key));
        Assert.Equal("SA300", new InvoiceJournal(paths, TimeProvider.System).Get(key)!.PortalTrnNo);
        Assert.All(Enumerable.Range(0, 50).Select(_ => Pace.Human.BetweenFields()), t => Assert.InRange(t.TotalMilliseconds, 300, 900));
        Assert.All(Enumerable.Range(0, 50).Select(_ => Pace.Human.BetweenInvoices()), t => Assert.InRange(t.TotalSeconds, 5, 15));
    }

    [Fact]
    public async Task Screenshots_black_out_phone_numbers_and_passwords_and_go_after_their_days()
    {
        var (filler, _) = await fillers.OpenAsync(FillerTests.StandInRecipe());
        await using var _ = filler;
        await filler.Page.SetContentAsync("<p id='t'>Call 98765 43210 now</p><input id='p' type='password' value='secret'><input id='m' value='+91 9876543210'><p id='ok'>Bill 2026-27/0001</p>");
        var folder = Path.Combine(paths.Root, "masktest");
        var masked = await filler.ShotAsync(folder, "masked");
        var plain = Path.Combine(folder, "plain.png");
        await filler.Page.ScreenshotAsync(new PageScreenshotOptions { Path = plain, FullPage = true });
        Assert.NotEqual(File.ReadAllBytes(plain), File.ReadAllBytes(masked));
        Assert.Equal(1, await filler.Page.Locator("#m[data-gk-mask]").CountAsync());
        Assert.Equal(0, await filler.Page.Locator("#ok[data-gk-mask]").CountAsync());

        // 90 days by default: an old picture goes, its empty folders too; a new one stays.
        var store = new ScreenshotStore(paths, TimeProvider.System);
        var old = store.FolderFor("Diversey India", new DateOnly(2026, 8, 1), "2026-27/0001");
        Directory.CreateDirectory(old);
        File.WriteAllText(Path.Combine(old, "after.png"), "x");
        File.SetLastWriteTimeUtc(Path.Combine(old, "after.png"), DateTime.UtcNow.AddDays(-91));
        var recent = store.FolderFor("Diversey India", new DateOnly(2026, 11, 1), "2026-27/0002");
        Directory.CreateDirectory(recent);
        File.WriteAllText(Path.Combine(recent, "after.png"), "x");
        Assert.Equal(1, store.Prune(new HelperSettings().ScreenshotDays));
        Assert.False(Directory.Exists(Path.Combine(store.Root, "Diversey India", "2026-08")));
        Assert.True(File.Exists(Path.Combine(recent, "after.png")));
    }
}
