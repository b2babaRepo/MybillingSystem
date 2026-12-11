# Grocery Khata: how the app records money and builds ledgers (code audit, 9 Nov 2026)

All paths are relative to `C:\Users\Ravi Mishra\source\repos\Grocery_app\backend\src\GroceryKhata.Api\` unless they start with `frontend/`. The audit covers the working tree, including uncommitted changes. Line numbers come from reading the code. I did not run the app.

## Data model: payment modes, bills, entries, cheques

### Takeaway
There are only three payment modes: `Cash`, `Upi` and `Bank`. There is no Cheque, Card or Credit mode. "Credit" (khata) means the unpaid part of a bill, not a mode. A bill has one `PaidAmount` and one `PaymentMode`, so the app cannot split one bill's payment between cash and UPI. The only cheque support is a free-text `Reference` on supplier payments. There is no cheque date, cleared or bounced status, or post-dated tracking.

### Cited Findings
- The `PaymentMode` enum is { Cash, Upi, Bank }. Bank is documented as "A bank transfer or cheque: paying suppliers only, and never out of the drawer." [Ledger/LedgerEntities.cs:129-136]
- `LedgerEntryKind` is { Credit (udhaar), Payment (jama), Reversal, Return, Opening }. Return "has no payment mode and stays out of the cash book". Opening is excluded from udhaar and sales figures. [Ledger/LedgerEntities.cs:105-127]
- `LedgerEntry.Amount` is signed: positive means the customer owes more, negative means they paid. Entries are append-only and mistakes are fixed with a reversal (`ReversesEntryId`, unique). The entry also has a nullable `PaymentMode` ("Set for payments") and `UpiRef` (UTR, which is unique and cannot be removed). [Ledger/LedgerEntities.cs:66-102]
- `Customer.Balance` is a cached sum of the customer's entries. It is changed in the same transaction as each entry and checked by reconciliation. [Ledger/LedgerEntities.cs:15-25; Ledger/LedgerService.cs:777-780]
- `Bill` has a single `Total`, `PaidAmount`, nullable `PaymentMode`, plus `ExchangeCredit`/`ExchangeNoteId` (credit note used as part payment) and `CancelledAt`. [Ledger/LedgerEntities.cs:138-210]
- When a bill is saved, `paymentMode = PaidAmount > 0 ? request.PaymentMode ?? Cash : null`, so one mode applies to the whole paid amount. [Ledger/LedgerService.cs:459-466]
- For a customer bill, the app writes a Credit entry for the total, an optional Return for the exchange credit, and a Payment entry of `-PaidAmount` with the bill's mode. All of these carry `BillId`. [Ledger/LedgerService.cs:505-535]
- `SupplierEntry` is append-only (+ bill, − payment). It has `Mode` and a free-text `Reference` described as "How a payment went, and its cheque or transfer number." [Ledger/Suppliers.cs:104-126]
- Every supplier payment also adds an `Expense` (Category Purchase, same Mode, note "Supplier payment"). [Ledger/Suppliers.cs:587-590]
- `Expense.Mode` is a PaymentMode, but the API accepts only Cash or UPI ("Cash or UPI."), and Cash is the default. [Ledger/Expenses.cs:72, 226-249]
- `CashCount` stores Opening, Expected, Counted and Difference (= Counted − Expected). [Ledger/CashCounts.cs:21-27, 84-87]
- A grep for "cheque" across the backend and the frontend `src` matched only the two comments above (LedgerEntities.cs, Suppliers.cs).

### Inferences
- If a customer pays one bill partly in cash and partly by UPI, the shop has two options. It can record the whole paid amount under one mode, or it can put the bill on khata and then record separate khata payments, one per mode. Either way, the bill-level mode report is wrong or the bill shows as udhaar.
- Cheques are not handled as instruments. A cheque from a customer has no mode of its own, and a bounced cheque can only be undone with a manual reversal.

### Gaps
- I did not check whether the BillScreen UI offers a Bank option for customers. The only mode text I saw in BillScreen is the "paid UPI" / "paid cash" result at frontend/src/screens/BillScreen.tsx:529.

## Customer and supplier ledgers: single-entry with Dr/Cr presentation

### Takeaway
Both ledgers are single-entry party accounts. Each has a signed append-only list and a running sum. There are no double-entry journals inside the app. Dr/Cr columns are only a print-time presentation, and the Tally export produces double-entry vouchers from this data.

### Cited Findings
- The statement's running balance is `running = opening; running += e.Amount` for each entry, oldest first. Reversed entries are flagged. [Ledger/LedgerService.cs:745-754]
- The supplier statement computes a `Balance` after each line, oldest first. Payments clear the oldest bills first for ageing. [Ledger/Suppliers.cs:130-143, 265]
- The PrintScreen Ledger component describes itself as "money each way in its own column (Dr, Cr), never a minus sign" and totals the Debit and Credit columns. For suppliers, bills are on the Cr side and payments on the Dr side. For customers, money owed is a Dr balance and an advance is a Cr balance. [frontend/src/screens/PrintScreen.tsx:42-51, 74, 83-86, 114, 141]
- The Opening kind holds the balance brought in at migration, and a negative opening means an advance. [Ledger/LedgerEntities.cs:120-126]

### Inferences
- The app's ledgers meet the "append-only, reversal not edit" audit rule. Balances are sums, not separately posted double-entry accounts.

### Gaps
- I did not read KhataHistory.tsx in detail.

## Cash book (day book) and galla count

### Takeaway
The cash book takes money in from bill payments and khata payments, and money out from expenses (which include supplier payments and refunds) and technician advances. Expected drawer = opening + cash in − cash spent. Cash and UPI totals are kept apart. Bank-mode lines are listed, but they count in neither the Cash nor the UPI total. There is no separate bank book. UPI is reported as a total on the same page.

### Cited Findings
- The sources are Bill, KhataPayment, Reversal, Expense and Technician. [Ledger/CashBook.cs:12-28]
- Bill lines: `PaidAmount` for bills that are not cancelled and have a mode. Khata payment lines: only entries with `BillId == null`, so a bill's own payment is not counted twice. Expenses (excluding struck lines) are negative. Technician trip advances are negative cash and returns are positive cash. Entries tied to a trip are excluded until they are handed in. [Ledger/CashBook.cs:66-98]
- `Cash` = sum of non-expense lines with mode Cash. `Upi` = the same for Upi. `Total = cash + upi`. `SpentCash` and `SpentUpi` come from expense lines. `NetCash = Cash − SpentCash`. [Ledger/CashBook.cs:34-41, 100-109]
- CashCount Expected is built from `book.Cash` (in) and `book.SpentCash` (out) plus the opening. The opening is the typed value, else the saved count's opening, else the last earlier count's counted amount, else 0. Difference = Counted − Expected. [Ledger/CashCounts.cs:96-114, 84-87]
- A credit-note refund is added as an Expense with mode `bill.PaymentMode ?? Cash`, note "Refund …". [Ledger/CreditNotes.cs:194] An exchange refund is a Cash Expense. [Ledger/LedgerService.cs:491]
- A cash-to-bank deposit is an Expense with category `Deposit` ("Cash to bank"), so it reduces drawer cash. [Ledger/Expenses.cs:36; Ledger/Reports.cs:634]
- CashBookScreen shows the net cash as `data.netCash ?? data.cash`. [frontend/src/screens/CashBookScreen.tsx:50]

### Inferences
- The cash side follows cash-book logic: only cash moves the drawer, and the counted balance is carried forward as the next opening. However, the book is one combined "day book" that lists cash, UPI and bank lines together. There is no separate bank or UPI book with its own opening and closing balance.
- Supplier payments by Bank show as Expense lines with mode Bank, but they are excluded from both SpentCash and SpentUpi (CashBook.cs:107-108), which is correct for the drawer. A UPI refund of a UPI bill reduces SpentUpi.
- A cancelled bill disappears from the day's cash book entirely (`CancelledAt == null`, CashBook.cs:69), even if it was cancelled on a later day. That can change a past day's figures after the galla was counted. The saved CashCount keeps the old Expected value.

### Gaps
- I did not trace bill cancellation (LedgerService ~line 596) to see whether a paid cancelled bill creates a refund expense.

## Reports split by payment mode

### Takeaway
Several reports split money received into Cash and UPI ("Digital"): the dashboard, the month report, the year rows and the 44AD P&L. The Tally export uses a Cash ledger, a "UPI Collections" ledger (in Bank Accounts) and a "Bank Account" ledger. No report counts bills as cash bills, UPI bills, khata bills or bank/cheque bills. Reports give money received by mode, plus udhaar given and khata collected.

### Cited Findings
- Dashboard: `Received(mode)` = bills of that mode's `PaidAmount` − khata payment entries (not on a bill) of that mode. Cash and UPI are computed. Udhaar excludes Opening. [Ledger/DashboardEndpoints.cs:42-74]
- Month report: the same `Received` formula for Cash and Upi, plus udhaar and khataCollected. Its CSV total row is `Cash + Upi`. [Ledger/Reports.cs:266-278, 345, 653]
- Year rows: `Cash` = Received(Cash) and `Digital` = Received(Upi). [Ledger/Reports.cs:16, 594-615]
- P&L: "Received in cash" and "Received by UPI or bank". Presumed profit = cash × 8% + digital × 6%. [Ledger/Reports.cs:461, 490-491, 529]
- GST/Tally export: khata receipts are debited to UPI if the mode is Upi, otherwise to Cash. [Ledger/GstExport.cs:399-404] The CSV labels each receipt "UPI" or "Cash". [Ledger/GstExport.cs:538] Payments go through `PaidFrom`, which maps Upi to the UPI ledger and Bank to the Bank Account ledger. [Ledger/GstExport.cs:417-420, 290-320]
- The Receipts screen backend only looks at UPI: khata Payment entries with mode Upi and UPI bills. [Ledger/Receipts.cs:284-287, 453]

### Inferences
- If any customer bill or khata payment is recorded with `Bank` mode, the following happens:
  - It is left out of the dashboard Cash and UPI figures, the month report, the year rows and the 44AD "UPI or bank" figure. Digital is only Upi, so the 6% rate is never applied to bank receipts and they vanish from the presumed-profit base.
  - It is left out of the cash book totals.
  - In the Tally export, it is posted to **Cash**, because GstExport.cs:403 maps every non-Upi mode to cash.
- The comment says Bank is for suppliers only, but I found no server check that rejects Bank on customer bills or khata payments. A grep for `PaymentMode.Bank` outside GstExport found no validation. LedgerService.cs:90 only checks that a UpiRef goes with Upi, and line 116 defaults to Cash. Expenses do reject Bank (Expenses.cs:226).

### Gaps
- I did not verify that the frontend never sends Bank for customer payments. If it never does, the gaps above are latent rather than active.
- I did not read the ReportsScreen or ReceiptsScreen UI.

## Gaps and inconsistencies (summary)

### Takeaway
Cash handling is sound for a single-mode shop. The main gaps are:
1. Payments cannot be split across modes on one bill.
2. There is no cheque mode or cheque life-cycle.
3. Bank is "suppliers only" but this is not enforced, and customer Bank receipts would be dropped from reports and booked as Cash in Tally.
4. There is no separate bank/UPI book and no bills-by-mode report.
5. Cancelled bills drop out of past cash books retroactively.

### Cited Findings
- See the file:line references in the sections above: LedgerEntities.cs:129-136; LedgerService.cs:459; CashBook.cs:69, 100-109; GstExport.cs:403; Reports.cs:461, 490, 612; Expenses.cs:226.

### Inferences
- Card payments would have to be recorded as UPI or Bank. There is no card mode.

### Gaps
- Not checked: Trades, Jobs, Dairy, Prepaid and the other vertical modules, which may record money outside these paths.
