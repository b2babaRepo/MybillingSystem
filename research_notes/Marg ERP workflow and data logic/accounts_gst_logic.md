# Marg ERP: Accounts, Payments and GST Logic

Scope: Marg ERP 9+. Most sources are Marg's own help site (care.margcompusoft.com) and Marg marketing pages. Research was capped at about 10 tool calls, so many details are listed as gaps. Help-site pages are very large: one fetch read only the first 100k of 770k characters, so several findings rest on search snippets.

## Ledger master, account groups, party master

### Takeaway
Marg uses a Tally-style group tree. One stock ledger must sit under the "Stock in Hand" group, and that ledger is what feeds opening and closing stock into P&L and the Balance Sheet. The search found no source for the full list of default groups or for the party-master fields.

### Cited Findings
- Closing and opening stock do not show in P&L or the Balance Sheet when two "Stock In Hand" ledgers exist. The fix is to delete one and keep the other in the 'Stock in Hand' group. After that, stock shows in both reports. — [Marg Care: Opening stock / closing stock](https://care.margcompusoft.com/margerp/profit-&-loss/463/1/Opening-stock---closing-stock)
- There is a group-wise ledger closing-balance report, so ledgers roll up by account group. — [Marg Care: group wise closing balance](https://care.margcompusoft.com/margerp/all-ledgers/35263/1/how-to-view-group-wise-account-ledger-closing-balance-report-in-marg-software)
- For comparison, Tally's default group tree (Capital, Current Assets, Current Liabilities, Sundry Debtors/Creditors, Bank Accounts, Cash-in-Hand, Duties & Taxes, Stock-in-Hand, Sales/Purchase Accounts, Direct/Indirect Income/Expenses, and others) is the model Marg-style software follows. — [Tally: Default Groups](https://help.tallysolutions.com/docs/te9rel60/Creating_Masters/Accounts_Info/Intro_Groups.htm)

### Inferences
- To match Marg, seed a fixed group tree (Tally-like) with a nature (Asset, Liability, Income, Expense) and a flag for whether each group belongs in P&L or the Balance Sheet. Keep exactly one system "Stock in Hand" ledger whose value is computed, not posted.
- Party = ledger under Sundry Debtors or Sundry Creditors, plus GST and commercial fields. The usual Indian billing set is GSTIN, state code (decides IGST vs CGST+SGST), credit limit, credit days, area/route/salesman, and rate type. These are not confirmed from a Marg page.

### Gaps
- No Marg page found listing the default groups or party-master fields such as credit limit, credit days, route, salesman and rate type.

## Vouchers, bill tagging, PDC, dishonour, outstanding, interest

### Takeaway
Receipts and payments are tagged bill-by-bill in a "Bill Adjustment" window with Adj. Ref and New Ref types. Dishonoured cheques are a separate entry that can carry bank charges. Marg has a separate "Interest and Collection" module, but the search did not find how it calculates interest.

### Cited Findings
- Path for a receipt is Accounts > Voucher Entry > Receipt > Receipt. After you pick the ledger and amount, a Bill Adjustment window opens. You choose a type (Adj. Ref, New Ref, etc.), then pick one or more bills. Save with Ctrl+W. — [Marg Care: adjust multiple bills](https://care.margcompusoft.com/margerp/voucher-entry/145581/1/How-to-adjust-multiple-bills)
- In Marg Books you tick the invoice to adjust. An advance receipt can be adjusted later against a sale bill (Agst Ref). — [Marg Books: adjust sale bill in receipt](https://care.margcompusoft.com/marg-book/receipt/182911/9/how-to-adjust-sale-bill-in-receipt-voucher-of-marg-books); [advance receipt in sale bill](https://care.margcompusoft.com/marg-book/bill/184148/9/how-to-adjust-advance-receipt-voucher-in-sale-bill-of-marg-books)
- Report path: Reports > Accounts Reports > Bill Adjustment > All bill, filtered by date range and by Sale, Purchase or Contra. — [Marg Care](https://care.margcompusoft.com/margerp/voucher-entry/145581/1/How-to-adjust-multiple-bills)
- An "Unadjust All Receipt" utility exists to undo adjustments. — [Marg Care](https://care.margcompusoft.com/margerp/management-reports/177323/1/How-to-Unadjust-All-Receipt)
- Cheque dishonour: Accounts > Cheque Dishonored/Advances. Bank charges are entered, and an "Add In" option either adds the charges to the party's next bill or keeps them as outstanding in the party ledger. A Dishonored Cheque report also exists. — [Marg Care: cheque dishonored](https://care.margcompusoft.com/margerp/cheque-dishonored-advance/2226/1/trees)
- PDC (advance cheque) entries exist and can be deleted. — [Marg Care: advance cheque](https://care.margcompusoft.com/margerp/cheque-dishonored-advance/145/1/Advance-cheque-customers-in-Marg-ERP); [delete PDC](https://care.margcompusoft.com/margerp/bank-pay-in-slip-clearance/2497/1/How-to-delete-Pdc-Cheque)
- "Interest and Collection" is a separate report area under Books. — [Marg Care](https://care.margcompusoft.com/margerp/interest-and-collection/329/1/How-to-see-report-of)

### Inferences
- Data model: a `bill_ref` table (party, bill no, date, due date = date + credit days, amount, open balance) and a `voucher_allocation` table (voucher id, bill_ref id, amount, type ADJ/NEW/ADVANCE). Outstanding and ageing are then sums of open balances bucketed by days past due. Interest = open balance × rate × days overdue / 365.
- Dishonour = a reversing entry (Dr Party, Cr Bank) plus an optional charges entry. The original bill reopens for the bounced amount.
- PDCs should be held off-ledger until their date, then posted (or treated as cleared).

### Gaps
- How interest is calculated (rate source, grace days, simple vs compound), the ageing bucket definitions, and how single-entry and contra vouchers behave were not found.

## Bank reconciliation, connected banking, books

### Takeaway
Marg reconciles manually (book and statement side by side) and automatically through bank APIs (ICICI, SBI, Axis, J&K, IndusInd; it claims 140+ banks). Payments (NEFT, RTGS, IMPS) can be made from inside the software.

### Cited Findings
- Connected banking lets you pay, check balances and auto-reconcile. Marg claims 140+ banks. — [Marg: Connected Banking](https://margcompusoft.com/connecting-banking.html)
- ICICI reconciliation flow: bank transactions are fetched and matched against book entries, and unreconciled items are matched and saved. — [Marg Care: ICICI reconciliation](https://care.margcompusoft.com/margerp/icici-reconcilation/52902/1/What-is-the-process-of)
- Axis integration offers direct NEFT, RTGS, IMPS and intra-bank payments. — [Axis Bank press release](https://www.axis.bank.in/about-us/press-releases/axis-bank-partners-with-marg-erp-to-streamline-banking-and-accounting-solutions)

### Inferences
- BRS = a bank-ledger voucher line plus a nullable `bank_clear_date`. Bank balance per books minus uncleared entries should equal the statement balance. Day book = all vouchers ordered by date. Cash or bank book = ledger view of the cash or bank ledger.

### Gaps
- No Marg-specific day book or cash book field details found.

## Final reports: TB, P&L, Balance Sheet, closing stock

### Takeaway
P&L and the Balance Sheet take opening and closing stock from the single "Stock in Hand" ledger. Whether closing stock is computed from inventory or entered by hand was not confirmed.

### Cited Findings
- Stock appears in P&L and the Balance Sheet only when one Stock-in-Hand ledger exists in that group. — [Marg Care](https://care.margcompusoft.com/Question.aspx/463/1/Opening-stock---closing-stock)

### Inferences
- Gross profit = Sales − (Opening stock + Purchases + Direct expenses − Closing stock). Closing stock is computed from the inventory valuation method (typically purchase rate, last cost or FIFO) at the report date. Trial balance excludes computed closing stock.

### Gaps
- Marg's valuation method options and its trial balance layout were not verified.

## GST: returns, 2A/2B, e-invoice, e-way bill, HSN, per-line tax

### Takeaway
Marg files and exports GSTR-1, 3B, 4 and 9, reconciles 2A/2B through the GST API, and generates IRN and e-way bills directly. The 2B reconciliation sorts invoices into matched, mismatched, not uploaded and absent in Marg.

### Cited Findings
- 2A/2B reconciliation: turn on API access with the GST portal username in GST Settings, choose a period, open the month, and see matched, mismatched, not uploaded and absent-in-Marg invoices. There is an "Ignore Dates" option. — [Marg Care: GSTR-2A/2B reconciliation](https://care.margcompusoft.com/margerp/gstr-2a-2b-reconciliation/179260/1/trees)
- e-Invoice reconciliation compares invoices in Marg with those on the portal, inside the GSTR-1 section. — [Marg Care: e-invoicing](https://care.margcompusoft.com/margerp/e-invoicing/180779/1/What-is-the-Process-of)
- IRN is generated without visiting the portal. E-way bills are generated single or bulk, or uploaded as JSON, and reconciled automatically. — [Marg: e-invoicing software](https://margcompusoft.com/einvoicing_software.html)
- Filing GSTR-1, 3B, 4 and 9 directly from the software is claimed. — [Marg GST FAQ](https://margcompusoft.com/gst_faq.html)
- Rule: since 1 Apr 2025, taxpayers with AATO of ₹10 cr or more must report e-invoices (including credit and debit notes) to the IRP within 30 days, or IRN is blocked. — [GSTN advisory (MahaGST)](https://www.mahagst.gov.in/public/uploads/gstnadvisory/1760531580_293%20Advisory%20Time%20Limit%20for%20Reporting%20e%20Invoice%20on%20the%20IRP%20Portal%20%20Lowering%20of%20Threshold%20to%20AATO%2010%20Crores%20and%20Above.pdf)
- IMS (from Oct 2024): the recipient accepts, rejects or keeps pending each inward invoice. That action drives ITC in GSTR-2B and then GSTR-3B. — [ICSI GST newsletter Dec 2024](https://www.icsi.edu/media/webmodules/December_GST_Newsletter_19012025.pdf); [Cygnet](https://www.cygnet.one/blog/from-gstr-2b-to-gstr-3b-how-an-invoice-management-system-simplifies-gst-filing/)

### Inferences
- Each bill line should store HSN, UQC, qty, taxable value, GST rate, CGST, SGST, IGST and cess. Each bill header should store party GSTIN, place of supply, B2B or B2C flag, reverse-charge flag, IRN, ack no and date, and e-way bill no. GSTR-1 tables (B2B, B2CL, B2CS, CDNR, HSN summary, doc summary) are then pure aggregations.
- IGST vs CGST+SGST = compare the supplier state with the place of supply.

### Gaps
- Not verified: the current B2CL threshold, the e-way bill value limit (commonly ₹50,000), the GSTR-3B auto-population lock rules for 2026, and the GST rate changes from late 2025. Check these on gst.gov.in.

## New financial year carry-forward

### Takeaway
When you create the new year, choosing "Yes" carries forward ledger balances, outstandings, stock balances, sales challans and pending orders. A Carry Balance utility re-syncs them if the earlier year is edited later.

### Cited Findings
- Carry-forward options when creating the year: Ledger Balances, Outstanding, Stock Balances, Sales Challan, Pending Orders. — [Marg New Financial Year guide 2025-26 (PDF)](https://margcompusoft.com/New-Financial-Year-(2025-26)-English.pdf) (seen via search snippet; the fetch failed on an SSL error)
- When item balances do not match: run error checking in both years, then Reports > Management Reports > Utilities > Carry Stock Balances. — [Marg Care: carry balances](https://care.margcompusoft.com/margerp/carry-balances/181431/1/If-Item-last-year-closing)

### Inferences
- On year close, only Balance Sheet ledgers carry forward. P&L nets into Capital or Profit & Loss A/c. Open bill refs carry forward bill by bill so ageing survives. Stock carries forward by batch. A re-carry function is needed for back-dated edits.

### Gaps
- Not confirmed whether Marg keeps a separate database per year (it appears to) or how P&L is transferred to capital.
