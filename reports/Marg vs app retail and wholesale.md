# Marg vs Apna Kaarobar: retail and wholesale

**Short answer.** For a retail counter, Apna Kaarobar is close to Marg. It has a keyboard-driven bill counter with Sale, Purchase, Sale return and Purchase return tabs, batch and expiry picking, free quantity, discount %, place of supply, and a Marg-style item panel. For a wholesale trader it falls behind. There is no trade discount column separate from discount %, no salesman or route on the bill, no quantity-slab schemes (buy 10 get 1) set up on the item, and no clear non-GST "bill of supply" switch on the counter. E-invoice (IRN) support is thin.

**How good is the evidence?** Treat it with care:
- **Marg: partly tested hands-on.** See "Marg hands-on" below. A garment test company and one item were created, and the sale screen was inspected. Rows not covered there come from Marg's standard screens.
- **The app was partly walked in the browser** (http://localhost:5173, already signed in to the existing test shop "Mishra Medical Store (test)"). I opened the menu, the bill counter (Sale tab, one test line added and then removed, nothing saved) and the Purchase tab. No new retail or wholesale shop was made, and no bill was saved. Everything else is from code search in `backend/src` and `frontend/src`.

## What was tried

| App | Tried | Result |
|---|---|---|
| Marg | `request_access(["Marg ERP"])` | Not found. Nothing seen on screen |
| App | Menu list | 60+ screens: Bill counter, Estimates, Sale orders, Suppliers, Goods to come, Godowns, Stock statement, Stock by batch and expiry, GST, GSTR-9, P&L, Balance sheet, Trial balance, Day book, Change prices, Discounts |
| App | Bill counter → Sale, added "Calpol 500" | Line columns: Item, Batch (auto, oldest expiry first), Qty (accepts "2+4"), Free, Rate, Disc %, GST, Amount. The side panel showed batch, expiry, stock, MRP, sale rate, cost, margin, company, salt, HSN·GST, pack, rack. Totals showed taxable value, CGST, SGST and total. Header had Customer, GSTIN, place of supply and "They owe you". A "Local GST / Goods go to (state)" picker switched to IGST. Keys: F2 new, F3 park, F4 customer, F6 rate %, F7 repeat, F8 batch, F9 remove last, F10 pay in parts, F12 save & print |
| App | Bill counter → Purchase | Opened the Suppliers screen with Supplier, GSTIN, place of supply, "You owe them", ageing 0–15/16–30/30+, company schemes (rebates), upload purchase bills, what to order, orders placed, goods to come |

## Gap table: retail

| Screen / field | Marg has | App has | Gap | Priority |
|---|---|---|---|---|
| Item master: HSN, GST %, MRP, units, pack | HSN, tax category, MRP, unit + alternate unit with conversion, box/strip pack, rack, company, salt | HSN·GST, MRP per batch, pack "15 per strip", rack, company, salt (seen on counter) | Alternate unit sale (box vs piece at different rates) not confirmed in UI | P2 |
| Item batches | Batch, expiry, MRP, rates per batch | Batch, expiry, MRP, cost, sale rates A/B/C per batch (commit 61faaec). Auto picks oldest expiry first, F8 to change | Parity | — |
| Sale bill (GST) | Retail invoice with CGST/SGST/IGST, F-key flow | Counter seen live: CGST/SGST split, state picker for IGST, park, pay in parts | Parity | — |
| Non-GST / estimate bill | Estimate / "bill of supply" series that does not post GST | Separate **Estimates** screen (`Ledger/Estimates.cs`). No switch on the counter to make the same bill non-GST | Counter has no non-GST/estimate toggle, so the cashier has to leave the counter | **P1** |
| Free quantity | Free qty column | Free column on the line (seen) | Parity | — |
| Sale return | Return against bill or without bill, credit note | Sale return tab, "Return without bill", credit notes (`CreditNotes.cs`) | Parity | — |
| Stock reports | Stock status, batch-wise, expiry, fast/slow moving | Stock statement, Stock health, Stock by batch and expiry, What to order | Parity on what is seen. Slow-moving report not confirmed | P3 |
| GST returns | GSTR-1, GSTR-3B views, JSON export | GST screen + GST export (`GstExport.cs`, GSTR-1/3B code found), GSTR-9 | Not opened live, so whether the 3B tables match the portal is unconfirmed | P2 (verify) |

## Gap table: wholesale

| Screen / field | Marg has | App has | Gap | Priority |
|---|---|---|---|---|
| Rate lists per party | Rate A/B/C (and party-wise rates), set on the party | Sale rates A/B/C per batch, and rate B/C customers billed at their rate (commit 61faaec) | Party-specific rate per item (special price for one dealer) not found | P2 |
| Trade discount + cash discount | Separate trade disc % on line and cash disc % on bill | Only Disc % on the line (seen). No `TradeDiscount` or `CashDiscount` in code | No second discount layer. Wholesale bills print both | **P0** |
| Schemes on items | Quantity schemes (10+1, slab) applied on billing automatically | Manual Free column. "Company schemes (rebates)" are supplier-side brand targets (`BrandSchemes.cs`), not sale schemes | No auto sale scheme by quantity | **P1** |
| B2B GST bill | Party GSTIN, place of supply, IGST, B2B in GSTR-1 | GSTIN and place of supply on the header (seen). Reverse charge in code | Parity, but GSTIN checksum/validation not checked | P2 |
| E-way bill | E-way bill generation/JSON | `EwayBillNo` stored on goods tracking only (`GoodsTracking.cs:56`) | No e-way bill JSON from a sale bill | **P1** |
| E-invoice (IRN, QR) | E-invoice via GSP | Few IRN references; no live check | No e-invoice for turnover above the threshold | **P1** |
| Salesman / route / beat | Salesman, route, area on the bill and reports | No `Salesman` in code (staff sales screen exists for retail staff) | No order-booking salesman or route-wise outstanding | P1 |
| Credit limit / days | Credit limit and days on party, block on exceed | Credit limit present in code | Block on exceed not checked live | P2 (verify) |
| Sale orders → bill | Order → challan → bill | Sale orders, Promised stock screens | Delivery challan step not seen | P2 |
| Purchase entry | Supplier bill with free qty, scheme, disc, batch, MRP, rates A/B/C | Prefill from last supplier bill, upload purchase bills, free qty, batch rates | Parity on what is seen; full purchase form not opened | P3 |
| Purchase return / debit note | Debit note with GST | Purchase return tab, credit notes waiting (₹40.62 seen) | Parity | — |
| Party outstanding / ageing | Bill-by-bill ageing | Supplier ageing seen; customer dues screen | Parity | — |
| TCS / cess | TCS on sale, cess | Few references | Cess on items (tobacco, aerated drinks) not confirmed | P2 |

## Marg hands-on (added later, 7 Dec 2026)

After a first attempt that could not find Marg, access worked when requested as `margwin.exe`. The user typed the Marg password themselves. A new test company, **TEST CLOTHES SHOP (TCLOTECLSH)**, was created with dummy data: business type **GARMENT [SIZE WISE]**, working style "Secondary (Batch/Mrp/Size/Serial/etc)", state 08-Rajasthan, dummy GSTIN, FY 2026-27, and no company password. The OWBUSY and SRKS companies were not changed. A maintenance menu for OWBUSY opened once by mistake and was closed with Esc without choosing anything. This is the **Marg ERP AI+ Silver trial**, which shows "Limit upto 7 days" for vouchers.

**Company creation fields seen:** company name, address (3 lines), phone, branch code, fax, website, e-mail, country, state, business type (Pharmacy, Pharma distribution, Supermarket/Grocery, FMCG distributor (MRP wise), Garment (size wise), Jewellery, Mandi, Mobile (serial wise), and more), working style, GSTIN, VAT, D.L. no., Mfg. lic., food lic. (each with an expiry date), date type, selection, company Registered/Composition, valuation (Last Purchase), tax structure (Product wise), financial year, data directory, password.

**New product screen fields seen (one item created: TEST COTTON KURTA, MRP 999, P.Rate 600, Rate-A 899, Rate-B 850, Rate-C 800, GST 5%):** status, type, item, packing, unit, decimal, colour type, store, item type, group, HSN/SAC, local and central taxable, SGST/CGST/IGST %, M.R.P., P.Rate, Cost, **Rate-A / Rate-B / Rate-C**, **Conv.Box / Conv.Cas**, negative stock, minimum and maximum qty, reorder qty and days, **volume discount**, **on qty**, discount Applicable, **on quantity**, **item discount**, **special disc.**, **maximum discount %**, **purc. disc.**, **free scheme <B> (0+0)**, **valid from (Full Scheme)**, disc. less, **minimum margin %**, F6/rate±, Mfr.
- Marg only allows tax splits that add up to 0/5/12/18/28, and on save it **checks the item tax against the HSN master tax** ("TAX ERROR: Item Tax 2.5+2.5, HSN/SAC Tax 0+0").
- After that it asks for a **Default Size list ("eg A;B;C;D")**. S;M;L;XL was entered.
- The item list footer shows PurRate, Cost, Margin %, W/o Deal, MRP, Rate-A, Tax, F.Rate (rate with tax), Deal, Scheme, P.Sch, Group, HSN, Conv, Box.

**Sale entry screen (opened, nothing saved):** header has Party name, Bill, Date, Mobile [F1], Name, Address, Remark. Line columns are Product, Pack, Qty, Free, M.R.P., Dis1%, Tax, Amount. The footer panel shows Item, **Size**, M.R.P., Stock, **Chall.** (challan) no. and date. Totals show Value of goods, Discount, GST. The main menu also has Purc Challan, S/R and P/R Expiry, Dispatch Summary, Bill Tagging, Re-Order, and reports such as "Wholesale: Bill", "Wholesale: D/Note", "Retail: C/Note", "Bill Value wise Schemes" and GSTR 3B.

**Not done yet in Marg:** purchase, saved sale bills (retail, wholesale, GST, non-GST), returns, and the GSTR-1/3B views. Each field moves one Enter at a time, so a full data load is slow. The trial's 7-day voucher limit also applies.

**What this changes in the gap table:** Marg's item master holds the wholesale levers directly: Rate A/B/C, box/case conversion, volume and quantity discounts, special and maximum discount, a free scheme with a start date, and minimum margin. That confirms the P0/P1 rows for trade discount and quantity schemes. The **HSN-vs-item tax check** is a new gap: the app has no check that an item's GST matches its HSN (P1). Marg's **minimum margin % and maximum discount % per item** are another new gap (P2); the app only shows a below-cost alert.


**Second pass (same evening): purchase and retail sale saved in Marg**
- **Supplier ledger** (TEST FABRIC SUPPLIER, dummy GSTIN). Marg validates the GSTIN checksum ("Not a valid GSTIN ... Allow?") and fills in the PAN from the GSTIN. It has "Hold payment ...% if GSTR1 not upload", bill-by-bill balancing, and a second page of wholesale terms: item discount % A/B/C, collection discount %, minimum margin %, free scheme and its limit, transport/delivery, credit days with 24% interest, a sales-rate basis (MRP/Rate A...), credit limit by ₹/bills/days, Rate ±% and type, collection weekdays, payment limit. The party menu adds Group discount, **Special rates**, Copy dealings, **Auto credit limit**, GSTN verification, Attach documents.
- **Purchase → Wholesale: Bill** (P000001, ₹7,560). The Purchase menu splits Wholesale/Retail × Bill/Challan. Picking the kurta opened a **size grid (Stock / Qty per size)**: 4 L, 4 M, 2 S, 2 XL entered once became four lines. A **Size detail window** per size shows MRP, **Rate A to I**, S.Deal and an old-vs-new margin table. On save Marg offers Save / Tax summary / Check rates / Multi checking, asks for the **supplier's bill value to cross-check**, then shows bill levies with **landed cost**. Print options afterwards: GRN, Estimate, **Labels, Barcode**, Code list.
- **Sale → Bill (retail, CASH)** A000001: the same size grid shows live stock per size. The rate column is **RATE-A, before tax** (2 × 899 + 5% = ₹1,887.92, rounded to ₹1,888). Mode-of-payment screen: Cash / Credit card / MargPay. Print options: **Invoice or Estimate of the same bill**, Bank letter, Packing slip, Cover note, Label, Barcode. Sale menu also has Challan, **Counter Sale (multi-customer queue)**, Promised order, Hold items, **Live credit limits**, **Missed opportunities**.
- Transactions menu also lists Scrap, Replacement issue/receive, Stock issue/receive, **Price difference sale/purchase** notes, Quotation, Sales/Purchase order, Delivery and Dispatch management.

**Extra gaps for the app from this pass:** size-grid purchase and sale entry (**P0** for clothes, P2 for others); supplier bill-value cross-check on purchase save (P1); GSTIN check at the moment of entry plus PAN fill (P2: the app already flags invalid buyer GSTINs on its GST screen, but only after the bill is made); per-party special rates and credit limit by bills/days (P1); landed-cost field on purchase (P2, the app has a landed-cost report to check); print labels/barcodes straight from a purchase (P2); price-difference notes (P2); missed-opportunity log (P3).


**Third pass (8 Dec 2026): wholesale, return, stock, GST**
- **Wholesale B2B sale A000002, ₹6,608.39, on credit** to a dummy Delhi buyer (GSTIN 07…). From the GSTIN, Marg set the state to 07-Delhi and the GST heading to Central by itself, and the bill used **IGST ₹314.69**. The party's **Item discount % A = 10** was applied **automatically on every line** (Dis1% 10). The rate came from the party's "Sales rate" (MRP). The debtor ledger also has **M.R., Delivery man, Area, Route** fields. The party-history panel shows annual and monthly sales, balance, last sale, PDC and collection days.
- **Sale return CN00001, ₹944.06 (IGST ₹44.96).** The return asks for size selection, return of bill(s) (one or several), date, amount, **reason**, last bill and calculation type. It reuses the size grid, keeps the original 10% discount, and shows a per-item return ratio ("Sale:7 S/R:0 … Net:7 [100%]"). It warns "Allow without Bill No.?" when no bill is linked. On save it asks **Save in: Bill/CR/DR note · Others · Challan · Personal [No A/C post]**.
- **Non-GST / estimate in Marg:** there is no separate non-GST bill screen. The shop either prints the bill as an **Estimate (Estm.)** or saves it as **"Personal [No A/C post]"**, which keeps it out of the accounts. The app has a separate Estimates screen and no counter switch, so this confirms the P1 row.
- **Stock status:** closing stock is 4 pieces, with a size detail of **L 1, M 1, S 0, XL 2**, which matches every entry above. Options: Register, Size Detail, Search, Store (F9), Shortage, Ageing (Ctrl+F1).
- **GST reports:** GSTR 3B and "GST Register & Returns" both asked to **download gstfiles.zip** first. That was declined because downloads are not allowed here, so Marg's GST views were **not seen**.
- **Purchase return** was not done in Marg.
- **Privacy note:** once, a clipboard paste put the word "password" into a ledger name field. It was cleared at once and never saved. Later text was typed in short pieces so the clipboard was not used.

**App hands-on (8 Dec):**
- Quick **Add item** form: name, unit (22 units), selling price, buying cost, category, service flag, opening stock, low-stock warning, GST rate (0/5/18/40), HSN. There is no MRP, Rate B/C, size/colour, discount, scheme or minimum margin in this form. Those live elsewhere (batches) or not at all.
- **GST screen:** GST collected vs input credit, GST to pay and its due date, GSTR-1 and 3B countdowns, a **"1 bill has a buyer GSTIN that is not valid · Fix"** warning, a GSTR-3B working table (CGST/SGST/IGST, credit notes, carry-forward), sales and purchase registers as CSV, Tally files for the CA, **GSTR-1 JSON**, and **GSTR-2B JSON matching**. **The app is ahead of the Marg trial here.**

**Final gap list added by the hands-on passes (app side):**
| Area | Marg (seen) | App | Gap | Priority |
|---|---|---|---|---|
| Size-wise entry | Size grid on purchase, sale and return, expanded into one line per size, with stock per size | One product per size | No grid | **P0** (clothes) |
| Party default discount | Item disc % A/B/C on the party, applied automatically | Rate B/C customers only | No per-party default % | **P0** (wholesale) |
| Party terms | Credit limit by ₹/bills/days, collection days, interest %, special rates, route/area/delivery man | Credit limit; no route/salesman | Route, salesman, special rates | P1 |
| Return reason and linking | Reason, multi-bill link, warning when no bill is linked | Return against a bill; "Return without bill" | Reason field and multi-bill return | P2 |
| Off-books entry | "Personal [No A/C post]" save, Estimate print of any bill | Separate Estimates | Print any bill as an estimate | P1 |
| Supplier bill cross-check | Asks for the supplier's bill value on save | Not seen | Add it | P1 |
| Item master depth | Rate A to I, min margin, max discount, free scheme, volume discount | Price, cost, GST, HSN (quick form) | Add wholesale fields | P1 |
| HSN↔GST check | Blocks a mismatch on item save | None seen | Add it | P1 |
| GST returns | Needs a gstfiles.zip download in the trial | GSTR-3B working, GSTR-1 JSON, 2B match | **App ahead** | — |

## Build order

0. **P0 Size grid for clothes** (purchase/sale/return), and **per-party default discount % applied automatically** (from the hands-on passes).
1. **P0 Trade discount + cash discount** on the sale line and the bill, printed on the invoice and placed before GST in the taxable value.
2. **P1 Quantity-slab sale schemes** on the item (buy N get M free, or % above slab), applied on the counter automatically into the Free column.
3. **P1 Non-GST / estimate switch on the counter**, posting to the Estimates series with no tax.
4. **P1 E-way bill JSON and e-invoice (IRN/QR)** from a saved B2B sale.
5. **P1 Salesman / route** on the sale bill, with route-wise sales and dues reports.
6. **P2** Party-specific item rates, alternate unit selling, delivery challan, cess, credit-limit block (verify), GSTR-3B check against the portal.

## Non-GST bill and purchase return (8 Dec 2026)

### Non-GST bill / estimate

| Step | Marg (TEST CLOTHES SHOP) | App (localhost, test shop) |
|---|---|---|
| Where | Transactions → Quotation → New/Modify. No separate "bill of supply" entry was found in the sale menu. | Bill screen → add items → "Save as estimate". Estimates screen lists them. |
| Header | Party, Chal no. (OT000001), Mobile, Name, Address, Remark; then a popup for party order no, order date, delivery date. | Customer (or walk-in name). Valid-till date set on save. |
| Lines | Like a sale: item, size, qty, Rate-A, Disc%, tax. The item's 5% GST comes in by itself. | Same item lines as a bill. |
| Tax 0 | Setting the line tax to 0 sent the cursor back to Disc%. The line could not be committed, so the quotation was **not saved**. | Estimate prints "This is an estimate, not a tax invoice". |
| Stock / ledger | Quotation: none. Other non-GST routes: print any bill as "Estm.", or save a bill as "Personal [No A/C post]" (seen on CN00001). | "Takes no stock and puts nothing on the khata." Rate locked till valid-till; "Make the bill" turns it into a bill. |
| Extras | Order and delivery dates. | Status (open/expired/billed/cancelled), print and WhatsApp share, paint quotation by wall area. |

App was checked on the screen and in its screen text; no estimate was saved in the app.

**Marg "Estm." print, tried on A000001 (8 Dec):** Transactions → Sale → Modify Bill → No. A000001, For = **Print**. The bill opens read-only with a PRINTING bar: Invoice, **Estm.**, Bank Letter, Packing Slip, Cover Note, Label, Barcode. Picking Estm. asks "PRINT-GUI-NT COPIES 1,2,3,+,E,P,F" (number of copies, F = file, O = PDF/Excel, + = save in pending printing). Every choice tried (P, and E) went to the PC's default printer, Microsoft Print to PDF, which opened a "save as PDF" box. I cancelled each time because saving files wasn't allowed, so **the estimate layout (heading, tax lines, totals) was not seen**. Facts that do hold:
- "Estm." is only a print layout of a bill that is already saved. A000001 stays a GST bill: SGST 44.96 + CGST 44.96, ₹1,888, stock reduced and cash ledger debited. Printing it as Estm. changes neither stock nor ledger.
- There is no on-screen preview on this PC unless a real printer is set or the PDF is saved. Next step if wanted: let the user save one PDF and read it.

Gaps:
- **P1** A true non-GST counter bill (bill of supply / cash memo that takes stock and posts to khata but shows no GST). The app has a "Bill of supply" print title for composition shops, but there is no per-bill switch. Marg covers this only through "Estm." print or "Personal" save.
- **P3** Party order no and delivery date on the estimate (Marg has them).

### Purchase return (against P000001)

| Step | Marg: DN00001 saved | App |
|---|---|---|
| Where | Transactions → Purchase Return → Wholesale/Retail × D/Note or Challan; also Quick Issue. | Bill counter → Purchase return tab (Alt+Shift+4); search the supplier bill and it opens the return form. |
| Header | Save group wise, Size selection, Return of bills (multiple) / Return of bill, Date, Amount, **Reason** (typed "DAMAGE"), last bill no/date/amount, Calculation type. | Supplier, original bill, date. |
| Lines | Bottom panel shows the original TB001 lines (party, bill [F10], date, qty, size, MRP, rate, disc, net rate, GST). Picking one fills in the rate. Returned 1 XL @600. | Lines of the found bill; returned at the batch's cost plus GST (recent commit "Purchase return totals at cost plus GST"). |
| Total | 600 + SGST 15 + CGST 15 = **₹630**. | Cost plus GST, same rule. |
| Save | Save/tax summary → bill value cross-check → bill levies → Save bill/Exit → print options. | One save; shown in the documents list as "Return to supplier". |
| After | Supplier balance fell to ₹6,930 Cr; stock XL dropped by 1. | Stock and supplier khata update. |

Gaps:
- **P2** Reason field on the purchase return (Marg makes you type one; useful for damage/expiry claims).
- **P2** Return against several supplier bills in one note (Marg "Return of bills (Multiple)").
- **P3** Bill value cross-check before save.
- Size-wise return depends on the P0 size grid in the build order.

## Menu-by-menu walk (8 Dec 2026)

Marg: every top menu opened in TEST CLOTHES SHOP (Alt+T, then arrow keys; clicking the menu bar and Alt+letter do not work, since Alt+M/Alt+D are hotkeys for Modify Bill and Counter Sale). Second-level lists were read off the screen. Reports run on test data: **Size Stock** (L1 M1 XL1 of TEST COTTON KURTA after the purchase return; the side panel shows purchase rate 600, MRP 999, margin 66.5%, tax 5%, supplier and last bill TB001) and **Trial Balance** (₹7,552 Dr = ₹7,552 Cr). Deeper third-level submenus were not each opened.
App: the side menu of the test shop at localhost (a medical shop profile, so some items are pharmacy-only).

| Marg menu → submenus seen | App equivalent | Gap | Priority |
|---|---|---|---|
| **Masters**: Ledger Master, Account Groups, Master, Rate & Discount Master, Refresh Balances, Ease of GST, Opening Balances, Master Statistics, General Reminders, Shortage Report, Supplier vs Group, Temporary Limits, eBusiness Setup, Cloud Backup, Survey & Offers, Passwords & Powers, Change ERP Edition, Licencing, Setups | Khata (parties), Suppliers, Items, Categories, Change prices, Discounts, Settings, Backup & restore | No party-wise rate/discount master (Marg "Rate & Discount Master"); no user-rights screen seen as rich as "Passwords & Powers" | P1 / P2 |
| **Transactions**: Sale (Bill, Challan, Counter Sale, Modify Bill/Challan, Party Transaction, Promised Order, Hold Items on Billing, Live Credit Limits, Missed Opportunities), Purchase, Sale Return, Purchase Return, Scrap Receive/Issue, GST Inward/Outward (expenses/services), Replacement Issue/Receive, Stock Issue/Receive, Price Diff. Sale/Purchase, Quotation, Sale Order, Purchase Order, Delivery/Dispatch Management, ERP Bridge, Transaction Import | Bill, Bill counter (sale / purchase / returns tabs), Return without bill, Sale bills, Estimates, Sale orders, Promised stock, Orders placed, Goods to come, Check goods in, Godowns | Gaps: **delivery challan → bill** (P1 wholesale), **price-difference credit/debit note** (P2), **scrap / replacement** with supplier (P2), **missed-opportunity log** (lost sale for out-of-stock; P2), hold bill (app has "Start another bill", parity) | see row |
| Counter Sale [multi customers] (opened by Alt+D): one grid with a customer column per line, F10 bill | Bill counter with several open bills | Parity in spirit | — |
| **Accounts**: Voucher Entry, Single Entry, Cheques/Cash, PDC/Cash, Bill Tagging, Bill Signed/Undelivered, PDC Payment, Cheque Dishonored, Bank-Pay-In-Slip, Shift in Shortage, Frequent Vouchers | Money received, Cash book, Bank book, Cheques, Expenses, Loans | No general journal voucher and no pay-in slip seen; PDC handled under Cheques (verify bounce entry) | P2 |
| **Digital**: Connected Banking, Wallet, ECOD, Margmart, Payroll, MargPay, Digital Delivery, Find Customer Info, Bank Reconciliation, Online Bank Statement | Online store, WhatsApp inbox/posters, Sync | No bank reconciliation / bank statement import | P2 |
| **Books**: Cash & Bank Book, All Ledgers, Entry Books, Debtors/Creditors Ledgers, Purchase/Sale Register, Duties & Taxes, Analytical Summaries, Outstandings, Collection Reports, Interest Reports, Depreciation, T-Format/Multi Printing, Bank Reconciliation, Cheque Management, Claims & Incentives, Budget/Target Analysis, General Reminders | Day book, Cash book/ledger, Bank book, Dues, Reminders, Sale bills | **Interest on overdue** (P2), budget/target vs actual (P3), depreciation (P3) | P2–P3 |
| **Final Reports**: Trial Balance, P&L, Balance Sheet, Group Summary, Financial/Ratio Analysis, Cash & Fund Flow, Goods Account, Comparisons, Ledger Analysis, IT-ST-Auditor Reports | Trial balance, Profit & loss, Balance sheet, Month: GST and profit | Ratio / fund-flow / auditor reports | P3 |
| **Gst**: Generate eInvoice, GSTR 1, GSTR 2, GSTR 2A-2B Reconciliation, Internal Audit, GSTR 3B, 3B Offset, GSTR 9, Tax Rates, Tax Clubbing, Misc. GST Reports, Bulk-HSN Verification, GSTR Settings, RCM / Advance / Payment statements, Tax Registers, TDS/TCS Reports, Forms Iss./Receivable | GST (GSTR-1 JSON, 3B, 2B match), GSTR-9 | **e-invoice** (P1 for wholesale over the turnover limit), RCM and advance statements, TDS/TCS reports, bulk HSN check | P1 / P2 |
| **e-Way**: Generate Individual/Consolidated, Update Vehicle/Transporter, Re-generate, Get details, Cancel, Reject, Closure, Login | none | **e-way bill** for wholesale over ₹50,000 | P1 |
| **Stocks**: Current Stock, Stock Analysis, Filtered, **Size Stock**, Dump, Hold/Ban, Valuation, Min/Max level, Stock Life Statement, Size Purchase Type, Item Sales Reports, Merge Reports | Stock statement, Stock health, Stock by batch and expiry, Stock check, What to order | **Size-wise stock** (P0 for clothes, with the size grid); hold/ban item (P3) | P0 |
| **AI Reports**: AI Dashboard, Outstanding, Item/Party sales, Stock, Size, Account reports, Monthly balances, Ageing, WhatsApp Daily Summary | Home dashboard, Reports, Sales by category | Ageing report for debtors (P2); WhatsApp daily summary to owner (P2) | P2 |
| **Daily Reports**: Daily Working, Fast Reports, Business Analysis, Order CRM, Business on Google Map, Sale/Purchase/Inventory reports, ABC Analysis, All Accounting Records, Purchase Planning, SQL Query Executor | Reports, What to order, Day book | ABC analysis (P3) | P3 |
| **Reports**: Sale/Purchase Analysis, Inventory, Management, Operator Working, Accounts, Letters & Reminders, Other, EDI | Reports, Cashier shifts, Verify my data | Operator-wise working report (who billed what): partly in Cashier shifts | P3 |
| **Hot Keys**: Change Company/FY/User, Counter Challan, Data Entry, Modify Bill, Bill-Adjustments, Item/Party List, Calendar, Calculator, Personal Directory, Printer Setup, Switch Over, Standard Narration, Note Pad, Flush Memory, Quit | Keyboard keys (?) on Bill screen | Parity enough | — |
| **Links**: website, tutorials, YouTube, academy, partnership, Facebook, boosters, Downloads, Contact Us | none needed | — | — |

App items Marg did not show in its menus: exchange slips, gift vouchers, cashier shifts and tills, mall sales feed, WhatsApp inbox and disputes, upload purchase bills (photo), landed cost by bill, festival stock, Verify my data.

### Third-level submenus (8 Dec 2026)

Opened one by one in TEST CLOTHES SHOP and read off the screen. The submenu lists were opened but the screens behind them were not run, except Size Stock and Trial Balance (above). **Not opened:** Digital → Payroll, MargPay, Registration, Videos (navigation kept jumping menus; these are paid add-ons); Gst → Tax Registers & Summaries and TDS/TCS Reports (same reason); Links → Downloads (skipped: no downloads).

| Marg path → third-level items | App equivalent | Gap | Priority |
|---|---|---|---|
| Masters → Ledger Master → Ledger (new/modify/delete), Sale, Purchase, Budget, Targets, List of Account, Ledger Export/Import, Party GST No./State, Party GEO Location | Khata parties, Suppliers | Ledger import/export from Excel; party map location | P2 / P3 |
| Masters → Account Groups → New/Modify/Delete Group, Budget | fixed groups | Custom account groups | P3 |
| Masters → Master → Item Master, Group Master, HSN/SAC Master, Area Master, Route Master, Station, State, Country, Floor-wise Store Room, Block Store Room, Block Email ID, Block Message on Mobile | Items, Categories, Godowns | **Area / route masters** for wholesale delivery and collection | P1 (wholesale) |
| Masters → Rate & Discount Master → Price List, Group Special, Party Special, Maximum Settings, Bill/Date & Other, Sales Boosters, Credit Limits Management, Point Settings, My Own Sales Schemes, Sales Scheme on Purchase Disc%, Set of Items (Bundle), Mode of Payment, Restricted Items | Change prices, Discounts, Sale offers, rate A/B/C per batch | **Party-special and group-special rates** (P1); bundle/combo item (P2); loyalty points settings (P2); restricted items per party (P3) | P1–P3 |
| Masters → Refresh Balances → Single/All Item, Single/All Party | Verify my data | Parity | — |
| Masters → Ease of GST → Item GST%/HSN/SAC/Rates Updation, Party GST No./State Updation, Reverse Charge on Expenses, Import HSN/GST from Excel, Import Item/Party Master, GST videos, HSN download, GST law | Items bulk edit | **Bulk GST/HSN update and Excel import of items and parties** | P1 |
| Masters → Opening Balances → Ledger Openings, Stock Openings | Opening stock on item, opening khata | Parity | — |
| Masters → General Reminders → Bill Master, Reminders, Search, Report | Reminders | Parity | — |
| Masters → Shortage Report → Whole Shortage, Supplier wise, Group wise | What to order | Supplier-wise shortage list | P2 |
| Masters → Supplier vs Group → Supplier wise Group, Party wise List, Group wise List | Suppliers | Link supplier ↔ item groups | P3 |
| Masters → Temporary Limits → New Temp. Entry, Used Temp. Report | — | Temporary credit-limit raise | P3 |
| Masters → Passwords & Powers → Operators, Freeze Data, Operator's Billing Timings, Operator Login Details, Computer/Server Logins, Save Computer Passwords, Change Software Password | Staff in Settings | **Per-user rights, freeze data (lock past dates), billing-time limits, login log** | P1 |
| Masters → Change ERP Edition / Licencing | — | vendor licensing | — |
| Masters → Marg Setups → Control Room, Self Format, Invoice Terms & Conditions, Bank Details, Advanced Features, Activations, Printer Setup, Shortcut Buttons, My Menu, Narration & Sound, Self-Defined Shortcuts, TDS Details, Excise Details, May I Help You | Settings, bill print options | Custom bill layout designer ("Self Format"); custom menu | P2 |
| Transactions → Purchase → Wholesale Bill/Challan, Retail Bill/Challan, Modify Bill/Challan, Temporary Purchase, Inserted Stock | Bill counter purchase tab, Upload purchase bills | **Purchase challan → bill** (goods first, bill later) | P1 |
| Transactions → Sale Return → Credit Note, Challan, Modify | Sale return / credit note | Parity (return challan missing, P3) | P3 |
| Transactions → Purchase Return → Wholesale/Retail D/Note or Challan, Quick Issue, Modify | Purchase return | Return challan | P3 |
| Transactions → Scrap Receive (Receive, Challan, Modify) / Scrap Issue (Wholesale/Retail Issue or Challan, Quick Issue, Modify) | Expiry returns (medical only) | Scrap/damaged stock in and out | P2 |
| Transactions → GST Inward (Expenses) / GST Outward (Services) → Inward/Outward, Modify | Expenses (with GST?) | GST on expense bills for ITC; service-only sale bill | P2 |
| Transactions → Replacement Issue / Receive → Issue/Receive, Challan, Modify | Exchange slips (customer side) | Replacement with supplier/company | P2 |
| Transactions → Stock Issue (New, Modify) / Stock Receive (Wholesale, Retail, Modify) | Godown transfer | Parity for godowns; branch issue/receive | P3 |
| Transactions → Price Diff. Sale → Credit Note, Debit Note, Commission D/N, Modify; Price Diff. Purchase → Credit/Debit Note, Modify | — | **Rate-difference credit/debit notes** | P2 |
| Transactions → Quotation → New, Modify | Estimates | Parity | — |
| Transactions → Sales Order → New, Modify, Order History, Summary, Item/Party Summary, Party/Item Pending, Order Analysis, Delete Old Orders | Sale orders | Pending-order reports by item/party | P2 |
| Transactions → Purchase Order → New, Modify, E-Mail Pending, PO Status, Order History, Summary, Item/Party Summary, Party/Item Pending, Order Analysis, Delete Old | Orders placed, Goods to come | Parity mostly; email PO | P3 |
| Transactions → Delivery Management → Delivery, Delivery Action, Delivery Status, Delivery Acknowledgement | Orders (delivery) | Delivery acknowledgement (proof of delivery) | P2 |
| Transactions → Dispatch Management → Dispatch Management, TV Display-Bill Scroll, Mobile Picking Setup, Picker/Packer Name, Dispatch Summary, Pending Bill Status, Purchase Verification | Check goods in | **Picker/packer and dispatch tracking** for wholesale | P2 |
| Transactions → ERP Bridge → Export, Import-Inventory, Import-Accounts; Transaction Import → GST Standard Bill Import, XLS/DBF/CSV/PDF Bill Import, Marg Bill Import, Standard Bill Import | Upload purchase bills (photo) | Excel/CSV purchase bill import | P2 |
| Accounts → Voucher Entry → Receipt, Payment, Debit Note, Credit Note, Contra, Journal, Sale, Purchase | Money received, Expenses, Cash/Bank book | **Journal and contra vouchers** | P2 |
| Accounts → Cheque Dishonored → Cheque Dishonored, Bank Charges in Next Bill, Report, Other Charges in Next Bill, Uncleared Cash, Advance Cheques (supplier/customer) | Cheques | Bounce charge added to next bill | P2 |
| Accounts → Bank-Pay-In-Slip → Pay-in-Slip (posted), Consolidated/Date-wise/Single/All Party Cheques, Cheques Clearance, Advance Cheques, Fund/Bank Plannings | Cheques | Pay-in slip and clearance list | P3 |
| Accounts → Shift in Shortage → Cash & Bank, Other Cash; Frequent Vouchers → On Amount, On Sale, On Purchase, Add & Less | Cashier shifts | Parity for shortage | — |
| Digital → Connected Banking → Payment, Cancel Payment, Scheduled Payments, Payment History, Misc Services; Marg Wallet → Customer Messages, Schedule O/S Reminder, Party Message Setup, Usage Report, Activate Services, Recharge, Registration, De-Activate, Refresh, Tutorial | Reminders, WhatsApp | Scheduled outstanding reminders (app sends by hand?) | P2 |
| Books → Entry Books → Day, Selected, Journal, Debit Note, Credit Note, Receipt, Payment, Contra, Sale, Purchase, Ledger Day Book, Item Day Book | Day book, Sale bills | Separate books per voucher type | P3 |
| Books → Analytical Summaries → Ledger/Account Group Summary, Party/Company/Item-wise Sales, Operator/Terminal-wise Sales, Sales & Purchase, Payment & Receipts, Cash & Bank Summary | Reports | Operator/terminal-wise sales | P3 |
| Books → Collection Reports → Collection Entry Summary/Report, Party/M.R./Route/Area/Delivery Collection, M.R./Route/Area/Delivery Bill-wise Collection, Bill Status Party/Area, Bill Status Single | Money received, Dues | **Route/area/salesman-wise collection** | P1 (wholesale) |
| Books → Interest Reports → Ledger, Mahajani, Bill-wise, M.R./Route/Area/Delivery-wise, A/C Group, Debtors/Creditors Interest Summary | — | Interest on overdue | P2 |
| Books → T-Format Printing / Multi Printing → Cash & Bank Book, Day/Sale/Purchase, Any Ledger, 132-col; Multi Ledger/Voucher/Trial Balance printing, Interest & TDS | Print/share per screen | Bulk ledger printing | P3 |
| Books → Claims & Incentives → Purchase Claims Pending/Closed, Sales Claims Pending/Closed, Collection Incentives | Company claims (planned: reports/Company claims build plan.md) | Claims tracking | P2 |
| Books → Budget Analysis → Ledger, Groups | — | Budgets | P3 |
| Final Reports → Cash & Fund Flow → Cash & Bank, Cash Flow, Bank Flow, Fund Flow | Cash book | Cash-flow statement | P3 |
| Final Reports → IT-ST-Auditor Reports → Unchecked/Search Voucher, Party-wise Sale Above, Supplier-wise Purchase Above, Sale Above, Sale w/o GST, Sale w/o DL Number, Purchase Above, Cash Transaction Above, Party Cash Receipt, Supplier Cash Payment, Sundry Debtors/Creditors Above, Capital Accounts, Stock Summaries, Convert Wrong Debtors/Creditors | Verify my data | **Auditor checks: cash over ₹2 lakh (269ST), sale above limit, sale without GSTIN** | P2 |
| Gst → Internal Audit → GST Return Errors, Sale/Purchase Mismatch, Entries not in Return, Missing/Cancelled/Duplicate, Tax Mismatch, Missing Receipt No., Pending Challan (Loaded), Loaded Challan Bill Not Found | GST (invalid-GSTIN flag, 2B match) | Pre-filing error list (missing/duplicate bill numbers, tax mismatch) | P2 |
| e-Way → Generate Individual/Consolidated, Update Vehicle/Transporter, Re-generate, Get Details, Cancel, Reject, Closure, Login | — | e-way bill | P1 |
| Stocks → Item Sales Reports (not opened; Stocks list itself is in the walk above) | Reports | — | — |
| AI Reports → Outstanding / Item Sales / Party Sales / Stock / Size: Professional/Combined Dashboard, Raw Data in CSV, Ageing & Due Dates, Customer & Bill Analysis, Risk & Collection, Item/Party Performance, Company Analysis, Business Insights, Party Ranking, Inactive Parties, Growth & Retention, Returns & Cash, Item Analysis & Rankings, Alerts & Shortages, Company & Supplier, Batch & Expiry, Deals & Margin | Home, Reports, Stock health | **Inactive-customer list** and party ranking (P2); size-wise analysis (P0 with size grid) | P0–P2 |
| Daily Reports → Daily Working → Dispatch Summary, Re-order Management, Stock & Sale Analysis, Multi Bill/Other Printing, Challan to Bill, Pending Challans, Dispatch Management Reports, Rate Comparison Statement, Merge Bills in Single, Party Not Visited, Bill Not Printed (new / after modify) | What to order, Sale bills | **Challan to bill and pending challans** (P1); party not visited (salesman, P2); bills modified after print (audit, P2) | P1–P2 |
| Daily Reports → Fast Reports → Schedule Email to Party/Company, Stock & Sales, Item/Party Sales Statement/Summary, Party Sales Tax Statements, SMS/Mail to Retail Customers/Debtors/Creditors/Recent Bill Customers/My List, Re-send Scheduled Emails | WhatsApp posters, Reminders | Scheduled statements to parties | P2 |
| Daily Reports → Order CRM → Order Calling, Call Scheduler, Transfer Calls, Transfer Report | — | Phone-order call list | P3 |
| Daily Reports → Sale Report → Mode of Payment, Multi Currency, Customer Sale, Commission Calculation, M.R. Sale, Party Sales, Party Return Analysis, Group/Category/HSN/SAC, Godown Transfer, Periodic Sales Growth, Day/Month-wise Summary, Bill-wise Statement, Staff Working Summary, Operator Sales, Terminal Sales, Operator/Terminal Summary, Operator-wise PUSHSALE, Supplier-wise Sale, Group/Supplier Lifting, Extra Free & Replacement, Scrap Adjustment, Order v/s Bill, Product/Company/Category-wise, Company/Category Tax Summary, Product-wise Sales/Purchase | Reports, Sales by category | **Salesman commission** (P2); staff working summary (P2); supplier-wise sale (P2) | P2 |
| Daily Reports → Purchase Report → Day/Month/Bill-wise Summary, Supplier/Bill/Item Statements, Group/Product/Supplier Summary, Shelf Life Statement, Purchase Difference, Checking Statement, Costing Comparison-MIS, Discount Mismatch, Product/Company/Category-wise | Landed cost by bill, Received by supplier | Purchase rate-difference and discount-mismatch check | P2 |
| Daily Reports → Inventory Reports → Today's Sale/Purchase/Closing, Items list types, Dump Stock, Hold/Ban, Negative Stock, Rates Difference Stock, Godown-wise Stock Status, Manufacturer/Supplier-wise Stock, Bank Statement (Stock Valuation), Today's Gross Profit, Stock Register Printing/Group, Stock Ageing, Fast & Slow Moving, Item-wise Tax Difference, Random Stock Checking, Order Form, New Item Added/MRP Changed | Stock statement, Stock health, Stock check | **Stock valuation statement for bank (CC limit)** (P2); negative-stock report (P2); slow-moving confirmed present in Marg | P2 |
| Reports → Sale Analysis → Consolidated Sale Book, Sale Book, Sale Return Book, Misc. Sale Report, Item Sale Analysis, Incentives/Claims, Free Issued Analysis, S/R Brk/Rep, Bank Statement (Stock Valuation), Tpt./Order/Dispatch Document, Sale/Amendment/Collection, Discount Statement, Monthly Summaries, Item/Group/Party/M.R./Route/Area-wise Sale | Reports | Route/area-wise sale | P1 (wholesale) |
| Reports → Purchase Analysis → Consolidated/Purchase/Return Book, Misc. Purchase, Item-wise Purchase & %, Group-wise, Summary, P/R Scrap on Bills, Item Discount Summary, Monthly, Item/Group/Party-wise | Received by supplier | Parity enough | P3 |
| Reports → Inventory Report → Stock Register Printing, Stock & Sale Analysis, Stock Ageing, Today's Sale/Purchase/Closing, Negative Stock Checking, Whole/Item/Party Special Dealings, Rate Lists, List of Scheme/Discount | Stock reports | Party rate list print | P2 |
| Reports → Management Report → Utilities, Gross Profit Analysis, MIS Reports & Graphs, Daily Analysis (MIS), Group-wise Margin, Master Rates Updation, Change Operator Powers, Data Transfer Utility | Month: GST and profit | Group-wise margin | P3 |
| Reports → Operator Working → Operator Working, Operator/Server/SMS/Email Logbook, Delete Records, Important Workbook, Data Recovery Book | — | **Deleted-records log / who changed what** | P1 (trust) |
| Reports → Accounts Reports → Cash & Bank Book, All Ledgers, Sundry Debtors/Creditors, Expenses, Loans & Advances, Loan Liabilities, Sale, Purchase, Depreciation, Monthly Debtors Statement, Monthly Abstract, Bill Adjustment, Memorandum Accounts, Entries Made on Holidays, List of Accounts | Dues, Loans, Expenses | Entries made on holidays (audit) | P3 |
| Reports → Letters & Reminders → Payment Reminders, S.T. Forms Reminders, General Letter Writing/Printing, Item Return Letter, **Size Return Letter** | Reminders | Return letter to supplier | P3 |
| Reports → Other Reports → Telephone/Address/Label, M.R./Group/Area/Route, Party/Account List, Customer List, Collection Reminders, Calendar/Diary, Order Form, Item List | Khata list | Address labels | P3 |
| Reports → Electronic Data Exchange → ECOD Secure, AWACS, IQVIA | — | pharma data feeds | — |

### Remaining submenus and screens run with data (8 Dec 2026)

Remaining submenus, opened with the keyboard:

| Marg path → items | App equivalent | Gap | Priority |
|---|---|---|---|
| Gst → Tax Registers & Summaries → Sales Register, Sales Summary, Purchase Register, Purchase Summary, Sales & Purchase Summary, Interstate Purchase Analysis, Stock Transfer Tax Analysis, Tax%-wise Trading | GST screen, Sale bills | Tax-rate-wise sales register | P2 |
| Gst → TDS/TCS Reports → Form 16A, Challan Entry Single/Bulk, Form 26Q, 27Q, 27EQ (TCS), 27A, 27B, 27C, TDS/TCS Summary, Monthly Statement, Misc Deductor Detail, Name as on PAN Card | — | TDS/TCS returns (mainly larger wholesalers) | P3 |
| Stocks → Item Sales Reports → My Item Report, Restricted Items Report | Reports | — | P3 |
| Digital → Payroll – MargHR | single item, no submenu (paid HR add-on, not opened) | — | — |
| Digital → MargPay → Pending Posting, Pending Settlement, Transaction Enquiry, Dashboard, Collection Report, Update Server, Register Complaint, MargPay ID, Schedule Customers | UPI link on bill | Payment-gateway settlement report | P3 |
| Digital → Registration → Connected Banking, MargPay Registration (paid, not opened) | — | — | — |
| Digital → Videos → MargPay Implementation, Connected Banking, Digital Order & Payment | — | — | — |
| Books → Outstandings (Alt+O) → Whole, Party Wise, M.R. Wise, Route Wise, Area Wise, Delivery Wise, Ageing, Bill Tagging/Selective O/s, Un-Tagged Bills, Creditors Whole/Party Wise/Ageing, Pending C/N, D/N, Adv. | Dues | Route/area/salesman-wise dues (P1 wholesale); creditor ageing (P2) | P1 / P2 |

Screens run with the existing test data (no new entries were needed):

1. **Gst → Tax Registers → Sales Register → Date Wise Register.** Filter form: date from/to, sales type, tax/retail, sales ledger, purchase type, company, voucher type, page break, select parties/series/group/station/area/M.R./route, more options, starting page, View/Print. It then asks for 3 heading lines. Output for 01–08 Dec: A000001 CASH; A000002 TEST WHOLESTEST BUYE, GSTIN 07CCCCC2222C1Z5; CN00001 same party; ledger summary "GST CENTRAL SALES 5%", net sale ₹5,394.60, net tax ₹269.73. App: GST screen and Sale bills. Gap: the area/route/salesman filters (P1 wholesale).
2. **Books → Outstandings → Ageing → Party wise** (group choices: party, area with party, route with party, station, salesman, state, country). Output "Debtors ageing as on 08/12/2026": a column for each month from Dec 2026 back to Jan 2026 and older; TEST WHOLESTEST BUYE ₹5,664 in Dec. The bottom buttons offer Expand, View, Print, Excel, CSV and XML; none was used. App: Dues has no ageing buckets. **P2.**
3. **Final Reports → Profit & Loss.** It first asks "Update P&L stock?" (No / current date / all days), then whether to update the opening stock and the valuation basis (Cost+Ext.). Output: purchases ₹6,600, direct expenses ₹0.25, sales ₹7,192.60, closing stock ₹1,800, gross profit 33.26% = ₹2,392.35, net profit the same. F2 gives a month-wise P&L and F3 the balance sheet. App: Profit & loss exists. Month-wise P&L in a single view: P3.
4. **Stocks → Size Stock** and **Final Reports → Trial Balance**: covered above.

5. **Final Reports → Balance Sheet** (asked "Update balance sheet stock?" and I chose No). Current assets ₹9,352, current liabilities ₹6,959.65, net profit ₹2,392.35, total ₹9,352 on each side. Keys: F2 date, F3 P&L, F7 balance only, Ctrl+F1 summary, Alt+F2 opening. App: Balance sheet exists. Parity.
6. **Books → Entry Books → Day Book**, 01–08 Dec, all ledgers. Columns: date, party, remark (bill no.), debit, credit, type. Rows: A000001 CASH 1,888 Sale; A000002 buyer 6,608 Sale; TB001 supplier 7,560 Purc; DN00001 supplier 630 D/N; CN00001 buyer 944 C/N. Voucher total ₹17,630.45 on each side. The side panel shows the HSN/SAC GST split (SGST 2.5 + CGST 2.5 on 1,798 → 44.96 each) and an "HSN/SAC errors" box (blank not allowed 0-5, not found 5). App: Day book exists. The per-voucher HSN error panel is extra (P3).
7. **Gst → Internal Audit → GST Return Errors** ("Transaction mismatch"), 01–08 Dec. It found **7 errors**: "HSN vs Trans Tax Error" on A000001, A000002 and P000001 (the item's HSN tax does not match the bill tax); "GSTN No. Error" on A000002 and P000001 (the dummy GSTINs fail the check); "C/N Bill Not Found" on CN00001 and DN00001. The side panel shows who created and printed each bill and when, the bill amount and SGST/CGST, and the item list. The screen also offers F6 Resave and Del Delete; neither was pressed. App: the GST screen flags invalid GSTINs. The full pre-filing error list (HSN-vs-tax mismatch, return linked to no bill, created/printed-by audit) is **P2**.
8. **Stocks → Stock Valuation** (options: selected group, stock as on, report size-wise = Yes, stock status, valuation on Cost+Ext., base on 1 Master, with tax, more options). Output: TEST COTTON KURTA L/M/XL, 1 each @ ₹600 = ₹600 each, total ₹1,800. The bottom panel shows purchase rate, cost, margin 66.5%, MRP 999, tax 5%, supplier and last bill. App: Stock statement values at cost but not size-wise (P0 with the size grid).

9. **Stocks → Current Stock** (also the Stock Status button on the main screen). Columns: description, packing, stock unit; TEST COTTON KURTA 3 PCS, with a size side panel (L1 M1 XL1 @999). The bottom panel shows purchase rate, cost, margin, MRP, tax, CESS, F.rate, deal, excise and item count. Pressing a row offers Register / Size Detail / Search. **Register** (store, from–to date) lists every movement with a running balance: TB001 +4 +4 +2 +2 = 12; A000001 −1 −1; A000002 −2 −2 −2 −1; CN00001 +1; DN00001 −1 → 3. Footer: sales ₹7,192.60 (8 pcs), purchase net ₹6,600 (11 pcs), balance 3 = ₹1,800. App: Stock by batch shows movements; a per-item running register with return lines is P2.
10. **Books → Entry Books → Purchase Book** (date range, selected ledger). TB001, 07/12, TEST FABRIC SUPPLIER, ₹7,560 Purc; side panel HSN split 2.5%+2.5% = 180+180 on 7,200; HSN errors "blank not allowed 0-3, not found 5". App: purchase bills list. Parity.
11. **Todays Gross Profit** (main-screen button → "Consolidated Sales Book G.P." form: date, operator, terminal, order from app/non-app, less returns, with challan, club cash sales, stock less, detailed/summarised, less Cr/Dr note value, gross loss/all items, G.P. after MR commission, selected group/station/area/M.R./route/party). The date change did not take, so it ran for 08/12 only: sales −₹899.10 (the return), cost −₹600, gross profit −₹299.10, 49.85%. App: Month: GST and profit. Day-wise and bill-wise G.P. is P2.
12. **Re-Order** (main-screen button). Form: generate Re-order / Dump Return / Expiry Return / Near Expiry; select supplier, group; reorder basis; select items, store; re-order as on date; days ×; supplier selection (last supplier); less purchase order; order qty round-off; order convert in scheme; ignore sales of rate. A tips box explains the formulas (Marg formula, manual, shortage, last year). **Clicking "Generate Order" crashed Marg** (it restarted with "computer did not shut down properly"); nothing was saved. App: What to order. Parity in purpose.
13. **Daily Analysis (MIS)** (main-screen button). Three pages of Y/N switches for: challans & bills, group-wise sales/purchase/stock, sales bill discount and rate mismatch, sales bill list, cancelled bills, sale returns, pending challans, M.R./area/route summaries and outstanding, hold stock, short and over stock vs min/max level, purchase bills, rate mismatch, pending purchase challans, wrong-calculation bills, parties over primary/credit limit, PDC, cheques, bank & cash status, expenses, G.P. by group/M.R./area/route, loss-making sale bills. Output for 01–08 Dec: group-wise totals 0 (no item groups set), cancelled bills nil, short/over stock nil, purchase bills P000001 ₹7,560, purchase rate mismatch nil, credit-limit crossers nil, cash book opening 0, receive ₹1,888, balance ₹1,888. App: Home dashboard. A one-page **daily owner check-list** like this (with the mismatch and limit checks) is **P2**.
14. **Stock & Sales Analysis** (main-screen button). Select group (only "-BLANK-"), then a form: from/to, detailed/summary/value, report generated on (calculate from closing [fast] or opening [slow]), store, purchase/debit notes, reorder formula, avg/master rate/size-wise, ignore sales of rate, transaction only, company total, grand total, with effect %, separate printing, save/email + format (XLS) + path C:\MARGERP\export\, more options. **View sent the report to the PDF printer**; its save box then closed by itself and **SLA.pdf (110 KB) was saved to OneDrive\Documents and opened in Acrobat**. I couldn't delete it because Acrobat holds it open. Contents not read.

**Not run:** every other screen behind the ~300 third-level items. Most of them are filter forms over the same five vouchers, so they would show little new. Reports → Operator Working → Delete Records was tried last but its menu didn't open; it's the next one to run.

### Re-check of earlier open items

| Earlier open item | What was seen now |
|---|---|
| Marg delivery challan step | **Confirmed**: Sale → Challan and Modify Challan, plus Hot Keys → Counter Challan. The app's "Delivery challan" exists as a document type only; challan → bill flow still a gap (P1). |
| Marg credit limit block | Menu item "Live Credit Limit's" seen; the block itself was not triggered. |
| Marg cess | **Confirmed field**: the stock side panel shows CESS on the item. App cess still unconfirmed. |
| Marg GST views | Menus confirmed (GSTR 1, 2, 2A-2B, 3B, 9, eInvoice). Opening them still needs the gstfiles.zip download, so the screens were not seen. |
| Marg size stock report | **Confirmed hands-on** (Stocks → Size Stock). |
| Marg slow-moving report | Stocks has "Stock Life Statement" and "Dump Stock"; not opened. |
| Marg non-GST bill | Covered above: Estm. is only a print of a GST bill. |
| Clothes report: style × size × colour matrix | Size works (size list and size grid on purchase/sale). **Colour** was not seen in the item master or menus. |
| Clothes report: garment GST 5%/18% switch | Not re-checked in Marg; the item took one fixed 5% rate. |

## Still to do

- Third-level submenus are listed above; the screens behind them were not run with data (only Size Stock and Trial Balance). All submenus are now opened except Links → Downloads. Screens run with data: Size Stock, Trial Balance, Sales Register, Debtors Ageing, P&L, Balance Sheet, Day Book, GST Return Errors, Stock Valuation. Delete/purge/rewrite/year-end screens skipped by instruction. **Stopped after screen 14** because Stock & Sales Analysis saved an unwanted PDF (OneDrive/Documents/SLA.pdf, still open in Acrobat; the user should close Acrobat and delete it). Not run: Pending Challans, Negative Stock, Party Special rates (view), Operator Logbook, the Outstanding/Ledger/Cash & Bank/Sales Book/Dispatch/Bill Tagging buttons, and the rest of the ~300 report forms. Reason: risk of more print-to-PDF saves. Skipped by rule: Delete Records, purge, rewrite, year-end, restore. Re-Order → Generate Order crashed Marg.

- The app estimate and purchase return were checked on screen and in the screen text, not saved end to end. Save one of each in the test shop when the code session is done.
- Marg GST reports stay blocked: they need the gstfiles.zip download, which was not allowed.

## P2 leftovers re-checked (9 December 2026)

- **Cess on items: not needed.** From 1 February 2026, GST compensation cess on tobacco and pan masala was replaced by central excise duty on tobacco and the Health Security se National Security Cess on pan masala. Both are charged at the factory, not on a shop's GST bill. A retailer's invoice carries GST only (40% on these goods), which the app already handles. The GST files keep `cessValue` at 0.
- **Selling in another unit at another rate:** covered by bag/carton selling (`BagSize`, `BagPrice`, see "Selling by bag on the bill").
- **Credit-limit block:** built in grocery wave 3. It checks the limit in rupees, open bills and days overdue, and each customer can be set to warn, strict or stop.
- **GSTIN check digit:** checked on shop, party, e-way bill and sign-up GSTINs (`GstExport.IsValidGstin`).
- **Delivery challan → bill:** built ("Save as delivery challan", then "Make invoice of N challans").
- **Party-specific item rates:** built (commit 1d5808d).
