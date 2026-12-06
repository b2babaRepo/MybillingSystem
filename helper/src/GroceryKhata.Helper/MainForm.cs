using GroceryKhata.Helper.Browser;
using GroceryKhata.Helper.Core;

namespace GroceryKhata.Helper;

/// <summary>
/// The helper's one window. Not linked: type the server address and the code from the app. Linked: pick a company,
/// keep (or don't keep) its portal login on this PC, pick a month and check what will be reported. The portal
/// password stays on this PC: it is never sent to our server.
/// </summary>
internal sealed class MainForm : Form
{
    private readonly HelperPaths paths;
    private readonly HelperLog log;
    private readonly SecretStore secrets;
    private HelperSettings settings;

    private readonly TextBox server = new() { Width = 320 };
    private readonly TextBox code = new() { Width = 160, CharacterCasing = CharacterCasing.Upper, MaxLength = 12 };
    private readonly ComboBox company = new() { Width = 320, DropDownStyle = ComboBoxStyle.DropDownList };
    private readonly TextBox portalUser = new() { Width = 220 };
    private readonly TextBox portalPassword = new() { Width = 220, UseSystemPasswordChar = true };
    private readonly CheckBox askEveryTime = new() { Text = "Type the password myself every time (don't keep it)", AutoSize = true };
    private readonly CheckBox testMode = new() { Text = "Test mode (fill, but cover Submit)", AutoSize = true, Checked = true };
    private readonly DateTimePicker month = new() { Format = DateTimePickerFormat.Custom, CustomFormat = "MMM yyyy", ShowUpDown = true, Width = 120 };
    private readonly Label status = new() { AutoSize = true, MaximumSize = new Size(460, 0) };
    private readonly FlowLayoutPanel body = new() { Dock = DockStyle.Fill, FlowDirection = FlowDirection.TopDown, WrapContents = false, AutoScroll = true, Padding = new Padding(16) };

    public MainForm(HelperPaths paths, HelperLog log)
    {
        this.paths = paths;
        this.log = log;
        secrets = new SecretStore(paths);
        settings = HelperSettings.Load(paths);
        Text = "Portal helper";
        ClientSize = new Size(520, 560);
        Font = new Font("Segoe UI", 10f);
        Controls.Add(body);
        Show(settings);
        Shown += async (_, _) =>
        {
            if (await Updates.CheckAsync(settings.ServerUrl) is { } version)
            {
                log.Write("update.ready");
                Say($"Version {version} is ready: it starts next time you open the helper.");
            }
        };
    }

    private bool Linked => settings.Shop is not null && secrets.Has(SecretStore.HelperKey);

    private void Show(HelperSettings s)
    {
        settings = s;
        body.Controls.Clear();
        if (Linked)
        {
            ShowLinked();
        }
        else
        {
            ShowPairing();
        }

        body.Controls.Add(status);
        var diagnostics = new Button { Text = "Export diagnostics", AutoSize = true };
        diagnostics.Click += (_, _) => Export();
        body.Controls.Add(diagnostics);
    }

    private void ShowPairing()
    {
        body.Controls.Add(Heading("Link this computer to your shop"));
        body.Controls.Add(Note("In the app, open the company → Claims → Portal helper → Link a helper. Type the code it shows here."));
        server.Text = settings.ServerUrl;
        body.Controls.Add(Labelled("App address", server));
        body.Controls.Add(Labelled("Code", code));
        var link = new Button { Text = "Link", AutoSize = true };
        link.Click += async (_, _) => await PairAsync();
        body.Controls.Add(link);
    }

    private void ShowLinked()
    {
        body.Controls.Add(Heading($"{settings.Shop} · {settings.Device}"));
        company.Items.Clear();
        foreach (var c in settings.Companies)
        {
            company.Items.Add(new CompanyItem(c));
        }

        company.SelectedIndexChanged += (_, _) => LoadLogin();
        body.Controls.Add(Labelled("Company", company));
        body.Controls.Add(Heading("Portal login (kept only on this computer)"));
        body.Controls.Add(Labelled("Portal user", portalUser));
        body.Controls.Add(Labelled("Portal password", portalPassword));
        askEveryTime.Checked = settings.AskPasswordEveryTime;
        askEveryTime.CheckedChanged += (_, _) => SetAskEveryTime(askEveryTime.Checked);
        body.Controls.Add(askEveryTime);
        var save = new Button { Text = "Save portal login", AutoSize = true };
        save.Click += (_, _) => SaveLogin();
        var forget = new Button { Text = "Forget my portal password", AutoSize = true };
        forget.Click += (_, _) => ForgetPassword();
        body.Controls.Add(Row(save, forget));

        body.Controls.Add(Heading("Report sales"));
        month.Value = DateTime.Today.AddMonths(-1);
        var check = new Button { Text = "Check and report…", AutoSize = true };
        check.Click += async (_, _) => await CheckAsync();
        body.Controls.Add(Row(Labelled("Month", month), check));
        body.Controls.Add(testMode);
        var claim = new Button { Text = "Send a claim…", AutoSize = true };
        claim.Click += async (_, _) => await ClaimAsync();
        var orders = new Button { Text = "Send orders…", AutoSize = true };
        orders.Click += async (_, _) => await OrdersAsync();
        var status = new Button { Text = "Check order status", AutoSize = true };
        status.Click += async (_, _) => await StatusAsync();
        body.Controls.Add(Row(claim, orders, status));

        var unlink = new Button { Text = "Unlink this computer", AutoSize = true };
        unlink.Click += (_, _) => Unlink();
        body.Controls.Add(unlink);
        if (company.Items.Count > 0)
        {
            company.SelectedIndex = 0;
        }
    }

    private LinkedCompany? Current => (company.SelectedItem as CompanyItem)?.Company;

    private HelperApi Api() => new(new HttpClient { BaseAddress = new Uri(settings.ServerUrl), Timeout = TimeSpan.FromSeconds(30) });

    private async Task PairAsync()
    {
        if (!Uri.TryCreate(server.Text.Trim(), UriKind.Absolute, out var uri) || (uri.Scheme != Uri.UriSchemeHttps && !uri.IsLoopback))
        {
            Say("Type the app's address, starting https://");
            return;
        }

        try
        {
            settings = settings with { ServerUrl = uri.GetLeftPart(UriPartial.Authority) };
            var paired = await Api().PairAsync(code.Text, CancellationToken.None);
            secrets.Save(SecretStore.HelperKey, paired.Key);
            var next = settings with
            {
                Shop = paired.Shop, Device = paired.Device, CanReport = paired.CanReport,
                Companies = paired.Companies.Select(c => new LinkedCompany(c.Id, c.Name, c.Portal.Url)).ToList(),
            };
            next.Save(paths);
            log.Write("pair.ok", count: paired.Companies.Count);
            Show(next);
            Say("Linked. Now save the portal login for each company.");
        }
        catch (Exception e) when (e is InvalidOperationException or HttpRequestException or TaskCanceledException)
        {
            log.Write("pair.failed");
            Say(e is InvalidOperationException ? e.Message : "Could not reach the app. Check the address and the internet.");
        }
    }

    private void LoadLogin()
    {
        if (Current is not { } c)
        {
            return;
        }

        portalUser.Text = secrets.Read(SecretStore.PortalUserFor(c.Id)) ?? "";
        portalPassword.Text = "";
        portalPassword.PlaceholderText = secrets.Has(SecretStore.PortalPasswordFor(c.Id)) ? "(kept on this computer)" : "";
    }

    private void SaveLogin()
    {
        if (Current is not { } c || portalUser.Text.Trim().Length == 0)
        {
            Say("Type the portal user first.");
            return;
        }

        secrets.Save(SecretStore.PortalUserFor(c.Id), portalUser.Text.Trim());
        if (!settings.AskPasswordEveryTime && portalPassword.Text.Length > 0)
        {
            secrets.Save(SecretStore.PortalPasswordFor(c.Id), portalPassword.Text);
        }

        portalPassword.Text = "";
        log.Write("login.saved", c.Id);
        LoadLogin();
        Say(settings.AskPasswordEveryTime ? "Portal user saved. You'll type the password each time." : "Portal login saved on this computer only.");
    }

    private void ForgetPassword()
    {
        foreach (var c in settings.Companies)
        {
            secrets.Forget(SecretStore.PortalPasswordFor(c.Id));
        }

        log.Write("login.forgot");
        LoadLogin();
        Say("Portal password forgotten on this computer.");
    }

    private void SetAskEveryTime(bool ask)
    {
        settings = settings with { AskPasswordEveryTime = ask };
        settings.Save(paths);
        if (ask)
        {
            ForgetPassword();
        }
    }

    /// <summary>The saved portal user, and the password (saved or asked now); null: not set, or the dealer cancelled.</summary>
    private (string User, string Password)? Login(LinkedCompany c)
    {
        if (secrets.Read(SecretStore.PortalUserFor(c.Id)) is not { } user)
        {
            Say("Save the portal user for this company first.");
            return null;
        }

        var password = settings.AskPasswordEveryTime ? PasswordPrompt.Ask(this, c.Name) : secrets.Read(SecretStore.PortalPasswordFor(c.Id)) ?? PasswordPrompt.Ask(this, c.Name);
        return password is null ? null : (user, password);
    }

    /// <summary>
    /// The oldest draft claim made in the app goes into the portal's claim form (header only: the portal adds the items
    /// from its Distributor Sales). The dealer clicks "Claim Is Sent"; the claim then shows as Raised in the app.
    /// </summary>
    private async Task ClaimAsync()
    {
        if (Current is not { } c || secrets.Read(SecretStore.HelperKey) is not { } key)
        {
            return;
        }

        try
        {
            var claims = await Api().ClaimsAsync(key, c.Id, CancellationToken.None);
            log.Write("claims.read", c.Id, claims.Count);
            if (claims.Count == 0)
            {
                Say("No claim waiting to be sent. Make the claim in the app first (Claims tab).");
                return;
            }

            var claim = claims[0];
            var question = $"Fill claim {claim.RefNo} (₹{claim.Amount:N2}, {claim.From:dd MMM} to {claim.To:dd MMM yyyy}) into the {c.Name} portal?";
            if (claim.Unreported.Count > 0)
            {
                question += $"\n\nWarning: {claim.Unreported.Count} bills in it are not in the portal yet, so the portal won't count them. Report sales first if you can.";
            }

            if (MessageBox.Show(this, question, "Portal helper", MessageBoxButtons.YesNo, claim.Unreported.Count > 0 ? MessageBoxIcon.Warning : MessageBoxIcon.Question) != DialogResult.Yes
                || Login(c) is not var (user, password))
            {
                return;
            }

            await new PortalRun(paths, log, Api(), key, c, settings.ScreenshotDays, this, Say).ClaimAsync(claim, user, password, testMode.Checked || !settings.CanReport);
        }
        catch (RecipeRefusedException e)
        {
            log.Write("recipe.refused");
            Say(e.Message);
        }
        catch (Microsoft.Playwright.PlaywrightException)
        {
            log.Write("browser.failed");
            Say("The browser stopped or the portal did not answer in time. Check the portal before trying again.");
        }
        catch (HelperUnlinkedException e)
        {
            log.Write("key.refused");
            Say(e.Message);
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException)
        {
            log.Write("claims.failed", c.Id);
            Say("Could not reach the app. If you clicked Claim Is Sent, mark the claim sent in the app with the portal's DC number.");
        }
    }

    /// <summary>
    /// The orders the owner asked to send go into the portal's Place Order, one at a time: each is searched for first,
    /// and the dealer clicks Submit for every one. There is no setting to submit orders by themselves.
    /// </summary>
    private async Task OrdersAsync()
    {
        if (Current is not { } c || secrets.Read(SecretStore.HelperKey) is not { } key)
        {
            return;
        }

        try
        {
            var orders = await Api().OrdersAsync(key, c.Id, CancellationToken.None);
            log.Write("orders.read", c.Id, orders.Count);
            if (orders.Count == 0)
            {
                Say("No order waiting. In the app, open the order and press \"Send to portal\".");
                return;
            }

            var question = $"Put {orders.Count} {(orders.Count == 1 ? "order" : "orders")} ({string.Join(", ", orders.Select(o => o.PoNo))}) into the {c.Name} portal?"
                + "\n\nYou check each one and click Submit yourself.";
            if (MessageBox.Show(this, question, "Portal helper", MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes || Login(c) is not var (user, password))
            {
                return;
            }

            await new PortalRun(paths, log, Api(), key, c, settings.ScreenshotDays, this, Say).OrdersAsync(orders, user, password, testMode.Checked || !settings.CanReport);
        }
        catch (RecipeRefusedException e)
        {
            log.Write("recipe.refused");
            Say(e.Message);
        }
        catch (SearchFailedException)
        {
            log.Write("orders.search.failed", c.Id);
            Say("The portal's order search did not answer, so the helper could not be sure an order wasn't already there. Nothing was typed. Try again later.");
        }
        catch (Microsoft.Playwright.PlaywrightException)
        {
            log.Write("browser.failed");
            Say("The browser stopped or the portal did not answer in time. Check the portal's orders before trying again.");
        }
        catch (HelperUnlinkedException e)
        {
            log.Write("key.refused");
            Say(e.Message);
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException)
        {
            log.Write("orders.failed", c.Id);
            Say("Could not reach the app. Orders already submitted will be found in the portal next time, not placed again.");
        }
    }

    /// <summary>Reads the portal status of the orders placed there (read only) and updates them in the app.</summary>
    private async Task StatusAsync()
    {
        if (Current is not { } c || secrets.Read(SecretStore.HelperKey) is not { } key || Login(c) is not var (user, password))
        {
            return;
        }

        try
        {
            await new PortalRun(paths, log, Api(), key, c, settings.ScreenshotDays, this, Say).CheckStatusesAsync(user, password);
        }
        catch (RecipeRefusedException e)
        {
            Say(e.Message);
        }
        catch (Microsoft.Playwright.PlaywrightException)
        {
            log.Write("browser.failed");
            Say("The browser stopped or the portal did not answer in time. Try again later.");
        }
        catch (HelperUnlinkedException e)
        {
            Say(e.Message);
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException)
        {
            log.Write("status.failed", c.Id);
            Say("Could not reach the app. Check the internet and try again.");
        }
    }

    private async Task CheckAsync()
    {
        if (Current is not { } c || secrets.Read(SecretStore.HelperKey) is not { } key)
        {
            return;
        }

        var (from, to) = RunPlan.Month(DateOnly.FromDateTime(month.Value), DateOnly.FromDateTime(DateTime.Today));
        try
        {
            var sales = await Api().SalesAsync(key, c.Id, from, to, CancellationToken.None);
            log.Write("sales.read", c.Id, sales.Ready.Count);
            if (sales.Ready.Count == 0)
            {
                Say(sales.Blocked.Count == 0 ? "Nothing to report for this month." : $"Nothing ready: {sales.Blocked.Count} bills are held up. Fix them in the app (Claims tab).");
                return;
            }

            var question = RunPlan.Question(sales.Ready.Count, from, c.Name);
            if (sales.Blocked.Count > 0)
            {
                question += $"\n\n{sales.Blocked.Count} more bills are held up and will be left out.";
            }

            if (MessageBox.Show(this, question, "Portal helper", MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes)
            {
                log.Write("run.cancelled", c.Id);
                return;
            }

            log.Write("run.confirmed", c.Id, sales.Ready.Count);
            if (Login(c) is not var (user, password))
            {
                return;
            }

            await new PortalRun(paths, log, Api(), key, c, settings.ScreenshotDays, this, Say).RunAsync(sales.Ready, user, password, testMode.Checked || !settings.CanReport);
        }
        catch (RecipeRefusedException e)
        {
            log.Write("recipe.refused");
            Say(e.Message);
        }
        catch (Microsoft.Playwright.PlaywrightException)
        {
            log.Write("browser.failed");
            Say("The browser stopped or the portal did not answer in time. Nothing was submitted. Try again.");
        }
        catch (HelperUnlinkedException e)
        {
            log.Write("key.refused");
            Say(e.Message);
        }
        catch (Exception e) when (e is HttpRequestException or TaskCanceledException)
        {
            log.Write("sales.failed", c.Id);
            Say("Could not reach the app. Check the internet and try again.");
        }
    }

    private void Unlink()
    {
        if (MessageBox.Show(this, "Unlink this computer? Its key and saved portal logins are removed.", "Portal helper", MessageBoxButtons.YesNo) != DialogResult.Yes)
        {
            return;
        }

        foreach (var c in settings.Companies)
        {
            secrets.Forget(SecretStore.PortalPasswordFor(c.Id));
            secrets.Forget(SecretStore.PortalUserFor(c.Id));
        }

        secrets.Forget(SecretStore.HelperKey);
        var next = new HelperSettings { ServerUrl = settings.ServerUrl };
        next.Save(paths);
        log.Write("unlinked");
        Show(next);
    }

    private void Export()
    {
        using var dialog = new SaveFileDialog { FileName = $"portal-helper-{DateTime.Now:yyyyMMdd-HHmm}.zip", Filter = "Zip|*.zip" };
        if (dialog.ShowDialog(this) == DialogResult.OK)
        {
            File.Delete(dialog.FileName);
            log.ExportDiagnostics(dialog.FileName, Application.ProductVersion);
            Say("Saved. It has only step names, IDs and counts: no names, amounts or passwords.");
        }
    }

    private void Say(string text) => status.Text = text;

    private static Label Heading(string text) => new() { Text = text, AutoSize = true, Font = new Font("Segoe UI", 12f, FontStyle.Bold), Margin = new Padding(0, 12, 0, 4) };

    private static Label Note(string text) => new() { Text = text, AutoSize = true, MaximumSize = new Size(460, 0) };

    private static Control Labelled(string text, Control input)
    {
        var panel = new FlowLayoutPanel { FlowDirection = FlowDirection.TopDown, AutoSize = true, WrapContents = false };
        panel.Controls.Add(new Label { Text = text, AutoSize = true });
        panel.Controls.Add(input);
        return panel;
    }

    private static Control Row(params Control[] controls)
    {
        var panel = new FlowLayoutPanel { AutoSize = true, WrapContents = false };
        panel.Controls.AddRange(controls);
        return panel;
    }

    private sealed record CompanyItem(LinkedCompany Company)
    {
        public override string ToString() => Company.Name;
    }
}
