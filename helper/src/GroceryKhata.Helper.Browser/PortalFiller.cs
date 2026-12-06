using System.Globalization;
using System.Text.RegularExpressions;
using GroceryKhata.Helper.Core;
using Microsoft.Playwright;

namespace GroceryKhata.Helper.Browser;

/// <summary>What the self-test found: the fields it could not find on the form (empty: the recipe still fits the portal).</summary>
public sealed record SelfTestResult(IReadOnlyList<string> Missing)
{
    public bool Ok => Missing.Count == 0;
}

/// <summary>
/// How one invoice went. <see cref="Filled"/>: every field and line is in and the portal's total matches ours within
/// ₹1; the dealer checks the screen and clicks Submit. Otherwise <see cref="Stop"/> says why the helper stopped
/// (lookup, select, notKept, rowCount, total, missing) and <see cref="Field"/> where.
/// </summary>
public sealed record FillResult(bool Filled, decimal? PortalTotal, string? Stop = null, string? Field = null, int Lines = 0);

/// <summary>What the dealer did on the banner: submitted in the portal (with the Trn No the portal showed), skipped, or stopped.</summary>
public enum DealerChoice
{
    Submitted,
    Skip,
    Stop,
    Next,
}

public sealed record DealerOutcome(DealerChoice Choice, string? TrnNo = null, string? Screenshot = null);

/// <summary>The portal's search found this invoice already entered: its Trn No and a screenshot of the result.</summary>
/// <summary>What became of an order: already in the portal, stopped while filling, or the dealer's answer at the banner.</summary>
public sealed record OrderOutcome(FoundInPortal? Found = null, FillResult? Stop = null, DealerOutcome? Dealer = null);

/// <summary>An order's status as read in the portal: our code (null when unknown), the portal's own words, and the transport if shown.</summary>
public sealed record OrderStatusRead(string? Code, string Text, string? Transporter, string? LrNo, string? VehicleNo);

public sealed record FoundInPortal(string? TrnNo, string? Screenshot);

/// <summary>The portal's search gave no clear answer. The helper stops: it never takes that as "not there".</summary>
public sealed class SearchFailedException(string message, Exception? inner = null) : Exception(message, inner);

/// <summary>
/// Fills a company portal's form in the PC's own Edge, visible, in the helper's own profile folder, following the
/// signed recipe. It opens only the sites the guard allows, waits for each WebForms part-reload before the next field,
/// takes a lookup only on one exact match, adds item lines one by one and counts them, and never clicks Submit.
/// </summary>
public sealed partial class PortalFiller : IAsyncDisposable
{
    public const decimal TotalTolerance = 1m;
    private const float Wait = 30_000;

    private readonly IPlaywright playwright;
    private readonly Recipe recipe;
    private readonly Pace pace;
    private string? unknownDialog;

    private PortalFiller(IPlaywright playwright, IBrowserContext context, IPage page, Recipe recipe, Pace pace)
    {
        this.playwright = playwright;
        Context = context;
        Page = page;
        this.recipe = recipe;
        this.pace = pace;
        // A pop-up the recipe knows is accepted; any other is dismissed and stops the invoice.
        page.Dialog += async (_, dialog) =>
        {
            if ((recipe.ExpectedDialogs ?? []).Any(e => dialog.Message.Contains(e, StringComparison.OrdinalIgnoreCase)))
            {
                await dialog.AcceptAsync();
            }
            else
            {
                unknownDialog = dialog.Message;
                await dialog.DismissAsync();
            }
        };
    }

    /// <summary>The words of the last pop-up the recipe didn't expect, if any (never logged: it may hold a name).</summary>
    public string? UnknownDialog => unknownDialog;

    internal IBrowserContext Context { get; }

    public IPage Page { get; }

    public static async Task<PortalFiller> OpenAsync(Recipe recipe, HostGuard guard, string profileFolder, bool headless = false, Pace? pace = null)
    {
        var playwright = await Playwright.CreateAsync();
        var context = await playwright.Chromium.LaunchPersistentContextAsync(profileFolder, new BrowserTypeLaunchPersistentContextOptions
        {
            Channel = "msedge",
            Headless = headless,
            ViewportSize = new ViewportSize { Width = recipe.Width, Height = recipe.Height },
            // The browser never offers to keep the portal password.
            Args = ["--disable-features=PasswordManagerOnboarding,AutofillServerCommunication", "--password-store=basic"],
        });
        await context.RouteAsync("**/*", async route =>
        {
            var url = route.Request.Url;
            if (url.StartsWith("data:", StringComparison.Ordinal) || url.StartsWith("blob:", StringComparison.Ordinal) || guard.Allows(url))
            {
                await route.FallbackAsync();
            }
            else
            {
                await route.AbortAsync("blockedbyclient");
            }
        });
        var page = context.Pages.Count > 0 ? context.Pages[0] : await context.NewPageAsync();
        page.SetDefaultTimeout(Wait);
        return new PortalFiller(playwright, context, page, recipe, pace ?? Pace.Human);
    }

    /// <summary>
    /// Logs in unless already in. The password goes straight into the field: it is never logged. If the portal asks
    /// for an OTP or a captcha, the dealer types it in the open window; the helper waits up to two minutes.
    /// </summary>
    public async Task LoginAsync(string user, string password)
    {
        var login = recipe.Login;
        await Page.GotoAsync(login.Url);
        if (await Page.Locator(login.LoggedInSelector).CountAsync() > 0)
        {
            return;
        }

        await Page.Locator(login.UserSelector).FillAsync(user);
        await Page.Locator(login.PasswordSelector).FillAsync(password);
        await Page.Locator(login.SubmitSelector).ClickAsync();
        await Page.Locator(login.LoggedInSelector).First.WaitForAsync(new LocatorWaitForOptions { Timeout = 120_000 });
    }

    /// <summary>Opens the form and checks every field can be found, typing nothing. Line fields are checked once a line is added, by the fill itself.</summary>
    public async Task<SelfTestResult> SelfTestAsync()
    {
        await Page.GotoAsync(recipe.FormUrl);
        await IdleAsync();
        var missing = new List<string>();
        var checks = recipe.Header.Select(f => (f.Name, f.Kind == FieldKind.Lookup ? recipe.Lookups[f.Name].Input : f.Selector))
            .Append(("addLine", recipe.Lines.AddButton)).Append(("total", recipe.TotalSelector)).Append(("submit", recipe.SubmitSelector));
        foreach (var (name, selector) in checks)
        {
            if (await Page.Locator(selector).CountAsync() != 1)
            {
                missing.Add(name);
            }
        }

        return new SelfTestResult(missing);
    }

    /// <summary>
    /// Fills one invoice and stops before Submit. <paramref name="testMode"/> also covers the Submit button, for training
    /// and for trying a new recipe, so nothing can be saved by mistake.
    /// </summary>
    public async Task<FillResult> FillAsync(InvoicePlan plan, bool testMode)
    {
        unknownDialog = null;
        await Page.GotoAsync(recipe.FormUrl);
        await IdleAsync();
        foreach (var step in plan.Header)
        {
            if (await ApplyAsync(step) is { } stop)
            {
                return stop;
            }
        }

        if (await LinesAsync(recipe.Lines, plan.Lines) is { } lineStop)
        {
            return lineStop;
        }

        var rows = Page.Locator(recipe.Lines.Rows);
        var total = await ReadTotalAsync(recipe.TotalSelector);
        await MarkSubmitAsync(testMode, recipe.SubmitSelector);
        var lines = await rows.CountAsync();
        return total is { } t && Math.Abs(t - plan.Sale.CompanyTotal) <= TotalTolerance
            ? new FillResult(true, t, Lines: lines)
            : new FillResult(false, total, "total", "total", lines);
    }

    /// <summary>Adds the item lines one at a time, checking each went in exactly once; a stop if one didn't.</summary>
    private async Task<FillResult?> LinesAsync(RecipeLines form, IReadOnlyList<IReadOnlyList<FillStep>> plan)
    {
        var rows = Page.Locator(form.Rows);
        foreach (var line in plan)
        {
            var before = await rows.CountAsync();
            await Page.Locator(form.AddButton).ClickAsync();
            await IdleAsync();
            foreach (var step in line)
            {
                if (await ApplyAsync(step) is { } stop)
                {
                    return stop;
                }
            }

            if (form.SaveButton is { } save)
            {
                await Page.Locator(save).ClickAsync();
                await IdleAsync();
                if (unknownDialog is not null)
                {
                    return new FillResult(false, null, "popup", "saveLine");
                }
            }

            if (await rows.CountAsync() != before + 1)
            {
                return new FillResult(false, null, "rowCount", line.Count > 0 ? line[0].Field.Name : null);
            }
        }

        return null;
    }

    private async Task<decimal?> ReadTotalAsync(string selector) =>
        Money(await Page.Locator(selector).InnerTextAsync() is { Length: > 0 } text ? text : await Page.Locator(selector).InputValueAsync());

    /// <summary>
    /// Places an order in the portal: first searches for our PO number (found: its order number, nothing typed);
    /// otherwise fills Place Order, reads the lines and total back, outlines Submit (covered in test mode) and waits
    /// for the dealer. The banner lists each item and is red when the portal's lines or total differ from our order.
    /// There is no way to submit an order by itself.
    /// </summary>
    public async Task<OrderOutcome> PlaceOrderAsync(PortalOrder order, bool testMode, string screenshotFolder, TimeSpan? patience = null)
    {
        var form = recipe.Order ?? throw new RecipeRefusedException("This portal recipe has no Place Order screen yet.");
        var (header, lines) = FillPlan.ForOrder(recipe, order);
        if (await FindRowAsync(form.Search, order.PoNo, order.PoDate, screenshotFolder) is { } found)
        {
            return new OrderOutcome(Found: found);
        }

        unknownDialog = null;
        await Page.GotoAsync(form.FormUrl);
        await IdleAsync();
        foreach (var step in header)
        {
            if (await ApplyAsync(step) is { } stop)
            {
                return new OrderOutcome(Stop: stop);
            }
        }

        if (await LinesAsync(form.Lines, lines) is { } lineStop)
        {
            return new OrderOutcome(Stop: lineStop);
        }

        var total = await ReadTotalAsync(form.TotalSelector);
        var rowCount = await Page.Locator(form.Lines.Rows).CountAsync();
        await MarkSubmitAsync(testMode, form.SubmitSelector);
        var linesOk = rowCount == order.Lines.Count;
        var totalOk = order.Total is not { } ours || total is { } t && Math.Abs(t - ours) <= TotalTolerance;
        var items = string.Join("; ", order.Lines.Select(l => $"{l.Code} × {l.Quantity:0.####} {l.Uom}"));
        var text = $"Order {order.PoNo}: {items} — portal total ₹{total:N2}"
            + (linesOk ? "" : $" — the portal shows {rowCount} lines, ours has {order.Lines.Count}!")
            + (totalOk ? "" : $" — ours is ₹{order.Total:N2}!")
            + (testMode ? ". Test mode: Submit is covered." : ". Check every item and quantity, then click the portal's SUBMIT.");
        return new OrderOutcome(Dealer: await BannerAsync(text, linesOk && totalOk, testMode, form.Success, screenshotFolder, patience));
    }

    private async Task<FillResult?> ApplyAsync(FillStep step)
    {
        var (field, value) = (step.Field, step.Value);
        if (value is null)
        {
            return null;
        }

        await Task.Delay(pace.BetweenFields());
        var target = Page.Locator(field.Selector);
        switch (field.Kind)
        {
            case FieldKind.Text or FieldKind.Date:
                await target.FillAsync(value);
                await target.DispatchEventAsync("change");
                break;
            case FieldKind.Check:
                await target.SetCheckedAsync(value is "true" or "yes" or "1");
                break;
            case FieldKind.Select:
                var labels = (await target.Locator("option").AllInnerTextsAsync()).Select(Same).ToList();
                if (labels.Count(l => l == Same(value)) != 1)
                {
                    return new FillResult(false, null, "select", field.Name);
                }

                await target.SelectOptionAsync(new SelectOptionValue { Label = (await target.Locator("option").AllInnerTextsAsync()).First(l => Same(l) == Same(value)) });
                break;
            case FieldKind.Lookup:
                var lookup = recipe.Lookups[field.Name];
                await Page.Locator(lookup.Input).FillAsync(value);
                var suggestions = Page.Locator(lookup.Suggestions);
                try
                {
                    await suggestions.First.WaitForAsync(new LocatorWaitForOptions { Timeout = 10_000 });
                }
                catch (TimeoutException)
                {
                    return new FillResult(false, null, "lookup", field.Name);
                }

                var texts = (await suggestions.AllInnerTextsAsync()).Select(Same).ToList();
                if (texts.Count(t => t == Same(value)) != 1)
                {
                    return new FillResult(false, null, "lookup", field.Name);
                }

                await suggestions.Nth(texts.IndexOf(Same(value))).ClickAsync();
                break;
        }

        if (field.Reloads)
        {
            await IdleAsync();
        }

        if (unknownDialog is not null)
        {
            return new FillResult(false, null, "popup", field.Name);
        }

        // A WebForms reload can wipe what was typed: check it stayed.
        if (field.Kind is FieldKind.Text or FieldKind.Date && Same(await target.InputValueAsync()) != Same(value))
        {
            return new FillResult(false, null, "notKept", field.Name);
        }

        if (field.Kind == FieldKind.Lookup && field.Selector.Length > 0 && Same(await Page.Locator(field.Selector).InputValueAsync()) != Same(value))
        {
            return new FillResult(false, null, "notKept", field.Name);
        }

        return null;
    }

    /// <summary>
    /// Searches the portal for this invoice by its number, then matches the date (numbers start again each year).
    /// The page must show either result rows or its "no records" sign; anything else throws <see cref="SearchFailedException"/>.
    /// A match is photographed into <paramref name="screenshotFolder"/>.
    /// </summary>
    public Task<FoundInPortal?> FindAsync(Sale sale, string screenshotFolder) => FindRowAsync(recipe.Search, sale.BillNo, sale.BillDate, screenshotFolder);

    /// <summary>
    /// Reads an order's status in the portal, only reading: it searches by our PO number and reads the row's status
    /// (and transporter, LR and vehicle when the portal shows them). Null: not found. <see cref="OrderStatusRead.Code"/>
    /// is null when the portal shows a status the recipe doesn't know; then nothing is sent to the app.
    /// </summary>
    public async Task<OrderStatusRead?> ReadOrderStatusAsync(string poNo, DateOnly poDate)
    {
        var form = recipe.Order?.Status is { } read ? recipe.Order : throw new RecipeRefusedException("This portal recipe can't read order status yet.");
        if (await RowAsync(form.Search, poNo, poDate) is not { } row)
        {
            return null;
        }

        async Task<string?> Cell(string? selector) =>
            selector is null || await row.Locator(selector).CountAsync() == 0 ? null : (await row.Locator(selector).First.InnerTextAsync()).Trim() is { Length: > 0 } t ? t : null;
        var text = await Cell(read.StatusCell) ?? "";
        var code = read.Statuses.FirstOrDefault(p => Same(p.Key) == Same(text)).Value;
        return new OrderStatusRead(code, text, await Cell(read.TransporterCell), await Cell(read.LrNoCell), await Cell(read.VehicleCell));
    }

    /// <summary>Searches the portal for a number (our bill, or our PO) on its day; the row's Trn No when it is there.</summary>
    private async Task<FoundInPortal?> FindRowAsync(RecipeSearch search, string number, DateOnly day, string screenshotFolder)
    {
        if (await RowAsync(search, number, day) is not { } row)
        {
            return null;
        }

        var shot = await ShotAsync(screenshotFolder, "found");
        var trn = (await row.Locator(search.TrnNoCell).InnerTextAsync()).Trim();
        return new FoundInPortal(trn.Length > 0 ? trn : null, shot);
    }

    /// <summary>The result row for this number on this day, or null when the portal says "no records".</summary>
    private async Task<ILocator?> RowAsync(RecipeSearch search, string number, DateOnly day)
    {
        try
        {
            await Page.GotoAsync(search.Url);
            await IdleAsync();
            await Page.Locator(search.InvoiceInput).FillAsync(number);
            await Page.Locator(search.SearchButton).ClickAsync();
            await IdleAsync();
            await Page.Locator($"{search.ResultRows}, {search.NoResults}").First.WaitForAsync(new LocatorWaitForOptions { Timeout = 15_000 });
        }
        catch (Exception e) when (e is PlaywrightException or TimeoutException)
        {
            throw new SearchFailedException("The portal's search did not answer.", e);
        }

        var rows = Page.Locator(search.ResultRows);
        var date = day.ToString(search.DateFormat, CultureInfo.InvariantCulture);
        for (var i = 0; i < await rows.CountAsync(); i++)
        {
            var row = rows.Nth(i);
            if (Same(await row.Locator(search.InvoiceCell).InnerTextAsync()) == Same(number) && Same(await row.Locator(search.DateCell).InnerTextAsync()) == Same(date))
            {
                return row;
            }
        }

        if (await rows.CountAsync() == 0 && await Page.Locator(search.NoResults).CountAsync() == 0)
        {
            throw new SearchFailedException("The portal's search showed neither results nor \"no records\".");
        }

        return null;
    }

    /// <summary>
    /// Puts the banner across the top of the portal page with what was read back from the form, green when it matches
    /// our bill and red when it doesn't, then waits for the dealer: their own click on the portal's Submit (seen by the
    /// portal's success message, which may come after a page reload), or Skip / Stop on the banner. In test mode Submit
    /// is covered and the banner offers Next / Stop. The helper never clicks Submit.
    /// </summary>
    public Task<DealerOutcome> AwaitDealerAsync(Sale sale, FillResult read, bool testMode, string screenshotFolder, TimeSpan? patience = null)
    {
        var ok = read.Filled;
        var text = $"Invoice {sale.BillNo} filled: {read.Lines} {(read.Lines == 1 ? "line" : "lines")}, ₹{read.PortalTotal:N2}"
            + (ok ? "" : $" — ours is ₹{sale.CompanyTotal:N2}: check before submitting!")
            + (testMode ? ". Test mode: Submit is covered." : ". Check the form, then click the portal's SUBMIT.");
        return BannerAsync(text, ok, testMode, recipe.Success, screenshotFolder, patience);
    }

    /// <summary>
    /// Fills the portal's claim header (the portal adds the items by itself), outlines "Claim Is Sent" (covered in test
    /// mode) and waits for the dealer. The banner is red when bills in the claim aren't in the portal yet. Sent, the
    /// outcome carries the portal's DC number in <see cref="DealerOutcome.TrnNo"/>.
    /// </summary>
    public async Task<(DealerOutcome? Outcome, FillResult? Stop)> FillClaimAsync(PortalClaim claim, bool testMode, string screenshotFolder, TimeSpan? patience = null)
    {
        var form = recipe.Claim ?? throw new RecipeRefusedException("This portal recipe has no claim form yet.");
        var steps = FillPlan.ForClaim(recipe, claim);
        unknownDialog = null;
        await Page.GotoAsync(form.FormUrl);
        await IdleAsync();
        foreach (var step in steps)
        {
            if (await ApplyAsync(step) is { } stop)
            {
                return (null, stop);
            }
        }

        await MarkSubmitAsync(testMode, form.SentSelector);
        var missing = claim.Unreported.Count;
        var text = $"Claim {claim.RefNo} filled: ₹{claim.Amount:N2}, {claim.From:dd MMM} to {claim.To:dd MMM yyyy}"
            + (missing == 0 ? "" : $" — {missing} {(missing == 1 ? "bill is" : "bills are")} not in the portal yet ({string.Join(", ", claim.Unreported.Take(5).Select(b => b.BillNo))}): the portal won't count {(missing == 1 ? "it" : "them")}!")
            + (testMode ? ". Test mode: Claim Is Sent is covered." : ". Check the portal's items and total, then click CLAIM IS SENT.");
        return (await BannerAsync(text, missing == 0, testMode, form.Success, screenshotFolder, patience), null);
    }

    private async Task<DealerOutcome> BannerAsync(string text, bool ok, bool testMode, RecipeSuccess successRead, string screenshotFolder, TimeSpan? patience)
    {
        await Page.EvaluateAsync(
            """
            ([text, ok, test]) => {
              window.__gkAnswer = null;
              document.getElementById('gk-banner')?.remove();
              const bar = document.createElement('div');
              bar.id = 'gk-banner';
              Object.assign(bar.style, { position: 'fixed', left: 0, right: 0, top: 0, zIndex: 2147483646, padding: '10px 16px', display: 'flex', gap: '12px',
                alignItems: 'center', font: 'bold 15px Segoe UI, sans-serif', color: '#fff', background: ok ? '#15803d' : '#b91c1c', boxShadow: '0 2px 8px #0005' });
              const span = document.createElement('span'); span.textContent = text; span.style.flex = '1'; bar.appendChild(span);
              for (const [id, label] of test ? [['gk-next', 'Next'], ['gk-stop', 'Stop']] : [['gk-skip', 'Skip'], ['gk-stop', 'Stop']]) {
                const b = document.createElement('button'); b.id = id; b.textContent = label; b.type = 'button';
                Object.assign(b.style, { font: 'bold 14px Segoe UI, sans-serif', padding: '6px 14px', borderRadius: '8px', border: 0, cursor: 'pointer' });
                b.onclick = () => { window.__gkAnswer = id.slice(3); };
                bar.appendChild(b);
              }
              document.body.appendChild(bar);
            }
            """, new object[] { text, ok, testMode });
        await ShotAsync(screenshotFolder, "before");
        var deadline = DateTime.UtcNow + (patience ?? TimeSpan.FromMinutes(30));
        var success = successRead.Selector;
        while (DateTime.UtcNow < deadline)
        {
            string? answer;
            try
            {
                var handle = await Page.WaitForFunctionAsync(
                    "sel => window.__gkAnswer || (document.querySelector(sel) ? 'submitted' : null)", testMode ? "#gk-never" : success,
                    new PageWaitForFunctionOptions { Timeout = (float)Math.Max(1000, (deadline - DateTime.UtcNow).TotalMilliseconds), PollingInterval = 300 });
                answer = await handle.JsonValueAsync<string>();
            }
            catch (PlaywrightException e) when (e.Message.Contains("context was destroyed", StringComparison.OrdinalIgnoreCase)
                || e.Message.Contains("navigat", StringComparison.OrdinalIgnoreCase))
            {
                // The portal reloaded the page (the Submit postback): look again on the new page.
                await Page.WaitForLoadStateAsync(LoadState.DOMContentLoaded);
                continue;
            }
            catch (TimeoutException)
            {
                break;
            }

            if (answer != "submitted")
            {
                await Page.EvaluateAsync("() => document.getElementById('gk-banner')?.remove()");
            }

            switch (answer)
            {
                case "submitted":
                    var message = await Page.Locator(success).First.InnerTextAsync();
                    var match = Regex.Match(message, successRead.TrnNoPattern);
                    var shot = await ShotAsync(screenshotFolder, "after");
                    return new DealerOutcome(DealerChoice.Submitted, match.Success ? match.Groups[1].Value.Trim() : null, shot);
                case "skip":
                    return new DealerOutcome(DealerChoice.Skip);
                case "next":
                    return new DealerOutcome(DealerChoice.Next);
                default:
                    return new DealerOutcome(DealerChoice.Stop);
            }
        }

        // Nobody answered in time: treated as Stop, and the bill stays in doubt until it is searched for again.
        return new DealerOutcome(DealerChoice.Stop);
    }

    /// <summary>
    /// A full-page picture into the invoice's folder, with password boxes and anything that looks like an Indian mobile
    /// number blacked out. Kept on this PC only.
    /// </summary>
    public async Task<string> ShotAsync(string folder, string name)
    {
        Directory.CreateDirectory(folder);
        var path = Path.Combine(folder, name + ".png");
        // Boxes whose typed value is a phone number are tagged, so they can be blacked out like the text.
        await Page.EvaluateAsync(
            "pattern => { const re = new RegExp(pattern); document.querySelectorAll('input, textarea').forEach(i => { if (re.test(i.value)) i.setAttribute('data-gk-mask', ''); }); }",
            Phone().ToString());
        await Page.ScreenshotAsync(new PageScreenshotOptions
        {
            Path = path,
            FullPage = true,
            Mask = [Page.Locator("input[type=password]"), Page.Locator("[data-gk-mask]"), Page.GetByText(Phone())],
            MaskColor = "#000000",
        });
        return path;
    }

    [GeneratedRegex(@"(?<!\d)(?:\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}(?!\d)")]
    private static partial Regex Phone();

    /// <summary>Waits for the page's "please wait" sign to go and the network to settle.</summary>
    private async Task IdleAsync()
    {
        var busy = Page.Locator(recipe.BusySelector);
        if (await busy.CountAsync() > 0)
        {
            await busy.First.WaitForAsync(new LocatorWaitForOptions { State = WaitForSelectorState.Hidden });
        }

        await Page.WaitForLoadStateAsync(LoadState.NetworkIdle);
    }

    /// <summary>Outlines Submit for the dealer; in test mode, covers it so it can't be clicked.</summary>
    private Task MarkSubmitAsync(bool testMode, string selector) => Page.Locator(selector).EvaluateAsync(
        """
        (button, cover) => {
          button.style.outline = '4px solid #f59e0b';
          if (!cover) return;
          const box = button.getBoundingClientRect();
          const shield = document.createElement('div');
          shield.id = 'gk-test-shield';
          shield.textContent = 'Test mode: not submitted';
          Object.assign(shield.style, { position: 'fixed', left: box.left - 4 + 'px', top: box.top - 4 + 'px', width: box.width + 8 + 'px',
            height: box.height + 8 + 'px', background: '#b91c1c', color: '#fff', font: 'bold 12px sans-serif', display: 'flex',
            alignItems: 'center', justifyContent: 'center', zIndex: 2147483647, cursor: 'not-allowed' });
          document.body.appendChild(shield);
        }
        """, testMode);

    private static string Same(string text) => Spaces().Replace(text.Trim(), " ").ToUpperInvariant();

    internal static decimal? Money(string text) =>
        decimal.TryParse(Regex.Replace(text, "[^0-9.\\-]", ""), NumberStyles.Number, CultureInfo.InvariantCulture, out var x) ? x : null;

    [GeneratedRegex("\\s+")]
    private static partial Regex Spaces();

    public async ValueTask DisposeAsync()
    {
        await Context.CloseAsync();
        playwright.Dispose();
    }
}
