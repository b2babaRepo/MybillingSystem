# Playwright attended automation helper for a legacy ASP.NET WebForms dealer portal (Windows)

Scope note: research used public docs only. The eBizWiz portal (indiacrm.solenis.com) was not accessed, so nothing here describes its real field names, grids or popups. All portal-specific design points are inferences to check on a dealer's PC during a supervised pilot. Research date: 2026-12-04. Latest Playwright release seen: 1.65 (Chromium 158). Release dates were not shown on the release-notes page.

## 1. Playwright language choice, browser bundling, headed mode, persistent profile

### Takeaway
For a Windows-only helper, use Playwright for .NET (or Node) driving the installed Microsoft Edge through `channel: "msedge"`. Use a dedicated, empty automation profile folder and launch headed. This avoids shipping a Chromium download of about 280 MB. Edge is present on every Windows 10/11 PC. Do not point at the user's real Edge/Chrome profile, because that is unsupported on Chrome 136+.

### Cited Findings
- Playwright can drive installed branded browsers. Channels include `chrome`, `msedge`, `chrome-beta`, `msedge-beta` and dev/canary variants. Playwright does not install these by default, and `playwright.ps1 install msedge` replaces an existing system install. Branded builds obey enterprise policies, which can block automation. — [Playwright .NET: Browsers](https://playwright.dev/dotnet/docs/browsers)
- The bundled browser cache on Windows is `%USERPROFILE%\AppData\Local\ms-playwright`. `PLAYWRIGHT_BROWSERS_PATH` relocates it or lets projects share it. Browser versions are pinned to the Playwright version, so updating means re-running `install`. Example sizes: Chromium about 281 MB, Firefox about 187 MB, WebKit about 180 MB. — [Playwright .NET: Browsers](https://playwright.dev/dotnet/docs/browsers)
- Playwright ships a full Chromium for headed runs and a separate "headless shell" for headless runs. `--only-shell` and `--no-shell` control which is downloaded. — [Playwright .NET: Browsers](https://playwright.dev/dotnet/docs/browsers)
- `LaunchPersistentContextAsync(userDataDir, …)` keeps cookies and local storage across runs. Browsers do not allow multiple instances on the same user-data dir. `headless` defaults to true, so set it to false for attended use. `slowMo` slows each operation by N ms "so that you can see what is going on". — [Playwright .NET: BrowserType API](https://playwright.dev/dotnet/docs/api/class-browsertype)
- Automating the default Chrome user profile is not supported because of Chrome policy changes. Pointing at the main "User Data" dir can make pages fail to load or the browser exit. Use a separate empty folder as the automation profile. — [Playwright .NET: BrowserType API](https://playwright.dev/dotnet/docs/api/class-browsertype). Codegen docs give the cut-off as Chrome 136+. — [Playwright .NET: Codegen](https://playwright.dev/dotnet/docs/codegen)
- Two Chrome instances cannot share one user-data dir, so an open window on that profile blocks a second launch. — [Chromium: User Data Directory](https://chromium.googlesource.com/chromium/src/+/HEAD/docs/user_data_dir.md)
- Known .NET packaging problems (community issues; check status before building):
  - Single-file publish threw an empty-path exception. A commenter reported it still happening in v1.44. — [playwright-dotnet #2255](https://github2.scsujunhua.workers.dev/microsoft/playwright-dotnet/issues/2255) (mirror link; search-snippet only)
  - `dotnet publish` omitted the `.playwright` driver folder because the copy target runs on build, not publish. — [playwright-dotnet #2582](https://www.github.com/microsoft/playwright-dotnet/issues/2582) (search snippet only)
- Browsers can be installed from inside the app by calling `Microsoft.Playwright.Program.Main(new[]{"install", …})`. — [Playwright .NET: Browsers](https://playwright.dev/dotnet/docs/browsers) (via search summary)
- Python + PyInstaller: one community user reported an executable of about 300 MB with bundled Chromium (`PLAYWRIGHT_BROWSERS_PATH=0`). The variable must be set before Playwright is imported. These are anecdotal sources: [Medium how-to](https://medium.com/@animeshsingh161/how-to-convert-a-python-playwright-script-into-an-executable-app-playwright-with-python-b61d8ff0ca64), [qaskills guide](https://qaskills.sh/blog/playwright-browsers-path-env-guide), [playwright #4808](https://github.com/microsoft/playwright/issues/4808)
- Recent .NET releases:
  - 1.63 added frame-spanning locators and aria/screen snapshots in traces.
  - 1.64 added WebMCP support for agents.
  - 1.65 added `Page.GetByRef()` with "ai"-mode aria snapshots, so an agent-picked element can become code. It also made breaking changes to inert-element handling and cookie matching.
  - Source: [Playwright .NET release notes](https://playwright.dev/dotnet/docs/release-notes)

### Inferences
- Recommended stack: a .NET 8/9 WinForms/WPF tray app, or a console with a small UI, on Microsoft.Playwright. Ship framework-dependent or self-contained as a folder (not single-file), with an installer such as Inno Setup, MSIX or Velopack.
  - Default to `Channel = "msedge"`. If Edge launch fails, offer a one-time "download browser" button that runs `Program.Main(["install","chromium"])` into `%LOCALAPPDATA%\<App>\ms-playwright`.
  - With msedge the install is roughly tens of MB instead of about 300 MB, which suits low-spec PCs and slow Indian SMB connections.
- Node is equally capable, with the richest docs and the same Edge channel. Packaging is clumsier for non-technical users: the options are Node SEA, pkg (deprecated) or Electron at about 150 MB+. Python + PyInstaller gives large executables and antivirus false positives are common (general knowledge, not sourced). .NET fits a Windows-only, signed-installer distribution best and matches this repo's .NET backend.
- Profile: `%LOCALAPPDATA%\<App>\profiles\<company>` with a persistent context, so the portal session cookie survives between invoices. Before launch, detect "profile in use" (a lock file or launch error) and tell the user to close the other helper window.
- Pin the Playwright version. Edge auto-updates independently, so a newer Edge may occasionally break CDP compatibility. Keep the in-app "install chromium" fallback for that case.
- Use `SlowMo` of 50–150 ms plus explicit pacing (section 4). Use a fixed viewport such as 1366x768, which is common on low-spec laptops.
- Store credentials with Windows DPAPI (`ProtectedData`, CurrentUser scope) or Windows Credential Manager. Never store them in the recipe file or in logs.

### Gaps
- No official Playwright statement on how far Edge "stable" can drift from the pinned Chromium build before breaking. Test on each monthly Edge update.
- The current status of the .NET single-file and publish issues (#2255, #2582) was not verified from the issue pages, only from search snippets.
- No measured RAM figures for headed Edge plus a .NET host on 4 GB machines.

## 2. ASP.NET WebForms specifics (postbacks, UpdatePanels, dynamic ids, popups, autocomplete, grids)

### Takeaway
Rely on Playwright's auto-waiting locators and web-first assertions, not on `networkidle`. After any control that triggers an UpdatePanel partial postback, also poll `Sys.WebForms.PageRequestManager.getInstance().get_isInAsyncPostBack()` until it returns false. Then assert the expected changed element. Target dynamic `ctl00_…` ids by their stable suffix or by label/role.

### Cited Findings
- Before each action Playwright checks that the element is visible, stable, receives events, is enabled, is editable and is not inert. `fill` waits for visible, enabled, editable and not inert. `press`, `focus` and `dispatchEvent` have no actionability checks. — [Playwright: Actionability](https://playwright.dev/docs/actionability)
- `waitForLoadState('networkidle')` is marked DISCOURAGED: "rely on web assertions to assess readiness instead." `page.pause()` requires headed mode. — [Playwright Page API](https://playwright.dev/docs/api/class-page#page-wait-for-load-state)
- Selenium community pattern for UpdatePanels: wait until `Sys.WebForms.PageRequestManager.getInstance().get_isInAsyncPostBack()` returns false. — [GitHub gist WaitForUpdatePanel](https://gist.github.com/atshane253/d9fb76ddc838a8e6f85e1db403918ae9). The same idea of hooking PageRequestManager appears in [selenium-users thread](https://groups.google.com/g/selenium-users/c/IEam78gKH-Q).
- No Playwright-specific official guide for WebForms/UpdatePanel was found in search. — [search results summary; see TechTarget Playwright waits](https://www.techtarget.com/searchAppArchitecture/tip/Understanding-Playwright-waits)
- Dialogs:
  - alert, confirm and prompt are auto-dismissed by default.
  - To accept one, register `page.on('dialog', d => d.accept())` before the triggering action.
  - Source: [Playwright: Dialogs](https://playwright.dev/docs/dialogs)
- Use `page.frameLocator('#frame')` and chain locators to work inside iframes. — [Playwright: Locators](https://playwright.dev/docs/locators)
- The `filter({ hasText })` and `filter({ has })` locators narrow lists such as grid rows. — [Playwright: Locators](https://playwright.dev/docs/locators)
- Hidden danger: WebForms "Delete" or "Save" buttons often use `confirm()`. Because of the auto-dismiss default, Playwright silently answers Cancel. — inferred from [Playwright: Dialogs](https://playwright.dev/docs/dialogs)

### Inferences (WebForms recipe patterns to implement and verify on the portal)
- **Wait helper `AfterPostback()`:** run each step in this order:
  1. Perform the action, such as selecting a dropdown with AutoPostBack.
  2. Wait for the async postback to finish: `await page.WaitForFunctionAsync("() => !window.Sys || !Sys.WebForms || !Sys.WebForms.PageRequestManager.getInstance().get_isInAsyncPostBack()")`.
  3. Assert the downstream element is ready, for example the item dropdown is enabled or contains options.

  For full postbacks (no UpdatePanel), use `page.RunAndWaitForNavigationAsync` or `WaitForURL`/`WaitForLoadState("load")` around the click. An alternative is `RunAndWaitForResponseAsync(r => r.Url.Contains(".aspx") && r.Request.Method == "POST")`.
- **Fill semantics:** WebForms textboxes with `AutoPostBack=true` post back on `change`/blur. `fill()` sets the value and fires `input`, but `change` may only fire on blur. After filling, press `Tab` and then call `AfterPostback()`.
- **Autocomplete fields** (AjaxControlToolkit AutoCompleteExtender, jQuery UI or Telerik):
  1. Type with `PressSequentiallyAsync(text, delay: 80–120ms)` so key events reach the extender.
  2. Wait for the suggestion list item matching the exact code or name.
  3. Click it, then verify the hidden "selected id" field or the read-only display field updated.
  4. Never accept a fuzzy first match. If the suggestion is not an exact match, stop and flag it.
- **Dynamic ids:** WebForms generates ids like `ctl00_ContentPlaceHolder1_gvItems_ctl03_txtQty` (ClientIDMode AutoID/Predictable; general WebForms knowledge).
  - Use attribute-suffix CSS: `[id$='_txtQty']` or `[name$='$txtQty']`.
  - Better, use `GetByLabel` or `GetByRole` when the page has proper `<label for>`.
  - For grid rows, use `Locator("tr").Filter(new(){ HasText = "ItemCode123" }).Locator("[id$='_txtQty']")`.
- **Grids where rows are added:** count rows before "Add item". After `AfterPostback()`, assert the count is n+1 and that the last row contains the item code. This is a per-row checkpoint inside the invoice.
- **Popups:**
  - For `window.open` lookups, use `context.RunAndWaitForPageAsync(...)` or `page.RunAndWaitForPopupAsync(...)`. The Dialogs page did not cover popups; this is API knowledge from the Page/Context docs.
  - For modal div popups (ModalPopupExtender, jQuery dialog), use a normal locator scoped to the modal container.
  - For iframes, use `FrameLocator`.
- **Old `showModalDialog`** (IE-era): unsupported in modern Chromium (general knowledge). If the portal still uses it, the page would already be broken in Edge for humans too. In that case, check for IE-mode. Neither Playwright nor Power Automate Desktop drives Edge IE mode well; PAD notes IE-mode setup is manual ([Microsoft: PAD prerequisites](https://learn.microsoft.com/en-us/power-automate/desktop-flows/setup)).
- **Session/ViewState expiry:** detect a redirect to the login page or a "Session expired" / "Validation of viewstate MAC failed" error. Re-login, then restart the current invoice from the beginning (never mid-way).
- Register a `dialog` handler that logs the message text. Accept only the dialog texts whitelisted in the recipe, and dismiss and fail on anything else.

### Gaps
- No public information found about eBizWiz's actual technology (AjaxControlToolkit vs Telerik vs custom) or whether it uses UpdatePanels. This must be found during a supervised recon session with the dealer.
- No authoritative Playwright doc or issue specifically about WebForms was found. The PageRequestManager approach is borrowed from the Selenium community.

## 3. Selector strategy and downloadable per-company "recipe" config

### Takeaway
Prefer user-facing locators (role/label/text). Where WebForms markup lacks them, use `id$=` suffix selectors. Keep all selectors, step order, waits and dialog whitelists in a versioned JSON/YAML recipe downloaded from your web app. The helper engine stays generic, so a portal change becomes a recipe update instead of a reinstall.

### Cited Findings
- Recommended locator order: `getByRole` > `getByLabel` > `getByPlaceholder` > `getByText` > `getByAltText` > `getByTitle` > `getByTestId`. "XPath and CSS selectors can be tied to the DOM structure," and long chains like `#tsf > div:nth-child(2)` are bad practice. — [Playwright: Locators](https://playwright.dev/docs/locators)
- Codegen's "Pick Locator" generates and lets you edit locators by clicking elements. `--save-storage` and `--load-storage` reuse a logged-in state, and the auth file must be treated as sensitive. — [Playwright .NET: Codegen](https://playwright.dev/dotnet/docs/codegen)
- Playwright 1.65 adds `NormalizeAsync()`, which converts locators to C# code. — [Playwright .NET release notes](https://playwright.dev/dotnet/docs/release-notes)

### Inferences
- **Recipe schema sketch:**
  - Header fields: `company: "diversey"`, `recipeVersion`, `minHelperVersion`, `portalBaseUrl`, `loginSteps[]`, `duplicateCheck{}`, `invoiceHeaderSteps[]`, `lineItemSteps[]`, `preSubmitAssertions[]`, `submitLocator` (never auto-clicked), `postSubmitSuccessSignal`, `dialogWhitelist[]`, `pacing{minMs,maxMs}`.
  - Each step has: `action` (fill|select|autocomplete|click|press|assertVisible|assertText|waitPostback|screenshot), `locator`, `fallbackLocators[]`, `valueFrom` (a JSON path into the invoice payload, such as `invoice.number` or `line.qty`), `transform` (date format such as dd/MM/yyyy, decimal rounding), `timeoutMs`, `optional`.
  - Locators are written in Playwright selector strings (`role=button[name="Add"]`, `css=[id$='_txtInvNo']`, `text=...`, `internal:label=...`) so they can be parsed with `page.Locator(str)`.
- Sign recipes: an Ed25519 signature checked by the helper, served over HTTPS from your backend. A tampered recipe could make the helper type data into the wrong site, so restrict navigation to an allowlisted host (`indiacrm.solenis.com`).
- Keep a "recipe self-test" that only navigates and asserts every locator resolves (count==1) without typing anything. Run it at start-up each session and report broken locators to the server before any invoice is attempted.
- Keep a recipe version per company (Diversey now, other principals later). Record the recipe version in each invoice's result record.

### Gaps
- No public example of a commercial "remote selector recipe" pattern for Playwright was found. This is a design inference, though it mirrors how RPA tools keep UI element repositories separate from flows.

## 4. Pacing, rate limiting, idempotency, resume/checkpoint, retries, failure lists

### Takeaway
Process one invoice at a time, at human speed, from a server-owned queue. Each invoice runs a fixed state machine: duplicate-check → fill → pre-submit review → user submits → verify → report. Persist the state locally and on the server so any crash resumes at the start of the current invoice. Never resume in the middle of a half-filled form.

### Cited Findings
- `slowMo` exists to slow operations for visibility. — [Playwright .NET: BrowserType API](https://playwright.dev/dotnet/docs/api/class-browsertype)
- Hard-coded sleeps make automation flaky. Wait on state instead, for example with assertions. — [Playwright: Actionability](https://playwright.dev/docs/actionability); [Checkly: waits](https://checklyhq.com/learn/playwright/interaction/waits)
- browser-use's docs warn that a client timeout can leave a run active, and that important external actions should be verified independently before retrying. The same principle applies to any portal submit. — [browser-use docs](https://docs.browser-use.com/introduction)

### Inferences
- **Per-invoice states:** `Pending → Checking → AlreadyInPortal | Filling → AwaitingUserSubmit → Submitted(UserConfirmed) → Verified → Reported`, plus `Failed(reason, step)` and `Skipped(user)`. Store them in a local SQLite or JSON journal under `%LOCALAPPDATA%` and mirror them to the web app through an API using an idempotency key of company + invoiceNo + invoiceDate.
- **Duplicate check:** before filling, use the portal's quick search or invoice list:
  1. Search by invoice number, or by number + date + retailer if numbers are reused across financial years.
  2. Parse the result grid.
  3. If found, mark `AlreadyInPortal` and capture a screenshot.
  4. If the search UI fails, stop: never assume "not found".
  5. Re-run the duplicate check after any crash or ambiguous submit, before retrying that invoice. This turns "did my last submit go through?" into a safe lookup.
- **Pacing:**
  - Wait a random 300–900 ms between field actions and 5–15 s between invoices.
  - Cap throughput at about N invoices per hour (configurable in the recipe).
  - Stop the batch after 3 consecutive failures, or on any unknown dialog or error banner.
  - This keeps load similar to a human and avoids tripping any portal throttling or lockouts. Use only the dealer's own credentials, and log in once per session rather than per invoice.
- **Retries:**
  - Retry transient failures (timeouts, postback hangs) once by reloading the entry page and starting the invoice again from blank.
  - Do not auto-retry on validation messages from the portal, such as an unknown product code or a GST mismatch. Put those on the failure list with the portal's message text and a screenshot, so a person can fix the master data.
- **Failure list UX:** at the end of a batch, show "12 entered, 3 already existed, 2 need attention (reasons)". Offer "retry failed" and "export list".
- Check the portal's terms of use and Diversey/Solenis IT policy on automated entry. User-present, user-submits automation with the dealer's own login is the conservative design (policy inference; no portal ToS was reviewed).

### Gaps
- No public information on eBizWiz rate limits, lockout thresholds or session timeouts.
- No sourced guidance on whether invoice numbers must be unique per distributor in the portal.

## 5. Human-in-the-loop pause before Submit

### Takeaway
Do not use `page.pause()` in production, because it opens the Playwright Inspector, a developer tool. Instead:
1. Fill the form.
2. Inject a fixed, non-interactive overlay banner in the page that shows what was filled.
3. Bring the window to the front.
4. Let the dealer click the portal's own Submit button.
5. Detect the post-submit success signal.

Optionally add an app-side "Confirm/Skip/Stop" dialog.

### Cited Findings
- `page.pause()` "pauses script execution" until Resume is pressed in the overlay or `playwright.resume()` is called. It requires headed mode. — [Playwright Page API](https://playwright.dev/docs/api/class-page)
- `Page.PauseAsync()` opens the codegen/Inspector controls. — [Playwright .NET: Codegen](https://playwright.dev/dotnet/docs/codegen)

### Inferences
- **Recommended pattern A (the user clicks the real Submit):**
  1. After filling, inject the banner with `page.AddInitScript` or `EvaluateAsync`. It sits as a top-of-page div with `pointer-events:none`, except for its own buttons. It shows: "Invoice INV-123 filled: 4 lines, total ₹12,345. Check the form, then click the portal's SUBMIT. [Skip this invoice] [Stop batch]".
  2. Highlight the Submit button with an outline.
  3. Wait on a race between (a) the recipe's success signal (a confirmation text, URL change or new grid row), (b) Skip/Stop clicked (exposed via `page.ExposeBindingAsync`), and (c) a timeout such as 15 min, then mark the invoice idle.

  This keeps the legal act of submitting with the human and gives an audit trail.
- **Pattern B (app-side confirm):** the WinForms/WPF helper shows a dialog with the invoice summary from your own data, next to the browser. "Submit for me" triggers Playwright's click on Submit. This is faster for bulk work but moves the submit click to automation. Offer it only after a trust period, or behind a setting.
- Re-inject the banner after every navigation, because a postback wipes injected DOM. `AddInitScript` runs on each load.
- Before showing the banner, run the recipe's `preSubmitAssertions`: line count, total and GSTIN read back from the form must equal the payload. If they don't match, show the banner in red with a "mismatch" warning.

### Gaps
- No public UX research was found on attended-RPA confirmation patterns specifically. The above is design inference.

## 6. Evidence: screenshots, tracing, logs, privacy

### Takeaway
For each invoice, save one full-page screenshot (WebP/JPEG) at pre-submit and one at post-submit, plus a structured JSON log. Record a Playwright trace only for failed invoices (start per invoice and discard on success, or use a "retain-on-failure" equivalent). Traces contain full DOM snapshots and network bodies, including portal session data, so keep them local, encrypted, short-lived, and upload only with consent.

### Cited Findings
- Traces include a screencast film strip, before/action/after DOM snapshots for every action, a Network tab with headers, bodies, status and timing, console logs, and errors. Start with `tracing.start({ screenshots: true, snapshots: true })` and stop with `tracing.stop({ path: 'trace.zip' })`. The `'on'` mode is "performance heavy"; modes include `retain-on-failure`. — [Playwright: Trace viewer](https://playwright.dev/docs/trace-viewer)
- trace.playwright.dev "loads the trace entirely in your browser and does not transmit any data externally". It can be viewed locally with `show-trace`. — [Playwright: Trace viewer](https://playwright.dev/docs/trace-viewer)
- 1.62 added WebP screenshots. 1.63 records aria and screen snapshots in traces. — [Playwright .NET release notes](https://playwright.dev/dotnet/docs/release-notes)
- Saved storage-state files (cookies) are sensitive and must not go into source control. — [Playwright .NET: Codegen](https://playwright.dev/dotnet/docs/codegen)

### Inferences
- **Tracing setup:** traces are per context. Call `Tracing.StartChunkAsync()` and `StopChunkAsync(path)` per invoice in a long-lived context (the .NET API has chunk methods; verify in the Tracing API page). Skip the path on success to discard.
- **Network bodies:** the network log includes login POST bodies, so start tracing only after login, or never trace the login step.
- **Screenshot naming and storage:** use `{company}/{yyyy-MM}/{invoiceNo}_{stage}.webp` in `%LOCALAPPDATA%`, with a 90-day retention setting. Upload to the web app only the post-submit screenshot as proof, over HTTPS to the dealer's own tenant.
  - Screenshots contain customer names, GSTINs and prices, which count as business/personal data under India's DPDP Act 2023 (general knowledge, not researched here).
  - Mask the password field and any customer phone numbers with Playwright's `Mask` option on `ScreenshotAsync`.
- **Logs:** JSON lines with timestamp, invoice key, step id, locator used, duration and outcome. Never log the password, cookies or the full payload.

### Gaps
- Did not verify the exact .NET `Tracing.StartChunkAsync` signature or trace file sizes. No size guidance appears in the docs.

## 7. Fallbacks when layout changes: dry-run, codegen, AI agents as a repair aid

### Takeaway
Use a three-level fallback:
1. A dry-run/self-test mode that resolves all recipe locators without typing.
2. Codegen "Pick Locator" (or the 1.65 aria-snapshot + `GetByRef` flow) to let a support engineer fix the recipe quickly.
3. AI browser agents (Stagehand, browser-use, Claude computer use, Skyvern) only offline, in a supervised support session, to propose new selectors. Never let them submit invoices in production.

### Cited Findings
- Stagehand:
  - `act()` performs actions. `observe()` returns candidate actions that can be replayed via `act()`.
  - v4 has a `selfHeal` option that "re-infer[s] an action when its recorded selector breaks."
  - Caching of act/observe results falls back to full inference when a cached selector no longer resolves.
  - Some caching required a Browserbase browser and API key in v2. The docs span v2–v4 and differ.
  - Sources: [Stagehand act (v4)](https://docs.stagehand.dev/v4/basics/act), [Stagehand caching (v4)](https://docs.stagehand.dev/v4/best-practices/caching), [Stagehand caching (v2)](https://docs.stagehand.dev/v2/best-practices/caching)
- browser-use:
  - It is an open-source Python library for local agents, plus a paid hosted Cloud with a different API.
  - The docs advise to "verify important external actions independently" and warn that client timeouts can leave runs active.
  - Its own model names are bu-4.0 and variants.
  - Source: [browser-use docs](https://docs.browser-use.com/introduction)
- Caution: the browser-use docs page contained embedded instructions aimed at AI readers (asking to send feedback via curl). The fetch tool ignored them. This shows how third-party pages can attempt prompt injection against AI agents, a real risk when an AI agent browses a portal. — [browser-use docs](https://docs.browser-use.com/introduction)
- Playwright 1.64 and 1.65 added agent-oriented features: WebMCP, `GetByRef` from "ai"-mode aria snapshots, and `NormalizeAsync()` to turn agent-picked locators into C# code. — [Playwright .NET release notes](https://playwright.dev/dotnet/docs/release-notes)
- Codegen supports recording, Pick Locator, and resuming a logged-in session via `--load-storage`. — [Playwright .NET: Codegen](https://playwright.dev/dotnet/docs/codegen)

### Inferences
- **Repair workflow:**
  1. Self-test fails, and the helper uploads the failing step id plus a screenshot and aria snapshot (no form data) to support.
  2. A support engineer reproduces on a test invoice (dry-run, never submitting) using codegen, or an AI agent that suggests a locator.
  3. The engineer validates the fix and publishes recipe vN+1.
  4. Helpers pull the new recipe at the next start.
- AI agents should not run in the production path, for four reasons:
  - They are non-deterministic.
  - They cost per run.
  - They need portal content sent to an LLM, which raises data-privacy issues for dealer invoice data.
  - They are exposed to prompt injection from page content.

  Claude computer use, Skyvern and browser-use are best treated as developer tools.
- "Test mode" should fill everything and stop at the banner with Submit visually disabled (an injected overlay over the button). Use it to train dealers and validate new recipes against real portal pages without creating records.

### Gaps
- Did not fetch Skyvern or Claude computer-use docs in this pass. Their current pricing and local-run options are not covered here.
- Stagehand's local (non-Browserbase) caching behaviour in v4 was not confirmed.

## 8. Alternatives: Power Automate Desktop, UiPath/AA community, Chrome extension

### Takeaway
Power Automate Desktop (PAD) is free on Windows 10/11 and supports attended runs, including on Home editions. It is viable for a single technical-ish dealer, but is hard to distribute, version and centrally update across many SMB dealers, and integration with your web app is weaker. UiPath and Automation Anywhere community editions are licensed for non-commercial or small use and are heavy for this purpose. A Chrome/Edge extension is the lightest install and uses the dealer's real browser session, but must be published and updated through the Web Store or policy, and is more constrained (MV3). The custom Playwright helper gives the most control.

### Cited Findings
- PAD on Windows 10/11 Home can create and monitor desktop flows but cannot trigger them from the cloud. Unattended runs need Pro or Enterprise. — [Microsoft: PAD prerequisites and limitations](https://learn.microsoft.com/en-us/power-automate/desktop-flows/setup)
- Attended flows are started by a person at the machine. — [Microsoft Learn: PAD training](https://learn.microsoft.com/en-us/training/modules/robotic-process-automation/2-pad)
- Since PAD 2.27 the Edge, Chrome and Firefox extensions ship with the installer. Newer releases can automate browsers without an extension through native browser drivers (2025 wave 1). — [Microsoft: Install PAD browser extensions](https://learn.microsoft.com/en-sg/power-automate/desktop-flows/using-browsers); [Microsoft release plan: direct browser control](https://learn.microsoft.com/en-us/power-platform/release-plan/2025wave1/power-automate/automate-browsers-using-direct-control-without-extensions)
- PAD web automation cannot attach to a browser opened under a different Windows user. Edge IE-mode setup must be done manually. — [Microsoft: PAD prerequisites](https://learn.microsoft.com/en-us/power-automate/desktop-flows/setup)

### Inferences
- **PAD:**
  - Pros: free, Microsoft-signed, has a recorder and UI-element repository.
  - Cons:
    - Each dealer needs a Microsoft account sign-in.
    - Distributing and updating flows across many dealers without premium/Dataverse is manual.
    - Passing data from your web app needs a file or HTTP actions.
    - Debugging remote dealer PCs is hard.

  PAD is a good "plan B" or proof-of-concept tool that you can record in an afternoon.
- **Chrome/Edge extension (MV3 content scripts):** it fills the form in the dealer's normal browser and session, has no separate browser, and is a small install. It can fetch the invoice queue from your web app and the recipe JSON (data only, since MV3 forbids remote code).
  - Cons: Web Store review delays for fixes (selectors can still update via remote JSON), no file-system screenshots without `chrome.tabs.captureVisibleTab` limits, and harder cross-frame/popup handling.
  - It is a strong contender if install friction matters more than control. (Inference; not separately researched.)
- **UiPath and Automation Anywhere community editions:** their licence terms typically restrict commercial or larger-org use (general knowledge; verify current terms). They are overkill for one portal.
- **WebView2 host:** embedding the portal in your own WPF app via WebView2 (Edge-based, preinstalled on Win11) is another option. It gives `ExecuteScriptAsync` and full UI control without Playwright, but you lose Playwright's auto-waiting, tracing and codegen. (Inference; Microsoft WebView2 docs were not fetched in this pass.)

### Gaps
- Current UiPath and Automation Anywhere community licence terms were not fetched.
- WebView2 docs, and the Chrome MV3 limits for this use case, were not fetched in this pass.
- No public case study was found of automating Indian FMCG/chemical dealer portals (DMS secondary-sales entry) with any of these tools.
