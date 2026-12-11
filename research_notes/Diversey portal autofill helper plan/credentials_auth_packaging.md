# Windows helper: credential storage, helper-to-API auth, packaging/update, signing, logging

Research date: 2026-12-04. Sources were fetched where possible; anything from memory or not re-verified is marked as an inference or a gap.

## Q1. Credential storage on the dealer PC: Credential Manager vs DPAPI vs Windows Hello (.NET and Node)

### Takeaway
For a .NET helper, the most practical choice is DPAPI with `ProtectedData` in `CurrentUser` scope plus app-specific entropy, saved to a file under `%LocalAppData%`. The other good choice is a `CRED_TYPE_GENERIC` Windows Credential Manager entry with `CRED_PERSIST_LOCAL_MACHINE`, written through Meziantou.Framework.Win32.CredentialManager. Both are tied to the Windows user, and neither stops malware already running as that user. Windows Hello can add a "user present" prompt, but `UserConsentVerifier` by itself protects nothing. Real Hello protection needs a `KeyCredentialManager` key, which is awkward to use from a non-packaged desktop app.

### Cited Findings
- `ProtectedData.Protect(byte[] userData, byte[]? optionalEntropy, DataProtectionScope scope)`: in .NET 10/11 there are span overloads too. On .NET Core/5+ it is "supported on Windows operating systems only" (it throws `PlatformNotSupportedException` elsewhere). Microsoft's sample comment says data encrypted with `CurrentUser` "can be decrypted only by the same current user". If you pass `optionalEntropy`, you must pass the same value to `Unprotect`. During impersonation you may get "Key not valid for use in specified state" unless the user profile is loaded. The package is `System.Security.Cryptography.ProtectedData` (v11.0.0 is listed). — [MS Learn ProtectedData.Protect](https://learn.microsoft.com/en-us/dotnet/api/system.security.cryptography.protecteddata.protect)
- How Credential Manager persists credentials (`CREDENTIAL.Persist`):
  - `CRED_PERSIST_SESSION` lasts only for the logon session.
  - `CRED_PERSIST_LOCAL_MACHINE` is "visible to other logon sessions of this same user on this same computer and not visible to logon sessions for this user on other computers".
  - `CRED_PERSIST_ENTERPRISE` is also visible "to logon sessions for this user on other computers", meaning it roams with roaming profiles.
  - Max blob size is `CRED_MAX_CREDENTIAL_BLOB_SIZE` = 5*512 = 2560 bytes.
  - For `CRED_TYPE_GENERIC` the blob is "defined by the application", so any process running as that user can read it back. — [MS Learn CREDENTIAL struct](https://learn.microsoft.com/en-us/windows/win32/api/wincred/ns-wincred-credentiala)
- Meziantou.Framework.Win32.CredentialManager provides `CredentialManager.WriteCredential(applicationName, userName, secret, comment, persistence)`, `ReadCredential(applicationName)` (returns null if missing, exposes `.UserName` and `.Password`) and `DeleteCredential` (throws `Win32Exception` if missing). The README sample uses `CredentialPersistence.LocalMachine`. — [GitHub meziantou/Meziantou.Framework](https://github.com/meziantou/Meziantou.Framework/tree/main/src/Meziantou.Framework.Win32.CredentialManager)
- Windows Hello:
  - `UserConsentVerifier` only confirms the user gave consent and "doesn't actually protect the action". Windows Hello protects keys stored in the TPM. — [Raymond Chen, Old New Thing (Sep 2024)](https://devblogs.microsoft.com/oldnewthing/20240924-00/?p=110308)
  - Desktop (non-UWP) apps must call `UserConsentVerifierInterop.RequestVerificationForWindowAsync(hwnd, ...)` and not `RequestVerificationAsync`. — [MS Learn Windows Hello](https://learn.microsoft.com/nb-no/windows/apps/develop/security/windows-hello)
  - A developer reports that `KeyCredentialManager` from a non-UWP app has no CoreWindow association and no custom prompt text, and that keys live in the Microsoft Passport KSP. — [MS Q&A](https://learn.microsoft.com/en-gb/answers/questions/2100684/undocumented-usage-of-ncrypt-api-for-microsoft-pas)
- Node: `keytar` (atom/node-keytar) was archived on 2022-12-15 and is outdated info. Replacements:
  - `@zowe/secrets-for-zowe-sdk`: a Rust-based `keyring` module with a keytar-like API and backward compatibility with keytar-saved credentials. — [Zowe Medium](https://medium.com/zowe/secrets-for-zowe-sdk-d8f6a485c7ae), [Zowe issue #1622](https://github.com/zowe/zowe-cli/issues/1622)
  - Electron `safeStorage`, used by MongoDB Compass. — [MongoDB COMPASS-6437](https://jira.mongodb.org/browse/COMPASS-6437)
  - VS Code `SecretStorage`, for extensions only.
  - Native modules complicate bundling because they can't be embedded in a bundled JS file. — [Zowe EXTENDERS.md](https://cdn.jsdelivr.net/npm/@zowe/secrets-for-zowe-sdk@8.33.4/src/keyring/EXTENDERS.md)

### Inferences
- **Threat model.**
  - Malware running as the dealer's user can call `Unprotect` or `CredRead` exactly as the helper does, so neither DPAPI nor Credential Manager defends against same-user malware. Entropy is only obfuscation, because it is embedded in the helper binary.
  - Other Windows users on the PC cannot decrypt a `CurrentUser` DPAPI blob or read another user's Credential Manager entries. An admin can still compromise the user.
  - Backups: copying the DPAPI blob file to another machine or user does not let you decrypt it, because it is bound to the user's DPAPI master key. (General DPAPI knowledge; the fetched page only states the "same current user" sentence.)
  - Roaming: avoid `CRED_PERSIST_ENTERPRISE` so the portal password doesn't roam. Keep the DPAPI file in `%LocalAppData%` (not `%AppData%\Roaming`) so it isn't synced or roamed.
- **Do not use `DataProtectionScope.LocalMachine`.** Any user or process on the PC can decrypt it.
- **Practical recommendation.** Store `{username, password, savedAt}` as DPAPI-CurrentUser-encrypted JSON in `%LocalAppData%\<App>\vault.bin`. Optionally add a Hello presence check (`UserConsentVerifierInterop`) before each portal run as a UX/consent gate, and treat it as a gate, not encryption.
  - Credential Manager has a benefit: dealers can see and delete the entry in Control Panel.
  - Credential Manager has a drawback: the same visibility lets a casual user reveal it through `cmdkey`/tools.
  - Either option is fine. Pick one, and offer a "Forget my portal password" button.
- **Keep the password out of the browser.** Wipe the password buffer after Playwright `FillAsync`. Never pass it on a command line or in an env var. Never write it into Playwright traces (disable tracing/screenshots on the login step) or persist it in a browser profile's password store. Use a fresh, non-persistent browser context or a dedicated user-data dir with password saving off.

### Gaps
- I found no official Microsoft sample for `KeyCredentialManager` + `RequestSignAsync`-derived key wrapping in an unpackaged .NET 10 WinForms/WPF app. Feasibility should be confirmed by a spike.
- Target frameworks of the latest Meziantou CredentialManager package weren't visible on the fetched page. AdysTech.CredentialManager was not checked.

## Q2. How the helper authenticates to our API (pairing, RFC 8628, refresh tokens, revocation, scope)

### Takeaway
Implement an RFC 8628-style device authorization grant on the ASP.NET Core backend:
1. The helper shows a short user code (and optionally a QR of `verification_uri_complete`).
2. The shop owner, already logged in to the PWA, approves it on a "Link helper" page that shows the device name. The page also asks the user to confirm the code matches.
3. The backend then issues a device-bound, narrowly scoped refresh token (e.g. `claims:read claims:mark-reported` for one shop). The helper stores it with DPAPI, and the shop owner can list and revoke it from the web app.

### Cited Findings
- **Flow.** The client POSTs `client_id` and `scope` to a device authorization endpoint.
  - The response holds `device_code`, `user_code`, `verification_uri` and `expires_in` (required), plus optional `verification_uri_complete` and `interval`. The default interval is 5 s.
  - The client polls the token endpoint with `grant_type=urn:ietf:params:oauth:grant-type:device_code`.
  - Errors are `authorization_pending`, `slow_down` (the interval "MUST be increased by 5 seconds" for this and all later requests), `access_denied` and `expired_token`. — [RFC 8628](https://www.rfc-editor.org/rfc/rfc8628)
- **RFC 8628 security considerations.**
  - Rate-limit user-code attempts. Example: an 8-char base-20 code has about 34.5 bits of entropy, and rate limiting plus a short lifetime make guessing impractical.
  - The device code "SHOULD" have very high entropy.
  - Remote phishing: show device details at approval time, and confirm the device is in the user's possession, especially when `verification_uri_complete` or a QR code is used.
  - With a QR code, the device must still display the user code, and the server should ask the user to confirm it matches.
  - Back off on timeouts. — [RFC 8628](https://www.rfc-editor.org/rfc/rfc8628)

### Inferences
- **Backend design**, fits the existing JWT + multi-tenant model:
  - Table `HelperDevices(Id, ShopId, UserId, DeviceName, CreatedAt, LastSeenAt, RefreshTokenHash, Scopes, RevokedAt)`.
  - `POST /api/helper/device/code` returns `{device_code (32+ random bytes, store hash only), user_code (8 chars, unambiguous alphabet, e.g. BCDFGHJKLMNPQRSTVWXZ), expires_in 600, interval 5}`.
  - The web page `/link-helper?code=XXXX-XXXX` requires the logged-in owner role. It shows "Approve 'Diversey helper on DESKTOP-ABC'?" and the shop name.
  - `POST /api/helper/device/token` returns a short-lived access JWT (e.g. 10–15 min) with `scope=claims:read claims:report`, `shop_id`, `device_id` and `aud=helper-api`, plus an opaque refresh token. Rotate the refresh token on each use, and revoke the chain if an old one is reused.
- **Least privilege.**
  - Add a separate authorization policy, e.g. `[Authorize(Policy="HelperScope")]`, that accepts only tokens with `aud=helper-api`.
  - Expose only two or three endpoints: `GET /api/helper/claims/unreported?month=` and `POST /api/helper/claims/{id}/reported` (idempotent, carries the portal reference number).
  - Normal web JWTs should not be accepted on helper endpoints, and helper tokens must be rejected everywhere else.
- **Revocation.** The "Linked devices" list in shop settings sets `RevokedAt`. Each refresh checks it, so revocation takes effect within one access-token lifetime. For instant revocation, also check `device_id` on every helper call; that is cheap at this scale.
- **Storage on the PC.** Protect the refresh token with DPAPI-CurrentUser, as for the portal password, but in a separate blob. Never log it.
- **Simpler alternative with the same security.** Skip polling: the web app generates a one-time 8-char pairing code (5–10 min TTL, rate-limited), and the user types it into the helper, which exchanges it for a refresh token. RFC 8628 polling is nicer UX (the helper just shows a code) and better standardized. Libraries such as OpenIddict support the device grant in ASP.NET Core; this was not re-verified in this session.

### Gaps
- I did not fetch OWASP guidance pages or OpenIddict docs in this session. OpenIddict's device-flow support in its .NET 10-compatible version should be confirmed before relying on it.

## Q3. Local loopback link between the PWA and the helper (custom URL protocol, localhost server)

### Takeaway
Avoid a localhost HTTP server if possible. Since Chrome 142 (late 2025), a public site calling `localhost` triggers a Local Network Access permission prompt, and such servers carry CSRF and DNS-rebinding risk. The cloud API (Q2) should be the data channel. Optionally add a custom URL scheme (`grockhata-helper://run?month=2026-11`) as a "launch helper" button that carries no secrets and no trusted data. The helper then re-fetches everything from the API with its own token.

### Cited Findings
- **Chrome Local Network Access (LNA).**
  - Requests from a public origin to loopback (127.0.0.0/8, ::1, localhost) require the new local-network/loopback permission.
  - The prompt shipped in Chrome 142 per Google's updated post; a Chromium intent-to-ship thread mentions 141, so sources differ.
  - The permission is limited to secure contexts.
  - Service and shared workers need the origin to already hold the permission.
  - The rationale is to mitigate CSRF against local devices and to limit fingerprinting. — [Chrome blog: Local Network Access](https://developer.chrome.com/blog/local-network-access), [Chrome LNA guide](https://developer.chrome.com/docs/modern-web-guidance/guides/security/local-network-access), [blink-dev Intent to Ship](https://groups.google.com/a/chromium.org/g/blink-dev/c/cwu_RUmBpzY)

### Inferences
- **If a localhost server is still needed** (e.g. for live progress in the PWA):
  - Bind to 127.0.0.1 only, never 0.0.0.0.
  - Use a random port written to a per-user file, or a fixed port plus a token.
  - Check `Host` is exactly `127.0.0.1:<port>`/`localhost:<port>` to defeat DNS rebinding.
  - Check that `Origin` equals the production PWA origin.
  - Require a per-session bearer secret obtained via pairing.
  - Accept only POST with a JSON content type (forces a CORS preflight). Return CORS headers only for the exact origin.
  - Never expose "fill portal with password" without user confirmation in the helper UI.
  - Edge and Chrome will also show the LNA prompt to dealers, which adds friction.
- **Custom protocol handler risks.**
  - Any website or email link can invoke `myapp://`, so treat every parameter as untrusted.
  - Do not auto-submit anything. Show a confirmation window in the helper ("Report 14 bills for Nov 2026 to Diversey?").
  - Validate parameters against a strict allowlist and never pass them to a shell.
  - Register it per-user under `HKCU\Software\Classes\<scheme>` (no admin needed). Velopack/Inno can write this at install.
- **Recommendation:** the helper polls or pulls from the cloud API, the PWA shows status from the same API, and the custom scheme serves only as a convenience launcher.

### Gaps
- I did not verify Edge's exact LNA rollout version. It is Chromium-based, so it is likely the same, but unconfirmed.

## Q4. Packaging and auto-update (single-file publish, MSIX vs Velopack vs Squirrel vs Inno; no admin; Playwright size)

### Takeaway
Velopack is the best fit. Its `Setup.exe` installs per-user to `%LocalAppData%\{packId}` without elevation. It does delta updates from any static host (GitHub Releases, S3/R2, our own server), has a C# SDK, and signs binaries, Setup.exe and the MSI directly via Azure Artifact Signing or signtool. Squirrel.Windows is effectively superseded (Velopack ships a migration guide). Use Playwright with `Channel = "msedge"` so no Chromium is bundled; Edge is preinstalled on Windows 10/11.

### Cited Findings
- **Velopack install locations.** The Windows installer "will extract the application to `%LocalAppData%\{packId}`". `Setup.exe --installto <DIR>` overrides that.
- **Velopack MSI.** An optional MSI comes from `vpk pack --msi`. `--instLocation PerUser` installs to LocalAppData with no elevation. `PerMachine` goes to Program Files and requires elevation. The default is `Either`. — [Velopack installer docs](https://docs.velopack.io/packaging/installer)
- **Velopack overview.**
  - It is an install and auto-update framework for cross-platform desktop apps.
  - Updates can be hosted "anywhere static files can be served" (cloud storage, GitHub Releases).
  - There are migration guides from Squirrel.Windows/Clowd.Squirrel and ClickOnce.
  - SDKs exist for C#, Rust, JS, C++ and Python. — [Velopack docs intro](https://docs.velopack.io/)
  - Update application is "highly optimised" and can often run in the background. The NuGet `Velopack` package was at 1.2.x at the time of search. — [NuGet Velopack](https://www.nuget.org/packages/velopack)
- **Velopack signing.**
  - `vpk pack --azureTrustedSignFile metadata.json` (with `Endpoint`, `CodeSigningAccountName`, `CertificateProfileName`; uses `DefaultAzureCredential`) "will sign your application binaries, Setup.exe, and the MSI". It timestamps with `http://timestamp.acs.microsoft.com`.
  - `--signParams` passes signtool arguments, e.g. a PFX/token cert.
  - `--signTemplate "AzureSignTool.exe sign ... {{file}}"` supports other tools, such as cloud HSM signers.
  - From Velopack 1.3 signing works from Linux/macOS too, but MSI must be built on Windows. — [Velopack signing docs](https://docs.velopack.io/packaging/signing)
- **Playwright with an installed browser.**
  - Supported channels: `chrome`, `msedge`, `chrome-beta`, `msedge-beta`.
  - Branded browsers' headless mode differs from Playwright's headless shell.
  - Enterprise browser policies may interfere with launching them, which Playwright considers out of scope.
  - `PLAYWRIGHT_BROWSERS_PATH` controls where bundled browsers go if you do download them.
  - `playwright install msedge` installs to the global OS location and replaces the existing install. — [Playwright .NET browsers](https://playwright.dev/dotnet/docs/browsers)

### Inferences
- **Publish settings.** Use `dotnet publish -c Release -r win-x64 --self-contained -p:PublishSingleFile=true` (self-contained, because dealers won't have the .NET 10 runtime), then pack with `vpk pack`.
  - Microsoft.Playwright for .NET ships a Node-based driver (`.playwright` folder) alongside the app. This driver is not re-verified here. In practice that means not a true single file: expect tens of MB for the driver.
  - Self-contained .NET adds roughly 60–80 MB uncompressed (trimming helps, but WinForms/WPF trimming is limited).
  - Velopack delta updates keep monthly updates small.
  - No Chromium download (about 150 MB+) is needed when using `Channel="msedge"`. Never run `playwright install` on dealer PCs.
- **Launch options.** `LaunchAsync(new() { Channel = "msedge", Headless = false })`. A visible window lets the dealer watch and handle CAPTCHAs/OTP on the portal. Use a dedicated `UserDataDir` under `%LocalAppData%` if session persistence is wanted. Otherwise use an ephemeral context.
- **Comparison of packaging options.**
  - **MSIX:** clean install/uninstall and per-user, but needs a trusted signing cert even for sideloading. App Installer-based auto-update works, but MSIX sandbox and virtualization quirks with Playwright launching Edge are a risk.
  - **Inno Setup:** can do per-user (`PrivilegesRequired=lowest`) but has no built-in auto-update.
  - **Squirrel.Windows:** legacy, migrate to Velopack.
  - **Microsoft Store:** see Q5. MSIX Store submissions get free Microsoft signing and no SmartScreen prompts. That is the only no-cost route to zero warnings.
- **Update feed.** Host `releases.win.json` plus packages on our own HTTPS domain or GitHub Releases. Call `UpdateManager.CheckForUpdatesAsync()` at startup. Apply on exit or prompt.

### Gaps
- I did not verify the exact installed size of Microsoft.Playwright's driver for .NET 10, or whether it can be trimmed. Measure in a spike.
- I did not verify Velopack delta-update details or the current stable version number (NuGet listings showed inconsistent numbering).

## Q5. Code signing in 2025–2026: OV vs EV, Azure Artifact Signing eligibility for India, SmartScreen, costs

### Takeaway
As of late 2026, Azure Artifact Signing (renamed from Trusted Signing) Public Trust is **not available to India-based organizations or individuals**. Organizations must be in US/CA/EU/UK/AU/NZ/JP/KR/SG/CH/NO/IL, and individuals in US/CA. An India-based seller therefore needs a conventional OV code-signing cert from a CA reseller. Since 2023 the key must sit on a hardware token or cloud HSM, and from 2026-03-01 certificates last at most 460 days. EV no longer buys instant SmartScreen reputation, so OV is the rational choice. Alternatively, ship via the Microsoft Store as MSIX, which Microsoft signs for free.

### Cited Findings
- **Artifact Signing eligibility.** Quote: "Public Trust certificates are available to organizations in the United States, Canada, the European Union, the United Kingdom, Australia, New Zealand, Japan, South Korea, Singapore, Switzerland, Norway, and Israel. Individual developers must be located in the United States or Canada." Private Trust has no geographic restriction. Identity validation takes 1–30 business days. — [MS Learn Artifact Signing quickstart (updated 2026-11-20)](https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart)
  - Microsoft Q&A threads (2025–2026) also report non-supported regions being blocked. — [MS Q&A](https://learn.microsoft.com/en-us/answers/questions/2243504/trusted-signing-for-other-countries), [MS Q&A 5810735](https://learn.microsoft.com/en-us/answers/questions/5810735/cant-create-a-new-trusted-signing-individual-ident)
- **Artifact Signing FAQ.**
  - It requires a paid Azure subscription (no free, trial or sponsored).
  - It does not issue EV certs "and there's no plan to".
  - Custom CN/O is not allowed.
  - SmartScreen reputation "builds up automatically" by file-hash download history.
  - Pricing is not pro-rated. — [MS Learn Artifact Signing FAQ (2026-11-17)](https://learn.microsoft.com/en-us/azure/artifact-signing/faq)
- **Artifact Signing pricing.** Basic includes 5,000 signatures/month and 1 certificate profile of each type. Premium includes 100,000 and 10 per type. The pricing page rendered "$-" placeholders for prices. — [Azure pricing](https://azure.microsoft.com/en-us/pricing/details/artifact-signing/)
  - Microsoft's SmartScreen doc says it "Starts at $9.99/month". — [MS Learn SmartScreen reputation](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation)
- **SmartScreen.**
  - "EV certificates no longer bypass SmartScreen … Paying a premium for EV solely to avoid SmartScreen warnings is no longer justified."
  - OV/EV-signed apps are still flagged as unrecognized until reputation accumulates, but the verified publisher name is shown.
  - Building reputation "can take several weeks and hundreds of clean installs from a wide audience".
  - Signing with the same certificate lets reputation carry over to new versions. Changing the signing identity affects the publisher trust signal.
  - Store apps never see SmartScreen warnings.
  - On Windows 11, Smart App Control may block unsigned files without positive reputation. — [MS Learn SmartScreen reputation (2026-05)](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation)
- **Certificate validity.**
  - CA/B Forum ballot CSC-31: code-signing certificates issued on or after 2026-03-01 must not exceed 460 days. This applies to both OV and EV. — [CA/B Forum ballot CSC-31](https://cabforum.org/2025/11/17/ballot-csc-31-maximum-validity-reduction), [CA/B Forum CS requirements](https://cabforum.org/working-groups/code-signing/requirements/)
  - DigiCert issues 459-day certificates. — [DigiCert KB](https://knowledge.digicert.com/alerts/code-signing-certificates-459-day-validity)
- **OV pricing** (indicative, reseller-dependent, USD):
  - Sectigo OV is listed from USD 39.99/yr by an India-focused reseller. — [ThePrint/SignMyCode PR](https://theprint.in/ani-press-releases/signmycode-in-offers-most-affordable-code-signing-certificates-starting-at-usd-39-99-per-year/1343270)
  - About $219/yr entry is cited by SSL Dragon. Most orders ship on a hardware token or use cloud HSM signing. — [SSL Dragon](https://www.ssldragon.com/hi/ssl-certificates/code-signing/)
  - The Indian reseller PrecisionTech quotes INR prices on request, plus GST. — [PrecisionTech](https://precisiontech.in/web-cloud/ssl-certificates/code-signing-certificate/)
- **Microsoft Store.**
  - MSIX packages submitted to the Store are signed by Microsoft for free.
  - EXE/MSI submissions must be Authenticode-signed by the publisher with a Microsoft Trusted Root Program CA cert, and the PE files inside must be signed too. — [MS Learn code signing options](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/code-signing-options), [MS Learn Win32 via Store](https://learn.microsoft.com/en-us/windows/apps/distribute-through-store/how-to-distribute-your-win32-app-through-microsoft-store)

### Inferences
- **Recommended path for an India-based company:**
  1. Buy a 1-year OV code-signing cert from a Sectigo/Certum/SSL.com reseller. Cloud-HSM signing (e.g. SSL.com eSigner or a reseller cloud option) fits CI better than a USB token. Use `vpk --signTemplate` with the vendor's CLI.
  2. Sign every release with the same identity so reputation accumulates.
  3. Warn early dealers about the "unrecognized app" prompt.
  4. Budget roughly USD 40–300/yr (approx. INR 3,500–26,000 + 18% GST) for OV, versus more for EV with no SmartScreen benefit.
- **Store alternative:** package as MSIX for the Store to get free signing and no SmartScreen prompts. Auto-update is then handled by the Store, and Velopack is not used. Trade-offs:
  - Store certification turnaround.
  - MSIX constraints for Playwright/Edge launching need to be tested.
  - The Store listing is public unless private audience options are used (not verified here).
- **Watch for change.** If Microsoft later adds India to Artifact Signing (about USD 9.99/month), switch to it. Velopack has first-class `--azureTrustedSignFile` support. Changing the publisher identity will reset publisher reputation to some degree.

### Gaps
- No authoritative INR list prices were found. Get quotes from Indian resellers.
- Certum's current cloud/OV offering and price weren't returned by search.
- Current Microsoft Store individual/company developer registration fees for India weren't verified this session.
- No Microsoft roadmap for adding India to Artifact Signing was found.

## Q6. Logging and crash reporting without leaking passwords or customer data

### Takeaway
Use structured logging (Serilog/Microsoft.Extensions.Logging) to a rolling local file under `%LocalAppData%`, with an explicit allowlist of fields. If using Sentry: keep `SendDefaultPii=false` (the default), scrub in `BeforeSend`/`BeforeBreadcrumb` before data leaves the PC, and never log the portal password, refresh/access tokens, Playwright page HTML, or customer names and amounts.

### Cited Findings
- Sentry .NET:
  - The SDK "purposefully does not send PII" by default (`SendDefaultPii` is off).
  - Sentry recommends scrubbing in `BeforeSend`/`BeforeSendTransaction` "before it is sent". Returning null drops the event.
  - Server-side scrubbing still means the data reaches Sentry's servers.
  - Breadcrumbs can capture log statements. Use `BeforeBreadcrumb` or disable the logging breadcrumb integration, and avoid logging PII in the first place. — [Sentry .NET sensitive data](https://docs.sentry.io/platforms/dotnet/data-management/sensitive-data/)

### Inferences
- **Rules for the helper.**
  1. Wrap the secret in a `SecretString`-style type whose `ToString()` returns `***`, so it can't be logged by accident.
  2. Log only IDs (bill id, our claim id, portal reference no.), counts, durations, step names, and HTTP status codes.
  3. Disable Playwright tracing, video and screenshots by default. If a "diagnostic mode" is enabled by the dealer, mask the password field (Playwright screenshot `Mask` option) and skip the login step. Store artifacts locally and upload only with explicit consent.
  4. Strip `Authorization` headers and query strings from logged HTTP calls.
  5. Run `BeforeSend` to remove exception messages that may contain portal page text.
  6. Set a retention cap on log files (e.g. 14 days or 10 MB).
  7. Add an "Export diagnostics" button that zips the logs for support, rather than sending them automatically.
- **Crash reports.** Sentry (or our own `/api/helper/telemetry` endpoint) should carry only helper version, OS build, step name and exception type and stack. A minimal self-hosted endpoint on the existing backend avoids a third-party processor for Indian customer data. Whether to use Sentry is a product/privacy call.

### Gaps
- I did not fetch OWASP Logging Cheat Sheet text this session. Its guidance (do not log session IDs, passwords, or tokens; sanitize log injection) is well known but not cited here.
- I did not check Indian DPDP Act implications for crash telemetry.
