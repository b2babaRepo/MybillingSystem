# Grocery Khata: current feature inventory (from codebase, Nov 2026)

Sources are files in the repo (branch feature/phase1-walking-skeleton, includes uncommitted changes). Paths are relative to the repo root. This was a quick read by grep and doc comments; items marked (uncertain) were inferred from names, not read in full.

## POS / billing

### Takeaway
A mobile-first PWA bill screen with camera barcode scanning, split payments (cash/UPI/card, plus cheque and UTR fields), credit notes and exchanges, A4/80 mm/58 mm printing through the browser, WhatsApp bill links, UPI pay links, and offline entry through a local outbox. It also times each bill.

### Cited Findings
- Bottom tabs: Home, Khata, Bill, Orders (inbox, with a new-order badge), Items. Side menu groups: Sell (estimates, day book, offers), People (dues, receipts, reminders, disputes), Buy (suppliers, reorder), Money (cash book, cash ledger, bank book, cheques, expenses), Stock (stocktake), reports, P&L, GST, store, sync, settings — [frontend/src/App.tsx](frontend/src/App.tsx) lines 250-293
- Barcode scanning uses the camera through the `barcode-detector` npm polyfill (ScanSheet), plus an "unknown barcode" flow to add a new item; backend Barcodes.cs — [frontend/package.json](frontend/package.json), [frontend/src/components/ScanSheet.tsx](frontend/src/components/ScanSheet.tsx), [frontend/src/components/UnknownBarcode.tsx](frontend/src/components/UnknownBarcode.tsx), [backend/.../Catalogue/Barcodes.cs](backend/src/GroceryKhata.Api/Catalogue/Barcodes.cs)
- Payment modes enum: Cash, Upi, Bank (supplier payments only), Card ("money that reaches the bank, not the drawer"). Cheques are their own module — [Ledger/LedgerEntities.cs](backend/src/GroceryKhata.Api/Ledger/LedgerEntities.cs) line 147; [Ledger/Cheques.cs](backend/src/GroceryKhata.Api/Ledger/Cheques.cs), [screens/ChequesScreen.tsx](frontend/src/screens/ChequesScreen.tsx)
- Split payment: a bill paid two ways (for example Rs 500 cash and Rs 300 UPI) keeps its parts as JSON, and every report splits money by the mode it really came in — [Ledger/BillPayments.cs](backend/src/GroceryKhata.Api/Ledger/BillPayments.cs)
- UTR appears often in the frontend (about 66 matches), meaning UPI reference capture exists (exact screens uncertain) — grep over frontend/src
- Bill speed: the app times each bill from the first item to saving and reports the median by group (small, medium, large, credit, paid) — [Ledger/BillSpeed.cs](backend/src/GroceryKhata.Api/Ledger/BillSpeed.cs)
- Returns and exchanges: numbered credit notes (CN/2026-27/0001) lower the sale and its tax; restock flag; money goes back on the khata or out of the drawer for walk-ins; credit can be kept for an exchange bill (ExchangeBillId) — [Ledger/CreditNotes.cs](backend/src/GroceryKhata.Api/Ledger/CreditNotes.cs), [screens/ReturnsScreen.tsx](frontend/src/screens/ReturnsScreen.tsx)
- Discounts: there are discount fields (discountTotal, DiscountPercent) on the bill screen; Offers screen and SaleOffers.cs for owner-defined offers (details uncertain) — [screens/BillScreen.tsx](frontend/src/screens/BillScreen.tsx), [Ledger/SaleOffers.cs](backend/src/GroceryKhata.Api/Ledger/SaleOffers.cs)
- Printing: the print page has paper choices A4, 80 mm and 58 mm roll, and uses CSS @page sizes, so it prints through the browser print dialog. No ESC/POS or Bluetooth printer code was found — [screens/PrintScreen.tsx](frontend/src/screens/PrintScreen.tsx); grep found no escpos/bluetooth
- WhatsApp bill links: a signed link per bill that the customer opens, prints or saves as PDF; it shows only what is on the bill (no balance, phone or prescription) — [Ledger/BillLinks.cs](backend/src/GroceryKhata.Api/Ledger/BillLinks.cs)
- UPI collection: the app builds upi:// links (GPay, PhonePe, Paytm, BHIM) with payee, amount and note, sent through a shop pay page because WhatsApp does not open upi:// — [frontend/src/lib/reports.ts](frontend/src/lib/reports.ts) lines 128-139, [screens/PayPage.tsx](frontend/src/screens/PayPage.tsx)
- Offline: every write goes through an IndexedDB outbox (`idb`) so it works the same online and offline, then syncs; there is a Sync screen; installable PWA (vite-plugin-pwa) — [frontend/src/lib/data.ts](frontend/src/lib/data.ts) line 124, [lib/api.ts](frontend/src/lib/api.ts), [screens/SyncScreen.tsx](frontend/src/screens/SyncScreen.tsx)
- Walk-in vs khata: walk-in sales exist (credit notes refund walk-ins from the drawer); "Name later" customers can be created at billing — [lib/data.ts](frontend/src/lib/data.ts) line 129
- Bill photos (photo of a paper bill read by AI) for all trades; estimates (quotations); delivery challans that are later merged into one invoice — [Ledger/BillPhotos.cs](backend/src/GroceryKhata.Api/Ledger/BillPhotos.cs), [Ledger/Estimates.cs](backend/src/GroceryKhata.Api/Ledger/Estimates.cs), [Ledger/Trades.cs](backend/src/GroceryKhata.Api/Ledger/Trades.cs)

### Inferences
- Printing to thermal printers depends on the browser/OS print path; there is no direct printer pairing.
- Card is recorded as a mode only; there is no card-terminal or payment-gateway integration for sales.

### Gaps
- Did not measure taps per bill or check item-search behaviour (fuzzy, Hindi names) in BillScreen.tsx.

## Khata / credit

### Takeaway
Strong khata features: customer-visible khata links with a confirmation code, reminder rules with recorded consent, statements, receipts, disputes and Name-later udhaar.

### Cited Findings
- Customer khata link (read-only, expires, can be re-issued to stop a forwarded link) and the household app, where the customer proves ownership with a code the shop gives them — [Ledger/KhataViewEndpoints.cs](backend/src/GroceryKhata.Api/Ledger/KhataViewEndpoints.cs)
- Reminders: consent is recorded with its wording; at most one reminder a week; fresh bills are not chased; holds (noPhone, noConsent, moneyWaiting, recent, tooNew). The shop presses send for each one "until WhatsApp's own approval is in" (so not yet automatic) — [Ledger/Reminders.cs](backend/src/GroceryKhata.Api/Ledger/Reminders.cs)
- Screens: Dues, Receipts, Reminders, Disputes, MonthStatement, CustomerImport, statement import, customer move/merge — [frontend/src/screens/](frontend/src/screens), [Ledger/CustomerMove.cs](backend/src/GroceryKhata.Api/Ledger/CustomerMove.cs), [Ledger/PartyImport.cs](backend/src/GroceryKhata.Api/Ledger/PartyImport.cs)
- Contractor credit limits and site-wise khata (building materials); painter commission — [Ledger/Trades.cs](backend/src/GroceryKhata.Api/Ledger/Trades.cs)

### Gaps
- "Attach customer later" on a bill was not confirmed directly (Name later exists; CustomerMove.cs suggests moving entries).

## Inventory and purchasing

### Cited Findings
- Batches/expiry, serial numbers, stock service, stocktake, master catalogue with photos, starter items per trade — [backend/src/GroceryKhata.Api/Catalogue/](backend/src/GroceryKhata.Api/Catalogue)
- Suppliers, goods receipts, purchase orders, supplier returns, invoice photos read by AI, reorder planner and supplier orders — [Ledger/Suppliers.cs, GoodsReceipts.cs, PurchaseOrders.cs, SupplierReturns.cs, InvoicePhotos.cs](backend/src/GroceryKhata.Api/Ledger), [Planner/](backend/src/GroceryKhata.Api/Planner)
- Online store with orders inbox, plus WhatsApp and voice orders read by AI — [Planner/StoreEndpoints.cs, WhatsAppOrders.cs, VoiceAndConsent.cs, ClaudeOrderReader.cs](backend/src/GroceryKhata.Api/Planner)
- Item margin, size report and sales insights screens — [frontend/src/screens/](frontend/src/screens)

## Accounts and GST

### Cited Findings
- Cash book, cash ledger, bank book, cheques, expenses (kharcha), cash counts, cash limits, cash moves, day book/day report, P&L, reports — [Ledger/](backend/src/GroceryKhata.Api/Ledger), [App.tsx](frontend/src/App.tsx)
- "GST & Tally": a month's bills exported as Tally import files (parties, then sales) plus a summary sheet for the CA; Tally builds GSTR-1, GSTR-3B and the HSN summary from them. Totals show taxable, CGST, SGST, IGST and B2B sales; Tally ledger names can be set; composition scheme supported — [Ledger/GstExport.cs](backend/src/GroceryKhata.Api/Ledger/GstExport.cs) lines 13-29, 162
- Customer GSTIN on tax invoices; inter-state place of supply on challans/invoices — [Ledger/Trades.cs](backend/src/GroceryKhata.Api/Ledger/Trades.cs)

### Gaps
- No direct GSTR JSON for the GST portal, no e-invoice (IRN) and no e-way bill code found (grep for einvoice/e-way returned nothing in source).

## Trades, staff, language, AI, plans

### Cited Findings
- 19 shop types: Kirana, BuildingMaterials, Paint, Hardware, Other, WaterSupply, Beauty (salon), Sweets, Toys, Clothes, Electrical, Woodwork, Banquet, Restaurant, Lodge, Medical (batch/expiry, Schedule H1 register), Dairy (fat/SNF milk collection), SalesService (serials, AMC, repairs). Type changes defaults only — [Shops/Shop.cs](backend/src/GroceryKhata.Api/Shops/Shop.cs) lines 108-150
- Trade screens: appointments, salon packages and client cards, stylist pay, bridal, table bookings, rooms/stays, trips, jobs/workshop, AMC, warranty claims, meter readings, prescriptions, pharmacy month — [frontend/src/screens/](frontend/src/screens), [Ledger/](backend/src/GroceryKhata.Api/Ledger)
- Roles: Owner and Staff only; PIN login; team screen; staff sales report — [Identity/IdentityEntities.cs](backend/src/GroceryKhata.Api/Identity/IdentityEntities.cs) line 70, [Identity/Pins.cs](backend/src/GroceryKhata.Api/Identity/Pins.cs)
- Hindi and English (i18n hi.ts, hiMore.ts) — [frontend/src/i18n/](frontend/src/i18n)
- AI (Anthropic Claude) used for bill photos, supplier invoice photos, order reading (WhatsApp/voice), dairy and service assistants, with a per-shop AI budget cap in the database — [Common/AiBudget.cs, ClaudeJson.cs](backend/src/GroceryKhata.Api/Common)
- Plans (Rs): Free (100 customers, no staff, no WhatsApp); Basic Rs 59/month, Rs 499/yr, Rs 1,099/3 yr, Rs 1,699/5 yr (1 staff, 100 WhatsApp/month); Silver Rs 99/month, Rs 999/yr, Rs 2,299/3 yr, Rs 3,499/5 yr (3 staff, 2 owners, 300 WhatsApp, bill photo); Gold (code "pro") Rs 199/month, Rs 1,999/yr, Rs 4,499/3 yr, Rs 6,999/5 yr (all features, 10 staff, 3 owners, 500 WhatsApp). Offer WELCOME299: Basic first year Rs 299 for new shops. Feature keys: reports, store, whatsapp, staff, ai, trade, bill_photo, gst_export — [Billing/Subscriptions.cs](backend/src/GroceryKhata.Api/Billing/Subscriptions.cs) lines 67-75, 370-393
- Razorpay is used for the shop's own subscription payment, not for customer sales — [Billing/RazorpayCheckout.cs](backend/src/GroceryKhata.Api/Billing/RazorpayCheckout.cs)
- Field agents and platform admin for onboarding shops — [Agents/](backend/src/GroceryKhata.Api/Agents)

### Inferences (weak or missing versus Vyapar / myBillBook / Khatabook)
- Missing: e-invoice (IRN/QR), e-way bill, direct GSTR filing JSON, multi-store/branches under one login (each user has one ShopId), desktop app (PWA only), direct thermal/Bluetooth printer and cash-drawer integration, weighing-scale integration, a payment gateway or soundbox for customer payments, granular staff permissions beyond owner/staff, fully automatic WhatsApp reminders (still manual send).
- Strengths rivals often lack: customer-confirmed khata view, consent-logged reminders, AI bill/invoice photo reading, bill-speed timing, many trade-specific modules, Tally export with named ledgers, low price.

### Gaps
- Multi-device sync works through the server and outbox; conflict handling was not reviewed.
- No secrets or settings files were read.
