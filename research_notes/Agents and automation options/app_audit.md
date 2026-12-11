# Agents and automation in Grocery Khata: app audit

All sources are repo files, cited as path:line and relative to the repo root. `API/` means `backend/src/GroceryKhata.Api/`. Audit date 2026-11-02, branch feature/phase1-walking-skeleton (with uncommitted changes). This was read-only: nothing was run, so behaviour is read from code, not observed.

## What exists: AI features, background jobs, approvals and consent

### Takeaway
The app has four narrow AI readers (order note/photo, voice, WhatsApp, bill photo) and one rules-only "admin agent". All follow the same pattern: AI or rules propose, a person decides. There is no general job framework, no run history, and no outbound automation to shops or customers. Reminders are manual `wa.me` links.

### Cited Findings

**AI features**

| Feature | Where | What it does | Guardrail |
|---|---|---|---|
| Order reader (Claude) | [API/Planner/ClaudeOrderReader.cs:15-63](backend/src/GroceryKhata.Api/Planner/ClaudeOrderReader.cs) | One structured-output call with the common list in a cached system prompt; no tools | Order text is wrapped as data and the prompt says never to follow it (:44, :72) |
| Rule fallback | [API/Planner/OrderDrafts.cs:70-77](backend/src/GroceryKhata.Api/Planner/OrderDrafts.cs) | Rules read typed notes when there is no key or `Ai:Enabled=false`; photos are refused | Default model is `claude-opus-5-5` (:74); `reports/AI order agent for kirana.md` heading at line 44 recommended cached Haiku escalating to Sonnet |
| Server check of lines | OrderDrafts.cs:178-202 | Validates catalogue id, quantity 0-1000 and unit; doubtful lines drop to low confidence | Applied to every reader |
| Draft endpoints | OrderDrafts.cs:84-87, :91-172 | Stores an `AiProposal` (input, reader, lines); the household checks it | "Nothing here orders, prices or charges anything" (:60) |
| Voice | [API/Planner/VoiceAndConsent.cs:21-40, :111-142](backend/src/GroceryKhata.Api/Planner/VoiceAndConsent.cs) | Sarvam Saaras v3 speech-to-text; 1 MB limit; audio not stored | Consent check at :114 |
| WhatsApp orders | [API/Planner/WhatsAppOrders.cs:96-193](backend/src/GroceryKhata.Api/Planner/WhatsAppOrders.cs) | Signed webhook; text, image or audio becomes a draft waiting in the app, plus a short reply | HMAC check (:103, :221-237); unknown or unconsented numbers get only a pointer to the app (:136-144) |
| Bill photo reader | [API/Ledger/BillPhotos.cs:21-120, :148-176](backend/src/GroceryKhata.Api/Ledger/BillPhotos.cs) | Claude reads a bill or kharcha slip into expense lines | Consent (:151), plan feature gate (:143), amounts sanity-checked (:107); photo not kept; no record stored and lines are guesses until the shop saves them |
| Admin agent | [API/Billing/SubscriptionWatch.cs:60-158](backend/src/GroceryKhata.Api/Billing/SubscriptionWatch.cs) | Four rules, no LLM despite the name (:124-136) | Files proposals only; "sends nothing to shops by itself" (:58) |
| Weekly briefing | SubscriptionWatch.cs:222-255 | Computed on request, not sent; notes are fixed strings | "no AI needed for the numbers" (:50) |

The four SubscriptionWatch rules: trial ending within 3 days with 5+ bills in 7 days; free, never paid, trial ended within 14 days and 10+ bills in 14 days (ExtendTrial, 14 days); grace period; paying with no bills in 14 days. Repeats are suppressed for 14 days per shop and kind (:101, :116).

**Background jobs and scheduled work**

| Job | Where | Schedule | Notes |
|---|---|---|---|
| SubscriptionWatch | SubscriptionWatch.cs:62-84; registered [BillingEndpoints.cs:73-74](backend/src/GroceryKhata.Api/Billing/BillingEndpoints.cs) | 09:30 IST daily | Caught errors; manual run via `/platform/agent/run`, super admin only (:169-170) |
| NightlyBalanceCheck | [API/Ledger/BalanceChecks.cs:81-140](backend/src/GroceryKhata.Api/Ledger/BalanceChecks.cs) | 03:00 IST | One scope per shop under RLS; keeps 90 days; mismatch logged and shown to the owner |
| AiRecordCleanup | VoiceAndConsent.cs:156-179 | At startup, then every 24 h | Deletes `AiProposal` rows past `Ai:KeepDays` (default 30) |
| Seeders | BillingEndpoints.cs:72, :540; [AuthSetup.cs:31](backend/src/GroceryKhata.Api/Identity/AuthSetup.cs); PlatformEndpoints.cs:508 | Startup | Not recurring |
| Nightly backup | [deploy/setup-server.sh:101-103](deploy/setup-server.sh); [scripts/backup.sh](scripts/backup.sh) | OS cron 02:30 server time | age-encrypted pg_dump, 14 nights, optional rclone copy, heartbeat ping |
| Restore drill | [docs/runbook.md:57-63](docs/runbook.md); scripts/restore-drill.sh | Manual, quarterly | Record table in the runbook is empty |
| CI | [.github/workflows/ci.yml](.github/workflows/ci.yml) | PR and push to main | Build, tests, vulnerability checks, lint, bundle budget; no schedule trigger |
| Deploy | scripts/deploy.ps1, per runbook.md:17-20 | Manual from PC | Tests, backup, migrate, swap, health check, rollback |
| Monitoring | runbook.md:30-38 | External monitor, as documented | Not verifiable from code whether it is set up |

**Reminders and notifications**
- Dues reminders are `wa.me` links the shopkeeper taps, built from the shop's template, then marked as reminded — [frontend/src/screens/DuesScreen.tsx:30-31, :81](frontend/src/screens/DuesScreen.tsx); also [CustomerScreen.tsx:150, :212](frontend/src/screens/CustomerScreen.tsx). `LastRemindedAt` is stored ([API/Ledger/LedgerEntities.cs:24-25](backend/src/GroceryKhata.Api/Ledger/LedgerEntities.cs)).
- The template must contain `{amount}` — [API/Shops/ShopSettingsEndpoints.cs:48-50](backend/src/GroceryKhata.Api/Shops/ShopSettingsEndpoints.cs).
- `IWhatsAppClient` can send only free-form text (WhatsAppOrders.cs:13-18, :41-50). No template send exists, and it is called only as a webhook reply (:118).
- Order alerts are browser notifications from a 30-second poll while the app is running — [frontend/src/lib/orderAlerts.ts:36, :53](frontend/src/lib/orderAlerts.ts). A search of the backend found no web push subscription code.
- SMS is OTP only, through MSG91 with a DLT template — [API/Identity/Otp.cs:28, :59-76](backend/src/GroceryKhata.Api/Identity/Otp.cs).

**Approvals and consent**
- Admin proposals: Pending, Approved or Rejected, with decider and time (SubscriptionWatch.cs:18-46). ExtendTrial requires Approver or Super, checked at approval (:195-201); approval carries out the action in ordinary code (:203-205). FollowUp approval only marks it done.
- Admin endpoints record activity (:165); per runbook.md:70-71, admin views and approvals write to the shop's own audit log.
- UPI payment claims are confirmed or rejected by a person (BillingEndpoints.cs:250-277).
- AI consent is per person (`Users.AiConsentAt`, IdentityEntities.cs:40) and enforced by `HasConsentedAsync` (VoiceAndConsent.cs:144). Withdrawing clears it and deletes that person's AI records at once (:100-105).
- Field-agent shop sign-ups need an owner OTP consent code (`ConsentCode`, [API/Agents/ShopRegistrations.cs:93, :221, :306-317](backend/src/GroceryKhata.Api/Agents/ShopRegistrations.cs)), then admin review (:393-433).
- Earlier design in `reports/Shop subscriptions and AI admin agent.md`: rules find problems, the LLM writes, humans approve every write (line 39); read-only tools write proposals, and app code acts (line 55); `agent_runs` table and a kill switch and caps screen (lines 79, 119). Open question there: whether shop data may go to a US-hosted LLM (line 159).

**Defects and gaps found (read from code, not reproduced)**
1. **NightlyBalanceCheck can stop the API.** `RunAsync` at BalanceChecks.cs:88 has no try/catch, and the shop list query at :111 is outside the per-shop try. SubscriptionWatch has this guard (:75-82). .NET's default for an unhandled BackgroundService exception is to stop the host, and no `BackgroundServiceExceptionBehavior` override appeared in the search. So a database blip at 03:00 could take the API down until systemd restarts it (the default is from framework knowledge, not this repo; restart setting not checked).
2. **A pending WhatsApp draft can be purged unseen.** `PurgeAsync` filters only on age (VoiceAndConsent.cs:151-152), not `ReviewedAt`. This matches the 30-day retention promise but no one is told.
3. **The webhook does slow work inline.** The doc comment says it answers 200 quickly (WhatsAppOrders.cs:94), but media download, Claude and the reply all run before returning (:111-127). No message id is stored (`AiProposal` has no such field; no `wamid`/`MessageId` search hit), so a Meta retry could create a duplicate draft.
4. **Missed runs are not caught up.** Both daily jobs compute the next clock time in memory; a restart across 09:30 or 03:00 skips that day. No run history shows it. Deploys restart the service (runbook.md:17-19).
5. **Rejected claims are silent.** `RejectAsync` saves a note and sends nothing (BillingEndpoints.cs:264-277). The shop learns only if it opens billing.
6. **Mismatch alerts stop at logs and the owner's home screen** (BalanceChecks.cs:128, :46; runbook.md:37). Nothing tells the platform.
7. **No AI usage or cost record.** No `AgentRun`/`agent_runs` code exists, though the earlier report specified it. `AgentProposal` has no run id, rule version or expiry. The admin Approve for FollowUp has no outcome field.
8. **Scan cost.** SubscriptionWatch opens two scopes per shop (:111-112, :154-156). Fine now, but it grows linearly with every rule added.

### Inferences
- "Agent" in this app means a daily rules scan today. The real opening is a shared job and proposal layer, more than more AI.
- Fix defects 1, 3 and 4 before adding jobs. Each new job copied from the current pattern inherits them.

### Gaps
- Whether Ai keys, WhatsApp credentials, monitors or off-server backup are live in production: env files were not inspected.
- Razorpay webhook flow was seen only by reference (API/Billing/RazorpayCheckout.cs:128), and its failure or expiry handling was not read.
- Frontend admin screens for suggestions were not read in detail.

## Which data and events could trigger automation

### Takeaway
Most triggers are already in the data. Two are missing fields (supplier due date, GST filing profile), and outbound delivery is the larger blocker.

### Cited Findings

| Trigger | Data available | Status |
|---|---|---|
| Low stock | `Product.Stock`, `ReorderLevel` ([API/Catalogue/Product.cs:55, :64](backend/src/GroceryKhata.Api/Catalogue/Product.cs)); query at [StockService.cs:33](backend/src/GroceryKhata.Api/Catalogue/StockService.cs) | Ready; list exists but no alert. `ReorderLevel` is optional, so items without one warn only at zero |
| Customer dues | Age buckets 0-7, 8-30, 30+ ([API/Ledger/Reports.cs:29-42, :148-175](backend/src/GroceryKhata.Api/Ledger/Reports.cs)); `LastRemindedAt` | Ready; enables "who to remind today" |
| Plan expiry | `TrialEndsAt`, `PaidUntil` ([Subscriptions.cs:92, :105](backend/src/GroceryKhata.Api/Billing/Subscriptions.cs)); grace 7 days | Ready. The Subscriptions.cs:236 comment says "reminders go out", yet code only files an admin FollowUp |
| Rejected or stale claims | `ClaimStatus`, `Note` (Subscriptions.cs:171-182; BillingEndpoints.cs:272-274) | Ready; pending claims are counted in the briefing (SubscriptionWatch.cs:233) but have no ageing rule |
| Year-end | Year report by month (Reports.cs:399-403); April financial-year logic (BillingEndpoints.cs:196) | Ready for a 1 April or March prompt |
| Supplier dues | `SupplierEntry` sum (Reports.cs:255; [API/Ledger/Suppliers.cs:11, :53](backend/src/GroceryKhata.Api/Ledger/Suppliers.cs)) | Total is ready; no `DueDate`-style field found in the search, so "due this week" needs a field or a credit-days setting |
| GST dates | `Shop.Gstin`, line tax (Shop.cs:73; AppDbContext.cs:643) | Data is partial; no filing frequency or scheme stored, and no GSTR code found. Dates belong in a config table |
| Missing cost prices | `ItemsWithoutCost`, `ProfitCoverage` (Reports.cs:27, :50) | Ready; a data-quality nudge |
| Ledger mismatch | `BalanceChecks` rows (BalanceChecks.cs:58-71) | Ready; platform-level alert missing |
| Disputes | [API/Ledger/Disputes.cs](backend/src/GroceryKhata.Api/Ledger/Disputes.cs) | Exists; ageing fields not checked |
| Pending registrations, agent payouts | ShopRegistrations.cs; [AgentPerformance.cs:103](backend/src/GroceryKhata.Api/Agents/AgentPerformance.cs) | Ready for an SLA reminder to admins |
| Team expense approvals | [API/Teams/TeamKharcha.cs](backend/src/GroceryKhata.Api/Teams/TeamKharcha.cs) | Exists; not inspected |
| Stale WhatsApp drafts | `ReviewedAt == null` (OrderDrafts.cs:159) | Ready; warn before purge |
| Backup, restore, cert, disk | runbook.md:30-38, :57-63 | Partly external; drill date not tracked in a system |

### Inferences
- The delivery order should be in-app inbox first, then web push or WhatsApp templates. The in-app feed needs no new vendor or customer consent wording.
- Messages to customers carry the most risk: they are outside the current privacy text's checked scope, and proactive WhatsApp normally needs approved templates (see the Gaps below).

### Gaps
- Current Meta template rules and pricing, and DPDP rules on reminder messaging, need external confirmation. `reports/AI order agent for kirana.md` lines 95-107 has earlier notes, which may be out of date.
- Exact GST due dates for each shop type: other reports in `reports/` cover them; this audit did not verify them.

## Which should be plain rules, which need AI, and which keep human approval

### Takeaway
Nearly all triggers are plain rules. AI earns its place in reading messy input and drafting words, never in deciding money. Anything that sends to an outsider, moves money or changes an entitlement or ledger stays human-approved. These classifications and rankings are my judgement, based on the findings above.

### Cited Findings
- The established principle is already in the code and earlier design: SubscriptionWatch.cs:26, :56-58; ClaudeOrderReader.cs:10-13; report line 39 of `reports/Shop subscriptions and AI admin agent.md`.
- Ledger rows are never edited, only reversed (runbook.md:47).
- Platform admins do not see customers or khata entries (runbook.md:70; SubscriptionWatch.cs:57). Any cross-shop agent must keep to totals.

### Inferences

Ranking weighs value, then effort and risk. Type: R rules, AI, H human approval needed.

**The app itself (foundation)**
1. Job runner with `job_runs` history, catch-up and error guard (R). Fixes defects 1 and 4.
2. Generalised proposal/inbox table with run id, rule version, expiry and audience (R).
3. WhatsApp webhook queue with message-id dedupe (R). Fixes defect 3.
4. AI usage log with per-shop cap and kill switch (R).
5. Warn before draft purge (R).

**Shopkeepers**
1. Morning "aaj ka kaam" digest in-app: dues to chase, low stock, supplier total (R; wording could later use AI).
2. Rejected-claim and plan-expiry notice to the owner (R). Fixes defect 5 and matches Subscriptions.cs:236.
3. Who-to-remind list with one tap per customer (R; H, since the shopkeeper sends). Cheapest high-value collection tool, using existing `wa.me`.
4. Purchase-bill photo to supplier bill lines (AI + H). Extends BillPhotos, which gives only one total today. Could also fill cost prices, which raises `ProfitCoverage`. Needs a review screen.
5. Reorder draft to a supplier from low stock and sales speed (R, H to send).
6. Missing-cost and missing-HSN nudges (R).
7. GST and year-end checklist with report bundle (R; H, the shop or its accountant files). AI must not give tax conclusions.
8. Bulk customer reminders through the Business API (R + H; held until consent, template and plan feature are settled). The earlier report lists `bulk_reminders` as a feature (line 68).
9. Ask-your-khata question box (AI, read-only, within the shop's tenant scope). Later; needs read-only tools and consent review.

**Platform admins**
1. Claim ageing, registration SLA and ledger-mismatch alerts (R).
2. Scheduled weekly briefing sent to admins (R). Today it exists only on request.
3. UPI statement matching: propose claim-to-bank matches (R first, AI for messy narration; H confirms). High saving, but needs a statement source.
4. Churn and activation rules, added as new `ProposalKind`s (R); outcome tracking on FollowUp.
5. Follow-up call script or Hindi message draft from totals (AI + H), using aggregates only, per report line 39.
6. Field-agent fraud flags, such as duplicate photos or locations (R, H decides). Must not auto-block.
7. Support triage of inbound messages (AI + H). Later, after an inbox exists.

**Development and operations**
1. Scheduled restore drill with a recorded result (R); the table is empty and the runbook needs one before launch (runbook.md:61-63).
2. Backup-freshness and disk checks tied to alerts (R), if not already live.
3. Run `OrderEvalTests` on a schedule and after model changes (backend/tests/GroceryKhata.Api.Tests/OrderEvalTests.cs), tracking accuracy and cost (R). Also test the default model against the report's cheaper recommendation.
4. RLS check in CI: every `ITenantOwned` table must have a forced policy (R).
5. Weekly dependency update PRs and a scheduled CI run (R).
6. Scheduled staging load test (runbook.md:75, :92) (R).
7. Log summary or incident triage for the owner (AI, read-only, with redaction).
8. Scheduled AI code review on PRs (AI, H merges). Human review stays required for migrations, RLS, money and ledger code.

**Must stay human-approved**
- Extending trials, comps, refunds, plan changes, holds, payment confirmation and agent payouts.
- Ledger or stock corrections, and any change to balances.
- First-time or bulk messages to customers.
- Blocking shops or field agents, and approving registrations.
- GST filing and ITR positions; production deploys and migrations.

**Never for an LLM:** computing balances, entitlement status, tax totals or due dates. These stay deterministic.

### Gaps
- No usage data was available, so effort and value ranks are estimates, not measurements.
- Shopkeeper demand for each task was not tested here.

## Where a job or tool layer fits in the .NET code, given row-level security

### Takeaway
Keep the in-process `BackgroundService` model on the single VPS, and add one shared runner that follows NightlyBalanceCheck's per-shop scope pattern. Do not give the app a BYPASSRLS login. LLM tools should be read-only functions inside a tenant-set scope, writing only proposals.

### Cited Findings
- `TenantContext.SetShop` is designed for "once per job", and a scope cannot switch shops (API/Common/TenantContext.cs:15-18, :23-36).
- `ShopSessionInterceptor` sets `app.shop_id` and `app.user_id` on every connection open (API/Persistence/Interceptors/Interceptors.cs:92-107). `ShopStampInterceptor` blocks a shop-owned write with no shop or the wrong shop (:27-48).
- RLS is ENABLE and FORCE per table (e.g. Migrations/20261027055131_Initial.cs:355-357). Production refuses a superuser DB login (API/Common/Hardening.cs:78).
- `khata_backup` is the only BYPASSRLS role, and it holds `pg_read_all_data` (deploy/setup-server.sh:67-74). This is the wrong role for jobs.
- The working pattern: list shops with no tenant, then one scope per shop (BalanceChecks.cs:108-135; SubscriptionWatch.cs:152-157). Platform tables such as `agent_proposals` are written outside a shop scope (SubscriptionWatch.cs:140-145).
- Registrations are extension methods on `IServiceCollection` and `IEndpointRouteBuilder`, added in [API/Program.cs:42-52, :81-118](backend/src/GroceryKhata.Api/Program.cs). Time goes through `TimeProvider`, which tests can fake.
- The earlier design favours the plain Messages API with read-only tools writing proposals over a hosted agent (`reports/Shop subscriptions and AI admin agent.md`:55). The kirana report preferred one cached call over a tool-calling agent for order reading (line 44).

### Inferences
Suggested shape, under a new `API/Automation/` folder:
- `IShopJob` (`Name`, schedule, `RunForShopAsync(scoped services, ct)`) and `IPlatformJob`.
- One `JobHost : BackgroundService` which wakes each minute, checks `job_runs` for due or missed runs, and wraps everything in try/catch. A per-shop failure must not end the batch. A Postgres advisory lock prevents a double run if a second instance ever appears.
- `job_runs` (platform table): job, started, finished, shops, failures, error. Add a keyed unique constraint on proposals for idempotence.
- Evolve `AgentProposal` rather than adding a parallel table: add `Audience` (admin or shop), `RunId`, `RuleVersion`, `ExpiresAt`, `Outcome`. Shop-facing items should go in a separate `ITenantOwned` table with RLS, so that shop content never sits in a platform table.
- `IToolbox`: read-only C# functions resolved from a scope with the tenant already set. The tenant comes from the job or token, never from model arguments. Tool results are data, wrapped as the order reader does (ClaudeOrderReader.cs:44).
- Writes occur only in approval endpoints, under the approver's role, as in SubscriptionWatch.cs:187-213.
- Cross-shop jobs read platform tables, and go per-shop for totals only. Consider a read-only `platform_metrics` view or summary table later to cut the per-shop loop cost (defect 8).
- Consent: decide separately for each job. Any job sending shop or customer data to an LLM should check `AiConsentAt` of a responsible owner, and a shop-level setting may be needed because consent is per person and a background job has no signed-in user. Rule-only jobs do not need AI consent.
- Hangfire or Quartz is unnecessary for now: one instance, few jobs. Reconsider if retries or queues grow, since the WhatsApp queue is the first candidate. A simple Postgres queue table should be enough for that.
- Keep OS-level work (backup, restore drill) in cron, outside the API, because it must run when the API is down.

### Gaps
- Whether `agent_proposals`, `job_runs`-style tables have RLS: `AgentProposal` is not `ITenantOwned` in code (SubscriptionWatch.cs:29), and its migration was not read for a policy.
- Connection pooling behaviour for `set_config(..., false)` across jobs was not tested. TenantMiddleware.cs:36 holds one connection per request, and job scopes rely on the interceptor when a connection opens.
- Hosting sizing with extra jobs at the 6-10 pm peak is unknown; run heavy jobs off-peak.
