# Grocery Khata: current state audit (as of 2026-11-07)

Method: read-only audit of the working tree on `feature/phase1-walking-skeleton`, including uncommitted work. Evidence came from reading key files and targeted greps, not from reading every screen. No dev server was run. Sources are repo paths. "Built" means code exists end to end (API plus screen). It does not mean used by a real shop: nothing in the repo shows a live deployment or a real customer.

Size: about 26,500 lines of backend C# (excluding migrations), about 23,200 lines of frontend, 386 API route mappings, 100 migrations, 100 tables, 152 commits on this branch (141 on `main`). Commits per day: 2 Nov 28, 3 Nov 22, 4 Nov 21, 5 Nov 9, 6 Nov 20, 7 Nov 2 — from `git log`.

## Session summary: what it claims and whether the code agrees

### Takeaway
The summary in `reports/Session summary desktop and billing.md` is largely accurate on everything checked. It is out of date in two ways: it says the online store is still phone-layout although the same commit widened it, and it omits the Tally and place-of-supply work that came after it.

### Cited Findings
- Claimed done, confirmed in code: Hold bill (stored in that device's localStorage), keys F2, F4, Ctrl+Enter, Ctrl+P, Esc — [BillScreen.tsx:70-85,206-215](frontend/src/screens/BillScreen.tsx)
- Confirmed: `2*` / `1.5x` quantity prefix and Hindi/Latin name matching — [nameMatch.ts:12,33,50-52](frontend/src/lib/nameMatch.ts)
- Confirmed: `DataTable` used by Dues and Staff sales; `ListDetail` used for Customers and Orders and Suppliers — [DuesScreen.tsx](frontend/src/screens/DuesScreen.tsx), [StaffSalesScreen.tsx](frontend/src/screens/StaffSalesScreen.tsx), [App.tsx:306,404-408](frontend/src/App.tsx), [SuppliersScreen.tsx](frontend/src/screens/SuppliersScreen.tsx)
- Confirmed: "app tests: 36 pass". I re-ran it: 8 files, 36 tests pass, typecheck exits 0 — `npx vitest run`, `npx tsc -b --noEmit`, run 2026-11-07
- Confirmed: garment GST logic, discreet names, and migrations for discounts, styles, exchanges, commission exist — [GarmentGst.cs](backend/src/GroceryKhata.Api/Ledger/GarmentGst.cs), [BillNames.cs](backend/src/GroceryKhata.Api/Catalogue/BillNames.cs), `Persistence/Migrations/20261106*`
- Stale: section 6 says the customer ordering app "still uses the phone layout on desktop", but commit `685ee3f` (which added the summary) widened the store: wider page, docked cart, centred checkout — `git show 685ee3f`, [StoreApp.tsx](frontend/src/screens/store/StoreApp.tsx). The household planner has only light `lg:` styling (7 uses across `screens/planner/`).
- Omitted: `7c120a9` (Tally Receipt vouchers) and all uncommitted work, covered below — `git log`, `git status`
- Open per the summary: two test orders left "Placed" and a ₹45 test bill in the kirana test shop (database state, not checkable from code); dues and reminders not tested with real data; more trade plans.
- "Nothing pushed" understates it: **`git remote -v` prints nothing, so this repo has no remote at all** — `git remote -v`

### Inferences
- The only copy of 152 commits, and of the much larger uncommitted set, appears to be this one PC (unless backed up by other means I cannot see).

### Gaps
- Browser checks in the summary (1366x768, print dialog) were not repeated, per the no-dev-server constraint.

## Feature inventory by area

### Takeaway
Breadth is real: nearly every area has working code. The consistent weak spots are anything needing an outside service or hardware: automatic messaging, thermal printing, PDF, e-invoice and e-way bills. Restaurants are only partly served.

### Cited Findings

| Area | Status | Evidence and limits |
|---|---|---|
| Billing/POS | Built | [BillScreen.tsx](frontend/src/screens/BillScreen.tsx), [LedgerService.cs](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs), [CreditNotes.cs](backend/src/GroceryKhata.Api/Ledger/CreditNotes.cs). Discounts, hold bill, exchanges, per-line salesperson. Held bills do not leave the device |
| Barcode | Built, with a limit | USB scanner input plus camera via `BarcodeDetector`, which only some browsers have — [BillScreen.tsx:50,695-710](frontend/src/screens/BillScreen.tsx); price tags [TagsScreen.tsx](frontend/src/screens/TagsScreen.tsx) |
| Khata/credit ledger | Built (strongest area) | Append-only with reversals, nightly balance check, disputes, customer self-view — [LedgerService.cs](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs), [BalanceChecks.cs](backend/src/GroceryKhata.Api/Ledger/BalanceChecks.cs), [Disputes.cs](backend/src/GroceryKhata.Api/Ledger/Disputes.cs), [KhataViewEndpoints.cs](backend/src/GroceryKhata.Api/Ledger/KhataViewEndpoints.cs) |
| Inventory | Built | Movements, stocktake, batches/expiry, serials, size grid, profit by item — [StockService.cs](backend/src/GroceryKhata.Api/Catalogue/StockService.cs), [Batches.cs](backend/src/GroceryKhata.Api/Catalogue/Batches.cs), [Serials.cs](backend/src/GroceryKhata.Api/Catalogue/Serials.cs), [ItemMarginScreen.tsx](frontend/src/screens/ItemMarginScreen.tsx). Cost is snapshotted per bill line ([LedgerEntities.cs:211](backend/src/GroceryKhata.Api/Ledger/LedgerEntities.cs)). No multi-godown and no FIFO/average costing found (grep for `godown`, `fifo`, `AverageCost`: no hits) |
| Purchases/suppliers | Built | Purchases, returns, supplier dues ageing, AI invoice photo reading — [Suppliers.cs](backend/src/GroceryKhata.Api/Ledger/Suppliers.cs), [SupplierReturns.cs](backend/src/GroceryKhata.Api/Ledger/SupplierReturns.cs), [InvoicePhotos.cs](backend/src/GroceryKhata.Api/Ledger/InvoicePhotos.cs) |
| GST on bills | Built; IGST by place of supply uncommitted | Tax stored server side per line; composition/bill of supply handled — [LedgerService.cs](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs). Place of supply is in the working tree only (`20261107050037_BillPlaceOfSupply`, uncommitted) |
| Tally export | Partial | Zip with masters XML, vouchers XML and a CA summary CSV. Sales, Credit Note and Receipt vouchers only — [GstExport.cs:211-213,284,308,330](backend/src/GroceryKhata.Api/Ledger/GstExport.cs). No Purchase or Payment vouchers found. Custom ledger names are uncommitted (`20261107051101_ShopTallyLedgers`). Never shown to be imported into real TallyPrime in anything I read |
| GSTR-1/3B output | Partial | Rate-wise and HSN-wise CSV only; the design leaves GSTR building to Tally — [GstExport.cs:27,341-374](backend/src/GroceryKhata.Api/Ledger/GstExport.cs). No GSTR JSON, no GSP link (grep: no hits) |
| E-invoice / e-way bill | Planned only | Only a "needs e-way bill" warning over ₹50,000 on trade bills — [TradeBill.tsx:20,94](frontend/src/screens/TradeBill.tsx). No IRN or NIC code |
| Online store | Built | [StoreEndpoints.cs](backend/src/GroceryKhata.Api/Planner/StoreEndpoints.cs), [StoreApp.tsx](frontend/src/screens/store/StoreApp.tsx), order inbox with long-poll [OrderSignals.cs](backend/src/GroceryKhata.Api/Planner/OrderSignals.cs). No online payment for customers' orders found |
| Customer payments/UPI | Partial | UPI deep-link pay page and QR on bills; reference typed by hand — [PayPage.tsx](frontend/src/screens/PayPage.tsx), [reports.ts:96](frontend/src/lib/reports.ts), [CustomerScreen.tsx:54](frontend/src/screens/CustomerScreen.tsx). No automatic matching of a received payment to the khata |
| WhatsApp/reminders | Partial | Reminders are manual: `wa.me` opens, the shopkeeper taps send — [format.ts:18-21](frontend/src/lib/format.ts), [DuesScreen.tsx](frontend/src/screens/DuesScreen.tsx). Business API code exists only for incoming orders and the dairy farmer bot, and is off without Meta keys — [WhatsAppOrders.cs](backend/src/GroceryKhata.Api/Planner/WhatsAppOrders.cs), [DairyBot.cs](backend/src/GroceryKhata.Api/Ledger/DairyBot.cs), [env.example](deploy/env.example). No scheduled reminder job among the hosted services (those are balance check, subscription watch, AI cleanup, seeders). SMS is used only for OTP — [Otp.cs](backend/src/GroceryKhata.Api/Identity/Otp.cs) |
| Kirana | Built | 958-item master list ([kirana-master.csv](backend/src/GroceryKhata.Api/Catalogue/Data/kirana-master.csv)), AI order reading |
| Medical | Built | Batch/expiry, Schedule H1 register, prescriptions, loose tablets, profile — [Prescriptions.cs](backend/src/GroceryKhata.Api/Ledger/Prescriptions.cs), [PharmacyProfile.cs](backend/src/GroceryKhata.Api/Shops/PharmacyProfile.cs), [H1RegisterScreen.tsx](frontend/src/screens/H1RegisterScreen.tsx). Rack location plan not built: no location field on Product ([Product.cs](backend/src/GroceryKhata.Api/Catalogue/Product.cs)) versus [plan](reports/Medicine%20rack%20and%20shelf%20locations.md) |
| Salon | Built | Appointments, stylist pay, prepaid, bridal, client cards — [Appointments.cs](backend/src/GroceryKhata.Api/Ledger/Appointments.cs), [StylistPay.cs](backend/src/GroceryKhata.Api/Ledger/StylistPay.cs), [Prepaid.cs](backend/src/GroceryKhata.Api/Ledger/Prepaid.cs), [Bridal.cs](backend/src/GroceryKhata.Api/Ledger/Bridal.cs), [SalonCards.cs](backend/src/GroceryKhata.Api/Ledger/SalonCards.cs) |
| Restaurant | Partial | Shop type plus table bookings with deposits — [Shop.cs](backend/src/GroceryKhata.Api/Shops/Shop.cs), [TableBookings.cs](backend/src/GroceryKhata.Api/Ledger/TableBookings.cs). No KOT, kitchen, recipe costing, tiffin or aggregator code (grep: no relevant hits). The [kitchen plan](reports/Restaurant%20and%20food%20kitchen%20support.md) is not implemented |
| Clothing | Built | Styles, size grid, garment GST, exchanges, commission, 204-item list — [SizeReportScreen.tsx](frontend/src/screens/SizeReportScreen.tsx), [clothes-master.csv](backend/src/GroceryKhata.Api/Catalogue/Data/clothes-master.csv) |
| Hardware/paint/building materials | Built | Challans, painter commission, conversions, master lists of 319 and 337 — [Trades.cs](backend/src/GroceryKhata.Api/Ledger/Trades.cs), [PaintersScreen.tsx](frontend/src/screens/PaintersScreen.tsx) |
| Electrical / sales and service | Built | Serials, job cards, warranty claims, trips, AMC — [Jobs.cs](backend/src/GroceryKhata.Api/Ledger/Jobs.cs), [WarrantyClaims.cs](backend/src/GroceryKhata.Api/Ledger/WarrantyClaims.cs), [Trips.cs](backend/src/GroceryKhata.Api/Ledger/Trips.cs), [Amcs.cs](backend/src/GroceryKhata.Api/Ledger/Amcs.cs) |
| Furniture | Partial to built | Jobs with estimated cost and advances, machines, karigar challans, ITC-04 CSV, TDS view — [Jobs.cs:35,108](backend/src/GroceryKhata.Api/Ledger/Jobs.cs), [Workshop.cs:104-114](backend/src/GroceryKhata.Api/Ledger/Workshop.cs). Overhead absorption from the plan not verified |
| Dairy | Built | Fat/SNF rate charts, collection, fraud flags, Hindi voice, helper, bot — [Dairy.cs](backend/src/GroceryKhata.Api/Ledger/Dairy.cs), [DairyChecks.cs](backend/src/GroceryKhata.Api/Ledger/DairyChecks.cs), [DairyAssistant.cs](backend/src/GroceryKhata.Api/Ledger/DairyAssistant.cs) |
| Hall, lodge | Built | [Bookings.cs](backend/src/GroceryKhata.Api/Ledger/Bookings.cs), [Stays.cs](backend/src/GroceryKhata.Api/Ledger/Stays.cs) |
| Subscriptions/plans | Built; gating incomplete | Free/Basic/Silver/Gold, claims by UTR, Razorpay checkout with HMAC-checked webhook — [Subscriptions.cs:360-385](backend/src/GroceryKhata.Api/Billing/Subscriptions.cs), [RazorpayCheckout.cs:64-68,115,129](backend/src/GroceryKhata.Api/Billing/RazorpayCheckout.cs). `/choose-plan` after signup — [AuthScreen.tsx:36](frontend/src/screens/AuthScreen.tsx). No Autopay. `RequireFeature` guards only Reports, Trade, BillPhoto and GstExport; `Gst` is checked in [LedgerService.cs:740](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs). I found no enforcement of `Store`, `Ai` or `WhatsApp` |
| Admin and field agents | Built | [PlatformEndpoints.cs](backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs), [PlatformScreen.tsx](frontend/src/screens/PlatformScreen.tsx), [FieldAgents.cs](backend/src/GroceryKhata.Api/Agents/FieldAgents.cs), [ShopRegistrations.cs](backend/src/GroceryKhata.Api/Agents/ShopRegistrations.cs) |
| AI | Built, needs keys | Claude reads orders, bill photos, supplier invoices, dairy slips, job notes and price lists; rule-based fallback for typed notes; Sarvam for voice; daily cap held in memory — [ClaudeOrderReader.cs](backend/src/GroceryKhata.Api/Planner/ClaudeOrderReader.cs), [BillPhotos.cs](backend/src/GroceryKhata.Api/Ledger/BillPhotos.cs), [ServiceAssistant.cs](backend/src/GroceryKhata.Api/Ledger/ServiceAssistant.cs), [AiBudget.cs](backend/src/GroceryKhata.Api/Common/AiBudget.cs), [env.example](deploy/env.example). Eval tests exist ([OrderEvalTests.cs](backend/tests/GroceryKhata.Api.Tests/OrderEvalTests.cs)) |
| Languages | Built for 2 | English default and Hindi; en.ts 1,235 lines, hi.ts 1,234; admin, agent, team, kharcha files hold both languages in one file — [i18n/](frontend/src/i18n) ([kharcha.ts](frontend/src/i18n/kharcha.ts) and [admin.ts:103,298](frontend/src/i18n/admin.ts) checked). No third language |
| Offline | Partial by design | Outbox covers customers, products, khata, bills, reversals, stock, expenses, orders, order actions, supplier work — [outbox.ts:4](frontend/src/lib/outbox.ts). Outbox use appears only in `data.ts`, `planner.ts`, `OrderScreen.tsx`, `SuppliersScreen.tsx`, so trade modules such as dairy, salon, rooms and jobs show no offline path |
| Desktop vs mobile | Built | One responsive PWA from 1024 px — [App.tsx](frontend/src/App.tsx), [vite.config.ts](frontend/vite.config.ts). No native Android/iOS app in the repo |
| Printing | Partial | Browser print only. No Bluetooth, serial or ESC/POS code; no PDF library (grep: no hits) — [PrintScreen.tsx](frontend/src/screens/PrintScreen.tsx) |

### Inferences
- "Built" for the external-service features means built but dormant: WhatsApp, AI, SMS and Razorpay all switch off without keys, and nothing shows them exercised against the real services.
- A village milk centre with poor network is the place offline matters most, and dairy appears to have no offline path. Worth confirming before selling that trade.

### Gaps
- Plan limits: I found `MaxStaff`/`MaxOwners` enforced in [ShopPeople.cs:32](backend/src/GroceryKhata.Api/Shops/ShopPeople.cs). My grep excluded `Subscriptions.cs` and `BillingEndpoints.cs`, so `MaxCustomers` and `WhatsAppPerMonth` enforcement is unconfirmed, not disproven. The same caveat applies to the `Store`/`Ai`/`WhatsApp` gates, which could be enforced through a path my grep pattern missed.
- Whether purchase-side GST is usable for input credit: migration `20261103180607_PurchaseGst` exists, `Suppliers.cs` has no GSTIN/CGST match, and no ITC report turned up. Not traced further.
- Depth of each trade screen was not exercised.

## Plans not implemented, and what changed since the 2 Nov audit

### Takeaway
The 2 Nov audit is badly dated in parts: barcode, batch/expiry, Tally, IGST and the UPI reminder link now exist. Its biggest collection and hardware gaps remain: automatic reminders, Bluetooth printing and PDF share. So do two named trust fixes: the shared flush lock and the mistyped-phone exposure.

### Cited Findings

Changed since the audit in [our_app_audit.md](research_notes/Grocery%20Khata%20versus%20rival%20apps/our_app_audit.md) and the [rival report](reports/Grocery%20Khata%20versus%20rival%20apps.md):

| 2 Nov finding | Today |
|---|---|
| `upi://pay` only for our own plan | Fixed. Pay link added to dues reminders in `5635622` (dated 2 Nov, so possibly just missed by the audit), QR on UPI bills in `31de601` — [PayPage.tsx](frontend/src/screens/PayPage.tsx), [offline.test.ts:150-152](frontend/src/lib/offline.test.ts) |
| No barcode scanning | Fixed (`4a02daf`) |
| Batch/expiry "not found" | Fixed for medical — [Batches.cs](backend/src/GroceryKhata.Api/Catalogue/Batches.cs). Multi-godown still absent |
| Tally "planned or partial" | Partial, now real XML — [GstExport.cs](backend/src/GroceryKhata.Api/Ledger/GstExport.cs) |
| No IGST | Fixed for GSTIN buyers; delivered-state logic uncommitted — `git diff` of [LedgerService.cs](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs) |
| Tax only in browser | Fixed; stored at save (`20261102084825_StoredTax`, `TaxLines` in LedgerService.cs) |
| Master "New" badge bug | Addressed by a `CreatedAt` field — [MasterItems.cs:53,83](backend/src/GroceryKhata.Api/Catalogue/MasterItems.cs), `20261102172353_MasterItemCreatedAt`. The other three list bugs not rechecked |
| Khata link has no expiry | Migration `20261102174943_KhataLinkExpiry` exists; enforcement code not confirmed |
| Helper 2-day backdate fails offline entries | Softened, not solved: limit is now 7 days, and an older queue still fails — [LedgerService.cs:60,800-802](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs) |
| Global outbox flush lock | **Not fixed**: one module-level `flushing` — [outbox.ts:40,107](frontend/src/lib/outbox.ts) |
| Mistyped phone shows a stranger a khata | **Not fixed at root**: the viewer's phone must be verified, but the match to a shop-typed customer phone remains — [KhataViewEndpoints.cs:115-125](backend/src/GroceryKhata.Api/Ledger/KhataViewEndpoints.cs) |
| Six-tile Home | Partly: Home now has tile grids — [HomeScreen.tsx:61-87](frontend/src/screens/HomeScreen.tsx) |
| Automatic reminders, Bluetooth print, PDF share | **Still missing** (see inventory) |
| Razorpay webhook signature unverified | Now verified by me: HMAC, constant-time — [RazorpayCheckout.cs:64-68,129](backend/src/GroceryKhata.Api/Billing/RazorpayCheckout.cs) |
| RLS not verified | Now verified, next section |

Plans in `reports/` with no implementation found:
- Scheduled reminders, and the Agents plan's job and proposal layer as a general system — [Agents and automation options.md](reports/Agents%20and%20automation%20options.md). Partly present: a digest exists in [Reports.cs](backend/src/GroceryKhata.Api/Ledger/Reports.cs) and [SubscriptionWatch.cs](backend/src/GroceryKhata.Api/Billing/SubscriptionWatch.cs) gives admin suggestions.
- Restaurant kitchen: recipes, batch production, tiffin subscriptions, aggregator payouts — [plan](reports/Restaurant%20and%20food%20kitchen%20support.md)
- Medicine rack locations — [plan](reports/Medicine%20rack%20and%20shelf%20locations.md)
- UPI Autopay (the plan itself deferred it) — [plan](reports/Self%20serve%20paid%20shop%20signup.md)
- Filing: GSTR-ready output, e-invoice, e-way — [GST review](reports/GST%20filing%20review%20of%20Grocery%20Khata.md), [workflow](reports/Shopkeeper%20GST%20and%20ITR%20workflow.md). Tally Purchase vouchers — [Tally plan](reports/Tally%20export%20for%20paid%20shops.md)

### Inferences
- Development has gone into trade breadth (dairy, salon, service, clothing) ahead of the rival report's Priority 1 and 2 items. Its Priority 2 scheduled reminders are unbuilt, while Priority 4 and 5 items such as barcode and Tally are done.

### Gaps
- Not every one of the 36 reports was compared line by line. Those not listed were not all checked, including [Markets and shop discovery.md](reports/Markets%20and%20shop%20discovery.md) and [Team kharcha and app growth.md](reports/Team%20kharcha%20and%20app%20growth.md).

## Production readiness

### Takeaway
The engineering foundations are unusually good for a pre-launch app, but the app has not been launched. Backend tests could not be run here, no remote exists so CI has never run, the restore drill log is blank, and the current money and tax work is uncommitted.

### Cited Findings
- Auth: 30-minute access tokens, 90-day rotating hashed refresh tokens with reuse detection, 5-try lockout, per-IP limits, OTP via MSG91 with DLT template — [README.md](README.md), [appsettings.json](backend/src/GroceryKhata.Api/appsettings.json), [Otp.cs](backend/src/GroceryKhata.Api/Identity/Otp.cs)
- Tenancy: shop comes only from the token, and membership, user and shop are rechecked on every request — [TenantMiddleware.cs](backend/src/GroceryKhata.Api/Identity/TenantMiddleware.cs). EF filter, save interceptor blocking cross-shop writes, and Postgres forced RLS — [Interceptors.cs](backend/src/GroceryKhata.Api/Persistence/Interceptors/Interceptors.cs), [MigrationExtensions.cs](backend/src/GroceryKhata.Api/Persistence/MigrationExtensions.cs). App refuses to start in production as a superuser or with dev keys — [Hardening.cs](backend/src/GroceryKhata.Api/Common/Hardening.cs)
- RLS coverage: my script found 65 of 100 tables with RLS, and none of the shop-owned (`ITenantOwned`) classes appear in the 35 without it. Those 35 are platform or personal tables, but include `teams`, `team_expenses`, `team_members`, `team_advances`, `shopping_lists`, `shopping_list_items`, `saved_addresses`, `subscriptions`, `payment_claims`, `refresh_tokens`. They rely on application checks only — parsed from `Persistence/Migrations`
- `IgnoreQueryFilters` appears 6 times — grep of the API project
- Tests: 213 `[Fact]/[Theory]` attributes across 35 backend test classes against real Postgres via Testcontainers; RLS refusal is asserted — [ApiFactory.cs](backend/tests/GroceryKhata.Api.Tests/ApiFactory.cs), [ShopIsolationTests.cs:74](backend/tests/GroceryKhata.Api.Tests/ShopIsolationTests.cs). Largest: ShopDayTests 50, TradeTests 14, DairyTests 11, OrderDraftTests 9, KhataTests 8
- **Backend tests were NOT run**: Docker is not running on this PC. `dotnet build` passed with 0 errors and 1 warning. CI uses `-warnaserror`, so that warning could fail CI — [ci.yml](.github/workflows/ci.yml)
- Frontend: 36 of 36 pass, typecheck clean, `oxlint` reports warnings (not fully tallied); only 8 test files for about 85 screens — run 2026-11-07
- CI file covers build, tests, vulnerable packages, audit, lint and a 130 KB JS budget — [ci.yml](.github/workflows/ci.yml), [check-budget.mjs](frontend/scripts/check-budget.mjs). With no remote, it cannot have run.
- Deployment: scripted single Hostinger VPS, Nginx, systemd, certbot, fail2ban, health check with rollback — [setup-server.sh](deploy/setup-server.sh), [deploy.ps1](scripts/deploy.ps1), [runbook.md](docs/runbook.md). Single server, no failover.
- Backups: nightly `pg_dump`, age-encrypted, 14 nights, optional off-site by rclone, heartbeat — [backup.sh](scripts/backup.sh). **The restore drill table is empty**, and off-site copy needs `BACKUP_REMOTE` set — [runbook.md:52-62](docs/runbook.md)
- Load test script exists with a p95 target of 500 ms for 25 shops — [evening-rush.mjs](loadtest/evening-rush.mjs). A code comment says it once found a real problem ([TenantMiddleware.cs](backend/src/GroceryKhata.Api/Identity/TenantMiddleware.cs)); no stored results.
- Legal docs exist — [privacy-policy.md](docs/privacy-policy.md), [terms.md](docs/terms.md). Shop export and delete exist — [ShopDataEndpoints.cs](backend/src/GroceryKhata.Api/Shops/ShopDataEndpoints.cs)
- Uncommitted: 15 modified files (159 insertions, 35 deletions) and 2 migrations touching bill tax — `git diff --stat`, `git status`
- `appsettings.Development.json` is a tracked file with local Razorpay key entries added, uncommitted. Values were deliberately not read into these notes; whether they are test or live keys is unknown — `git diff`, `git ls-files`
- `AiBudget` counts in memory, so a restart resets the daily cap — [AiBudget.cs](backend/src/GroceryKhata.Api/Common/AiBudget.cs)
- Request bodies capped at 1 MB; photo uploads may need checking against this cap — [Hardening.cs](backend/src/GroceryKhata.Api/Common/Hardening.cs)

### Inferences
Launch blockers, in my order:
1. No remote: one disk failure could lose the product. Commit and push to a private remote.
2. Run the 213 backend tests with Docker up; their pass state today is unknown, including the uncommitted tax changes.
3. Keep Razorpay keys out of commits, and rotate them if live.
4. Prove one real restore, and set off-site backup.
5. Import an export into real TallyPrime before charging for it.
6. Do the real-service setup: DLT template for OTP, Meta WhatsApp approval, Razorpay live mode. Paperwork lead time may exceed coding time.
7. Fix the mistyped-phone khata exposure, since it reveals a person's debts to a stranger.
8. Field test on a low-end Android with a real printer. Browser print to a thermal printer is unproven, and it is the daily counter path.

### Gaps
- No evidence of any production server, real shop, or real user. If one exists, it is outside the repo.
- Line coverage percentages unavailable; no coverage tool was run.

## What the app is uniquely good at today

### Takeaway
Its edge is a trustworthy ledger plus trade-specific depth that a generic billing app does not model, delivered in one Hindi/English offline-capable PWA. This is a judgement from code only: competitor comparison comes from the earlier rival report, and no shop has validated it.

### Cited Findings
- Ledger integrity: append-only, reversals, cached balance reconciled nightly, audit log — [README.md](README.md), [BalanceChecks.cs](backend/src/GroceryKhata.Api/Ledger/BalanceChecks.cs), [Audit.cs](backend/src/GroceryKhata.Api/Persistence/Audit.cs)
- Customer-side transparency: a customer can see their own khata and raise item-level disputes — [KhataViewEndpoints.cs](backend/src/GroceryKhata.Api/Ledger/KhataViewEndpoints.cs), [Disputes.cs](backend/src/GroceryKhata.Api/Ledger/Disputes.cs)
- Offline writes with client IDs, so retries never duplicate — [outbox.ts](frontend/src/lib/outbox.ts), [offline.test.ts](frontend/src/lib/offline.test.ts)
- Trade logic: fat/SNF milk rates and fraud flags, H1 register, garment GST by piece price, painter commission, warranty claims and AMC, stylist pay, karigar challans with ITC-04 — files cited in the inventory
- Master lists with Hindi names and HSN: 958 kirana, 952 beauty, 847 medical, 337 paint, 319 hardware, 204 clothes (CSV rows minus header) — [Catalogue/Data](backend/src/GroceryKhata.Api/Catalogue/Data)
- Search by Hindi or Latin spelling at the counter — [nameMatch.ts](frontend/src/lib/nameMatch.ts)
- AI reading of messy input: Hindi order notes, supplier invoices, dairy slips, with confirmation drafts rather than silent writes — [OrderDrafts.cs](backend/src/GroceryKhata.Api/Planner/OrderDrafts.cs), [InvoicePhotos.cs](backend/src/GroceryKhata.Api/Ledger/InvoicePhotos.cs), [DairyAssistant.cs](backend/src/GroceryKhata.Api/Ledger/DairyAssistant.cs)
- Household lists to shop orders, and a field agent sign-up channel — [PlannerEndpoints.cs](backend/src/GroceryKhata.Api/Planner/PlannerEndpoints.cs), [FieldAgents.cs](backend/src/GroceryKhata.Api/Agents/FieldAgents.cs)
- No ads or loan upsell — per [rival report](reports/Grocery%20Khata%20versus%20rival%20apps.md); I saw no ad code in the dependency list ([package.json](frontend/package.json))
- Pricing defaults: Basic ₹499, Silver ₹999, Gold ₹1,999 a year — [Subscriptions.cs:360-385](backend/src/GroceryKhata.Api/Billing/Subscriptions.cs)

### Inferences
- The strongest wedge is probably trades where generic apps lack the workflow: dairy centres, medical, sales and service, paint and hardware. Kirana alone is where rivals are strongest and where the missing auto-reminders and thermal print hurt most.
- Breadth is also the main risk: 18 shop types and about 85 screens, tested by one builder, none proven with a real shop.

### Gaps
- No user research, retention or usage data exists in the repo. Tap counts and low-end device performance remain unmeasured, as the 2 Nov audit also noted.
