# Grocery Khata: product and code audit (read-only, branch feature/phase1-walking-skeleton, 2026-11-02)

Method: static reading and grep of the repo. Nothing was run. "Source" links are repo paths (relative to repo root). Audit was time-boxed (about 6 tool calls), so many areas were inventoried by file/endpoint names rather than read line by line; see Gaps.

## Feature inventory (screens and API areas)

### Takeaway
The app is far broader than a khata app: khata, billing (incl. trade challans/painters), stock, suppliers, expenses, cash book, P&L/reports, GST month view and export zip, online store and order inbox (incl. WhatsApp/AI order reading), household planner, team kharcha, field agents, platform admin and paid plans. Breadth is closer to Vyapar/myBillBook than to Khatabook/OkCredit.

### Cited Findings
- Khata: CustomersScreen, CustomerScreen, DuesScreen, DisputesScreen, CashBookScreen, screens/khata/; API /api/v1/customers, /khata-entries, /ledger-entries/{id} (reversal), /ledger/reconcile, /ledger/checks, /cash-book, /cash-count, /reports/dues(.csv), /customers/{id}/reminded, public customer khata link /api/v1/khata/{slug}/{customerId}, customer self-view /api/v1/me/khata, disputes — [LedgerEndpoints.cs](backend/src/GroceryKhata.Api/Ledger/LedgerEndpoints.cs), [KhataViewEndpoints.cs:24-36](backend/src/GroceryKhata.Api/Ledger/KhataViewEndpoints.cs), [Reports.cs:136-147](backend/src/GroceryKhata.Api/Ledger/Reports.cs), [Disputes.cs](backend/src/GroceryKhata.Api/Ledger/Disputes.cs)
- Billing: BillScreen, TradeBill, PrintScreen, CustomerTrade, PaintersScreen; API /bills, /bills/{id}/credit-notes, /challans, /challans/invoice, /painters, /painters/commission — [LedgerEndpoints.cs](backend/src/GroceryKhata.Api/Ledger/LedgerEndpoints.cs), [CreditNotes.cs](backend/src/GroceryKhata.Api/Ledger/CreditNotes.cs), [Trades.cs](backend/src/GroceryKhata.Api/Ledger/Trades.cs)
- Stock and items: ItemsScreen, ProductScreen, PickItemsScreen, RatesScreen, StocktakeScreen, ImportScreen, CommonListScreen; API /products (search, rates bulk update, starter list, CSV import, from-catalogue, images), /stock-movements, /stocktakes, /master-items (+updates/apply, suggest) — [ProductEndpoints.cs](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs), [MasterItems.cs](backend/src/GroceryKhata.Api/Catalogue/MasterItems.cs), [ProductImages.cs](backend/src/GroceryKhata.Api/Catalogue/ProductImages.cs)
- Suppliers/purchases: SuppliersScreen; API /suppliers, /suppliers/purchases (owner only) — [Suppliers.cs](backend/src/GroceryKhata.Api/Ledger/Suppliers.cs)
- Expenses: ExpensesScreen, KharchaMonth; API /expenses, /expenses/month, /expenses/read (text parse), /expenses/photo (bill photo reading) — [Expenses.cs](backend/src/GroceryKhata.Api/Ledger/Expenses.cs), [BillPhotos.cs](backend/src/GroceryKhata.Api/Ledger/BillPhotos.cs)
- Reports/P&L: ReportsScreen, ProfitLossScreen; API /reports/month, /reports/pnl(.csv), /reports/year(.csv), /reports/month.csv, /digest, /dashboard/today, /audit — gated by Features.Reports — [Reports.cs:139-150](backend/src/GroceryKhata.Api/Ledger/Reports.cs)
- GST/Tally: GstExportScreen; API /gst/month and /gst/export.zip (feature GstExport, owner only) — [GstExport.cs](backend/src/GroceryKhata.Api/Ledger/GstExport.cs). Earlier review says no GSTR-1/3B, no IGST, tax computed only in browser — [reports/GST filing review of Grocery Khata.md](reports/GST%20filing%20review%20of%20Grocery%20Khata.md) (may be partly superseded by GstExport.cs; not re-verified)
- Online store/orders: MyStoreScreen, OrderScreen, InboxScreen, screens/store/StoreApp.tsx, screens/planner/AiOrderScreen.tsx; API /orders, StoreEndpoints, WhatsAppOrders, ClaudeOrderReader, OrderDrafts — [Planner/](backend/src/GroceryKhata.Api/Planner)
- Households/planner/team: screens/planner/, TeamScreen, TeamViewPage; API /api/v1/me/..., TeamKharcha — [PlannerEndpoints.cs](backend/src/GroceryKhata.Api/Planner/PlannerEndpoints.cs), [TeamKharcha.cs](backend/src/GroceryKhata.Api/Teams/TeamKharcha.cs)
- Staff and shop: StaffScreen, SettingsScreen, ProfileScreen, SyncScreen; API ShopPeople, StaffEndpoints, ShopSettingsEndpoints, /shop data /export and /delete — [ShopDataEndpoints.cs:29-30](backend/src/GroceryKhata.Api/Shops/ShopDataEndpoints.cs)
- Field agents: AgentScreen, AgentShops, PlatformAgents; API /agent, /agents, /platform/agents, /platform/agent-performance, /platform/registrations — [Agents/](backend/src/GroceryKhata.Api/Agents)
- Platform admin and plans: PlatformScreen, PlatformBilling, MyPlanScreen, PlanBillPage; API /subscription (quote, claims via UTR, choice, Razorpay checkout + webhook), /platform/billing, plans, offers, AI subscription-watch suggestions — [BillingEndpoints.cs](backend/src/GroceryKhata.Api/Billing/BillingEndpoints.cs), [RazorpayCheckout.cs](backend/src/GroceryKhata.Api/Billing/RazorpayCheckout.cs), [SubscriptionWatch.cs](backend/src/GroceryKhata.Api/Billing/SubscriptionWatch.cs)
- Auth: phone OTP, PIN, password sign-in, refresh tokens (90 days), rate-limited auth, lockout after 5 failures — [AuthEndpoints.cs](backend/src/GroceryKhata.Api/Identity/AuthEndpoints.cs), [Otp.cs](backend/src/GroceryKhata.Api/Identity/Otp.cs), [appsettings.json](backend/src/GroceryKhata.Api/appsettings.json)

### Inferences
- 40+ screens for one shopkeeper persona plus admin/agent/household personas in one app is a big cognitive load; rivals keep khata (Khatabook/OkCredit) separate from billing.

### Gaps
- Did not read each screen; counts of fields/steps per screen are not verified.

## Usability for a low-literacy Hindi-speaking shopkeeper

### Takeaway
Hindi coverage is near-complete and main tap targets meet 44-48px, but the Home screen is a long list of many same-looking buttons, and secondary text is heavily `text-xs`. Exact tap counts could not be measured without running the app.

### Cited Findings
- en.ts has 889 lines and hi.ts 888; key-name diff found only one key present in en and not hi (a `pending:` key around en.ts:101 or 614) — [frontend/src/i18n/en.ts](frontend/src/i18n/en.ts), [hi.ts](frontend/src/i18n/hi.ts). Other namespaces (admin.ts, agent.ts, team.ts, kharcha.ts) appear to be single files with no separate Hindi counterpart file found (not verified whether they contain both languages).
- Home buttons use `min-h-11`/`min-h-12` (44/48px) — [HomeScreen.tsx:25-261](frontend/src/screens/HomeScreen.tsx)
- Home shows roughly 15+ full-width navigation rows (dues, suppliers, cashbook, reports, store, painters, rates, settings, pick items, items, plan, expenses, expenses month, balance check) — [HomeScreen.tsx:25-261](frontend/src/screens/HomeScreen.tsx)
- `text-xs` used 157 times across screens/components; `py-1`/`py-0.5` buttons/chips 30 times; icons at w-5/h-5 — grep of frontend/src/screens and components
- Undo for khata entries before sync and reversal-not-delete model ("A reversal entry will be added; nothing is deleted") — [en.ts:98-101](frontend/src/i18n/en.ts), [outbox.ts:75-86](frontend/src/lib/outbox.ts)
- Voice input exists (VoiceButton with getUserMedia) — [components/VoiceButton.tsx:33](frontend/src/components/VoiceButton.tsx)

### Inferences
- Likely taps: add udhaar/payment = Home -> customer row -> amount -> save (about 3-4 taps plus typing), comparable to OkCredit; bill = more steps (item pick, qty, payment mode). Needs on-device measurement.
- Text-only navigation rows rely on reading; low-literacy users benefit from icons/colour coding (rivals use big icon grids).

### Gaps
- Tap counts, empty states, and behaviour on a low-end Android (bundle size, IndexedDB performance) not measured.

## Likely bugs and risks

### Takeaway
Core money handling is careful (decimal, paise validation, AwayFromZero rounding, India time helper, reversal entries, offline outbox with client IDs). Risks found are mostly edge cases: offline backdate rejection for helpers, a global flush lock across shops, browser-only GST math, client-supplied timestamps, and long-lived public khata links.

### Cited Findings
- Money: amounts must be >0, <=1 crore, max 2 decimals; quantities 3 decimals; line amount rounded AwayFromZero — [Common/Money.cs:6-19](backend/src/GroceryKhata.Api/Common/Money.cs). Bill total is sum of rounded lines; no explicit round-off-to-rupee line seen (not verified).
- Offline edge case: helpers (non-owners) cannot post entries older than 2 days; an offline queue held >2 days will be refused (400) and marked "failed" for the user — [LedgerService.cs:699-705](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs), [outbox.ts:100-140](frontend/src/lib/outbox.ts). Risk: lost udhaar entries if the user discards failed ops.
- Outbox uses one module-level `flushing` promise for all shops (`flushing ??=`), so `flush(shopB)` while shop A is flushing returns A's promise and B's ops wait for the next trigger — [outbox.ts:40,107,149](frontend/src/lib/outbox.ts)
- Occurred-at time comes from the phone (`new Date().toISOString()`), server only clamps future times — [data.ts:154,209](frontend/src/lib/data.ts), [LedgerService.cs:707-708](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs). Owners can backdate freely (by design), which affects GST periods.
- Expenses for past days hard-coded to `T12:00:00+05:30` — [ExpensesScreen.tsx:188](frontend/src/screens/ExpensesScreen.tsx); IST conversion used in team kharcha — [TeamKharcha.cs:695](backend/src/GroceryKhata.Api/Teams/TeamKharcha.cs). India time helper exists — [Common/IndiaTime.cs](backend/src/GroceryKhata.Api/Common/IndiaTime.cs)
- Tenancy: EF global query filters plus Postgres row-level security referenced; `IgnoreQueryFilters` used in 6 places (customer self-view by phone, memberships, team kharcha) — [KhataViewEndpoints.cs:133](backend/src/GroceryKhata.Api/Ledger/KhataViewEndpoints.cs), [ShopPeople.cs:31-81](backend/src/GroceryKhata.Api/Shops/ShopPeople.cs), [TeamKharcha.cs:225](backend/src/GroceryKhata.Api/Teams/TeamKharcha.cs). GetMineAsync returns balances at every shop where the signed-in user's phone matches a customer phone, so correctness depends on OTP-verified phones; if a shopkeeper mistypes a customer's phone, a stranger sees that khata.
- Anonymous khata link /api/v1/khata/{slug}/{customerId} is rate-limited and resettable, but has no expiry seen — [KhataViewEndpoints.cs:26-32](backend/src/GroceryKhata.Api/Ledger/KhataViewEndpoints.cs)
- Anonymous Razorpay webhook endpoint (signature verification expected, not verified) — [RazorpayCheckout.cs](backend/src/GroceryKhata.Api/Billing/RazorpayCheckout.cs)
- Config: SigningKey and connection string empty in appsettings.json (good, external secrets); appsettings.Development.json has uncommitted local changes containing host/key-like values — [appsettings.json](backend/src/GroceryKhata.Api/appsettings.json); git status
- GST: earlier internal review lists ten defects in printed tax invoice and browser-only CGST/SGST split — [reports/GST filing review of Grocery Khata.md](reports/GST%20filing%20review%20of%20Grocery%20Khata.md)
- Refresh tokens last 90 days, access 30 min — [appsettings.json](backend/src/GroceryKhata.Api/appsettings.json); shared shop phones mean a lost phone keeps access until revoked.

### Inferences
- Performance hot spots likely in dues/report queries computed over all ledger rows per request (Reports.cs) and IndexedDB full-index scan in listOps per op loop (outbox.ts:63-66 reloads all ops each iteration: O(n^2) for big offline queues).

### Gaps
- Did not verify RLS policies in migrations, webhook signature check, or unhandled-error middleware (Common/Hardening.cs not read).

## Missing features vs Khatabook / OkCredit / Vyapar / myBillBook

### Takeaway
Many rival basics exist (WhatsApp share, print, voice, data export, CSV import, credit notes, multi-staff, online store). Clear gaps: UPI pay link inside customer reminders, barcode scanning, Bluetooth thermal printer, PDF bill file share, automatic cloud backup/restore UX.

### Cited Findings
- WhatsApp sharing present in Bill, Customer, Dues, Print, MyStore, Painters, KharchaMonth screens (wa links) — grep of frontend/src/screens
- `upi://pay` appears only in MyPlanScreen (paying Grocery Khata's own subscription), not in customer dues reminders — [MyPlanScreen.tsx:45](frontend/src/screens/MyPlanScreen.tsx)
- Printing is `window.print()` (browser), no Bluetooth/ESC-POS code found — [PrintScreen.tsx:26](frontend/src/screens/PrintScreen.tsx)
- `navigator.share` only in GstExportScreen; no PDF generation library (jsPDF/html2canvas) found — [GstExportScreen.tsx:32](frontend/src/screens/GstExportScreen.tsx)
- No BarcodeDetector/camera scanning code found — grep of frontend/src
- Voice: VoiceButton (mic) — [VoiceButton.tsx:33](frontend/src/components/VoiceButton.tsx); AI order reading from WhatsApp text/voice — [Planner/ClaudeOrderReader.cs](backend/src/GroceryKhata.Api/Planner/ClaudeOrderReader.cs)
- Backup: JSON data export and shop delete — [ShopDataEndpoints.cs:29-30](backend/src/GroceryKhata.Api/Shops/ShopDataEndpoints.cs); dues/P&L/year CSVs — [Reports.cs](backend/src/GroceryKhata.Api/Ledger/Reports.cs); offline-first IndexedDB outbox — [outbox.ts](frontend/src/lib/outbox.ts)
- Unique vs rivals: customer self-view of khata across shops, disputes, painter commission, field-agent sign-ups, AI bill photo reading.

### Inferences
- Adding a UPI deep link (shop VPA + amount) into dues WhatsApp reminders is the highest-value, lowest-effort gap versus Khatabook/OkCredit.

### Gaps
- Automatic scheduled reminders (SMS/WhatsApp Business API) not verified; only manual wa.me sharing seen. Tally XML export status not verified (see reports/Tally export for paid shops.md).
