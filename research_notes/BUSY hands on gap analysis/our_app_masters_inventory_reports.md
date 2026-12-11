# Grocery Khata vs BUSY Magic: masters, inventory, reports (code evidence)

All paths are relative to the repo root (C:/Users/Ravi Mishra/source/repos/Grocery_app). Backend: backend/src/GroceryKhata.Api (abbreviated `API/`). Evidence was read from code on 2026-12-06. No code was changed.

## 1. Item master

### Takeaway
We have it, with more trade-specific fields than BUSY. We avoid BUSY's "contradictory toggles saved silently" bug in part: the server forces some flag combinations to make sense, but it does not reject all of them.

### Cited Findings
- Product fields: Name, Category, Unit (enum), SellingPrice, CostPrice, GstRate (prices GST-inclusive), HsnCode, Mrp, Stock (a cache of the movements), Reserved, ReorderLevel ("at or below this, low-stock list"), Uncounted (like BUSY "Don't Maintain Stock"), IsActive ("hidden from billing and lists, kept for history"), IsService, PackSize/PackUnit, BagSize/PurchaseUnit (bag/carton alongside the base unit), UnitsPerPack (medicine strips), WholesalePrice/WholesaleMinQty, BagPrice, BillName, Size/Colour/StyleName, Barcode + ExtraBarcodes, TracksSerials, WarrantyMonths, Schedule (H/H1/X), Description — [API/Catalogue/Product.cs](backend/src/GroceryKhata.Api/Catalogue/Product.cs) lines 5–190
- GST rate picker offers 0/5/18/40 — [frontend/src/lib/gst.ts](frontend/src/lib/gst.ts) line 4. Jewellery 3% is handled in the jewellery module (not verified here).
- Opening stock: a field on create (`OpeningStock` in ProductRequest, [API/Catalogue/ProductEndpoints.cs](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs) line 18). It is checked to be 0 or more, at most 3 decimals ([API/Catalogue/StockService.cs](backend/src/GroceryKhata.Api/Catalogue/StockService.cs) lines 119–121) and saved as a `StockMovementKind.Opening` movement (lines 170–172), not as a raw number. Its value comes from the movement cost or the item's CostPrice, so no separate "Op. Value" has to be typed ([API/Ledger/BalanceSheet.cs](backend/src/GroceryKhata.Api/Ledger/BalanceSheet.cs) lines 167–170).
- Low stock: the `low` filter is `!IsService && !Uncounted && (Stock <= 0 || Stock <= ReorderLevel)` — [StockService.cs](backend/src/GroceryKhata.Api/Catalogue/StockService.cs) lines 33, 755. There is one reorder level, with no separate min/max/critical tiers like BUSY's.
- How flag combinations are handled: `TracksSerials = !IsService && ...` (line 238) and `Uncounted = !IsService && row.Uncounted` on import (line 527). Services and uncounted items are left out of low stock and stock value (Product.cs lines 83–86, 97). I found no check that rejects opening stock on a service item: line 170 records the opening movement whenever it is above 0.
- Edit: PUT /products/{id}. Deactivate: IsActive. There is **no DELETE endpoint for products** (ProductEndpoints.cs lines 204–517 list only GET/POST/PUT, plus DELETE for barcodes), so items are deactivated, never deleted, and history is kept.
- Bulk import: POST /products/import, with checks on each row (opening stock, uncounted) — ProductEndpoints.cs line 284; StockService.cs lines 485–533; screen [frontend/src/screens/ImportScreen.tsx](frontend/src/screens/ImportScreen.tsx). Other ways to add items: starter catalogue (POST /products/starter), common catalogue (/from-catalogue), bulk rate update (PUT /products/rates).

### Inferences
- We avoid BUSY's "Op. Value typed by hand" mismatch because value = qty x cost.
- Partial on contradictory-settings validation: some flags are forced off, but service + opening stock is not blocked.

### Gaps
- I did not check whether the item form in the frontend warns when MRP is less than the selling price (batch receive does enforce cost <= MRP and price <= batch MRP: [API/Catalogue/Batches.cs](backend/src/GroceryKhata.Api/Catalogue/Batches.cs) lines 112–113, 235–237).
- There is no HSN online validation or search in the code I read.

## 2. Party master (customers and suppliers)

### Takeaway
Partial. Every place a GSTIN is entered checks it fully, including the check digit, and place of supply comes from the GSTIN. We have customer credit limit and credit days. Missing: an explicit check that the customer's stored State matches the GSTIN, a supplier credit limit, and opening balance on manual create (it does come in through import).

### Cited Findings
- GSTIN check: `GstExport.IsValidGstin` tests length 15, a valid state code (first 2 digits), the character set and the mod-36 check digit — [API/Ledger/GstExport.cs](backend/src/GroceryKhata.Api/Ledger/GstExport.cs) lines 129–145. It is used for suppliers ([API/Ledger/Suppliers.cs](backend/src/GroceryKhata.Api/Ledger/Suppliers.cs) lines 663–666), customers (PUT /customers/{id}/gstin, [API/Ledger/Trades.cs](backend/src/GroceryKhata.Api/Ledger/Trades.cs) lines 392–406), the shop profile and agent registration.
- State from GSTIN: on a bill, PlaceOfSupply = the buyer GSTIN's first 2 digits, else the delivered-to state, else the shop's state — [API/Ledger/LedgerService.Bills.cs](backend/src/GroceryKhata.Api/Ledger/LedgerService.Bills.cs) lines 652–654. `Customer.State` is documented as "the state an **unregistered** customer lives in" ([API/Ledger/LedgerEntities.cs](backend/src/GroceryKhata.Api/Ledger/LedgerEntities.cs) line 37). The GSTIN wins for registered buyers, so BUSY's "GSTIN 09 but State Delhi" bug cannot change the tax. Even so, I found no code that flags a mismatch between Customer.State and Customer.Gstin.
- GST data checks count bills with an invalid buyer GSTIN (`badBuyerGstin`, GstExport.cs line 237). This is like BUSY's "Parties with Invalid GSTIN".
- Customer: CreditLimit ("a bill that would cross it warns, doesn't block"), CreditDays, OnlineKhata, PriceGroup, Phone, Gstin, State, NameLater (refused on bills of Rs 50,000 or more) — LedgerEntities.cs lines 6–46, 74–76. There is one credit-days field (no Sale/Purc split, so BUSY's confusing pair does not exist here).
- Supplier: Name, Phone, Gstin, Address, PaymentDays, IsActive, claims settings, DefaultMarginPercent — Suppliers.cs lines 13–47. **No credit limit on suppliers.** It has an ageing split (0–15, 16–30, over 30) in the list (Suppliers.cs line 316).
- Opening balances: `LedgerEntryKind.Opening` for customers and `SupplierEntryKind.Opening` for suppliers. Party import creates the customer opening entries — [API/Ledger/PartyImport.cs](backend/src/GroceryKhata.Api/Ledger/PartyImport.cs) line 94. Supplier import with a balance: [API/Ledger/PurchaseOrders.cs](backend/src/GroceryKhata.Api/Ledger/PurchaseOrders.cs) line 401. Screen: frontend/src/screens/CustomerImportScreen.tsx.
- Bulk from GSTIN list: there is a portal-party import that matches by GSTIN ([API/Ledger/CompanyParties.cs](backend/src/GroceryKhata.Api/Ledger/CompanyParties.cs) line 247; frontend/src/lib/portalPartyImport.ts), but nothing that fetches party details from a GSTIN online.
- PAN is not derived from the GSTIN (no PAN field was found on Customer or Supplier).

### Gaps
- I did not find whether the manual customer-create screen has an opening-balance field. I only confirmed the import path.

## 3. Inventory

### Takeaway
We have most of it. Every change is a stock movement (opening, purchase, sale, adjustment, used on job or service, karigar), with stocktakes, godown transfers, batches with expiry, serials and barcodes. Repacking is narrower than BUSY's general Stock Journal ("open bag" only).

### Cited Findings
- Movement kinds: Opening, Purchase, Sale, Adjustment (damage, wastage, stocktake correction, return), UsedOnJob, UsedInService, karigar challan — Product.cs lines 295–316. Manual adjustment: POST /stock-movements (ProductEndpoints.cs line 505).
- Conversion/repack: POST /products/{id}/open-bag (line 514) breaks a bag into its base unit. Bag counts are tracked next to the base-unit stock (Product.cs lines 29–37). There is no general many-in, many-out "stock journal" like BUSY's Items Generated/Consumed.
- Stocktake: POST /stocktakes. The saved count keeps books vs counted and the value difference at cost — [API/Catalogue/StockLedger.cs](backend/src/GroceryKhata.Api/Catalogue/StockLedger.cs) lines 9–35, 77–83; screen StocktakeScreen.tsx.
- Godowns: list/save, stock per godown, transfers (with cancel), counts per godown — [API/Catalogue/Godowns.cs](backend/src/GroceryKhata.Api/Catalogue/Godowns.cs) lines 121–128; GodownsScreen.tsx.
- Batch/expiry: ProductBatch (BatchNo, Expiry, Mrp, CostPrice, Quantity). The MRP must be entered. The item's MRP and price follow the newest batch on the shelf. A sale price above the batch MRP is refused — Batches.cs lines 26–237. Expiry screen: MedicineStockScreen.tsx.
- Barcode: one main code plus extra codes, generate new, label print queue — ProductEndpoints.cs lines 208–212, 350–455; [API/Catalogue/Barcodes.cs](backend/src/GroceryKhata.Api/Catalogue/Barcodes.cs); frontend/src/lib/barcode.ts, labels.ts.
- Serials: TracksSerials + [API/Catalogue/Serials.cs](backend/src/GroceryKhata.Api/Catalogue/Serials.cs).
- Stock reconciliation: GET /ledger/reconcile/stock checks the Stock cache against the movements (API/Ledger/LedgerEndpoints.cs line 75).

## 4. Reports

### Takeaway
We have dashboard, P&L, balance sheet, trial balance, day report, cash book, bank book, customer statement, stock statement with value, item stock ledger, stock health (dead/slow, ageing by value, ABC) and profit by party, bill, category and item. Our P&L uses cost of goods sold, and opening stock goes to capital ("started with"), so BUSY's "opening stock shown as profit" bug cannot happen. Stock totals are in money, not mixed units. Default periods are this month, this FY or today, never a one-day period at the FY start.

### Cited Findings
- **Opening stock is not profit:** the month statement is Sales − GST − cost of goods sold − returns − stock lost = gross profit ([API/Ledger/Reports.cs](backend/src/GroceryKhata.Api/Ledger/Reports.cs) lines 135–154, 865–866). The balance sheet treats opening stock at cost, opening khata, supplier opening dues and the bank starting balance as "StartedWith" (the owner's money already in the business) inside the capital split, apart from profit — BalanceSheet.cs lines 54–60, 136–176.
- P&L (FY): `/reports/pnl` (+csv). It shows "Opening stock at cost" and "Closing stock at cost" as separate lines; the net is not counted as profit (Reports.cs lines 227–228, 639–651, 701–702). Default `fy ?? ThisFinancialYear`. `ProfitCoverage` and `ItemsWithoutCost` warn when sales have no cost price, so profit is not overstated.
- Balance sheet: [API/Ledger/BalanceSheet.cs](backend/src/GroceryKhata.Api/Ledger/BalanceSheet.cs). It includes `UnvaluedItems` (items with no cost) and an "Unexplained" check line. Screen: BalanceSheetScreen.tsx.
- Trial balance: GET /api/v1/reports/trial-balance?fy=, built from the balance sheet plus P&L balances ([API/Ledger/YearReports.cs](backend/src/GroceryKhata.Api/Ledger/YearReports.cs) lines 11–101). There is no dedicated screen called "Trial balance" in frontend/src/screens (it is probably inside YearReportsScreen.tsx; not verified).
- Day book / day report: GET /api/v1/reports/day ([API/Ledger/DayReport.cs](backend/src/GroceryKhata.Api/Ledger/DayReport.cs) line 35; DayReportScreen.tsx). Cash book: /api/v1/cash-book ([API/Ledger/CashBook.cs](backend/src/GroceryKhata.Api/Ledger/CashBook.cs) line 80). Bank book: BankBook.cs / BankBookScreen.tsx. Customer ledger: /customers/{id}/statement?month= with an opening balance carried forward (LedgerEndpoints.cs line 22; LedgerModels.cs lines 192–195). Supplier ledger: supplier detail (Suppliers.cs line 364).
- Dashboard: /api/v1/dashboard/today ([API/Ledger/DashboardEndpoints.cs](backend/src/GroceryKhata.Api/Ledger/DashboardEndpoints.cs) line 36), plus ShopCockpit.tsx / HomeScreen.tsx.
- Stock statement (GST rule 56): opening, in, out and closing per item, plus the **closing value at average cost**; totals are `Value`, `Unvalued` count and `LostValue`, not a quantity sum — StockLedger.cs lines 45–54, 246–256. Default period: `from ?? 1st of this month`, `to ?? today` (lines 172–177). Screen: StockStatementScreen.tsx.
- Item stock ledger: GET /products/{id}/ledger, giving Opening, In, Out, Closing and lines with balance, who and why (StockLedger.cs lines 37–42, 74). It uses the same Period helper (this month to date).
- Unmoved/ageing: GET /reports/stock-health gives value on the shelf, days since last sale and last stock-in, fast/slow/dead over 90 days, ABC rank, turnover, and **ageing buckets by value** (0–30, 31–60, 61–90, 90+), with unvalued items counted apart — [API/Catalogue/StockHealth.cs](backend/src/GroceryKhata.Api/Catalogue/StockHealth.cs) lines 1–33; StockHealthScreen.tsx. This has the "last sold / days unmoved" BUSY lacks.
- Profitability: `/reports/profit-by?by=party|bill|category&month=` (Reports.cs lines 499–513, default this month) and item-wise `/reports/items` (ItemMarginReport, Reports.cs line 84; ItemMarginScreen.tsx). Also `/reports/sales-by` (category, supplier, customer) with profit (StockLedger.cs lines 56–59, 76).
- Month close (lock): [API/Ledger/Books.cs](backend/src/GroceryKhata.Api/Ledger/Books.cs) lines 20–40.

### Inferences
- Defaults: P&L and trial balance use the current FY, stock statement and ledger use month-to-date, and profit-by uses this month. None defaults to a one-day period at 1 April, so we avoid that BUSY bug.

### Gaps
- I did not check the default date of each frontend screen; the server defaults are listed above.
- No Payment & Receipt A/c, Income & Expenditure, Fund Flow or ICAI non-corporate formats were found. Cash flow was not checked.

## BUSY area-by-area verdict

| BUSY area | Ours | BUSY bug avoided? |
|---|---|---|
| Item master fields (unit, GST, HSN, MRP, opening stock, critical level) | Have (single reorder level, not min/reorder/max) | Op. value is computed from cost, not typed: yes |
| Active/Inactive, delete | Have deactivate; no hard delete | n/a |
| Contradictory toggles | Partial (serials and uncounted forced off for services; opening stock on a service not blocked) | Partly |
| Bulk item import / bulk tax update | Have import + bulk rates; bulk HSN/tax update not verified | n/a |
| Customer/Supplier GSTIN validate | Have (check digit + state code) | Yes |
| State from GSTIN | Place of supply uses the GSTIN; no stored-State mismatch flag | Tax yes; display mismatch not flagged |
| Credit limit / days | Customer: have both (warn). Supplier: payment days only | Single credit-days field: yes |
| Opening balance | Via import (customer and supplier); manual not verified | Goes to capital, not profit: yes |
| Stock journal / repack | Partial (open-bag only) | n/a |
| Stock adjustment, stocktake | Have | Value of difference shown: yes |
| Godowns | Have (transfers, counts) | n/a |
| Batch/expiry, barcode, serial | Have | n/a |
| Dashboard | Have | Fake sparklines: not checked |
| P&L | Have (cost of goods sold) | Opening stock as profit: yes, avoided |
| Balance sheet | Have, with capital split and unexplained line | Yes |
| Trial balance | Have (API) | Defaults to FY: yes |
| Day book / cash book / bank book / ledger | Have | Month or today defaults |
| Stock status with value | Have (value at average cost; unvalued count) | No stock value / mixed-unit total: yes, avoided |
| Stock ledger | Have | Month-to-date default, not one day |
| Unmoved / ageing | Have (stock health; by value, last sold) | Yes |
| Bill / party / item profitability | Have | Month default |
| Columnar registers, P&R, I&E, non-corp formats, fund flow | Missing (not found) | n/a |
