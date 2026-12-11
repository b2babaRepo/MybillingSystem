# Opening stock code audit (Apna Kaarobar / Grocery Khata)

Sources are repository files (paths relative to repo root, line numbers as of 2026-11-28 working tree).

## Picking from the common list: what a picked item gets

### Takeaway
Picking creates items with price 0 and stock 0, and the app records no stock at all. It shows a "N added" message and stays on the pick screen. Nothing asks the shopkeeper to enter stock while picking or straight after.

### Cited Findings
- `POST /api/v1/products/from-master` maps to PickAsync, and PickAsync calls AddToShopAsync. — [MasterItems.cs:126,331,349](backend/src/GroceryKhata.Api/Catalogue/MasterItems.cs)
- Each picked item becomes an `ImportRow(name, unit, 0, null, category, null, null, ...)`. The third argument (selling price) is 0 and the opening stock is null. It goes through `StockService.ImportAsync`, which writes an Opening movement only when `OpeningStock > 0`, so a picked item gets no movement and stock 0. — [MasterItems.cs:364-369](backend/src/GroceryKhata.Api/Catalogue/MasterItems.cs); [StockService.cs:503-510](backend/src/GroceryKhata.Api/Catalogue/StockService.cs)
- Pack sizes: a master item that has PackSizes becomes one separate product per chosen size, named "{name} {size}". For kg, g, litre and ml items the unit becomes Packet (`PackUnit`). Clothes sizes are grouped into one style, but "Grocery pack sizes stay separate items". — [MasterItems.cs:365-368,427](backend/src/GroceryKhata.Api/Catalogue/MasterItems.cs)
- AddToShopAsync does not set bagSize or weightKg. The ImportRow has no bag fields, so a picked atta or rice item is not set up for bags. — [MasterItems.cs:364-368](backend/src/GroceryKhata.Api/Catalogue/MasterItems.cs)
- Frontend: after the POST, the screen shows `t('pick.added', result)`, clears what was chosen and refreshes products. There is no navigation and no prompt to enter stock. — [PickItemsScreen.tsx:136-147](frontend/src/screens/PickItemsScreen.tsx)

### Inferences
- A new kirana shop that picks 200 items ends up with 200 items at ₹0 and stock 0. It then has to visit at least two other screens: Rates for prices and Stocktake (or each item page) for stock.

### Gaps
- I did not check whether the master item's own price (MRP) field exists and is simply ignored.

## Where opening and current stock can be entered today

### Takeaway
There are five ways to enter stock: an opening stock field when creating an item by hand, CSV import with an opening stock column, the Stocktake count sheet, the "add/reduce" sheet on the item page, and goods-in. None of them lets the shopkeeper enter "X bags + Y loose kg" or "N quintal" for a picked item in one place. Stocktake is the only path that works across many items.

### Cited Findings
- **Create with opening stock**: `CreateProductRequest.OpeningStock` is validated as 0 or more with at most 3 decimals, and becomes a `StockMovementKind.Opening` movement. — [ProductEndpoints.cs:18](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs); [StockService.cs:119-121,167-169](backend/src/GroceryKhata.Api/Catalogue/StockService.cs)
- **Import**: ImportRow carries OpeningStock and writes an Opening movement per row. The limit is 2000 rows (`MaxImportRows`). Catalogue-based import also accepts OpeningStock. — [StockService.cs:456-458,503-510](backend/src/GroceryKhata.Api/Catalogue/StockService.cs); [ProductEndpoints.cs:173,300](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs). The Import screen also offers "starter catalogue" and "trade starter list" buttons. — [ImportScreen.tsx:86-95](frontend/src/screens/ImportScreen.tsx)
- **Stocktake** (`POST /api/v1/stocktakes`; frontend route /stocktake, under the Stock menu with "add count"): one text box per item, grouped by category. It shows the stock in the books and when stock last came in. Only items that were counted are sent, and each difference becomes an Adjustment with RefType "stocktake". The stocktake ID makes a repeated save safe. Items marked `uncounted` are left out. — [StocktakeScreen.tsx:17-30,140-160](frontend/src/screens/StocktakeScreen.tsx); [StockService.cs:363-426](backend/src/GroceryKhata.Api/Catalogue/StockService.cs); [ProductEndpoints.cs:499](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs); [App.tsx:372-373,612](frontend/src/App.tsx)
- The count box takes a single number in the item's own unit (`inputMode="decimal"`). There is no way to enter bags plus loose, and no unit conversion. On a phone the list is a single column with an 11-unit-high input. Desktop has a sortable, filterable table that shows the difference. — [StocktakeScreen.tsx:72-110,149-156](frontend/src/screens/StocktakeScreen.tsx)
- Opening stock entered through Stocktake is saved as an Adjustment (count correction), not an Opening movement. Reports treat the two kinds differently. For example, the stock statement's "Purchased" includes Opening but not Adjustment, and the balance sheet looks for Opening within the year. — [StockService.cs:424](backend/src/GroceryKhata.Api/Catalogue/StockService.cs); [StockLedger.cs:261-267](backend/src/GroceryKhata.Api/Catalogue/StockLedger.cs); [BalanceSheet.cs:169](backend/src/GroceryKhata.Api/Ledger/BalanceSheet.cs). The Adjustment value also falls back to cost when cost is null. — [StockService.cs:585-605](backend/src/GroceryKhata.Api/Catalogue/StockService.cs)
- **Item page (ProductScreen)**: there are add and reduce buttons, which open a MoveSheet of kind purchase or adjustment. The sheet has quantity, cost, an optional bags count (it shows the average per bag) and a reason for adjustments. — [ProductScreen.tsx:42,105,137-212](frontend/src/screens/ProductScreen.tsx). The backend accepts only Purchase or Adjustment, an Adjustment needs a Reason, and staff are limited. — [StockService.cs:280-336](backend/src/GroceryKhata.Api/Catalogue/StockService.cs); [ProductEndpoints.cs:127](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs)
- **BagCard** appears only when `product.bagSize` is set. It shows sealed bags, loose quantity (stock minus bags × bagSize) and an "open bag" action (`/products/{id}/open-bag`, OpenBag movement). — [ProductScreen.tsx:111,659-690](frontend/src/screens/ProductScreen.tsx); [StockService.cs:546](backend/src/GroceryKhata.Api/Catalogue/StockService.cs)
- **Rates screen**: edits selling prices only (`PUT /products/rates`, which also supports a group percentage change). It has no stock field. — [RatesScreen.tsx:23-71](frontend/src/screens/RatesScreen.tsx)
- **Goods in / goods receipts**: write Purchase movements, with optional Bags per line. — [GoodsReceipts.cs:299](backend/src/GroceryKhata.Api/Ledger/GoodsReceipts.cs)
- StockMovementKind values: Opening, Purchase, Sale, Adjustment, UsedOnJob, OpenBag and others. There is no separate "Count" kind. — [Product.cs:284-300](backend/src/GroceryKhata.Api/Catalogue/Product.cs)

### Inferences (tap counts, estimated from the code)
- Item page path: open the item (search, then tap) → Add → type quantity → (cost) → Save. That is about 4-6 taps plus typing per item, and the sheet records a Purchase, not Opening. For 200 items this takes over 1000 taps.
- Stocktake path: open Stock → Count, then for each item tap the box, type and move to the next. That is about 1-2 taps plus typing per item, and one Save at the end. This is the cheapest path, but it saves an Adjustment and has no bags or loose entry.
- CSV path: the shopkeeper prepares a file on a computer. This is impractical for a kirana owner on a phone.

### Gaps
- I did not verify the exact tap flow in the running app. The counts above are estimates from reading the code.

## Onboarding: is there a guided "first stock" step?

### Takeaway
No. The home screen sends new shops to the common-list picker ("pick.start" banner), but nothing guides them to enter stock afterwards.

### Cited Findings
- Home shows an Alert linking to /items/pick (`pick.start`), and another for master-list updates. No home alert links to /stocktake or mentions opening stock. — [HomeScreen.tsx:103-106](frontend/src/screens/HomeScreen.tsx)
- PickItemsScreen ends with a message only. — [PickItemsScreen.tsx:140](frontend/src/screens/PickItemsScreen.tsx)

### Gaps
- I did not fully read the sign-up wizard files. Searching for "opening", "checklist" and "stocktake" in HomeScreen found no setup checklist.

## Units and how they interact

### Takeaway
The Unit enum includes Quintal (converted at 100 kg), Bag, Packet, Litre, Ml, Kg, G, Dozen, Carton and others. Each item still has exactly one stock unit. Bags are tracked as a count next to the stock (bagSize, bags), not as a second unit you can type stock in.

### Cited Findings
- Unit values: Piece, Kg, G, Litre, Ml, Packet, Bag, Tonne, Brass, Cft, Metre, Pair, Dozen, Box, Jar, SqFt, RunningFt, Quintal ("100 kg"), Carton, Bottle, Set, Strip. — [Product.cs:193-223](backend/src/GroceryKhata.Api/Catalogue/Product.cs)
- A weight conversion maps `Unit.Quintal => quantity * 100` (kg). The GST UQC code is "QTL". — [Product.cs:240](backend/src/GroceryKhata.Api/Catalogue/Product.cs); [GstReturns.cs:43](backend/src/GroceryKhata.Api/Ledger/GstReturns.cs)
- Whole-only units (Piece, Packet, Bag, Box, Jar, Carton, Bottle, Set, Strip, Pair) reject fractions. — [Product.cs:228-230](backend/src/GroceryKhata.Api/Catalogue/Product.cs)
- Bag handling: stock stays in the base unit (for example kg), and `bags` counts the sealed sacks. Loose = stock − bags × bagSize. — [ProductScreen.tsx:659-665](frontend/src/screens/ProductScreen.tsx)
- Pack sizes become separate Packet items (sugar 1 kg and sugar 5 kg are two items with separate stock). — [MasterItems.cs:365-368,427](backend/src/GroceryKhata.Api/Catalogue/MasterItems.cs)

### Inferences
- A shopkeeper who has "3 बोरी of atta of 50 kg + 12 kg loose" must work out 162 kg and type that into Stocktake. Bag counts can only be recorded through the item-page add sheet or goods-in, and only after a bagSize has been set by hand, since picking does not set it.
- Typing "2 quintal" is not possible in any stock box. The quantity is always in the item's own unit.

## What the shopkeeper sees after entering stock

### Takeaway
Stock Health and Stock Statement show stock value, dead and slow stock, ageing and A/B/C ranks, plus an "unvalued" count. Because picked items have no cost, stock value stays empty or partial until costs are entered.

### Cited Findings
- The Stock Health response includes value, deadValue, slowValue, ageing, rankA/B/C, turnover and `unvalued`. Items have movement dead, slow, new, fast or none. — [StockHealthScreen.tsx:10-24](frontend/src/screens/StockHealthScreen.tsx); [StockHealth.cs:48-51](backend/src/GroceryKhata.Api/Catalogue/StockHealth.cs)
- "Last in" counts Opening and Purchase as stock in. Stock entered through Stocktake (Adjustment) does not count, so a new shop's counted items have no "last in" date and the count sheet shows no last-in note for them. — [LastStockIn.cs:25](backend/src/GroceryKhata.Api/Catalogue/LastStockIn.cs); [StockHealth.cs:51](backend/src/GroceryKhata.Api/Catalogue/StockHealth.cs)

### Inferences
- If a new shop does its opening stock through Stocktake, the items may show as "none" or have no age in Stock Health, and the stock statement's opening and purchased figures will not match how the stock really started.

## Concrete gaps (summary)
1. Picking sets price 0 and stock 0 and offers no next step to enter stock. [MasterItems.cs:364-369](backend/src/GroceryKhata.Api/Catalogue/MasterItems.cs), [PickItemsScreen.tsx:136-147](frontend/src/screens/PickItemsScreen.tsx)
2. There is no opening stock step on Home or in onboarding. [HomeScreen.tsx:103-106](frontend/src/screens/HomeScreen.tsx)
3. Stocktake records count corrections as Adjustment, not Opening, which skews last-in, Stock Health and the stock statement for a new shop. [StockService.cs:424](backend/src/GroceryKhata.Api/Catalogue/StockService.cs), [LastStockIn.cs:25](backend/src/GroceryKhata.Api/Catalogue/LastStockIn.cs)
4. No count screen lets the shopkeeper enter bags + loose or quintal. [StocktakeScreen.tsx:149-156](frontend/src/screens/StocktakeScreen.tsx)
5. Picking does not set bagSize or weightKg, so BagCard never appears for picked sack items. [MasterItems.cs:364](backend/src/GroceryKhata.Api/Catalogue/MasterItems.cs), [ProductScreen.tsx:111](frontend/src/screens/ProductScreen.tsx)
6. There is no combined price + cost + stock sheet. Prices are on Rates, stock is on Stocktake and cost is per item. [RatesScreen.tsx:71](frontend/src/screens/RatesScreen.tsx)
7. Each pack size is a separate row to count, so sugar 500 g, 1 kg and 5 kg each need their own entry. [MasterItems.cs:366](backend/src/GroceryKhata.Api/Catalogue/MasterItems.cs)
