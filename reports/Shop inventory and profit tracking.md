# Fix profit first, then add purchases

Everyone from DMart-scale retailers to the corner kirana runs on the same money chain: goods come in at a cost, sit as stock, leave as sales, and profit is what remains after cost of goods and running expenses. Grocery Khata records the stock half well, but it breaks the chain in three places. Past profit changes whenever a cost price changes, goods bought on credit cannot be recorded, and there is no stock value or real profit and loss (P&L). The recommended build order is therefore: first make the existing profit number trustworthy, using one or two new columns and no new screen; then add a multi-line purchase bill with a supplier khata; then derive a one-page monthly P&L, a stock value and supplier dues from that data. Shopkeepers should see five things: an item stock list, a "buy soon" list, purchase bill entry, supplier dues and a monthly profit page, which is the minimum set that competing apps imply. Purchases and supplier entry should stay free so the data is complete, while analysis stays behind the paid `reports` feature, owner only. Evidence quality is uneven. The app findings come from reading the code, without running it. The market findings rest mostly on vendor pages and search summaries, and margin figures are indicative. No shopkeeper has validated any of these designs, and the tax points need a CA's review.

## Large retailers run one chain, and a kirana needs only part of it

ERPs share a sequence of purchase order, goods receipt, stock ledger, costing, then count and adjust. The costing step is where the options sit. **TallyPrime defaults to Average Cost** among many methods ([Tally help](https://help.tallysolutions.com/tally-prime/inventory/stock-valuation-methods-tallyprime/)), and Zoho Inventory offers FIFO and weighted average, where the average is the value of available quantity divided by that quantity ([Zoho help](https://www.zoho.com/inventory/help/reports/inventory-valuation-reports.html)). Picking order and financial costing are separate decisions ([Octura](https://octurasolutions.com/resources/12-odoo-features-that-reduce-inventory-carrying-costs)), so a shop can sell old stock first and still use one averaged cost per item.

Stock control follows the same logic at smaller scale. Cycle counting checks portions of stock on a rolling basis, commonly A items monthly, B quarterly and C twice yearly ([Cleverence](https://www.cleverence.com/articles/business-blogs/odoo-cycle-count-4729/)). Shrinkage is poorly disclosed: one 2024 report calls it "something of a taboo", citing V-Mart at 0.5% and a retail association view that up to 0.5% is manageable ([Third Eyesight](https://www.thirdeyesight.in/tag/organised-retail/page/7/)). An accounting firm's unsourced 1-2% of sales figure blames loose-item weighing and unlogged returns more than theft ([Patron Accounting](https://www.patronaccounting.com/blog/stock-shrinkage-gross-margin-retail)). No current Indian grocery figure was found, and how DMart or Reliance handle goods receipt, costing and shrinkage internally is largely undisclosed.

DMart's FY26 results give a ceiling for scale, not a target. Its EBITDA margin was **7.8%** ([DMart press release](https://nsearchives.nseindia.com/corporate/DMART_02052026173007_ASLPressRelease02052026.pdf)), with gross margin reported at 14.30% and inventory days at 33.2 ([ScanX](https://scanx.trade/stock-market-news/companies/avenue-supermarts-fy26-results-revenue-rises-15-9-to-66-968-cr/46523060)). Other sources disagree, at 29.2 days ([Quartr](https://quartr.com/events/avenue-supermarts-limited-dmart-investor-update_FYuEztZU)) and 15.06% gross margin ([Stockezee](https://www.stockezee.com/stocks/dmart/financials)), probably because definitions differ. Do not show these in the app.

What should transfer is the discipline rather than the machinery. A required purchase order would be wrong for a shopkeeper who orders by phone from a salesman, so the purchase bill entry should serve as the goods receipt. ABC needs no formula: rank items by 90 days of gross profit and label the top ones "important", then prompt a spot-count of a few each week instead of a full stock-take. The cut-offs are a product choice.

## Kiranas earn thin margins, and the hidden leaks are not transactions

Reliable margin data is thin. Blended gross margin of roughly **8-15%** is a working range, not a measurement. Accountune's unattributed "indicative" bands put blended gross at high single digits to mid teens, with branded staples at low to high single digits and loose goods at mid teens to 30% ([Accountune](https://accountune.com/kirana-store-profit-margin)). Other sources give "close 8-10%" gross ([India Retailing](https://www.indiaretailing.com/?p=46615)) and staples at 5-8% ([IIFL](https://www.iifl.com/index.php/blogs/gold-loan/kirana-store-business-plan-india)). The category spread matters more than the average, because a shop selling more staples can grow sales and earn less per rupee, and many published figures mix gross margin with net profit ([Accountune](https://accountune.com/kirana-store-profit-margin)).

The same source says rent is usually the largest fixed cost and staff second, and that wastage and expiry are the most underestimated costs because they never appear as a transaction. It also suggests that credit older than 60 days is likely uncollectible. Trade credit is reported as the most popular working capital source for grocery stores, though the evidence is a student project ([IIMB](https://repository.iimb.ac.in/handle/2074/19444?mode=full)). If that holds, money owed to suppliers deserves the same weight as money owed by customers. Adoption is its own constraint: in a 2022 venture-funded survey of 200 stores, 26% struggled to learn or adopt new tools and 16% cited cost ([Flourish](https://flourishventures.com/research/digitizing-the-corner-shop/india-spotlight/)). No large study measures what kiranas actually record for stock, so the likely pain points are inferred: typing item-level purchases, loose goods with no fixed unit, unrecorded wastage and home use, and mistaking cash for profit.

Competing apps set the baseline. Stock summary, low-stock reporting and P&L are common, and Vyapar is the broadest of those reviewed.

| App | Stock and reorder | Profit | Purchases and suppliers |
|---|---|---|---|
| Vyapar (vendor claims) | [Stock summary with quantity and value](https://vyaparapp.in/blog/?p=4124); [minimum quantity alerts and Low Stock Report](https://vyaparapp.in/guides/how-to-set-a-low-stock-alert-in-vyapar) | [P&L plus item, bill and party-wise profit](https://vyaparapp.in/blog/vyapar-app-features/) | [Claims auto-created purchase orders](https://api1.vyaparapp.in/free/inventory-management-software/retail), workflow unverified |
| myBillBook (help docs) | [Stock summary, low stock report, stock value with or without tax](https://knowledge.mybillbook.in/articles/0497559-how-to-choose-stock-value-with-or-without-tax-in) | [Gross and net profit by period](https://knowledge.mybillbook.in/articles/9707273-comprehensive-financial-reporting-daily-summary-balance-sheet-and-pandl-statement) | Purchase order flow not confirmed |
| Khatabook (listings) | [Live stock with price history](https://www.capterra.in/software/197475/khatabook); [low-stock alerts](https://apps.apple.com/us/app/id6633420817) | Not confirmed | [Core is customer credit and reminders](https://apps.apple.com/us/app/id6633420817) |
| Marg | Not verified | Not verified | Not verified |

myBillBook's with-tax or without-tax choice shows that GST treatment of stock is a real decision. Grocery Khata should set a default from the shop's GST status rather than ask a shopkeeper an accounting question, subject to CA review.

## Grocery Khata tracks stock quantities well, but its profit figure is unsound

The foundation is good. Stock is a cached total over an append-only, signed movement log covering opening, purchase, sale, adjustment and stocktake, and a test asserts the two agree ([Product.cs](../backend/src/GroceryKhata.Api/Catalogue/Product.cs), [StockTests.cs](../backend/tests/GroceryKhata.Api.Tests/StockTests.cs)). Customer dues are complete, with balances, FIFO ageing and CSV export ([Reports.cs](../backend/src/GroceryKhata.Api/Ledger/Reports.cs)).

Profit is the weak point. The report computes line amount minus quantity times **today's** `Product.CostPrice`, and bill lines do not store cost ([Reports.cs](../backend/src/GroceryKhata.Api/Ledger/Reports.cs), [LedgerService.cs](../backend/src/GroceryKhata.Api/Ledger/LedgerService.cs)). Take 100 kg sold in October at ₹44 against a ₹40 cost, for ₹400 profit. A November purchase at ₹43 silently rewrites October to ₹100. Old reports never stay stable, and the most volatile staples suffer most.

| Item | Today | Effect |
|---|---|---|
| Cancelled bills, kharcha, owner drawings, stock purchases | Handled correctly in the profit sum | None |
| Returns | Not deducted; a refund leaves the bill line whole ([Disputes.cs](../backend/src/GroceryKhata.Api/Ledger/Disputes.cs)) | Profit overstated by the margin |
| Wastage, damage, count shortfall | Report never reads stock movements | Losses invisible |
| GST | Stays inside monthly line amounts, though the year report removes it | GST shops' profit overstated unless cost is also GST-inclusive; the basis is undefined |
| Uncosted lines | Excluded from margin, while kharcha is deducted in full | Net profit reads falsely low or negative |
| Challans not yet invoiced | Stock leaves now, sales appear at invoice ([Trades.cs](../backend/src/GroceryKhata.Api/Ledger/Trades.cs)) | Timing gap |

The uncosted-line trap is likely common: items from the common list always start with no cost ([ProductEndpoints.cs](../backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs)), and the coverage note sits beside the top figure, not the net line ([ReportsScreen.tsx](../frontend/src/screens/ReportsScreen.tsx)). Production usage was not examined, so the real share of costed items is unknown.

The purchase side has a structural hole. "Goods in" handles one quantity on one item page, with no supplier, bill or amount owed, and the time is always now ([StockService.cs](../backend/src/GroceryKhata.Api/Catalogue/StockService.cs)). Paying for stock is a separate kharcha entry whose mode is only Cash or UPI, and the bill photo reader reduces a wholesaler's bill to one line ([Expenses.cs](../backend/src/GroceryKhata.Api/Ledger/Expenses.cs), [BillPhotos.cs](../backend/src/GroceryKhata.Api/Ledger/BillPhotos.cs)). Supplier dues do not exist. A shopkeeper who buys on credit must either log money that never left the drawer or leave the debt invisible, and a 30-item delivery means 30 trips into 30 item pages, which probably explains why costs stay empty.

Three smaller problems need attention before profit is presented as real. Helpers can read monthly profit through the API and edit costs, which rewrites history, because `/reports/month` accepts any shop member and `PUT /products/{id}` has no owner policy. The "Reduce" sheet always sends negative quantity, including for reason "return", which is wrong if the goods came back from a customer ([ProductScreen.tsx](../frontend/src/screens/ProductScreen.tsx)). Cancelling yesterday's paid bill today appears to lower yesterday's cash book with no money out today, leaving a saved cash count in disagreement ([CashBook.cs](../backend/src/GroceryKhata.Api/Ledger/CashBook.cs), [CashCounts.cs](../backend/src/GroceryKhata.Api/Ledger/CashCounts.cs)); this was not reproduced by running it.

## Build in three steps, snapshotting cost before anything else

All of this section is proposal, not existing code.

**Step 1 makes profit correct with no new screen.** Add `BillLine.UnitCost`, copied when a bill is created, and carry it through challans the way `taxSnapshot` carries GST. Reports use it, falling back to current cost for old lines marked "estimated". Fill cost on adjustment movements so losses keep their value, deduct settled returns in the month of refund, put the coverage warning beside net profit, and hide or caveat net profit below a threshold such as 80%. Restrict cost edits, `costPrice` and `/reports/month` to owners, and fix the return direction. Old lines cannot recover true cost, so do not promise accurate history.

**Step 2 adds purchases and a supplier khata, the largest piece.** New tables are `suppliers`, `purchases`, `purchase_lines` and `supplier_entries`, with `PurchaseId` on stock movements and `SupplierEntryId` on expenses. Saving a purchase writes the bill, lines, stock movements, cost update, supplier entry and balance in one transaction. Paying a supplier writes a supplier entry and a linked Purchase kharcha, so the cash book and drawer count work with no further change. Petty mandi buying can stay a plain kharcha line, with a nudge to avoid double entry. Make supplier optional and prefill last cost, so entry stays quick. Backdating is needed, reusing the bill rules, and a future line-item bill photo reader would address the typing burden directly.

**Step 3 derives the views, storing nothing new.** The notes offer two ways to reach the same page. The textbook form is sales minus (opening stock + purchases − closing stock), and Grocery Khata's form sums snapshotted cost per line and then shows stock losses separately. The second is the better fit for a daily app, because it needs no closing count. It also avoids a known double count: if damaged stock is merely absent from closing stock, it is already inside cost of goods, and deducting it again would be wrong.

| Line (invented figures) | ₹ |
|---|---|
| Sales, less returns, without GST for GST shops | 3,00,000 |
| Cost of goods sold | 2,60,000 |
| **Gross profit (13.3%)** | **40,000** |
| Stock lost: damage, wastage, count difference | 2,000 |
| Running kharcha: rent, staff, electricity, other | 20,000 |
| Credit written off | 1,000 |
| **Net profit before owner's drawings and tax** | **17,000** |
| Costed share of sales | shown as a percentage |
| Not costs, shown as memo: goods bought, taken home | — |

The audit's formula omits credit written off, which the practice layout includes. It needs a write-off action that the audit did not identify, so this line can wait. Home use is not an expense, but it does reduce stock, so it needs its own reason on stock movements.

**Costing is the one place the two notes disagree.** The practice note favours moving weighted average, and the app audit favours snapshotted last purchase cost as the smallest change. I recommend sequencing them. Ship last-cost snapshots in step 1, then change what updates `Product.CostPrice` to a moving average when purchases arrive in step 2. Bill lines snapshot whichever value exists, so the switch needs no report changes. The reason is tax-facing: the sources name FIFO or weighted average for interchangeable goods under ICDS II ([Taxheal](https://www.taxheal.com/icds-ii-income-computation-and-disclosure-standard-ii.html)), and last purchase cost is not among them. In rising prices, last cost also overstates cost of goods sold. The averaging must handle negative stock, which this app allows; one option is to take the incoming cost whenever stock is zero or below. FIFO lots are not justified. Loose goods with no reliable per-unit cost may suit a category margin instead, which also needs design.

| Screen | Shows | Audience |
|---|---|---|
| Home | Supplier dues row beside low stock | Owner for dues |
| Items | Stock value and "n items without cost"; later a Buy list with suggested quantity | Value is owner only |
| `/purchases/new`, `/purchases` | Supplier, item rows, total, paid now, cash or UPI, offline; list with cancel | All staff |
| `/suppliers`, `/suppliers/:id` | Balance, entries, Pay, statement, mirroring khata | All staff to enter |
| Reports | P&L card replaces profit card; costed share; added to `month.csv` | Owner, `reports` feature |

**Plan gating is for you to confirm.** The default keeps purchases and the supplier ledger on every plan, because capture is already free and incomplete data would weaken every report. P&L and stock value sit under `reports` from Basic at ₹59 a month ([Subscriptions.cs](../backend/src/GroceryKhata.Api/Billing/Subscriptions.cs)). If P&L should be a premium hook, a new feature key at Silver is the alternative.

## Year-end numbers make stock value a tax input

ITR-4 for AY 2026-27 reportedly requires sundry creditors, inventories, sundry debtors, bank balance and cash in hand as at 31 March 2026, even for presumptive filers ([Taxheal](https://www.taxheal.com/?p=129364), [A2Z Taxcorp](https://a2ztaxcorp.net/cbdt-makes-balance-with-banks-disclosure-mandatory-in-itr-4-for-ay-2026-27/)). These come from a blog and need confirming in the utility, and the AY 2027-28 fields were not checked. Four of the five map neatly onto this design: supplier balances, stock value, customer dues and the cash count. Bank balance would need a manual entry, as the audit found no bank balance tracking.

This changes one design assumption. A derived stock value cannot answer "what was it on 31 March?" once the date has passed, so the owner needs a dated year-end snapshot, which carries forward as next year's opening stock. ICDS II calls for lower of cost and net realisable value and no method change without reasonable cause ([Taxheal](https://www.taxheal.com/icds-ii-income-computation-and-disclosure-standard-ii.html)). It also allows a retail method for many fast-changing items with similar margins, which suggests a fallback for shops without item costs: shelf value × (1 − average margin %), preferably by category. Whether that suits a mixed kirana needs a CA's view.

Several legal points remain open: whether ICDS II strictly binds presumptive filers, whether such filers need a formal valuation, and how Section 145A's tax-inclusive rule ([ITAT order](https://itat.gov.in/public/files/upload/1727959764-558%20Marine%20Business%20Associates.pdf)) works with GST input credit. The Income-tax Act, 2025 has applied since 1 April 2026, with Section 58 consolidating presumptive provisions ([official section page](https://www.incometaxindia.gov.in/w/section-58-144)), so any wording in the app should be checked against the enacted text. Label these figures as records for your CA, not tax conclusions.

## Conclusion

The instinct is to treat this as a missing inventory feature, but quantities are already the app's strongest area. The gap is that money and goods are recorded separately, and a single purchase bill closes most of it, because the same entry feeds stock, cost, supplier dues, cash and the P&L. Its success also depends on effort: if entering a bill feels slower than ignoring it, cost coverage stays low and every downstream number stays an estimate. Coverage is therefore the product's real health metric, and should be measured in production before step 2 is sized.

An honest "estimated" label is a better first release than a precise-looking figure. Showing a shopkeeper a stable, caveated profit is low-cost, and a number that changes after the fact will damage trust in the product as a record. Before committing to step 2, ask a handful of shopkeepers whether supplier dues or trustworthy profit matters more to them, since the audit offers no evidence of demand for either.
