# Current app audit: suppliers, purchase orders, goods receiving, stock and categories

Code audit of `C:/Users/Ravi Mishra/source/repos/Grocery_app` on branch `feature/phase1-walking-skeleton` (head `4775fe4`), 2026-11-11. Sources are repo files; paths are relative to the repo root. `API/` = `backend/src/GroceryKhata.Api/`, `FE/` = `frontend/src/`. Nothing was run (no tests, no app); all findings are from reading code.

## The nine points: Handled / Partly handled / Not handled

### Takeaway
The buying chain (order -> goods receipt -> supplier bill), an append-only stock movement ledger, a stock statement, days-of-cover and two kinds of held stock all exist. The gaps are mostly in follow-up and reporting: no per-line short/tick record, no product-by-supplier received report, free-text categories, expected date and transport not usable for tracking, and separate unconnected "reserved" mechanisms.

| # | Point | Verdict |
|---|---|---|
| 1 | Orders to suppliers with lines | Handled (thin UI) |
| 2 | Receiving and matching, tick, short qty | Partly handled |
| 3 | Several suppliers: how much of each product from whom | Partly handled (data yes, report no) |
| 4 | One full stock report, searchable by product | Handled (name search only) |
| 5 | Shopkeeper-created categories used everywhere | Partly handled (free text, no master) |
| 6 | Sale decreases stock; purchase-stock-sale relation | Handled |
| 7 | Months / weeks of stock | Partly handled (days only, three different calculations) |
| 8 | Reserved stock | Partly handled (online orders + sale orders; not challans; not unified) |
| 9 | Goods tracking / supplier follow-up | Partly handled (status + WhatsApp only) |

### Cited Findings

**1. Purchase orders with lines — Handled**
- Entities `PurchaseOrder` (ShopId, Number, SupplierId, Status Open/Closed/Cancelled, Note, ExpectedOn, ClosedAt, CreatedByUserId, Lines) and `PurchaseOrderLine` (OrderId, ProductId, Quantity, Rate?, Received) — `API/Ledger/PurchaseOrders.cs:13-64`. Tables `purchase_orders`, `purchase_order_lines`, unique (shop_id, number), index (shop_id, supplier_id, status) — `API/Persistence/AppDbContext.cs:803-820`; migration `API/Persistence/Migrations/20261108044245_PurchaseOrdersAndReturns.cs`.
- Endpoints (owner only): `GET/POST /api/v1/suppliers/orders`, `POST /orders/{id}/close`, `POST /orders/{id}/cancel` — `PurchaseOrders.cs:88-99`. List takes `supplierId` and `all`; default is open orders only, max 200 — `PurchaseOrders.cs:102-108`.
- Create validates 1-200 lines, each product once, no services; an order "moves no stock and no money" — `PurchaseOrders.cs:25-28, 121-155`.
- DTO returns every line (name, quantity, rate, received) and total `Pending` units — `PurchaseOrders.cs:70-75`. The number of product types on an order is `Lines.Count`; it is not returned as its own field.
- Screens: `OrdersPanel` inside one supplier's page (new order, list of open orders, "came X of Y" per line) — `FE/screens/SupplierOrders.tsx:65-135`; "What to order" screen saves a suggested order per supplier — `FE/screens/PharmacyAssistScreens.tsx:35-52`, route `/reorder` (`FE/App.tsx:279, 444`).
- Missing: the frontend never sends or shows `note` or `expectedOn` (create payload at `SupplierOrders.tsx:87`; the TS `PurchaseOrder` type at `SupplierOrders.tsx:14` has no expectedOn; a grep for `expectedOn` in `frontend/src` finds nothing). No edit of a saved order. No all-suppliers orders screen: the only list call passes `supplierId` (`SupplierOrders.tsx:70`) and never `all=true`, so closed/cancelled orders are not visible in the UI. No order value total, no category summary, no print/PDF (WhatsApp text only, `SupplierOrders.tsx:57-59, 114`).
- Tests: `An_order_counts_down_as_goods_come_and_stops_them_being_ordered_twice`, `An_order_closes_itself_when_everything_has_come` — `backend/tests/GroceryKhata.Api.Tests/LedgerFixTests.cs:515, 555`.

**2. Receiving and matching — Partly handled**
- `PurchaseOrders.ReceiveAsync` adds received units to the first order line of the same product, auto-closes the order when every line has `Received >= Quantity`, and reverses on cancellation (sign -1) — `PurchaseOrders.cs:181-214`.
- It is called from a supplier bill (`PurchaseRequest.OrderId`) — `API/Ledger/Suppliers.cs:466-471`, and from a goods receipt (`GoodsReceiptRequest.OrderId`) — `API/Ledger/GoodsReceipts.cs:133-137`.
- `GoodsReceipt` (goods before the bill): Number, SupplierId, PurchaseOrderId?, ReceivedAt, Lines as JSON (product, name, quantity, bags), VehicleNo, Bilty, Transporter, GrossWeight, TareWeight, PurchaseId (the bill it was later billed on), CancelledAt — `GoodsReceipts.cs:16-56`. Endpoints `GET/POST /api/v1/goods-receipts` (any shop member), cancel (owner) — `GoodsReceipts.cs:71-79`. A bill linked to receipts adds only the extra stock (`PurchaseLine.FromReceipt`) — `Suppliers.cs:406-431, 449-461`.
- UI: per line "came X of ordered Y", fully received lines greyed (no tick mark) — `SupplierOrders.tsx:106-111`; "Goods came" pre-fills the supplier bill with what is still to come — `FE/screens/SuppliersScreen.tsx:141-145`; "Close short" / "Cancel" on the whole order — `SupplierOrders.tsx:116-118`.
- Missing / defects seen:
  - Short quantity exists only as `Quantity - Received` on the line; there is no per-line short reason (short-supplied, damaged, rejected, wrong item), no per-line "closed short" flag, no damaged/rejected quantity. Closing short is one status for the whole order (`PurchaseOrders.cs:157-178`).
  - The goods-receipt form does not send `orderId` (`SupplierOrders.tsx:227-232`), and making a bill from a receipt clears the order link (`setAgainst(null)`, `SuppliersScreen.tsx:136`; the backend also skips the order when receipts are linked, `Suppliers.cs:466`). So in the UI, goods counted in on a receipt never count down an order, although the API supports it.
  - Items received that are not on the order are silently ignored for matching (`PurchaseOrders.cs:194-200`); over-receipt is not flagged.
  - No link between a receipt/bill line and an order line (only a running total per order line), so "which delivery brought how much of this order" cannot be listed. Receipt lines are JSON, not rows.
  - No matching or subtotal by category. I found no comparison of the agreed order rate against the billed rate.

**3. Several suppliers: received per product per supplier — Partly handled**
- The data is there for billed goods: `Purchase` (SupplierId, BillNo, OccurredAt, PurchaseOrderId) and `PurchaseLine` (ProductId, Quantity, FreeQuantity, UnitCost, GstRate, FromReceipt, Bags) — `Suppliers.cs:32-94`.
- The item stock ledger labels each purchase movement with supplier name and bill number — `API/Catalogue/StockLedger.cs:158-175`. Receipt movements (RefType "receipt") get no supplier label (`StockLedger.cs:171-175`).
- "Sales by supplier" attributes all of an item's sales to the supplier it was last bought from — `StockLedger.cs:245-254`. Reorder groups items by last supplier — `API/Ledger/PharmacyAssist.cs:95-104, 117-121`.
- Missing: no report or endpoint giving product x supplier quantities (ordered, received, pending) over a period; no screen comparing suppliers for one product; no supplier-product link table (preferred supplier, supplier's rate, supplier's item code); open orders cannot be viewed across suppliers in the UI (see point 1).

**4. One full stock report, searchable by product — Handled**
- `GET /api/v1/reports/stock?from&to` returns per item: opening, purchased, sold, other in, other out, lost, closing, average cost, closing value, bags; plus total value and loss value — `StockLedger.cs:45-50, 183-222`. Any shop member; not plan-gated (`StockLedger.cs:69-71`).
- Screen `/stock-statement`: date range, search box by item name (client-side), grouped by category with value subtotal, CSV download, row opens the item — `FE/screens/StockStatementScreen.tsx:19-87`.
- Per-item ledger `GET /api/v1/products/{id}/ledger` with running balance, who, document link — `StockLedger.cs:138-181`. Items list has search, category chips and low-stock filter — `FE/screens/ItemsScreen.tsx:29-46, 102-107`; API `GET /api/v1/products?search&category&low` — `API/Catalogue/StockService.cs:18-47`.
- Missing: no filter by category or supplier on the statement (grouping only); no columns for on order, promised or reserved; search is by name only (no barcode/HSN). The statement loads every stock movement of the shop into memory on each call (`StockLedger.cs:190-191`).
- Test: `The_stock_account_shows_every_movement_values_stock_and_keeps_counts` — `LedgerFixTests.cs:1304`.

**5. Shopkeeper-created categories — Partly handled**
- `Product.Category` is a nullable free-text string, "Free text the shop chooses" — `API/Catalogue/Product.cs:11-12`; max 60 chars — `StockService.cs:590`.
- The category list is derived: distinct `Category` of active products — `StockService.cs:65-67`, `GET /api/v1/products/categories` (`API/Catalogue/ProductEndpoints.cs:149`). The add-item sheet offers them as suggestions in a datalist — `ItemsScreen.tsx:328-329`.
- Where the string is used: items filter chips (`ItemsScreen.tsx:42-46`), stock statement groups (`StockStatementScreen.tsx:24-28`), sales by category (`StockLedger.cs:239-244`), offer scope by category with case-insensitive match (`API/Ledger/SaleOffers.cs:97`; `FE/screens/OffersScreen.tsx:24, 70-72`), online store item DTO (`API/Planner/StoreEndpoints.cs:84`), stock health DTO (`API/Catalogue/StockHealth.cs:13`).
- Missing: no Category entity/table, so no rename, merge, delete, ordering or empty category; a typo makes a new category; the product filter is exact-match while offers are case-insensitive. Categories are not used on purchase orders, goods receipts, the reorder list or stock-health filters. Master/common catalogue items carry their own separate category strings (`API/Catalogue/MasterItems.cs:21`, `CommonCatalogue.cs:20`) that are copied onto the product on import.

**6. Sale decreases stock; purchase-stock-sale relation — Handled**
- `StockMovement` is append-only: ProductId, Kind, signed Quantity, Reason, BillId, CostPrice, Bags, RefType, RefId, Note, OccurredAt, CreatedByUserId — `Product.cs:182-218`. Kinds: Opening, Purchase, Sale, Adjustment, UsedOnJob, UsedInService, SentToKarigar, BackFromKarigar, OpenBag — `Product.cs:220-248`. RefType values: "purchase", "receipt", "challan", "supplier_return", "credit_note", "job", "karigar", "stocktake" — `Product.cs:208`.
- `Product.Stock` is a cache of the movement sum, changed in the same transaction; it may go negative and a sale is never blocked — `Product.cs:57-62`.
- A bill writes one Sale movement per product with `BillId` — `API/Ledger/LedgerService.cs:614-635`; `BillLine.UnitCost` snapshots the product's cost at sale — `LedgerService.cs:422`, `API/Ledger/LedgerEntities.cs:293`.
- A supplier bill writes Purchase movements with the real unit cost (taxable value over paid + free units) and moves `Product.CostPrice` by moving average — `Suppliers.cs:428-461`. Average-cost valuation rule — `StockLedger.cs:97-112`.
- A delivery challan takes stock out at once as a Sale movement with RefType "challan" — `API/Ledger/Trades.cs:212-232`. Stocktake corrections are Adjustment/CountCorrection with RefType "stocktake" — `StockService.cs:354-356`.
- Tests: `Every_stock_change_is_a_movement_and_stock_always_equals_their_sum`, `A_sale_is_never_blocked_and_low_or_negative_stock_shows_on_the_low_list` — `backend/tests/GroceryKhata.Api.Tests/StockTests.cs:12, 58`.
- Limits: a sale is not tied to a specific purchase lot (average cost only; batches exist for medicines, `API/Catalogue/Batches.cs`); goods-receipt movements carry no cost until billed (`GoodsReceipts.cs:153-157`).

**7. Months / weeks of stock — Partly handled**
- `ProductDto.DailySales` = units sold in the last 30 days / 30 — `StockService.cs:50-60`, `ProductEndpoints.cs:77-78`. The UI shows "N days left" on the item page (`FE/screens/ProductScreen.tsx:46-49`) and in the items list only when 10 days or less (`ItemsScreen.tsx:202-203`).
- Stock health: `DaysOfCover` = stock / (90-day sales / 90); "slow" = over 90 days of cover; "dead" = no sale in 90 days and held over 30 days; ageing buckets; A/B/C rank; turnover — `StockHealth.cs:23-27, 70-76`. Screen `/stock-health` — `FE/screens/StockHealthScreen.tsx`.
- Reorder: days left, supplier lead days, reorder point, suggested quantity — `PharmacyAssist.cs:107-156`; home "order today" card and 8 am push — `API/Ledger/StockAlerts.cs:44-58`, `FE/components/OrderToday.tsx`.
- Missing: cover is shown only in days, never as weeks or months; no cover column in the stock statement; no sort/filter by cover; no target cover per item or category; the calculations use different windows (30 vs 90 days). Only the reorder calculation counts stock on order.

**8. Reserved stock — Partly handled**
- Online store orders: `Product.Reserved` ("held back for online orders not yet delivered") — `Product.cs:64-68`; reserved atomically at checkout (`StoreEndpoints.cs:213-225`), per line `OrderLine.ReservedQuantity` (`API/Planner/PlannerEntities.cs:127`), released by `ReleaseReservationsAsync` (`API/Planner/OrderEndpoints.cs:282-294`). The store shows `Stock - Reserved`. Test: `Cancelling_an_order_releases_the_stock_it_held_once` — `backend/tests/GroceryKhata.Api.Tests/OnlineStoreTests.cs:143`.
- Customer sale orders: `SaleOrder` (lines as JSON with Delivered; DueOn; BillIds) — `API/Ledger/SaleOrders.cs:16-52`; "promised" is computed on read from open orders, not stored — `SaleOrders.cs:88-95`; shown on the product as promised and free (`ProductEndpoints.cs:83-84`, `ProductScreen.tsx:55-57`); shortage per order, oldest order first (`SaleOrders.cs:104-128`). Screen `/sale-orders`. Test: `Sale_orders_hold_stock_show_who_is_short_and_count_down_as_bills_deliver` — `LedgerFixTests.cs:1416`.
- Challans do not reserve: goods leave stock immediately (`Trades.cs:212-232`).
- Missing / inconsistencies: no single reservation record or report (who holds what, until when); two mechanisms (a stored column and a computed sum); the reorder calculation subtracts promised but not `Reserved` (`PharmacyAssist.cs:135`); stock health and the stock statement ignore both; a promise does not stop the stock being sold to someone else (sales are never blocked).

**9. Goods tracking / supplier follow-up — Partly handled**
- Order status Open/Closed/Cancelled with ClosedAt — `PurchaseOrders.cs:13-23`; pending units per order; WhatsApp message of what is still to come — `SupplierOrders.tsx:114`.
- `ExpectedOn` exists on the order and in the API (`PurchaseOrders.cs:41, 68, 73`) but no screen sets or shows it.
- Transport details (vehicle, bilty/LR, transporter, weighbridge gross/tare) are captured only on the goods receipt, i.e. after arrival — `GoodsReceipts.cs:34-45`, `SupplierOrders.tsx:261-271`.
- Supplier lead time is measured from past orders (order date to first receipt/bill, last ten orders) — `PharmacyAssist.cs:162-177`.
- Missing: no "sent / confirmed / dispatched / in transit" stages; no transport details on the order before arrival; no overdue-order list or reminder (the morning push covers what to order, not late orders, `StockAlerts.cs:138-158`); no follow-up log (called, promised date changed); no record that the order message was actually sent.

### Inferences
- The fastest wins are UI-only: the API already accepts `expectedOn`, `note`, `all=true` and a receipt's `orderId`, but the frontend does not use them.
- Points 2, 3 and 9 need schema changes: per-line short/damage fields, receipt lines as rows linked to order lines, and tracking fields/status on the order.
- Point 5 needs a category table (or at least a rename/merge operation over the string) before categories can be relied on in orders and reports.

### Gaps
- I did not read the full bodies of `ProductScreen.tsx` (category edit), `InvoicePhotos.cs` (bill photo reading), `SaleOrdersScreen.tsx`, `StocktakeScreen.tsx` or the test bodies; test names are cited, not their assertions.
- No tests were run, so "Handled" means the code path exists, not that it was verified working.

## Which entities exist, their relations, and tenant isolation

### Takeaway
Every shop-owned entity implements `ITenantOwned` with `ShopId` and is isolated twice: an EF Core global query filter and PostgreSQL row-level security keyed on `app.shop_id`.

### Cited Findings
- Catalogue: `Product` (Category, Unit, SellingPrice, CostPrice, Stock, Reserved, ReorderLevel, Uncounted, OutOn, BagSize, Barcode, GstRate, HsnCode, IsService and more), `StockMovement` — `API/Catalogue/Product.cs:5-142, 186-218`; `Stocktake` (lines JSON) — `StockLedger.cs:10-29`; `ProductBatch` (`Batches.cs`), serials (`Serials.cs`), `MasterItem`, `CatalogueItem`.
- Buying: `Supplier` (Name, Phone, Gstin, Address, PaymentDays, IsActive), `Purchase`, `PurchaseLine`, `SupplierEntry` (khata: Opening/Bill/Payment/CreditNote/BillCancelled) — `Suppliers.cs:12-130`; `PurchaseOrder`, `PurchaseOrderLine` — `PurchaseOrders.cs:29-64`; `GoodsReceipt` — `GoodsReceipts.cs:16-53`; `SupplierReturn`, `SupplierReturnLine` — `API/Ledger/SupplierReturns.cs:16-54`.
- Selling: `Bill`, `BillLine` (ProductId?, Quantity, UnitPrice, UnitCost) — `LedgerEntities.cs:251-293`; `Challan` (lines JSON, InvoiceId) — `Trades.cs:20-41`; `SaleOrder` — `SaleOrders.cs:16-47`; online `Order`/`OrderLine` with `ReservedQuantity` — `PlannerEntities.cs:120-127`.
- Relations: Purchase -> Supplier, Purchase -> PurchaseOrder (optional), GoodsReceipt -> Supplier / PurchaseOrder (optional) / Purchase (optional), PurchaseLine -> Product / Batch, StockMovement -> Product and Bill by tenant foreign key (`AppDbContext.cs:1282-1289`) and to other documents by loose RefType/RefId.
- Tenant isolation: query filter `e.ShopId == CurrentShopId` — `AppDbContext.cs:1549`; RLS `ENABLE` + `FORCE ROW LEVEL SECURITY`, policy `shop_isolation` on `shop_id = current_setting('app.shop_id')` — `API/Persistence/MigrationExtensions.cs:8-20`; applied to `purchase_orders`, `purchase_order_lines`, `goods_receipts`, `sale_orders`, `stocktakes` in their migrations (`20261108044245_PurchaseOrdersAndReturns.cs:92`, `20261109072722_GoodsReceipts.cs:58`, `20261111122516_SaleOrders.cs:46`, `20261111055221_StockLedgerStage1.cs:63`); the session setting is set per connection — `API/Persistence/Interceptors/Interceptors.cs:88-94`, `API/Identity/TenantMiddleware.cs:40`. Tests: `backend/tests/GroceryKhata.Api.Tests/ShopIsolationTests.cs`, `StockTests.cs:126`.

### Inferences
- New tables for this work (categories, receipt lines, order tracking) should follow the same pattern: `ITenantOwned`, `HasTenantKey()`, and `EnableShopIsolation(...)` in the migration.

### Gaps
- I did not open the RLS migrations for `products`, `stock_movements`, `suppliers` and `purchases`; I assume they use the same helper but did not verify each.

## How stock changes today, and the movement ledger

### Takeaway
There is one append-only ledger (`stock_movements`) with kinds and document references, and every stock change I found writes to it in the same transaction as the `products.stock` update.

### Cited Findings
- Writers of movements: bill sale and bill cancel (`LedgerService.cs:625, 746`), supplier bill and its cancel (`Suppliers.cs:454, 547`), goods receipt and its cancel (`GoodsReceipts.cs:154, 197`), challan (`Trades.cs:218`), supplier return (`SupplierReturns.cs:147, 168`), customer credit note/return (`API/Ledger/CreditNotes.cs:201`), manual purchase/adjustment/open bag/stocktake (`StockService.cs:469, 485`; endpoints `POST /api/v1/stock-movements`, `/products/{id}/open-bag`, `/stocktakes` at `ProductEndpoints.cs:343-355`), batches (`Batches.cs:126`), jobs, karigar and salon use (`Jobs.cs:371`, `Workshop.cs:241, 275`, `SalonCards.cs:154`), disputes (`Disputes.cs:372`).
- Adjustment reasons include Damage, Wastage, CountCorrection, Return, Lost, Stolen, Destroyed, WrittenOff, Gift, FreeSample, WeightLoss — `Product.cs:250-268`.
- A purchase order and a sale order move no stock (`PurchaseOrders.cs:25-28`, `SaleOrders.cs:11-15`).
- Cancelled receipts and bills reverse as `Adjustment` with reason `Other`, not as a negative Purchase (`GoodsReceipts.cs:199`, `Suppliers.cs:549`); the stock statement counts "purchased" only from positive Purchase/Opening movements (`StockLedger.cs:207`).

### Inferences
- "Short received" can be modelled without touching stock (it is a difference against the order), while "damaged on arrival" would be a received-then-adjusted movement using the existing reasons.
- Because of the reversal rule above, a cancelled supplier bill probably still shows in "purchased" on the stock statement, with the reversal under "other out". I did not confirm this with a test.

### Gaps
- I did not read the manual adjustment and stocktake code in `StockService.cs` line by line (lines 200-360), only its movement kinds and references.

## Frontend screens, reports and plan gating

### Takeaway
Buying lives on one supplier's page (owner only) plus the "What to order" screen; stock has a statement, a health report, stocktake and sales-by. None of the buying or stock screens is behind a paid feature key except bill photo reading and the purchase register.

### Cited Findings
- Menu: "Buy" group (owner only) with `/suppliers` and `/reorder`; "Stock" group with `/stocktake`, `/stock-statement`, `/stock-health`, `/sales-by`; `/sale-orders` in the selling links — `FE/App.tsx:267-295, 444-495`.
- Supplier page: orders panel, goods-receipts panel, bill entry (with photo), payments, opening balance, returns panel, supplier import — `FE/screens/SuppliersScreen.tsx:323-324, 413`, `FE/screens/SupplierOrders.tsx`.
- Feature keys: reports, store, whatsapp, staff, ai, trade, bill_photo, gst_export; "Anything not here is in every plan, including Free" — `API/Billing/Subscriptions.cs:64-78`.
- Gated: bill photo reading `RequireFeature(BillPhoto)` (`API/Ledger/InvoicePhotos.cs:153-155`); purchase register CSV `RequireFeature(GstExport)` (`PurchaseOrders.cs:98`); challans `Trade` (`Trades.cs:96-98`); P&L, item margins, staff sales `Reports` (`API/Ledger/Reports.cs:190-198`).
- Not gated (role only): suppliers, purchase orders, supplier returns = ShopOwner (`Suppliers.cs:180`, `PurchaseOrders.cs:92`, `SupplierReturns.cs:73`); goods receipts, stock statement, item ledger, stock health, sales-by, order-today, sale orders = ShopMember (`GoodsReceipts.cs:74`, `StockLedger.cs:69`, `StockHealth.cs:32`, `StockAlerts.cs:57-58`, `SaleOrders.cs:74`); reorder list = ShopOwner at `/api/v1/pharmacy/reorder` (`PharmacyAssist.cs:30`).

### Inferences
- Staff can count goods in (receipts) but cannot see orders, because order endpoints are owner-only; a staff "check goods against the order" screen would need a member-level read of order lines without rates.

### Gaps
- I did not check how the frontend hides gated screens per plan (only the backend `RequireFeature` calls).

## Data-model gaps that would block the nine points

### Takeaway
Six model gaps account for most of what is missing.

### Cited Findings
- No category master: `Product.Category` is a string (`Product.cs:12`); the list is derived (`StockService.cs:65-67`).
- No per-line receiving detail: `PurchaseOrderLine` has only `Received` (`PurchaseOrders.cs:62-63`); no short reason, damaged/rejected quantity or line-closed flag.
- Receipt lines are JSON on `GoodsReceipt.Lines` (`GoodsReceipts.cs:29-30`) and not linked to order lines; `ReceiveAsync` keeps only a running total (`PurchaseOrders.cs:194-200`).
- Order tracking fields are missing: status has three values (`PurchaseOrders.cs:13-23`); transport fields exist only on the receipt (`GoodsReceipts.cs:34-45`); no follow-up/reminder entity.
- No supplier-product table (preferred supplier, supplier rate, lead time per item); "the supplier of an item" is always the last bill's supplier (`PharmacyAssist.cs:117-121`, `StockLedger.cs:247-252`).
- Reservation is split: the `Product.Reserved` column for online orders (`Product.cs:68`) and a computed promise for sale orders (`SaleOrders.cs:88-95`); sale-order and challan lines are JSON.

### Inferences
- Earlier reports in `reports/` planned this chain. "Advanced stock ledger and sales reports.md" has sections "Order placed, goods received, bill received", "Sale orders with reserved stock", "Reminders before stock runs out" and a five-stage plan; the last five commits are "Stock ledger stage 1" to "stage 5" (item stock account, bags and weight, reorder and reminders, sale orders, stock health), so that plan appears to be built.
- "Bill GST photos offers and supplier orders.md" has a section headed "Point 4: Orders are unbuilt, and goods should match on the bill"; orders and bill matching now exist in code, so that report is out of date on this point.

### Gaps
- I read only the headings of the four earlier reports, not their bodies, so the planned-versus-built comparison is at heading level only.
