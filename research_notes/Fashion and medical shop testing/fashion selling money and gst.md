# Fashion shop: selling, money and GST (hands-on API testing)

Method: hands-on testing against the running local API (http://localhost:5274/api/v1) on 2026-11-13, plus reading the code in `backend/src/GroceryKhata.Api`. No project code was changed. "Source" for every finding is the API response captured in the scratch logs (`C:\Users\RAVIMI~1\AppData\Local\Temp\claude\d1244bcb929b0c18\65a193e6-fa51-45d2-ab25-06685c06dc5b\scratchpad\fq\log*.txt`, report dumps in `...\fq\out\`) or the named code file:line.

Shops created (type clothes, GSTIN 08ABCDE1234F1Z0):
- **QA Fashion B 5513**, owner phone 9141825466 / secret123, helper Raju 9704617200 / PIN 4826. This shop holds all the results below.
- QA Fashion B 5387, owner phone 9864871687 (first try; the script stopped early on a console encoding error. It has 10 October bills and nothing else).

Data entered (shop 5513): items Kurta ₹1000 (cost 600, 5%, HSN 6211), Jeans ₹2000 (cost 1200, set to 12%, HSN 6203), Saree ₹5000 (cost 3000, 5%, HSN 5407), 100 opening stock each. Customers Meena (khata), Biz Local (GSTIN 08AAPFU0939F1ZV), Biz Mumbai (GSTIN 27AAPFU0939F1ZV, accepted). October bills backdated: cash, UPI, card, split cash 1000 + UPI 2000, khata bill (5000, 1000 paid), walk-in bill with Meena attached later, owner discount (Saree at 4000), B2B card, B2B UPI, inter-state B2B UPI, one bill cancelled, and an Oct 20 bill entered after the November bills. Also kharcha 300 + 200, khata payment 2000 cash and a 1500 cheque (cleared later), cash count and recount on Oct 20. Today (Nov 13): helper bill at 5% off, card bill, Counter 2 bill, three credit notes (UPI refund, exchange, return on a closed-month bill), cash moves, more bills.

## Bills: payment modes, split, khata, walk-in, discounts, returns, cancel, numbering

### Takeaway
Most bill flows work: cash, UPI, card, cash+UPI and cash+card splits, khata bills, attaching a customer later, the helper discount limit, cancel with reason, and credit notes. The problems are bill numbers that go out of date order for backdated bills, refund money sent to the wrong place, and some confusing errors.

### Cited Findings
- WORKS: cash, UPI and card bills; split `payments` cash+UPI and cash+card (parts must add up to `paidAmount`, otherwise 400). Khata bill 5000 with 1000 paid put 4000 on Meena's khata. Attaching a paid walk-in bill to Meena later (with a reason) added a credit and a payment, so her balance did not change. — [log3/log2: POST /bills, /bills/{id}/attach-customer]
- WORKS: helper discount limit. A helper bill at 5% off (950 instead of 1000) was accepted. 50% off was refused: "helpers can take off at most 10% (₹900 or more). Ask the owner." A helper bill backdated to Oct 20 was refused ("Only the owner can enter something older than 7 days"). — [log2]
- WORKS: the discounts report lists the owner's ₹1000 Saree discount (Oct) and the helper's ₹50 (Nov), each with list price, sold price and who gave it. — [/reports/discounts?month=2026-10 and 2026-11]
- WORKS: no number gaps. Refused bills (400) do not use up a number, and the cancelled bill keeps its number (0011) with Status Cancelled, the reason and the cancel date in the sales register. — [sr.csv]
- WORKS: books close. After `POST /books/close {"month":"2026-10"}`, cancelling an October bill, a backdated bill, a backdated kharcha and a backdated khata payment were all refused with 409 "The books are closed up to 31 Oct 2026…". A credit note against the October bill was allowed and dated today (correct). — [log3]
- **[Medium] Bill numbers out of date order for backdated bills (GST document series).** Steps: make bills 0001–0011 dated in October, then 0012–0014 today, then a bill backdated to Oct 20. Expected: a number that keeps the series in date order, or a warning. Actual: the Oct 20 bill got **2026-27/0015**, after the November bills 0012–0014. The October GST month shows `firstBillNo 0001, lastBillNo 0015` even though 0012–0014 are November invoices, and `checks: []` gives no warning. The GSTR-1 document summary for October would then show a range that includes November invoices. — [/gst/month?month=2026-10; sr.csv]
- **[Low] "Bank" and "Cheque" refused as bill payment modes.** `paymentMode:"Bank"` or `"Cheque"` on a bill gives 400 "Choose cash, UPI or card for a bill's payment. A cheque goes on the khata as a payment." A B2B buyer who pays by NEFT has to be recorded as card or as khata plus a payment. This looks like a design choice, but there is no NEFT/RTGS option for a bill. — [log_shop1/log_part1]
- **[Low] Misleading second error on the helper discount refusal.** The same 400 also says `PaidAmount: "Paid amount must be between ₹0 and the bill total."` even though paid (500) equals the line total (500). — [log2]
- **[High] Credit-note refunds use the bill's main payment mode, not how the money actually goes back.** CreditNotes.cs:194 sets `Mode = bill.PaymentMode ?? Cash` on the refund. For split bill 0004 (cash 1000 + UPI 2000), returning the ₹2000 Jeans was booked as a ₹2000 **UPI** refund. There is no field to say "refunded in cash", and a card bill's refund would be booked as card. — [cash-book 2026-11-13: source "expense", "Refund CN/2026-27/0001", mode upi]
- **[Low] Refunds are saved as kharcha (Expense, category Other).** In the cash book they show as `source: "expense"`, and the day report counts them in `spent` (Nov 13 `spent: 4000` is the two UPI refunds). The month report keeps them out of `expenses` (0) and shows them as `returns`, so the day and month screens disagree about what "spent" means. — CreditNotes.cs:194; [/reports/day; /reports/month?month=2026-11]

### Inferences
- The out-of-order numbering comes from one shop-wide counter that hands out the next number when a bill is made, whatever its date.

### Gaps
- I did not test planned offers (`offerId`) or exchange-credit redemption on a new bill (`exchangeNoteId`).

## Transaction history: khata statement, payments, cheques, cash moves

### Takeaway
The customer khata statement is correct (balance 500). The cheque clears into the bank. Backdated cash moves and the whole cash ledger fail with server errors (500).

### Cited Findings
- WORKS: Meena's statement: credit 5000 / paid 1000 (Oct 8), attached bill +1000/−1000 (Oct 9), cash payment 2000 (Oct 16), cheque 1500 (Oct 17) → balance 500. Late entries are flagged `enteredLate: true`. `/ledger/reconcile` returns []. — [custall.json, reconcile.json]
- WORKS: cheque flow. The pending cheque is listed (pendingAmount 1500). `POST /cheques/{id}/clear` puts it in the bank book on the clearing date. — [cheques, bankbook.json]
- **[High] Cash moves with an IST time offset fail with 500.** Steps: `POST /cash-moves {"kind":"Added","amount":5000,"note":"float","occurredAt":"2026-10-20T09:00:00+05:30"}` (the same for `ToBank` and lowercase `added` with +05:30). Expected 201. Actual 500. The same move with `"occurredAt":"2026-11-12T03:30:00Z"`, or with no occurredAt, gives 201. Bills accept +05:30, so the cash-move handler (CashMoves.cs:110-117) seems to pass the offset straight to Postgres `timestamptz`, which needs UTC. That is a likely cause, not confirmed from server logs, which I could not see. Any app that sends local time cannot backdate a cash in/out or a bank deposit. — [log3.txt, log5.txt]
- **[High] `GET /cash-ledger` always returns 500.** Tried with no range, 2026-10-01..31, 2026-11-01..05, 2026-11-06..13 and 2026-11-13..13: every one was 500. — CashMoves.cs:146 onward; [log3, log5]
- **[Low] An unknown cash-move kind gives 500, not 400.** `"kind":"BankDeposit"` and `"kind":"Nope"` both return 500. (The correct names are Added/Removed/ToBank/FromBank, or snake case like to_bank.) — [log2, log3]
- **[Low] Cash moves can only be backdated 31 days.** A move dated Oct 5 (39 days back) was refused "Pick a time in the last month", while bills, kharcha and payments can be backdated further by the owner. — CashMoves.cs:101-104
- **[Medium] A cheque counts as collected on the day it clears, but the khata takes it off on the day it was received.** The 1500 cheque received Oct 17 reduced Meena's balance in October. But October's day report (Oct 17 `khataCollected 0`), the October month report (`khataCollected 2000`, `cheque 0`) and the October Tally export have no receipt for it. It shows up in November (`cheque 1500`), and the **November** Tally zip carries a Receipt voucher dated **20261017**, inside a month that is already closed. — [day_2026-10-17, month.json, month11.json, gst11.zip 2-vouchers.xml]

### Gaps
- Supplier payments and reversing a ledger entry (`/ledger-entries/{id}/reverse`) were not tested.

## Cash flow: cash book, day report, tills, evening cash count

### Takeaway
The day report and the cash book give different "cash" for the same day as soon as a bill is cancelled or cash is moved. The cash count's opening ignores all earlier days' cash and says it came from a count when no count existed.

### Cited Findings
- Day-by-day match (sales, cash, UPI, khata) between the day report and the cash book was exact for Oct 5, 6, 7, 8, 9, 10, 12, 14 and 20. — [out/day_*.json vs cb_*.json]
- **[Medium] The day report and cash book disagree when a bill is cancelled on a later day.** Bill 0011 (Oct 15, cash 1000) was cancelled on Nov 13. Day report Oct 15: sales 0, cash 0 (the bill is removed from its day). Cash book Oct 15: cash 1000. Cash book Nov 13: line `bill_cancelled −1000`. Day report Nov 13 `cash 1950`, cash book Nov 13 `cash 950`. After more moves: day report 2950 vs cash book 2450. The cash-count `cashIn` follows the cash book (950). The owner sees three different cash figures for the same day. — [day_2026-10-15, cb_2026-10-15, log4]
- **[Medium] The cash count opening is 0 and marked "from count" when no count ever existed.** Oct 20 count: `opening 0, openingFromCount true, cashIn 5000, cashOut 200, expected 4800`. Cash from Oct 5–19 (cash book net 1700+1000+1000+1000+4000+1000+2000 = 11,700) is not carried in. `openingFromCount` turns true just because the day's own saved count exists. The code says false should mean "no earlier count, so the screen asks for it". — CashCounts.cs:119-123; [cc save owner response]
- WORKS (math): expected = opening + cashIn − cashOut held on every count (Oct 20: 0+5000−200 = 4800, counted 5000 → +200; recount 5100 → +300, and both counts are kept in `history`). The helper counting a past day was refused 403 "Only the owner can count a past day". The helper could count today. — [cc_20b.json]
- **[Low] An old difference shown next to the new expected amount.** Nov 13 galla: `expected 3050, counted 3000, difference −3050`. The difference is from count time (expectedAtCount 6050), before two ToBank deposits. On screen, counted − expected should be −50. — [/reports/day 2026-11-13 galla]
- WORKS: tills by counter. Nov 13 shows QA Owner (no counter) card 2000, QA Owner "Counter 2" cash 1000, Raju cash 950. — [/reports/day tills]
- **[Low] Cash book `total` leaves out card.** Nov 13 cash book: `cash 2450, upi 6000, total 8450, salesTotal 11950`. Card sales (3000) appear only as lines and have no field of their own. — [log6 cb]
- **[Low] The month report's "cash" includes khata cash collected; the day report and sales register do not.** October: the day reports add up to cash 14,000, and the sales register's Cash column is 14,000, but `/reports/month` says `cash 16000` (adds the 2000 khata payment). So cash+UPI+card+udhaar on the month report = 59,000 against sales of 57,000. — [month.json, sr.csv]

## Card payments

### Takeaway
Card money goes to the bank everywhere it should: day report `card`, month report `card` 15000, sales register "Card or bank", bank book `inBy.card`, and the Tally Bank Account ledger.

### Cited Findings
- Day report Oct 6 `card 5000`, Oct 12 `card 10000`. Month Oct `card 15000`, Nov `card 2000`. The cash book keeps card out of `cash`. — [day/month json]
- Tally walk-in card bill 0003: Dr Bank Account 5000 / Cr Sales 4761.90, CGST 119.05, SGST 119.05. Cash+card bill 0018: Cash 1000 + Bank Account 1000. — [z/2-vouchers.xml, z11/2-vouchers.xml]
- Bank book Nov opening 39,000 = October UPI 24,000 + card 15,000 (checks out). — [bankbook.json]

## Sell reports: month, items, staff, discounts, P&L, year

### Takeaway
October totals agree across the day reports, month report, sales register, GST month and items/P&L: sales 57,000, taxable 54,285.69, cost 34,800, gross profit 19,485.69. The sales-by report ignores `month`.

### Cited Findings
- Day reports summed for October: sales 57,000 = month `sales` 57,000 = sales register total 57,000 = GST month `sales` 57,000. UPI 24,000, card 15,000 and udhaar 4,000 agree everywhere. Bills 11 everywhere (cancelled one left out). — [day_*, month.json, sr.csv, gst.json]
- Item margins: Saree 6 / Jeans 12 / Kurta 4 pieces. Costs 18,000 + 14,400 + 2,400 = 34,800 matches the month statement `costOfGoods`. Profit 19,485.69 matches. Kharcha 500 → net 18,985.69. — [items.json, month.json]
- P&L (year to date): sales 60,950 = 57,000 + 3,950. Returns 1,057.14 = taxable returned 2,857.14 − cost restocked 1,800 (it is net margin lost, not the sale value). That is valid but the label can mislead. `cashReceipts 17950` and `digitalReceipts 42500` do not take refunds off. — [pnl.json]
- Staff report: October QA Owner 11 bills, 57,000. November QA Owner 5 bills, 11,000 and Raju 1 bill, 950 (matches the day report total 11,950). — [staff.json, log6]
- **[Low] `/reports/sales-by?month=2026-10` ignores `month`** and returned the current month (from 2026-11-01 to 2026-11-13, total 3950). It also groups everything under an empty category. — [salesby.json]

## GST: registration, rates, B2B/B2C, inter-state, credit notes, GSTR-3B, sales register, Tally

### Takeaway
GST maths, place of supply (IGST for the Maharashtra buyer) and the garment price slab are right. Tally sales vouchers balance. The Tally credit notes always credit the Cash ledger, and CGST/SGST are split unevenly by a paisa.

### Cited Findings
- WORKS: garment slab (GarmentGst.cs:12 threshold ₹2500). Jeans set to 12%, sold at ₹2000, was billed at 5%. Jeans at ₹3000 was billed at 18% (taxable 2542.37, CGST 228.82). 2 × ₹1500 was 5% (per piece). — [log6]
- WORKS: B2B in-state 08AAPFU0939F1ZV → CGST+SGST. Inter-state 27AAPFU0939F1ZV → IGST 476.19, placeOfSupply 27. `b2bSales 30000`. HSN table split by B2B/B2C with UQC PCS. — [gst.json]
- WORKS: GSTR-3B in November takes credit notes off: output taxable 11,066.17 − 4,761.90 credit-note taxable = 6,304.27; credit notes 3 / ₹5000 / tax 238.10. The sales register lists CN/0001–0003 against bills 0004, 0001 and 0002. — [log6 gst11, sr11b.csv]
- **[High] Tally credit notes always credit "Cash", whatever happened to the money.** GstExport.cs:423 uses the walk-in party `Names["cash"]` as the party ledger. CN/0001 and CN/0003 were refunded by UPI (per the cash book and bank book) and CN/0002 was an **exchange** (no money paid out), yet all three post Cr Cash 2000 / 1000 / 2000. Tally cash would be ₹5,000 below the real drawer, and UPI Collections/Bank ₹4,000 too high. — [z11/2-vouchers.xml]
- **[Medium] Cash moves are missing from the Tally export.** The ToBank deposits (2000 + 1000) and cash added (500 + 500) in November have no Contra vouchers, so Tally Cash and Bank will not match the app's cash book and bank book. — [z11/2-vouchers.xml: only Sales, Credit Note, Receipt and Payment vouchers]
- **[Low] CGST and SGST differ by a paisa.** 5 Jeans at ₹2000 (taxable 9523.81, tax 476.19) is split CGST 238.10 / SGST 238.09. Month totals CGST 1119.07 vs SGST 1119.05 (Oct), 441.92 vs 441.91 (Nov). By law CGST and SGST are equal halves, so the GSTR-3B/GSTR-1 figures differ by paise. — [sr.csv, gst.json]
- WORKS: Tally sales, receipt and payment vouchers all balance (debits = credits). UPI walk-in bills go to "UPI Collections", card to "Bank Account", kharcha to "Staff Welfare" (category Tea), khata bills to the party ledger. — [z/2-vouchers.xml]
- `receipts 6 / receiptValue 34000` in the October GST month counts money received from named customers (the paid part of named bills plus khata payments). It is not a GST figure, but sitting on the GST screen it may confuse. — GstExport.cs:248; [summary-2026-10.csv]

### Inferences
- A November cancellation of an October bill (allowed before the close) quietly changed October's GST figures (`cancelled 1`, sales down by 1000). If October had already been filed, the figures would no longer match the filed return. Closing the books after filing is the only protection.

### Gaps
- I did not open the Tally XML in Tally itself. I only checked that the vouchers balance.
- I could not see the server logs, so the causes of the 500 errors are inferred from the request patterns.
