# GST functionality audit of Grocery Khata (code at branch feature/phase1-walking-skeleton, read 2026-11-01)

Sources are repo paths with line numbers. `BE/` = `backend/src/GroceryKhata.Api/`, `FE/` = `frontend/src/`. Nothing was run: these findings come from reading code, not executing it. Tax-law statements under Inferences need CA and legal confirmation.

## Which data models, migrations, endpoints, UI screens, reports and exports touch GST?

### Takeaway
The app has GST data capture and a print-time, intra-state tax summary. It stores only a rate and HSN per product and bill line. It has no stored tax amounts, buyer GST identity, state, or GST reports.

### Cited Findings
**Implemented**
- `Product.GstRate` (decimal?) and `HsnCode`; prices are GST-inclusive — BE/Catalogue/Product.cs:42-46; precision 5,2 and max length 8 — BE/Persistence/AppDbContext.cs:257-258.
- `BillLine.GstRate/HsnCode` are snapshotted at sale — BE/Ledger/LedgerEntities.cs:158-161; BE/Ledger/LedgerService.cs:273-274; AppDbContext.cs:561-562.
- `Shop.Gstin` is nullable — BE/Shops/Shop.cs:52-53. It is edited through shop settings and checked against `^[0-9]{2}[A-Z0-9]{13}$` — BE/Shops/ShopSettingsEndpoints.cs:53-57, 71, 81-82; UI at FE/screens/SettingsScreen.tsx:61.
- Rate and HSN validation: rates 0, 0.25, 3, 5, 12, 18, 28, 40; HSN 4-8 digits — BE/Catalogue/StockService.cs:382-393. Test for a rejected rate — backend/tests/GroceryKhata.Api.Tests/ShopTypeTests.cs:59-63.
- Product edit UI with a GST dropdown and HSN field — FE/screens/ProductScreen.tsx:151-152, 167-168, 191-197. Rate display on the rates screen — FE/screens/RatesScreen.tsx:71.
- Starter items with seeded GST and HSN for building material and paint; bricks have a null rate — BE/Catalogue/StarterItems.cs:7-8, 22-52. Tested — ShopTypeTests.cs:27-28.
- Cash memo prints as "Tax invoice" with GSTIN, line HSN and rate, and a table by rate showing taxable value, CGST and SGST — FE/screens/PrintScreen.tsx:91, 98-104, 116, 129-149; calculator FE/lib/gst.ts:7-18; tests FE/lib/gst.test.ts.
- Bill numbers are gap-free per shop and financial year through an atomic counter — BE/Ledger/LedgerService.cs:335, 557-568; BE/Ledger/LedgerEntities.cs:105-114.
- Challan-to-invoice flow — BE/Ledger/Trades.cs:13-14, 84, 195-233; UI FE/screens/CustomerTrade.tsx:48-49, 92-121.
- Migrations: 20261029165447_ShopTypesAndGst.cs:22-30 (product rate and HSN, per the migration's add-column calls); 20261029170835_TradesChallansPainters.cs:15, 49, 57 (gstin, bill-line columns); 20261030071731_Subscriptions.cs:120, 198 (invoice_no); 20261030115007_ShopRegistrations.cs:50 (gstin) — BE/Persistence/Migrations/.

**Partial**
- E-way bill: a static reminder when the bill total exceeds a hardcoded 50,000 — FE/screens/TradeBill.tsx:20-21, 91-92; FE/i18n/en.ts:526. No e-way data is generated. Site and vehicle number are captured — BE/Ledger/LedgerService.cs:295-300.
- Shop data export is JSON and includes bills with lines, so rate and HSN are available raw — BE/Shops/ShopDataEndpoints.cs:29, 38-46. It is a backup, not a GST format.
- Agent registration collects GSTIN — BE/Agents/ShopRegistrations.cs:47, 262-263, 325; FE/screens/AgentShops.tsx:161; shown to admin at FE/screens/PlatformAgents.tsx:209. See the bug about loss on approval below.

**Missing (zero hits in backend/src, frontend/src, docs, deploy, excluding bin, obj)**
- Strict case-insensitive search for GSTR-n, GSP, e-invoice, IRN, B2B-adjacent B2C/B2CS, ITC, input tax, credit note, debit note, reverse charge, composition, IGST, cess and SAC returned no matches. `PlaceOfSupply`, `place_of_supply` and `StateCode` also returned nothing.
- The Customer entity has no GSTIN, address or state fields (the fields seen are name, phone, credit limit, balance and similar) — BE/Ledger/LedgerEntities.cs:8-31. A search for state or pincode in BE/Shops/Shop.cs returned nothing.
- Month report CSV has only Date, Sales, Received — BE/Ledger/Reports.cs:239-245. Report routes are dues and month only — Reports.cs:111-118.
- Feature flags have no GST entry — BE/Billing/Subscriptions.cs:65-75.
- Purchases: stock movements carry a cost price, with no supplier GSTIN, tax or ITC concept found by search.

### Inferences
- Line-level rate and HSN could support an HSN summary and rate-wise sales from existing data, for lines that have a rate. Buyer-level B2B data cannot be derived.

### Gaps
- I did not read every migration body or the `/products/import` endpoint in full. Whether expense records hold GST was not read in full, though the strict keyword search found no ITC or tax fields.

## How are tax amounts calculated, rounded and stored? Any correctness bugs?

### Takeaway
Tax is computed only in the browser at print time, from inclusive prices, and is never stored on shop bills. Several verified bugs make printed tax documents unreliable.

### Cited Findings
**Method**
- Line amount is stored via `Money.LineAmount`, and the bill total is the sum of lines — BE/Ledger/LedgerService.cs:272, 279.
- Tax is calculated per rate, not per line: amounts are summed by rate, taxable = amount ÷ (1 + rate), rounded to 2 decimals; tax = remainder; half to CGST, the rest to SGST — FE/lib/gst.ts:8-16. No backend code computes shop tax. CGST and SGST are always used, by design comment — FE/lib/gst.ts:4-5.
- Test values: 7700 at 18% gives taxable 6525.42 and 587.29 each — FE/lib/gst.test.ts:7-11.

**Verified bugs (by reading code)**
1. New products lose GST and HSN. `ProductRequest` accepts them (BE/Catalogue/ProductEndpoints.cs:19-20), but `CreateAsync` passes neither to `NewProduct` and does not run `TaxErrors` — BE/Catalogue/StockService.cs:73, 90, 399. The add-item UI also sends neither — FE/screens/ItemsScreen.tsx:120-128. Import does set them — StockService.cs:313-314.
2. GST and HSN cannot be cleared. The UI "Not set" sends null (FE/screens/ProductScreen.tsx:167-168), and the server treats null as keep — BE/Catalogue/StockService.cs:130-131; documented at ProductEndpoints.cs:22. A wrongly set rate can be changed but never unset.
3. Unregistered shops get a GST table. The table renders whenever any line has a rate, without checking GSTIN — FE/screens/PrintScreen.tsx:129-149, 149. This contradicts BE/Shops/Shop.cs:52 ("bills show no GST split"). Only the title is gated (PrintScreen.tsx:101). Cement and paint starter items come with rates, so these shops are the likely case.
4. Challan rate snapshot is discarded. Challan lines store rate and HSN (BE/Ledger/Trades.cs:148-149), but invoicing rebuilds requests without them (Trades.cs:215-216), so `CreateBillAsync` re-reads the product's current values (LedgerService.cs:273-274). A rate change between challan and invoice alters the invoice. The test at backend/tests/GroceryKhata.Api.Tests/TradeTests.cs:34 does not cover a change.
5. Lines without a rate disappear silently. Unset-rate lines, and free-text lines with no product, are left out of the table (FE/lib/gst.ts:10; LedgerService.cs:242, 273) while the bill still reads "Tax invoice" if any other line has a rate (PrintScreen.tsx:101). Zero-rate lines are also dropped, because `if (line.gstRate)` is falsy for 0, so the table does not reconcile to the bill total.
6. Rate lists disagree. The server accepts 0.25 and 3 (StockService.cs:386), the error message omits them (:388), and the UI dropdown omits them too (FE/screens/ProductScreen.tsx:194). Editing such a product shows no matching option.
7. Agent-collected GSTIN is lost. Approval creates the shop with name, slug, area, type and approval time only — BE/Agents/ShopRegistrations.cs:393; a search of Agents and Identity found no assignment to `Shop.Gstin`.
8. GSTIN validation is format-only: no checksum and no state-code check (ShopSettingsEndpoints.cs:81-82). Registration is weaker still, 15 alphanumerics — ShopRegistrations.cs:263.
9. Print fetches the current shop GSTIN rather than a snapshot — PrintScreen.tsx:91. Old bills change if the GSTIN changes. Bills do not store it.
10. A bill cannot be cancelled in GST terms. Only khata ledger entries are reversible — BE/Ledger/LedgerService.cs:144-199. No bill void or return endpoint is listed in the ledger routes read (LedgerEndpoints.cs:30, 40). I did not read all of the file.

### Inferences
- Bug 3 could lead an unregistered shop to issue a document showing tax it may not collect legally. A CA should confirm the severity.
- Per-rate rounding can differ from line-wise tax in ERP or accountant calculations by small amounts. It is not necessarily wrong, but any GSTR export should fix one method.
- Rates 12 and 28 remain offered. If the Sep 2025 slab change removed them for most goods, these options may be stale. The repo itself only says "in force from 22 Sep 2025" (StarterItems.cs:7). External verification is needed.
- A shop with an inter-state customer gets the wrong tax heads, as CGST and SGST are hardcoded.
- Printed bills omit shop address and buyer details (PrintScreen.tsx:29-32, 101-105), which likely falls short of invoice-content rules for B2B supplies. Confirm against Rule 46.

### Gaps
- `Money.LineAmount` rounding was not read. Whether offline bills print tax was not tested.

## Does the Billing plan-invoice flow charge or show GST for the platform's own subscription?

### Takeaway
GST is display-only and config-gated. Prices do not change, 18% is carved out of the amount at view time when `GstRegistered` is true, and the bill is well short of a full tax invoice.

### Cited Findings
- `BillingOptions.GstRegistered` defaults to false, with `Gstin` — BE/Billing/Subscriptions.cs:253-256. `deploy/env.example` has no GST entries (search returned nothing), so the likely deployed state is unregistered.
- Taxable = amount / 1.18 rounded to 2 decimals; GST = amount − taxable; hardcoded 18% — BE/Billing/Invoices.cs:62-67. Neither figure is stored: `SubscriptionPayment` has amount and `InvoiceNo` — Subscriptions.cs:129, 153; written at BE/Billing/BillingService.cs:74-79.
- Public tokenised route `/api/v1/bills/plan/{id}` — Invoices.cs:33, 37-43; UI FE/screens/PlanBillPage.tsx:62, 86-88; the title is "Tax invoice" or "Bill". A single "GST 18%" row, no CGST/SGST/IGST split — PlanBillPage.tsx:88; FE/i18n/en.ts:650.
- Plan screen shows "Includes 18% GST. You get a GST invoice." when registered — FE/screens/MyPlanScreen.tsx:133; en.ts:601.
- Numbering is `GK/2026-27/0001`, from a count of existing rows — BillingService.cs:145-153, with a unique index — AppDbContext.cs:293. Payments are preserved on shop delete — AppDbContext.cs:298.
- Refund sets `RefundedAt` and shortens the paid period only — BillingService.cs:121-124. The bill shows a banner (PlanBillPage.tsx:68). There is no credit note. Refunded payments are excluded from an admin revenue query — BillingEndpoints.cs:174.
- Fields absent from `InvoiceView` — Invoices.cs:12-16: SAC, seller address, place of supply, tax split, buyer state.
- `Shop.Gstin` is read live at view time — Invoices.cs:55, 66. Tests cover invoice number, plan, amount and reference, not GST — backend/tests/GroceryKhata.Api.Tests/BillingTests.cs:196-197.

### Inferences
- Because tax is derived from current config, turning `GstRegistered` on makes all earlier bills display as tax invoices with 18% and today's GSTIN, even if issued before registration. This follows directly from Invoices.cs:63-65.
- `GstRegistered=true` with a blank GSTIN would print "Tax invoice" with no GSTIN. No validation was found.
- Count-based numbering could collide under concurrent payments, causing a unique-index failure rather than a duplicate.

### Gaps
- Actual production configuration and the platform's real GST registration status are unknown.

## What do docs, plans and earlier reports say about GST, and does that match the code?

### Takeaway
`docs/` is silent on GST. The reports proposed a much richer tax model than was built, and some recommendations were not followed.

### Cited Findings
- `docs/` (privacy-policy.md, runbook.md, terms.md): no matches for gst, hsn, tax or invoice.
- Recommended `shops` fields state_code, legal_name, billing_address, gstin_verified_at — reports/Shop subscriptions and AI admin agent.md:65. Not present in code.
- Recommended `invoices` table with b2b/b2c, place_of_supply, SAC, taxable, cgst/sgst/igst — same report:75; `gst_split` on payments — :74. Not built.
- Recommended state as mandatory for paying shops, GSTIN checksum, state match and API verification — same report:9, 11. Not built.
- Recommended `gst_inclusive=false` on plan prices — same report:67. Code treats prices as inclusive — Invoices.cs:62.
- Recommended a `gst_reports` feature — same report:68. No such feature — Subscriptions.cs:65-75.
- 5-year: recommended a price lock billed annually if used — same report:19. Code matches: Year5 buys one year with a price lock — BillingService.cs:57-68.
- Report warned refunds need credit notes and GST reversal — same report:19. Not built — BillingService.cs:121-124.
- Registration timing, SAC and numbering are listed as open CA questions — same report:155; SAC unsettled at :9.
- Trades report: GST/HSN templates and challan-to-invoice — reports/Other shop types and expense notebook.md:3, 14: built. It says clay and fly-ash bricks are 12% — :24; code leaves bricks unset because sources disagree — StarterItems.cs:8, 31-32. It flags GST on transport and charge lines for a CA — :26; no code handling was found, and such lines would need a product with a rate.

### Inferences
- The report's "GST reports" monetisation idea remains unrealised and could be a paid-feature candidate.

### Gaps
- Long lines in other notes under `research_notes/` were not reviewed in depth, only the two main reports' GST lines.

## Is any GST filing (JSON export, GSP/API integration) present?

### Takeaway
No. There is no GSTR-1, GSTR-3B, CMP-08, GSP, e-invoice, e-way API, or GST-specific export in the code.

### Cited Findings
- Strict keyword search across backend/src, frontend/src, docs and deploy returned zero matches for GSTR-n, GSP, e-invoice, IRN and related terms (see the first section). The only "gstr"-like hits in the broad search are `GstRate`/`GstRegistered`.
- Exports are limited to dues.csv and month.csv (BE/Ledger/Reports.cs:117-118) and a full-data JSON (BE/Shops/ShopDataEndpoints.cs:29).
- The only external GST reference is a user-facing link to ewaybillgst.gov.in — FE/i18n/en.ts:526.

### Inferences
- A filing feature would need, at minimum: shop state, buyer GSTIN and state, stored tax per line, credit notes, cancellation, and purchase capture for ITC. A kirana-only GSTR-1 B2C summary is the nearest to feasible, after fixing bugs 1-5.

### Gaps
- Git history search on "gst" showed only commits c126a51 and 0caa77b. Other branches were not examined.
