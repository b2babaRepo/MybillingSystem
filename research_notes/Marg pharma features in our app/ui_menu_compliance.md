# Marg pharma features in our app: UI and menu, compliance, reports

Repo sources were read directly (paths relative to C:/Users/Ravi Mishra/source/repos/Grocery_app). Marg facts come from our own hands-on trial notes, written 6 Dec 2026: research_notes/Marg ERP workflow and data logic/hands_on_observations.md (cited below as "HO"), reports_analytics_data.md ("RA") and reports/Marg ERP feature review.md ("MR").

## 1. Marg's menu tree and keyboard workflow mapped to our menu and screens

### Takeaway
Marg's speed comes from a few things working together: a set of almost identical voucher screens (Sale, Purchase, S/R and P/R, Expiry Receive/Issue, Challan), each with a party header, then an item grid, then a batch footer and totals; F-keys for the header fields; and a right-hand rail of about 18 quick buttons. Our app already has F-keys in BillScreen and a keyboard item table in CounterScreen. It has no shared voucher component, though: purchase, returns, challans and estimates each live in their own screen. The proposal is one `<VoucherForm kind=...>` component and a six-group menu with a "Quick" rail.

### Cited findings (Marg)
- Top menu: Masters, Transactions, Accounts, Digital, Books, Final Reports, GST, e-Way, Stocks, AI Reports, Daily Reports, Reports, Hot Keys, Links, Exit. (MR §2)
- Right-hand quick buttons: Sale, Purc.Challan, S/R Expiry, P/R Expiry, Receipt, Payment, Cash & Bank Book, Ledger A/c, Outstanding, Stock Status, Stock & Sales Analysis, Re-Order, Sales Book, Dispatch Summary, Bill Tagging, Daily Analysis (MIS), Today's Gross Profit. Shortcut bar: F1 Company, Ctrl+I Item, L Party, U User, F10 Calendar, F11 Printer. (MR §2)
- Transactions menu: Sale, Purchase (Wholesale/Retail × Bill/Challan, Temporary Purchase), Sale Return, Purchase Return, Breakage/Expiry Receive and Issue, GST Inward/Outward, Stock Issue/Receive, Sales Order, Purchase Order. Accounts menu: Voucher Entry (Alt+V), Single Entry (Alt+I), Outstandings (Alt+O). (MR §3)
- Pharmacy Sale Entry: header has Bill No, Date, Patient (F2), Doctor (F1), Address, Reg No. The grid columns are Product/Pack/Batch/Strip/Tab/MRP/Amount. The footer shows item, batch, expiry, stock and challan, then totals. The screen is keyboard-only and the cursor starts on the date. (MR §4, HO)
- Purchase Entry uses the same layout: supplier, Entry No, party bill no/date; grid Product/Pack/Batch/Qty/Free/P.Rate/Disc%/Amount; footer expiry/stock/MRP/sale rate. (HO)
- Item master: F2 new, F3 modify, Del delete, F4 item code, F5 mapping. Multi-select lists use the + - * / keys. (MR §4, HO)
- Weak points: a steep learning curve, cryptic labels, mouse handling that misbehaves (Esc fails, focus jumps), and ads taking about 40% of the screen. (MR §6)

### Cited findings (our app)
- Sidebar groups in frontend/src/App.tsx (lines 337-400):
  - sell: Bill, Jewellery, Counter, Find bill, Exchange slips, Vouchers, Estimates, Sale orders, Holds, Shifts, Tills, Day book, Offers
  - people: Dues, Receipts, Reminders, WA inbox, Disputes
  - buy (owner only): Suppliers, Purchase uploads, Reorder, Orders placed, Goods to come, Goods in, Godowns, Lots, Received by supplier
  - money: Cashbook, Cash ledger, Bankbook, Loans, Cheques, Expenses
  - stock: Stocktake, Stock statement, Stock health, and for medical shops Medicine stock (batches), H1 register, Refills, Returns, Pharmacy month
  - reports: Reports, Sales-by, P&L, Balance sheet, TB, GST, GST annual
  - Bottom tabs: Home, Khata, Bill, Orders, Items.
- BillScreen.tsx (lines 720-838) already maps F2 search, F3 customer, F4 paid, F6 all on khata, F7 hold/new bill, F8 remove last, F9 bill discount, Ctrl+Enter save, Ctrl+P print, `2*` quantity, Esc, and `?` for a key list.
- CounterScreen.tsx (388 lines) handles Enter, Arrow and Escape keys in the item search/table. The Midnight/Daylight designs are in design-canvas/futuristic-sale-bill/project (Main, Daylight, Touch .dc.html) with screenshots in design-canvas/futuristic-sale-bill/screens.

### Inferences (proposal)
- **Shared `VoucherForm`** with `kind` = sale | purchase | sale-return | purchase-return | expiry-in | expiry-out (to stockist) | challan-in | challan-out | estimate | sale-order | PO. It has three zones:
  - Header: party picker. F3 for party. For pharmacy sales, also F1 Doctor and F2 Patient (Marg's keys), but our F2 already means search, so map Doctor and Patient to Alt+D and Alt+P, or rebind F2 only in pharmacy mode.
  - Item grid: the CounterScreen table, with columns driven by `kind` and trade (Free, P.Rate and Disc% for purchase; Batch, Exp and Strip/Tab for pharmacy).
  - Footer: batch/expiry/stock/MRP for the focused row, plus totals.
  - A batch popup opens on Enter for batch-tracked items: the FEFO-sorted list, with expired batches greyed out and blocked on sale but allowed on expiry-out.
  - Convert actions: estimate to bill, challan to bill, order to bill, PO to goods-in. These match Marg's "Challan → Bill".
- **Keys:** keep our existing F2/F3/F4/F6-F9. Add Alt+S Sale, Alt+P Purchase, Alt+R Return, Alt+E Expiry return, Alt+C Challan (or a Ctrl+K command palette as the modern stand-in for Marg's hot keys), and F10 for the date field. A visible key strip at the bottom replaces Marg's hidden hot keys.
- **Menu layout (modern Marg):** keep our 6 groups, but rename and regroup them to match Marg's mental model:
  - Sell: Sale, Sale return, Challan, Estimate/Order, Find bill
  - Buy: Purchase, Purchase return, Expiry return to stockist, PO, Goods in
  - Stock: Batches, Near-expiry, Re-order/shortage, Stocktake
  - Money: Receipt, Payment, Cash/Bank, Outstanding
  - Registers (pharmacy): H1, Schedule X, Narcotic, Prescriptions
  - Reports
  - Add a collapsible right "Quick" rail on desktop, like Marg's buttons: Sale, Purchase, S/R Expiry, P/R Expiry, Receipt, Payment, Outstanding, Stock, Re-order, Today's GP.
- **Avoid:** ads, cryptic abbreviations, keyboard-only flows. Every key must also have a tap target (MR §6).

### Gaps
- Not checked: whether the CounterScreen table already supports batch selection, and whether the purchase/return screens share any components. Only the menus and key handlers were read.

## 2. Pharmacy compliance (India) and what we already have

### Takeaway
The main Drugs Rules 1945 retail obligations are mostly covered already. We have the drug schedule on each product (G/H/H1/X), prescription capture with a doctor address check for H1/X, the H1 register screen, prescription photos, the licence profile (Form 20/21, pharmacist reg no), and batch/expiry stock. The missing pieces:
- the licence number printed on bills (the code comment says "Shown on bills later")
- a Schedule X register (bound, page-per-drug format)
- the pharmacist and serial fields on the prescription register
- a narcotic (NDPS) register
- purchase-side supplier licence numbers
- a formal "expiry return to stockist" voucher
- watching the draft CCTV rule

### Cited findings (law)
- Rule 65(3): each prescription supply entry records the serial no., date, prescriber name/address, patient name/address, drug and quantity, and the pharmacist's signature. For Schedule C/H/H1 it also records the manufacturer, batch and expiry. A cash/credit memo can replace the register for original-pack supplies, and the prescription must carry the register serial number. — [Rule 65, Indian Kanoon](https://indiankanoon.org/doc/147665881/)
- A retail memo for sales without a prescription carries the dealer's name, address and sale licence number, the memo serial number, and the drug and quantity. — [Rule 65](https://indiankanoon.org/doc/147665881/)
- For Schedule H/H1/X prescriptions, the seller's name/address and the dispensing date go on the prescription. — [Rule 65](https://indiankanoon.org/doc/147665881/)
- H1 register: prescriber name/address, patient name, drug and quantity, kept 3 years. — [Rule 65](https://indiankanoon.org/doc/147665881/); [CDSCO Drugs Rules page](https://cdsco.gov.in/opencms/en/Acts-and-rules/Drugs-Rules/)
- Schedule X:
  - Register: bound and page-numbered, a separate page per drug. It records the date, quantity received, supplier name/address/licence no., drug, quantity supplied, manufacturer, batch, patient name/address, prescription ref no., purchase bill no./date, and a signature.
  - Prescriptions: issued in duplicate, one copy kept 2 years.
  - Storage: under lock and key.
  — [Rule 65(21)](https://indiankanoon.org/doc/147665881/)
- Other registers: at least 2 years from the last entry. Purchase records hold the date, seller name/address/licence no., drug, quantity, batch and manufacturer, with serially numbered bills. — [Rule 65](https://indiankanoon.org/doc/147665881/)
- Schedule H/X prescriptions may not be dispensed more than once unless the doctor says so on the prescription. — [Telangana Pharmacy Council guidelines](https://pharmacycouncil.telangana.gov.in/pdf/Regulations/Guidelines.pdf)
- Draft notification of 8 Sep 2026: mandatory CCTV at premises supplying prescription drugs (not wholesalers), recordings kept at least 3 months. It is a draft, open for objections. — [GKToday](https://www.gktoday.in/health-ministry-proposes-amendments-to-drugs-rules-1945-for-schedule-h-h1-and-x-drugs/)
- NDPS essential narcotic drugs:
  - Form 3H storage register (kept 2 years after the last entry), Form 3E patient record, Form 3D daily accounts.
  - Pages serially numbered, a separate record per drug.
  - These rules mainly target practitioners and institutions.
  — [NHSRC attachment: H1 register and NDPS forms](https://www.nhsrcindia.org/sites/default/files/2021-07/Attachment%20A%2C%20Schedule%20H1%20register%20and%20NDPS%20Forms.pdf); [TMC forms for ENDs](https://tmc.gov.in/ncg-old/images/Forms_and_Official_Documents_Relevant_to_ENDs.pdf)
- Marg itself has: a ledger flag "Narco/Sch-H Item Billing", party D.L. No + expiry, patient (F2) and doctor (F1) on the sale, "Pending prescription" in Daily Working, and Breakage/Expiry Receive/Issue vouchers. (HO; MR §3)

### Cited findings (our app)
- backend/src/GroceryKhata.Api/Catalogue/Product.cs: `enum DrugSchedule { G, H, H1, X ... }`, with comments on the H1 3-year and X 2-year retention.
- backend/src/GroceryKhata.Api/Ledger/Prescriptions.cs:
  - `Check()` requires a prescription when the bill has H/H1/X items, and a doctor address for H1/X.
  - It stores one prescription photo per bill.
  - It serves the H1 register query.
- frontend/src/screens/H1RegisterScreen.tsx: printable register with fields soldAt, billNo, patient name/address, doctor name/address/reg no, medicine, qty, batch, cancelled.
- backend/src/GroceryKhata.Api/Shops/PharmacyProfile.cs: Form 20/21 licence nos, issue date with a 5-year retention-fee reminder, pharmacist name/reg no, GSTIN, FSSAI. Its comment says "Shown on bills later", so the licence is not yet printed on bills.
- Also present: MedicineStockScreen (expired/expiring batches, value), PharmacyAssistScreens (prescription photo, refills), PharmacyMonthScreen (expiry loss, expired on shelf), and the /medical/returns route.
- No match for "narcotic" or "Schedule X register" anywhere in the backend.

### Inferences (build list, priority)
1. **P0:** print the DL no. (Form 20/21), pharmacist name and GSTIN on every pharmacy bill. The data already exists, so this is cheap. Add manufacturer, batch and expiry per line on bills with H/H1 items (Rule 65(3)).
2. **P0:** a Schedule X register screen in the bound format (page per drug, running balance, supplier licence, purchase bill ref). Also require a duplicate-prescription photo and a "kept until" date of 2 years.
3. **P1:** supplier DL no. + expiry on the party master, captured on purchase. Warn when the licence is missing or expired (as Marg does).
4. **P1:** a Prescription register export, the H/C register with a serial no. and pharmacist. Block repeat dispensing of H/X against the same prescription unless the doctor marked repeats.
5. **P1:** an "Expiry return to stockist" voucher kind (Marg P/R Expiry) built on the shared VoucherForm. It pulls near-expiry batches by supplier, prints a debit note and tracks the credit. Pair it with S/R Expiry (customer returns).
6. **P2:** a narcotic/NDPS register modelled on Form 3H/3E, for shops that stock ENDs, plus a lock-and-key reminder flag on X/NDPS items.
7. **P2:** a CCTV checklist item if the 8 Sep 2026 draft becomes final.

### Gaps
- The official consolidated Rule 65 text was not fetched from cdsco.gov.in (the PDF link appeared in search). Rule wording comes from Indian Kanoon, which may predate later amendments.
- Not found: a statutory rule requiring expiry returns to the stockist. That is trade practice (and Marg's flow), not law. Not verified: the rule that expired drugs must be segregated and labelled "not for sale".
- Not found: a retail-chemist-specific NDPS register or retention period under the central rules. State NDPS rules vary.
- Not checked: whether the Schedule X items appear in the H1 register query (it filters H1 only).

## 3. Marg reports worth copying

### Takeaway
Copy these: Stock & Sales Analysis (opening/purchase/sale/closing, batch-wise), Near-expiry and Expiry month-wise, Minimum level/Re-order (sale × N formula), Sale/Purchase books (registers), Today's Gross Profit, Daily MIS, Pending prescription, Bills not printed, and the GSTR-1/3B/2B reconciliation. We already have stock statement, stock health, reorder, GST, GST annual, day book, P&L and the pharmacy month report.

### Cited findings
- Stock & Sales Analysis: detail/summary/value, batch-wise and unit-wise views, a reorder formula of sale × N, an average rate basis, and XLS/email export. — (HO); [Marg care: batch-wise](https://care.margcompusoft.com/margerp/daily-working/184846/1/how-to-view-batch-wise-stock-and-sales-analysis-report-in-marg-erp-software)
- Near-expiry (from-to dates + stock status) — [Marg care](https://care.margcompusoft.com/margerp/inventory-reports/30305/1/how-to-view-near-expiry-report-in-marg-software). Minimum level stock — [Marg care](https://care.margcompusoft.com/margerp/minimum-level-stock/1847/1/how-to-view-minimum-level-stock-report-in-marg-erp-software). Stock Life Statement (supplier filter) — [Marg care](https://care.margcompusoft.com/margerp/stock-life-statement/94483/1/How-to-view-supplier-wise). (RA)
- Today's Gross Profit; GP by party/company/supplier; ABC analysis. — (RA, Marg care links therein)
- Stocks menu: Dump, Hold/Ban stock, valuation, Min/Max, Expiry/Near-expiry. Daily Working: Pending prescription, Bills not printed, Pending challans, Rate comparison. GST menu: GSTR-1, 2A/2B recon, 3B, 9, e-Invoice. Masters: Shortage Report. (MR §3)

### Inferences
- **Priority:** (1) near-expiry by supplier, feeding the return voucher; (2) a shortage/re-order report driven by sale velocity (extend /reorder with Marg's sale × N days and min/max); (3) Sale and Purchase registers with HSN/GST columns for the CA; (4) batch-wise Stock & Sales Analysis; (5) Today's GP card on Home; (6) GSTR-2B reconciliation; (7) pending prescriptions and unprinted/edited bills as an audit list.

### Gaps
- Not compared column by column against our existing report screens (ReportsScreen, StockStatement, GstExport were not opened).
