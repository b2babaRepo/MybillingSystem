# Billing correctness review (live main 63c716d) — limited-depth pass

Scope actually covered: Ledger/LedgerService.Bills.cs (create/cancel/numbering/tax), LedgerService.FinancialYear, GiftVouchers.RefundAsync, Books close. NOT covered: promotions parity, credit notes offline, stock imports/opening stock, messages, background services, Tally export details. No tests run.

## 1. CONFIRMED (High) — Exchange slip pays out cash refund AND keeps credit on the slip
File: backend/src/GroceryKhata.Api/Ledger/LedgerService.Bills.cs:193 and :331-334 (Spent update at :459-460)
- :193 `exchangeCredit = Math.Min(exchange.Total - exchange.Spent, total)`; comment says excess "stays on the slip for next time (no cash change)".
- :331 `if (exchange.Total > total) db.Expenses.Add(Amount = exchange.Total - total, Mode = Cash, "Refund ... (exchange)")`.
- :459 only advances Spent by exchangeCredit.
Scenario: return slip ₹500 (Spent 0), new bill ₹100. exchangeCredit=100, Spent→100, a ₹400 cash refund expense is booked, and the slip still has ₹400 usable. Next bill ₹400 against the same slip books no refund but consumes the ₹400 again -> ₹400 given twice; cash book shows ₹400 out that never left (or customer actually gets cash and still has credit). Also ignores prior Spent: slip 500 spent 300, bill 100 → refund 400 though only 200 remained.
Fix: pick one model. Either drop the expense (slip keeps balance), or refund `(Total - Spent) - exchangeCredit` and set Spent = Total in the same conditional update.

## 2. CONFIRMED (Medium) — Bill numbering financial year taken from server clock, not bill date
LedgerService.Bills.cs:327 `bill.FinancialYear = FinancialYear(clock.GetUtcNow())` while OccurredAt is the (possibly backdated, owner-allowed via CheckBackdate) request date.
Scenario: owner on 2 Apr 2027 backdates a bill to 30 Mar 2027 → numbered in series 2027-28 but dated in FY 2026-27; FY 2026-27 series gets a gap/out-of-order sequence and GST invoice series per FY is wrong.
Fix: `FinancialYear(occurredAt)`.
(FinancialYear itself converts to IST correctly, LedgerService.cs:507-512.)

## 3. Checked, looks correct
- Bill number allocation: atomic INSERT .. ON CONFLICT DO UPDATE ... RETURNING (LedgerService.Bills.cs:805-813), taken just before commit; concurrency-safe. Gaps occur on rollback (negative placeholder then rollback consumes counter? number taken inside transaction, so rollback also rolls back counter — no gap).
- Cancel is idempotent via conditional ExecuteUpdate on CancelledAt (:551-557); blocks returned/exchanged bills; reverses khata, loyalty, vouchers, stock, batches, serials.
- GST tax split per line with paise rounding, SGST = tax − CGST so no paisa loss (:654-660).
- Books close uses IST today (Books.cs:83-87); GST month uses IndiaTime.Month.

## PLAUSIBLE (not verified)
- GiftVouchers.RefundAsync (GiftVouchers.cs:136-143) restores balance with no expiry/cancelled-voucher check; refund on a since-expired voucher silently lands nowhere usable.
