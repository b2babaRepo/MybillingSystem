# BUSY Magic hands-on log (B2business, FY 26-27, 06-12-2026)

User clicks; Claude reads screenshots. BUSY ignores Claude's software-sent clicks.

## Item Master Listing
- Tabs: All / Active / Inactive (items can be made inactive instead of deleted)
- Columns: Item Name, Alias, Group, Main Unit, Sale Price, Status, Actions
- Search box, ☰ column menu, Email / Print / Download list

## Create Item — top section
- Left: Name*, Alias, Sale Price, Purc. Price, Self-Val, Tax Cat* (dropdown e.g. "GST 5%"), Op. Qty, Op. Value, Item Desc (multi-line)
- Right: Unit* (Pcs.), Group* (General), Print Name (auto-copied from Name), MRP (Main), Min. Sale Price (auto = sale price 26), HSN/SAC + "..." + Validate + Search buttons
- Test data: Tata Salt 1kg, Pcs, General, sale 26, purc 22, MRP 28, GST 5%, HSN 25010020, op qty 50, op value 0.00 (not auto-calculated from qty x purchase price)
- Pricing section (collapsible): Discount details — Sale Disc., Purc. Disc., toggles "Specify Sale Disc. Structure", "Specify Purc. Disc. Structure"; Markup details — Sale Markup, Purc. Markup
- Op. Value field is hidden while Op. Qty = 0; appears when qty entered. Value typed manually (50 qty -> 1,100.00), not auto from purchase price.
- Markup details: Sale Markup, Purc. Markup + toggles "Specify Sale/Purc. Markup Structure" (greyed until markup entered)
- Collapsed "MORE" section at bottom; Save button bottom-right. Form is short by default: batch/serial/barcode/alt unit not shown on main form.
- Disc. structure toggles ON -> show "Sale Structure" / "Purc. Structure" dropdowns (pick a predefined discount structure master)
- MORE section: Tax Inclusive Price toggles (For Sale / For Purc.); Accounts Posting dropdowns (For Sale / For Purc. — which ledger the item posts to); Default: Skip in GST, Don't Maintain Stock (service-like), Critical (level) toggle...
- End of item form: Critical Level toggle + "..." button (opens min/reorder/max level window). Nothing else; no batch/serial/barcode/alt unit/godown/image on default form.
- Toggles are independent; no warning when contradicting ones are on together (Don't Maintain Stock + Op. Qty 50 + Critical Level).
- SAVE TEST: saved with Skip in GST ON + Don't Maintain Stock ON + Op Qty 50 + Critical Level ON + Purc disc structure ON with nothing selected. No validation errors. Popup "Success — Item 'Tata Salt 1kg' saved successfully!" with OK. => BUSY allows contradictory/incomplete settings silently.
- After OK, Create Item form clears and stays open for the next item (rapid entry). Defaults on blank form: Unit/Group/Tax Cat empty ("Select ..."), all prices 0.00, toggles OFF.
- "Confirm Save — Do you want to save?" (No / Yes) popup appears for item 2 (either on Save or on pressing back with unsaved changes). Item 1 saved without this prompt.
- Tax Cat dropdown (default company): <<---None--->>, Exempt, GST 5%, GST 18%, GST 28% (per user). No 0%/3% (gold)/12% seen -> jewellery 3% would need a new tax category. After item 2 saved, blank form again; Tax Cat now defaults to "<<---None--->>".
- Items > Utilities submenu: Create Multiple (Excel), Deactivate Masters, Validate HSN online (greyed), Search HSN/SAC Code (greyed), Query on HSN/SAC Code, Update Item Tax Category/HSN Code (bulk update).
- Listing after 2 items: All (2) / Active (2) / Inactive (0). Rows: Aashirvaad Atta 5kg | General | Kgs. | 260.00 | Active ; Tata Salt 1kg | General | Pcs. | 26.00 | Active. Sorted alphabetically. Actions column: Edit (pencil) + Delete (red bin). Row checkboxes for bulk select. Footer "Total: 2". List shows no stock qty, MRP, GST or HSN columns by default.
## Edit item test (Modify Item)
- Edit opens "Modify Item" (same form). All values reloaded: sale 27 (edited), purc 22, MRP 28, GST 5%, HSN 25010020, Op Qty 50.00, Op Value 1100.00, tax inclusive both ON.
- Accounts Posting now shows "Not Reqd." (blank on create became "Not Reqd." default after save).
- Skip in GST / Don't Maintain Stock now OFF; Critical Level shows OFF (was ON at save, levels never entered -> may have been dropped).
- BUG/UX: Min. Sale Price stayed 26.00 when sale price changed to 27 (no auto update; on create it auto-filled).
## Party: Create Customer
- Party menu: Customers (+), Suppliers (+), Utilities. Separate Create Customer / Create Supplier screens.
- Fields left: GSTIN + Validate (first field), Group* (Sundry Debtors), Alias, Address (multi-line), PIN Code, Country (India), Type of Dealer (Registered), Transport (dropdown), Bill By Bill toggle (ON by default), Credit Days (Sale), Bank Name, A/c No.
- Fields right: Name*, Print Name (auto), Mobile, WhatsApp (separate), Email, State, Station, Filing Freq. (Not Known), Distance + Check Distance (for e-way bill), Credit Days (Purc.), IFSC, SWIFT, Op. Bal. + Dr./Cr. (letter D/C)
- Collapsed sections: REGULATORY, MORE.
- BUG/UX: GSTIN starts "09" (UP) but State shows Delhi — no auto-fill of state from GSTIN code (before Validate) / mismatch not flagged. Credit days was entered in Purc. field for a customer (two credit-days fields confusing). No credit limit on main form.
- REGULATORY: Aadhaar No., TIN, IT PAN (auto-filled AAACS1234F from GSTIN chars 3-12 — good), Ward, CST No., LST No., IE Code (import/export).
- MORE: Default Sale Type toggle, Default Purc. Type toggle, Contact Person, Tel. No., Fax. Save button bottom-right.
- No credit limit field anywhere on customer form (needs Accounts setting enabled first, per docs). Old VAT-era fields (TIN/CST/LST/Fax) still shown.
- Customer save result: not seen (user moved on). Unknown whether GSTIN/state mismatch was checked.
## Inventory menu
- Inventory: Material Out (Issue) +, Material In (Receipt) +, Stock Journal +, Utilities.
## Create Stock Journal
- Header: Series (Main), Vch No. (1, auto), Date (06-12-2026 + calendar)
- Two grids: ITEMS GENERATED (#, item, Qty, Unit, Price, Amount) and ITEMS CONSUMED (same columns). Narration (collapsible). Save.
- Use: manual production/conversion/repacking (e.g. 50kg loose sugar consumed -> 50 x 1kg packs generated), or stock adjustment (only generated = stock add; only consumed = stock reduce/wastage). No godown column shown (multi-godown off).
## Material Issues (list) — Inventory > Material Out (Issue)
- Status tabs: All / Pending / Partially / Cleared / Hold (tracks goods sent out until returned/settled). Search invoices, date range "Last 30 Days", filter, column menu; Email/Print/Download. Columns: Date, Invoice No., Customer/Party Name, Amount, Status, Actions. Footer Total Amount.
- Common list layout across BUSY (same as item list).
## Inventory > Utilities
- Update Billing/Shipping, Update Transport, Update Optional Fields, Op Material Receivable, Op Material Returnable.
- Update Billing/Shipping: Mode "Voucher No. Wise" (filter icon to switch mode, e.g. Date Wise as seen on Sales version). Fields: Vch Type (Mat. Issued to Party), Vch Series (Main), Vch No., Vch Date (DD-MM-YYYY); up/down arrows step through vouchers. Edits billing/shipping party details on a saved voucher without opening the whole voucher.
- Op Material Receivable/Returnable: opening balances of goods lying with others / others' goods lying with us at start of year.
- Update Transport Details: Mode Date Wise; Series <<-ALL->>, From 01-04-2026 To 06-12-2026, Voucher Type (Mat. Issued to Party / Sales etc.). Spreadsheet grid: #, Date, Vch./Bill No, Party Name, Transporter, GR/RR No., GR Date, Vehicle No., Station, PIN Code, E-Way Bill Reqd (scrolls right for more). Save greyed until edits. Bulk-edit many vouchers' transport in one grid.
- Transport grid right side: ... E-Way Bill Reqd., Distance (in KM), Mode of Transport, E-Way Bill No. (last column). Full column set = all e-way bill Part A/B inputs + resulting EWB no.
- Update Voucher Optional Fields: Voucher No. Wise; Vch Type / Series / No. / Date + up/down; "Updation Details-Voucher Optional Fields". Optional fields = shop-defined extra fields on vouchers (e.g. salesman, order ref, delivery date), configured per voucher series; this edits them after save.
- Opening Information (Material Receivable): Party dropdown + up/down. Party list shows only "Busy Infotech Pvt. Ltd." (pre-seeded sample party) and "Cash" -> Sharma General Store NOT in list => the customer was apparently never saved (or not a material party). BUSY seeds a default "Cash" account and a vendor sample party.
## Reports > Dashboard
- Reports menu: Dashboard, Final Results, Account Books, Outstanding, Account Summary, Interest Calculation, Depreciation, Stock Status, Inventory Books, Inventory Summary, MIS, Check List.
- Dashboard (period selector "Current Month"): KPI cards Sales, Purchases, Gross Margin, Cash + Bank (each with sparkline + up arrow; sparklines show decorative trend even at Rs 0); Receipt -> Payment Flow chart (net inflow, in/out); Receivables (Ageing button); Payables (Ageing); Liquidity Coverage chart; Unmoved Items donut = 2 (both test items, no sales). Shows Rs 0 everywhere since no vouchers.
- Note: sparklines drawn with fake trend despite zero data — misleading.
## Reports > Final Results > Balance Sheet
- Final Results submenu: Balance Sheet, Profit & Loss A/C, Trial Balance, Payment & Receipt A/C, Income & Expenditure A/C, Balance Sheet For Non Corporates, P&L For Non Corporates.
- Balance Sheet "At the end of 06-12-2026", range 01 Apr 2026 - 06 Dec 2026, T-format (Liabilities | Assets), columns # / head / sub-amount / Amount (Rs.). Email/Print/Download, column menu, filter. Footer: "Showing 1 of 6 rows", checkbox "Don't refresh report after data modification".
- Data: Stock-in-hand 5,700.00 (= salt 1,100 + atta 4,600 — opening values typed by user, correct). Liabilities: "Profit for the period 5,700.00"; Capital Account blank.
- FINDING: item-master opening stock is shown as PROFIT for the period instead of opening capital — because no opening capital/stock balancing entry. Misleading P&L for a new shop. (Customer Op. Bal 5,000 Dr absent -> confirms customer not saved.)
## Profit & Loss A/c
- "For the period ending 06-12-2026", T-format Debit | Credit. Trading section: Dr Opening Stock (blank!), Purchase, Expenses (Direct/Mfg.), Gross Profit 5,700; Cr Closing Stock 5,700 (Stock 5,700), Sale, Income (Direct/Opr.). Total 5,700 = 5,700. Then P&L section: Gross Profit b/d 5,700 ... 19 rows.
- ROOT CAUSE confirmed: item opening stock appears as CLOSING stock on credit side but Opening Stock on debit side is blank -> Rs 5,700 "gross profit" with zero sales. Item-master opening qty/value not posted as opening stock in P&L.
## Trial Balance
- "As on 01-04-2026" (defaults to FY start, unlike BS/P&L which default to today), "All Accounts". Icons: search, chart, sort/group, date picker, column menu, filter. Empty state: "No data to display — Try adjusting your filters or date range". Footer shortcuts: F3 Search, F5 Summary, F7 Filter; "No entries found".
- Inconsistent default date across reports; TB has no ledger entries (stock is not a ledger) so blank even though BS shows 5,700.
## Payment & Receipt A/c
- Header: Period 01-04-2026 To 30-04-2026 (defaults to FIRST MONTH of FY — third different default), Opening Bal. Rs. 0.00, Closing Bal. Rs. 0.00. Empty "No data to display". Cash-basis summary of all money in/out (used by trusts/NGOs/clubs, like cash book summary).
## Income & Expenditure A/c
- "For the period ending 01-04-2026", range 01 Apr 2026 - 01 Apr 2026 (a ONE-DAY default — fourth different default). T-format: Dr Expenses (Indirect/Admn.) | Cr Income (Indirect); Totals blank. Non-profit equivalent of P&L (only indirect income/expense, no trading).
## Balance Sheet for Non Corporates
- ICAI format for proprietors/partnerships (vertical, schedule-style): columns Particulars | Balance (sortable). Rows: Untagged Liabilities; I. EQUITY/CAPITAL -> 1. Capital/Partner's Fund (a) Proprietor's/Partner's Capital (b) Current Account (Partners) (c) Reserves (d) Drawings; 2. Non Current Liabilities (a) Long Term Borrowings (b) Other LT Liabilities (c) Provisions; 3. Current Liabilities (a) Short Term Borrowings (b) Sundry Creditors (Trade Payables)... 37 rows. "Untagged" = ledgers not mapped to a schedule head.
- Default 01 Apr 2026 one day again; shows no stock value at that date.
- Non-corp BS cont.: 3. Current Liabilities (a) Short Term Borrowings (b) Sundry Creditors (c) Outstanding Expenses (d) Taxes Payable (e) Advance from Customers (f) Other Current Liabilities; TOTAL LIABILITIES; Untagged Assets (red); II. ASSETS -> 1. Non Current Assets (a) Fixed Assets (Tangible & Intangible)...
- Non-corp BS assets: 1. Non Current Assets (a) Fixed Assets (b) Capital WIP (c) LT Investments (d) LT Loans & Advances (e) Other NCA; 2. Current Assets (a) Inventories (Raw material, WIP, Finished goods) (b) Sundry Debtors (c) Cash & Bank (d) Loans & Advances (e) Other Current Assets (Prepaid); TOTAL ASSETS. All balances blank at 01-04-2026 default.
## P&L for Non Corporates (ICAI vertical)
- Default 01 Apr one day. Rows (32): I. Revenue/Income (a) Sales/Services (b) Other Operating Income (c) Other Income (Interest, Rent, Discount); II. Expenses (a) Direct Expenses: Opening Stock, Purchases, Direct Expenses (Wages, Freight, Fuel, Power), Less: Closing Stock; (b) Indirect/Operating Expenses (c) Finance Costs (Interest, Bank Charges) (d) Depreciation ... (continues to profit before/after tax).
- Non-corp P&L cont.: III. Operating Result (Net Profit Before Tax); IV. Exceptional/Extraordinary Items; V. Profit Before Tax; VI. Tax Expense (Income Tax/Provision — optional, many firms show NP before partner appropriation); VII. Profit from Continuing Ops; VIII. Profit from Discontinuing Ops... Explanatory text embedded in rows. Corporate-style headings overkill for small shops.
- Non-corp P&L end: IX. Net Profit (Net Profit/Loss for the Period); X. Appropriations (a) Transfer to Proprietor's/Partner's Capital (b) Partner's Salary, Commission, Interest (c) Profit share as per Partnership Deed; row 32 "Untagged Account Groups/Accounts" (red).
## Account Books
- Submenu: Day Book, Ledger, Cash/Bank Book, Sales Register, Purchase Register, Sales Return Register, Purchase Return Register, Payment Register, ... (more below).
- Clicking Ledger shows a pre-report popup over Day Book: Account Range (One Account / ...), Select Account (Sales), OK. Report asks parameters first (classic BUSY "report setup" dialog). Header "Day Book" stayed behind popup (title doesn't change until OK).
## Cash/Bank Book
- Header: Account (Cash), Opening Bal. Rs. 0.00, Closing Bal. Rs. 0.00; search, chart, sort, date 01 Apr - 01 Apr (one-day default), columns, filter. Empty. F3/F5/F7 shortcuts. Daily cash register: each receipt/payment in cash with running balance.
## Sales Return Register
- Header: Voucher Series All, From 01-04-2026 to 06-12-2026 (registers default to FY-to-date — sensible). Empty. Same toolbar. Registers = list of all vouchers of a type with totals (credit notes here).
- Account Books full list: Day Book, Ledger, Cash/Bank Book, Sales/Purchase/Sales Return/Purchase Return/Payment/Receipt/Journal/Contra/Debit Note/Credit Note Registers, Columnar (submenu). Payment Register empty, same layout.
- Note: separate Debit Note / Credit Note registers in addition to Sales/Purchase Return registers (DN/CN = value-only adjustments like rate difference, discount; returns = goods).
## Stock Status
- Submenu: Stock Status, Stock Status (HSN Code Wise), Stock Status (Tax Rate Wise).
- Header: All Items, As on 01-04-2026 (default FY start). Columns: Item Details, Qty., Unit (sortable). Rows: Aashirvaad Atta 5kg 20.00 Kgs.; Tata Salt 1kg 50.00 Pcs. Total 70.00.
- FINDINGS: (1) Total adds Kgs + Pcs = 70 — meaningless mixed-unit total. (2) No value/rate column by default (value hidden; column menu may add). (3) Atta unit "Kgs." but item is a 5kg bag and stock 20 means 20 bags -> unit confusion (user picked Kgs). (4) Report shows qty correct = opening stock.
- Claude click test: a click expanded the Stock Status menu once, but clicking report links did not navigate — input partially accepted at best.
- Stock Status ☰ "Column Selection" offers only Item Details, Qty., Unit (all ticked). NO value/rate/amount column available in this view -> stock VALUE not shown in Stock Status at all (value only via Balance Sheet / other reports e.g. Inventory Summary).
## Inventory Books > Stock Ledger
- Inventory Books submenu: Stock Ledger, Inventory Registers Standard (>), Inventory Registers Columnar (>), Bill Sundry Ledger.
- Stock Ledger header: Item "Aashirvaad Atta 5kg (Unit: Kgs.)", Opening Bal. 20.00 Kgs., Closing Bal. 20.00 Kgs., Period 01-04-2026 to 01-04-2026 (one-day default). No movements -> "No data to display". Item-wise movement card (in/out/balance per voucher). Qty only in header, no value.
- Inventory Registers Standard: Sales, Purchase, Sales Return, Purchase Return, Material Issue, Material Receipt, Stock Journal Registers (item-qty view of vouchers; Account Books registers = amount view). Inventory Sales Register default 01 Apr one day (Account Books Sales Return Register defaulted FY-to-date) — inconsistent even between twin registers.
## Inventory Register Configuration (Columnar)
- Opening a Columnar register first shows "Inventory Register Configuration": Select the format to configure (Sale/Purchase/Sale Return/Purchase Return/Material Issue/Material Receipt Register); buttons Add Format, Modify Name, Body, Copy From Disk, Copy To Disk, Delete (most greyed until a format exists). Columnar registers need user to design columns first — nothing out of the box. Old-BUSY style UI (underlined hotkey letters A/M/B/C/T/D), list box with Windows-classic highlight.
- Inventory Summary submenu: Monthly Summary, Unmoved Items, Item Critical Level, Stock Ageing FIFO Basis.
## Unmoved Items
- All Items, period 01 Apr - 01 Apr (one day!). Columns Item Details / Qty / Unit; Atta 20 Kgs, Salt 50 Pcs, Total 70 (mixed units again). No value, no "last sold date"/"days unmoved" column. One-day default makes "unmoved" meaningless (everything unmoved in 1 day).
## Stock Ageing Analysis (FIFO)
- All Items, Status as on 01-04-2026. Columns: Item Details, Closing Qty, Unit, buckets (0-30), (31-60), (61-90), (91-120), (121-150), (>=151) Days. Atta 20 / Salt 50 all in 0-30 bucket; totals per bucket (70, 0,...). Good bucket design; qty-only (no value), mixed-unit totals; as-on date defaults to FY start so ageing computed vs 1 Apr not today.
## MIS > Cash Flow
- MIS submenu: Cash Flow, Fund Flow, Profitability Reports (>).
- Cash Flow: "(F.Y. from 01-04-2026)", month-wise rows (only April shown), columns Month, Opening, Inflow, Outflow, Nettflow (typo "NETTFLOW"), Balance; totals 0.00. Only April row though FY runs to Dec today.
- Funds Flow: identical layout to Cash Flow (Month/Opening/Inflow/Outflow/Nettflow/Balance, only April). Menu says "Fund Flow", title "Funds Flow" (naming inconsistency). No filter icon on this one.
- MIS > Profitability Reports: Bill-wise, Party-wise, Item-wise (profit per bill/customer/item = sale - cost).
- Bill-wise Profitability: header Voucher Series All, Average GP Ratio 0.00 %; period 01 Apr one day; empty. Shows avg gross-profit % across bills in header — nice KPI.
- Item-wise Profitability: All Items, Warehouse: All (godown filter present even though multi-godown off), period 01 Apr one day, empty. No avg GP in header here (bill-wise had it).
## Check List > Master Statistics
- Check List submenu: Master Statistics, Voucher Statistics.
- Masters Statistics (count of each master type): Account 82, Account Group 29, Std. Narration -, Item 2, Item Group 1, Unit 8, Unit Conversion 3, Bill Sundry 16, Bill of Material -, Tax Category 10, ST Form 7, Sale Type 20, ...(13 rows) Total 198.
- Shows how much BUSY pre-seeds: 82 accounts, 29 groups, 16 bill sundries (freight/discount/round-off etc.), 10 tax categories (dropdown showed only ~5 GST), 20 sale types (local/central/exempt/export...), 8 units, 3 unit conversions, ST Forms (old CST C/F forms — legacy). Customer count included in 82 accounts? (Sharma not saved).
## Voucher Statistics
- Grid: Voucher Type x Total, April..March month columns. 17 voucher types: Sales, Purchase, Sales Return (Cr. Note), Purchase Return (Dr. Note), Payment, Receipt, Journal, Contra, Dr. Note (w/o Items), Cr. Note (w/o Items), Mat. Issued to Party, Mat. Rcvd. from Party, ... (17 rows). All 0. Confirms value-only DN/CN are separate voucher types "w/o Items". Useful activity heatmap (count of vouchers per month) for audit/usage.
## Query System / More
- Query System: Search Party, Query on Masters.
- More menu: Journal +, Contra +, Debit Note w/o Item +, Credit Note w/o Item +, Data Export Import >, Misc. Data Entry >, Utilities >, Masters >, Barcode Printing, AI Scan.
- Journals list: search journals, Last 30 Days, filter, columns Date, Vch No., Account, Debit (Rs.), Credit (Rs.), Actions; footer Total Debit / Total Credit.
- Notable: AI Scan (scan purchase bill image -> voucher), Barcode Printing, Data Export Import (Excel/Tally).
## Sales > Invoices (list)
- Tabs: All / Pending / Overdue / Cleared / On Acc / Hold (payment status of invoices). Search invoices, Last 30 Days, filter, columns. Columns: Date, Invoice No., Customer/Party Name, Amount, Pending Amount, Due Date, Status, Actions. Footer Total Amount, Total Pending Amount. Email/Print/Download.
- Party > Utilities: Create Multiple (GSTIN) [bulk create parties from GSTIN list], Create Multiple (Excel)...
- Strong: invoice list doubles as receivables tracker (pending amt, due date, overdue tab, "On Acc" = paid on account unallocated).
## Sale Returns (list)
- Tabs: All / New Ref / Adjusted / On Acc / Hold. Columns: Date, Invoice No., Original Invoice No., Customer/Party Name, Amount, Status, Actions. Footer Total Amount.
- Credit note linked to original invoice (Original Invoice No. column — needed for GSTR-1 CDNR). Status: New Ref (credit kept open as new reference), Adjusted (set off against a bill), On Acc.
## Create Invoice (Sales)
- Header: Series (Main), Vch No. "1/2026-27" (auto, FY suffix), Date 06-12-2026 (today).
- Party dropdown defaults to "Busy Infotech Pvt. Ltd." (vendor's sample party pre-selected!) showing Cur. Bal. Rs 0.00 and GSTIN/UIN 07AAACB5022A1ZJ (Delhi). Sale Type dropdown empty (must choose; decides local/central GST).
- Item grid columns: #, Item Name, Qty., Unit, List Price, Discount, Total Discount, Amount. (No HSN/GST/MRP/batch columns visible.)
- Bill Sundry grid "(APPLY TAX F4)": Bill Sundry, Type, @, Amount.
- Tax Summary (collapsible), Narration (collapsible), Grand Total Rs.0.00 card, "Save Invoice" button.
- FINDING: default party = BUSY's own company — risk of billing the wrong party; should default to Cash/walk-in.
## Create Cr. Note (Sales Return)
- Same layout as Create Invoice: Series Main, Vch No 1/2026-27 (own numbering series), Date; Party (blank here, unlike invoice), Sale Type; same item grid; Bill Sundry; Tax Summary; Narration; Grand Total; Save Cr. Note.
- No "Original Invoice No." / "pick from bill" field visible on the main screen, though the list shows Original Invoice No. column (likely asked in popup after party/F-key). Return not forced to link to a bill on screen.
- Invoice with Party = Cash: Cur. Bal 0.00, GSTIN blank. Sale Type dropdown options (first page): Central-18%, Central-40%, Central-5%, Central-Exempt, Central-Item Wise, ... (scrolls; Local-* presumably below). Includes new 40% GST slab (post GST 2.0 reform, Sept 2025) and NO 12%/28% visible in Central list. Sale type is a tax-rate+place combo: "Central-18%" forces 18% IGST on whole bill unless "Item Wise" chosen.
- FINDING: For a Cash (walk-in, same state) sale, list starts with Central (IGST) options — easy to pick wrong; no auto-default to Local-Item Wise.
## GST > Return menu
- Offline/report versions: IFF (Invoice Furnishing Facility), GSTR-1, GSTR-3B, GSTR 6, Refund Statement >, Purchase Register (For Offline Reconciliation).
- eReturn (direct portal filing) versions — all GREYED OUT (not available in this plan/not configured): IFF eReturn, GSTR-1 eReturn, GSTR-3B eReturn, GSTR-6 eReturn, Refund Statement eReturn >, Purchase Register eReturn.
- No GSTR-9/9C, GSTR-4/CMP-08 (composition) visible in this list. GSTR-6 = Input Service Distributor (rare for shops).
- GST menu (more): GST Summaries >, GSTR1 Dashboard (greyed), Download GSTR JSON Data > (greyed), Register >, Audit Reports >, Reconcile Books vs GST Portal Data > (greyed), Reconcile GST Portal Data > (greyed), Other Reconciliation (greyed), GST Ledgers >, Input Tax Credit (ITC) >, RCM & Advance Tax >.
- All portal-connected features (dashboard, JSON download, 2A/2B reconciliation) greyed => need GSP login / higher plan. Offline: summaries, registers, audit reports, GST ledgers, ITC, RCM & advance tax.
## GSTR-1 report
- Period From 01-04-2026 to 01-04-2026 (one-day default — GSTR-1 is monthly, should default to last month).
- Columns: Section Name, No. of Records, Total Invoice Amt., Total Taxable Amt, Total Tax Liability, Total CGST Amt., Total SGST Amt., (IGST, Cess -> scroll).
- Rows = official GSTR-1 tables (42 rows): 4A B2B Regular, 4B B2B Reverse charge, 5A B2CL (Large), 6A Exports (EXPWP, EXPWOP), 6B SEZ (SEZWP, SEZWOP), 6C Deemed Exports, ... (B2CS, CDNR, CDNUR, HSN, docs etc. below).
- Footer: description of selected row ("4A - B2B Regular: Taxable outward supplies made to registered persons (other than reverse charge supplies)"), Alt+N Report Notes, F3/F5/F7. Drill-down per section. Strong: matches portal table numbering exactly with built-in help.
## Form GSTR-3B
- Rendered as old TEXT-MODE report (ASCII lines "====", pipes "|", leading apostrophes on every row) inside the modern grid — 103 rows. Header: GSTIN: (blank — company GSTIN not set!) Legal Name of registered person: B2business.
- 3.1 Details of Outward Supplies...: Nature of Supplies | Txbl. Value | IGST | CGST | State/UT Tax | Cess; rows (a) Outward taxable (other than zero/nil/exempt), (b) zero rated, (c) nil/exempt, (d) inward RCM, (e) Non-GST; Total 0.00. Period 1-4-2026 one day.
- FINDINGS: legacy printout look (apostrophes visible = rendering bug), company GSTIN empty but no warning, truncated labels ("Outward txbl. supplies(other than").
## GST Summaries > GST Summary
- Submenu: GST Summary, Sale Type Summary, Purchase Type Summary. Also GST menu has Utilities.
- GST Summary (period 01-04 one day; 26 rows): Tax Calculation block — Opening Balance, Input GST (taxable+IGST/CGST/SGST/Total), ITC Adjustment (Reversal/Reclaim/Other), RCM Input Adjusted (As Feeded), Output GST, Regular Tax Adjustment (As Feeded), GST Payable. Then "Tax Payable with Payment Details": per IGST/CGST/(SGST/Cess) — Tax Payable, Tax Paid via TDS/TCS, Payment, Bal. Tax Payable, Ledger Bal.
- Footer action: F4 => Post Adjustment/Payment Voucher (create GST set-off / payment entry directly from report). Typo "As Feeded".
- Best "net GST to pay" view in BUSY: output - input - adjustments = payable, then payment status.
## Sale Type Summary
- Empty, 01 Apr one-day default. Sales grouped by Sale Type (Local-5%, Central-18%...).
## GST > Audit Reports
- Tax Audit Report Clause 44, Common Mistakes, Parties with Invalid GSTIN, Invalid Tax Rate in Vouchers, Reconcile Accounts & GST, Change in Item Tax Rates, GST Expense Audit >.
- Common Mistakes opened with no data and no message (no vouchers saved) — can't tell "clean" from "nothing to check".
