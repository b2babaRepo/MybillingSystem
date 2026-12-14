# Our Items / stock screens today (code reading, 2026-12-13, branch claude/jewellery-billing)

All paths are relative to the repo root `C:/Users/Ravi Mishra/source/repos/Grocery_app`. The sources are local code files with line numbers, not URLs.

## 1. ItemsScreen layout, tiles, filters, rows, tap behaviour, routes

### Takeaway
`/items` is one long page: action buttons, 4 summary tiles, report chips, search, category chips, and then the list. Below `lg` the list is a card list with a coloured stock pill on every row. At `lg` and up it is a sortable DataTable with a Stock column. Tapping a row always goes to a separate full page, `/p/:id`. There is no split view.

### Cited Findings
- Route `/items` renders `<ItemsScreen shopId isOwner/>` — frontend/src/App.tsx:733. Item route regex `^/p/([0-9a-f-]+)$` — App.tsx:333, rendered at App.tsx:672-673 as a standalone page, not inside ListDetail. `isItemsPage` makes the header back button go to `/items` for `/p/:id`, `/stocktake`, `/stock-statement`, `/stock-health`, `/categories`, `/import`, `/items/common`, `/items/pick` — App.tsx:337, 456.
- Header: the title "Items", plus a "+ Add item" button shown only at lg (`hidden lg:block`). Phones get a floating round "+ Add item" FAB instead (`lg:hidden`) — frontend/src/screens/ItemsScreen.tsx:94-97, 289-291. Both open `AddProductSheet`.
- Action buttons (a coloured 2-col / sm:4-col grid): Common list (kirana only, `/items/common`), Master list (`/items/pick`), Stocktake (`/stocktake`), Import (`/import`) — ItemsScreen.tsx:75-81, 99-106.
- Summary tiles (grid 2 cols, sm:4) — ItemsScreen.tsx:108-122:
  - "All items" (`items3.total`): white, count = products.length. A click clears the filter and category.
  - "Low" (`stock.low`): `bg-warn-soft`, number in `text-udhaar`. Count = isLow && !out. Toggles filter 'low'.
  - "Out" (`stock.out`): `bg-due-soft`, `text-due`. Count = !service && !uncounted && stock<=0. Toggles 'out'.
  - "Stock value (at cost)" (`items3.value`): a non-clickable div, Σ stock×costPrice for counted items with stock>0 and a cost — ItemsScreen.tsx:89.
  - The selected tile gets `ring-2 ring-brand` — ItemsScreen.tsx:90.
- Report chips (rounded pills): Stock statement `/stock-statement`, Sales by `/sales-by`, Categories `/categories` (owner only), Stock health `/stock-health` — ItemsScreen.tsx:83-88, 124-130.
- Search box, h-12, placeholder "Search {{count}} items", matches the name via `nameMatches` — ItemsScreen.tsx:132-142, 51-55.
- Category chips in a horizontal scroll row: "All · N", "Suggested · N" (owner, from master items), then each category — ItemsScreen.tsx:144-150. The filter state `'all'|'low'|'out'|'suggested'` is at line 38.
- The owner sees a reorder banner "reorder.linkAll" → `/reorder` when low+out > 0 — ItemsScreen.tsx:152-157. With the Out filter on, the owner also sees a "Stop counting empty" button — line 189.
- **Phone list (`lg:hidden`)**, ItemsScreen.tsx:226-288. Each row has:
  - a 52px thumbnail, or an emoji tint (itemArt). Tapping the thumbnail zooms the photo.
  - the name (16px semibold) and a pending dot.
  - an optional "⏳ N days left" chip when stock/dailySales <= 10 (red if <=3, amber otherwise).
  - a sub-line: price/unit (or "No price" in udhaar colour) · category.
  - a right-hand **StockPill** and a chevron.
  - Style (size/colour) groups show as one row with variant buttons "M · 5", coloured red for out and amber for low, plus a total and Tags/Receive buttons — lines 237-254.
- **StockPill** — ItemsScreen.tsx:309-321: a rounded box with "{stock} {unit}" (17px bold) above a word: "Out" (`bg-due-soft text-due`), "Low" (`bg-warn-soft text-udhaar`) or "In stock" (`bg-brand-soft text-brand-strong`). Services, uncounted items and "out today" items show **StockBadge** text instead ("Service", "Not counted", "Out today") — lines 323-340. The stock shows in the base unit only, with no secondary-unit split.
- **Wide list (`hidden lg:block`)** is a DataTable with columns: pic, Item, Category (select filter), Price/unit, Cost, Margin % (red <0, amber <5), Stock (StockPill; select filter out/low/ok/uncounted), Days left, Barcode. It has CSV download "items", and `onRowClick → navigate('/p/'+id)` — ItemsScreen.tsx:191-224. No `selectedKey` is passed.
- Tapping a phone row also calls `navigate('/p/'+id)` — ItemsScreen.tsx:266.
- `<main>` width: `/items` gets `lg:max-w-6xl 2xl:max-w-[1500px]`. Other pages, **including `/p/:id`**, get `lg:max-w-4xl xl:max-w-5xl` — App.tsx:494. The outer wrapper is `max-w-xl` on phone and `lg:max-w-none` — App.tsx:449.

### Inferences
- Stock value is computed client-side over all products, not over the filtered list.
- The wide table already has most of the columns a VedBill-style left list needs. Making it a split view means passing `selectedKey` and opening the item in-page instead of navigating.

### Gaps
- I did not read the AddProductSheet / ReceiveSizesSheet internals (ItemsScreen.tsx:340+).

## 2. ProductScreen (/p/:id): what the single-item page shows

### Takeaway
It is a header card (photo, name, price · category, days-of-cover chip, big StockBadge, promised/free qty), then 4 action buttons, an optional BagCard, and tabs: Stock history | Details and price | Suppliers | Photo and barcode. There is no read-only "Pricing & Tax / Stock status / Additional info" summary. Those fields live only inside the edit form.

### Cited Findings
- The header card is at frontend/src/screens/ProductScreen.tsx:77-115:
  - a 64px photo or initials
  - the name (2xl extrabold)
  - "₹price/unit · category"
  - a cover chip "coverText · N/day" coloured by days left (red <=3, amber <=10, green)
  - on the right, a tinted box (`bg-due-soft` / `bg-warn-soft` / grey) holding `StockBadge large` (text-4xl qty)
  - an optional "promised X · free Y" link to `/holds` (lines 96-102)
  - for medicines, "N strips M tablets" from `unitsPerPack` (lines 104-108)
- Action buttons (grid 2 / sm:4): Goods in (opens MoveSheet 'purchase'), Reduce (MoveSheet 'adjustment' with a reason), Edit details (switches to the Details tab), Order more (`/reorder`) — ProductScreen.tsx:109-114.
- MoveSheet is a drawer with qty (and bags when bagSize is set), plus supplier/cost for goods in or a reason for reduce. Goods-in with a supplier posts `/v1/goods-receipts` — ProductScreen.tsx:143-240. Reason strings are at `stock.reasons` in enMore.ts:1223.
- `BagCard` appears when bagSize is set: "N sealed bags", "bags of X unit · Y loose", and an "Open bag" button (`POST /v1/products/{id}/open-bag`) — ProductScreen.tsx:117, 752-782.
- Tabs are at ProductScreen.tsx:65-71 and 119-136:
  - **history** = `ItemLedger` + `ItemMonths` + `ItemLevels`
  - **details** = `DetailsForm`
  - **suppliers** = `ItemSuppliersCard`
  - **photo** = `PhotoCard`. Barcode editing is in BarcodeRow and ExtraBarcodes (lines 646-735).
- DetailsForm (edit) fields, ProductScreen.tsx:389-545:
  - name, selling price, MRP, wholesale price and min qty, bill name
  - style/size/colour
  - mark out today, don't count
  - buying cost, reorder level ("Warn when stock is at"), max stock
  - max discount / min margin / no offers / bonus points
  - brand
  - bag/purchase unit + bag size + bag price, weight kg
  - drug schedule, NDPS
  - serials/warranty/free services
  - description, price on request
  - per-pack (strips), salt / maker / rack / PTR (medical)
  - GST rate select, HSN
  - "Save details" and "Remove this item".
- Remove is a soft delete: "Never deleted: past bills, stock history and reports keep it". It PUTs the product with an inactive body, then navigates to `/items` — ProductScreen.tsx:352-363, string `stock.removeConfirm` in enMore.ts:1223.

### Inferences
- The VedBill-style read-only "Pricing & Tax" (sale price, cost, MRP, GST, HSN), "Stock Status" (current qty, min level, stock value) and "Additional Information" (category, rack, brand, barcode, unit) panels would have to be built new. All the data already exists on `Product`. Stock value per item = stock × costPrice; no per-item value is shown anywhere today.

### Gaps
- `ItemMonths` and `ItemSuppliersCard` internals were not read in detail.

## 3. Product data carried (frontend type and backend DTO)

### Takeaway
`Product` / `ProductDto` already carry everything the detail panel needs: stock, reorderLevel, minStock, maxStock, costPrice, mrp, ptr, gstRate, hsnCode, unit, bagSize/bags/purchaseUnit, unitsPerPack, category, rack, manufacturer, barcode, extraBarcodes, reserved/promised and dailySales. Batches are a separate endpoint.

### Cited Findings
- The frontend `Product` interface is at frontend/src/lib/types.ts:64-150+. It includes:
  - category, unit, gstRate, hsnCode, sellingPrice, costPrice, stock, reorderLevel, dailySales
  - bagSize, purchaseUnit, weightKg, bags, promised, isLow, uncounted, outOn
  - isService, schedule, unitsPerPack, salt, manufacturer, rack, ptr
  - maxStock, minStock, maxDiscountPercent, minMarginPercent, noOffers, bonusPoints
  - mrpLots, tracksSerials, warranty, mrp, wholesalePrice/MinQty
  - barcode / extra barcodes (around line 148)
- The `Unit` union includes piece, kg, g, litre, ml, packet, pair, dozen, box, jar, bag, tonne, brass, cft, metre, sq_ft, running_ft, quintal, carton, bottle, set and strip — types.ts:7.
- The backend `ProductDto` record is at backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs:78-157. It has:
  - Stock, ReorderLevel, IsLow, Reserved, PackSize/PackUnit (catalogue pack), GstRate, HsnCode, Mrp, Barcode
  - DailySales, BagSize, Bags, Promised, PurchaseUnit, WeightKg
  - ExtraPhotos, ExtraBarcodes, BagPrice, Description
  - Salt, Manufacturer, Rack, Ptr, MaxStock, MinStock, etc.
- `frontend/src/lib/catalogue.ts` holds no Product type. It is only the CSV import model `ImportRow` (name, unit, prices, category, openingStock, reorderLevel), the starter catalogue, and `UNIT_WORDS` — catalogue.ts:3-11, 42-60.
- Batches: `GET/POST /v1/products/{productId}/batches` and `/batches/expiring` — backend/src/GroceryKhata.Api/Catalogue/Batches.cs:69-71. Batch reports are in BatchReports.cs:26-28. ProductScreen does not show batches. A grep for "batch" in ProductScreen.tsx returned nothing.
- Godowns (multi-location stock): `/v1/godowns/stock`, transfers and counts — Catalogue/Godowns.cs:127-135.

### Inferences
- "Location/rack" exists only as `rack`, which is labelled for medical shops (pharmaItem.rack). Per-godown stock is separate.

### Gaps
- I did not check whether `reserved` is in the TS type (ProductScreen uses `product.reserved`, so it likely is).

## 4. Stock history, adjust, edit, delete

### Takeaway
Yes, per-item history exists: the ItemLedger component calls `GET /v1/products/{id}/ledger`, and it is the default tab on `/p/:id`. Adjust (Goods in / Reduce), edit (Details tab) and soft-remove all exist. There is no hard delete. Merge items is a backend endpoint.

### Cited Findings
- `ItemLedger` takes a date range and a godown, and shows opening, each line with in/out/balance/by/document, then closing. It has CSV download. It calls `/v1/products/{id}/ledger?from&to&godownId` — frontend/src/components/ItemLedger.tsx:11-30. Its comment says it is what GST rule 56 asks a shop to keep.
- The backend route is `group.MapGet("/products/{id:guid}/ledger", LedgerAsync)` — backend/src/GroceryKhata.Api/Catalogue/StockLedger.cs:77. There is also `GET /products/{id}/movements` — ProductEndpoints.cs:272.
- `ItemLevels`: minimum / reorder (qty or days) / maximum, for the shop and each godown, via `/v1/products/{id}/levels` — frontend/src/components/ItemLevels.tsx:5-16.
- Product endpoints, all in ProductEndpoints.cs:
  - PUT `/{id}`: 283
  - out-today: 294
  - stop-counting-empty: 301
  - rates: 305
  - barcode(s): 395, 439, 484, 500
- Merge: `POST /api/v1/products/{id}/merge` — Catalogue/ItemMerge.cs:23. This file is new and untracked.
- Stock-level pages are linked from Items: `/stock-statement`, `/stock-health`, `/stocktake`, `/reorder`.

### Inferences
- A detail panel can embed `ItemLedger` directly as its "history" section.

### Gaps
- I did not find a UI for merging items.

## 5. Wide-screen behaviour and reusable split views

### Takeaway
A generic `ListDetail` component already exists. It is used for khata (`/c/:id`), the inbox (`/o/...`) and suppliers. The Items screen does not use it. The DataTable supports `selectedKey` row highlighting.

### Cited Findings
- `ListDetail` — frontend/src/components/ListDetail.tsx:7-22:
  - at lg: `grid-cols-[minmax(320px,380px)_minmax(0,1fr)]`
  - the list is sticky with its own scroll (`lg:max-h-[calc(100dvh-6rem)] overflow-y-auto`)
  - on phones it shows the list or the detail, never both (`hasDetail`)
  - a placeholder card shows when nothing is selected.
- Its uses:
  - Customers + CustomerScreen: App.tsx:501 (`/c/:id`) and App.tsx:727 (`/khata` with the placeholder `khataPick`)
  - Inbox/Order: App.tsx:723, 725
  - Suppliers keep the selection in state (`openId`) rather than in the route: SuppliersScreen.tsx:66-67, 103. Its wide DataTable passes `selectedKey={openId}` — SuppliersScreen.tsx:175.
- DataTable `selectedKey` highlights the row with `bg-brand-soft` — frontend/src/components/DataTable.tsx:32, 42, 124.
- Main width rules — App.tsx:494:
  - `/items`, `/khata`, `/suppliers`, `customerMatch` and `orderMatch` get `lg:max-w-6xl 2xl:max-w-[1500px]`
  - `/p/:id` falls into the default `lg:max-w-4xl xl:max-w-5xl`
  - the side nav offsets with `lg:ml-60` when the menu is open, `lg:ml-16` when collapsed.

### Inferences
- The cheapest path is the khata one: route `/p/:id` through `<ListDetail hasDetail list={<ItemsScreen selectedId=…/>} detail={<ProductScreen/>}/>`, and `/items` through `hasDetail={false}` with a placeholder. Then add productMatch to the wide-width condition at App.tsx:494. The left column (320-380px) is too narrow for the 9-column DataTable, so the list needs a compact row mode on wide screens, like the phone rows.

### Gaps
- I did not look at how CustomersScreen renders its compact list inside ListDetail.

## 6. Secondary units ("2 CTN 3 PCS")

### Takeaway
There is partial support. `bagSize` + `purchaseUnit` (bag, carton or strip) + `bags` holds sealed packs and loose quantity, and the BagCard shows "N sealed bags · X loose". Medicines show "N strips M tablets". The list's StockPill shows only the base unit. There is no generic "2 CTN 3 PCS" formatter.

### Cited Findings
- types.ts:79-88: `bagSize` is "kept in bags of this much of its unit", `purchaseUnit` is "what bagSize counts when buying (carton, strip)", and `bags` is the count of sealed bags on hand.
- BagCard computes `loose = stock − bags×bagSize` and shows `bag.sealed` / `bag.bagsOf` / `bag.loose` — ProductScreen.tsx:753-782. In DetailsForm the bag/purchase unit select and bag size inputs are at ProductScreen.tsx:459-475.
- Medicine strips: `loose.inHand` {strips, tablets} — ProductScreen.tsx:104-108.
- MoveSheet accepts a bag count and fills in qty = bags×bagSize — ProductScreen.tsx:198.
- The backend DTO also has `PackSize` / `PackUnit`, the catalogue pack size, at ProductEndpoints.cs:90-91.

### Inferences
- A "2 CTN 3 PCS" display could come from `floor(stock/bagSize) purchaseUnit + remainder unit`. Note that `bags` tracks *sealed* bags separately, which is not the same as stock/bagSize.

### Gaps
- None further checked.

## 7. i18n

### Takeaway
Item strings are spread across several namespaces in `frontend/src/i18n/enMore.ts`, with parallel `hiMore.ts`, `guMore.ts` and `guMoreA.ts`. New detail-panel labels would need adding in all three languages.

### Cited Findings
- `items2` (list columns, search, actions) — enMore.ts:564
- `items3` {total, value} and `item3` {history, details, suppliers, photo, edit, order} — enMore.ts:894-895
- `stock.*` (low, out, inStock, mrp, gst, hsn, reorderLevel, goodsIn, reduce, reasons, remove...) — enMore.ts:1223. A base `stock` block also exists in frontend/src/i18n/en.ts:180.
- `units` plurals (carton/cartons, strip/strips, pcs...) — enMore.ts:713. `bag.*` — enMore.ts:1291.

### Inferences
- Existing keys cover most labels. New ones are needed for the section headings ("Pricing & Tax", "Stock status", "Additional information"), "Stock value" per item, and "Minimum level".

### Gaps
- I did not verify that the Hindi and Gujarati files have every key.
