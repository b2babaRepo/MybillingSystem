# Rebuild Marg's ledger-and-lot engine for groceries

Marg ERP is built on two ledgers that every screen writes to. One is a **stock ledger keyed by item, lot (batch/MRP/expiry) and store**. The other is a **double-entry account ledger with bill-by-bill references**. Masters (company, account groups, parties, items) set the rules, and transactions (purchase, sale, returns, breakage, transfers, vouchers) post to one ledger or both. Reports are aggregations over those postings plus cached balances. Marg keeps cached balances and gives you "Refresh Balances" and "Error Checking" to rebuild them when they drift ([Marg Care: refresh](https://care.margcompusoft.com/margerp/refresh-balances/22028/1/If-Stock-Balance-is-not)). The Grocery app should copy that structure: an append-only `stock_move` table and `ledger_entry` table as the source of truth, materialised balances, and per-company option flags in place of Marg's sprawling Control Room. Much of the posting logic is **inferred**. Marg's help pages never list ledger postings, so the debit/credit layouts below follow standard Indian double-entry practice and are marked as inference. The first-hand evidence comes from the user's local Marg ERP AI+ Silver trial (version 12-11-2026, pharmacy company, Secondary working style), cited below as *hands-on observation*. It confirms the default ledgers, the master forms and the transaction grids, but no bills were posted because automation dropped keystrokes. The recommended build order is masters, then stock ledger, purchase, sale, returns and adjustments, vouchers and outstanding, GST outputs, and finally analytics.

## Masters fix the rules: company style, group tree, party and item

**Company setup decides how stock is keyed.** The creation form holds GSTIN, licences with expiry dates, Business Type (which drives screen layouts), **Working Style (Primary, or Secondary by batch/MRP/size/serial)**, Tax Structure (product-wise), Valuation (default Last Purchase) and the financial year (*hands-on observation*). "Normal Without Secondary" tracks stock per item only. "Secondary" tracks it per lot, and an item can also be flagged 'S' on its own ([Marg Care: working style](https://care.margcompusoft.com/margerp/general-queries/2402/1/How-to-change-working-style)). When a new year is created, Marg carries forward ledger balances, outstanding bills, stock balances, sales challans and pending orders. A Carry Stock Balances utility re-syncs them after back-dated edits ([Marg Care: carry balances](https://care.margcompusoft.com/margerp/carry-balances/181431/1/If-Item-last-year-closing)).

**Ledgers hang off a Tally-style group tree, and sales and tax ledgers are split by rate.** A new company comes with GST Local Sales 5/12/18/28%, GST Central Sales 5/12/18/28%, the matching purchase ledgers, CGST/SGST sales and purchase tax ledgers per rate, GST Payable (CGST/SGST/IGST/CESS), Brk/Exp/Repl A/c, Stock T/F, Stock Receive, Short & Excess, Freight, and a single **Stock-in-Hand (Closing)** ledger (*hands-on observation*). Marg's help site confirms that P&L and the Balance Sheet show stock only when exactly one Stock-in-Hand ledger exists ([Marg Care: opening/closing stock](https://care.margcompusoft.com/margerp/profit-&-loss/463/1/Opening-stock---closing-stock)). Groups seen in the trial include Sundry Debtors (with E-Commerce and Field Staff sub-groups), Sundry Creditors (Suppliers, Manufacturers), Tax - CGST/IGST/SGST and Unsecured Loans (*hands-on observation*).

**A party is a ledger with commercial fields attached.** The Create Ledger form has Station, Account Group, **Balancing method (Bill by Bill)**, opening Dr/Cr, GST type (Local/Central), GSTIN, State, Ledger Type, Freeze Upto (a date lock), and **Hold Payment % "if GSTR1 not upload"**. Saving with a blank GSTIN automatically moved the ledger to Un-Registered. Sub-screens cover bank and UPI, company discount, special rates, auto credit limit and GSTN verification. A "Customer Status" panel shows credit limit against balance, average sale per month/week/day, average collection days, and the last sale and payment dates (*hands-on observation*).

**The item master holds units, rates and tax.** The trial form has Unit 1st/2nd with conversion, Decimal, Store, Company/Salt/Category/HSN, Local/Central taxability, SGST/CGST/IGST %, MRP, P.Rate, Cost, Rate-A/B/C and a Negative-stock flag (*hands-on observation*). Help pages add Maximum Qty and Reorder Qty ([Marg Care: create item](https://care.margcompusoft.com/margerp/inventory-master/3238/1/how-to-create-new-item-in-marg-software)). Rate-A can be generated from purchase rate or MRP plus or minus a margin; for example, purchase rate 100 with a 10% margin gives Rate-A 110 ([Marg Care: generate Rate A](https://care.margcompusoft.com/margerp/batch/177944/1/How-to-generate-Rate-A-on)). Changing the conversion raises the alert "Rates based on conversion", which shows that rates are stored per unit ([Marg Care](https://care.margcompusoft.com/margerp/inventory-master/132491/1/how-to-the-resolve-alert-of-rates-bases-on-conversion-want-to-change-conversion-which-display-while-changing-conversion-in-an-item-in-marg-software)).

## Lots carry stock: batch, expiry, MRP, hold and store

In Secondary mode the **lot is the unit of stock**. Each purchase row creates or updates a batch holding purchase rate, sale rates, MRP and expiry ([Marg Care: modify batch in purchase](https://care.margcompusoft.com/margerp/purchase/63801/1/how-to-modify-batch-detail-while-creating-purchase-bill-in-marg-software)). The batch picker can be ordered by expiry (FEFO), mfg date, FIFO date or name. Marg offers the lots in that order and the operator chooses one; it does not allocate automatically ([Marg Care: index batch](https://care.margcompusoft.com/margerp/inventory/169488/1/How-to-index-the-batch)). Part of a batch can be put on hold, which reserves that quantity and triggers an alert at billing ([Marg Care: hold batch](https://care.margcompusoft.com/margerp/inventory-master/148618/1/How-to-hold-batch-of)). **Inferred:** because the key is batch plus MRP, one item can carry old-MRP and new-MRP stock at the same time, which matters for FMCG price revisions.

Opening stock goes in as a **Stock Receive voucher against a "Stock Feeding Opening" ledger** ([Marg Care: feed opening](https://care.margcompusoft.com/margerp/opening-balances/102/1/How-we-can-feed-opening)). Store transfers use Stock Issue with a From Store and a To Store ([Marg Care: transfer](https://care.margcompusoft.com/margerp/stock-issue/1669/1/How-to-transfer-stock-from)). Stock Receive also adjusts book stock to the physical count ([Marg Care](https://care.margcompusoft.com/margerp/inventory/2704/1/How-to-enable-disable-Stock-Issue-Receive)). **Inferred:** a transfer is a single voucher with a minus leg at the source store and a plus leg at the destination, per lot, so balances are keyed by (item, lot, store) and no account posting is needed inside one GSTIN.

Valuation offers average-rate and last-rate bases, plus "Master or Average", with or without tax ([Marg Care: stock valuation](https://care.margcompusoft.com/Question.aspx/91672/1/Stock-valuation-in-Marg-ERP)). **P&L closing stock is computed lot by lot, while Stock & Sales Analysis defaults to item-master rates, so the two figures can disagree.** Negative batches cause further mismatches ([Marg Care: closing stock](https://care.margcompusoft.com/margerp/batch-updation/375/1/When-calculate-closing-stock-in)). The Grocery app should use one valuation function everywhere and block negative lots, or move them to an adjustment.

## Transactions post to the two ledgers in predictable patterns

The table below shows what each screen updates. Stock effects come from Marg's help pages. **Account postings are inferred** from standard practice and from the default ledgers seen in the trial.

| Screen | Stock ledger | Account ledger (inferred) | Bill reference |
|---|---|---|---|
| Purchase Bill | +qty and +free per lot; lot gets cost, MRP and sale rates | Dr GST Local/Central Purchase x%, Dr Input CGST/SGST or IGST; Cr Supplier; ± round-off | New open payable ref |
| Purchase/Sale Challan | ± qty | none | none until converted |
| Sale Order / Purchase Order | none (pending only) | none | none |
| Sale Bill | −qty and −free from the chosen lot | Dr Party/Cash; Cr GST Sales x%, Cr Output CGST/SGST or IGST; ± round-off | New open receivable ref |
| Sale Return (Credit Note) | +qty back to the original lot | reverse of the sale | adjusts against the original bill |
| Purchase Return (Debit Note) | −qty | reverse of the purchase | adjusts against the supplier bill |
| Price-diff Credit Note | none | value only | Adj Ref to a bill |
| Brk/Exp Receive / Issue | +/− to a separate damaged/expired bucket | Brk/Exp/Repl A/c against the party | New Ref, then carried to replacement |
| Stock Issue/Receive | −from store / +to store, or adjustment | Short & Excess / Stock T/F (if valued) | none |
| Receipt/Payment voucher | none | Dr/Cr Cash or Bank against the party | allocates against open refs |

**Sale billing** starts at Transactions > Sale > Bill. The rate source (purchase rate, MRP or Rate-A) is set by the Control Room "Billing Rate" option ([Marg Care: default billing rate](https://care.margcompusoft.com/margerp/inventory/43449/1/How-to-set-Default-Billing)), or it can come from the batch. Free quantity and **batch-wise schemes** such as 100+1 are applied automatically or asked for at billing ([Marg Care: batch-wise scheme](https://care.margcompusoft.com/margerp/inventory-master/146235/1/How-to-fix-batch-wise)). Tax can be computed **inclusive on MRP or inclusive on sale rate**. With MRP 200, rate 100 and 5% GST, MRP-inclusive gives tax of 9.53, while rate-inclusive gives 4.76 on a taxable value of 95.24 ([Marg Care: tax on MRP](https://care.margcompusoft.com/margerp/inventory/186011/1/how-to-set-tax-calculation-on-mrp-in-item-of-marg-erp-software)). The general formula for an inclusive rate is taxable = incl × 100 / (100 + GST%) ([Marg Care: GST inclusive](https://care.margcompusoft.com/margerp/calculation/16077/1/How-to-set-GST-inclusive)). Order-to-challan-to-bill conversion works by ticking the party's pending documents. Multiple challans can be converted at once, and a Control Room flag decides whether the challan is kept afterwards ([Marg Care: multiple challan](https://care.margcompusoft.com/margerp/daily-working/478/1/How-to-convert-multiple-Challan)). The trial's sale grid showed Product/Pack/Batch/Strip/Tab/MRP/Amount, and the footer showed expiry, stock and challan (*hands-on observation*).

**Purchase** grids carry Batch/Qty/Free/P.Rate/Disc1% (*hands-on observation*). **Land Cost** spreads freight across units without changing the bill value; for example, 100 over 15 units adds 6.67 to each unit's cost ([Marg Care: Land cost](https://care.margcompusoft.com/margerp/general-and-a-c/62480/1/Land-cost-in-Marg-ERP)). Supplier bills can be imported from CSV/Excel, GST Standard CSV, Marg-to-Marg or Retailio ([Marg Care: purchase import](https://care.margcompusoft.com/margerp/transaction-import/136441/1/How-to-import-purchase-through)).

**Returns and breakage.** A sale return can name the original bill and batch ([Marg Care: sale return](https://care.margcompusoft.com/Question.aspx/28701/1/sale-return)). Brk/Exp Issue keeps a separate "Breakage expiry stock", and its rate defaults to MRP less GST ([Marg Care](https://care.margcompusoft.com/margerp/inventory/40999/1/When-generating-Brk-Exp-Issue)). The sources do not confirm whether breakage receive ever touches saleable stock. The safe design is a non-saleable store.

**Vouchers and outstanding.** A receipt opens a Bill Adjustment window where each amount is tagged New Ref, Adj Ref or advance against one or more bills ([Marg Care: adjust multiple bills](https://care.margcompusoft.com/margerp/voucher-entry/145581/1/How-to-adjust-multiple-bills)). Cheque dishonour can add bank charges to the party's next bill or leave them outstanding ([Marg Care: cheque dishonoured](https://care.margcompusoft.com/margerp/cheque-dishonored-advance/2226/1/trees)). **Inferred:** outstanding equals the open balance of each bill ref, ageing buckets those balances by days past due (bill date plus credit days), and dishonour reverses the receipt and reopens the bill. The Audit Trail records value and quantity changes, deleted bills and user activity ([Marg Care: audit trail](https://care.margcompusoft.com/margerp/audit-trail/172889/utils/common)).

**Re-order** in ERP 9+ computes (sold qty over N days) × multiplier − closing stock; for example, 75 × 1 − 26 = 49. The result converts straight into a purchase order ([Marg Care: re-order](https://care.margcompusoft.com/margerp/re-order-management/101565/1/How-to-generate-Re-order-on)). Marg Books adds Minimum, Shortage and Last-Sale bases. With shortage 1,100 and closing 400, it orders 700 ([Marg Books shortage](https://care.margcompusoft.com/marg-book/inventory-report/174019/9/Process-of-Re-order-(Shortage-Basis))). In the trial, the re-order screen opens with a manufacturer multi-select (*hands-on observation*).

## GST, e-invoice and reports are pure aggregations over posted lines

**GST outputs** (GSTR-1, 3B, 4, 9) are filed from inside Marg ([Marg GST FAQ](https://margcompusoft.com/gst_faq.html)). IRN and e-way bills are generated without visiting the portals ([Marg: e-invoicing](https://margcompusoft.com/einvoicing_software.html)). The 2A/2B reconciliation sorts purchase invoices into matched, mismatched, not uploaded and absent in Marg ([Marg Care: 2A/2B](https://care.margcompusoft.com/margerp/gstr-2a-2b-reconciliation/179260/1/trees)). Since 1 April 2025, taxpayers with AATO of ₹10 crore or more must report e-invoices to the IRP within 30 days ([GSTN advisory](https://www.mahagst.gov.in/public/uploads/gstnadvisory/1760531580_293%20Advisory%20Time%20Limit%20for%20Reporting%20e%20Invoice%20on%20the%20IRP%20Portal%20%20Lowering%20of%20Threshold%20to%20AATO%2010%20Crores%20and%20Above.pdf)). **Inferred:** if every line stores HSN, UQC, taxable value, rate, CGST/SGST/IGST and cess, and every header stores GSTIN, place of supply, B2B/B2C flag, reverse charge, IRN and e-way number, then each GSTR-1 table becomes a GROUP BY. IGST versus CGST+SGST comes from comparing the company's state with the place of supply.

**Stock & Sales Analysis** is the central report: opening, purchase, sale and closing, in detail, summary or value form, batch-wise, with a re-order multiplier and a "Calculate from Closing [Fast]" mode ([Marg Care](https://care.margcompusoft.com/margerp/inventroy-report/36031/1/How-to-see-Stock-and); options from *hands-on observation*). Around it sit Near Expiry, filtered by expiry date range ([Marg Care](https://care.margcompusoft.com/margerp/inventory-reports/30305/1/how-to-view-near-expiry-report-in-marg-software)), Minimum Level Stock ([Marg Care](https://care.margcompusoft.com/margerp/minimum-level-stock/1847/1/how-to-view-minimum-level-stock-report-in-marg-erp-software)), Stock Life by supplier ([Marg Care](https://care.margcompusoft.com/margerp/stock-life-statement/94483/1/How-to-view-supplier-wise)), Today's Gross Profit ([Marg Care](https://care.margcompusoft.com/margerp/management-reports/109011/1/How-to-view-stock-issue)), Gross Profit by party, company, route, area or supplier ([Marg Care](https://care.margcompusoft.com/margerp/management-reports/37557/1/How-to-see-Party-wise)), ABC Analysis by value or quantity over a date range ([Marg Care](https://care.margcompusoft.com/Question.aspx/2646/1/null)) and Daily Analysis MIS ([Marg Care](https://care.margcompusoft.com/Question.aspx/1696/1/How-to-see-Daily-Analysis)). **Inferred formulas:** closing = opening + purchase − purchase return − sale + sale return ± issue/adjust. GP = (net sale rate − lot landed cost) × qty. ABC classes split at roughly 70-80%, 15-20% and the remainder of cumulative value. Customer status metrics are turnover ÷ days and average days from bill to adjusting receipt. P&L is sales − (opening stock + purchases + direct expenses − closing stock), with closing stock computed rather than posted.

A data-recovery vendor's description of Marg's storage confirms this shape. Per-company, per-period DBF files hold the item master (`pro`), batches (`probat`), the account master, ledger legs (`gledger`), bill headers and lines (`mdis`/`dis`), monthly rollups (`glmonth`) and outstanding bills (`pendings`) ([Univik](https://univik.com/file/extension/marg-data-file.html)). Splitting files by period is what makes Marg's cross-year reports and carry-forward awkward, and the Grocery app should avoid it.

## Recommended Grocery data model and build order

The model has five layers. **Masters:** `company` (state, GSTIN, flags: lot_tracking, billing_rate_basis, tax_calc_basis, round_off, allow_negative), `account_group` (tree with nature Asset/Liability/Income/Expense and a P&L/BS flag), `ledger` (group_id, system_role such as CASH, STOCK_IN_HAND, SALES_GST_5, OUTPUT_CGST_2_5 or ROUND_OFF), `party` (1:1 with ledger: GSTIN, state, reg_type, credit_limit, credit_days, rate_list A/B/C, route), `item` (base unit, alt unit plus conversion, allow_decimal, hsn, gst_rate, cess, mrp, purchase_rate, rate_a/b/c, margin_pct, min/reorder/max qty, lot_tracked) and `store`. **Lots:** `stock_lot` (item, batch, expiry, mfg, mrp, landed_cost, sale rates, hold_qty). **Documents:** `doc_header` (type: SALE, PURCHASE, SALE_RETURN, PURCHASE_RETURN, PRICE_DIFF_CN, BRK_RECEIVE, BRK_ISSUE, STOCK_TRANSFER, STOCK_ADJUST, ORDER, CHALLAN, RECEIPT, PAYMENT, JOURNAL; series, number, date, party, place_of_supply, status, source_doc_id for conversions, IRN, EWB) and `doc_line` (item, lot, qty, free, rate, disc, taxable, gst split, cost). **Postings:** `stock_move` (doc_line, item, lot, store, qty ±, value), `ledger_entry` (doc, ledger, dr, cr), `bill_ref` (party, doc, due_date, amount, open_amount) and `bill_allocation` (voucher, bill_ref, amount, kind NEW/ADJ/ADVANCE). **Caches:** `stock_balance` (item, lot, store) and `ledger_balance` (ledger, month), plus a rebuild job (our version of Refresh Balances) and an `audit_log`.

One posting service turns a saved document into stock moves, ledger entries and bill refs in a single transaction. Editing or cancelling a document deletes and re-posts them. Orders and challans post only stock moves (challans) or nothing at all (orders).

The build order follows the dependencies. **(1)** Masters, the seeded group tree and system ledgers (one Stock-in-Hand, rate-wise sales and purchase ledgers, output and input tax ledgers), and opening stock as an adjustment document. **(2)** Lots, stores and the stock_move ledger with balances and FEFO picking. **(3)** Purchase with free quantity, land cost and auto sale rates from margin. **(4)** Sale billing with rate lists, inclusive/MRP tax, schemes, round-off, cash/credit, and order and challan conversion. **(5)** Returns, price-difference notes, a breakage/expiry non-saleable store, transfers and physical-count adjustments. **(6)** Receipt and payment vouchers with bill allocation, outstanding, ageing, PDC and dishonour, plus the day book and cash/bank book. **(7)** Stock & Sales Analysis, near expiry, re-order (sale × k, minimum and shortage bases, converted to a PO) and gross profit. **(8)** GSTR-1, 3B and HSN aggregations, then e-invoice, e-way and 2B reconciliation. **(9)** Trial balance, P&L and Balance Sheet with computed closing stock, ABC, customer status metrics and year-end carry-forward of open bill refs and lot balances.

## Conclusion

Marg is not complicated because groceries are complicated. It is complicated because decades of per-customer options were bolted onto a cached, period-split file store, and that is why its users rely on Refresh Balances and Error Checking. A single posting service over an append-only stock and account ledger keeps every report a deterministic query, and it gets the same results without those repair tools. The most valuable things to copy are behaviours, not screens: lot keys that include MRP, bill-by-bill allocation that drives ageing and credit status, rate-split default ledgers that make GST returns trivial, and re-order suggestions that convert straight into purchase orders. The parts still unverified are Marg's exact debit/credit postings, its interest formula, whether breakage touches saleable stock, and how its valuation choice is applied. Posting a few test bills in the trial and reading the resulting ledgers would settle all of them in an afternoon.

---

## Addendum: test bills entered in the Marg trial (6 Dec 2026)

These figures come from bills I entered myself in the local Marg ERP AI+ trial (company OWBUSY, Secondary/batch working style). Every number below is copied from Marg's screens. Where this addendum disagrees with the "inferred" postings earlier in the report, the addendum is correct.

### Test data
| Step | What was entered |
|---|---|
| Supplier | SHARMA TRADERS, Sundry Creditors (Suppliers), no GSTIN, so Marg made it **Unregistered**; state "00-Other State" (not set) |
| Item | TATA SALT 1KG, packing 1KG, unit PCS, SGST 2.5 / CGST 2.5 / IGST 5 (IGST and CGST filled automatically from SGST), MRP 28, P.Rate 22, Rate-A 26, no HSN |
| Purchase P000001 | Party bill ST101, batch B001, expiry 12/27, qty 50 + free 5 @ 22, disc 0 |
| Sale A000001 | Cash counter sale, TATA SALT batch B001, 10 PCS at MRP 28 |

### What each screen did (observed)
**Item master save**
- On save Marg showed "TAX ERROR! Item Tax 2.5+2.5%, HSN/SAC Tax 0+0%". It checks the item's GST against the HSN master's rate. The item still saved.
- Picking an item without an HSN on a bill shows an "HSN-Not Found!" warning, but the bill continues.

**Purchase entry flow**
1. Date.
2. Party picker. Footer keys: F2 new, F3 edit, F4 ledger, F6 PDC, F8 O/S, F10 balance.
3. Entry No P000001 is given automatically. Then Party bill no and date.
4. "Unregistered Supplier!" alert. **TAX defaults to No**, so no input GST is claimed.
5. **Type set automatically to "LP 0%"** (Local Purchase 0%), which picks the purchase ledger.
6. Item, then batch (typed), then expiry MM/YY, then qty, free, P.Rate (pre-filled from the item master), then Disc%.
7. The **Batch Detail Window** pops up. All its figures check out:
   - Pur.Deal shown as **10+1**: 50+5 reduced to a per-10 ratio. Deal% = 5/50 = **10%**.
   - **Cost = 22 × 50 / 55 = 20.00**: rate spread over paid + free qty.
   - Sales margin with deal = (MRP − cost)/cost = (28 − 20)/20 = **40%**.
   - Margin without deal = (28 − 22)/22 = **27.27%**.
   - MRP vs Purc% = (28 − 22)/22 = 27.27%. MRP vs Rate-A% = (28 − 26)/26 = **7.69%**.
   - Sale/Pur margin = (Rate-A − P.Rate)/P.Rate = (26 − 22)/22 = **18.18%**.
   - Rate-A/B/C can be edited here per batch.
   - F7 changes HSN; F10 switches to an inclusive rate.
8. Line amount = 50 × 22 = **1100** (free qty not charged). Footer MRP Value = 50 × 28 = 1400, so free qty is left out. Qty counter shows 55.
9. Save goes through these steps:
   - Bill-level Disc. and Disc. on total.
   - **Scheme screen**: P.SCH 10+1, PS% 10, S.SCH 0+0. Purchase schemes can be passed on as sales schemes. "Sales Scheme Updated Successfully".
   - "Want's to check": Save / Tax Summary / Check Rates / Multi Checking.
   - **Bill Value** check field: type the supplier's printed total.
   - **Bill Levies**: Bill Total 1100, Cash Paid 0, Balance 1100, Land Cost 0.
   - Save Changes, then print options (copies, PDF/Excel/E-mail).
10. The party list now shows **SHARMA TRADERS 1100.00 Cr**. "Last Bills" shows the bill.

**Stock effect**
- After the purchase, the item list showed **55 PCS** (50 + 5 free).
- The sale's batch picker listed B001: stock 55, MRP 28, F.Rate 28, Rate-A 26, Exp 12/27. Its footer showed supplier, invoice, date and rack.
- After the sale, the item list showed **45 PCS**. Stock updates per batch as soon as each bill is saved.

**Sale entry (retail, MRP-inclusive)**
- Bill No A000001 is given automatically.
- Typing 10 in the TAB (loose qty) column gave amount **280** = 10 × 28 at MRP. Rate-A (26) was **not** used for this counter sale.
- **Taxable = 280 × 100/105 = 266.66**, GST 13.34 = **SGST 6.67 + CGST 6.67**. CGST/SGST rather than IGST, because company and cash party are local.
- Save asks for Patient mobile, name and doctor (optional), then Disc. Bill Levies show Bill Total 280, **Cash Received 280**, Balance 0. It printed straight away to the default printer (here "Save as PDF").

### Verified ledger postings (Ledger Accounts list after both bills)
| Ledger | Dr | Cr | Source |
|---|---|---|---|
| CASH | 280.00 | | Sale A000001 |
| GST LOCAL SALES 5% | | 266.66 | Sale: taxable value goes to the **sales ledger for that rate, split local/central** |
| CGST SALES TAX 2.5% | | 6.67 | Sale: tax goes to a **separate ledger per rate and per tax head** |
| SGST SALES TAX 2.5% | | 6.67 | Sale |
| LOCAL PURCHASE 0% | 1100.00 | | Purchase from an unregistered supplier: **0% purchase ledger, no input tax** |
| SHARMA TRADERS | | 1100.00 | Purchase on credit; supplier balance bill by bill |
| STOCK-IN-HAND | | | Shows "(Closing)": **worked out from stock at report time, not posted per bill** |
| **Total** | **1380.00** | **1380.00** | Balanced |

So the earlier inferred posting rule is **confirmed**, with one detail added: Marg posts to **ledgers for each rate and each local/central split** (GST Local Sales 5%, CGST Sales Tax 2.5%, and so on), not to one Sales and one Output-GST ledger. It does not post a cost-of-goods-sold entry per bill. Closing stock is valued separately.

### Verified Gross Profit report (Today's Gross Profit, "G.P. on Consolidated Sales Book")
- **Options:** Date From/To, Operator, Terminal, Order from App/Non App, Less Returns (1 Sal-S/R-Brk+R), With Challan, Club Cash Sales, + Stock Less, Detailed/Summarised, Less Cr/Dr Note Value, Gross Loss/All Items, G.P. after MR Commission, Selected Company / Items / Station / Party.
- **Result for 06-12-2026:** Sales Amount **280.00**, Cost **200.00**, Gross Profit **80.00**, Profit % **40.00**.
- **Cost** = qty sold × **after-free-goods cost** from the Batch Detail Window (10 × 20.00). It is not the invoice rate of 22.
- **Profit %** = profit ÷ **cost** (80/200), not ÷ sales.
- The **sales amount includes GST** (280, not 266.66), so this report's GP includes the tax. Our app should show GP on taxable value as well, to avoid overstating profit.

### Formulas to build into the Grocery app (all confirmed above)
```
deal_ratio        = free_qty / paid_qty                       # 5/50 = 10%
effective_cost    = (paid_qty * purchase_rate) / (paid_qty + free_qty)   # 20.00
margin_on_mrp     = (mrp - effective_cost) / effective_cost   # 40%
margin_wo_deal    = (mrp - purchase_rate) / purchase_rate     # 27.27%
mrp_over_rateA    = (mrp - rateA) / rateA                     # 7.69%
rateA_over_purch  = (rateA - purchase_rate) / purchase_rate   # 18.18%
line_amount_purch = paid_qty * purchase_rate                  # free not charged
taxable_incl      = amount * 100 / (100 + gst_pct)            # 266.66
cgst = sgst       = (amount - taxable_incl) / 2  (local);  igst = full (inter-state)
batch_stock       = purchases(paid+free) - sales - returns...  # 55 -> 45
gross_profit      = sales_amount - qty_sold * effective_cost  # 80
gp_pct (Marg)     = gross_profit / cost                       # 40%
```

### Rules worth copying
- An unregistered supplier automatically gets tax = No and the 0% local purchase ledger.
- HSN is checked against the item tax rate. It warns but does not block.
- Free quantity goes into stock and lowers unit cost, but is never charged.
- The purchase rate updates the item master. Rate-A/B/C are kept per batch.
- Supplier "Bill Value" is cross-checked before save.
- The Bill Levies step records cash paid/received vs balance (credit).
- Bill numbers are automatic per series (P000001, A000001).

### Still not verified
- The receipt/payment voucher flow and bill-by-bill adjustment.
- Sale return and purchase return postings.
- Registered-supplier purchase with input GST (CGST Purchase Tax ledgers).
- An inter-state (IGST) sale.
- Stock & Sales Analysis and stock valuation output.

Each needs one more test entry.

## Addendum 2: returns and payment test (6 Dec 2026)

| Step | Entry | Stock (TATA SALT) | Sharma Traders | Cash |
|---|---|---|---|---|
| Purchase ST101 | 50 + 5 free @ 22 | 55 | 1100 Cr | — |
| Cash sale | 10 @ 28 | 45 | 1100 Cr | 280 Dr |
| Credit note (sale return) | 2 back, All Inclusive, refund 56 cash | 47 | 1100 Cr | 224 Dr |
| Debit note R101 (purchase return) | 5 back @ invoice rate 22 = 110 | 42 | 990 Cr | 224 Dr |
| Payment voucher | Dr Sharma 500 / Cr Cash 500, Adj Ref against ST101 | 42 | 490 Cr | 276 **Cr** |

What the test showed:
- **Sale return**: if there is no original bill no., Marg asks "Allow without Bill No.?". Each tax head is rounded on its own (SGST 1.33 + CGST 1.33, taxable 53.34).
- **Purchase return**: priced at the invoice rate (22), not the effective cost after free goods (20). So a return made after a free-goods deal overstates the credit by 2 per unit unless the user fixes it.
- **Payment**: settled bill by bill (Adj Ref against ST101, New Ref, On Account). The side panel shows pending bills, debit notes and due days. The narration fills itself ("Against ST101").
- **Cash went negative (276 Cr) with no warning.** Our app should warn or block here.
- Save offers Save / Save & UPI / Save & Print / No / Cancel.

For our app:
- Keep returns linked to their source bill.
- Value purchase returns at effective cost, with an option to override.
- Allocate payments to each open bill.
- Block or warn when cash would go negative.

## Addendum 3: reports checked after the test (6 Dec 2026)

### Ledger Accounts (all balances, as of 6 Dec)
| Ledger | Dr | Cr |
|---|---|---|
| LOCAL PURCHASE 0% | 990.00 | |
| CASH | | 276.00 |
| GST LOCAL SALES 5% | | 213.32 |
| CGST SALES TAX 2.5% | | 5.34 |
| SGST SALES TAX 2.5% | | 5.34 |
| SHARMA TRADERS | | 490.00 |
| **Total** | **990.00** | **990.00** |

- Sales ledger: 266.66 − 53.34 = 213.32. Each tax head: 6.67 − 1.33 = 5.34. The sales ledger takes the rounding difference.
- Stock-in-Hand shows "(Closing)": it holds no balance and is valued only when a report runs.
- About 120 default ledgers exist, one for each GST rate, local/central and purpose. Most stay at zero.

### Party ledger (Sharma Traders)
- Running balance: D/N R101 110 Dr → Purc ST101 990 Cr → Pymt 500 → **490 Cr**.
- Entries on the same date are sorted by type, not by entry order, so the debit note appears before the purchase it reverses.
- The side panel lists the bill ST101 as **600 outstanding** and the debit note R101 −110 as a separate open item. The debit note was never set against the bill. Our app should link returns to their bill automatically.

### Stock register (TATA SALT, batch B001, expiry Dec 2027)
- CN00001 +2 · ST101 +55 · A000001 −10 · R101 −5 → **42**. Same type-first sorting.
- Footer:
  - Sales less returns: 8 qty, ₹213.32
  - Purchases less returns: 50 qty, ₹990
  - Closing: 42 × cost 20 = **₹840**
  - Rate 22, NetRate 22, Cost 20, MRP 28

### Profit & Loss
- Before showing, it asks "Update Profit & Loss Stock?" (No / Current date / All days), with valuation on Cost+Ext. **Closing stock is worked out at the moment the report is asked for.**
- Purchase 990 | Sales 213.32 + Closing stock 840 → **Gross profit 63.32 (29.68%)**. The % here is profit ÷ sales before GST. The Gross Profit report earlier used profit ÷ cost with GST included. Our app must label which basis it uses.

### Balance Sheet
- Current assets 564 = stock 840 − cash 276. **The overdrawn cash is hidden inside current assets.**
- Current liabilities 500.68 = Sharma 490 + GST 10.68.
- Net profit 63.32. Total 564 = 564.

### Other screens
- **Sales Book** button → Sale Alteration (reopen a saved bill).
  - Actions: Next / Modify / Print / Delete / Cancel / View / Amend / Detail / Email / Courier.
  - Audit side panel: created by (user, date, time, machine), printed by, email/SMS status, bill tax detail.
  - Cancel and Delete are separate actions: Cancel keeps the bill number, Delete removes it.
- **GSTR-3B** needs a separate download (gstfiles.zip) before it opens. I didn't download it.
- **Outstanding** (debtors): as-on date, negative amounts, PDC cheques less/add, replacement/advance, include cash, party category. It was empty because every sale was a cash sale.

### Build notes for our app
1. Value closing stock at report time from the batch cost (qty × effective cost). Never store it as a balance.
2. Show GP% with its basis written next to it (on sales or on cost, with or without GST).
3. Show negative cash as a separate warning, not netted inside current assets.
4. Sort ledgers and registers by date, then by entry time.
5. Set returns against their source bill so the outstanding figure is right.
6. Keep an audit trail on every bill (created/printed/edited by, device). Keep Cancel (number kept) separate from Delete.

## Addendum 4: pharmacy flow test, medicine item, batches, patient credit sale, receipt (6 Dec 2026)

The company is a **Pharmacy** company. Addenda 1–3 used a grocery item (TATA SALT); this round tests the medicine flow.

### What was entered
| # | Entry | Detail |
|---|---|---|
| 1 | Item **PARACIP 500** | Packing 10's, Unit1 TAB / Unit2 STRI, **Conv.Stri 10**, GST 12% (SGST 6 + CGST 6, IGST 12 typed separately), MRP 35, P.Rate 24, Rate A/B/C 32/30/28 |
| 2 | Customer **CITY CLINIC** | Sundry Debtors, Bill-by-Bill, Unregistered, GST heading Local, credit days 15, credit limit ₹20, **Follow Strictly** |
| 3 | Purchase **P000002 / ST102** from Sharma (credit) | PC01: 10 strips @24, exp 03/27, MRP 35. PC02: 5 strips @25, exp 12/28, MRP 38, Rate-A 34. Total ₹365 |
| 4 | Patient **TEST PT (ID CC001)** | Under Ledger = CITY CLINIC |
| 5 | Sale **A000002** to TEST PT, on credit | PC01: 25 tabs → shown 2 strips + 5 tabs @35 = 87.50. PC02: 1 strip @38. Total ₹125.50, cash received 0 |
| 6 | Receipt from CITY CLINIC | ₹100 cash, Adj Ref against A000002 (part payment) |

### Results checked
| Check | Result |
|---|---|
| Stock after purchase | 15 strips = **150 tabs** (footer "TAB:150") |
| Stock after sale | **11 strips + 5 tabs** (115 tabs). PC01 7:5, PC02 4:0 |
| Sale GST (inclusive) | Taxable 112.04, SGST 6.73, CGST 6.73. The CGST 6% ledger shows 6.73 Cr |
| CITY CLINIC | 125.50 Dr after the sale → **25.50 Dr** after the receipt |
| Cash | 276 Cr → **176 Cr** |
| Sharma Traders | 490 → **855 Cr** (ST102 365 added; old D/N 110 set against ST102, so 255 pending on it) |
| Debtors Outstanding | A000002 CITY CLINIC 25.50, with a trail: bill 125.50, receipt 100, patient CC001 |
| Near Expiry report | PC01 exp 3/2027, 7:5 strips, supplier Sharma, Inv ST102 |

### Pharmacy-specific behaviour found
- **Strip / tablet units**: the item has two units with a conversion factor (10). Qty is typed in tabs, and the bill splits it into STRI + TAB on its own. Price per tab = MRP ÷ 10. Stock shows as "11:5" (strips:tabs).
- **Batch = price + expiry**: each batch keeps its own MRP, Rate A/B/C, purchase rate and expiry. A sale charges that batch's MRP (35 vs 38 on the same bill).
- **FEFO batch picker**: in the sale, batches are listed earliest-expiry first and the near-expiry one is highlighted, with tags NE (near expiry) and NR. You can still pick any batch.
- **Expiry warnings at purchase**: an expiry within about 4 months asks "Exp on: Mar,2027" Yes/No, **defaulting to No**. The row turns red with a "Near Expiry" tooltip, which shows again at sale. The footer shows years to expiry (0.03, 2.00).
- **Batch Detail Window**: compares OLD vs NEW margins when the purchase rate changes (45.83% → 40%, and 52% after raising MRP to 38). The changed rate shows in red.
- **Item master MRP is overwritten** by the latest batch (35 → 38). Batch MRPs stay correct.
- **Scheme screen** after items: purchase scheme (P.SCH) and a sales scheme to pass on (S.SCH), with "Sales Scheme Updated".
- **Land Cost** field in Bill Levies, for landed cost (freight added to item cost).
- **Supplier import**: the party bill field offers Import / F10 Online / F11 Scan QR Code.
- **Pending debit note prompt**: when saving a new purchase from Sharma, Marg asked "110.00 D/N Pending. Want to Adjust", then showed the pending list → Adj Ref R101 + New Ref ST102 255. Marg does link returns to bills, but only when the next bill is saved.
- **Retail pharmacy billing is patient-first**: the Sale button opens Counter Sale (Bill Type Retail) with Patient (F2) and Doctor (F1). Credit goes through a patient with **Under Ledger = customer account**. The patient record holds disease, diagnosis/treatment dates, age, weight, gender, BP, pulse, sugar, DOB, ID, disc%.
- **Patient mobile lookup**: typing a mobile number filled in a different number, a name and an address from Marg's lookup. I cancelled it and used an ID (CC001) instead. Our app should never auto-fill a customer from an outside directory without asking.
- **Customer master (pharmacy fields)**: D.L. No + expiry, Narcotic/Schedule-H billing allowed, Food licence, Freeze-upto date. Other Detail adds bill/item discount A/B/C, min margin, "Near Exp. in Bill: Allowed", credit days + interest, sales rate level (MRP / Rate A/B/C), credit limit (₹ / bills / days) with action **Only Indicate / Follow Strictly / Stop Billing**, collection weekdays, payment limit.
- **Receipt** shows customer analytics: avg sale per month/week/day, avg collection days, turnover ratio, open bills. Part payment asks "No = pick received amount, Yes = pick bill value".

### Problems / gaps found (avoid in our app)
1. **Credit limit not enforced**: CITY CLINIC had a ₹20 limit with Follow Strictly, yet a ₹125.50 credit bill saved with no warning.
2. **Credit days ignored**: due date = bill date (O/D days 0), though the customer has 15 credit days.
3. **Escape on a bill discards it with no confirmation** in the sale screen (the purchase screen does ask "Exit W/o Save").
4. **Escape in the ledger Other Detail form throws away changes**. You must press Enter through to the last field to save.
5. Some numeric fields auto-advance after 2 digits (credit limit stuck at 20) and some keys get dropped. Hard to use.
6. The State list for a new ledger would not open (stays "00-OTHER STATE"). Local/central comes from the GST Heading field instead.
7. IGST does not follow SGST + CGST in the item form.
8. Ad pop-up on saving a sale ("Healthcare QR code").

### Build notes for our pharmacy mode
- Item: base unit (tab) + pack unit (strip) + conversion. Store stock in base units and show it as packs:loose.
- Batch table: item, batch no, expiry, MRP, purchase rate, rate levels, supplier, bill ref, qty in base units.
- Sale: suggest batches by FEFO, warn on near expiry, allow loose sale, price = batch MRP ÷ conversion.
- Purchase: expiry warning, landed cost, margin comparison when cost changes, keep the item master MRP separate from batch MRP.
- Party: enforce the credit limit (warn / block), due date = bill date + credit days, patient linked to an account for clinics and families.
- Returns: offer to set open debit/credit notes against the next bill, as Marg does.

## Addendum 5: medicine returns and out-of-state (IGST) test (6 Dec 2026)

### 1. Sale return CN00002 (customer gives back 5 tablets of PARACIP 500)
| Check | Before | After | Result |
|---|---|---|---|
| Batch PC02 | 4:0 | **4:5** | Went back into the **same batch it was sold from** (picked from original bill A000002) |
| Batch PC01 | 7:5 | 7:5 | Untouched |
| Item total | 115 tabs | **120 tabs** (12:0) | Correct |
| GST | | CGST/SGST 6% reduced | Tax reversed on the return |

How Marg does it: the return screen lists the customer's **earlier bills and their lines**, so the batch, rate and tax come from the original sale. The return can be saved as Bill/CR note, Others, Challan or Personal (no accounts).

### 2. Purchase return DN00002 (send 2 strips of near-expiry batch back to Sharma Traders)
- Popup before the grid: Reason ("NEAR EXP"), calculation type, then return mode: **A Manual selection · B Expired before · C Dump stock (not sold) · D Dump stock (batch) · E Quantity <=**.
- The batch picker showed both batches with their tags: PC01 **NE** (near expiry, 3/27), PC02 **NR**. A tip read "Near Expiry, expires Mar 2027".
- Rate auto-filled at **₹24** from the original purchase bill ST102. The bottom panel listed that supplier's past bills for this item (ST102: PC02 5 strips at ₹25, PC01 10 strips at ₹24).
- Saved 2 strips × ₹24 = **₹48** (LP 0% supplier, so no GST).

| Check | Before | After |
|---|---|---|
| Batch PC01 | 7:5 | **5:5** (−20 tabs) |
| Item total | 120 | **100** (10:0) |
| Sharma Traders | ₹855 Cr | **₹807 Cr** (Dr Note R102 −48 in its bill list) |

### 3. Out-of-state customer (IGST)
- Created ledger **UP PHARMA** (Sundry Debtors, station LKO, **GST Heading = Central**). The State list still would not open (stays 00-OTHER STATE). With no GSTIN, Marg showed **"Ledger shifted to Un-Registered"** and changed the type itself.
- Retail Sale has no party field, so credit needs a patient: created **UP PT (ID UP001), Under Ledger = UP PHARMA**, then billed 1 tablet PC02 = ₹3.80 on credit (cash received 0). Bill A000003.
- Result:
  - UP PHARMA shows **₹3.80 Dr**, so the debtor posting works.
  - **No IGST was charged.** The bill showed SGST 0.20 + CGST 0.20, and GST Central Sales 12% stayed empty.
  - CGST Sales 6% went to ₹5.91 Cr (6.73 − return + 0.20).
- **Finding:** in retail (patient) billing, the tax type comes from the counter bill, not from the linked ledger's GST Heading. To get IGST in Marg you must use a wholesale/party bill, or a ledger with an outside-state GSTIN. A retail pharmacy bill always charges local tax, which is legally right for walk-in sales (place of supply = shop).

### Batch stock trail for PARACIP 500 (tablets)
| Step | PC01 | PC02 | Total |
|---|---|---|---|
| After purchase | 100 | 50 | 150 |
| After sales | 75 | 40 | 115 |
| Sale return CN00002 | 75 | **45** | 120 |
| Purchase return DN00002 | **55** | 45 | 100 |
| Sale A000003 (UP PHARMA) | 55 | 44 | 99 |

### Build notes for our app
1. **Sale return must start from the original bill** and put stock back into the **same batch**, at the original rate and tax. Allow a "without bill" return only with a manual batch choice.
2. **Purchase return:** offer quick modes such as "all expired", "near expiry" and "manual". Show NE/expired tags in the batch list. Default the rate to the last purchase rate from that supplier, and post a debit note against the supplier.
3. **Place of supply:** decide IGST vs CGST+SGST from **customer state vs shop state** (GSTIN first two digits, or the state picked), **per bill**. Walk-in counter sales stay local. Show the tax type on screen before saving. Marg hides this inside the ledger's "GST Heading", and its state list did not open.
4. Warn when an "outside state" customer has no GSTIN (Marg silently changes it to unregistered).

## Addendum 6: IGST on a wholesale (party) bill (6 Dec 2026)

**Setup change:** in a Pharmacy Retail company the Sale menu only has Counter Sale. Wholesale billing is hidden behind a setting: Masters → MARG Setups → Control Room → Search "WHOL" → **"Wholesale Billing Required" = Y** (I changed N to Y in this test company; set it back to N to undo). After that the Sale menu splits into **Retail : Bill / Challan** and **Wholesale : Bill / Challan**.

**Wholesale bill A000004 to UP PHARMA (1 tablet PARACIP 500, batch PC02):**
- The header has **Name (party) and Bill No**, with no patient or doctor fields. As soon as the party was picked, **Type = CENTRAL**, taken from the ledger's GST Heading.
- The batch picker showed **F.Rate 42.56 instead of 38**. On a wholesale bill the rate is **tax-exclusive** ("Tax-T-E 12%"): 38 + 12% = 42.56. Retail bills treat MRP as GST-inclusive.
- The bill footer showed **IGST 4.56**, with no CGST/SGST lines.
- Before saving, a **"Bill in loss" alert** came up: item value 42.56, item cost 25, bill expense 15, bill margin 10, BILL IN LOSS 7.44. It offered "Add more items" or "Save bill". The grid also showed "Add More 7.44".
- Saved on credit (cash received 0).

| Ledger | Posting |
|---|---|
| UP PHARMA | Dr 42.56 (balance now 46.36 Dr incl. earlier 3.80) |
| **GST CENTRAL SALES 12%** | **Cr 38.00** |
| **IGST SALES TAX 12%** | **Cr 4.56** |
| CGST/SGST 6% | unchanged |

**Conclusion:** Marg charges IGST only on a **party (wholesale) bill to a ledger whose GST Heading = Central**. The tax type is fixed at the bill header from the party, and it goes to separate "central sales" and "IGST" ledgers for each rate. Counter/retail bills always charge local tax. PC02 stock now 4:3 (43 tabs), item total 98.

**Build notes:**
1. Decide intra- vs inter-state **once per bill from the party's state vs the shop's state**. Show it in the bill header ("Local" / "Inter-state – IGST") before any items are added, and recalculate if the party changes.
2. Keep separate sales ledgers for local and inter-state sales, each rate, and IGST, so that GSTR-1 B2B/B2CL and the HSN summary fall out of the ledgers directly.
3. Support both price modes: MRP-inclusive for retail and rate + GST for wholesale. Show which one is active.
4. A "bill below cost/margin" warning is worth copying, but make the cost basis clear. Marg added a flat "bill expense 15", which is confusing on a ₹42 bill.
