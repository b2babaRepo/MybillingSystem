# API retest of the fashion and medical fixes (2026-11-13)

Tested against the running local API at http://localhost:5274/api/v1, using new test shops only. The scripts are in the session scratchpad (`rt.py`, `m2.py`).

## Shops and phones created (password secret123, helper PIN 4826)
| Shop | Type | Owner phone | Helper (Raju) phone | Used for |
|---|---|---|---|---|
| QA Retest clothes 2092 | clothes, GST 08ABCDE1234F1Z0 | 9766209855 | 9230345524 | items 1a/1c, 2, 3a, 4, 6, 7, 11, 12, 13 |
| QA Retest clothes 4276 | clothes, GST | 9906639391 | 9338398266 | aborted run (script encoding error), empty |
| QA Retest clothes 7480 | clothes, GST | 9264938706 | 9845542321 | items 8 (clothes helper), 9a |
| QA Retest medical 7173 | medical, GST | 9262686848 | 9678231390 | items 5, 8, 9b (its 1b run was invalid, see below) |
| QA Retest medical 6446 | medical, GST | 9824394793 | 9267013599 | items 1b, 5 sale, 10, 3b |

Supplier on each shop: "Jain Traders", GSTIN 08AAPFU0939F1ZV.

## Results
| # | Check | Result |
|---|---|---|
| 1a | Clothes: cancel a supplier bill after a return | PASS |
| 1b | Medical: cancel a supplier bill after a sale | PASS |
| 1c | Cancel a bill whose goods are all still in stock | PASS |
| 2 | Cash ledger after two counts; cash move at +05:30 | PASS |
| 3a | Hold limits | PASS |
| 3b | Reorder counts held stock as not free | PARTIAL (see below) |
| 4 | Godown shelf limit and godownId billing | PASS |
| 5 | Batch rules and older MRP | PASS |
| 6 | UPI refund in the cash book and Tally | PASS |
| 7 | Supplier credit note GST | PASS |
| 8 | Helper limits | PASS |
| 9 | Master list names and schedules | PASS |
| 10 | Credit note in the pharmacy month and item margins | PASS |
| 11 | Day report cash vs cash book | PASS for the cancel fix; new mismatch found |
| 12 | outOfOrder check | PASS |
| 13 | Tally Contra and Receipt for cash moves | PASS |

### 1. Supplier bill cancel
- **1a clothes (PASS).** Shirt starts with no stock. Bought 5 @300, `POST /suppliers/returns` sent 2 back, and the credit note was saved with `{"creditNoteNo":"CN-R1","amount":600,"gst":0}` (204). `POST /suppliers/purchases/{bill}/cancel` returned **409**: "Shirt from this bill was already sold, returned or written off, so the bill can't be cancelled. Send back what is left as a supplier return..." Stock was 3 before and after. The supplier due was 900 before and after. `GET /ledger/reconcile/stock` returned `[]`.
- **1c (PASS).** A second bill for 2 @300, with nothing sold, cancelled with 204. Stock went back to 3 and reconcile returned `[]`.
- **1b medical (PASS, shop 6446).** Paracetamol 500 (schedule h). Bill A1 had 10 @20 with MRP 30; bill B2 had 10 with MRP 28. A sale of 3 @30 with a prescription was saved (201). Cancelling bill A1 returned **409** with the same message. Before and after the cancel: stock 17 -> 17, supplier due 448 -> 448, batches A1=7 and B2=10 unchanged, reconcile `[]`.
  - The first 1b run on shop 7173 was not valid. Its sale had no prescription, so it was refused with 400, and the cancel of an untouched bill then succeeded with 204. That is correct behaviour and counts as one more pass for 1c.

### 2. Cash ledger (PASS)
- `POST /cash-count {"opening":100,"counted":90}` returned 200. A second count `{"counted":100}` returned 200 (opening 100, expected 100, difference 0).
- `GET /cash-ledger` returned **200** (in 100, closing 100).
- `POST /cash-moves` with kind "added", amount 200 and occurredAt `2026-11-13T11:45:08+05:30` returned **201**. It was stored as 06:15:08Z.

### 3. Holds
- **3a (PASS).** Saree with stock 4. A hold of 3 returned 204. A second hold of 3 returned **400**: "Only 1 of Saree is free to keep aside". A hold of 1 with until=2026-11-12 returned **400**: "Keep it aside until today or a later day."
- **3b (PARTIAL, medical shop 6446).** Amoxicillin 500 has stock 5 and reorderLevel 3.
  - With 4 held, free stock is 1, which is below the reorder level. `GET /pharmacy/reorder` returned `[]` and `GET /stock/order-today` returned count 0. The item was **not suggested**.
  - With 5 held, free stock is 0. Both lists showed the item, with suggested 3.
  - So held stock is counted only in the `free <= 0` test. The reorder-level test in `PharmacyAssist.NeedsAsync` (backend/src/GroceryKhata.Api/Ledger/PharmacyAssist.cs, around line 147) uses `p.Stock <= level` rather than `free <= level`, so stock that is held but still on the shelf hides a reorder.
  - The rate-based reorder point (`free + onOrder <= rop`) does use free stock.
  - Clothes shop: order-today was empty with Saree stock 4 and 3 held. There was no reorder level and no sales, so this was expected.

### 4. Godown (PASS)
- 3 of the 4 Saree pieces were moved to "Back room" (200). Free stock on the shelf was 1 after the earlier hold of 3.
- A normal bill for 2 returned **400**: "Only 1 of Saree is on the shop shelf; 3 is in the godown. Bring it to the shop first, or bill it f[rom the godown]..."
- The same bill with `"godownId"` returned **201** (total 2000). Product stock afterwards: 2.

### 5. Medical batches (PASS)
- A supplier bill line for scheduled (h) Paracetamol with no batch returned **400**: "Paracetamol 500 is kept by batch: enter its batch number, expiry month and MRP."
- Cetirizine 10 (no schedule, first bought with batch C1) was then bought with no batch: **400**, same message.
- After batches with MRP 30 and then 28, the item MRP is **30**. A sale of 3 @30 with a prescription was allowed (201). Without a prescription it is refused, which is the expected schedule H rule.

### 6. UPI refund (PASS)
- Kurta (5% GST) sold for 1050 by UPI. Credit note with `"refundMode":"upi"` returned 200.
- Cash book before: SpentCash 0, SpentUpi 0. After: **SpentCash 0, SpentUpi 1050**.
- Tally Credit Note voucher: `UPI Collections No 1050.00 / Sales Yes -1000.00 / Output CGST Yes -25.00 / Output SGST Yes -25.00`. The money side is UPI Collections, not Cash.

### 7. Supplier credit note GST (PASS)
- GST month InputGst: 0 at the start, **300** after the bill (10 x 600 @5%), and **270** after the return and the credit note `{"creditNoteNo":"CN-1","amount":630,"gst":30}`.
- Tally Debit Note: `Jain Traders Yes -630.00 / Purchase No 600.00 / Input CGST No 15.00 / Input SGST No 15.00`. Input CGST and SGST are credited.

### 8. Helper (PASS)
- Helper `POST /stocktakes` counting Paracetamol at 500 returned **400**: "This count adds ₹9800 of stock, more than [the limit]..."
- Helper `GET /reports/stock` returned 200 with `costPrice: null` and `value: null` on every item, on both the medical shop and the clothes shop. The top-level `value` shows 0 rather than null. That is harmless, but the field still exists.

### 9. Master list (PASS)
- **Clothes (shop 7480).** Picked Belt (बेल्ट), Cap (टोपी) and Gamchha (गमछा). `from-master` returned 200 and created English names: Belt 28 to Belt 42, "Cap Free size" and "Gamchha Free size". Size variants are added automatically. There were no Hindi names.
- **Medical.** "Azithromycin 500 mg (strip of 3)" has schedule null in the master list and was created with **schedule "h"**. The medical master list for this trade had no Cefixime entry, so Cefixime was not tested.

### 10. Credit note in reports (PASS, shop 6446)
3 Paracetamol were sold @30 (12% GST included), then a credit note for 1 was raised.
- `/pharmacy/month`: sales 90 -> 60, salesTaxable 80.36 -> 53.57, outputGst 9.64 -> 6.43, costOfSales 60 -> 40, grossProfit 20.36 -> 13.57.
- `/reports/items`: quantity 3 -> 2, sales 80.36 -> 53.57, cost 60 -> 40, profit 20.36 -> 13.57.
- New issue: **cashReceipts stayed at 90** after the cash refund of 30. Either the refund is not taken off, or the field is gross receipts. Worth checking.

### 11. Day report vs cash book (fix PASS, new mismatch found)
Tee bill for 500 cash was entered yesterday. Today: 2 x 500 cash was sold, then yesterday's bill was cancelled (201).
- `/reports/day` totals.cash = **2500**. This is 2000 (godown bill) + 1000 (Tee) - 500 (cancel refund). The cancel was correctly counted today.
- `/cash-book` cash = **2700**. The extra 200 is the "cash_added" move from item 2.
- In the regression test scenario (bills only), the two figures agree.
- **New issue A:** on a day with a cash move, the day report cash does not equal the cash book cash, because the day report leaves out "added" cash moves.
- **New issue B:** the cash book included +200 "added" but did not seem to take off the 5000 "to_bank" move made the same day (cash 2700, not -2300). This was not looked into further. It needs checking whether to_bank is meant to show in the cash book.

### 12. outOfOrder (PASS)
- Bills dated today were entered first. A bill backdated to 2026-11-01T06:00Z was then entered and got billNo 2026-27/0003.
- GST month checks: `[noRate 1, noHsn 3, outOfOrder 1]`.

### 13. Tally cash moves (PASS)
The zip for 2026-11 returned 200 and contained 1-masters.xml, 2-vouchers.xml, summary csv and READ-ME.
- Receipt voucher: `Cash Yes -200.00 / Capital Account No 200.00` (the "added" move).
- Contra voucher: `Bank Account Yes -5000.00 / Cash No 5000.00` (the "to_bank" move).

## New problems noted
1. Reorder (item 3b): the reorder-level test uses total stock rather than free stock, so held stock hides an item that is at or below its reorder level (PharmacyAssist.NeedsAsync).
2. Day report cash leaves out cash moves ("added"), so it differs from the cash book on such days (2500 vs 2700).
3. The cash book seems not to subtract a same-day "to_bank" move. Unconfirmed.
4. `/pharmacy/month` cashReceipts is not reduced by a cash refund on a credit note (90 stays 90 after a 30 refund).
5. Minor: helper `/reports/stock` hides cost per item, but the top-level `value` field is 0 rather than null.
