# Supplier-side reversals break Grocery Khata's numbers

Testing Grocery Khata as a clothes shop and a medical shop found that **customer-side flows tie together well, but supplier-side reversals and stock reserves do not**. Bills, splits, khata, credit notes against batches, FEFO, the H1 register, card money and the October totals all agreed across every screen. October sales came to **₹57,000 in the day reports, the month report, the sales register and the GST month alike**. The worst defect is the same in both trades. **Cancelling a supplier bill after any of its goods were sold or returned leaves stock negative, deletes batches, and makes the supplier balance negative.** In the medical shop it also cuts input GST, and `/ledger/reconcile` still reports nothing wrong. Below that sit a cluster of high-severity defects. Holds and sale orders protect no stock. The shelf can go negative. Product MRP gets overwritten by the latest batch and then blocks legal sales. Refunds post to the wrong money ledger in both the app and Tally. The cash ledger returns HTTP 500. Supplier credit notes never reverse input tax. Some areas were seen only on empty screens: the clothes UI billing flow, the clothes UI buying flow, Hindi, and the print preview. Treat them as untested. The fix order at the end starts with the bill-cancel guard, because one tap can undo months of reconciled data.

## Customer-side flows agree on every screen tested

Most of the sell-side chain is sound. Cash, UPI, card, cash+UPI and cash+card splits all saved correctly, and the API rejects split parts that do not add up. A khata bill of ₹5,000 with ₹1,000 paid put ₹4,000 on the customer's khata. Attaching a walk-in bill to her later left her balance unchanged, which is correct. Her statement ended at **₹500 after cash and cheque payments**. Helper limits held: 5% off went through, 50% off was refused, and a backdated helper bill was refused. Refused bills used up no number, and a cancelled bill kept its number with a reason ([fashion selling notes](../research_notes/Fashion%20and%20medical%20shop%20testing/fashion%20selling%20money%20and%20gst.md)). Closing October blocked later October cancels, bills, kharcha and payments with a 409. A credit note against an October bill was correctly dated today.

October figures reconciled across five reports. **Sales ₹57,000, UPI ₹24,000, card ₹15,000, udhaar ₹4,000, cost of goods ₹34,800 and gross profit ₹19,485.69** matched in the day reports, month report, sales register, GST month and item margins. Card money went to the bank everywhere. The November bank-book opening of ₹39,000 equals October UPI plus card. The Tally card voucher debits Bank Account and balances. GST maths also held. The garment slab billed ₹2,000 jeans at 5% and ₹3,000 jeans at 18%, even with the item set to 12%. A Maharashtra B2B buyer got IGST with place of supply 27. GSTR-3B in November took off three credit notes correctly. On the buying side, the clothes shop ran draft → place → split across two suppliers → late tracking. "Coming" counts agreed across the order list, goods-in, goods to come and the stock statement, and order-today left out items already on order ([fashion buying notes](../research_notes/Fashion%20and%20medical%20shop%20testing/fashion%20buying%20and%20stock.md)).

The medical chain worked too. A bill with 60+6 free strips produced batch PA101 of 66 at a landed cost of ₹16.36 (= 18×60/66). A 50-strip sale took the earlier-expiring PA102 first. H, H1 and X items were refused without a prescription. A 45-strip credit note went back to the exact batches sold. Expired stock was refused on purchase, and expiry returns took the batch to zero ([medical notes](../research_notes/Fashion%20and%20medical%20shop%20testing/medical%20shop%20end%20to%20end.md)). In the browser, a supplier bill with batch AZ2611, an H1 sale, and the H1 register row (patient, doctor, batch, expiry) all agreed. Stock by batch showed **9 left from 10 bought, 1 sold** ([screens with data](../research_notes/Fashion%20and%20medical%20shop%20testing/screens%20with%20real%20data.md)).

## One critical and eleven high defects sit on reversals, reserves and money ledgers

Defects are ranked by how much trusted data they corrupt and how easily a normal shopkeeper triggers them. "Live API" means a response captured against `localhost:5274`. Code references point to `backend/src/GroceryKhata.Api`.

| # | Severity | Area | Defect and steps to reproduce | Evidence |
|---|---|---|---|---|
| 1 | **Critical** | Supplier bill cancel | Bill goods in, then sell some or return some to the supplier with a credit note, then `POST /suppliers/purchases/{id}/cancel`. The API returns 204. Clothes: 7 units removed for 5 received, and supplier due −₹1,924 (should be ₹1,000 owed back). Medical: Paracetamol −25.5, Amoxicillin −30, batches deleted (Alprazolam stock 4 vs batch 10), supplier due −₹1,163.40, input GST collapses, and reconcile returns `[]`. | `Ledger/Suppliers.cs:850-910`. The reversal subtracts full line qty (~892), the batch qty is clamped at 0 (~900), and nothing checks returns, credit notes or sales ([buying](../research_notes/Fashion%20and%20medical%20shop%20testing/fashion%20buying%20and%20stock.md), [medical](../research_notes/Fashion%20and%20medical%20shop%20testing/medical%20shop%20end%20to%20end.md)) |
| 2 | High | Stock reserve | Stock 4. Hold 3, then hold another 3: both accepted (6 held > 4). Selling 3 while held is accepted with no warning. The same happens with sale orders (medical: 80 ORS promised from 90, then 20 sold). | `Ledger/StockHolds.cs` ~117 has no stock check |
| 3 | High | Low-stock alerts | Order-today ignores promised stock. Saree with stock 1 and 6 promised gets a suggestion of 4. ORS with stock 70 and 80 promised gets 33. | `Ledger/StockAlerts.cs:57` |
| 4 | High | Godown / shelf | 4 in the godown, 0 on the shelf. Bill 3 with no godownId: accepted, shelf −3. | Live API `/godowns/stock` |
| 5 | High | Batch MRP | Receive a batch with MRP 140 while a batch with MRP 150 is on the shelf. Product MRP becomes 140, so selling the 150 batch at its printed MRP is refused. | `Catalogue/Batches.cs:147`, `Ledger/LedgerService.cs:396` |
| 6 | High | Medicine without batch | Supplier bill line for an H1 drug with no batchNo is accepted. Stock reads 65, batches 60, and a 62-strip sale is refused. | `Ledger/Suppliers.cs:637` |
| 7 | High | Refund mode | Credit note on a cash ₹1,000 + UPI ₹2,000 split bill books the ₹2,000 refund as UPI. There is no field to say how the money went back. | `CreditNotes.cs:194` (`Mode = bill.PaymentMode ?? Cash`) |
| 8 | High | Tally credit notes | Every credit note posts Cr Cash, including UPI refunds and an exchange with no money out. Tally cash ends up ₹5,000 below the drawer. | `GstExport.cs:423` |
| 9 | High | Supplier credit note GST | Credit note ₹1,400 (₹1,250 + 12%). Input GST is unchanged, and the Tally debit note puts ₹1,400 to Purchase with no ITC reversal. | `GstExport.cs:175` |
| 10 | High | Cash ledger | `GET /cash-ledger` returns 500 for every range tried. | `CashMoves.cs:146` onward |
| 11 | High | Cash moves | `occurredAt` with `+05:30` returns 500. The same move in UTC returns 201. Likely cause (inferred): the offset is not converted before writing to timestamptz. | `CashMoves.cs:110-117` |
| 12 | High | Helper rights | A helper can set stock to 100 by stocktake, write off "stolen" stock, and read cost and stock value (₹51,710). | `Catalogue/StockLedger.cs:73`, `ProductEndpoints.cs:341` |
| 13 | High (UI) | Clothes starter items | Suggested clothes items save under Hindi names ("पुरुष जींस") in the English app, so an English bill search for "jeans" finds nothing. Every size starts with no price, and the bill blocks saving. | `ItemsScreen.tsx`, `/v1/master-items/suggest` ([screens with data](../research_notes/Fashion%20and%20medical%20shop%20testing/screens%20with%20real%20data.md)) |
| 14 | High (compliance) | Medicine schedule | Azithromycin added from Suggested comes in as over the counter, so the first sale asks for no prescription. | `ProductScreen.tsx` |

The medium tier is mostly about reports that disagree:

- **Lot profit counts damage twice.** Lot "left" shows 8 while real stock is 10 (`Suppliers.cs:485-540`).
- **Cost values move after the fact.** A later bill revalues earlier stock. Cancelled bills leave their cost price on the item.
- **Over-receipts pass silently.** Receiving 9 against an order for 2 is accepted. Damaged units count as received, and nothing prompts for a replacement.
- **The godown spills to the shelf.** A sale from a godown that doesn't hold enough quietly takes the rest from the shelf.
- **Medical goods receipts take no batch.** Goods received before the bill can't be sold until the bill arrives (`GoodsReceipts.cs:57`).
- **Duplicate supplier bills are accepted.** A second "RPD/778" from the same supplier goes through, and both reach Tally.
- **Medical profit ignores refunds.** `/pharmacy/month` and `/reports/items` leave out customer credit notes, so profit shows **₹1,466.47 against ₹864.34 in the P&L** (`PharmacyMonth.cs:50-65`). Expiry-return "loss" shows as a ₹150 gain.
- **Backdated bills break the GST number series.** An Oct 20 bill entered after November bills got 0015, so October's GST range 0001–0015 swallows November invoices, and no check flags it.
- **The cash book and day report disagree after a later cancel.** On Nov 13 the day report showed ₹1,950 cash and the cash book ₹950.
- **Opening cash is wrong.** The cash count's opening was 0 and flagged "from count", although ₹11,700 of earlier cash existed and no earlier count did (`CashCounts.cs:119-123`).
- **Cheques land in different months.** The khata takes a cheque off when it is received, but the reports count it when it clears. Tally then puts an Oct 17 receipt into the November file.
- **Bank deposits are missing from Tally.** No contra vouchers are made for them.
- **Bad input gives 500 instead of 400.** Close-short with a bad body, and a stock movement with reason "damaged".
- **Products carry no on-order field.**
- **Clothes variant names look the same.** Every list shows "Cotton Shirt" with no size or colour.
- **The UI ignores the trade.** The sidebar is identical for every trade and shows the grocery-only Bardana. Medical screens can only be reached from a Home card. Clothes fields (size, colour) show on medicine item pages.
- **GST deadlines show to an unregistered shop.**
- **The H1 register overflows at phone width.** It is 452px wide on a 375px screen.

The low tier has 20+ small items:

- A draft order reports stage "placed".
- Past expected dates and past hold dates are accepted.
- A placed order can't be edited at all.
- The `POST /suppliers` response shows gstin as null even though it was saved.
- The reorder list labels clothes "medicine".
- CGST and SGST differ by a paisa.
- `sales-by` ignores `month`.
- Bank and Cheque are refused as bill payment modes.
- Refunds are saved as kharcha, so "spent" means different things on the day and month reports.
- Cash moves can only be backdated 31 days.
- Holds return no id.
- There is no Schedule X register.
- Add-supplier inputs and H1 form inputs have no labels.
- The GST rate list differs between the item page and the supplier bill.
- The bill is cleared when you leave the screen.
- Sidebar buttons can't be opened in a new tab.

## Supplier-side changes fail to propagate, customer-side changes do

The pattern behind these defects is clear. **Customer credit notes and bill cancels reach the batches, khata, cash book, GST and Tally correctly. Supplier-side reversals do not** ([medical notes](../research_notes/Fashion%20and%20medical%20shop%20testing/medical%20shop%20end%20to%20end.md)). Bill cancel, supplier credit-note GST and batch MRP each change one table and leave the related tables stale. The reconcile endpoint does not catch it. A second pattern runs through reserves. "Promised" (holds) and "reserved" (online orders) are separate fields. Neither the sale path nor the reorder suggestion reads promised stock, so holds are only labels. The third pattern is money labels. A refund is a kharcha in the day report, a "return" in the month report, a UPI line in the cash book, and Cr Cash in Tally. The owner sees three cash figures and three profit figures for the same period. Each figure is defensible on its own, but together they erode trust in all of them.

## Billing UI, buying UI, Hindi and print were not exercised

The scope limits are significant:

- **Clothes UI billing.** Split, card and khata bills, the price-below-list discount, the print preview (shop name, GSTIN, tax table), and live updates of the day book, cash book and khata were not run in the UI. They were run through the API instead. The clothes bill was blocked by the missing-price defect, and the style-tile click glitch was seen once and not confirmed.
- **Clothes UI buying.** Order → goods-in with damage → bill with freight was not run.
- **Hindi.** The language switch was never found or tested.
- **Phone width with real bill lines.** Only empty screens were checked.
- **Other flows never touched:** reopening closed books, receipts or returns dated in a closed month, add-charges-later on an open-month bill, cancelling a godown transfer, supplier payments, ledger-entry reverse, planned offers and exchange-credit redemption, strip↔tablet conversion, supplier-bill photo reading, and GST on a medical bill (the UI medical shop had no GSTIN).
- **Tally import.** The XML was checked only for balanced vouchers. It was never opened in Tally.
- **Server logs** were not visible, so the causes given for the 500 errors are inferred.

## Conclusion

The recommended fix order follows blast radius:

1. **Guard supplier bill cancel (defect 1).** Refuse the cancel when any goods were sold or returned, or a credit note exists, or reverse only the net. Make `/ledger/reconcile` check stock against batches and supplier balances so this class of error surfaces.
2. **Fix the 500s on the cash ledger and cash moves (10, 11).** They are blockers and probably small fixes. Turn the other 500s into 400s.
3. **Make reserves enforce stock (2–4).** Check holds against stock, warn when a sale eats held stock, include promised stock in order-today, and stop the shelf going negative.
4. **Fix the medical integrity defects (5, 6, 14).** Check MRP per batch, require a batch for medicines, take batch details on the goods receipt, and seed drug schedules in the suggested list.
5. **Unify refunds and supplier GST (7–9).** Record the actual refund mode and carry it into Tally. Reverse ITC on supplier credit notes.
6. **Tighten helper rights over stocktakes, write-offs and cost visibility (12).**
7. **Fix the clothes starter items (13).** Use English names and allow bulk size pricing.
8. **Align the reporting mediums.** Medical profit should include credit notes, along with bill numbering, the cash book versus day report, cheque timing, and Tally contras.
9. **Do the UI trade filtering and low items.**

Then rerun the untested UI flows. Until step 1 ships, owners should be told never to cancel a supplier bill after selling from it or returning goods against it.
