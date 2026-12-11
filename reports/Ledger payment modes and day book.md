# Split payments by mode, then show every bill

Grocery Khata's cash handling is sound. Only cash moves the galla (cash drawer). Expected drawer is worked out as opening + cash in − cash spent, the counted cash carries forward as the next day's opening, and the party ledgers are append-only, with mistakes fixed by reversal rather than edit. That matches how Tally builds its Cash Book and party ledgers. The weak point is payment modes. The app has only Cash, UPI and Bank, one mode per bill, no split payments and no cheque handling. Bank is documented as "suppliers only", but nothing on the server enforces that. So a customer receipt recorded as Bank would drop out of the dashboard, month, year and 44AD figures and would be posted to **Cash** in the Tally export (`Ledger/GstExport.cs:403`). The fix is to treat a bill and its payments as separate things: one bill, any number of payment lines, each with its own mode and reference. That is how Vyapar and myBillBook work, and it is what Tally expects (Dr Cash or Dr Bank against Cr Sales or Cr Party). "Today's report" is the biggest visible gap. The app has totals and a money-centric cash book, but no bill register: no screen or endpoint lists each bill's number, customer, items, amount and mode, and fully-khata and cancelled bills never appear at all. Build that register first. It is the feature owners will feel most, and the payment-line model then makes its mode columns accurate.

## The app already follows the cash-book rules Tally uses

In Tally, Receipt, Payment and Contra vouchers move money. Every receipt lands in either a Cash or a Bank ledger, and a credit sale lands in a party (Sundry Debtor) ledger ([Tally banking](https://tallysolutions.com/tally/banking-in-tallyprime)). The Cash Book, Bank Book and Day Book are not separate data. They are views over those vouchers: the Cash ledger in date order, a Bank ledger in date order, and every voucher for a date ([Tally Day Book](https://help.tallysolutions.com/tally-prime/accounting-financial-reports/day-book-tally/)). Every view uses one formula: **closing = opening + total Dr − total Cr**, with a running balance shown as Dr when positive and Cr when negative for assets and debtors. The entries are standard:

| Event | Entry |
|---|---|
| Cash sale | Dr Cash, Cr Sales |
| Credit (khata) sale | Dr Party, Cr Sales |
| Later khata payment | Dr Cash/Bank, Cr Party |
| UPI sale | Dr Bank (or a "UPI collections" clearing ledger), Cr Sales |
| Cash deposited in bank | Contra: Dr Bank, Cr Cash |

The **running-balance formula and the Dr/Cr convention** are standard bookkeeping practice. The research did not confirm them against a Tally page.

Grocery Khata does not keep a double-entry journal. Customer and supplier ledgers are single-entry, append-only party accounts with a signed amount (positive means the customer owes more), and the statement runs `running = opening; running += amount` (`Ledger/LedgerService.cs:745-754`). Dr/Cr columns are added only when the ledger is printed (`frontend/src/screens/PrintScreen.tsx:42-51`), and the Tally export turns this data into double-entry vouchers. That design works for a kirana. The cash rules hold:

- Bill payments, khata payments, expenses, refunds and technician advances feed the cash book.
- `NetCash = Cash − SpentCash`.
- Bank-mode supplier payments are kept out of the drawer.
- A cash-to-bank deposit is booked as a Deposit expense, which reduces drawer cash the way a Contra entry does.
- The cash count stores Opening, Expected, Counted and Difference (`Ledger/CashBook.cs:100-109`, `Ledger/CashCounts.cs:84-114`).

Two flaws break bookkeeping rules. First, **a cancelled bill drops out of its original day's cash book even when it was cancelled later** (`CashBook.cs:69`). That rewrites a day whose galla was already counted. Tally keeps the voucher on its day and shows cancellations in an exception report instead. Second, there is **no separate Bank or UPI book** with its own opening and closing balance. UPI shows only as a total next to cash. A shop can therefore count its drawer, but it cannot match its bank or UPI statement inside the app.

Tax rules make the cash/digital split a compliance matter, not just a nicety. Under 44AD, presumed profit is **8% of cash receipts and 6% of digital receipts**. The turnover limit rises to **₹3 crore only if cash receipts are at most 5%** of the total, and bearer cheques count as cash ([ClearTax](https://cleartax.in/s/section-44ad-presumptive-scheme)). Taking **₹2 lakh or more in cash** from one person in a day, in one transaction or for one occasion draws a penalty equal to the amount ([TaxGarden](https://taxgarden.in/blog/cash-transaction-limits-269ss-269t-269st-penalty-india)). The Income-tax Act 2025, in force from 1 April 2026, keeps these rules under new section numbers. Most sources map 269ST to section 186, but one says 221, so the number is unconfirmed ([TaxClue](https://www.taxclue.in/blog/section-269ss-269st-income-tax-act-2025-mapping/); [incorpx](https://www.incorpx.io/blog/cash-transaction-limits-small-business-2026)). The ₹10,000-per-day limit on cash expense payments (old 40A(3)) is also widely understood, but the research did not re-confirm it. The app's P&L already applies the 8%/6% split. It needs mode data it can trust, so that Bank and cheque receipts land in the right bucket.

## One mode per bill breaks reporting and trust

Each bill has a single `PaidAmount` and a single `PaymentMode`, and that mode is applied to the whole paid amount (`Ledger/LedgerService.cs:459-466`). Suppose a customer pays ₹300 in cash and ₹200 by UPI on a ₹500 bill. The shop can either record the whole ₹500 under one mode, which makes the cash count wrong, or put the bill on khata and record two khata payments, which makes the bill look like udhaar. Cheques exist only as a free-text `Reference` on supplier payments. There is no cheque date, cleared or bounced status, or post-dated handling. Card has no mode at all.

Indian billing apps handle this as a matter of course. Vyapar offers cash, UPI, card and bank transfer, and lets one payment be split across several modes ([Vyapar](https://vyaparapp.in/use-cases/payment-integrations)). myBillBook vouchers offer Cash, UPI, Card, Net Banking, Bank Transfer and Cheque ([myBillBook KB](https://knowledge.mybillbook.in/articles/7055186-enhanced-payment-mode-options-in-vouchers-for-mybillbook-users)). Tally holds post-dated cheques out of the books until their date ([Tally PDC](https://help.tallysolutions.com/tally-prime/banking-utilities/post-dated-cheque-managment-tally)) and reconciles bank clearing dates ([Tally FAQ](https://help.tallysolutions.com/faq-banking-tally/)). Cheque reports elsewhere use the statuses Pending, Cleared, Bounced and Cancelled ([Batuly](https://batuly-docs.pages.dev/reports/cheque-reports)). Zoho reopens the invoice when a cheque bounces ([Zoho Books](https://www.zoho.com/books/kb/banking/bounced-check.html)).

The answer to question (2) is yes, separate by mode, but at the payment level, not by making "cash bills" and "UPI bills" different kinds of bill. Credit/khata is not a payment mode. It is the unpaid balance: bill total − sum of payment lines. Each payment line should carry:

- its mode (Cash, UPI, Card, Bank, Cheque)
- its amount
- its reference (UPI UTR, or cheque number, bank and date)
- for cheques, a status

Every report can then group bills into paid in cash, paid digitally, mixed, partly on khata and fully on khata, and can sum receipts by mode. With that in place:

- the 44AD digital base becomes UPI + Card + Bank + cleared cheques
- the Tally export can map Cash to Cash-in-Hand, UPI to the UPI ledger, and Card/Bank/Cheque to Bank Account, instead of sending every non-UPI mode to Cash
- a pending cheque stays out of "collected" until it clears

This also builds customer trust. The research found no study on what makes a khata customer trust a shop. The best evidence is how the leading apps behave, and it points one way. A customer trusts a statement when every payment shows how it was paid and its reference, and when they get a receipt at the moment they pay. Vyapar matches each QR payment to the actual PhonePe transaction and marks it "unlinked" until it is matched ([Vyapar](https://vyaparapp.in/guides/how-to-add-and-link-phonepe-sqr-in-vyapar-app)). Grocery Khata already stores a unique UTR (UPI transaction reference) on UPI payments. Printing it on statements and on the WhatsApp receipt is a cheap way to show the same proof.

## Today's report should be a bill register, not just totals

The app's "today" data is thin:

- **`TodayDto`** carries sales, bill count, cash, UPI, udhaar, collected and outstanding. It has no Bank figure, no bill list and no date parameter (`Ledger/DashboardEndpoints.cs:11-36`).
- **The WhatsApp summary** repeats the same totals.
- **The cash book** accepts any date and opens a bill when you tap a line, but it lists only money lines. A fully-khata bill never appears, and each bill line shows the amount paid, not the bill total (`CashBook.cs:82`).
- **Item-wise sales for one day** exist only if you set the range report to from = to = today (`SalesInsights.cs:52-84`).
- **There is no endpoint that lists bills by date.**

Industry practice is a chronological, voucher-wise day book. Tally's Day Book defaults to today, filters by voucher type, and lists cancelled and post-dated vouchers in exception views ([Tally Day Book](https://help.tallysolutions.com/tally-prime/accounting-financial-reports/day-book-tally/)). Vyapar's Daybook shows each entry's type and payment mode, and its end-of-day view covers sales by product, payment methods, payments in and out, unpaid bills and staff sales ([Vyapar guide](https://vyaparapp.in/guides/how-to-check-transaction-reports-in-vyapar-app); [Vyapar glossary](https://vyaparapp.in/glossaries/pos/what-is-end-of-day-report)). myBillBook's invoice-wise report lists each invoice's number, customer, total, payment status and balance due, and it has a payment-mode-wise view for end-of-day reconciliation ([myBillBook](https://mybillbook.in/s/sales-report/)). These descriptions come from vendor marketing pages. The research found no survey of what kirana owners actually check each day.

A good Today's report, with a date picker so it works for any day, has five blocks:

1. **Header totals by mode:** cash, UPI, card/bank, cheque pending, and khata given, plus collected and returns, with a comparison against yesterday.
2. **Bill register:** every bill, with number, time, customer (or walk-in), item count, total, amount paid by mode, khata part, and who billed it. Tapping a bill opens it. Cancelled bills appear struck through in their own section, never silently removed.
3. **Item-wise sales:** quantities and amounts sold.
4. **Money out:** expenses and supplier payments.
5. **Galla close:** opening, expected, counted and difference.

The WhatsApp share should keep its short summary and add a link to the full register. The register should be available to helpers, but item margins should stay owner-only.

## A prioritised build plan

| # | Build | Why first | Main code touch points |
|---|---|---|---|
| 1 | `GET /bills?date=` bill register plus a Today/Day report screen (date picker, totals, bill list, cancelled section, tap-through, item-wise block reusing the range-report logic) | Directly fills the gap the owner sees, using only data that already exists | New endpoint near `LedgerService`; reuse `SalesInsights` range logic; new screen linked from the Home card |
| 2 | Reject `Bank` on customer bills and khata payments on the server, or map it correctly in reports and the Tally export | Closes a silent misreporting bug with a one-line rule | `LedgerService.cs:90-116`, `GstExport.cs:403`, `Reports.cs:612` |
| 3 | Keep cancelled bills on their original day: show a cancellation or refund line on the day it happened, not a retroactive deletion | Stops counted galla days from changing after the fact | `CashBook.cs:69`, the cancellation path in `LedgerService` |
| 4 | `BillPayment` lines (mode, amount, reference) replacing the single `PaidAmount`/`PaymentMode`, with a split-payment UI on BillScreen; migrate existing bills as one line each | Enables accurate mode reports, split tender and Tally mapping | `LedgerEntities.cs`, `LedgerService.cs:459-535`, cash book, dashboard, reports, export |
| 5 | Add Card and Cheque modes; cheque lines get number, bank, date and a Pending/Cleared/Bounced status, with a pending-cheques list; a bounce reverses the payment and reopens the khata | Matches myBillBook and Tally practice and keeps uncleared cheques out of "collected" | New enum values; Receipts screen; reversal flow |
| 6 | Bank/UPI book view with opening and closing balances, where cash deposits show as a contra between the two books | Lets the owner match bank and UPI statements, not only the drawer | `CashBook.cs` with a book selector |
| 7 | Compliance nudges: warn when one customer's cash for a day nears ₹2 lakh and when a cash expense to one payee exceeds ₹10,000 a day; show cash % of receipts against the 44AD 5% line | Cheap once the mode data is clean | Bill save, Expenses, P&L screen |
| 8 | Trust features: UTR or cheque number and mode on every statement line and on WhatsApp payment receipts | Turns accurate data into proof the customer can see | `PrintScreen.tsx` ledger, receipt share |

Items 1–3 are small and safe, and they can ship before the data-model change. Item 4 is the structural change that makes items 5–8 correct. Item 4 needs care: dashboard, cash book, month, year, P&L, Receipts and the Tally export all read `Bill.PaymentMode` today. The research did not audit the other vertical modules (Trades, Jobs, Dairy, Prepaid), and it did not confirm whether the frontend ever sends Bank for customers. Both need checking before item 4.

## Conclusion

The app's accounting core is closer to Tally than its reports suggest. The append-only ledgers, reversals and drawer formula are right, so the work ahead is about presentation and payment granularity rather than repairing the books. The main design decision is to treat khata as the unpaid remainder of a bill, never as a payment mode, and to record every rupee received as a payment line with a mode and a reference. Split tender, cheque handling, accurate 44AD figures, a correct Tally export and statements customers can trust all follow from that one decision. Meanwhile, a bill register for any date is the quickest visible win, and it needs no schema change at all.
