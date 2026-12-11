# Grocery Khata today: stock, purchasing and sales reporting (codebase audit, 10 November 2026)

Method: read from the repo at `C:\Users\Ravi Mishra\source\repos\Grocery_app`, branch `feature/phase1-walking-skeleton`. Backend paths are relative to `backend/src/GroceryKhata.Api/`, frontend paths to `frontend/src/`. Line numbers are approximate (taken from numbered reads). Backend files were mostly read in full or by doc comments and endpoint maps; frontend screens were checked by targeted search, not read in full, so UI statements are marked where they are less certain. No secrets files were opened.

## 1. Stock ledger: movement kinds, what a movement records, history view, valuation, stocktake, audit, negative stock

### Takeaway
There is a real append-only stock movement table with signed quantities and a cached per-item stock figure, but each movement carries thin context: no running balance, no supplier or purchase-bill link, no rate for sales, no user name shown, and only the last 200 lines are served with no export. Valuation is moving-average cost on the item (with a "last purchase cost" variant for year-end stock), and stocktake is a one-shot count correction with no saved stocktake record.

### Cited Findings
- Every stock change is a `StockMovement`; the item's `Stock` is a cache changed in the same database transaction. — `Catalogue/StockService.cs` lines 9-12, 394-419
- A movement stores: `ProductId`, `Kind`, signed `Quantity` (+ in, − out), `Reason` (adjustments only), `BillId` ("for sales: the bill that sold it"), `CostPrice` ("for purchases: what the shop paid per unit this time"), free-text `Note`, `OccurredAt`, `CreatedByUserId`. It is documented as append-only: "a wrong entry is fixed by another adjustment, never by editing". — `Catalogue/Product.cs` lines 175-203
- Eight movement kinds exist: `Opening`, `Purchase`, `Sale`, `Adjustment`, `UsedOnJob`, `UsedInService`, `SentToKarigar`, `BackFromKarigar`. — `Catalogue/Product.cs` lines 205-230
- Five adjustment reasons exist: `Damage`, `Wastage`, `CountCorrection`, `Return`, `Other`. A reason is required for a manual adjustment. — `Catalogue/Product.cs` lines 232-239; `Catalogue/StockService.cs` lines 217-220
- There is no field on a movement for supplier, purchase bill, goods receipt, purchase order, challan, credit note, godown/location, batch, or balance after the movement. The link to a supplier bill or receipt exists only as text in `Note` ("Supplier bill", "Supplier bill · batch X", "Goods receipt #N", "Goods receipt #N cancelled", "Delivery challan", "Bill cancelled", "Stocktake"). — `Catalogue/Product.cs` lines 179-203; `Ledger/Suppliers.cs` lines 450-454; `Ledger/GoodsReceipts.cs` lines 121-128, 165-171; `Ledger/Trades.cs` lines 218-222; `Ledger/LedgerService.cs` lines 744-748; `Catalogue/StockService.cs` line 301
- Sale movements are written automatically, one per product per bill, in the bill's transaction, with `BillId` but with no cost or selling rate on the movement. Services move no stock. — `Ledger/LedgerService.cs` lines 613-633
- The cost at the time of sale is kept on the bill line instead (`BillLine.UnitCost`, "so a later cost change doesn't rewrite past profit"). — `Ledger/LedgerEntities.cs` lines 251-306 (BillLine); `Ledger/LedgerService.cs` line 422
- Cancelling a bill writes a reversing `Adjustment` movement with the `BillId` and note "Bill cancelled" (it has no `Reason`). — `Ledger/LedgerService.cs` lines 740-748
- A customer return on a credit note writes an `Adjustment` with reason `Return`, positive quantity and the `BillId`. — `Ledger/CreditNotes.cs` lines 201-203
- Other writers of movements: job material (`UsedOnJob`, with unit cost) in `Ledger/Jobs.cs` lines 371-373; salon consumption (`UsedInService`) in `Ledger/SalonCards.cs` lines 154-156; karigar challans out and back in `Ledger/Workshop.cs` lines 241-243, 275-277; batch stock-in in `Catalogue/Batches.cs` lines 126-128; a dispute-driven adjustment in `Ledger/Disputes.cs` line 372.
- Per-item history view: `GET /api/v1/products/{id}/movements` returns the newest 200 movements (id, kind, quantity, reason, billId, costPrice, note, occurredAt). It does not return the user, a running balance, or a date filter. — `Catalogue/StockService.cs` lines 58-62; `Catalogue/ProductEndpoints.cs` lines 81-90, 141
- The item screen shows this as "every stock change": kind, reason, cost (when present) and signed quantity in the item's unit. — `frontend/src/screens/ProductScreen.tsx` lines 26-33, 68-84
- Manual entry from the item screen is limited to two actions: "goods in" (a `Purchase` with optional cost per unit) and "reduce" (an `Adjustment` with a reason). The API rejects any other kind. — `frontend/src/screens/ProductScreen.tsx` lines 56-57, 96-142; `Catalogue/StockService.cs` lines 203-206
- A manual "goods in" with a cost overwrites the item's cost with that latest price ("The latest purchase price becomes the product's cost, for profit estimates"). — `Catalogue/StockService.cs` lines 247-251
- A supplier bill instead moves the item's cost to a weighted moving average: `((held × old cost) + (units × new unit cost)) / (held + units)`, where unit cost is the line's value before GST divided by paid plus free units. — `Ledger/Suppliers.cs` lines 169-172 (doc), 425-435
- Year-end stock value uses a different rule: each item's quantity is rebuilt from movements before the date and valued at the last purchase movement's cost by then, else today's cost; items with no cost are counted but not valued. — `Ledger/Reports.cs` lines 536-565
- Stocktake: `POST /api/v1/stocktakes` takes up to 2,000 counts and writes a `CountCorrection` adjustment (note "Stocktake") for each item whose count differs from the book figure. It returns only counts of adjusted and unchanged items. There is no stocktake entity, so no saved sheet, date, counter name, or variance value. — `Catalogue/StockService.cs` lines 264-307; `Catalogue/ProductEndpoints.cs` lines 92-96, 339-345
- The stocktake screen lists counted items with an input each; on desktop width it shows the difference against the books while counting. — `frontend/src/screens/StocktakeScreen.tsx` lines 13-74 (grep)
- Negative stock is allowed by design: "May go negative: the shelf is the truth and a sale is never blocked; negative stock shows as a warning." — `Catalogue/Product.cs` lines 51-55
- Exceptions that do block: medicines with batches cannot be sold beyond unexpired batch stock, and serialised items need one in-stock serial per unit. — `Catalogue/Batches.cs` lines 187-191; `Catalogue/Serials.cs` lines 131-134
- An item can be marked `Uncounted`: never "out" or "low", stays orderable online, adds nothing to stock value, though movements are still recorded. An owner-only bulk action marks every zero-stock item uncounted. — `Catalogue/Product.cs` lines 66-70; `Catalogue/ProductEndpoints.cs` lines 169-172
- Audit trail: a separate `AuditEntry` log records in-place edits and deletes of products, customers and orders (old and new values as JSON, user, time); bulk price changes are noted as the rate history. Stock movements are explicitly excluded because "they are append-only and carry who and when themselves". — `Persistence/Audit.cs` lines 13-37; `Catalogue/ProductEndpoints.cs` lines 160-161
- Staff control on prices: only the owner can change selling price, cost price or MRP. — `Catalogue/StockService.cs` lines 144-148
- Batches (medicines): batch number, expiry month, MRP, unit cost and quantity; selling takes the batch expiring first; expired batches are never sold; an expiring list (90 days default) gives value at cost. — `Catalogue/Batches.cs` lines 11-36, 53-55, 62-64, 173
- Serials: per-unit serial numbers from stock-in to sale, with warranty; receiving serials does not move stock. — `Catalogue/Serials.cs` lines 10-15, 93-96
- A full shop data export includes products and all stock movements. — `Shops/ShopDataEndpoints.cs` lines 42-43

### Inferences
- Because `CreatedByUserId` is stored but not returned by the movements API, the "who" of a stock change exists in the database but is not visible to the owner on the item screen.
- Two cost rules coexist (latest price on manual goods-in, moving average on supplier bills, last purchase cost for year-end value), so an item's cost and the stock value can differ depending on how goods were entered.
- A running balance could be computed from the existing data (signed quantities in time order), but nothing in the API or screen does so today, and the 200-row cap would cut a busy item's history.
- A sale by delivery challan appears as a `Sale` movement without a `BillId`, so that movement cannot be traced to a document other than by its note.

### Gaps
- Whether the bill screen shows an explicit warning when a sale takes stock below zero was not confirmed; the search found only an "out" flag on item tiles (`frontend/src/screens/BillScreen.tsx` line 522).
- The audit log's own screen and how an owner reaches an item's price history were not opened.

## 2. Purchasing flow: order, goods received, supplier bill, payment, partial receipts, returns

### Takeaway
The chain purchase order to goods receipt to supplier bill to payment exists and handles partial receipts, goods before bill, free units, trade discount, freight, batches, and returns awaiting a credit note. It is owner-centred and document links live on the documents, not on stock movements; a goods receipt carries quantities only (no rate, no weight, no vehicle).

### Cited Findings
- Purchase order: number, supplier, status (`Open`, `Closed`, `Cancelled`), note, expected date; lines hold product, quantity, optional agreed rate, and `Received`. "It moves no stock and no money." — `Ledger/PurchaseOrders.cs` lines 13-64
- Order endpoints (owner only): list, create, close, cancel; the list returns `Pending` (sum of quantity minus received on open lines) and per-line ordered and received. — `Ledger/PurchaseOrders.cs` lines 70-75 (DTO), 87-96, 98-114
- Partial receipts: each receipt or bill adds to the line's `Received`; the order closes itself when every line is fully received; it can be closed short by the owner; it cannot be cancelled once any goods came. A cancelled bill or receipt gives the units back and can reopen the order. — `Ledger/PurchaseOrders.cs` lines 153-171, 173-217
- Pending quantity per item across open orders is computed and used so the reorder list does not order twice. — `Ledger/PurchaseOrders.cs` lines 218-223; `Ledger/PharmacyAssist.cs` lines 102-104
- Goods receipt (GRN, goods before the bill): number, supplier, optional order, received time, lines (product, name, quantity only), note, link to the later supplier bill, cancelled time, created-by. Any shop member can record one; cancel is owner only. — `Ledger/GoodsReceipts.cs` lines 12-49, 55-62
- A receipt adds stock at once with a `Purchase` movement that has no cost ("The cost isn't known until the bill: the item keeps its cost price until then"). — `Ledger/GoodsReceipts.cs` lines 121-128
- The list of receipts shows who recorded each one (user's full name) and can filter to those still waiting for a bill. — `Ledger/GoodsReceipts.cs` lines 67-77
- Supplier bill (`Purchase`): supplier's bill number, bill date, total, freight and round-off (`ExtraCharges`), optional order; lines hold quantity, unit cost, free quantity, discount percent, GST rate, taxable value, GST, batch, and `FromReceipt` (units already counted in on a receipt). — `Ledger/Suppliers.cs` lines 31-91, 159-164
- When a bill takes over open receipts, it adds stock only for units beyond the receipt, costs the receipt's units at the bill's cost, and requires every receipt item to be on the bill. — `Ledger/Suppliers.cs` lines 404-435, 448-456
- Freight and round-off are in the bill total "but on no item", so they are not spread into item cost. — `Ledger/Suppliers.cs` line 43; unit cost formula at lines 428-429
- Payment: the supplier's khata is append-only (+ bill, − payment) with entry kinds, payment mode and cheque or transfer reference; a payment also goes into the expense book as stock bought. Suppliers have payment-terms days, and dues are split by age with oldest-bill age. — `Ledger/Suppliers.cs` lines 24, 93-127, 132-143, 167, 181, 586
- Cancelling a supplier bill takes the stock out again (an `Adjustment`, reason `Other`), removes the amount owed, keeps money paid as a credit, and leaves item cost at its average. — `Ledger/Suppliers.cs` lines 513-557
- Supplier returns: goods sent back by batch or by item leave stock at once (`Adjustment`, reason `Return`, with cost); the return stays open until the supplier's credit note arrives, which then reduces what is owed; the gap is treated as expiry loss. — `Ledger/SupplierReturns.cs` lines 11-15, 56-63, 74-76, 102, 147-170, 186
- Purchase register CSV for the CA (one row per bill and GST rate, cancelled bills marked) behind the GST export feature. — `Ledger/PurchaseOrders.cs` lines 96, 282-316
- Frontend: supplier screen panels for orders (create, close, cancel), goods receipts (record, cancel, turn into bill), returns (send back, record credit note), and supplier import from CSV. — `frontend/src/screens/SupplierOrders.tsx` lines 52-78, 128-169, 192-215, 250-273

### Inferences
- A trader can see "ordered, received, pending" per order line, but there is no report across suppliers of all pending purchase quantities by item or by expected date; only the per-supplier order list and the reorder screen's "on order" figure use it.
- Goods receipts record no rate, weight, bag count, vehicle, transporter or delivery-note number, so a weighbridge-style check against the supplier's bill is not possible in the app.
- Purchase orders, bills and supplier money are owner-only, while counting goods in is open to helpers; this is a deliberate split of duties.

### Gaps
- Whether a purchase order can be printed or shared from the supplier screen (as opposed to the reorder screen) was not confirmed.
- No shortage or excess record on a receipt (received versus billed difference) was found; I did not find any such field, but the bill-entry screen (`frontend/src/screens/SuppliersScreen.tsx`) was not read line by line.

## 3. Units and packaging: units, packs, bags, dual units, conversion, gross/net/tare

### Takeaway
An item has exactly one unit, chosen from 17 fixed units, and all stock, purchase and sale quantities are in that unit. There is no dual-unit stock, no unit conversion, no "bags and weight" entry, and no gross, tare or net weight anywhere in the stock or purchase code.

### Cited Findings
- Units supported (enum `Unit`): Piece, Kg, G, Litre, Ml, Packet, Bag ("a sack, cement: 50 kg"), Tonne, Brass, Cft, Metre, Pair, Dozen, Box, Jar, SqFt, RunningFt. — `Catalogue/Product.cs` lines 149-173
- Stock is "how much is on the shelf, in `Unit`"; quantities allow three decimals. — `Catalogue/Product.cs` lines 51-55; `Catalogue/StockService.cs` lines 208-211
- `PackSize` and `PackUnit` exist on an item ("5 with PackUnit kg = a 5 kg bag"), described as what one pack holds for a packed option sold by the pack. They are set only by import rows and common-catalogue rows; `ProductRequest` and `ProductUpdate` (the item create and edit calls) do not carry them. — `Catalogue/Product.cs` lines 20-26; `Catalogue/ProductEndpoints.cs` lines 10-37, 100-104, 119-120; `Catalogue/StockService.cs` lines 365-366
- `PackSize` is not used in any stock, purchase or sale calculation in the files read; frontend use is in catalogue picking, the item list, the planner and the online store. — search of `frontend/src` for `packSize` (files: `lib/planner.ts`, `lib/types.ts`, `screens/CommonListScreen.tsx`, `screens/ItemsScreen.tsx`, `screens/PickItemsScreen.tsx`, `screens/store/StoreApp.tsx`); `Catalogue/StockService.cs`
- `UnitsPerPack` is the only fractional-pack mechanism and is aimed at medicines: "tablets in a strip (10, 15). Stock stays in strips; a loose sale takes that fraction of one." It is offered on the item form only for medical shops. — `Catalogue/Product.cs` lines 90-91; `frontend/src/screens/ProductScreen.tsx` lines 218, 296
- Purchase order lines, goods receipt lines, supplier bill lines and stock movements each hold a single quantity; none has a second quantity, a unit, a pack count, or a weight field. — `Ledger/PurchaseOrders.cs` lines 49-64; `Ledger/GoodsReceipts.cs` lines 42-44; `Ledger/Suppliers.cs` lines 159-161; `Catalogue/Product.cs` lines 179-203
- A bill line stores its own `Unit` alongside quantity and unit price. — `Ledger/LedgerEntities.cs` lines 251-306
- Delivery challans carry a vehicle number and site, but no weight fields. — `Ledger/Trades.cs` lines 12-37, 55

### Inferences
- A grain or cement trader who buys "40 bags, 20.15 quintal" must today choose one: keep the item in bags (losing actual weight) or in kg (losing bag count). The two cannot be held together, and the same item cannot be bought by the bag and sold loose by the kg with automatic conversion.
- Absent, on the evidence of the entities above: alternate or secondary unit, conversion factor between units, purchase unit different from sale unit, per-bag standard weight used in calculation, gross/tare/net weight, moisture or quality deduction, loose versus packed stock of one item, quintal as a unit.
- The closest building blocks are `PackSize`/`PackUnit` (descriptive only) and `UnitsPerPack` (integer pieces per pack, medicines), which could be generalised.

### Gaps
- Whether the bill screen lets a non-medical shop sell a fraction of a pack through `UnitsPerPack` was not checked.
- Quintal is not in the enum; whether any screen converts tonne or kg for display was not checked.

## 4. Sales side: orders, estimates, challans, online orders, item and category sales, not-sold, reorder, low-stock alerts

### Takeaway
Sales documents exist for estimates, delivery challans, online store orders (with stock reservation) and household list orders, but there is no general "sale order" with pending quantity for a trade customer. Item-wise sales, not-sold items, low-stock flags and a reorder suggestion screen exist; sales by category, days-of-stock-left, and any low-stock alert delivered when the app is closed do not.

### Cited Findings
- Estimates (quotations): move no stock, put nothing on the khata, can be loaded into a bill and marked billed, or cancelled; list shows the last 100 with an open filter. — `Ledger/Estimates.cs` lines 12-16, 36, 63-67, 74
- Delivery challans (trade feature): goods leave stock at once as a `Sale` movement; nothing is a sale or on the khata until open challans are made into one invoice, which does not move stock again; open challans can be listed per customer or shop, and totalled by site. — `Ledger/Trades.cs` lines 12-16, 96-99, 121, 218-222, 238-241, 279
- Online store orders: guest checkout reserves each line's quantity on the item (`Reserved`); the store shows stock minus reserved as available; the hold is released at delivery (the bill then takes real stock) or cancellation. — `Catalogue/Product.cs` lines 57-61; `Planner/StoreEndpoints.cs` lines 12, 84, 103-106, 176, 224-225; `Planner/PlannerEntities.cs` lines 123-127; `Planner/OrderEndpoints.cs` lines 282-293
- Shop-side order handling: inbox, long-poll for new orders, pack (weigh, price, substitute, remove), deliver (creates an ordinary bill), cancel. — `Planner/OrderEndpoints.cs` lines 11-25, 29-32, 58, 187-190
- New-order alerts work only while the shop app is open (badge, optional browser notification); the code comment says alerts with the app closed "need Web Push and a push server: a later step". — `frontend/src/lib/orderAlerts.ts` lines 5-7
- No Web Push, push subscription or Firebase code was found in the backend. — search of `backend/src/GroceryKhata.Api` for `WebPush|PushSubscription|Firebase|fcm` (no matches)
- Sales over a chosen period (default this week, at most 92 days): totals, bills, cash versus digital, each day, every item ranked by sales with quantity, bill count and the same figures for the preceding equal period, named customers versus walk-ins. — `Ledger/SalesInsights.cs` lines 14-25, 59-66, 72-131
- Not-sold list: active, counted, in-stock items with no sale in the period, with stock and last-sold date, oldest first, capped at 50; the screen shows the first 15. — `Ledger/SalesInsights.cs` lines 16-17, 112-124; `frontend/src/screens/SalesInsightsScreens.tsx` lines 136-141
- Item rows in the period report have no category field, and no report groups sales by category. Category is free text on the item, used to group and filter the item list. — `Ledger/SalesInsights.cs` line 14 (`RangeItem`); `Ledger/Reports.cs` lines 56-59 (`TopItem`, `ItemMargin`); `Catalogue/Product.cs` lines 9-10
- Garment shops get a size report built in the browser from the item-margin data (grouped by style and size). — `frontend/src/screens/SizeReportScreen.tsx` lines 25-49
- "Popular" ordering of items for billing tiles: most `Sale` movements in the last 30 days. — `Catalogue/StockService.cs` lines 36-43
- Customer buying patterns: spend, visits, usual gap, days since last visit, habit (regular, due, stopped, new), usual items. — `Ledger/SalesInsights.cs` lines 28-44, 158-197
- Low stock rule: an item is "low" when stock is zero or less, or at or below its `ReorderLevel` (null means never warn); services and uncounted items are never low. The same rule runs offline in the app. — `Catalogue/StockService.cs` lines 31-34, 522; `frontend/src/lib/local.ts` lines 45-46
- Where low stock is shown: chips and badges on the item list (low, out), a banner linking to the reorder screen with the low-plus-out count, and a low-stock count on the home summary. — `frontend/src/screens/ItemsScreen.tsx` lines 47-48, 96-107, 235-259; `frontend/src/screens/HomeScreen.tsx` line 55; `frontend/src/components/TodaySummary.tsx` line 26
- The only outbound form of the low-stock figure is the owner's own action: the home summary's "Send on WhatsApp" opens the phone's share sheet or a `wa.me` link with the summary text written out. Nothing is sent automatically. — `frontend/src/components/TodaySummary.tsx` lines 9, 32-37
- Reorder suggestions ("What to order", owner only, served from `/api/v1/pharmacy/reorder` but routed for all shops at `/reorder`): lists items that are out, at or under reorder level, or with less than about two weeks of the last 30 days' sales on hand; suggests a month of sales (or the reorder level if higher) less stock, less quantity already on open orders; groups by the supplier the item last came from, with last rate and supplier phone. — `Ledger/PharmacyAssist.cs` lines 13-15, 28, 84-117; `frontend/src/App.tsx` lines 436-439
- From the reorder screen the owner edits quantities, creates a purchase order, and sends the order on WhatsApp. — `frontend/src/screens/PharmacyAssistScreens.tsx` lines 35-46
- Sale offers: planned percent or rupee discounts by item or category for a date range, applied by the bill automatically, with per-offer stats (bills, quantity, sales, saved). — `Ledger/SaleOffers.cs` lines 11-31, 59-62

### Inferences
- "Days of stock left" is not shown as a number anywhere; the reorder logic uses it implicitly (stock below half of 30-day sales) but exposes only stock, sold in 30 days, suggested and on-order.
- A wholesale-style sale order (customer orders 100 bags, 60 delivered, 40 pending) has no home: estimates have no delivered quantity, challans are deliveries not orders, and store orders are retail carts. Backorders and pending sale orders are therefore absent.
- Reserved stock exists only for online store orders; estimates and challans do not reserve.
- Low-stock awareness depends on the owner opening the app; there is no scheduled reminder, push, SMS or automatic WhatsApp for stock.

### Gaps
- The customer-order ("Orders") screens and `Ledger/Bookings.cs`, `Ledger/Jobs.cs` were not read; trade-specific order types (custom jobs, bookings) may carry their own pending states.
- Whether the WhatsApp feature flag (`Features.WhatsApp`, 2 uses) covers anything stock-related was not traced; the reminder code read is about customer dues only (`Ledger/Reminders.cs` lines 54-57).

## 5. Reports on stock and sales, and exports

### Takeaway
Reporting is strong on money (day book, month, year, profit and loss, dues, GST and Tally files) and has item-wise sales and item-wise margin for a month. Stock reporting is limited to a single total stock value and a stock-loss figure; there is no stock summary, item ledger, movement register or valuation list that can be printed or exported.

### Cited Findings
- Report endpoints: dues, month, month CSV, dues CSV, supplier dues CSV, digest, bill speed, profit and loss (and CSV), year (and CSV), staff sales, item margins. Most need the Reports plan feature; several are owner only. — `Ledger/Reports.cs` lines 177-198
- Period sales and item CSV: `/reports/range` (any shop member), `/reports/items.csv` (owner; columns Item, Unit, Quantity, Sales, Bills, Quantity before, Sales before), `/reports/customers` (owner). — `Ledger/SalesInsights.cs` lines 50-55, 134-151
- Day book for one date: every bill (cancelled ones kept apart), money by mode against the day before, items sold, drawer close. — `Ledger/DayReport.cs` lines 11-23, 32
- Month report fields include sales, bills, cash, UPI, card, cheque, credit given, khata collected, outstanding, estimated profit and its coverage, top items, daily totals, expenses, stock purchases, taken home, returns, `StockLoss`, `StockValue`, supplier due, and a month statement. — `Ledger/Reports.cs` lines 70-96
- Stock loss in the month report is the sum of adjustment movements with loss reasons in the month. — `Ledger/Reports.cs` line 306
- Item margin report for a month: per item quantity, unit, sales without GST, cost, profit, margin percent; items with no cost are listed without profit; profit coverage says what share of sales has a cost. — `Ledger/Reports.cs` lines 58-64, 353-356; `frontend/src/screens/ItemMarginScreen.tsx` lines 29-34
- Profit and loss for a financial year: purchases, opening stock, closing stock (rebuilt from movements), stock loss, returns, items without cost, plus work in progress and finished goods for workshop trades. — `Ledger/Reports.cs` lines 21-30
- Staff sales and commission by salesperson for a month. — `Ledger/Reports.cs` lines 61-62, 357-360
- Expiring batches list with value at cost (medicines). — `Catalogue/Batches.cs` lines 55, 64, 173
- GST and Tally export: a month's bills as Tally import files (masters and vouchers) with a summary sheet; purchase register CSV. — `Ledger/GstExport.cs` lines 28-29, 248-249; `Ledger/PurchaseOrders.cs` lines 282-316
- CSVs are written as UTF-8 with a byte-order mark and cells are guarded against spreadsheet formulas. — `Ledger/Reports.cs` lines 697, 705
- Reports screen downloads: year CSV, dues CSV, month CSV, supplier dues CSV; the month view shows stock value as one line. — `frontend/src/screens/ReportsScreen.tsx` lines 157, 211, 229-231
- Item list API supports search, category filter, low-only and popular sort; it has no export endpoint. — `Catalogue/ProductEndpoints.cs` lines 133-136

### Inferences
- The only stock exports are indirect: the full shop data export (products plus movements as raw data) and the item-sales CSV. A trader cannot download a stock statement (opening, in, out, closing per item) for a period.
- Item-wise profit exists per month but not for an arbitrary date range, not by category, supplier or customer, and it depends on a cost price being present.
- Reports use print styles (`print:` classes appear on report screens), so browser printing is the PDF route; no server-side PDF of stock reports was seen.

### Gaps
- The Tally export was read only by its doc comments; whether it carries stock items or inventory entries (as opposed to accounting vouchers only) is not confirmed.
- The exact content of the month statement and `MonthCsv` columns was not read.

## 6. Gaps a serious trader would miss

### Takeaway
The foundations (append-only movements, purchase chain, moving-average cost, reorder list) are sound, but the app is single-location, single-unit and light on stock reports and alerts. The biggest absences are bags-plus-weight handling, a proper item stock ledger with running balance and document links, pending sale orders, and proactive low-stock alerts.

### Cited Findings
- Multi-godown and stock transfer: absent. `Product.Stock` is one number per item per shop, and `StockMovement` has no location field or transfer kind. — `Catalogue/Product.cs` lines 51-55, 179-230
- Stock ledger with running balance, date range, user and document reference: absent from the API and screen (newest 200 lines, no balance, no user, links only as note text). — `Catalogue/StockService.cs` lines 58-62; `Catalogue/ProductEndpoints.cs` lines 81-90
- Stock valuation report (item-wise quantity × cost): absent as a report; only totals exist (`StockValue` in the month report, opening and closing stock in profit and loss). — `Ledger/Reports.cs` lines 70-96, 21-30, 536-565
- Valuation method choice (FIFO, weighted average, last cost): not configurable; moving average on bills, latest cost on manual goods-in, last purchase cost for dated value. — `Ledger/Suppliers.cs` lines 425-435; `Catalogue/StockService.cs` lines 247-251; `Ledger/Reports.cs` lines 536-565
- Landed cost: freight and round-off are kept on the bill total and not allocated to items. — `Ledger/Suppliers.cs` line 43
- Stock ageing and dead stock: only the not-sold list (no sale in the chosen period, at most 92 days, capped at 50 items, no value) and, for medicines, expiring batches. No ageing buckets by days since purchase. — `Ledger/SalesInsights.cs` lines 59-66, 112-124; `Catalogue/Batches.cs` line 173
- ABC or fast/slow analysis: absent; the nearest is items ranked by sales in a period and "popular" tile ordering. — `Ledger/SalesInsights.cs` lines 98-110; `Catalogue/StockService.cs` lines 36-43
- Sales by category, by supplier or brand: absent (see section 4). — `Ledger/SalesInsights.cs` line 14
- Pending sale orders and backorders: absent; no sale-order entity with ordered versus delivered quantity. Estimates, challans and store orders are the only pre-bill documents. — `Ledger/Estimates.cs` lines 12-16; `Ledger/Trades.cs` lines 12-16; `Planner/PlannerEntities.cs` lines 61-127
- Pending purchase report across suppliers: absent as a report; pending is shown per order and used in reorder. — `Ledger/PurchaseOrders.cs` lines 98-114, 218-223
- Shortage and excess reports: stocktake differences become adjustments but no stocktake record or variance report is kept; receipts have no received-versus-billed difference field. — `Catalogue/StockService.cs` lines 264-307; `Ledger/GoodsReceipts.cs` lines 42-49
- Units and packaging: no dual units, conversion, bag count with weight, or gross/tare/net (see section 3). — `Catalogue/Product.cs` lines 149-173
- Push or WhatsApp low-stock alerts: absent. No push infrastructure in the backend; low stock is visible only in-app, and WhatsApp sharing is a manual owner action. — `frontend/src/lib/orderAlerts.ts` lines 5-7; `frontend/src/components/TodaySummary.tsx` lines 32-37
- Minimum and maximum levels, lead time, and reorder quantity per item: only a single `ReorderLevel` exists. — `Catalogue/Product.cs` lines 63-64
- Approval or lock controls on stock adjustments: any shop member can post a purchase or adjustment movement and a stocktake (endpoints require `ShopMember`), while prices, purchase orders and supplier bills are owner only. — `Catalogue/ProductEndpoints.cs` lines 328-345; `Ledger/PurchaseOrders.cs` line 87
- Back-dated stock entries: manual movements, receipts and stocktakes are stamped with the server's current time; only supplier bills (bill date) and challans accept an earlier date. — `Catalogue/StockService.cs` line 407; `Ledger/GoodsReceipts.cs` lines 103, 115; `Ledger/Suppliers.cs` lines 46, 321; `Ledger/Trades.cs` line 203

### Inferences
- The highest-value, lowest-risk improvements build on data already stored: return user name and a computed running balance on movements, add typed document references (purchase, receipt, challan, credit note) to movements, lift the 200-row cap with date filters, and add CSV or print for an item ledger and a stock summary.
- Bags-and-weight needs schema work: a second quantity (pack count) and a conversion or per-bag weight on the item, carried through order, receipt, bill, sale and movement lines.
- Helpers being able to post adjustments with no approval, combined with no visible "who" on the history, is the main accountability weakness in the current stock ledger.
- Proactive alerts need a delivery channel that does not exist yet (Web Push or an approved WhatsApp template flow); the reminder rules for customer dues show an existing pattern for consent and pacing that stock alerts for owners could follow more simply.

### Gaps
- Not read: `frontend/src/screens/SuppliersScreen.tsx`, `ItemsScreen.tsx` and `BillScreen.tsx` in full, `Ledger/LedgerService.cs` in full, `Catalogue/MasterItems.cs`, migrations, and tests. Statements that something is "absent" rest on entity definitions, endpoint maps and targeted searches, which are strong but not exhaustive evidence.
- Plan gating: which stock and purchase features sit behind paid plan features beyond `Reports`, `Trade`, `GstExport`, `Store`, `WhatsApp` was not mapped.
- No runtime check was done; behaviour is as the code reads, not as observed in the running app.
