# Medical (pharmacy) shop end to end: hands-on API testing

Test shop: **QA Medical 7291**, owner phone **9141689771** (password secret123), helper Raju phone 9162617763 (PIN 4826). GSTIN 08ABCDE1234F1Z0. Supplier "Rajasthan Pharma Dist" GSTIN 08AAPFU0939F1ZV. Date of test 2026-11-13, local API http://localhost:5274/api/v1.
All requests and responses are in the scratch log `C:\Users\RAVIMI~1\AppData\Local\Temp\claude\d1244bcb929b0c18\65a193e6-fa51-45d2-ab25-06685c06dc5b\scratchpad\med\log.txt` (scripts s1–s13.py in the same folder). Sources are cited as [API test](log) or as code file:line.

Items made: Paracetamol 500 strip (12%, HSN 30049099, no schedule), Cefixime 200 (H1, 12%), Alprazolam 0.5 (X, 12%), Amoxicillin 500 (H, 12%), ORS sachet (5%), Face cream (18%, 33049910).

## Purchase orders, receiving, batches and stock agreement

### Takeaway
The normal path works: PO draft → place → supplier bill with batch/expiry/MRP, free goods and trade discount gives correct batch quantities, landed unit cost, stock, stock ledger and stock statement. But three paths break the batch = stock rule, and cancelling a supplier bill after its goods were sold or returned is a critical data-corruption defect.

### Cited Findings
- WORKS: PO draft (status draft) → place (status open, pending 150); /pharmacy/reorder then drops ordered items; bill linked with orderId closes the PO. — [API test](log)
- WORKS: Bill RPD/778, Paracetamol 60+6 free @18 → batch PA101 qty 66, cost 16.36 (=18×60/66); 40 @18 less 10% → PA102 cost 16.2; total 11,647.36 = taxable 10,378 + GST 1,269.36. Stock, batch sum, ledger closing and statement agreed for all 6 items. — [API test](log)
- WORKS: past expiry rejected on bill ("enter an expiry month that hasn't passed") and on manual batch receive. — [API test](log)
- **F1 Critical – Purchase cancel after sale/return corrupts stock, batches, supplier due and GST.** Steps: after selling and supplier-returning goods from RPD/778, POST /suppliers/purchases/{id}/cancel {} → 204. Expected: refuse (goods sold/returned, credit note settled) or reverse only what is left. Actual: stock Paracetamol −25.5, Amoxicillin −30, ORS −34, Face cream −2; batches deleted (Alprazolam stock 4 but batch AL302 = 10); supplier due −1,163.40 (supplier credit note 1,400 still counted); GST month input tax fell to 24.60 and payable jumped to 289.53; stock statement value 80. GET /ledger/reconcile still returned []. Code: Ledger/Suppliers.cs:850 CancelPurchaseAsync — stock movement removes the full line quantity (~line 890–892) while batch quantity is clamped at 0 (~line 900), and no check for sold/returned/credit-noted goods. — [API test](log)
- **F2 High – Medicine bought without a batch adds unsellable stock.** POST /suppliers/purchases line for Cefixime (Schedule H1) with no batchNo → 200. Stock 60→65 but batches stay 60; a 62-strip bill is rejected "only 60 in stock" while product shows 65. Expected: batch, expiry and MRP required for medicines (shop type medical / scheduled drugs). Code: Ledger/Suppliers.cs:637 (batch checks run only when BatchNo is given), :730. — [API test](log)
- **F3 Medium – Goods receipt (GRN) has no batch/expiry.** POST /goods-receipts Alprazolam 10 → stock 14→24, batches still 14 until the bill arrives; the 10 are unsellable meanwhile. After the bill with batch AL302 they agree (24/24). Code: Ledger/GoodsReceipts.cs:57 ReceiptLineRequest has no BatchNo/Expiry/Mrp. — [API test](log)
- **F4 Medium – Duplicate supplier bill number accepted.** Second bill "RPD/778" from the same supplier → 200; both appear as Purchase vouchers in Tally. — [API test](log)
- F5 Low – Purchase rate above MRP accepted (Cefixime @130 with MRP 120) with no warning. — [API test](log)
- F6 Low – POST /suppliers response shows gstin null and paymentDays null although they are saved (GET /suppliers shows them). — [API test](log)

### Inferences
- F1 is the most damaging: one tap undoes months of reconciliation and nothing flags it.

### Gaps
- Supplier bill photo reading (/suppliers/purchases/photo) not tested (optional).

## Selling: FEFO, MRP ceiling, prescriptions, H1 register, loose, returns, cancellation

### Takeaway
FEFO, the prescription checks, the H1 register, credit notes back to the right batch and bill cancellation all work. The MRP ceiling is broken by the product-level MRP being overwritten by the latest batch.

### Cited Findings
- WORKS: 50 Paracetamol took PA102 (exp 12-26) 40 then PA101 10; bill line shows "PA102 exp 12-26; PA101 exp 03-27". — [API test](log)
- WORKS: Above-MRP refused at batch level ("batch PA101 has MRP ₹30"). H, H1 and X refused without a prescription; H1/X also need the doctor's address. Helper is also blocked and limited to 10% discount. — [API test](log)
- WORKS: Credit note of 45 on that bill restored PA102 +40 and PA101 +5 (the batches actually sold). Cancel of an H1 bill put 2 back on CF201; the H1 register keeps the row marked cancelled; a credit note on a cancelled bill → 409. Over-stock sale refused. — [API test](log)
- WORKS: Loose half strip (quantity 0.5) sells and takes from the batch. — [API test](log)
- **F7 High – Product MRP is replaced by the latest batch's MRP and blocks legal sales.** Received FC-LOW (MRP 140) via POST /products/{id}/batches while FC601 (MRP 150) is on the shelf → product MRP becomes 140. After FC-LOW sold out, selling FC601 at its printed 150 → 400 "Face cream has MRP ₹140". Same for Paracetamol (product MRP set to 32 from PA102). Expected: the ceiling is the MRP of the batch being sold. Code: Catalogue/Batches.cs:147 (FollowMrpAsync sets product.Mrp = mrp) and Ledger/LedgerService.cs:396 (checks product.Mrp). — [API test](log)
- F8 Medium – Holds and sale orders don't protect stock. Hold of 18 Alprazolam (stock 19), then a 5-strip bill → 201. Sale order of 80 ORS (stock 90), then a 20 bill → 201. Order-today then shows ORS stock 70 with suggested 33, ignoring 80 promised. — [API test](log)
- F9 Low – Schedule X: no Schedule X register and no prescription photo needed at sale; the H1 register lists H1 only. A 6-month-old prescription is not refused (only the missing address is). — [API test](log)
- F10 Low – POST /holds returns 204 with no body (no hold id for the app). — [API test](log)

### Gaps
- Strip↔tablet conversion with unitsPerPack=10 is not used at sale; only decimal strips tested.

## Stock reserve, alerts and expiry returns

### Takeaway
Expiry alerts and supplier expiry returns work at stock level, but the return's value and the supplier credit note's GST are not handled correctly.

### Cited Findings
- WORKS: /batches/expiring listed AM401 (17 days), PA102 (48), AL301 (79) with values at batch cost; /stock/order-today and /pharmacy/reorder list low items. — [API test](log)
- WORKS: POST /suppliers/returns AM401 ×25 → batch and stock to 0, ledger otherOut 25; a second return from the empty batch is refused; supplier due falls only when the credit note is entered (11,647.36 → 10,247.36). A second credit note on the settled return → 204 but due did not fall again. — [API test](log)
- **F11 High – Supplier credit note GST is not taken off input tax.** Credit note 1,400 (= 1,250 + 12% GST) for the expiry return: GST month inputGst stays 1,392.96; Tally Debit Note posts the full 1,400 to "Purchase" with no Input CGST/SGST reversal. Expected: ITC reduced by 150. Code: Ledger/GstExport.cs:175 (supplier credit notes loaded) but not split by tax. — [API test](log)
- F12 Medium – Return "loss" is −150 (shown as a gain) because return value 1,250 is ex-GST while the credit is GST-inclusive. — [API test](log)
- F13 Low – The second credit note on an already-settled return returns 204 silently instead of 409. — [API test](log)
- F14 Medium – POST /stock-movements with an unknown reason ("damaged") → HTTP 500 instead of 400. Valid "damage" works and takes from the earliest-expiry batch first. — [API test](log)

## Money and reports

### Takeaway
The day report, cash book, sales register and GST month agree with each other and with the bills. Pharmacy month and item margins ignore credit notes, so they disagree with P&L.

### Cited Findings
- Bills: 8 standing (4,405), 1 cancelled UPI 240; credit notes 1,350 (cash refund) + 150 (khata). Day report: sales 4,405, cash 3,315, UPI 550, card 40, khata 500, spent 1,350. Cash ledger closing 1,965 (= 3,315 − 1,350). Customer balance 350. Split bill cash 500 + UPI 550 shown correctly in parts and the sales register. — [API test](log)
- GST month: output taxable 2,590.87, tax 314.13 (= 481.65 − credit-note tax 167.52); HSN table by HSN+rate, UQC PCS, quantities net of returns (30049099 = 31.5). Sales register CSV and Tally zip (masters, vouchers incl. Credit Note/Debit Note, summary, GSTR-3B working) match. — [API test](log)
- **F15 High – /pharmacy/month ignores customer credit notes.** sales 4,405, outputGst 481.65, grossProfit 1,466.47, while GST month output is 314.13 and P&L net profit 864.34. Code: Ledger/PharmacyMonth.cs:50–65 (no CreditNotes in the file). — [API test](log)
- F16 Medium – /reports/items shows Paracetamol 70.5 sold, profit 741.51, ignoring the 45 returned; items profit 1,466.47 vs P&L 864.34. — [API test](log)
- F17 Medium – A cash refund appears as "spent"/"expense" in the day report and cash ledger (source "expense", "Refund CN/…") while month expenses = 0; the labels don't match across reports. — [API test](log)
- F18 Low – Stock statement counts a cancelled bill as sold 2 + otherIn 2 (and a credit note as otherIn), which inflates "sold". Dashboard/day "sales" are gross of returns. — [API test](log)
- P&L "purchases" (12,807.96) includes GST and is not reduced by the supplier credit note. — [API test](log)

### Inferences
- The owner sees three different profits for the same month (pharmacy month 1,466.47, items 1,466.47, P&L 864.34).

### Gaps
- Month-close/locking and next-month carry-forward were not tested.

## Relationships (one change reflected everywhere)

### Takeaway
Customer credit notes and bill cancels flow correctly to batches, khata, cash book, GST and Tally. Supplier-side changes do not: purchase cancel (F1), supplier credit note GST (F11), and product MRP (F7) break related data.

### Cited Findings
- Credit note → right batches, khata, cash book, GST, Tally: correct. — [API test](log)
- Purchase cancel → negative stock, deleted batches, negative supplier due, input GST removed while the debit note stays (F1). — [API test](log)
- Batch receipt → overwrites the product MRP for all batches (F7). — [API test](log)

### Gaps
- No batch-edit endpoint was found (only list/receive/expiring in Catalogue/Batches.cs:62–64), so batch correction is only possible by stock adjustment.
