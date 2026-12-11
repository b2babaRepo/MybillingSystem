# Marg ERP: Item Master and Inventory/Stock Logic

Scope note: almost every primary source is Marg's own support knowledge base (care.margcompusoft.com, short Q&A pages tagged "Marg ERP 9+" or "Marg Books"). Pages are short FAQs, not a field reference manual. No source distinguished Marg ERP 9+ from "AI+" (2025-26) behaviour; menu paths below are from 9+ pages. Marg Books is a sister cloud product, and its formulas sometimes differ from Marg ERP 9+ (flagged below).

## 1. Item master fields and meaning

### Takeaway
Items are created in Masters > Master > Item Master. Confirmed fields: Unit-1 and Unit-2 with a numeric Conversion, a Decimal yes/no flag for loose sale, MRP plus Rate-A/B/C selling rates (can be derived from purchase rate or MRP via a margin %), Maximum Qty, Reorder Qty, a per-item working style ('S' = secondary/batch), and batch-level hold. I found no sourced explanation of salt, colour type, item type, negative flag, rack or local/central taxability.

### Cited Findings
- Item Master is how you create an item, and items must exist "to maintain the stock". The path is Masters > Master > Item Master — [Marg Care: create new item](https://care.margcompusoft.com/margerp/inventory-master/3238/1/how-to-create-new-item-in-marg-software)
- The item master has a Maximum Qty field (the most stock that should be held) and a Reorder Qty field (how much to reorder) — [Marg Care: create item](https://care.margcompusoft.com/margerp/inventory-master/3238/1/how-to-create-new-item-in-marg-software) (seen in the search snippet; the full page was too large to read)
- Multi-unit: one item can be sold or bought in two units. Example: a strip of 10 tablets, sold as a strip or as single tablets. Unit-2 names the larger unit (strip/box) and Conversion is the number of smaller units in it — [Marg Care: enable multi-unit](https://care.margcompusoft.com/margerp/inventory/2001/1/How-we-can-enable-multi); [2nd unit cursor in purchase](https://care.margcompusoft.com/margerp/batch/181759/1/if-cursor-does-not-wait-on-2nd-unit-box-strp-while-creating-purchase-bill-then-how-to-resolve-it-in-marg-software)
- The Conversion field allows only 3 digits before the decimal by default. A Control Room setting makes it longer — [Marg Care: increase conversion length](https://care.margcompusoft.com/margerp/inventory-master/183832/1/how-to-increase-length-conversion-field-in-item-master-of-marg-software)
- Changing conversion on an item whose rates are tied to it raises the alert "Rates based on conversion, Want to change conversion!" (rates are stored per unit and depend on conversion) — [Marg Care](https://care.margcompusoft.com/margerp/inventory-master/132491/1/how-to-the-resolve-alert-of-rates-bases-on-conversion-want-to-change-conversion-which-display-while-changing-conversion-in-an-item-in-marg-software)
- Decimal = Yes allows loose (fractional) quantity sales; Decimal = No allows whole units only — [Marg Care: enable decimal](https://care.margcompusoft.com/margerp/inventory/170518/1/How-to-enable-decimal-in); [Marg Books decimal](https://care.margcompusoft.com/marg-book/inventory-master/184823/9/how-to-enable-decimal-for-quantity-in-item-in-marg-books)
- The item list shows Rate-A and MRP by default, and Rate-B and Rate-C can be added — [Marg Care: display Rate A,B,C](https://care.margcompusoft.com/margerp/calculation/140921/1/How-to-display-rate-A,B,C); [hide Rate A,B,C](https://care.margcompusoft.com/margerp/calculation/140922/1/How-to-hide-rate-A,B,C)
- Rates can be generated from purchase rate or from MRP, plus or minus a percentage. Example: purchase rate 100 with a 10% item margin gives Rate-A of 110 — [Marg Care: generate Rate A](https://care.margcompusoft.com/margerp/batch/177944/1/How-to-generate-Rate-A-on); [Rate B](https://care.margcompusoft.com/margerp/multi-editing/151262/1/How-to-generate-Rate-B-on); [fix margin](https://care.margcompusoft.com/margerp/inventory/2747/1/How-to-fix-margin-in)
- Multi-editing can bulk-replace Rate-A with Rate-B, or MRP with Rate-A, across items — [Marg Care: replace A rate](https://care.margcompusoft.com/margerp/multi-editing/1707/1/How-to-Replace-A-Rate); [replace rate with MRP in batch window](https://care.margcompusoft.com/margerp/inventory-master/3204/1/how-to-replace-any-rate-with-mrp-in-item-batch-window-in-marg-software)
- MRP can be changed at item and batch level — [Marg Care: change MRP](https://care.margcompusoft.com/margerp/inventory-master/38818/1/How-to-Change-MRP-in)
- Tax on an item can be changed during a Brk/Exp Receive entry, so tax is item-level but can be overridden per transaction — [Marg Care](https://care.margcompusoft.com/margerp/breakage-expiry-receive/118029/1/how-to-change-tax-of-an-item-at-the-time-of-creating-brk-exp-receive-entry-in-marg-software)

### Inferences
- Data model to copy: item {unit1, unit2, conversion (unit1 qty per unit2), allowDecimal, mrp, purchaseRate, rateA, rateB, rateC, marginPct, maxQty, reorderQty, minQty/shortageQty, workingStyle, hsn, gstRate}. Store quantity internally in the smallest unit, and treat Unit-2 as display/entry only. Marg's conversion-change alert suggests storing rates per unit as well.
- Rate-A/B/C work as price lists (retail/wholesale/special) assigned per party or chosen at billing.

### Gaps
- No sourced definitions for Salt, Company/Category linkage, Colour Type, Item Type, the Negative-stock flag in the item master, Store/Rack, Minimum level, or Local/Central taxability. The pages exist but were 600-900 KB of HTML each, and the fetch tool returned only the header text.

## 2. Batch / expiry / MRP / serial (Secondary) vs Primary working style

### Takeaway
The company-level working style is either "Normal Without Secondary" (stock held per item only) or "Secondary" (stock held per lot: batch, MRP, size or serial). Items can also be flagged 'S' individually. The batch window can be sorted by expiry, mfg date, FIFO date or name. Part of a batch can be put on hold, and a Near Expiry report lists stock expiring in a date range.

### Cited Findings
- Normal Without Secondary is for inventory without lot numbers. Secondary is for lot-wise tracking by batch no., MRP, size or serial no. (footwear and garments use size/colour) — [Marg Care: change working style](https://care.margcompusoft.com/margerp/general-queries/2402/1/How-to-change-working-style)
- The style is changed per company (main screen > select company > F3 > Company Alteration) and can be switched during billing with Ctrl+F2. Control Room Secondary settings set a separator (@, # or *) that splits batch from MRP, e.g. "@123". An item-level working style field takes 'S', after which File Maintenance must be run — [same source](https://care.margcompusoft.com/margerp/general-queries/2402/1/How-to-change-working-style); [enable batch-wise setup](https://care.margcompusoft.com/margerp/batch/2255/1/how-to-enable-batch-wise-setup-in-marg-software)
- The Batch, Size, MRP and Ref columns can each be turned on or off in item master — [Marg Care](https://care.margcompusoft.com/margerp/inventory-master/3318/1/How-to-enable-disable-Batch,Size,MRP,Ref-on)
- The batch window can be indexed by expiry, manufacturing date, FIFO date or batch name (Control Room > Marg Setups). This decides which batch is offered first at sale — [Marg Care: index batch](https://care.margcompusoft.com/margerp/inventory/169488/1/How-to-index-the-batch)
- Hold: Item Master > Batch Detail > hold flag + quantity. That quantity is reserved, and billing shows a hold-stock alert — [Marg Care: hold batch](https://care.margcompusoft.com/margerp/inventory-master/148618/1/How-to-hold-batch-of)
- Expiry can be edited per batch — [Marg Care: change expiry](https://care.margcompusoft.com/margerp/inventory-master/43188/1/How-to--Change-Expiry)
- Near Expiry Stock report: Stocks menu, filtered by an expiry from-to range and stock status — [Marg Care: near expiry](https://care.margcompusoft.com/margerp/inventory-reports/30305/1/how-to-view-near-expiry-report-in-marg-software)
- Batch-wise Stock & Sale Analysis: Daily Reports > Daily Working > set "Avg:Mst.Rate/batch Wise" = Batch Wise — [Marg Care](https://care.margcompusoft.com/margerp/daily-working/184846/1/how-to-view-batch-wise-stock-and-sales-analysis-report-in-marg-erp-software)

### Inferences
- Model a stock_lot table (item, batch, expiry, mfgDate, mrp, purchaseRate, saleRates, qty, holdQty, store). Free qty = qty - holdQty. FEFO is "index by expiry" and FIFO is "index by FIFO date". Marg offers the batch list in that order and the user picks, rather than allocating automatically.
- A batch+MRP key lets the same item carry multiple MRPs at once, which is needed for FMCG MRP revisions.

### Gaps
- No Marg source on a "dump stock" mechanism or a ban flag beyond hold. No Marg-specific serial-number page was found.

## 3. Valuation, opening stock, Refresh Balances and Error Checking

### Takeaway
The Stock Valuation report (Stocks > Stock Valuation) supports average-rate and last-rate bases, with "Master or Average" as the valuation-basis option and tax inclusion selectable. Opening stock is entered as a Stock Receive voucher against a "Stock Feeding Opening" ledger. Refresh Balances recomputes stock and account balances from transactions, for a single item or all items. Error Checking fixes mismatches between item stock and the stock register.

### Cited Findings
- Valuation on average rate basis and on last rate basis. Path: Stocks > Stock Valuation — [Marg Care: stock valuation](https://care.margcompusoft.com/Question.aspx/91672/1/Stock-valuation-in-Marg-ERP)
- A "Valuation bases of Stock" option offers Master or Average, with or without tax — [Marg Care search snippet, same article cluster](https://care.margcompusoft.com/Question.aspx/91672/1/Stock-valuation-in-Marg-ERP)
- P&L closing stock is computed batch-wise, while Stock & Sale Analysis defaults to master-wise, so the two can differ. Negative batches also cause mismatches; the fix is to remove negative batches and run Batch Updation — [Marg Care: closing stock](https://care.margcompusoft.com/margerp/batch-updation/375/1/When-calculate-closing-stock-in); [mismatch](https://care.margcompusoft.com/margerp/daily-working/50250/1/How-to-resolve-the-mismatch)
- Opening stock: Transaction > Stock Receive > New, date, ledger "Stock Feeding Opening" — [Marg Care: feed opening](https://care.margcompusoft.com/margerp/opening-balances/102/1/How-we-can-feed-opening)
- Refresh Balances: Masters > Refresh Balances > Single Item / All Items. It fixes stock and account balance errors — [Marg Care: refresh](https://care.margcompusoft.com/margerp/refresh-balances/22028/1/If-Stock-Balance-is-not)
- For item stock vs item register mismatches: Refresh Item Stock, then run Error Checking — [Marg Books](https://care.margcompusoft.com/marg-books/inventory-master/182374/9/how-to-resolve-mismatch-between-item-stock-and-item-register-stock-in-marg-books)
- Negative stock can be moved to a scrap store with the "Self breakage/expired and waste" entry. There is also a page on removing negative stock in a multi-unit setup — [Marg Care](https://care.margcompusoft.com/margerp/stock-issue/177996/1/how-to-remove-negative-stock-from-the-current-stock-in-multi-unit-setup-in-marg-software)

### Inferences
- Marg stores a cached balance per item/batch alongside the voucher lines. "Refresh" rebuilds the cache from the vouchers, and "Error checking" validates them. To replicate: make the stock ledger the source of truth, keep a materialised balance, and provide a rebuild job.
- Use the "Master" rate (purchase or cost rate in the item master) for a fast valuation, and keep a moving average as an alternative.

### Gaps
- No source confirmed FIFO valuation. The exact meaning of "rewriting" was not found.

## 4. Re-order logic

### Takeaway
Marg ERP 9+ "Reorder for Days X" computes (sold qty over N days) × multiplier − closing stock, then turns the result straight into a purchase order. Marg Books documents four bases: Sale, Minimum, Shortage (defined shortage qty − closing) and Last Sale.

### Cited Findings
- ERP 9+: the user enters the number of days and a multiplier. Formula = (Sold Qty) × No. of times − Closing Stock. Example: 75 × 1 − 26 = 49. Esc > Save > "Generate Purchase Order" — [Marg Care: re-order](https://care.margcompusoft.com/margerp/re-order-management/101565/1/How-to-generate-Re-order-on)
- Marg Books bases: Sale, Minimum, Shortage, Last Sale — [Marg Books re-order](https://care.margcompusoft.com/marg-book/inventory-report/174024/9/what-is-the-process-of-re-order-management-in-marg-books)
- Shortage basis = Defined Shortage Qty − Closing Stock. Example: shortage 1,100, closing 400, so 700 is ordered. The sales window defaults to "7*1" (7 days × 1) — [Marg Books shortage](https://care.margcompusoft.com/marg-book/inventory-report/174019/9/Process-of-Re-order-(Shortage-Basis))
- Minimum basis = defined minimum qty − closing stock — [Marg Books minimum](https://care.margcompusoft.com/marg-book/inventory-report/174017/9/Process-of-Re-order-(Minimum-Basis)) (from the search summary)
- Marg Books sale basis reorders only when current stock < sold qty. Example: 600 − 400 = 200 — [Marg Books sale basis](https://care.margcompusoft.com/marg-book/inventory-report/174004/9/Process-of-Re-order-); last-sale basis orders the last day's sold qty — [Marg Books](https://care.margcompusoft.com/marg-book/inventory-report/184718/9/process-of-re-order-last-sale-basis-in-marg-books)

### Inferences
- Implement suggestedQty = max(0, f(item) − closingStock), with f being one of: sales(N days) × k, minQty, shortageQty, or lastDaySale. Allow grouping by supplier/company, then convert the suggestions to a PO.

### Gaps
- No Marg source found on ABC analysis or a separate "purchase planning" screen.

## 5. Breakage/expiry receive and issue

### Takeaway
Brk/Exp Receive records damaged or expired goods returned by customers. Brk/Exp Issue sends them back to suppliers, with or without tax. Both feed a separate breakage/expiry stock rather than saleable stock. Separately, self breakage/expiry moves stock to a scrap store.

### Cited Findings
- A Brk/Exp Receive is created when a customer returns damaged or expired products — [Marg Books](https://care.margcompusoft.com/marg-book/brk-exp-receive/177964/9/what-is-the-process-of-brk-exp-receive-in-marg-books); it can be loaded into later entries — [Marg Care: load brk/exp receive](https://care.margcompusoft.com/margerp/breakage-expiry-receive/98923/1/How-to-load-brk-exp-receive)
- Brk/Exp Issue returns goods to suppliers and maintains a "Breakage expiry stock" to track them. The rate defaults to MRP less GST, and Control Room options change this — [Marg Care](https://care.margcompusoft.com/margerp/inventory/40999/1/When-generating-Brk-Exp-Issue); [modify](https://care.margcompusoft.com/margerp/breakage-expiry-issue/38226/1/How-to-modify-Brk-Exp-Issue)
- If a self breakage/expiry entry is missing from the ledger, find it via Control Room "Search in All" — [Marg Care](https://care.margcompusoft.com/margerp/inventory/2652/1/if-self-breakage-expiry-entry-does-not-post-in-ledger-register-then-how-to-resolve-it-in-marg-software)
- A Replacement Issue flow exists for exchanging damaged goods — [Marg Care](https://care.margcompusoft.com/margerp/replacement-issue/33897/1/replacement%20issue)

### Inferences
- Model a non-saleable "damaged/expired" bucket or store. Customer return: +damaged stock, plus a credit to the party. Supplier return: −damaged stock, plus a debit note.

### Gaps
- The exact accounting effect and whether saleable stock is touched were not confirmed.

## 6. Stock issue/receive between stores

### Takeaway
Multi-store must first be enabled and stores created. Transfers use Transactions > Stock Issue > New with a From Store and a To Store. Stock Receive serves as a physical-vs-book adjustment and for opening stock. Both can require approval.

### Cited Findings
- Store transfer: Stock Issue > New, From Store A → To Store B. Item load modes are Bill Bases, Issue Bases, Receive-Issue and Manual (Ctrl+W). Check the result in Stocks > Current Stock per store — [Marg Care: transfer](https://care.margcompusoft.com/margerp/stock-issue/1669/1/How-to-transfer-stock-from)
- Stock Receive adjusts mismatches between godown and software stock, and is also used for opening stock. Issue/Receive is toggled in Control Room — [Marg Care](https://care.margcompusoft.com/margerp/inventory/2704/1/How-to-enable-disable-Stock-Issue-Receive)
- The "Only used if Multi Store" alert means stores have not been created — [Marg Care](https://care.margcompusoft.com/margerp/inventory/86590/1/if-only-used-if-multi-store-alert-appear-at-the-time-of-selecting-store-t-f-in-stock-issue-entry-then-how-to-resolve-it-in-marg-software)

### Inferences
- A transfer is a single voucher with two legs: −qty at the from-store and +qty at the to-store, per batch. Balances are keyed (item, batch, store).

### Gaps
- No detail found on inter-branch (separate company or GSTIN) transfers, or on floor/rack-level store rooms.
