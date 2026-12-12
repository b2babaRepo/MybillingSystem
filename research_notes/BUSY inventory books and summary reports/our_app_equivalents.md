# Grocery Khata equivalents of BUSY inventory books and summary reports

All sources are files in the local repo (read-only code review on 2026-12-11, branch claude/jewellery-billing; nothing was run). B = backend/src/GroceryKhata.Api, F = frontend/src.

## Status summary

| BUSY report | Ours | Where |
|---|---|---|
| Stock Ledger (item) | Exists | GET /api/v1/products/{id}/ledger, B/Catalogue/StockLedger.cs, F/components/ItemLedger.tsx |
| Inventory registers: sales | Partly (bill-level GST CSV, monthly; no item-wise/columnar) | GET /api/v1/gst/sales-register.csv, B/Ledger/GstExport.cs, F/screens/GstExportScreen.tsx |
| Inventory registers: purchase | Partly (bill-level CSV, monthly) | GET /api/v1/suppliers/register, B/Ledger/PurchaseOrders.cs |
| Inventory registers: stock transfer | Partly (list on screen only) | GET /api/v1/godowns/transfers, B/Catalogue/Godowns.cs, F/screens/GodownsScreen.tsx |
| Material in/out register | Missing as general register (trade-specific challans/approval memos instead) | earlier finding, reports/BUSY hands on gap analysis.md |
| Columnar registers | Missing (deliberately not copied) | reports/BUSY hands on gap analysis.md |
| Bill Sundry Ledger | Missing as a report (charges exist on bills) | B/Ledger/LedgerModels.cs, B/Ledger/LedgerService.Bills.cs |
| Monthly Summary per item | Missing (only period statement and per-month margin) | B/Catalogue/StockLedger.cs, B/Ledger/Reports.cs |
| Unmoved Items | Exists (better) via Stock Health dead/slow + statement "no sale" filter | B/Catalogue/StockHealth.cs, F/screens/StockHealthScreen.tsx |
| Item Critical Level | Partly/Exists: ReorderLevel + MaxStock fields, order-today | B/Catalogue/Product.cs, B/Ledger/StockAlerts.cs, F/components/OrderToday.tsx |
| Stock Ageing (FIFO) | Partly: value ageing by days since last stock-in, not true FIFO layers | B/Catalogue/StockHealth.cs |

## Stock Ledger (item ledger)

### Takeaway
Exists and is richer than BUSY's: per-item opening/in/out/running balance, who did it, linked document, bags; date-range and CSV; no godown filter and no per-line value.

### Cited Findings
- Endpoint `GET /api/v1/products/{id:guid}/ledger?from&to`, ShopMember access; period capped at 400 days (MaxDays) and 3000 lines (MaxLines) — [B/Catalogue/StockLedger.cs lines 70-76, 194-200](backend/src/GroceryKhata.Api/Catalogue/StockLedger.cs)
- Response `ItemLedger(ProductId, Name, Unit, From, To, Opening, In, Out, Closing, Lines, BagSize, OpeningBags, ClosingBags)`; each `LedgerLine` has OccurredAt, Kind, Reason, In, Out, Balance (running), CostPrice, Note, By (user), DocType, DocId, DocLabel, Bags, BagBalance — [StockLedger.cs](backend/src/GroceryKhata.Api/Catalogue/StockLedger.cs)
- Frontend shows columns Date, What (kind + reason), Doc (clickable to the printed bill), In, Out, Balance, By, Note; opening and closing rows; CSV download `stock-{name}-{from}-to-{to}.csv`; default range month-to-date — [F/components/ItemLedger.tsx lines 26-47, 76](frontend/src/components/ItemLedger.tsx)
- No `godown` parameter in StockLedger.cs (grep for "godown" returns nothing) — [StockLedger.cs](backend/src/GroceryKhata.Api/Catalogue/StockLedger.cs)
- Separate raw list: `GET /api/v1/products/{id}/movements` — [B/Catalogue/ProductEndpoints.cs line 267](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs)

### Inferences
- Value column is only per-line cost price; no running stock value. Print: no dedicated print button found on the ledger (only browser print); CSV yes.
- Per-godown ledger is a gap versus BUSY (which lets you pick a material centre).

### Gaps
- Did not verify whether the browser print of ItemLedger is laid out for paper.

## Stock statement (BUSY Stock Status / Monthly-ish summary)

### Takeaway
Exists: period statement per item with opening, purchased, sold, lost, other in/out, closing and value at weighted-average cost, plus today's reserved/promised/coming/days-of-cover; filters, sort, column chooser, CSV. Not per godown, not month-by-month.

### Cited Findings
- `GET /api/v1/reports/stock?from&to`; `StockStatementLine` fields: Name, Category, Unit, Opening, Purchased, Sold, OtherIn, OtherOut, Closing, CostPrice, Value, Lost, BagSize, ClosingBags, InShop, Reserved, Promised, Coming, DailySales, LateOrder, Barcode, Hsn, Suppliers; totals Value, Unvalued count, LostValue — [StockLedger.cs lines 45-57, 246](backend/src/GroceryKhata.Api/Catalogue/StockLedger.cs)
- Valuation is weighted average purchase cost computed from movements — [StockLedger.cs `AverageCost`, `AverageCostsAsync`](backend/src/GroceryKhata.Api/Catalogue/StockLedger.cs)
- Screen filters: search (name/barcode), category, supplier, state chips (all, low, short, negative, noSale, late); sort by any column; column picker saved in localStorage; grouped by category; CSV `stock-statement-{from}-to-{to}.csv` — [F/screens/StockStatementScreen.tsx lines 33-93, 150-166](frontend/src/screens/StockStatementScreen.tsx)
- Godown-wise stock is a separate endpoint `GET /api/v1/godowns/stock` (current quantity per place, no dates) — [B/Catalogue/Godowns.cs lines 129, 280-284](backend/src/GroceryKhata.Api/Catalogue/Godowns.cs)

### Inferences
- BUSY's "Monthly Summary" (month rows of in/out/closing for one item) can be approximated only by running the statement or ledger month by month; no single month-by-month view exists.

### Gaps
- None further.

## Inventory registers (sales / purchase / transfer / material; standard and columnar)

### Takeaway
Partly. Sales and purchase registers exist only as bill-level monthly CSV downloads on the GST export screen; transfers are an on-screen list; no item-wise register, no columnar designer, no general material issue/receipt register.

### Cited Findings
- Sales register: `GET /api/v1/gst/sales-register.csv?month=yyyy-MM` (owner, GstExport feature); columns Date, Time, Bill no, Party, Buyer GSTIN, Type, Status, Taxable, CGST, SGST, IGST, Bill total, Cash, UPI, Card or bank, On khata, Counter, Made by, Cancelled by reason, Cancelled on — [B/Ledger/GstExport.cs lines 53, 694-704](backend/src/GroceryKhata.Api/Ledger/GstExport.cs)
- Purchase register: `GET /api/v1/suppliers/register?month=`; columns Date, Bill no, Supplier, Supplier GSTIN, Supplier state, GST rate %, Taxable value, CGST, SGST, IGST, Input tax claimable, Freight and round-off, Bill total, Status, Weight (kg) — [B/Ledger/PurchaseOrders.cs lines 140, 422-440](backend/src/GroceryKhata.Api/Ledger/PurchaseOrders.cs)
- Both download buttons sit on the GST export screen — [F/screens/GstExportScreen.tsx lines 198-200](frontend/src/screens/GstExportScreen.tsx)
- Stock transfers: `GET/POST /api/v1/godowns/transfers`, cancel endpoint; listed with an undo button on GodownsScreen; no CSV or date filter seen — [Godowns.cs lines 126-135](backend/src/GroceryKhata.Api/Catalogue/Godowns.cs), [F/screens/GodownsScreen.tsx lines 41, 184-195](frontend/src/screens/GodownsScreen.tsx)
- Earlier review: goods on approval handled per trade (delivery challan, jewellery approval memo, karigar challan) rather than a general material register; columnar registers deliberately not copied — [reports/BUSY hands on gap analysis.md](reports/BUSY%20hands%20on%20gap%20analysis.md)
- Item-wise sales for a range exist elsewhere: `/reports/sales-by?by=category|supplier|customer`, `/reports/items?month=` (item margins), `/reports/received-by-supplier` — [StockLedger.cs line 76](backend/src/GroceryKhata.Api/Catalogue/StockLedger.cs), [B/Ledger/Reports.cs line 300](backend/src/GroceryKhata.Api/Ledger/Reports.cs), [B/Ledger/SupplierItems.cs line 93](backend/src/GroceryKhata.Api/Ledger/SupplierItems.cs)

### Inferences
- Registers are month-only (no arbitrary date range), CSV only, not printable as a formatted register, and not per godown.

### Gaps
- Did not check whether pharmacy H1/X/NDPS registers (which do have window.print) count as BUSY-style registers; they are trade-specific.

## Bill Sundry Ledger

### Takeaway
Missing as a report. Sale-bill charges (Freight, Packing, ... , Other) and purchase charges (PurchaseCharge: freight, hamali, commission) are stored, and purchase freight flows into the Tally export and the purchase register's "Freight and round-off" column, but no screen lists charges across bills.

### Cited Findings
- `BillChargeRequest(Kind, Amount, Name)` with `BillChargeKind` Freight, Packing, ..., Other; "each becomes a line (no item, no stock) taxed as the goods" — [B/Ledger/LedgerModels.cs lines 96-105](backend/src/GroceryKhata.Api/Ledger/LedgerModels.cs)
- Up to 5 charges per bill, stored as bill lines named by kind — [B/Ledger/LedgerService.Bills.cs lines 221-238](backend/src/GroceryKhata.Api/Ledger/LedgerService.Bills.cs)
- Purchase charges entity `PurchaseCharge` (Label, Amount, ExpenseId, ReverseChargeRate); Tally export posts paid ones to Freight Inward and unpaid to Freight Payable, and computes RCM — [B/Ledger/Suppliers.cs line 262](backend/src/GroceryKhata.Api/Ledger/Suppliers.cs), [GstExport.cs lines 317-337, 477-494, 642-647](backend/src/GroceryKhata.Api/Ledger/GstExport.cs)
- No match for "charge" in Reports.cs or ReportsScreen.tsx — [B/Ledger/Reports.cs](backend/src/GroceryKhata.Api/Ledger/Reports.cs)

### Inferences
- A sundry report is cheap: group bill lines with no ProductId by name, plus PurchaseCharges, for a date range. Discounts have their own report (`/reports/discounts`).

### Gaps
- Not checked whether the sales register CSV taxable value separates charges from goods.

## Monthly Summary (per item)

### Takeaway
Missing. Nothing gives month rows (in / out / closing) for an item across a year.

### Cited Findings
- `/reports/month` and `/reports/year` are shop-level money reports; `/reports/items?month=` is one month of item margins — [Reports.cs lines 279-300, 673-679](backend/src/GroceryKhata.Api/Ledger/Reports.cs)
- Ledger and statement take any from/to up to 400 days but return one period — [StockLedger.cs](backend/src/GroceryKhata.Api/Catalogue/StockLedger.cs)

### Inferences
- Can be built from the same movement query grouped by month.

### Gaps
- None.

## Unmoved Items

### Takeaway
Exists and goes beyond BUSY: days since last sale and last stock-in, dead/slow/fast, value stuck; plus a brand-level dead stock figure.

### Cited Findings
- StockHealthItem: Name, Category, Unit, Stock, Value, Sales90, Sold90, DaysSinceSale, DaysSinceIn, Movement, Rank, DaysOfCover; totals DeadValue/DeadItems, SlowValue/SlowItems, Turnover, Unvalued. Dead = nothing sold in 90 days and held over 30 days; slow = over 90 days of cover — [B/Catalogue/StockHealth.cs lines 8-35](backend/src/GroceryKhata.Api/Catalogue/StockHealth.cs)
- Endpoint `GET /api/v1/reports/stock-health` (no date or godown parameters; fixed 90-day window) — [StockHealth.cs line 33](backend/src/GroceryKhata.Api/Catalogue/StockHealth.cs)
- Screen filters: category; all / stuck / A / B / C; sortable table with per-column `csv` (CSV export) — [F/screens/StockHealthScreen.tsx lines 11-24, 77-78](frontend/src/screens/StockHealthScreen.tsx)
- Brand sales report: dead items and dead value per brand (no sale in 90 days) — [Reports.cs lines 81-83, 538-549](backend/src/GroceryKhata.Api/Ledger/Reports.cs)
- Stock statement "noSale" chip: in stock with no daily sales — [StockStatementScreen.tsx line 85](frontend/src/screens/StockStatementScreen.tsx)

### Inferences
- Unlike BUSY, period is fixed (90 days); user cannot choose "unmoved since date".

### Gaps
- None.

## Item Critical Level (min / reorder / max)

### Takeaway
Partly to Exists: per-item ReorderLevel and MaxStock (null = worked out from sales), an "order today" list with push alerts, and reorder suggestions netted against open orders. No separate minimum level and no critical-level report in BUSY's tabular form.

### Cited Findings
- `ReorderLevel` ("at or below this, the item is on the low-stock list"); `MaxStock` ("a reorder fills up to this (Marg's max level). Null: worked out from sales") — [B/Catalogue/Product.cs lines 79-80, 124-125](backend/src/GroceryKhata.Api/Catalogue/Product.cs)
- `GET /api/v1/stock/order-today` plus Web Push key endpoint — [B/Ledger/StockAlerts.cs lines 65-69](backend/src/GroceryKhata.Api/Ledger/StockAlerts.cs); UI [F/components/OrderToday.tsx](frontend/src/components/OrderToday.tsx)
- Pharmacy reorder `GET .../reorder` — [B/Ledger/PharmacyAssist.cs line 39](backend/src/GroceryKhata.Api/Ledger/PharmacyAssist.cs)
- Statement "low" chip = under 7 days of cover; "short" = promised beyond stock — [StockStatementScreen.tsx lines 81-85](frontend/src/screens/StockStatementScreen.tsx)

### Inferences
- Our levels are sales-driven by default (a buying suggestion), which BUSY's fixed min/reorder/max masters do not do.

### Gaps
- Did not confirm whether OrderToday has CSV/print.

## Stock Ageing (FIFO)

### Takeaway
Partly. Stock value is bucketed 0-30, 31-60, 61-90, 90+ days by how long ago the item last came in, by value (BUSY shows quantity only), but it is not a FIFO layer analysis and has no date or godown selection. Batch reports exist for expiry.

### Cited Findings
- `AgeBucket(Label, Value, Items)` "Stock value by how long ago it came in (0–30, 31–60, 61–90, 90+ days)" — [StockHealth.cs lines 16-21](backend/src/GroceryKhata.Api/Catalogue/StockHealth.cs)
- Earlier review: BUSY's Stock Ageing and Unmoved add Kgs and Pcs into one total and show no value — [reports/BUSY hands on gap analysis.md](reports/BUSY%20hands%20on%20gap%20analysis.md)
- Batch reports file exists — [B/Catalogue/BatchReports.cs](backend/src/GroceryKhata.Api/Catalogue/BatchReports.cs)

### Inferences
- An item partly restocked yesterday looks "0-30 days" in whole; true FIFO would split old and new units.

### Gaps
- BatchReports.cs contents not read.

## What our app does that BUSY likely does not

### Takeaway
ABC rank, turnover, days of cover, fast/slow/dead, value-based ageing, reserved/promised/coming stock, sales-driven reorder suggestions with push alerts, bags-plus-weight in ledger, user and linked document per movement, saved stocktakes with value difference.

### Cited Findings
- ABC (A = first 80% of 90-day sales, B next 15%, C rest), Turnover = annualised 90-day COGS / stock value — [StockHealth.cs lines 23-28](backend/src/GroceryKhata.Api/Catalogue/StockHealth.cs)
- Stocktakes with Books, Counted, Difference and ValueDifference; `GET /api/v1/stocktakes` — [StockLedger.cs lines 9-35, 77-91](backend/src/GroceryKhata.Api/Catalogue/StockLedger.cs)
- Supplier scorecard and received-by-supplier — [B/Ledger/SupplierItems.cs lines 93-94](backend/src/GroceryKhata.Api/Ledger/SupplierItems.cs)

### Inferences
- Common weaknesses vs BUSY: no godown filter on ledger/statement/health, registers monthly-only and bill-level, no formatted print for stock reports (CSV only), no sundry and monthly-summary reports.

### Gaps
- Frontend print styling for these screens not verified; code was read, not run.
