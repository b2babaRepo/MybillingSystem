# Daily (today's) report / shop day book

## What do the app's "today" views show now? (code audit, 9 Nov 2026)

### Takeaway
The app has totals for today (sales, bill count, cash, UPI, udhaar, collected) and a cash book that lists money lines by time. A line opens its bill when the line came from a bill. There is no "bills of a day" list: no screen or endpoint shows bill no., customer, items, amount and mode for every bill, including khata-only and cancelled ones. There is also no per-day item-wise sales view, except by setting the range report to one day.

### Cited Findings
- `TodayDto` (backend/src/GroceryKhata.Api/Ledger/DashboardEndpoints.cs:11-21) has these fields: Date, Sales, Bills (count), Cash, Upi, Udhaar, Outstanding, CustomersOwing, TopDues (top 3), Collected. Bank does not appear. Cancelled bills are excluded (line 41). There are no line items, no bill list and no comparison with yesterday. It is served at `GET /api/v1/dashboard/today`, ShopMember (line 30), and only for today: there is no date parameter (line 36).
- The Home card (frontend/src/screens/HomeScreen.tsx about lines 62-69) shows "Today's sales", the bill count, the total, and Cash / UPI / Udhaar splits. Links go to /cashbook (about line 87), /dues and /reports. The data comes from `cachedGet(shopId,'today','/v1/dashboard/today')` (frontend/src/lib/data.ts:61), so the last value is cached and can still show offline.
- `TodaySummary` (frontend/src/components/TodaySummary.tsx:15-25) builds WhatsApp text from sales (with count), cash, UPI, udhaar given, collected, outstanding and the low-stock count. It shares through `navigator.share` or `wa.me` (lines 26-32). It is owner only (HomeScreen.tsx about line 82). It has no bill list, items or expenses.
- The cash book (backend/src/GroceryKhata.Api/Ledger/CashBook.cs) works like this:
  - `CashBookLine(OccurredAt, Source, Who, Mode, Amount, BillId?)` is at line 10. Sources are Bill, KhataPayment, Reversal, Expense and Technician (lines 12-28).
  - `GET /api/v1/cash-book?date=yyyy-MM-dd` (line 46) is ShopMember, so helpers can use it, and it accepts past dates.
  - Bill lines appear only when `PaidAmount > 0` (line 82). Fully khata bills are absent, and line amounts are the paid amount, not the bill total.
  - Cancelled bills are excluded (line 69).
  - DTO totals are Cash, Upi, SalesTotal, UdhaarGiven, SpentCash and SpentUpi, plus `NetCash` (lines 34-40). The comment says that opening cash plus NetCash is what the drawer should hold.
- `PaymentMode` has only Cash, Upi and Bank, and Bank is supplier-only (LedgerEntities.cs:129-136). Bills have no cheque, card or split-mode concept.
- CashBookScreen (frontend/src/screens/CashBookScreen.tsx) works like this:
  - It has a day stepper (lines 15-25) and lists lines as time · source · mode (line 73).
  - Tapping a line with a billId opens `/print/bill/{id}` (line 66). That is the only tap-through to a bill from a daily view.
  - A cash count (`/v1/cash-count?date=`, line 109) records opening and counted cash with a note (line 128), so expected and counted cash already exist.
  - It uses a plain `useQuery` with no `cachedGet`, so it is probably not offline-capable (inferred).
- The sales range report (`/reports/range`, SalesInsights.cs:52, 69-84) is ShopMember with the Reports feature. `SalesRangeDto` (line 23) has Sales, Bills, Cash, Digital, previous-period figures, Days, Items (`RangeItem` with Quantity, Sales, Bills and previous qty/sales, line 14), NotSold, and named vs walk-in counts. The frontend has custom from/to date inputs (SalesInsightsScreens.tsx:62-88), so setting from = to = today gives item-wise sales for one day against the day before. It is not labelled as a daily report, and it omits cancelled bills.
- Other reports in Reports.cs:175-196 are dues, month, bill-speed, pnl, year, staff and items (margins). None of them is a daily bill register.
- There is no "list bills by date" endpoint. The only `MapGet("/bills")` is the dairy module's (Dairy.cs:279, owner). Frontend calls to `/v1/bills` are for creating bills (data.ts:214), single bill, link and credit notes (PrintScreen.tsx:150-253).
- Credit notes are bill-scoped (`/v1/bills/{id}/credit-notes`, PrintScreen.tsx:150). No daily returns total appears in TodayDto or the cash book.

### Inferences
- An owner cannot see "today's bills" with bill no., time, customer, item count, total and mode, and cannot see khata-only or cancelled bills of the day. The cash book is the nearest substitute, but it is money-centric.
- Dashboard "Cash" (bills paid plus khata payments) and cash-book "Cash" use the same logic. Dashboard figures are not net of expenses.
- The building blocks for a "Today's report" mostly exist: cash-book day logic, range items for one day, cash count, credit notes. The main gap is a bill-register endpoint such as `GET /bills?date=`.

### Gaps
- I did not check the bill-speed report contents (Reports.cs:188) or the helper visibility of the /reports route in detail.
- I did not verify the offline behaviour of CashBookScreen at runtime.

## What do Indian billing apps / Tally show in a daily report or Day Book?

### Takeaway
Industry practice is a chronological, voucher-wise Day Book. Each row has type, number, party, payment mode and amount, with filters by date, type and party. Cancelled vouchers appear as an exception view. Sale reports are separate, and they include invoice-wise and payment-mode-wise reports.

### Cited Findings
- **TallyPrime Day Book:** it shows all transactions of a day or period and defaults to the current date. F4 filters by voucher type (for example all purchases of the day). It can switch between accounting, all-voucher and inventory-only views. It has exception reports for Optional, Cancelled and Post-Dated vouchers. Users can cancel or delete entries from it, and F12 shows more detail such as narration. — [Tally Help: Day Book](https://help.tallysolutions.com/tally-prime/accounting-financial-reports/day-book-tally/); [Filters](https://help.tallysolutions.com/tally-prime/welcome-to-tally-prime/apply-filter-in-reports/)
- **Vyapar Day Book:** a chronological log of every entry on a date, filterable by date, firm and godown. Each entry shows its type and payment mode. It sits in the same list as the Sale, Purchase, All Transactions and P&L reports. — [Vyapar: transaction reports guide](https://vyaparapp.in/guides/how-to-check-transaction-reports-in-vyapar-app); [Vyapar: transaction reports](https://vyaparapp.in/use-cases/transaction-reports)
- **Vyapar end-of-day report (glossary):** daily sales total, sales by product or category, payment methods, remaining stock, payments made and received, unpaid bills, and staff sales. — [Vyapar glossary](https://vyaparapp.in/glossaries/pos/what-is-end-of-day-report)
- **myBillBook daybook (marketing/explainer page):** columns are date, voucher type, voucher no., party, particulars, payment mode (cash, bank, UPI, card, cheque or credit), debit, credit, total, and user or entry time. Filters are voucher type, date, party, payment mode, user and status. The page is generic ("some software"), so it is not proof of exact in-app columns. — [myBillBook daybook report](https://mybillbook.in/s/daybook-report/)
- **myBillBook sales reports (per its pages):**
  - The invoice-wise sales report has invoice no., date, customer, taxable value, tax, total, payment status and balance due.
  - A payment-mode-wise view groups by cash, UPI, card, bank, cheque and credit for end-of-day reconciliation.
  - One user request on its feedback board says the summary lacks day-wise tracking ("only bill-wise"). Its date and status are unknown.
  - Sources: [myBillBook sales report](https://mybillbook.in/s/sales-report/); [feature request](https://mybillbook.featurebase.app/p/request-for-enhancement-in-sales-summary-reports)

### Inferences
- A good "Today's report" for this app would include:
  - a date picker
  - totals by mode (cash, UPI, khata/credit; bank and cheque if they are ever allowed on bills)
  - a bill-wise register with no., time, customer, item count, total, paid/khata, mode and cancelled flag, with tap-through to the bill
  - item-wise quantities sold
  - returns/credit notes
  - expenses
  - expected vs counted cash
  - a comparison with yesterday or the same weekday
  - WhatsApp/print share
- Cancelled bills should be shown separately, not hidden, as Tally does with its exception view.

### Gaps
- I found no primary evidence or survey of what kirana owners check each day. Vendor pages are marketing material.
- I did not verify Khatabook's daily summary contents.
