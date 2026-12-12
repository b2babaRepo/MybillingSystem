# Barcode scanning in Grocery Khata: code audit (working tree, 9 Nov 2026)

Sources are local files (paths relative to repo root C:\Users\Ravi Mishra\source\repos\Grocery_app). Line numbers are from the current uncommitted working tree.

## Where is scanning implemented, what API, what fallback?

### Takeaway
Camera scanning is a small `ScanSheet` component inside BillScreen that uses the browser's native `BarcodeDetector` API with `getUserMedia`. No library (no zxing/quagga/html5-qrcode). On a browser without `BarcodeDetector` (iPhone Safari, Firefox, desktop Chrome on Windows/Linux, some older Android browsers), the Scan button is simply hidden. There is no fallback decoder.

### Cited Findings
- `canScan = typeof window !== 'undefined' && 'BarcodeDetector' in window`. The Scan button renders only when `canScan` is true. — [frontend/src/screens/BillScreen.tsx:65, :387](frontend/src/screens/BillScreen.tsx)
- ScanSheet (lines 886-920) calls `navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } })` (:897). It creates `new BarcodeDetector({ formats: ['ean_13','ean_8','upc_a','upc_e','code_128'] })` (:902), polls `detector.detect(video)` every 300 ms with `setInterval` (:903-906), takes the first result, and stops the tracks on close (:913). — [BillScreen.tsx:886-920](frontend/src/screens/BillScreen.tsx)
- Any error (permission denied, no camera, insecure origin) is caught in one place and shows `barcodeBill.noCamera`. — [BillScreen.tsx:908-910](frontend/src/screens/BillScreen.tsx); text at [frontend/src/i18n/enMore.ts:698](frontend/src/i18n/enMore.ts)
- The doc comment says it works "in Chrome on Android and some others". — [BillScreen.tsx:886](frontend/src/screens/BillScreen.tsx)
- No zxing or similar decoder is imported anywhere in frontend/src. A grep for zxing/BarcodeDetector/getUserMedia found only BillScreen, plus VoiceButton.tsx:33, which uses getUserMedia for audio. — grep of frontend/src
- `frontend/src/lib/barcode.ts` only draws EAN-13 bars for printing. It does not decode anything. — [frontend/src/lib/barcode.ts:1-26](frontend/src/lib/barcode.ts)

### Inferences
- Camera scan works today only on Android Chrome (and Chromium browsers that ship BarcodeDetector), and only over a secure origin. iPhone users see no Scan button at all.
- No ZXing/WASM fallback exists, so iOS cannot scan with the camera.

### Gaps
- I did not test which browsers really expose BarcodeDetector, because running the app was out of scope.

## Which screens can scan? Does a keyboard-wedge scanner work?

### Takeaway
Only the Bill screen reads barcodes, from the camera or from a scanner that types into the box. The item (Product) screen lets you type or save a barcode and generate a shop code, but it cannot scan with the camera. The barcode words found no stocktake, supplier bill, purchase or goods-receipt screen. A USB/Bluetooth keyboard-wedge scanner is supported on purpose.

### Cited Findings
- Wedge support: `onSearch` adds the item straight away when the box value is 8 to 14 digits and matches a product (:76-80). On Enter, the code is tried with `addByBarcode`, and a digit code with no match sets `scanMiss` (:373-376). — [BillScreen.tsx:62, 75-80, 373-376](frontend/src/screens/BillScreen.tsx)
- On a keyboard desk the search box has `autoFocus={keyboardDesk}`, so it stays ready for the next scan. — [BillScreen.tsx:210, ~366](frontend/src/screens/BillScreen.tsx)
- The "2*" quantity prefix: `splitQuantity(search)` returns `pendingQty`, and `add()` uses `pendingQty ?? 1` (:256-257). With "2*" followed by a wedge scan and Enter, the onChange fast path does not fire, because the value "2*890…" is not all digits. The Enter handler then calls `addByBarcode(searchText)`, which calls `add()`, which applies qty 2. — [BillScreen.tsx:41-42, 250-257, 373-375](frontend/src/screens/BillScreen.tsx); the keys help lists `2*` at :392
- Product screen: `BarcodeRow` is a text input (maxLength 30) that saves via `PUT /v1/products/{id}/barcode`. When the item has no barcode, a button calls `POST …/barcode/new`. Service items are excluded (:261). — [frontend/src/screens/ProductScreen.tsx:261, 383-410](frontend/src/screens/ProductScreen.tsx)
- Product screen also has a "Find photo" field: you type the barcode digits to fetch an Open Food Facts photo via `/image/barcode`. — [ProductScreen.tsx:371-376](frontend/src/screens/ProductScreen.tsx)
- TagsScreen prints EAN-13 price tags as SVG bars. Items without a barcode are marked "no barcode". — [frontend/src/screens/TagsScreen.tsx:3-59](frontend/src/screens/TagsScreen.tsx)

### Inferences
- A cheap USB/Bluetooth HID scanner at a counter PC or phone should work today on every browser, iPhone included. Of all the scanning paths, it needs the least code to work.
- Barcodes cannot be saved by camera on the item page. On a phone, the owner has to type 13 digits.

### Gaps
- I did not search every screen exhaustively. A grep of Stock*/Supplier*/Purchase* screens found no barcode references.

## How are barcodes stored and matched?

### Takeaway
There is one nullable `Barcode` string per Product. Each size or colour variant is a separate Product, so each has its own code. There are no multiple barcodes per item. Uniqueness among active items is checked in the endpoint only; no DB unique index was found. Matching is exact string equality: there is no check-digit validation and no normalisation of leading zeros or UPC-A versus EAN-13.

### Cited Findings
- `public string? Barcode { get; set; }` — [backend/src/GroceryKhata.Api/Catalogue/Product.cs:120-121](backend/src/GroceryKhata.Api/Catalogue/Product.cs)
- PUT keeps only ASCII letters and digits, requires 4 to 30 characters, and rejects a code another active product already has ("Another item already has this barcode."). It saves null when the code is empty. — [backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs:261-285](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs)
- POST /barcode/new makes an in-store EAN-13 starting with "2": the highest existing code + 1, padded to 11 digits, plus `Ean13Check`. — [ProductEndpoints.cs:287-307](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs)
- A grep for "Barcode" in AppDbContext.cs found no index configuration. The column came in migration 20261106124752_ExchangesAndBarcodes. — grep of [backend/src/GroceryKhata.Api/Persistence/AppDbContext.cs](backend/src/GroceryKhata.Api/Persistence/AppDbContext.cs)
- Frontend match: whitespace is removed, the code must be at least 4 characters, then `products.find(x => x.barcode === clean)`. — [BillScreen.tsx:66-74](frontend/src/screens/BillScreen.tsx)
- The tag printer pads a 12-digit UPC to 13 digits with a leading 0 for drawing only. — [frontend/src/lib/barcode.ts:10-15](frontend/src/lib/barcode.ts)

### Inferences
- A pack saved as a 12-digit UPC-A will not match when BarcodeDetector reports it as a 13-digit EAN, or the other way round. Some scanners also add or drop the leading 0. Those scans will report "not found".
- Without a DB unique index, two concurrent saves of the same code could both succeed. The new-code generator could also race and hand out the same number twice.
- Weighed or priced in-store codes (prefix 2 with weight or price embedded) are not parsed.

### Gaps
- I did not confirm whether a per-shop query filter scopes `db.Products`. The comment says "Unique in the shop", so a global tenant filter is likely but was not verified.

## What happens when a code is not found?

### Takeaway
A red message appears: "No item has barcode {code}. Add it on the item page." There is no way to create the item from the scan, and no link to attach the code to an existing item.

### Cited Findings
- `scanMiss` is shown with `barcodeBill.notFound`. — [BillScreen.tsx:399-400](frontend/src/screens/BillScreen.tsx); [enMore.ts:698](frontend/src/i18n/enMore.ts)

### Inferences
- A useful addition would be "Create item with this barcode" or "Attach to item…", possibly pre-filled from the Open Food Facts lookup that already exists.

### Gaps
- None.

## Are there tests?

### Takeaway
There are no tests for scanning, matching or the barcode PUT/new endpoints. The only barcode test covers the Open Food Facts photo lookup.

### Cited Findings
- PhotoSourceTests checks that a barcode brings the Open Food Facts photo, and that "12ab" and an unknown code return 400. — [backend/tests/GroceryKhata.Api.Tests/PhotoSourceTests.cs:23-67](backend/tests/GroceryKhata.Api.Tests/PhotoSourceTests.cs)
- No frontend `*.test.ts` file mentions barcode, and lib/barcode.ts has no test. — grep of frontend/src

### Inferences
- The uniqueness rule, the shop-code generator and its check digit, wedge Enter handling and the "2*" plus scan path are all untested.

### Gaps
- None.

## Gaps and bugs visible in the code

### Takeaway
The camera path is minimal. It needs HTTPS, has no torch, focus or zoom control, gives no feedback on success, closes after every scan, uses one generic error for all failures, and has no iOS fallback. Matching is offline-capable because it uses the cached product list.

### Cited Findings
- Secure origin: getUserMedia and BarcodeDetector need a secure context. `http://127.0.0.1` counts as secure only on the same machine, so a phone on the LAN at http://<pc-ip>:8088 would fail and show noCamera, while the https trycloudflare tunnel works. vite.config.ts has no https setting. — [BillScreen.tsx:897](frontend/src/screens/BillScreen.tsx); grep of frontend/vite.config.ts
- No torch, focus or zoom constraints. Only `facingMode: 'environment'` is requested. — [BillScreen.tsx:897](frontend/src/screens/BillScreen.tsx)
- The same error text covers permission denied, no camera and insecure origin, with no hint on how to re-enable the permission. — [BillScreen.tsx:908-910](frontend/src/screens/BillScreen.tsx)
- One scan per opening: after a detection the sheet closes (`setScanning(false)`), so scanning ten items means tapping Scan ten times. There is no beep, vibration or debounce. — [BillScreen.tsx:399, 905](frontend/src/screens/BillScreen.tsx)
- Polling: `setInterval` every 300 ms with an async detect lets calls overlap if detect is slow. There is no requestAnimationFrame or in-flight guard. — [BillScreen.tsx:903-906](frontend/src/screens/BillScreen.tsx)
- `useEffect` depends on `onCode`, which is an inline arrow created on every render. Any re-render of BillScreen while the sheet is open restarts the camera stream. — [BillScreen.tsx:899-914, 399](frontend/src/screens/BillScreen.tsx)
- The QR format is not requested, although Indian packs mainly carry EAN-13. — [BillScreen.tsx:902](frontend/src/screens/BillScreen.tsx)
- Offline: matching runs against `useProducts(shopId)` on the client, with no network call. — [BillScreen.tsx:38, 66-68](frontend/src/screens/BillScreen.tsx)
- The onChange fast path requires 8 to 14 digits, but saved codes may be 4 to 30 alphanumeric characters. Short or alphanumeric codes (e.g. Code128 shop SKUs) still work on Enter through `addByBarcode`, but an unmatched alphanumeric code falls through to a name search instead of showing the not-found message. — [BillScreen.tsx:78, 373-379](frontend/src/screens/BillScreen.tsx); [ProductEndpoints.cs:271-274](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs)

### Inferences
- In short: yes, camera reading works today on Android Chrome over HTTPS. It does not work on iPhone or Firefox, and has no fallback there. Keyboard-wedge scanners work everywhere.
- Fixes in priority order: (1) a ZXing-wasm or `barcode-detector` polyfill for iOS, (2) continuous-scan mode with a beep and vibration, (3) a scan button on the item page to save a barcode, (4) "create item from unknown code", (5) UPC/EAN normalisation and check-digit validation, (6) a DB unique index on (ShopId, Barcode), (7) torch toggle and permission help text, (8) tests.

### Gaps
- Nothing was run, so the camera behaviour on real devices and the trycloudflare HTTPS path are unverified.
