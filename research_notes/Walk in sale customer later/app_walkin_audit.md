# Walk-in sale with no name or phone: what the Grocery Khata code does today

Paths below are relative to the repo root `C:/Users/Ravi Mishra/source/repos/Grocery_app`. Line numbers are from the working tree on branch feature/phase1-walking-skeleton, 2026-11-10. Nothing in the code was changed.

## Can a bill be saved with no customer, and must it be fully paid?

### Takeaway
Yes. `Bill.CustomerId` can be null (a walk-in), but then the bill must be paid in full. Any udhaar (credit) needs a customer, and the server enforces this in `LedgerService.CreateBillAsync`.

### Cited Findings
- `Bill.CustomerId` is `Guid?` and is documented as "Null for a walk-in cash sale." — [LedgerEntities.cs:171-172](backend/src/GroceryKhata.Api/Ledger/LedgerEntities.cs)
- The rule: `else if (request.CustomerId is null && request.PaidAmount != due)` returns the error "Choose a customer to put the rest on khata." Here `due = total - exchangeCredit`. — [LedgerService.cs:443-452](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs)
- The paid amount must also be between 0 and `due`. Bank or cheque cannot pay a bill (cash, UPI or card only). Split payments are allowed, up to 4 parts. — [LedgerService.cs:445, 492-503](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs)
- `LedgerEntry` rows (Credit, Return for an exchange, one Payment per payment mode) are written only `if (bill.CustomerId is { } billCustomerId)`. A walk-in bill writes no khata lines at all. Its money lives only on the Bill row (`PaidAmount`, `PaymentMode`, `Payments` JSON). — [LedgerService.cs:550-587](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs)
- Stock movements are written whether or not there is a customer. — [LedgerService.cs:589+](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs)
- The day report shows "on khata" as 0 for a null customer: `r.b.CustomerId is null ? 0 : Math.Max(0, Total - PaidAmount - ExchangeCredit)`. — [DayReport.cs:72](backend/src/GroceryKhata.Api/Ledger/DayReport.cs)
- The cash book reads bill payments from the Bill rows (`BillPayments.Parts(b.PaymentMode, b.PaidAmount, b.Payments)`), with a left join to customers. The customer name is null for a walk-in. — [CashBook.cs:86-101](backend/src/GroceryKhata.Api/Ledger/CashBook.cs)
- Sales insights count walk-in bills separately (`WalkInBills = count(CustomerId == null)`). The per-customer insights leave them out. — [SalesInsights.cs:130, 156-169](backend/src/GroceryKhata.Api/Ledger/SalesInsights.cs)
- Other modules follow the same pattern. A confirmed booking needs a customer, because the advance goes on their khata ([Bookings.cs:227](backend/src/GroceryKhata.Api/Ledger/Bookings.cs)). Estimates have a free-text `PartyName` "For a walk-in with no khata: the name to print" ([Estimates.cs:24, 118](backend/src/GroceryKhata.Api/Ledger/Estimates.cs)). Salon appointments default the name to "Walk-in" ([Appointments.cs:171](backend/src/GroceryKhata.Api/Ledger/Appointments.cs)).

### Inferences
- Money and stock are fully recorded for a walk-in sale. Only the khata (credit) side is missing.

### Gaps
- I did not check whether the frontend BillScreen also blocks a part-paid walk-in before submit, or relies only on the server error.

## Is there any way to attach a walk-in bill to a customer later, and what would moving it mean?

### Takeaway
No. I found no endpoint or screen that changes a saved bill's `CustomerId`. The only bill endpoints are get, cancel, share link and prescription photo. Today the only fix is to cancel the bill (owner only) and make a new one with the customer, which also gives it a new bill number.

### Cited Findings
- Bill endpoints: `GET /bills/{id}` and `POST /bills/{id}/cancel` in [LedgerEndpoints.cs:30, 43](backend/src/GroceryKhata.Api/Ledger/LedgerEndpoints.cs); `POST /api/v1/bills/{id}/link` in [BillLinks.cs:26](backend/src/GroceryKhata.Api/Ledger/BillLinks.cs); `/bills/{id}/prescription-photo` in [Prescriptions.cs:61](backend/src/GroceryKhata.Api/Ledger/Prescriptions.cs). A search for MoveBill, AttachCustomer and ReassignCustomer found nothing.
- `CancelBillAsync` (owner only, reason of 3 to 200 characters):
  - It sets `CancelledAt`, `CancelReason` and `CancelledByUserId`.
  - It writes a Reversal `LedgerEntry` for each unreversed khata line, and stock Adjustment movements that bring the stock back.
  - The bill number stays used.
  - It refuses if any items were returned, the bill was an exchange, or a credit note exists.
  - [LedgerService.cs:669-730](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs)
- The cash book counts the payments of a bill cancelled that day as an outflow: `touched.Where(b => b.CancelledAt >= start && ...)`. — [CashBook.cs:101](backend/src/GroceryKhata.Api/Ledger/CashBook.cs)
- GST:
  - `BuyerGstin` and `PlaceOfSupply` are set once, when the bill is created, by `TaxLines`, from the customer's GSTIN. A walk-in gets null, so place of supply falls back to the delivered-to state or the shop's state, and the IGST vs CGST/SGST split follows from that. — [LedgerService.cs:528-533, 872-880](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs)
  - The GST export calls a bill B2B only when `BuyerGstin` is valid, and B2C otherwise. Tally gets `PARTYGSTIN` and the place of supply from these fields. — [GstExport.cs:216-225, 364-365, 509-510](backend/src/GroceryKhata.Api/Ledger/GstExport.cs)
- Bill view and print: the BillDto carries the customer balance, `BuyerGstin` and `PlaceOfSupply` ([LedgerService.cs:663, 914](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs)). The public share link strips `CustomerId` and the balance, and shows the customer name ([BillLinks.cs:37](backend/src/GroceryKhata.Api/Ledger/BillLinks.cs)).

### Inferences
- An "attach later" for a fully paid walk-in bill would need to add, at the bill's date (or now, marked as entered later), one Credit line for the total and one Payment line per payment part. That nets to zero. The customer's balance stays the same, and their statement gains the purchase history.
- The cash book and day book read Bill rows, not ledger lines. So attaching a customer should not change the money totals, as long as the Bill's `PaidAmount` and `Payments` stay the same. The day book would then show the customer name, because it joins on `CustomerId`.
- GST:
  - If the attached customer has a GSTIN, the bill would turn from B2C into B2B.
  - Its place of supply, and possibly the IGST vs CGST/SGST split, could change.
  - That changes GSTR-1 for a period that may already be filed. Code that re-runs `TaxLines`, or a rule against changing the buyer after filing, would be needed. (Uncertain: I did not check for any filing lock.)
- Attaching udhaar after the fact (a bill that was part paid with no name) is impossible today, because the server rejects it at creation.

### Gaps
- I did not check whether a CashLimits or Section 269ST check ([CashLimits.cs:34-37](backend/src/GroceryKhata.Api/Ledger/CashLimits.cs), which sums a customer's cash bills per day) would need to re-run when a bill is attached.

## Can the bill screen create a customer with only a name or only a phone? Is there a Walk-in, Cash or "Name later" option?

### Takeaway
On the server, a customer needs a name and the phone is optional. In the UI, typing only a phone works, because the phone is copied in as the name. There is no "Name later" or "unknown buyer" option for udhaar, and no Walk-in or Cash party record. "Walk-in" is only a display label for a bill with a null customer.

### Cited Findings
- `CreateCustomerAsync`: the name must be 1 to 120 characters ("Enter the customer's name."). The phone is optional but must be valid if given. — [LedgerService.cs:29-56](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs)
- `CustomerFinder.startAdding`:
  - Typed text of 6 or more digits pre-fills the phone (last 10 digits); anything else pre-fills the name.
  - `saveNew` sends `onCreate(adding.name.trim() || phone, phone)`, so a phone-only customer is saved with the phone as its name.
  - A phone that is not 10 digits is rejected.
  - [CustomerFinder.tsx:17-32](frontend/src/components/CustomerFinder.tsx)
- BillScreen wires `onCreate={(name, phone) => addCustomer(shopId, name, phone)}`. — [BillScreen.tsx:722](frontend/src/screens/BillScreen.tsx)
- Held bills with no customer are labelled `t('hold.walkIn')` = "Walk-in (cash)". — [BillScreen.tsx:527](frontend/src/screens/BillScreen.tsx); [en.ts:76](frontend/src/i18n/en.ts)

### Inferences
- A workaround exists today: create a placeholder customer named "Unknown 1" (name only) to give udhaar. It leaves a junk party with no contact and no proof of who owes.

### Gaps
- I did not check whether the Customer has a uniqueness rule on name or phone.

## What audit trail exists, and what fraud and accuracy risks would "attach later" create?

### Takeaway
The khata is append-only. Changes are new Reversal rows that point to the original, with a user, time and reason. Bills are never edited or deleted, only cancelled. An "attach later" that edits `Bill.CustomerId` would be the first in-place change to a bill's party, so it needs its own audit record and limits.

### Cited Findings
- `ReverseEntryAsync`:
  - It refuses for lines that belong to a bill ("Cancel the bill, or take the goods back on a credit note").
  - After 15 minutes only the owner can reverse, and must give a reason that the customer sees.
  - Removing a UPI payment always needs a reason.
  - The reversal row has `ReversesEntryId`, `CreatedByUserId` and `OccurredAt = now`.
  - [LedgerService.cs:240-310](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs)
- A bill cancel records who, when and why, and reverses the lines instead of deleting them. — [LedgerService.cs:669-715](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs); [LedgerEntities.cs:220-225](backend/src/GroceryKhata.Api/Ledger/LedgerEntities.cs)
- `ReconcileAsync` compares the stored `Customer.Balance` with the sum of ledger lines. — [LedgerService.cs:831-833](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs)
- Backdating: helpers can backdate at most 7 days (`HelperBackdateLimit`). Entries recorded late are marked "entered later". — [LedgerService.cs:58-62, 454](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs)

### Inferences (risks, not code facts)
- **Paid becomes owed.** If attaching lets staff add only a Credit line (or change `PaidAmount`), a cash sale that was really paid can be turned into a debt on someone's khata. Staff could then pocket the drawer cash. The safeguard: an attach should copy the Payment lines from the bill's own `Payments` and never change `PaidAmount`. Any unpaid part must have been fixed at sale time.
- **Wrong person charged.** A bill could be attached to the wrong or an unrelated customer. Customers see their statement and can raise disputes ([Disputes.cs](backend/src/GroceryKhata.Api/Ledger/Disputes.cs)). An owner-only rule or a time window, a logged reason, and a customer notification would match the existing reversal rules.
- **GST changes after filing.** B2C becomes B2B, as described in the GST findings above.
- **Cash-limit evasion.** Splitting cash sales across walk-in bills and attaching them later can hide per-customer cash totals.
- **Double attach or re-attach.** This needs the same once-only, atomic claim pattern that `CancelBillAsync` uses with `ExecuteUpdateAsync`.

### Gaps
- There is no generic audit-log table in what I read. Unverified: whether an `AuditLog` entity exists elsewhere.
