# Live app code review: frontend, build/test health, operations (origin/main 63c716d)

All paths are relative to the repository root. They were checked against a clean checkout of 63c716d. No files were changed.

## Build, lint and test results

### Takeaway
Everything passes on the live code. Frontend: lint has 0 errors and 8 warnings; vitest has 238/238 passing; the build works; first-load JS is 127.2 KB gzip against a 130 KB budget, so only 2.8 KB is left. Backend: 642/642 tests pass against PostgreSQL in Testcontainers. `dotnet build -warnaserror` fails here only because there is no Six Labors licence key on this machine; CI supplies the key.

### Cited Findings
- `npm ci`: OK, 421 packages. `npm audit` (all deps): 5 vulnerabilities (1 critical, cross-spawn 7.0.0-7.0.6, GHSA-ghv9-86vm-4v8m; plus glob and minimatch, moderate). All of them are dev-only: `npm audit --omit=dev --audit-level=high`, the CI gate, reports 0. — frontend/package-lock.json, .github/workflows/ci.yml
- `npm run lint` (oxlint): exit 0, 8 warnings. These are react(use-memo) non-simple deps at src/lib/menuConfig.ts:116 and src/components/CategoryMenu.tsx:72; react(purity) Date.now/new Date during render at src/screens/AdminCodeGate.tsx:44, src/screens/AdminReviewPanel.tsx:19 and src/components/SupportAccessCard.tsx:17; and only-export-components at ReplyTemplatesPanel.tsx:9,12 and PlatformRolesGrid.tsx:14.
- `npm test` (vitest 5.0.5): 55 files and 238 tests pass in 5.6 s.
- `npm run build` (tsc -b && vite build): OK. The PWA precaches 230 entries (4.78 MB), including hiMore/guMore/enMore at about 400 KB each raw. `npm run budget`: "127.2 KB first-load JavaScript (gzip), budget 130 KB". That is 98% used, so the next feature that touches the entry chunk will break CI.
- `dotnet build -warnaserror`: fails here only with ImageSharp "No Six Labors license found" (SixLabors.ImageSharp.targets:35). 0 other warnings. The same build passes without -warnaserror. CI sets SixLaborsLicenseKey from secrets (ci.yml), so fork PRs without secrets will fail the backend job (PLAUSIBLE: fork PRs do not get secrets).
- `dotnet test` (Docker running): Passed 642, Failed 0, Skipped 0, 6 min 40 s.

## Frontend bugs and risks

### Takeaway
I found one definite logic bug: Undo-before-sync can never cancel a queued write. The customer-display channel has a plausible crash. Every write path depends on server idempotency, which appears to be in place. I found no i18n key gaps: hi and gu are typed or tested against en.

### Cited Findings
- VERIFIED BUG: frontend/src/lib/outbox.ts:105. `if (!op || flushing)`: `flushing` is a `Map` (line 48) and is always truthy, so `cancelPending` always returns false. The caller frontend/src/lib/data.ts:196 then always enqueues a reversal. Result: an offline "Undo" of a khata entry sends both the entry and a reversal to the server instead of dropping the unsent entry, which leaves extra ledger rows and makes statements noisy. Fix: `if (!op || flushing.has(shopId)) return false`.
- RISK: outbox.ts:171-175. The op is deleted only after the response arrives. If the tab closes or crashes in between, or two tabs flush the same shop (the `flushing` map is per-tab), the op is POSTed again. Safety depends on server idempotency by record ID. This is present for products, stock, orders and planner (backend StockService.cs:104-108, StoreEndpoints.cs:148, PlannerEndpoints.cs:218), but I did not verify it for every one of the 16 OutboxKinds. Suggest a test that replays every kind twice, plus a Web Locks API / BroadcastChannel leader so only one tab flushes.
- RISK: outbox.ts:184-188. An op refused with 4xx is marked failed and the loop moves on, so later ops that depend on it (a khata entry for a customer whose create failed) also fail one by one. Suggest stopping dependents, or grouping them by customerId.
- PLAUSIBLE CRASH: frontend/src/lib/customerDisplay.ts:29-35. Each display posts `{hello:true}` on its own BroadcastChannel. A second open display window (or a reload while the old one is still closing) receives that hello and passes it to `onState` as a DisplayState with no `lines` or `total`. Fix: in `watchDisplay`, ignore messages that have `hello` or lack `lines`.
- React purity: src/screens/AdminCodeGate.tsx:44 compares `verifiedUntil` with `Date.now()` during render, so the admin two-step gate does not re-lock when the window expires unless something re-renders. Suggest a timer or state that re-renders at `verifiedUntil`.
- Hook deps: src/lib/menuConfig.ts:116 uses `useMemo(..., [trades.join(','), stamp])` with exhaustive-deps disabled. It is correct only while `stamp` changes whenever `results` changes; `results` itself is not a dep (PLAUSIBLE stale menu).
- TanStack Query: main.tsx:25-30 sets `networkMode: 'always', retry: false, staleTime: 30s`. Query functions fall back to the saved copy offline. Cache refresh after sync goes through `installSyncHandler` (data.ts). I found no stale-cache bug.
- i18n: hi.ts and gu.ts are typed `Texts`, and hiMore is typed `TextsMore`, so missing Hindi keys fail tsc. Gujarati is checked by i18n/gu.test.ts (it passes). The risk is at i18n.ts:52-56, where `moreLoaders` runs fire-and-forget and the language is marked `loaded` first. If the ~95 KB gzip *More chunk fails to download (flaky network before the service worker is installed), those keys stay missing for the session. Hindi has no fallback (`fallbackLng default: []`), so raw keys would show. Suggest catch-and-retry, and adding `en` as the fallback for hi.
- Hash router (src/router.ts) is a minimal useSyncExternalStore on hashchange and is fine.

## Operations: CI, deploy, start-up, backups

### Takeaway
Deploy is manual (workflow_dispatch plus typing DEPLOY), takes a pre-release backup, runs migrations in a separate `migrate` service as the owner role, and gates on /api/health/ready. Optional SMS, email and AI settings no longer crash start-up. The main gaps: backups stay only on the same server, there is no automatic rollback, the SSH host key is trusted on first use, and a mis-ordered abort in deploy.sh.

### Cited Findings
- Start-up with optional settings: SMS (Identity/Otp.cs:148-158), email (EmailCodes.cs:124), and AI readers (BillPhotos.cs:99, DairyChecks.cs:110, DairyAssistant.cs:74, ServiceAssistant.cs:90, InvoicePhotos.cs:143, AdminAi.cs:117, VoiceAndConsent.cs:60) are registered only when configured. I grepped every minimal-API handler parameter of these types: only IOrderReader is non-nullable (WhatsAppOrders.cs:122,183; VoiceAndConsent.cs:86; OrderDrafts.cs:98), and it is always registered with a RuleOrderReader fallback (OrderDrafts.cs:78-80). The others are injected as nullable (`IEmailSender?`, `ISpeechReader?`). No remaining PR #24-type crash found. Start-up deliberately refuses to start on dev keys, superuser DB login, SeedDemo, or admin two-step off (Common/Hardening.cs:50-117). That is intended.
- deploy.sh line 47 copies the new docker-compose.yml, backup.sh and split-roles.sh into /opt/grocery-khata *before* the DB_OWNER_PASSWORD check at lines 49-52 aborts. A failed deploy therefore leaves the new compose file next to the old TAG, and any later manual `docker compose up` (or a server reboot with changed config) runs a half-updated stack. Fix: do the check before the `cp`.
- deploy.sh lines 63-71: on a health-check failure it only prints rollback instructions. There is no automatic rollback, and the migrate step may already have changed the schema. Suggest auto-reverting TAG; restoring the DB stays manual.
- deploy.sh line 56: the pre-release backup runs only if `db` is already running. On a stopped stack the release migrates with no backup. With `set -e`, backup.sh `dump` also calls `admin_log` (backup.sh:31-38). If the platform_activities table does not exist yet (first release on an old DB), the dump succeeds but the step fails and the deploy aborts (PLAUSIBLE).
- Backups: backup.sh keeps dumps 14 days in ./backups on the same VPS (docker-compose.yml backup service). There is no off-server copy and no restore test; comments say only "Copy these off the server too". A disk or VPS loss loses all backups.
- deploy.yml "SSH key" step: `ssh-keyscan -H "$server" >> known_hosts` trusts whatever key answers (TOFU on every run), so a MITM could receive the source and the Six Labors licence. Fix: store the server host key in a secret and write it to known_hosts.
- split-roles.sh:11-13 passes the owner password as `psql -v owner_pw=...`, visible in the process list inside the db container while it runs (minor). The PR #24 fix of `\gexec` is present (line 12). Secrets are kept out of the app: DB passwords are blanked in the api/migrate environments (compose lines 116-118, 140-142), and the licence and source are removed by `trap` (deploy.sh:39).
- Health checks: db has pg_isready. api and web have no Docker healthcheck, so restart: unless-stopped recovers crashes but not hangs. deploy waits for /api/health/ready through the web container (deploy.sh:64).
- CI (ci.yml): uses action versions checkout@v7, setup-node@v7 and setup-dotnet@v6, and fails on vulnerable NuGet packages and high npm advisories in shipped deps.
