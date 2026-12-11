# Fashion shop: buying and stock (hands-on API test)

Test shop: **QA Fashion A 1614**, owner phone **9404267397** (password secret123), GSTIN 08ABCDE1234F1Z0, type clothes. Helper "Raju" phone +919682087597 PIN 4826.
API: http://localhost:5274/api/v1, tested 2026-11-13. Scripts: scratchpad p1.py to p9b.py (Python urllib). All evidence below is from real responses ("Source: live API").
Items: Cotton Shirt M/Blue (EAN 8901000000019, reorder 5), Cotton Shirt L/Blue (8901000000026, reorder 5), Denim Jeans 32/Black (8901000000033, reorder 3), Silk Saree Red (reorder 2). Supplier A (GSTIN 08AAPFU0939F1ZV), Supplier B (no GSTIN). Godown "Back Godown".

## Placing orders, on-order counts, goods to come

### Takeaway
Draft, edit, place, split across two suppliers and late tracking all work, and "coming" counts agree between the order list, goods-in list, goods to come and stock statement. There are some smaller gaps: a draft reports a "placed" stage, past expected dates are accepted, the item record has no on-order field, and the variant names are hard to tell apart.

### Cited Findings
- WORKS: draft PO #1 (shirtM 10, jeans 6) edited to shirtM 12 and placed. Pending 18. Order #2 to Supplier B for shirtM 8. The stock statement then showed shirtM `coming: 20.0` and `lateOrder: true` (expected 2026-11-01). Goods-to-come showed daysLate 12 / 681 / 0. — Source: live API (POST /suppliers/orders, /place, GET /reports/stock, /goods-to-come)
- WORKS: order-today and /pharmacy/reorder leave out items with enough coming (shirtM, jeans and saree were left out, and only shirtL with 0 stock and 0 coming was listed). — Source: live API
- LOW, Orders: a draft order comes back with `"status":"draft"` and `"stage":"placed"`. Expected: stage draft or null. Steps: POST /suppliers/orders with draft:true. — Source: live API; Ledger/PurchaseOrders.cs / GoodsTracking.cs
- LOW, Orders: an order created with expectedOn 2025-01-01 (in the past) is accepted. It is late at once (daysLate 681). Expected: a warning or rejection. — Source: live API
- MEDIUM, Item screen: ProductDto (GET /products) has no on-order or coming field. "Coming" exists only on /reports/stock, so the item screen can't show it without a second call. — Source: live API
- MEDIUM, Clothes variants: size and colour are stored (`size: M`, `colour: Blue`), but `name` stays "Cotton Shirt" for both M and L. order-today, reorder, goods-in, arrivals, lots, holds and stock statement show only `name`, so two identical "Cotton Shirt" lines can't be told apart. Expected: the size and colour joined into the display name. — Source: live API
- LOW, Reorder: /pharmacy/reorder uses the label `"medicine"` for clothes items. `lastRate` is null even after bills at 450 and 440. — Source: live API; Ledger/PharmacyAssist.cs:33
- LOW, Supplier add: POST /suppliers with a gstin returns `"gstin": null` in the response, but GET /suppliers/{id} shows it saved. — Source: live API; Ledger/Suppliers.cs (AddAsync DTO)
- LOW, Item add: a barcode with a bad check digit gives "Check the barcode: 4 to 30 letters and digits, with the right last digit". This is correct, but in-house tag numbers like 890100000001 are refused. Duplicate barcode is refused properly. — Source: live API
- LOW, Orders: a placed order can't be edited at all (409 "already placed"), not even the expected date. Expected: allow editing the expected date or quantity on a placed order. — Source: live API
- Follow-up POST returned 400 "Keep the note under 300 letters" for body {"note":"called"} (my field name was probably wrong; the error text is misleading). Snooze works (204). — Source: live API

### Inferences
- Counts agree. The two weak points are naming (variants) and the missing on-order field on the item.

### Gaps
- I did not look up the follow-up request field name.

## Receiving, bills, close short, cancels

### Takeaway
Stock, the ledger and the stock statement stayed in step through the receipt (with damage), the bill against the receipt, the direct bill, close short and receipt cancel. Two serious defects were found: cancelling a bill after a supplier return/credit note double-reverses stock and money, and lot "left" double-counts damaged units. Valuation is changed after the fact.

### Cited Findings
- WORKS: receipt #1 on PO #1 (shirtM 12 with 2 damaged, jeans 4, plus extra shirtL 3). Stock went shirtM 10, jeans 4, shirtL 3. The ledger shows purchase +12 and a damage adjustment −2 linked to "receipt #1". Arrivals flag shirtL `extra: true`. PO pending is 2. Supplier balance is unchanged (0) until a bill. — Source: live API
- WORKS: bill A-101 against receipt #1 (qty 10/4/3 at 450/700/450, 5% GST, freight 340). Stock is unchanged (no double add). Supplier A due 9082.5 = 8650 + 432.5 GST. Billing the same receipt twice is refused. Cancelling a billed receipt is refused ("cancel the bill first"). — Source: live API
- WORKS: direct bill B-1 (shirtM 5, paid 1000) on PO #2. Stock +5, PO received 5/8, supplier B due 1310. Receipt #2 (3) closed PO #2, and cancelling it reopened it (pending 3) and took 3 back off stock. Close short of jeans (`{"productId":..., "reason":"out_of_stock"}`) closed PO #1 with shortClosed 2. Cancelling bill A-101 put the receipt back as open, kept the stock and brought supplier A to 0. — Source: live API
- **CRITICAL, Bill cancel after supplier return/credit note**: Steps: direct bill B-1 for shirtM 5 (₹2310 incl GST, paid 1000). POST /suppliers/returns shirtM 2 to B. POST /suppliers/returns/{id}/credit-note amount 924. Then POST /suppliers/purchases/{B-1}/cancel. Actual: the cancel takes all 5 units out of stock (ledger "purchase 0 in, 5 out, balance 1.0") even though 2 had already gone back to the supplier, so 7 units left for 5 received. Supplier B balance became **−1924** (bill_cancelled −2310, credit_note −924 still there, payment −1000). Expected: the cancel is blocked while a return or credit note exists against the lot, or it reverses only the net units and money (supplier should owe 1000). Cause: CancelPurchaseAsync works the reversal from the bill lines less receipt quantities and never looks at SupplierReturns or credit notes. — Ledger/Suppliers.cs:850-910 (reversal at ~line 892, `Quantity = -(line.Quantity + line.FreeQuantity - line.FromReceipt)`)
- **HIGH, Lot profit "left" double-counts damage**: receipt shirtM 12 with 2 damaged, then billed 10 good units. GET /suppliers/purchases/{A-101}/landed shows shirtM `units 10.0, sold 0, left 8.0` while actual stock is 10. Expected: left 10. Cause: FIFO lots take the receipt's 12 in, and the damage −2 is used up against the lot, but Units/Left are worked from the bill's 10, so the damage is taken off twice. — Ledger/Suppliers.cs:485-540 (FifoAsync) and LotAsync
- MEDIUM, Order vs damage: PO line shirtM shows received 12 of 12 (fully received) although 2 came damaged. The 2 bad units are not counted as still to come or as short, and nothing prompts a replacement or debit note. — Source: live API
- MEDIUM, Over-receipt: PO #4 ordered saree 2. A receipt of 9 is accepted silently, the order shows received 9 of 2 and closes, and the arrival is not flagged extra (only items that aren't on the order get `extra`). — Source: live API
- MEDIUM, Valuation changed after the fact: after bill B-1 at 440, the stock statement re-valued all shirtM stock at 440 (value 6600 for 15 units, 10 of which landed at 467.69). `lostValue` for the 2 damaged changed from 935.38 to 880. After bills A-101 and B-1 were cancelled, the items keep the cost price from the cancelled bills (shirtL 467.69, jeans 727.51). — Source: live API (/reports/stock costPrice)
- LOW, Landed charges: landedTotal 8990.01 vs goods 8650 + freight 340 = 8990 (rounding paisa). Freight marked unpaid is not added to any supplier or party balance, so it is not tracked as owed anywhere. — Source: live API
- MEDIUM, Validation: POST /suppliers/orders/{id}/close-short with body `{"reason":"supplier out"}` (no productId, bad enum) returns **500** instead of 400. — Ledger/Arrivals.cs:135 (CloseShortRequest(ProductId, ShortReason) binding)
- LOW: the stock ledger line for a supplier return has `docLabel: null` (no link to the return or supplier). — Source: live API
- Note: GET /suppliers/returns hides settled returns by default (needs ?all=true). This is by design (SupplierReturns.cs:84), but a return looks "missing" right after its credit note.

### Inferences
- Any shop that returns goods and later finds a bill error is exposed to the critical bill-cancel bug.

### Gaps
- I did not test add-charges-later on an open-month bill (only on a closed-month bill, which was correctly blocked), or split by units.

## Stock match: stocktake, godowns

### Takeaway
total = shelf + godowns always held arithmetically, but the shelf can go negative. A "from godown" sale silently takes stock from the shelf. Helpers can freely rewrite stock.

### Cited Findings
- WORKS: shelf→godown transfer of 6 shirtM gave total 15, shelf 9, godown 6. Moving more than is there is refused ("Only 9 of Cotton Shirt is there to move"). A receipt into the godown (saree 4) put godown 4, shelf 0. A stocktake of shirtL counted 2 vs 3 gave a count_correction −1, and the ledger agrees. — Source: live API (/godowns/stock, /stocktakes)
- **HIGH, Shelf goes negative**: saree has 4 in the godown and 0 on the shelf. POST /bills saree 3 with no godownId is accepted, and /godowns/stock shows `total 1.0, shelf -3.0, godown 4.0`. Expected: block, warn, or pick from the godown. — Source: live API
- MEDIUM, Godown sale spill: POST /bills shirtM 7 with godownId (godown has 6) is accepted. Godown → 0 and shelf 9 → 8 without a word. The bill claims it came from the godown. — Source: live API
- HIGH, Helper permissions: helper Raju can POST /stocktakes (set shirtM to 100, count_correction +98) and POST /stock-movements reason "stolen" with no owner approval, and can read /reports/stock including cost values and stock value (₹51,710). Helper is correctly blocked from purchase orders, supplier bills, cancelling receipts, goods-to-come and lots. Helpers can record receipts with no order (receipt #5) and move stock between godowns. — Source: live API; Catalogue/StockLedger.cs:73 and ProductEndpoints.cs:341 (ShopMember policy)

### Gaps
- I did not test cancelling a godown transfer.

## Stock reserve: holds and sale orders

### Takeaway
Holds and sale orders show up as "promised" but are never enforced. Over-holding, selling held stock and holds already overdue when made are all accepted.

### Cited Findings
- **HIGH**: saree stock 4. Hold 3 (Mrs Gupta) then hold another 3 (X): both 204. Total held 6 > 4 stock. — Source: live API; Ledger/StockHolds.cs AddAsync (~line 117, no stock check)
- **HIGH**: selling 3 saree while 3 were held is accepted with no warning. Afterwards stock is 1 and promised 6. The holds list shows shortBy 2 and 3. The same happens with a sale order: jeans 3 promised, all 4 sold. — Source: live API
- MEDIUM: a hold with until 2026-11-10 (in the past) is accepted and is overdue straight away. — Source: live API
- MEDIUM, naming: holds feed `promised`, while `reserved` (product and statement) stays 0. Two similar fields mean different things (reserved = online orders). — Source: live API; StockHolds.cs:70
- MEDIUM: order-today does not take promised stock into account. Saree (stock 1, promised 6) gets suggested 4. Jeans (stock 0, promised 3) gets suggested 5. Both suggestions are less than what is needed. — Source: live API; Ledger/StockAlerts.cs:57

## Stock-down notification

### Takeaway
order-today and isLow react correctly to sales and receipts and leave out items with goods coming. They ignore holds and sale orders.

### Cited Findings
- WORKS: after the sales, jeans (0), saree (1) and shirtL (3 ≤ 5) appeared. shirtM (8 > 5) did not. isLow turned true when stock fell to or below the reorder level. — Source: live API
- See the holds section above for the problem with promised stock.

## Closed books

### Takeaway
Closing works correctly for purchase bills and sales. A stocktake has no date, so it always lands in the open month.

### Cited Findings
- WORKS: Oct bill (billDate 2026-10-15) and Oct sale, then POST /books/close {"month":"2026-10"}. After that, cancelling the Oct bill, adding charges to it, a new Oct-dated bill and an Oct-dated sale all return 409 "The books are closed up to 31 Oct 2026...". Cancelling the Nov bill still works (204). — Source: live API

### Gaps
- I did not test reopening books, or receipts and returns dated in a closed month (receipts take no date).
