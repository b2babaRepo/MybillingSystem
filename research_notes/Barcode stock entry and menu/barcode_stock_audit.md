# Barcode reading and saving in Grocery Khata stock flows (audit, working tree 9 Nov 2026)

Paths relative to repo root. FE = frontend/src, BE = backend/src/GroceryKhata.Api. "Source" = file:line in the repo (no URLs; this is a code audit).

## What the new barcode pieces do

### Takeaway
Camera scanning (ScanSheet) and unknown-code handling (UnknownBarcode) exist, but only BillScreen and ProductScreen's BarcodeRow use them. Handheld-scanner support exists only in the BillScreen search box.

### Cited Findings
- `lib/barcode.ts`: `normBarcode` keeps only letters and digits and adds a leading 0 to a 12-digit UPC-A. `cameraPossible()` is true when `navigator.mediaDevices.getUserMedia` exists. The same file has the EAN-13 drawing helpers used by TagsScreen. Source: FE/lib/barcode.ts (near the end of the file).
- `components/ScanSheet.tsx`: uses the native `BarcodeDetector` and falls back to the `zxing-wasm` reader (lines 13-24). Props are `onCode(code) => boolean|void`, `onClose`, `continuous` (line 48). In single mode it stops after the first read (line 96). It beeps for known/unknown codes (`signal`, line 28), has a torch toggle (line 106) and a "Done" button in continuous mode (line 128).
- `components/UnknownBarcode.tsx` (lines 15-84): props are `{shopId, code, products, onItem, onClose}`.
  - "Attach" (lines 32-42) uses ItemPicker over items with no barcode, then calls `PUT /v1/products/{id}/barcode`.
  - "New item" (lines 44-54) calls `addProduct(...)` offline-first with name, price, `unit:'piece'` and `barcode: code`. It does NOT take opening stock, cost or category: it passes `openingStock:null`.
- BillScreen:
  - `addByBarcode` (lines 70-78) matches the normalised code against the in-memory `products` and adds 1 to the cart.
  - `onSearch` (lines 80-84) auto-adds when the box holds 8-14 digits that match an item.
  - The Enter handler (lines 398-409) runs addByBarcode. A miss on an 8-14 digit code opens UnknownBarcode. This is the keyboard-wedge (handheld) path.
  - The Scan button (line 416) is shown when `cameraPossible()`. It opens a continuous ScanSheet (line 431); a miss goes to UnknownBarcode, and the item it returns is added to the cart (lines 434-436).
  - Selling deducts stock through the sale itself, not through a stock-in.
  - Line 961 is a leftover doc comment ("The phone camera reading a barcode…") with no code under it, at the end of the file.
- ProductScreen `BarcodeRow` (lines 386-420, rendered at 264 for non-service items):
  - It has a text input (line 408) and a Scan button when `cameraPossible()` (line 409).
  - Save (line 410) calls `PUT /barcode`. "Make shop code" (line 413) calls `POST /barcode/new` and appears only when the item has no barcode.
  - A single-mode ScanSheet saves straight away (line 420).
  - A handheld scanner works only as plain typing into the input. Enter does not save; there is no onKeyDown.
- ProductScreen PhotoCard (lines 374-377) has a separate digits-only barcode input for "find photo by barcode". It calls `POST /v1/products/{id}/image/barcode`, and the backend saves that barcode onto the product (BE/Catalogue/PhotoSources.cs:128). This is a second save path.
- TagsScreen prints EAN-13 bars from `p.barcode` (FE/screens/TagsScreen.tsx:3, 42, 59).

### Inferences
- Barcodes are looked up only on the client, against the loaded product list. That is also why scan-to-bill works offline.

### Gaps
- I did not read the full ScanSheet body for permission and https error messages.

## Screen-by-screen coverage (add / receive / stocktake / edit)

### Takeaway
No stock-in, receiving, stocktake or add-item flow reads barcodes, by camera or by handheld scanner. Two places save a barcode on an item: ProductScreen BarcodeRow (and PhotoCard), and new items created from UnknownBarcode on the bill screen.

### Cited Findings
- **ItemsScreen AddProductSheet** (FE/screens/ItemsScreen.tsx:272-345): `addProduct` (line 288) sends name, price, opening stock (line 294) and so on. It has **no barcode field and no scan**, even though `addProduct` accepts `barcode` (FE/lib/data.ts:225-226).
- **ItemsScreen search** (lines 85-91): a plain filter by name. A scanned code is not matched against `barcode`.
- **ReceiveSizesSheet** ("styles receive", size-wise stock in; lines 349-382): one quantity input per size. No barcode or scan.
- **ProductScreen MoveSheet** ("+ Stock in" / adjustment; lines 91 and 96-150): the item is already open, so a scan is only useful to confirm the item. There is no scan; it posts to `/v1/stock-movements`.
- **StocktakeScreen** (FE/screens/StocktakeScreen.tsx:40-60): a list of every counted item, each with a "counted" input, posted to `/v1/stocktakes` (line 26). There is no scan-to-find-row and no count-by-scanning (+1 per scan).
- **SuppliersScreen supplier bill rows** (lines 353-372): each row uses `ItemPicker` (line 361). ItemPicker matches **by name only** (`p.name.toLowerCase().includes(query)`, FE/components/ItemPicker.tsx:18), and its props are `Pick<Product,'id'|'name'>`. No barcode matching and no scan. The bill-photo reader at line 332 is OCR of the bill, not barcodes.
- **SupplierOrders**: `PickRows`/ItemPicker (lines 23-35) is used by the orders and goods-receipt flows (`OrdersPanel` line 52, `ReceiptsPanel` line 192). `ReturnsPanel` (line 128) has no barcode either.
- **PickItemsScreen** (master list; line 202) has a name search only.
- **MedicineStockScreen** Receive (batch receive, line 45) has no barcode.
- **Items CSV import**: the ImportScreen example columns are "Item name, piece, 100, 80, Category, 10, 2" (FE/screens/ImportScreen.tsx:31). The backend `ImportRow` (BE/Catalogue/ProductEndpoints.cs:100-104) has **no Barcode** field.
- Grep: barcode appears only in BillScreen, ProductScreen and TagsScreen among the screens (plus ScanSheet, UnknownBarcode, lib/barcode, data.ts, types.ts and i18n).

### Inferences
- Summary matrix (camera / handheld / saves barcode):
  - Add item (Items sheet): no / no / no.
  - New item from a bill scan: yes / yes / yes (no opening stock).
  - Edit item (BarcodeRow): yes / typing only, no Enter-to-save / yes.
  - Stock in (MoveSheet): no / no / n.a.
  - Size receive: no / no / no.
  - Supplier bill / goods receipt / PO / return: no / no / no.
  - Stocktake: no / no / no.
  - CSV import and master pick: no / no / no.

### Gaps
- I did not verify whether `PUT /products/{id}` (ProductUpdate also has `Barcode`, BE/Catalogue/ProductEndpoints.cs:65) applies the barcode, or whether DetailsForm sends it.

## Backend support

### Takeaway
The backend saves and validates barcodes on create and through a dedicated PUT, and enforces one active item per barcode per shop. It has no lookup-by-barcode endpoint, its product search does not match barcodes, and stock endpoints work by productId only.

### Cited Findings
- `ProductRequest.Barcode` (BE/Catalogue/ProductEndpoints.cs:32). On create, StockService normalises the code and checks length 4-30 and the check digit (StockService.cs:89-93), rejects a duplicate active barcode (95-97), and saves it (116). The DTO exposes Barcode (StockService.cs:525).
- `PUT /products/{id}/barcode` (ProductEndpoints.cs:264-299): Normalize, length check (275), `CheckDigitOk` (278), duplicate check (283) plus a unique-violation catch (296). An empty value clears the barcode (288).
- `POST /products/{id}/barcode/new` (304-325): makes an in-store EAN-13 starting with 2, under an advisory lock.
- `Barcodes.Normalize` / `CheckDigitOk` (BE/Catalogue/Barcodes.cs:11, 21). They mirror the frontend `normBarcode`.
- Unique filtered index `(ShopId, Barcode) WHERE barcode IS NOT NULL AND is_active` (BE/Persistence/AppDbContext.cs:522-523).
- `PhotoSources.CleanBarcode` accepts only 8/12/13/14 digits (PhotoSources.cs:95-96). That is stricter than Normalize (4-30 alphanumeric).
- **No GET-by-barcode endpoint.** The product routes are at ProductEndpoints.cs:133-339, and `GET /products?search=` matches only on name (`ILike(p.Name…)`, StockService.cs:21-23).
- Stock movement: `StockMovementRequest(Id, ProductId, Kind, Quantity, Reason, CostPrice, Note)` (ProductEndpoints.cs:79), posted to `/stock-movements` (330). `StocktakeRequest(Id, Counts)` (94), posted to `/stocktakes` (339). Batches: `POST /products/{id}/batches` (Batches.cs:63). None of these take a barcode.
- No barcode references in Ledger/GoodsReceipts.cs, PurchaseOrders.cs or Suppliers.cs (grep returned nothing).

### Inferences
- Since every stock endpoint is keyed by productId, barcode-driven stock-in can be done entirely on the client (resolve code to product) with no backend change. Only CSV import (adding Barcode to ImportRow) and an optional barcode search need backend work.

### Gaps
- None material.

## Reusable "scan box" pattern

### Takeaway
There is no shared component. The pattern exists only inline in BillScreen (search input + Enter handler + Scan button + ScanSheet + UnknownBarcode), and BarcodeRow re-implements part of it.

### Cited Findings
- BillScreen inline pattern: FE/screens/BillScreen.tsx:65-84, 398-436.
- BarcodeRow re-implements the Scan button + single ScanSheet: FE/screens/ProductScreen.tsx:407-420.
- ItemPicker, used by supplier bill, orders, receipts and UnknownBarcode, is name-only: FE/components/ItemPicker.tsx:9-31.

### Inferences
A single `ScanBox` / barcode-aware ItemPicker would need:
1. **Input:** a text input that detects a keyboard-wedge scan (Enter after 4-30 characters, or an all-digit 8-14 value), with an optional autoFocus for desk use.
2. **Camera:** a Scan button shown when `cameraPossible()`, opening ScanSheet in single or `continuous` mode.
3. **Lookup:** match with `normBarcode` against `products` (or a prebuilt Map). ItemPicker's props need to widen to include `barcode`.
4. **Callback:** `onItem(product)` for a hit.
5. **Miss:** call an `onMiss` that defaults to UnknownBarcode. UnknownBarcode should also accept extra new-item fields per context (opening stock or received quantity, cost) so that a new item can be created and stocked in one step.
6. **Return value:** the hit/miss boolean, so ScanSheet beeps correctly.
7. **Per-screen action on a hit:**
   - stocktake: scroll to and focus the row, or +1 to the count;
   - supplier bill / goods receipt: add or increment a row;
   - size receive: increment that size;
   - add-item sheet: fill a barcode field after a duplicate check.
8. **Validation:** a local check for duplicates and the check digit before saving, since the server rejects bad check digits (CheckDigitOk).

### Gaps
- How ScanSheet handles a camera permission denial was not reviewed.
