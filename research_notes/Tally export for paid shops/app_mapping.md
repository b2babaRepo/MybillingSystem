# Tally and GST export for paid shops: app data mapping

Sources are repo files (paths relative to repo root, backend at `backend/src/GroceryKhata.Api/`). No web research was done in this pass; GST/Tally rules come from the background reports `reports/GST filing review of Grocery Khata.md` and `reports/Shopkeeper GST and ITR workflow.md`, and their claims should be re-checked against their own cited sources.

## Which data exists, and what is missing for a correct export?

### Takeaway
Sales are export-ready at line level (stored taxable value, CGST/SGST/IGST, rate, HSN, shop and buyer GSTIN, bill-of-supply flag, gap-free numbers, cancellation). Purchases, expenses, returns and parties are not: purchases have no GST, parties have no state, returns are not credit-note documents, and there is no round-off or place-of-supply field.

### Cited Findings
- Bill: `Total`, `Number`, `FinancialYear`, `BillNo` "2026-27/0457", gap-free per FY — [LedgerEntities.cs:99-118](backend/src/GroceryKhata.Api/Ledger/LedgerEntities.cs)
- Bill snapshot of shop `Gstin` (null = not registered at billing time), `CancelledAt`/`CancelReason`/`CancelledByUserId` (keeps number, no longer a sale), `BuyerGstin`, `BillOfSupply` — [LedgerEntities.cs:139-156](backend/src/GroceryKhata.Api/Ledger/LedgerEntities.cs)
- BillLine: `Quantity`, `Unit`, `UnitPrice`, `Amount`, snapshot `GstRate`, `HsnCode`, `UnitCost`, `TaxableValue`, `Cgst`, `Sgst`, `Igst` (null = no tax on line) — [LedgerEntities.cs:159-197](backend/src/GroceryKhata.Api/Ledger/LedgerEntities.cs); precision 12,2 and HSN max 8 at [AppDbContext.cs:675-680](backend/src/GroceryKhata.Api/Persistence/AppDbContext.cs)
- Tax computation: prices are GST-inclusive; taxable = round(Amount/(1+rate),2), tax = remainder, CGST = round(tax/2), SGST = tax − CGST; IGST only when both GSTINs are 15 chars and first two digits differ; composition sets `BillOfSupply` and stores no tax; lines with null rate get no tax — [LedgerService.cs:616-638](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs)
- Shop GSTIN is put on a bill only if the plan has `Features.Gst` — [LedgerService.cs:640-645](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs)
- Shop has `Name`, `Address`, `State` (free text), `GstComposition`, `Gstin` — [Shop.cs:8-76](backend/src/GroceryKhata.Api/Shops/Shop.cs)
- Customer has `Name`, `Phone`, `Gstin` (state = first two digits), no state/address field — [LedgerEntities.cs:6-36](backend/src/GroceryKhata.Api/Ledger/LedgerEntities.cs)
- Khata `LedgerEntry` kinds Credit, Payment (Cash/Upi, `UpiRef`), Reversal, Return ("goods taken off a bill... lowers what they owe") — [LedgerEntities.cs:42-96](backend/src/GroceryKhata.Api/Ledger/LedgerEntities.cs)
- Supplier has only `Name`, `Phone` (no GSTIN/state); Purchase has `BillNo`, `Total`, `OccurredAt`, `CancelledAt`; PurchaseLine only `ProductId`, `Quantity`, `UnitCost` (no rate, HSN, tax split); SupplierEntry is +bill/−payment — [Suppliers.cs:11-71](backend/src/GroceryKhata.Api/Ledger/Suppliers.cs); payments also post an Expense of category Purchase — [Suppliers.cs:88-91](backend/src/GroceryKhata.Api/Ledger/Suppliers.cs)
- Expense: `Amount`, `Category` (Tea, Transport, Rent, Electricity, Salary, Purchase, Packaging, Repair, Home, Other), `Note`, `Mode`, `StruckAt` (never deleted) — [Expenses.cs:12-52](backend/src/GroceryKhata.Api/Ledger/Expenses.cs)
- Product `HsnCode`, validated 4-8 digits — [Product.cs:46](backend/src/GroceryKhata.Api/Catalogue/Product.cs), [StockService.cs:401](backend/src/GroceryKhata.Api/Catalogue/StockService.cs)
- The GST review lists required groundwork: shop state, legal name, scheme; buyer GSTIN and state; fixed rounding; CGST/SGST vs IGST by place of supply; cancellation, credit notes, 30 Nov cutoff; then GSTR-1 summary, HSN and document reports, CA Excel, CMP-08 report, pre-export checks — [GST filing review](reports/GST%20filing%20review%20of%20Grocery%20Khata.md) (table rows 2-4)

### Mapping
| App record | Tally voucher | GSTR-1 / CMP-08 |
|---|---|---|
| Bill, not cancelled, `BuyerGstin` set | Sales voucher, party ledger = customer, Output CGST/SGST or IGST ledgers per line | B2B (Table 4) by GSTIN, invoice no, date, rate |
| Bill, no buyer GSTIN | Sales voucher to "Cash"/customer ledger | B2CS (Table 7) by place of supply + rate (B2CL inter-state large invoices practically never, since no buyer state is known) |
| BillLine HSN/rate/qty/unit/taxable/tax | Inventory/accounting allocation | Table 12 HSN summary (needs UQC map from `Unit`) |
| Cancelled bill | Voucher marked cancelled (keeps number) | Table 13 documents: total, cancelled, net, from–to series |
| BillOfSupply bills | Sales voucher with no tax ledgers | CMP-08 outward turnover x composition rate |
| Ledger Payment | Receipt voucher (Cash/Bank-UPI) | not a supply; exclude |
| Ledger Return | should be Credit Note voucher | Table 9B credit notes; not possible today |
| Purchase | Purchase voucher, supplier ledger | ITC only with supplier GSTIN + tax; missing |
| Supplier payment | Payment voucher | exclude |
| Expense (not struck, not Purchase/Home) | Payment voucher to expense ledger; Home to Drawings | exclude |

### Inferences
- Missing fields for a correct export: (1) place of supply on the bill (for B2C inter-state and to make IGST decision explicit; today it defaults to shop state); (2) shop state code (Shop.State is free text, needs a 2-digit code or derive from shop GSTIN); (3) round-off: `Total` vs sum of line `Amount` is not stored separately, so any rounding needs a "Round Off" ledger line in Tally; (4) credit-note documents linked to original bill with their own series and tax split (Return entries only carry an amount); (5) purchase GST: supplier GSTIN/state, per-line rate, HSN, taxable, tax, so purchase vouchers and ITC can be produced; (6) UQC mapping for `Unit`; (7) customer state/address for Tally party masters; (8) lines with null rate on a tax invoice must be classified (nil/exempt/non-GST) for Table 8.
- A bill made before the shop had `gst` feature has null `Gstin`: export should treat such bills as unregistered-period and exclude from GSTR-1, flagging them.
- Tally import via XML (vouchers + ledger masters) or Excel; the safest first step is a CA Excel workbook plus Tally XML, with portal JSON later (as the GST review recommends).

### Gaps
- Exact Tally XML schema and GSTR-1 JSON/Table numbers were not verified against primary sources in this pass.
- Did not read the bill-cancel endpoint or the Return flow to confirm whether returns touch BillLine tax.

## How does plan gating work, and should exports be a new feature key?

### Takeaway
Gating is a string key in `Features.All`, checked per endpoint by `RequireFeature`, answered with 402 naming the cheapest plan having it. Add a new `gst_export` key (or reuse `gst`); a separate key is better because tax invoices and exports can then be priced apart and admins can toggle it.

### Cited Findings
- Keys: reports, store, whatsapp, staff, ai, trade, bill_photo, gst; `All` array — [Subscriptions.cs:67-76](backend/src/GroceryKhata.Api/Billing/Subscriptions.cs)
- `Has(feature)` on entitlement — [Subscriptions.cs:248](backend/src/GroceryKhata.Api/Billing/Subscriptions.cs)
- Default plans: Free none; Basic ₹59/mo reports, store, whatsapp, staff; Silver ₹99 adds bill_photo; Gold ("pro") ₹199 = `Features.All` (so gst only in Gold) — [Subscriptions.cs:359-380](backend/src/GroceryKhata.Api/Billing/Subscriptions.cs)
- Trial maps to "pro" — [Subscriptions.cs:355](backend/src/GroceryKhata.Api/Billing/Subscriptions.cs)
- `RequireFeature` endpoint filter; 402 with "This needs the {plan} plan." from the cheapest active plan containing the key — [BillingEndpoints.cs:576-599](backend/src/GroceryKhata.Api/Billing/BillingEndpoints.cs)
- Admin plan edits validate features against `Features.All` — [BillingEndpoints.cs:364](backend/src/GroceryKhata.Api/Billing/BillingEndpoints.cs), [BillingEndpoints.cs:476](backend/src/GroceryKhata.Api/Billing/BillingEndpoints.cs)
- Existing CSV reports pattern: `/reports/month.csv`, `pnl.csv`, `year.csv` with `ShopOwner` + `RequireFeature(Reports)` — [Reports.cs:139-152](backend/src/GroceryKhata.Api/Ledger/Reports.cs)

### Inferences
- Add `Features.GstExport = "gst_export"` to `All`; Gold gets it automatically. Endpoints like `/reports/gst/{month}` (preview JSON), `/reports/gst/{month}.xlsx`, `/reports/tally/{month}.xml`, all `ShopOwner` + `RequireFeature(GstExport)`.
- Trial shops get Gold, so they can try exports; consider allowing the preview totals for any plan but gating the download, so the upgrade prompt shows real value.
- Existing DB plans are not reseeded; a migration or admin step must add the key to Gold.
- Exports from a shop whose plan lapsed should still allow downloading past months' data already filed? Policy decision; at least keep data.

### Gaps
- Did not check the frontend's 402 handling component name.

## What simple flow suits a shopkeeper?

### Takeaway
One "GST for CA" screen: pick month (or quarter for composition/QRMP), see a checklist of problems, see totals, then one Download/Share button producing a single zip (Excel + Tally XML + summary PDF), shared by WhatsApp or email.

### Cited Findings
- Deadlines the screen can show: GSTR-1 11th monthly, QRMP 13th after quarter, CMP-08 18 Jan for Oct-Dec, 30 Nov credit-note cutoff — [Shopkeeper GST and ITR workflow](reports/Shopkeeper%20GST%20and%20ITR%20workflow.md) (lines 14-19)
- Owner-only CSVs already exist for month/year, a model to follow — [Reports.cs:149-152](backend/src/GroceryKhata.Api/Ledger/Reports.cs)

### Inferences
- Screen 1 (Reports > "GST & Tally"): month chips, scheme auto-chosen from `Shop.GstComposition`; locked card with "Gold plan" upgrade if 402.
- Screen 2 Checks: items missing HSN, lines without rate, bills before GSTIN, invalid buyer GSTINs, cancelled bills count, khata returns not yet credit notes. Each with "Fix" link.
- Screen 3 Preview: Sales taxable, CGST, SGST, IGST, total; B2B count; bill series from–to, cancelled; for composition: turnover and tax payable at rate.
- Screen 4 Send: "Download for CA" and Android share sheet (WhatsApp/email) with file; optional "CA email" saved in shop settings. Do not auto-send; user taps share.
- Hindi/regional labels, avoid jargon ("Bikri", "Tax"), show "Ready for CA" not "Filed".

### Gaps
- No research on CA preferences (Excel vs Tally XML) in this pass.

## What tests and checks would catch export mistakes?

### Takeaway
Reconciliation tests (export totals equal stored bill/line sums), golden-file tests for Tally XML and Excel, and boundary tests for IGST, cancellation, composition, rounding and FY numbering.

### Inferences
- Per-month invariant: sum of line Amount over non-cancelled bills = taxable + CGST + SGST + IGST; per bill CGST+SGST or IGST, never both.
- Document series: count and from–to match `Number` across the month with no gaps; cancelled counted in Table 13 but excluded from totals.
- Composition shop: zero tax rows, CMP-08 turnover = sum of BillOfSupply totals.
- Cross-state buyer (GSTIN prefix differs) yields IGST; same-state or no GSTIN yields CGST/SGST.
- Bills with null `Gstin` excluded and flagged; lines with null rate reported as nil/non-GST, not silently dropped (GST review flagged the frontend `lib/gst.ts:10` zero-rate bug — [GST filing review](reports/GST%20filing%20review%20of%20Grocery%20Khata.md)).
- Timezone: month boundary by IST on `OccurredAt`.
- Gating test: free/basic plan gets 402 on export endpoints; Gold and trial get 200; staff gets 403.
- Golden Tally XML imported into Tally Prime once manually by a CA as acceptance; round-off ledger balances voucher.
- HSN summary: rows grouped by HSN+rate+UQC sum to sales totals.

### Gaps
- Did not inspect existing test project layout for naming conventions.
