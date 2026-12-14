# Our app (Apna Kaarobar / Grocery Khata): feature map, for comparing with VedBill

This is a read-only code survey from 12 Dec 2026, branch `claude/jewellery-billing`.
- `B/` = `backend/src/GroceryKhata.Api/`
- `F/` = `frontend/src/`

The backend uses minimal-API endpoint files, not Controllers. The frontend uses `screens/`, not `pages/`.

The architecture is very different from VedBill:
- VedBill is a Windows desktop app with a local database.
- We are a cloud multi-shop server (.NET 10 + PostgreSQL) with an installable offline-first PWA (React).

Legend: **Yes** / **Partial** / **No**.

## 1. Dashboard
- **Yes, today's cards.** `B/Ledger/DashboardEndpoints.cs` (`/dashboard/today`, `/dashboard/profit-today`) shows:
  - sales and number of bills
  - cash, UPI, card and cheque
  - udhaar given and total outstanding
  - top dues
  - pending cheques
  - gross profit for the day
- **Owner tiles (BUSY style).** `F/components/OwnerTiles.tsx` shows cash and bank, receivable ageing, what we owe suppliers (payable) and stock not selling. `F/components/TodaySummary.tsx` and `F/screens/HomeScreen.tsx` add the low-stock count (links to `/reorder`) and a digest of old dues and supplier dues.
- **Inventory value:** shown in the stock statement (`F/screens/StockStatementScreen.tsx`) and the balance sheet, not as a home card.
- **Low stock:** yes. It uses the reorder level and min/max (`B/Catalogue/StockLevels.cs`, `/critical-levels`). A morning stock push alert is sent by Web Push (`B/Ledger/StockAlerts.cs`).
- **Expiry alerts: Partial.** There is a batch expiry list (`B/Catalogue/Batches.cs` `/batches/expiring`, `F/screens/MedicineStockScreen.tsx`). It is built for the medical trade and has no general home-screen card.

## 2. Items
- **Fields** (`B/Catalogue/Product.cs`):
  - name, bill name, category, unit
  - selling, cost, MRP, wholesale price plus wholesale minimum qty, bag price, PTR
  - GST rate and HSN
  - barcode plus extra barcodes; the server can generate shop EAN-13 codes
  - opening stock (through import or stocktake)
  - reorder, min and max levels, rack, max discount %, minimum margin
  - style, size and colour
  - service items
  - drug schedule, salt, manufacturer
  - serial tracking with warranty months
  - photos
- **Alternate units: Partial.** We have a purchase unit, pack size and unit, bag size and units-per-pack (strip and tablet). There is no general multi-UOM table with free conversion factors.
- **Batch and expiry: Yes.** `B/Catalogue/Batches.cs` covers batch number, MM/YYYY expiry, MRP, cost and FEFO selling. Expired batches are never sold.
- **Serials: Yes.** `B/Catalogue/Serials.cs` and `F/screens/SerialsScreen.tsx` cover receive, lookup, registration and delivery.
- **Validation:**
  - HSN against the usual GST rate warning (`B/Catalogue/HsnRates.cs`, `F/components/HsnRateWarning.tsx`)
  - unique barcode
  - price checks on the bill (discount caps, min margin)
  - "Verify my data" (`B/Ledger/DataChecks.cs`, `F/screens/DataCheckScreen.tsx`)
- **Bulk import: Yes.**
  - `F/screens/ImportScreen.tsx` calls `POST /products/import` with a paste from Excel or a CSV.
  - The paste format is positional: name, unit, price, cost, category, stock, reorder level.
  - HSN, GST and barcode are accepted by the API but not by the paste format. Duplicate names are skipped.
  - Starter lists per trade come from master items (`/products/starter`, `/items/common`).
- **Export: Yes, as CSV.** Any `DataTable` has a "download" button (`F/components/DataTable.tsx`, used on `/items`). There is no Excel (.xlsx) writer anywhere.
- **Bulk update: Yes.**
  - `F/screens/RatesScreen.tsx` uses `PUT /products/rates`: change many prices by group, brand or a % change.
  - Supplier price-list import (`F/lib/priceList.ts`).
  - Style price.
  - Stocktake for bulk stock counts (`F/screens/StocktakeScreen.tsx`).
- **Bulk delete: No.**
- **Recycle bin or undo: Partial.**
  - Removing an item sets `IsActive=false` (`F/screens/ProductScreen.tsx` `remove()`). History is kept, but I found no "removed items / restore" screen.
  - Khata entries have a 30-second Undo, or a reversal entry after that.
  - Bills are cancelled, never deleted.
- **Merge duplicates: No for items and parties.** Only categories can be merged (`MergedIntoId`). `B/Ledger/CustomerMove.cs` moves a "Name later" khata into a real customer, which is the closest thing.

## 3. Customers and vendors
- **GSTIN: Yes, offline check.** `GstExport.IsValidGstin` checks the format and the check digit, for customers (`B/Ledger/Trades.cs` set-GSTIN) and suppliers (`B/Ledger/Suppliers.cs`). PAN is derived from the GSTIN (`F/lib/states.ts`).
- **GSTIN lookup from the GST portal: No.** No portal or GSP lookup exists.
- **State:** `Customer.State` exists. Place of supply comes from the GSTIN prefix (`F/lib/states.ts`, `GstExport.States`).
- **Credit limit: Yes.** Customers get an amount, a bill-count or days limit and a mode (`Trades.cs` credit-limit, `F/components/CreditRules.tsx`). Suppliers also get a credit limit. Also present:
  - credit days with due reminders (`B/Planner/KhataDues.cs`)
  - interest on late udhaar (`B/Ledger/KhataInterest.cs`)
  - price groups, customer discount % and per-customer item rates
- **Opening balance: Yes.** Customers get theirs through import as an Opening entry (`B/Ledger/PartyImport.cs`). Suppliers use `POST /suppliers/{id}/opening`.
- **Import: Yes.**
  - `F/screens/CustomerImportScreen.tsx` with `F/lib/partyImport.ts`, header-aware, understands "1200 Dr / 300 Cr".
  - Suppliers from a CSV made in Tally, Vyapar or a notebook (`F/lib/supplierImport.ts`).
- **Export:** CSV from list tables; dues CSV (`/reports/dues.csv`, `/reports/supplier-dues.csv`).

## 4. Sales
- **Invoice: Yes.**
  - `F/screens/BillScreen.tsx` and `B/Ledger/LedgerService.Bills.cs`.
  - Supports split payment (cash, UPI, card, cheque, khata), up to 4 parts.
  - Tax invoice vs bill of supply (composition).
  - Bill numbering with prefix (`B/Persistence/DocumentNumbers.cs`) and custom bill fields.
- **Quotation, estimate and proforma: Yes.** `B/Ledger/Estimates.cs` and `F/screens/EstimatesScreen.tsx` print with an estimate, quotation or proforma heading. An estimate converts to a bill, including partly billed.
- **Sales order: Yes.** `B/Ledger/SaleOrders.cs` holds stock, supports part deliveries, and links order to challan to invoice.
- **Delivery challan: Yes.** `B/Ledger/Trades.cs` and `F/components/ChallanList.tsx` cover partial challans, goods coming back, and combining many challans into one invoice.
- **Pending report:** `B/Ledger/PendingReport.cs` lists open documents item by item, BUSY style.
- **Sale return and credit note: Yes.**
  - `B/Ledger/CreditNotes.cs`: CN/… against a bill, or RN/… when the bill had no GST.
  - `B/Ledger/SaleReturns.cs`: returns without a bill, with expired and damaged stock kept apart.
  - Refund in cash, on khata, or as a credit kept for later.
  - Exchange slips (`B/Ledger/ExchangeSlips.cs`).
- **Rounding: Partial.**
  - Prices are GST-inclusive; tax is worked back and rounded to the paisa, half to even on the server.
  - No round-to-rupee option on the bill.
  - A "Round off" line appears only in the Tally-style print and the Tally export.
- **CGST/SGST vs IGST: Yes, automatic.** `TaxLines()` in `B/Ledger/LedgerService.Bills.cs` decides place of supply in this order:
  1. the "delivered to" state
  2. else the buyer's GSTIN state
  3. else the shop's state

  IGST applies when that state differs from the shop's. `F/lib/gst.ts` mirrors this.
- **Discounts: Yes.**
  - Line and bill discount with a reason (F9).
  - Customer, group and brand discounts.
  - Offers and promotions (`B/Ledger/Promotions.cs`, `B/Ledger/SaleOffers.cs`).
  - Staff discount caps.
- **Additional charges: Yes.** Freight, packing, loading and others on sale bills, tax-exclusive or tax-inclusive. There is a charges ledger (`B/Ledger/ChargesLedger.cs`, `F/screens/ChargesLedgerScreen.tsx`).

## 5. POS and fast counter
- **Counter screen: Yes.** `F/screens/CounterScreen.tsx` uses one input box for:
  - a barcode
  - a scale label
  - a short code
  - a Hindi or English name
  - `/category`, `@customer` and `3*` for quantity
- **Hotkeys:**
  - Counter: Alt+1..5 (5 open bills), F3 to park the bill on the server, F12 or Ctrl+Enter to save.
  - BillScreen: F2 search, F3 customer, F6 all on khata, F7 hold, F8 remove last, F9 discount.
- **Other counter features:**
  - Held bills shared across tills (`B/Ledger/HeldBills.cs`).
  - Tills and terminals (`B/Shops/Terminals.cs`).
  - Cashier shifts and cash counts.
  - Customer-facing second display with a UPI QR (`F/screens/CustomerDisplay.tsx`).
- **Thermal printing: Yes.** ESC/POS raster, so Hindi and ₹ print correctly (`F/lib/escpos.ts`). Direct Bluetooth printing works in Chrome but not on iPhone (`F/lib/btPrinter.ts`). 58/80 mm roll or A4 is chosen per device (`F/lib/paper.ts`). Cash drawer kick is supported.
- **Barcode scanning: Yes.** USB/keyboard scanners, plus the phone camera (`F/components/ScanSheet.tsx`, native BarcodeDetector or a WASM fallback that works offline). Unknown barcode flow.
- **Weighing scale over USB/serial: Yes, desktop Chrome only.** `F/lib/scale.ts`.

## 6. Purchase
- **Purchase bill: Yes.**
  - `B/Ledger/Suppliers.cs` (`/suppliers/purchases`) and `F/screens/PurchaseCounterScreen.tsx`, a Marg-style grid with last rate, GST and MRP.
  - Landed cost and charges, reverse charge, consignment, batches and free quantity.
  - Distributor CSV import with item-name memory per supplier (`B/Ledger/PurchaseCsv.cs`).
- **Purchase order: Yes.** `B/Ledger/PurchaseOrders.cs` and `F/screens/SupplierOrders.tsx`. Goods receipt note (`B/Ledger/GoodsReceipts.cs`), goods on the way, supplier quotes (`B/Ledger/SupplierQuotes.cs`).
- **Purchase return and debit note: Partial.**
  - `B/Ledger/SupplierReturns.cs` covers expiry and damage returns that stay open until the supplier's credit note comes.
  - Debit note numbers exist on short receipts (`GoodsReceipts.DebitNoteNo`).
  - There is no general numbered debit-note document for any purchase.
- **AI bill photo reading: Yes.**
  - Claude reads the supplier bill into lines for the owner to check (`B/Ledger/InvoicePhotos.cs`).
  - Upload from a PC, or a phone via a QR link (`B/Ledger/PurchaseUploads.cs`, `F/screens/PurchaseUploadsScreen.tsx`).
  - A medical mode checks expiry and rate above MRP.

## 7. Expenses
- **Yes.** `B/Ledger/Expenses.cs`, `F/screens/ExpensesScreen.tsx` and a monthly view (`F/screens/KharchaMonth.tsx`).
- Expense heads follow the kharcha book.
- AI reads a photo of a bill or a handwritten slip into expense lines (`B/Ledger/BillPhotos.cs`).
- Also: team kharcha, advances and approvals (`B/Teams/TeamKharcha.cs`).

## 8. Fund flow
- **Payment in: Yes.**
  - Khata jama, receipts including "money seen, owner unknown" (`B/Ledger/Receipts.cs`).
  - Paying chosen bills (`F/components/PayBills.tsx`, payment allocations).
- **Payment out: Yes.** Supplier pay (`/suppliers/{id}/pay`), with cash, UPI or bank.
- **Cash and bank: Yes.**
  - Cash book (`B/Ledger/CashBook.cs`) and bank book with several accounts and opening balances (`B/Ledger/BankBook.cs`).
  - Cash limits and a drawer cash ledger.
- **Contra: Partial.** Cash to bank and bank to cash work through `B/Ledger/CashMoves.cs` (`ToBank`/`FromBank`). Bank-to-bank transfer was not found.
- **Cheques: Yes.** `B/Ledger/Cheques.cs` and `F/screens/ChequesScreen.tsx` cover pending, post-dated, cleared and bounced.
- **Bank reconciliation: Yes.** Statement file import (`B/Ledger/BankReconcile.cs`, `F/lib/statementImport.ts`).
- **Loans with EMI: Yes.** `B/Ledger/Loans.cs`.

## 9. Reports
- **GSTR-1: Partial.**
  - JSON is available (`/gst/gstr1.json`, `B/Ledger/GstExport.cs`), plus a month check with problems to fix and a sales register CSV.
  - There is no GSTR-1 Excel (.xlsx) file; CSV and Tally zip only.
- **GSTR-3B: Yes, as a working, not a file.** Month view in `B/Ledger/GstReturns.cs` (`TaxPayableDto`): output tax less ITC in legal set-off order. CMP-08 is shown for composition shops. Filed months are tracked (`B/Ledger/GstFilings.cs`).
- **GSTR-2B: Yes.** Upload the portal JSON and match it against purchase bills (`B/Ledger/Gstr2bMatch.cs`). Results: matched, mismatch, not in books, not filed.
- **GSTR-9: Yes, as a working.** Tables 4, 6, 9 and 17 (`B/Ledger/YearReports.cs` `/gst/annual`, `F/screens/YearReportsScreen.tsx`).
- **HSN summary: Yes.** In the GSTR-1 month data and the annual report, with UQC codes.
- **TDS: Partial.** TDS deducted by customers is in `B/Ledger/TdsReceived.cs` and `F/components/TdsKeptBack.tsx`. There is no TDS-payable or 26Q report.
- **TCS: No.**
- **P&L: Yes.** `/reports/pnl` plus CSV, `F/screens/ProfitLossScreen.tsx`.
- **Balance sheet: Yes.** `B/Ledger/BalanceSheet.cs` has manual asset and liability items with dates.
- **Trial balance: Yes.** `/reports/trial-balance`, derived from the balance sheet plus P&L.
- **Day book: Yes.** Day report (`B/Ledger/DayReport.cs`) and cash book.
- **Party ledger: Yes.**
  - Customer statement by month (`/customers/{id}/statement`, `F/screens/MonthStatement.tsx`).
  - Supplier ledger (`/suppliers/{id}`).
  - Balance confirmations.
- **Stock reports: Yes.**
  - stock statement and movement (`B/Catalogue/StockLedger.cs`)
  - item ledger
  - stock health and dead stock
  - critical levels
  - batch reports, lots, size report
- **Bill-wise profit: Yes.** `/reports/profit-by?by=bill|party|category`, item margins (`/reports/items`).
- **Also:** sales insights, brand, route, staff, discount and bill-speed reports.

## 10. Account book, ledgers and journal entries
- **Partial.** There is no chart of accounts or general ledger, and no manual journal voucher entry.
- The books are separate subledgers: customer khata (append-only, reversals only), supplier ledger, cash book, bank book, charges ledger, loans, and balance-sheet items.
- The "Journal" voucher appears only inside the Tally export.
- Month closing and reopening: `B/Ledger/Books.cs`.

## 11. Extra tools
- **Barcode label designer: Partial.** `F/screens/TagsScreen.tsx` and `F/lib/labels.ts` print EAN-13/Code128 labels on fixed stocks (A4 sheets of 65, 40 or 24; rolls of 50x25 or 38x25), with a label queue for changed prices. There is no free-form designer. Jewellery tags have their own screen.
- **Bulk stock adjustment: Yes.** Stocktake (bulk count with reasons), stock movements, Make/repack (`B/Catalogue/Conversions.cs`), godown transfers (`B/Catalogue/Godowns.cs`).
- **Data import from Tally or Vyapar: Partial.** CSV or paste import of items, customers (with balances) and suppliers, which accepts files exported from Tally or Vyapar. There is no direct Tally XML or Vyapar backup reader.
- **Tally export: Yes, a paid feature.** A zip of TallyPrime XML masters plus vouchers (Sales, Purchase, Receipt, Payment, Credit/Debit Note, Journal) with CA-renamable ledgers (`B/Ledger/GstExport.cs`). There is also a Tally-style invoice print (`F/components/TallyInvoice.tsx`).

## 12. Backup, companies, users and security
- **Backup: Yes, as a local file.** It is a full-shop JSON download (`B/Shops/ShopDataEndpoints.cs` `/shop/export`) with "last backed up" status (`F/screens/BackupScreen.tsx`).
- **Restore: Partial.** It works only into a new empty shop, and brings balances and stock as openings, not the full bill history (`F/lib/backup.ts`).
- **Google Drive: No direct integration.** The help text tells the user to save the file to Drive. The data is always on our server anyway.
- **Multi-company: Yes.** One login can own or work in several shops, chosen at sign-in (`select-shop`). Each shop is fully separate (row-level security).
- **Multi-branch: Partial.** Godowns, tills and counters exist within one shop. There are no consolidated reports across shops.
- **Multi-user: Yes, but online, not LAN.** It is cloud-based, so any number of phones or PCs can work at once. A LAN/local server mode does not exist.
- **Roles and permissions: Yes.**
  - Owner, staff, and CA read-only (`B/Identity/ReadOnlyAccess.cs`).
  - Per-staff blocks for udhaar, reports, purchases and items (`B/Identity/StaffLimits.cs`).
  - Staff PIN, supervisor approvals and a bill passcode for cancels.
- **Activity log: Yes.** The audit log records old and new values for edits to products, customers, supplier bills, settings and staff (`B/Persistence/Audit.cs`, `/api/v1/audit`). There is also a list of signed-in devices with remote sign-out (`B/Shops/OwnerControls.cs`).
- **App lock or PIN: Yes.** A device passcode with PBKDF2, relock after the app is in the background, and sign-out after too many wrong tries (`F/lib/appLock.ts`, `F/components/AppLock.tsx`).

## 13. E-invoice and e-way bill
- **E-invoice IRN: Partial.** We generate IRP schema 1.1 JSON for upload (`B/Ledger/GstDocuments.cs` `/bills/{id}/einvoice.json`). There is no IRN or QR generation through a GSP/IRP API.
- **E-way bill: Partial.** We generate the NIC bulk-upload JSON with distance, vehicle and transporter (`B/Ledger/EwayBill.cs`, `F/components/EwayBill.tsx`, `F/components/BillDispatch.tsx`). We do not get an EWB number through an API.

## 14. Sharing, reminders, templates and languages
- **WhatsApp: Yes, two ways.**
  - wa.me links with a prefilled message, where the shopkeeper taps Send (`F/lib/format.ts`).
  - Optional WhatsApp Business Cloud API on the shop's own number: send bills, reminders and statements, an inbox, and delivery status (`B/Planner/WhatsAppShopMessages.cs`, `F/screens/WhatsAppInboxScreen.tsx`).
- **Bill sharing:** bill PDF made on the phone (`F/lib/billPdf.ts`) and a public bill link.
- **SMS: No for bills and reminders.** SMS is used only for OTP sign-in.
- **Payment reminders: Yes.**
  - Recorded consent and a history of reminders sent (`B/Ledger/Reminders.cs`).
  - Due dates from credit days (`B/Planner/KhataDues.cs`).
  - Push notifications.
  - Customers can view their own khata online.
- **Invoice templates: Yes.**
  - Four A4 looks: Billbook, Modern, Bold, Elegant (`F/components/DesignedInvoice.tsx`).
  - A Tally-style format and a thermal format.
  - Logo, signature, accent colour, terms and UPI QR (`F/screens/PrintLookPanel.tsx`).
  - Bill language setting.
- **Languages: Yes.** English, Hindi and Gujarati, plus Hinglish (Roman Hindi), which covers the customer app only (`F/i18n/`).

## 15. AI features (Claude, with a daily spend cap in `B/Common/AiBudget.cs`)
- Supplier bill photo to purchase lines (`B/Ledger/InvoicePhotos.cs`).
- Expense bill or slip photo to expense lines (`B/Ledger/BillPhotos.cs`).
- Customer orders from text, photo or voice into a draft order. Voice goes through Sarvam speech-to-text (`B/Planner/ClaudeOrderReader.cs`, `B/Planner/VoiceAndConsent.cs`).
- Dairy assistant: spoken entries, and owner Q&A over the shop's own records (`B/Ledger/DairyAssistant.cs`).
- Sales and service: company price-list photo to price rows, and technician note to job card (`B/Ledger/ServiceAssistant.cs`).
- Admin AI for platform staff (`B/Shops/AdminAi.cs`, `F/screens/AiHelper.tsx`).
- Rule-based (non-LLM) helpers: pharmacy reorder and refills (`B/Ledger/PharmacyAssist.cs`), sales insights, HSN rate check.
- **Missing:** a general "ask your business" chat for every shop. It exists only for dairy.

## 16. Offline, desktop and mobile
- **Offline: Yes.** Offline-first PWA: every write goes to an IndexedDB outbox with client UUIDs and retries safely, and the last server data is cached (`F/lib/outbox.ts`, `F/lib/local.ts`, `F/screens/SyncScreen.tsx`). Barcode scanning works offline.
- **Desktop: Yes, as an installable PWA in Chrome or Edge,** responsive with wide-table layouts and keyboard billing.
  - There is no native Windows install apart from the portal autofill helper (`helper/`, WinForms, a different purpose).
  - The data lives on our server, not on the PC.
- **Mobile: Yes, as a phone-first PWA** for Android and iPhone (installed through the iPhone Share menu). There is no Play Store or App Store app.

## Biggest gaps compared with a VedBill-type desktop app
1. No GSTIN lookup from the portal, and no e-invoice IRN or e-way bill number through an API. We only make JSON for upload.
2. No Excel (.xlsx) export, including no GSTR-1 Excel. Everything is CSV or JSON.
3. No bulk delete, no recycle bin or restore for removed items, and no merging of duplicate items or parties.
4. No manual journal vouchers or chart of accounts. No bank-to-bank contra.
5. No TCS, and no TDS-payable reporting.
6. No free-form label designer. No round-to-rupee option on bills.
7. Item paste import is positional and leaves out HSN, GST, barcode and MRP.
8. Restore works only into an empty shop, with openings only. No Google Drive auto-backup. No LAN or local-server mode.
9. No general multi-UOM conversions. No SMS reminders.
