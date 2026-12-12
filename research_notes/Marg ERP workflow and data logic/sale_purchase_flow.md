# Marg ERP sale and purchase transaction workflow

Main source: Marg Care (care.margcompusoft.com), the official support knowledge base. Its pages are short FAQ articles, so each one covers a single setting or step. None of them is a full manual. Most behaviour is switched by options in **Masters > Marg Setups > Control Room** ("Search in all"), so a developer should model these as per-company flags.

## Sale entry (cash/credit, series, keys, items, batch, free, scheme, discount, rates, GST, rounding, payment, print, WhatsApp, challan/order conversion)

### Takeaway
A sale bill is entered at Transactions > Sale > Bill. The operator picks a party or ledger, then enters item rows. Each row picks a batch, and the rate comes from the batch or item. Free qty and schemes are per batch. MRP-based or inclusive tax calculation is a Control Room option. Sale order > challan > bill conversion works by picking pending documents for the party. WhatsApp sending needs the Marg Wallet service.

### Cited Findings
- Entry point is Transactions > Sale > Bill. A sale bill records the items, prices and total sold to a customer. — [Marg Care: create sale bill](https://care.margcompusoft.com/margerp/sale/4248/1/how-to-create-sale-bill-in-marg-software)
- Pressing F2 during billing creates a new sale bill. This was the only F-key mapping found for the sale screen. — [Marg Care: new sale bill](https://care.margcompusoft.com/margerp/billing/44648/1/How-to-create-New-Sale)
- The Free column in the sale bill is switched on through a Control Room setting. — [Marg Care: allow free qty](https://care.margcompusoft.com/margerp/batch/3100/1/How-to-allowed-free-quantity)
- Schemes can be batch-wise. Example: a 100+1 deal is set on a batch, and the software picks the free qty from the units sold in that batch. — [Marg Care: batch-wise scheme](https://care.margcompusoft.com/margerp/inventory-master/146235/1/How-to-fix-batch-wise)
- Free goods received in a purchase are entered in the Free field, and the software auto-picks the free item at sale time. — [Marg Care: feed free](https://care.margcompusoft.com/margerp/batch/169587/1/How-to-feed-a-free)
- A setting can make the software ask for the free deal manually at billing instead of applying it automatically. — [Marg Care: free scheme manual](https://care.margcompusoft.com/margerp/inventory/3184/1/Free-Scheme-ask-for-manual)
- The software can be set to pick the rate from the batch. — [Marg Care: rate from batch](https://care.margcompusoft.com/margerp/batch/2006/1/how-to-set-software-will-pick-rate-from-batch-in-marg-software)
- An F-rate can be enabled in the batch window during billing. — [Marg Care: F rate in batch window](https://care.margcompusoft.com/margerp/batch/31372/1/how-to-enable-f-rate-in-batch-window-while-billing-in-marg-software)
- Multi-batch selection can be disabled. — [Marg Care](https://care.margcompusoft.com/margerp/batch/161435/1/How-to-disable-Multi-Batch)
- The default billing rate (purchase rate, MRP, Rate-A, and so on) is chosen with the Control Room option "Billing Rate". — [Marg Care: default billing rate](https://care.margcompusoft.com/margerp/inventory/43449/1/How-to-set-Default-Billing)
- The "Ask Rate" option makes the software ask for the sale rate on each bill. — [Marg Care](https://care.margcompusoft.com/margerp/sale/1822/1/how-to-set-software-will-ask-sale-rate-on-each-bill-in-marg-software)
- Tax calculation basis (MRP or sale rate, inclusive or exclusive) is set by the Control Room "Bill Calculation"/"Calculation" option, and F3 on the item sets it per item. Example: MRP 200, rate 100, 5% GST. Inclusive on MRP gives tax = 200*5/105 = 9.53 and taxable 190.47. Inclusive on sale rate gives tax 4.76 and taxable 95.24. — [Marg Care: tax on MRP](https://care.margcompusoft.com/margerp/inventory/186011/1/how-to-set-tax-calculation-on-mrp-in-item-of-marg-erp-software)
- At billing, F5 on the rate field opens an inclusive-rate entry. Example: 500 inclusive at 12% gives a rate of 446.43 (500*100/112). — [Marg Care: GST inclusive](https://care.margcompusoft.com/margerp/calculation/16077/1/How-to-set-GST-inclusive)
- Rate-A can be generated from MRP at an inclusive rate. Example: MRP 100 at 12% gives Rate-A of about 89.28. — [Marg Care: Rate A from MRP](https://care.margcompusoft.com/margerp/batch/177944/1/How-to-generate-Rate-A-on)
- Tax round-off at billing is the "Tax & Surcharge Round Off" option (Y). — [Marg Care: tax round off](https://care.margcompusoft.com/margerp/sale/149514/1/how-to-enable-tax-round-off-at-the-time-of-billing-in-marg-software)
- A cash bill can be converted, and price-difference sale credit notes exist. — [Marg Care: convert cash bill](https://care.margcompusoft.com/margerp/sale/60440/1/How-to-convert-cash-bill)
- Several challans can be converted at once via Daily Reports > Daily Working > Challan To Bill, confirmed by typing "SURE". — [Marg Care: multiple challan](https://care.margcompusoft.com/margerp/daily-working/478/1/How-to-convert-multiple-Challan)
- A Control Room option decides whether the challan record is deleted after conversion (N keeps it). The change applies only to challans created afterwards. — [Marg Care: challan no after conversion](https://care.margcompusoft.com/margerp/inventory/161397/1/if-the-challan-no-does-not-show-when-challan-converted-into-bill-then-how-to-resolve-it-in-marg-software)
- A "Challan Adjusted: Bill" report is under Misc. Sales Reports. — [Marg Care](https://care.margcompusoft.com/margerp/others/41682/1/how-to-switch-to-the-challan-adjusted-bill-report-on-sale-book-window-in-marg-software)
- Sale order > challan: on the challan, pick the party and then a pending order from a list, which loads into the challan (Marg Books). — [Marg Care](https://care.margcompusoft.com/marg-book/challan/181795/9/how-to-convert-sale-order-into-sale-challan-in-marg-books)
- Sale order > bill: select the party, tick orders in the Pending Sale Order window, then save. — [Marg Care](https://care.margcompusoft.com/marg-book/bill/177054/9/How-to-Convert-Sale-Order)
- Sale orders can need supervisor approval through operator settings, and they stay pending until approved. — [Marg Care: approval](https://care.margcompusoft.com/margerp/inventory/2734/1/How-to-use-Approval-option)
- WhatsApp needs the WhatsApp service activated in Marg Wallet. On retail bills the cursor waits at the mobile number field. On sale bills a prompt appears on save, and choosing Yes sends the bill. Challans can be sent too, and several bills can be sent at once. — [Marg Care: WhatsApp bill](https://care.margcompusoft.com/margerp/sale/185893/1/how-to-whatsapp-bill-of-customer-in-marg-erp-software); [Wallet prompt](https://care.margcompusoft.com/marg-wallet/whatsapp-sale-bill/183404/10/how-to-whatsapp-bill-after-creating-sale-bill-through-marg-wallet); [multiple bills](https://care.margcompusoft.com/margerp/daily-working/168405/1/How-to-WhatsApp-multiple-bills)

### Inferences
- Data model to replicate: `bill(series, no, date, party|cash, state)` with rows `(item, batch, qty, free, rate, rateType, disc%, taxable, gst%, cgst/sgst|igst)`, plus a per-item `calcBasis` field (MRP-inclusive, rate-inclusive or exclusive). Free qty reduces batch stock but adds no value.
- Inclusive to taxable: `taxable = incl*100/(100+gst)`. MRP-basis tax uses MRP even when the selling rate is lower.
- Challan reduces stock without posting to the ledger. Conversion creates the bill, links the challan number, and optionally deletes the challan.

### Gaps
- No official page found listing all sale-screen F-keys beyond F2, F3 and F5, or describing the bill-series setup, item-level vs bill-level discount fields, payment-mode split (cash/UPI/card), or print-format flow.
- No Marg page found stating the CGST/SGST vs IGST switch. It is presumably done by comparing party state with company state (standard GST rule), but that is not confirmed in Marg documentation.

## Purchase entry (supplier bill, free, rate, discount, landing cost, sale rate/margin, batch, MRP, challan/order, import)

### Takeaway
Purchase is entered at Transactions > Purchase > Bill. Each row creates or updates a batch with purchase rate, sale rates and MRP. Free qty is fed per row. "Land Cost" adds freight-type costs to item costing without changing the bill value. Supplier bills can be imported from CSV/Excel, GST Standard CSV, Marg-to-Marg, or online (Retailio).

### Cited Findings
- Land Cost is enabled in Control Room, mode B (all entries), Y (purchase bill only) or E (per entry). It "has no effect on the bill value". In mode Y the software asks for one amount on save, spread across units (example: 100 over 15 units gives 6.67/unit, cost 106.67). In mode E, press F2 on the purchase rate to give each row its own land cost. The resulting cost shows in Item Master > F4 > Batch Detail. — [Marg Care: Land cost](https://care.margcompusoft.com/margerp/general-and-a-c/62480/1/Land-cost-in-Marg-ERP)
- Batch details can be modified while creating a purchase bill. — [Marg Care](https://care.margcompusoft.com/margerp/purchase/63801/1/how-to-modify-batch-detail-while-creating-purchase-bill-in-marg-software)
- Purchase details in batches can be updated. — [Marg Care](https://care.margcompusoft.com/margerp/batch/41534/1/-How-to-Update-Purchase)
- Multiple sale rates in the batch window can be disabled on the purchase bill. — [Marg Care](https://care.margcompusoft.com/margerp/batch/181799/1/how-to-disable-multiple-sale-rates-from-batch-window-in-purchase-bill-in-marg-software)
- A sale rate can be generated in the batch, and a page covers increasing the rate at purchase. — [Marg Care: generate sale rate](https://care.margcompusoft.com/margerp/batch/411/1/How-to-generate-Sale-Rate); [increase rate](https://care.margcompusoft.com/margerp/purchase/2221/1/How-to-increase-rate-at)
- Cost Re-Posting (Control Room) pushes cost into all batches, for example "Cost+Ext, Purchase rate". Bills must be re-saved afterwards. — [Marg Care: item cost](https://care.margcompusoft.com/margerp/management-reports/69467/1/If-item-cost-not-generate)
- Tax can be calculated on MRP in purchase bills. — [Marg Care](https://care.margcompusoft.com/margerp/calculation/1691/1/how-to-set-tax-calculation-on-mrp-in-purchase-bill-in-marg-erp-software)
- Round-off on purchase and purchase return can be disabled via Control Room "Round Off". — [Marg Care](https://care.margcompusoft.com/margerp/purchase/51158/1/How-to-enable-disable-Round-off)
- CSV/Excel import: set the party's Other Details format to Excel/CSV/DBF, then use Transactions > Transaction Import > XLS/DBF/CSV/PDF Bill Import with a saved import method. — [Marg Care: purchase import](https://care.margcompusoft.com/margerp/transaction-import/136441/1/How-to-import-purchase-through)
- GST Standard Bill Import takes a CSV. Online Purchase Import pulls bills that suppliers send via Retailio, matched by GSTIN, e-code, mobile or email. Marg-to-Marg import also exists. — [Marg Care: transaction import](https://care.margcompusoft.com/margerp/transaction-import/156/1/standard); [download bills](https://care.margcompusoft.com/margerp/transaction-import/177849/1/How-to-Download-Bills-through); [Marg bill import](https://care.margcompusoft.com/margerp/purchase-import/33115/1/marg%20bill%20import)
- A purchase PDF can be imported through Marg Wallet (Digital Entry). — [Marg Care](https://care.margcompusoft.com/margerp/marg-wallet/183040/1/how-to-import-purchase-pdf-file-through-wallet-of-marg-software)

### Inferences
- Landing cost per unit = (row value after discount + allocated land cost) / (qty + free, if free is counted). Marg's example allocates by units. Whether free units are included was not shown.
- An import should map supplier item codes to local items once and remember the mapping (implied by the "map items" step).

### Gaps
- No pages fetched on purchase challan > bill, purchase order, how MRP change creates a new batch, or margin-based auto sale rate formulas.

## Returns, credit and debit notes

### Takeaway
Sale return is entered at Transactions > Sale Return > Credit Note, optionally against an original bill number and its batch. Purchase return is entered at Transactions > Purchase Return > Debit Note. Breakage/expiry has separate receive and issue flows. Notes are adjusted against bills through a Bill Adjustment window (New Ref / Adj Ref).

### Cited Findings
- Sale return: Transactions > Sale Return > Credit Note. Items can be picked from the sold batch. In bill-by-bill mode, "Return of Bill Number" takes the original bill. — [Marg Care: sale return](https://care.margcompusoft.com/Question.aspx/28701/1/sale-return)
- Purchase return: Transactions > Purchase Return > Debit Note. Modify it via Modify D/Note. A page covers adjusting a debit note. — [Marg Care: purchase return](https://care.margcompusoft.com/margerp/purchase-return/178/1/How-to-generate-purchase-return); [adjust debit note](https://care.margcompusoft.com/margerp/purchase-return/31550/1/How-to-adjust-DEBIT-note)
- Price-difference credit note (value only): Transactions > Price Diff. Sale > Credit Note, linked to a pending invoice. "Adj Ref" means against a particular bill. — [Marg Care](https://care.margcompusoft.com/margerp/price-difference-sale/64019/1/How-to-create-price-diff)
- Breakage/expiry receive: Transactions > Brk/Exp Receive > Receive, saved as a Breakage Expiry Note with "New Ref" in Bill Adjustment. Issue to supplier: Brk/EXP Issue > Challan. That stock is tracked separately as unusable goods. — [Marg Care: breakage expiry](https://care.margcompusoft.com/margerp/breakage-expiry-issue/106829/utils/messages)
- Any amount left over is carried to the party's next replacement issue. — [Marg Care: replacement issue](https://care.margcompusoft.com/margerp/replacement-issue/33897/1/replacement%20issue)

### Inferences
- Return with stock: put stock back into the original batch and credit the party. Price-difference note: no stock change. Breakage/expiry: a separate non-saleable stock bucket.

### Gaps
- No confirmation found of whether breakage receive adds to saleable stock.

## Modify/delete, audit trail, tagging, unprinted bills

### Takeaway
Audit Trail (Daily Reports > Audit Trail) has Bill Value Changes (value or qty changes, deleted and cancelled bills, from an "Audit From Date") and User Audit Trail. Deleted bills can be recovered only from daily backups.

### Cited Findings
- Bill Value Changes, User Audit Trail and Random Stock Checking are the audit options. — [Marg Care: audit trail](https://care.margcompusoft.com/margerp/audit-trail/172889/utils/common); [user-wise](https://care.margcompusoft.com/margerp/audit-trail/185258/1/how-to-view-user-wise-audit-trail-report-in-marg-erp-software)
- Recover Bills from Backup is under Management Reports > Utilities > Misc. Utilities and needs daily backups. — [Marg Care](https://care.margcompusoft.com/margerp/misc-utilities/102677/1/how-to-recover-deleted-bills-from-financial-year-backup-in-marg-software)
- A page covers reusing the last deleted bill number. — [Marg Care](https://care.margcompusoft.com/margerp/vat/180715/1/If-Last-deleted-Bill-Number)

### Gaps
- No pages found on bill tagging or a "bills not printed" report.

## Ledger postings

### Takeaway
No Marg page found that lists ledger postings. A standard double-entry layout is suggested below as inference.

### Cited Findings
- Land cost does not change the bill value, so it affects stock cost only. — [Marg Care: Land cost](https://care.margcompusoft.com/margerp/general-and-a-c/62480/1/Land-cost-in-Marg-ERP)
- IGST applies when the place of supply's state differs from the supplier's (general rule, from a non-Marg source). — [The Munim](https://themunim.com/helpdesk/purchase-return/)

### Inferences
- Sale: Dr Party/Cash. Cr Sales (taxable), Cr Output CGST+SGST or IGST, plus or minus Round-off. Discount is usually netted into taxable value.
- Purchase: Dr Purchase, Dr Input GST. Cr Supplier, plus or minus Round-off.
- Credit/debit notes reverse these entries. Challans and orders post nothing.

### Gaps
- Marg's actual default ledger names and its discount-ledger behaviour were not verified.
