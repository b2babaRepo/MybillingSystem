# Camera barcode scanning in a PWA and sales-insight reports in Indian billing apps (researched 2026-11-09)

## BarcodeDetector browser support and fallback libraries

### Takeaway
Use native BarcodeDetector where it exists (Chrome on Android, desktop Chrome on macOS and ChromeOS). Detect it with `"BarcodeDetector" in window` and fall back to a ZXing-C++ WebAssembly build such as the `barcode-detector` npm polyfill/ponyfill on iOS (all browsers there use WebKit) and on Windows Chrome. html5-qrcode and the zxing-js stack have stopped active development.

### Cited Findings
- caniuse lists Chrome on Android as supporting BarcodeDetector from version 83. iOS Safari is listed as not supported; MDN-derived data shows it disabled by default (behind a flag) from 17.0 onwards — [caniuse](https://caniuse.com/mdn-api_barcodedetector)
- MDN compat data marks desktop Chrome support as partial, limited to ChromeOS and macOS, so Windows is excluded. Chromium's intent-to-ship thread noted that Windows has no suitable platform barcode API — [Chromium BCD JSON](https://chromium.googlesource.com/external/github.com/mdn/browser-compat-data/+/HEAD/api/BarcodeDetector.json); [blink-dev Intent to Ship](https://groups.google.com/a/chromium.org/g/blink-dev/c/j-PLtssE5fo/m/budv_U6fCwAJ)
- Chrome's Shape Detection docs cover the API and `getSupportedFormats()`. On Android, the supported formats depend on the device, so the app should query them at runtime — [developer.chrome.com](https://developer.chrome.com/docs/capabilities/shape-detection?hl=en)
- A developer write-up confirms that no iOS browser has BarcodeDetector, because all of them run on WebKit — [eringen substack](https://eringen.substack.com/p/barcode-scanning-on-ios-the-missing)
- The `barcode-detector` npm package (formerly `@sec-ant/barcode-detector`; latest version seen is 3.2.0) implements the BarcodeDetector API on top of ZXing-C++ WebAssembly (zxing-wasm). It has `/ponyfill` and `/polyfill` subpaths. By default it fetches the .wasm file from jsDelivr, and `prepareZXingModule` lets the app self-host it, which matters for an offline PWA. Version 3.0.0 renamed the subpaths and moved to zxing-wasm v2 — [npm](https://npmjs.com/package/barcode-detector); [jsDelivr package.json](https://cdn.jsdelivr.net/npm/barcode-detector@3.2.0/package.json); [GitHub](https://www.Github.com/Sec-ant/barcode-detector)
- html5-qrcode is in maintenance mode, with no releases since April 2023. It is built on zxing-js. In its own experimental test (one MacBook, so indicative only), the native decoder took about 10 ms against about 21 ms for ZXing — [GitHub html5-qrcode](https://WWW.GITHUB.COM/mebjas/html5-qrcode); [experimental.md](https://www.github.com/mebjas/html5-qrcode/blob/master/experimental.md); [Scanbot blog (vendor)](https://scanbot.io/blog/popular-open-source-javascript-barcode-scanners/)
- A benchmark by STRICH, a commercial vendor and so biased, on shipping labels: ZXing-JS read 2 of 3 codes on a clean label and 1 of 3 on a degraded one. It missed a fine Code 128 and does not let the app change camera resolution. Quagga2, which reads 1D codes only, read 3 of 3 codes in 0.7 s at HD resolution but made one misread, and read 0 of 3 on the degraded label. ZXing-JS is "looking for new maintainers" — [strich.io comparison](https://strich.io/comparison-with-oss.html)
- Paid SDKs include Scanbot (acquired by Apryse), Dynamsoft and STRICH. Scanbot publishes comparison pages against html5-qrcode and ZXing — [Scanbot vs html5-qrcode](https://scanbot.io/scanbot-barcode-scanner-sdk-vs-html5-qrcode-scanner); [Scanbot vs ZXing](https://scanbot.io/scanbot-barcode-scanner-sdk-vs-zxing/)

### Inferences
- The recommended stack is native BarcodeDetector first and the `barcode-detector` ponyfill (zxing-wasm) as fallback. Self-host and precache the .wasm file in the service worker. The polyfill exposes the same API as the native detector, so the app needs only one code path.
- Restrict the formats to ean_13, ean_8, upc_a, upc_e, code_128 and qr_code. Fewer formats means faster decoding on 2–3 GB RAM phones. Decode a centre region of interest, roughly 720p, at about 5–10 fps rather than every frame.
- QuaggaJS and Quagga2 are a poor fit because of misreads on 1D codes. html5-qrcode is not recommended for new work.

### Gaps
- No independent benchmark of zxing-wasm or native detection on low-end Android phones sold in India was found.
- The exact wasm file size was not verified here. From memory it is roughly 1 MB or more uncompressed; measure it in the build.
- Licences were not confirmed in sources: from memory, ZXing variants are Apache-2.0, the barcode-detector package is MIT, and html5-qrcode is Apache-2.0.

## Practical camera issues (HTTPS, permission, torch, continuous scanning, labels)

### Takeaway
getUserMedia needs a secure origin. Torch works on Android Chrome through `applyConstraints({advanced:[{torch:true}]})`. iOS Safari gained torch support in late 2023 but has had bugs. Continuous billing scans need debounce logic and feedback, which the app has to build.

### Cited Findings
- Torch through `applyConstraints` with `advanced:[{torch}]` works on Android Chrome. It fails silently on devices without a torch — [W3C list 2019 (older)](https://lists.w3.org/Archives/Public/public-webrtc-logs/2019Jan/0051.html)
- WebKit bug 243075: the torch constraint was originally ignored on iOS. It was reported working on iOS 17.5.1, and an Apple engineer said support had landed in late 2023 — [WebKit Bugzilla 243075](https://bugs.webkit.org/show_bug.cgi?id=243075)
- On iOS 18, `getSettings()` returned a stale torch value. A fix was committed in December 2024 — [WebKit Bugzilla 280970](https://bugs.webkit.org/show_bug.cgi?id=280970)
- India's GS1 prefix is 890, and GS1 India is the only body that issues 890-prefix numbers. Allotment takes about 7–10 working days — [GS1 India blog](https://www.gs1india.org/blog/ean-13-the-barcode-number/)
- Fees from a third-party consultancy, not verified: ₹10,000–25,000 one-time and ₹4,000–25,000 a year depending on turnover. One guide mentions an MSME reimbursement of up to 80% — [IncorpX](https://www.incorpx.io/blog/barcode-registration-india-process-cost); [StartupFlora](https://startupflora.com/blog/barcode-for-cosmetic-products)
- Vyapar markets barcode billing with a phone camera, a Bluetooth handheld scanner or a USB scanner, along with barcode generation and printing — [Vyapar barcode](https://vyaparapp.in/free/inventory-management-software/barcode); [Vyapar barcode billing](https://api1.vyaparapp.in/free/barcode-billing-software)

### Inferences
- The app needs HTTPS in production; localhost counts as secure in development. Ask for camera permission only when the user taps "Scan", and show recovery instructions if it is denied.
- Feature-check torch with `track.getCapabilities().torch` and hide the button where it is unsupported.
- For continuous scanning, keep the camera open, ignore the same code for about 1.5–2 s, and beep with WebAudio. `navigator.vibrate` works on Android but not iOS. Optionally require two identical consecutive reads to cut misreads on damaged EAN codes. The EAN check digit is validated by the decoders.
- An 890 prefix only means the barcode was issued through GS1 India, not that the product is made in India. Many FMCG packs in Indian shops carry foreign prefixes too.
- Loose items such as dal, rice and vegetables need quick-pick tiles or a search. Clothes and hardware shops need their own internal codes (Code 128, or EAN-13 in the 200–299 in-store range) printed on thermal labels.

### Gaps
- No Indian source on how often packs are damaged or hard to scan was found.
- The 20–29 in-store range is GS1 general knowledge and is not cited here.

## Keyboard-wedge USB/Bluetooth scanners

### Takeaway
Hardware scanners in India cost about ₹2,000 for a wired 1D model and ₹3,000–10,000 for a 2D Bluetooth model. They act as a keyboard: the code arrives as fast keystrokes followed by Enter.

### Cited Findings
- TVS-E lists 1D wired USB scanners at about ₹1,989–4,250 — [TVS-E store](https://store.tvs-e.in/collections/all)
- Flipkart lists a budget 2D wireless scanner at about ₹2,041–4,100 — [Flipkart AVIER](https://www.flipkart.com/avier-wireless-2d-barcode-scanner-reader-wired-qr-code-support-win-mac-connection-bar-scanners-camera/p/itmb9c69bcc8f034)
- The TVS BS-I201 S, a 2D Bluetooth scanner, lists at ₹8,995. Techjockey lists Honeywell 2D wireless scanners from ₹9,900, and IndiaMART B2B listings start around ₹3,300 — [GlobalLinker](https://www.globallinker.com/products/tvse-bs-i201s-bt-2d-wl-barcode-scanner-7697549); [Techjockey](https://www.techjockey.com/category/barcode-scanner); [IndiaMART](https://m.indiamart.com/impcat/barcode-scanners.html)
- Vyapar supports both Bluetooth and USB scanners — [Vyapar](https://vyaparapp.in/free/inventory-management-software/barcode)

### Inferences
- Support wedge scanners with a global keydown listener that buffers characters arriving less than about 30 ms apart and ends on Enter. This works without any focused field. Bluetooth HID scanners pair with Android phones as a keyboard, which may hide the on-screen keyboard.

### Gaps
- Prices are listing snapshots, and several items were sold out.

## Barcode and report features in Indian billing apps

### Takeaway
The main apps all market fast- and slow-moving item reports, item-wise sales and profit, and low-stock alerts. Marg and Zoho offer dead-stock and ageing analysis. A scheduled WhatsApp daily or weekly summary for the owner, customer buying-pattern reports, and festival comparisons were not found as documented features. That is a possible differentiator.

### Cited Findings
- Vyapar markets fast- and slow-moving stock analysis, item-wise profit and loss, and low-stock alerts. One of its pages says barcode scanning on Android does not need the premium plan — [Vyapar inventory](https://vyaparapp.in/inventory-management-software); [Vyapar barcode](https://vyaparapp.in/free/inventory-management-software/barcode); [Vyapar blog on barcode billing](https://vyaparapp.in/blog/is-barcode-billing-worth-it-for-your-shop/)
- myBillBook's free tier lists up to 15 invoices a month and basic inventory with item-wise reports. Its product pages mention stock summary, low-stock and item sales reports and "know your best-selling item". Barcode scanning is advertised, but the free-plan page does not list it — [myBillBook free](https://mybillbook.in/free/); [myBillBook barcode](https://mybillbook.in/s/billing-software-with-barcode/)
- myBillBook shares bills as PDFs over WhatsApp or SMS and has a daily sales recording flow — [myBillBook help](https://mybillbook.featurebase.app/en/help/articles/4059064-how-to-record-your-daily-sales-seamlessly-on-mybillbook)
- Marg ERP's Stock Analysis report classifies items as fast-moving, slow-moving, dump or near-expiry, which is useful for pharmacies. An item sold on only one day counts as slow-moving. A Return Stock Movement view helps plan returns to distributors — [Marg Care](https://care.margcompusoft.com/margerp/stock-analysis/186267/1/how-to-view-stock-analysis-in-marg-erp-software)
- Zoho Inventory suggests its Inventory Aging Summary (0–30, 31–60 and 60+ day buckets) and ABC classification for slow-moving stock. Its POS retail analytics include sales by customer and by item — [Zoho KB](https://www.zoho.com/us/inventory/kb/reports/slow-moving-stock.md); [Zoho POS analytics](https://www.zoho.com/en-ae/pos/features/retail-analytics.html)
- Swipe has published guidance on dead-stock and slow-moving reports for retailers — [Swipe blog](https://getswipe.in/blog/collections/dead-stock-and-slow-moving-inventory-report-for-retailers)
- Khatabook's Cashbook app gives a daily summary of transactions and cash in hand. No WhatsApp delivery or top-customer report was found — [Apptopia Khatabook Cashbook](https://apptopia.com/google-play/app/com.khatabook.cashbook/about)

### Inferences
- The baseline to match: sales by day, week and month; item-wise sales and profit; best sellers; fast- and slow-moving and dead stock (no sale in N days, in ageing buckets); low stock.
- Possible differentiators: a WhatsApp weekly summary for the owner; customer-wise buying patterns (top customers, lapsed regulars, usual items); and comparing this festival or month with the same period last year.

### Gaps
- GimBooks, Petpooja Retail and OkCredit report features were not researched because of the tool budget.
- Free-versus-paid placement for each report is mostly unconfirmed.

## Reports shopkeepers actually value

### Takeaway
No survey or systematic analysis of Play Store reviews was found. The evidence is limited to vendor positioning.

### Cited Findings
- Vendors consistently promote best-selling items for timely restocking, low-stock alerts and the profit on each item — [myBillBook](https://mybillbook.in/s/billing-software-with-barcode/); [Vyapar](https://vyaparapp.in/inventory-management-software)

### Inferences
- Shopkeepers most likely want short, actionable answers: what to reorder, what is not selling, and which customer has stopped coming. Full analytics dashboards are probably less useful. This is an inference, not survey-backed.

### Gaps
- No Indian shopkeeper survey or Play Store review mining was found. A manual review scan is still needed.
