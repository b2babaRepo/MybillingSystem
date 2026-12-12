# Grocery Khata leadership on thermal printing, PDF bill sharing and GST filing output

Evidence labels used in these notes. **[PRIMARY]** means I read the text of an official document or an official copy. **[PRIMARY-COPY]** means an official text as held on a state tax site or a compiled copy. **[SECONDARY]** means a vendor, blog, or tax commentary. **[REPO]** means I read the code on branch `feature/phase1-walking-skeleton`; nothing was run. **[UNCONFIRMED]** means no primary source was found. The live gst.gov.in, services.gst.gov.in and einvoice portals render through scripts and returned empty pages to my tools, so advisories were read through PDF copies on mahagst.gov.in and tutorial.gst.gov.in. Everything tax-related needs a CA sign-off before release. Date of research: 7 November 2026.

## What does our actual stack allow?

### Takeaway
Grocery Khata is a pure web PWA with no Android or iOS wrapper, no PDF library, no thermal layout and no device access, so every print route must start from the browser or add a shell. The bill print page also needs the server, so an unsynced bill cannot be printed today, which is the biggest hidden blocker for counter printing.

### Cited Findings
- **[REPO]** Frontend is React 19, Vite 8, Tailwind 4, `vite-plugin-pwa`, TanStack Query, `idb`, `qrcode`, i18next (`frontend/package.json`). The manifest is `display: standalone`, `lang: hi`, with the shell cached by Workbox (`frontend/vite.config.ts`). No `android/` or `ios/` folder and no Capacitor or TWA config exist.
- **[REPO]** Printing is `window.print()` on an A4-style page (`max-w-2xl`), auto-fired from a `gk-autoprint` session flag (`frontend/src/screens/PrintScreen.tsx:28-37`). A search of `frontend/src` found no `@page`, no 58mm or 80mm layout, no `navigator.bluetooth`, `navigator.usb`, `navigator.serial`, ESC/POS or RawBT code.
- **[REPO]** `BillPrint` loads the bill from `/v1/bills/{id}`, and a 404 shows `print.notSynced` (`PrintScreen.tsx:49-56, 159`). Offline bills therefore cannot print until they sync. Bill numbers come from a server-side gap-free counter according to the earlier review (`reports/GST filing review of Grocery Khata.md`), so an offline bill has no final number at the counter. I did not trace the offline sync path.
- **[REPO]** Share is a text-only `wa.me` link (`PrintScreen.tsx:38`, `frontend/src/lib/format.ts`). File sharing via `navigator.canShare({files})` exists only on `GstExportScreen.tsx:32-33`.
- **[REPO]** The backend is .NET 10 with EF Core, Npgsql, ImageSharp and Anthropic packages only, so there is no PDF library (`backend/src/GroceryKhata.Api/*.csproj`). Hosting is nginx plus a systemd service (`deploy/`).
- **[REPO]** The font is Mukta with a Noto Sans Devanagari fallback, fetched from Google Fonts and cached at runtime, not bundled (`frontend/src/index.css:5`, `vite.config.ts`).
- **[REPO]** Reusable assets: a QR library already used on the bill screen (`BillScreen.tsx:615`), `upiLink`-style builder and pay page (`frontend/src/lib/reports.ts:96-109`), `Shop.UpiId`, `Shop.Address`, `Shop.State`, and a public khata link with create and reset endpoints (`Ledger/KhataViewEndpoints.cs:26-31`) that is a ready pattern for a public bill link. A code comment records that WhatsApp does not open `upi://` links, so payment goes through the shop's pay page (`reports.ts:109`).
- **[REPO]** Tax is now stored per bill line, with `PlaceOfSupply`, `BuyerGstin`, `BillOfSupply` and cancellation, plus credit notes and Tally XML (`Ledger/GstExport.cs`). Earlier reports describing no stored tax are out of date on this point.

### Inferences
- The first engineering step for thermal is not a driver. It is a **local receipt model**: a bill must render from IndexedDB data on the device so it prints with no network. Number assignment while offline needs a decision, for example a per-device series, because Rule 46(b) requires a consecutive serial unique for the financial year.
- The browser's text engine is our free Indic shaper. Drawing a receipt to a `<canvas>` gets correct Devanagari, Tamil and Bengali shaping without any shaping library, and the same bitmap can feed a printer or a shared image.

### Gaps
- How offline bills get numbers, and whether a printed offline bill number could differ from the synced one, was not traced in code.

## Which printers do Indian shops really use, and what is the best route to them?

### Takeaway
Target cheap 58mm and 80mm Bluetooth plus USB ESC/POS printers, and send every receipt as a raster image so Hindi and regional scripts always work. The best route is a staged one: Web Serial plus Web Bluetooth from Chrome on Android now, a RawBT handoff as fallback, a Trusted Web Activity for Play Store presence, a small .NET Windows agent for desktop counters, and a native Capacitor shell only if field tests show the web route fails.

### Cited Findings

**Printers and prices (all seller listings; no market-share data found)**

| Class | Model | Listed price | Note | Source |
|---|---|---|---|---|
| 58mm portable | Vyapar VYPRTP2002 | 2,499 (currency not stated) | Bluetooth + USB per table; no cutter | [Vyapar](https://vyaparapp.in/hardware/thermal-printer) |
| 58mm portable | Biznext generic | ₹2,499 | BT + USB, 6-month warranty | [Biznext](https://biznext.in/product/bluetooth-thermal-printer.php) |
| 58mm | Generic IndiaMART listings | ₹3,000-4,600 | BT, some USB/RS232 | [Saxena](https://m.indiamart.com/saxenatechnologies/thermal-printer.html); [Aadharshila](https://m.indiamart.com/appliedelectromagnetics/thermal-receipt-printer.html) |
| 80mm | Vyapar VYPRTP3001 | 4,799 (currency not stated) | BT + USB, auto cutter | [Vyapar](https://vyaparapp.in/hardware/thermal-printer) |
| Portable | Rugtek RP76 | ₹6,499 (July 2026 table) | One source only; variant unclear | [Bajaj Finserv](https://www.bajajfinserv.in/rugtek-thermal-printer) |
| 80mm desktop | TVS RP 3160 Gold | ₹10,499 official, ₹9,859 retailer | 203 DPI, 160 mm/s, cash drawer port | [TVS store](https://store.tvs-e.in/products/rp3160-gold-thermal-receipt-printer); [MD Computers](https://mdcomputers.in/tvs-rp3160-gold-thermal.html) |

- Flipkart lists Hoin, F2C, Shreyans, PosBox and PeriPeri 58mm and 80mm models, and regional-language support varies by model: a seller says Mentation supports regional languages only on MT580M, not MT580P ([Flipkart](https://www.flipkart.com/mentation-mt580p-thermal-printer/p/itmce93ffc69c35d)). **[SECONDARY]**

**Browser device APIs**
- Web Bluetooth is experimental, not Baseline, secure-context only, and needs a user gesture ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API)). It exposes BLE only, not classic RFCOMM, is limited to Chromium, and needs a known GATT write service ([pub.dev plugin docs](https://pub.dev/packages/thermal_printer_flutter)). **[SECONDARY on the BLE point]**
- Chrome shipped Web Serial over Bluetooth RFCOMM on Android. The intent to ship estimated Chrome 137, enabled for all users. WebView is excluded with no active plan, WebKit is negative, and `connected` state events are not fully supported ([blink-dev](https://groups.google.com/a/chromium.org/g/blink-dev/c/BqUGCcurReE/m/XbuAYkRxEQAJ)). A search summary puts the actual stable release at Chrome 138, June 2025; I did not verify that milestone ([devicebase](https://devicebase.net/en/google-google-chrome/updates/web-serial-over-bluetooth-on-android/71h)). This matters because classic Bluetooth SPP is the mode typical of cheap printers, though I found no survey of how many also speak BLE.
- Wired Web Serial on Android was announced separately for 2026, with Android 17 mentioned, and returns empty lists on devices without wired ports ([blink-dev](https://groups.google.com/a/chromium.org/g/blink-dev/c/HBJ-uYFvkpM); [Notebookcheck on Chrome 148 Beta](https://www.notebookcheck.net/Chrome-148-Beta-for-Android-adds-Web-Serial-SharedWorker-support.1269721.0.html)).
- WebUSB is secure-context only ([Chrome docs](https://developer.chrome.com/docs/capabilities/usb)). On Windows it fails with "Access denied" because the printer driver owns the device. Zadig can swap in WinUSB, but the printer then leaves Windows' printer list and the fix must be repeated per machine, and a Zebra developer called it not viable for customers ([Stack Overflow mirror](https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/questions/47143148/webusb-access-denied-trying-to-open-printer-on-windows); [Zebra forum](https://developer.zebra.com/content/domexception-failed-execute-open-usbdevice-access-denied)). **[SECONDARY]**
- iOS: Safari has no Web Bluetooth ([pub.dev](https://pub.dev/packages/thermal_printer_flutter)), and WebKit is negative on Web Serial ([blink-dev](https://groups.google.com/a/chromium.org/g/blink-dev/c/BqUGCcurReE/m/XbuAYkRxEQAJ)). An iPhone needs a native app or a share route.

**Bridges and wrappers**
- RawBT is an Android print service reachable through the system print menu and share menus, connecting over Bluetooth, USB where hardware allows, and network port 9100, with `GS v 0` and `ESC *` raster modes. A paid licence removes a notice printed on receipts, reported at $1 a month by one listing ([AlternativeTo](https://alternativeto.net/software/rawbt-thermal-esc-pos-printer-driver/about); [APKMirror 7.0.0](https://apkmirror.com/apk/402d/rawbt-print-service/rawbt-print-service-7-0-0-release)). The developer's repos include an API, a WebSocket server and React Native bindings ([GitHub 402d](https://github.com/402d)). **[SECONDARY]**
- A TWA is a special Chrome Custom Tab with access to Chrome features, whereas WebView may leave out APIs such as Web Bluetooth. If Chrome is out of date, a Custom Tab with a URL bar can be substituted ([web.dev](https://web.dev/articles/web-on-android?hl=zh-CN); [Chromium blog](https://blog.chromium.org/search/label/pwa?hl=es)). Whether Web Bluetooth and Web Serial behave the same inside a TWA was not directly confirmed.
- Capacitor runs in a WebView, so it needs a native plugin. Options are thin: `@azarudeen-ahamed/neo-pms-printer` claims classic SPP, BLE, USB OTG, network and `printRaw`, but has about 294 downloads; `capacitor-bluetooth-thermal-printer` is tied to the Datecs SDK ([pkgstats](https://www.pkgstats.com/pkg:@azarudeen-ahamed/neo-pms-printer); [pkgstats](https://www.pkgstats.com/pkg:capacitor-bluetooth-thermal-printer)). **[SECONDARY]**

**ESC/POS and scripts**
- Printers print from firmware character tables, one at a time, mostly Latin from the factory, so Devanagari is not available as text ([WCPOS docs](https://docs.wcpos.com/hardware/printers/non-latin-receipts)). Hindi and most non-Latin scripts must travel as a bitmap ([thermal_unicode_print](https://pub.dev/packages/thermal_unicode_print)). Changing a printer to UTF-8 did not fix garbling in one report ([Odoo forum](https://www.odoo.com/forum/help-1/how-to-fix-garbled-text-on-receipts-282053)). RawBT describes `GS v 0` as supported by most printers ([AlternativeTo](https://alternativeto.net/software/rawbt-thermal-esc-pos-printer-driver/about)). **[SECONDARY]**

**Windows desktop**
- QZ Tray is LGPL, but the shipped binaries restrict silent printing until a certificate is bought. Premium Support is listed at $599 for one year, and a company-branded build at $2,999 ([buy.qz.io](https://buy.qz.io/Premium-Support-_p_13.html); [QZ licensing](https://qz.io/docs/licensing); [branded](https://buy.qz.io/Company-Branded-Premium-Support_p_19.html)). A question about multi-tenant SaaS licensing went unanswered in the group ([qz-print](https://groups.google.com/g/qz-print/c/R1WYSkp3TTk)).
- Since Chrome 142, a public site calling a local or loopback address triggers a Local Network Access permission prompt. Permission is limited to secure contexts, and some mixed-content exemptions apply ([Chrome blog](https://developer.chrome.com/blog/local-network-access); [UIC IT](https://help.uillinois.edu/TDClient/37/uic/KB/ArticleDet?ID=2993)). A local agent therefore needs a one-time browser permission.

**Rivals**
- Vyapar supports 2, 3 and 4-inch thermal plus A4/A5, over USB, Bluetooth and Wi-Fi, keeps separate themes for thermal, and sells its own printers. Its FAQ includes "My thermal printer is cutting off text" ([Vyapar guide](https://vyaparapp.in/guides/how-to-connect-my-printer-with-vyapar); [customise guide](https://vyaparapp.in/guides/how-to-customize-your-invoice-in-vyapar)).
- myBillBook tells users to update the app for printer compatibility and use the right paper size ([myBillBook](https://knowledge.mybillbook.in/articles/5596911-how-to-print-a-bill-in-mybillbook)).
- Swipe has a "Thermal Print" action in the web flow, and thread titles suggest mobile and iOS versions ([Swipe community](https://community.getswipe.in/t/how-to-take-thermal-print-of-the-invoice/260)). Its connection method was not stated.
- An earlier report rated our status as "browser print only" against rivals' "Yes" (`reports/Grocery Khata versus rival apps.md:19`), and noted Vyapar barcode-printing bugs (`:51`).

### Inferences
**Recommended route**

| Stage | Platform | Mechanism | Why | Risk to test |
|---|---|---|---|---|
| 0 | All | Local receipt renderer: bill to `<canvas>` at 384 dots (58mm) or 576 dots (80mm), 1-bit dither, `GS v 0` bytes | One code path, every script, works offline, no fonts on printer | 384 and 576 are common dot widths from background knowledge; some models differ, so ship a width setting and a test page |
| 1 | Android Chrome, installed PWA | Web Serial for classic SPP, Web Bluetooth for BLE, remembered device, one-tap print | No install, keeps the PWA | Pairing UX, chunk size, slow printers dropping data, reconnect after sleep |
| 2 | Android fallback | Hand off to RawBT, or `window.print()` with a 58mm or 80mm `@page` style through RawBT's print service | Covers failures for little work | Third-party, single developer, receipt notice on free tier; integration docs at rawbt.ru were unreachable |
| 3 | Play Store | TWA from the same PWA | Discovery and trust; keeps Chrome APIs | Confirm device APIs inside TWA; Chrome-missing fallback |
| 4 | Windows counter | Own tray agent in .NET on `127.0.0.1`, writing raw bytes to the spooler, plus Web Serial for COM ports, plus plain `window.print()` fallback | We already write .NET; avoids $599 a year and QZ licence doubt; serves raw USB printers | Code signing, installer, antivirus, LNA prompt |
| 5 | Only if stage 1 fails in the field, or iOS demand appears | Capacitor shell with our own small RFCOMM plugin | Full control, background reconnect | Second app to maintain, App Store review |

WebUSB should be dropped on Windows and left as an optional Android OTG experiment. iPhones should get the PDF or image share route first; printing there can wait for evidence that shops use iPhones at the counter.

**Leading-feature definition: "Print any bill in any language, in one tap, even offline"**
- Minimum parity: 58mm and 80mm layouts, a saved printer, reprint, logo, footer.
- Leading: (1) one-tap print with no dialog on Android Chrome; (2) raster printing so Hindi, Marathi, Gujarati, Tamil and other scripts print the same as on screen, with item print names in the customer's language; (3) offline printing from local data; (4) a guided "printer doctor" that pairs, prints a ruler and script test page, picks width and speed, and diagnoses cut-off text; (5) a tested-printer list with named models under ₹3,000 and ₹5,000; (6) a compact GST-correct thermal format that fits Rule 46 fields on 58mm; (7) a UPI QR on the receipt.
- A test lab of about eight real printers (two no-name 58mm, Vyapar's, Everycom, Rugtek, TVS, Epson, Hoin) is the real proof. No claim should ship untested, as the strategy report already warns (`reports/Grocery Khata competitive winning strategy.md:23`).

### Gaps
- No reliable market share by brand, width or connection in India. Prices are seller listings, not street prices; no Retsol price was found and Everycom appeared without an Indian price.
- No Play Store or forum evidence of what users complain about in Vyapar or myBillBook printing. The only documented pain signals are "cutting off text" and update-for-compatibility advice. Reviews need a direct read.
- No source says whether Vyapar or myBillBook print Hindi as raster or text.
- Whether Web Serial on Android requires prior pairing or shows all classic printers, and the share of cheap Indian printers that are classic-only, BLE-only or dual-mode, needs hands-on testing.
- `rawbt.ru` was unreachable, so intent or URL syntax was not verified.
- Silent Windows printing through Chrome `--kiosk-printing` is background knowledge with no source here.

## How should PDF bills be generated and shared, and what must a bill legally contain?

### Takeaway
Generate one text-based PDF on the server for links and CA records, share it to WhatsApp through the Web Share API, and use a device-rendered image when offline; keep the WhatsApp Business API as a paid add-on. Our current bill misses several Rule 46 and Rule 49 fields, and the composition legend is in the wrong place, so fix the content before making it prettier.

### Cited Findings

**Generation and shaping**
- PDF libraries without shaping break Devanagari: fpdf2 needed text shaping with HarfBuzz for conjuncts, and a ReportLab user saw श्री break apart ([fpdf2 issue](https://github.com/py-pdf/fpdf2/issues/902); [ReportLab users](https://groups.google.com/g/reportlab-users/c/QaVk8ZiscRg)). Dompdf and mPDF are reported as not fully supporting these characters ([Manager forum](https://forum.manager.io/t/junk-characters-on-generting-pdf/15749)). **[SECONDARY]**
- QuestPDF's Community License is free for organisations under USD 1,000,000 annual gross revenue, with a 90-day transition after crossing it; public companies and government are not eligible, and licence v3.0 took effect on 6 July 2026 ([pricing](https://questpdf.com/pricing.html); [licence](https://questpdf.com/license/community.html)). No QuestPDF document on Indic shaping was found.

**Sharing**
- `navigator.share` needs a user gesture and secure context, `.pdf` is in the usually shareable list, and `canShare({files})` must be tested first ([MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share)).
- WhatsApp Business API utility messages are reported at about ₹0.115 each from 1 January 2026, with one BSP quoting ₹0.145, and utility messages inside the 24-hour window are reported as charged from 1 October 2026 ([Robylon](https://www.robylon.ai/blog/whatsapp-business-api-pricing-india); [AiSensy](https://m.aisensy.com/blog/whatsapp-pricing-update-october-2026/)). **[SECONDARY]**; Meta's rate card was not retrieved.
- Swipe treats WhatsApp, SMS and email sharing as core ([Capterra](https://www.capterra.com/p/152813/Swipe/)). **[SECONDARY]**

**Legal content [PRIMARY-COPY unless marked]** The rule text comes from a compiled copy of the CGST Rules ([CGST Rules PDF](https://d23z1tp9il9etb.cloudfront.net/download/gstlaw/2025/The%20Central%20Goods%20and%20Services%20Tax%20Rules,%202017.pdf)); it may lag 2025-26 amendments, so check against CBIC.

| Field | Tax invoice, Rule 46 | Bill of supply, Rule 49 | Our `PrintScreen.tsx` today [REPO] |
|---|---|---|---|
| Supplier name | (a) | (a) | Yes, shop name; legal name not separate |
| Supplier **address** | (a) | (a) | **Missing**, though `Shop.Address` exists |
| Supplier GSTIN | (a) | (a) | Yes, from the bill snapshot |
| Serial up to 16 characters, unique per FY, letters, numerals, `-` and `/` | (b) | (b) | Yes; check any added prefix against the limit |
| Date | (c) | (c) | Yes |
| Registered buyer's name, address, GSTIN | (d) | (d) | Name and GSTIN; **address missing** |
| Unregistered buyer at ₹50,000 or more: name, address, delivery address, State and code | (e) | Not listed | **Missing** |
| Same below ₹50,000 if buyer asks | (f) | Not listed | **Missing** |
| HSN (digits per notification) | (g) | (e) | Shown when stored |
| Description | (h) | (f) | Yes |
| Quantity and unit or UQC | (i) | Not listed | Unit shown; no UQC map |
| Total value | (j) | (g) value | Yes |
| Taxable value after discount | (k) | Not applicable | Yes, in the rate table only |
| Rate and amount by CGST, SGST, IGST, cess | (l), (m) | Not applicable | Yes, by rate; no cess |
| Place of supply with State, for inter-State | (n) | Not listed | Shown when set |
| Delivery address if different | (o) | Not listed | **Missing** |
| Reverse charge statement | (p) | Not listed | **Missing** |
| Signature or digital signature | (q); not needed for an electronic invoice under the IT Act | (h), same relief | **Missing** |
| IRN QR, only if e-invoicing applies | (r) | Not applicable | Not applicable under ₹5 crore |

- Rule 46 proviso: where the recipient is unregistered and does not require an invoice, a registered person may skip the invoice under section 31(3)(b) and issue a consolidated tax invoice at the close of each day ([CGST Rules](https://d23z1tp9il9etb.cloudfront.net/download/gstlaw/2025/The%20Central%20Goods%20and%20Services%20Tax%20Rules,%202017.pdf)). The ₹200 ceiling sits in section 31(3)(b), reported by secondary sources ([TaxGuru](https://taxguru.in/goods-and-service-tax/composition-supplier-issue-bill-supply-instead-tax-invoice.html); [Taxheal](https://www.taxheal.com/?p=67870)).
- Rule 46A: a registered person supplying taxable and exempt goods to an unregistered person may issue one "invoice-cum-bill of supply", which must carry Rule 46 and Rule 49 particulars ([CGST Rules](https://d23z1tp9il9etb.cloudfront.net/download/gstlaw/2025/The%20Central%20Goods%20and%20Services%20Tax%20Rules,%202017.pdf)). A typical kirana basket fits this.
- Rule 5: a composition person must print "composition taxable person, not eligible to collect tax on supplies" **at the top of the bill of supply**, and "composition taxable person" on every notice or signboard ([CGST Rules](https://d23z1tp9il9etb.cloudfront.net/download/gstlaw/2025/The%20Central%20Goods%20and%20Services%20Tax%20Rules,%202017.pdf)). The compiled copy shows clause (f) and (g). A trade notice advises bold capitals ([TMI](https://www.taxmanagementindia.com/visitor/detail_manual.asp?ID=1963)). **[REPO]** Our wording matches, but it prints near the bottom (`PrintScreen.tsx:253`), which looks like a defect. The strings are in `frontend/src/i18n/en.ts:739`; a translated Hindi version may not match the rule's words.
- Rule 49 copy: [CG GST](https://www.cggst.com/uploads/document/1754035228-rule-49.pdf) **[PRIMARY-COPY]**.
- B2C dynamic QR applies to turnover above ₹500 crore, per the portal's notification list ([IRP notifications](https://einvoice6.gst.gov.in/content/notifications/)), so a UPI QR on our bills is a voluntary payment feature, not a compliance item.

### Inferences
**Route**
- **Server PDF (primary)**: add a PDF endpoint beside `/v1/bills/{id}`, from stored bill data. Test QuestPDF against a Devanagari, Gujarati, Tamil and Bengali string set in a one-day spike. If shaping fails, use headless Chromium on the server, which shares the browser's text engine but is heavy on a small server. Text PDFs with embedded subset fonts should be tens of kilobytes; that is an estimate, not a measurement.
- **Device image (offline and instant)**: reuse the thermal canvas to create a PNG for sharing when offline. It avoids a second layout, and a picture preview reads well in WhatsApp.
- **Client-side PDF libraries**: avoid, unless shaping is proved, because the shaping evidence above points against simple drawing of Unicode strings. `window.print()` stays as the desktop fallback.
- **Share flow**: Fetch the PDF as soon as the bill screen opens, because awaiting a network fetch after the tap can lose the gesture and make `share()` fail. Then call `canShare` and `share`. Fall back to `wa.me` with a bill link.
- **`wa.me` limits**: it carries prefilled text only, so it can never attach a file, and the shopkeeper must tap send, which suits our "shop's own number" model.
- **Bill link vs PDF**: do both. The link is tiny, always current, shows CANCELLED after a cancellation, and carries a Pay button that works where `upi://` does not. The PDF is the record that survives. Copy the khata link pattern with a long random token, a reset, no customer phone in the URL, and a note in privacy docs. A PDF sent earlier cannot show a later cancellation, so the link should be the source of truth.
- **Business API**: at ₹0.115 a message, a shop sending 100 bills a day pays about ₹345 a month, more than the ₹199 Gold plan cited in `reports/Tally export for paid shops.md`. It should be a prepaid add-on for automatic sends only, also because each shop needs a sender identity. The free Web Share route stays the default.
- **UPI QR**: print an amount-specific QR on thermal and PDF using `Shop.UpiId`, labelled "Scan to pay", and only when money is still due. Keep it visually apart from any IRN QR.

**Leading-feature definition: "A bill that gets you paid"**
- Minimum: correct-title A4/A5 and thermal PDF, share to WhatsApp, shop logo, address, GSTIN, HSN, tax table.
- Leading: (1) legal-field completeness engine that warns before printing, for example buyer address at ₹50,000; (2) correct document title chosen automatically among tax invoice, bill of supply, invoice-cum-bill of supply and cash memo; (3) bilingual bills with script-perfect output; (4) a link with live status, due balance and Pay button; (5) UPI QR on every unpaid bill with automatic match to the khata; (6) branded templates per trade; (7) daily consolidated invoice support for small B2C sales, if a CA approves.

### Gaps
- Whether a printed thermal slip counts as "electronic" for the signature relief is unclear. Paper bills may need a signature or stamp line, so a CA should decide.
- jsPDF and pdf-lib shaping behaviour had no direct source. QuestPDF's HarfBuzz support and any Indic issues were not confirmed.
- Actual PDF sizes were not measured.
- Whether a shared image or PDF meets record rules, and Hindi wording of the composition legend, need CA review.
- Whether the amended Rule 46 and 49 text has changed since the compiled copy was not checked at CBIC.

## What GST output should we build, and how do rivals, GSPs and GSTR-2B fit?

### Takeaway
Build a portal-tested GSTR-1 JSON with a matching Excel, a GSTR-3B worksheet, a CMP-08 and GSTR-4 worksheet, and a pre-filing checker; JSON upload needs no GSP and matches the market baseline. Leadership comes from clean data, a CA workspace and GSTR-2B matching from an uploaded file, while direct filing through a GSP should wait for a pilot and for ARQP rules from the 57th Council.

### Cited Findings

**Formats in force**
- **GSTR-1 contents, Rule 59(4)**: invoice-wise B2B; invoice-wise inter-State B2C above ₹1 lakh; consolidated intra-State B2C per rate; State-wise inter-State B2C up to ₹1 lakh per rate; debit and credit notes ([CGST Rules](https://d23z1tp9il9etb.cloudfront.net/download/gstlaw/2025/The%20Central%20Goods%20and%20Services%20Tax%20Rules,%202017.pdf)). The ₹1 lakh figure was substituted by Notification 12/2024-CT per that copy. **[PRIMARY-COPY]**
- **IFF**: optional for quarterly filers, for the first two months of a quarter, up to ₹50 lakh in each month (same source).
- **Offline tool**: the portal download page shows Returns Offline Tool **V3.2.4**, "currently available only for GSTR-1 and GSTR-2" ([gst.gov.in](https://www.gst.gov.in/download/returns)). **[PRIMARY]** A May 2026 guide lists older 3.1.x versions ([Masters India](https://www.mastersindia.co/blog/gst-offline-utility-tools/)), and outdated tool JSON is typically rejected ([Razorpay](https://razorpay.com/learn/gst-returns-offline-tools/)).
- **Table 12, Phase 3, from May 2025 return period [PRIMARY]** ([GSTN advisory](https://tutorial.gst.gov.in/downloads/news/updated_advisory_hsn_table12_25042025.pdf); [advisory 1 May 2025 copy](https://www.mahagst.gov.in/public/uploads/gstnadvisory/1760596735_345%20Reporting%20of%20HSN%20codes%20in%20Table%2012%20and%20list%20of%20documents%20in%20table%2013%20of%20GSTR%201%201A.pdf)):
  - AATO up to ₹5 crore: 4-digit HSN; above: 6-digit.
  - Manual entry barred on the portal; selection from a dropdown; description auto-fills.
  - Table 12 split into "B2B Supplies" and "B2C Supplies" tabs.
  - Value checks against supply tables are in **warning mode** initially, with differential values for amendments.
  - If B2B supplies are reported, the B2B tab cannot be empty.
  - The B2C tab "is not mandatory" and currently accepts any numeric value or blank.
  - Phase 4 is "to be communicated".
- **Table 13**: mandatory from the May 2025 return period ([same advisory](https://www.mahagst.gov.in/public/uploads/gstnadvisory/1760596735_345%20Reporting%20of%20HSN%20codes%20in%20Table%2012%20and%20list%20of%20documents%20in%20table%2013%20of%20GSTR%201%201A.pdf)). **[PRIMARY-COPY]** A secondary source says filing without it gives an error ([TaxScan](https://www.taxscan.in/top-stories/gstn-issues-important-advisory-on-gstr-11a-hsn-reporting-requirements-1421413)).
- **GSTR-1A**: can be filed after GSTR-1 until GSTR-3B is filed, with no separate cut-off date ([11 Apr 2025 advisory copy](https://www.mahagst.gov.in/public/uploads/gstnadvisory/1760596799_340%20Advisory%20on%20reporting%20values%20in%20Table%203.2%20of%20GSTR-3B.pdf)). **[PRIMARY-COPY]** Recipient-GSTIN changes reportedly need a later GSTR-1 ([TaxGuru](https://taxguru.in/goods-and-service-tax/gstr-1-due-11-13-october-2026-gstr-1a-fixes-september-reporting-errors.html)). **[SECONDARY]**
- **GSTR-3B**: auto-drafted from GSTR-1/1A and GSTR-2B. Saved but unsubmitted data stops auto-population, and filed returns cannot be revised ([portal FAQ](https://tutorial.gst.gov.in/userguide/returns/GSTR3B.htm)). From the January 2026 tax period the portal auto-fills a Tax Liability Breakup Table from document dates for previous-period supplies, and these values are suggestive and can be increased ([GSTN advisory, search excerpt](https://tutorial.gst.gov.in/downloads/news/final_advisory_on_interest_calculator.pdf)). No offline tool for GSTR-3B was listed on the download page.
- **CMP-08**: quarterly, by the 18th. Nil GSTR-3B, GSTR-1 and CMP-08 can go by SMS ([CGST Rules](https://d23z1tp9il9etb.cloudfront.net/download/gstlaw/2025/The%20Central%20Goods%20and%20Services%20Tax%20Rules,%202017.pdf)). **[PRIMARY-COPY]**
- **GSTR-4**: 30 April in the rule body, but a proviso sets **30 June** from FY 2024-25 onwards (same source). That settles the earlier conflict between 30 April and 30 June. The offline tool is Excel-based with JSON upload, and Table 5 fills from CMP-08 ([ClearTax](https://cleartax.in/s/gstr-4-offline-utility-guide); [TechJockey](https://www.techjockey.com/blog/how-to-file-gstr-4)). **[SECONDARY]**; sources disagree on table numbers.

**2025-2026 changes**
- GSTR-3B liability lock; see the next section.
- Three-year bar on GSTR-1, 1A, 3B, 4, 5, 5A, 6, 7, 8, 9 and 9C, applied in rolling tranches ([Taxmann](https://www.taxmann.com/post/blog/gstn-advisory-on-filing-pending-gst-returns-before-three-year-expiry); [Taxo](https://taxo.online/?p=542330)). **[SECONDARY]**
- 40% rate added to the IRP tax master on 21 September 2025; MFA mandatory on 10 July 2025; e-way bill blocked for documents over 180 days old from 17 March 2025; RSP-based validation relaxed from 1 February 2026 under Notification 20/2025-CT ([IRP release notes](https://einvoice6.gst.gov.in/content/notifications/)). **[PRIMARY-COPY, IRP site]**
- IMS Offline Tool launched 21 April 2026 ([Taxo](https://taxo.online/latest-news/22-04-2026-gstn-issued-advisory-regarding-introduction-of-ims-offline-tool/)). **[SECONDARY]**
- GSTR-9 and 9C for FY 2025-26 enabled 8 October 2026 ([TaxPowerGST](https://taxpowergst.com/gstr-9-9c-fy-2025-26-enabled-applicability/)). **[SECONDARY]**
- GSTN advisories of 1 November 2026 cover Rule 19 amendments under Notification 05/2026-CT, a new section 10(2A) composition category in REG-01, CMP-02, CMP-04 and REG-14, and REG-16 cancellation. None mention CMP-08 or GSTR-4 ([TaxGuru](https://taxguru.in/goods-and-service-tax/gstn-advisories-registration-cancellation-composition-compliance-procedures.html)). **[SECONDARY]**
- 57th GST Council, 8 October 2026: in-principle optional Annual Return Quarterly Payment (ARQP) for B2C-only taxpayers up to ₹5 crore; late-fee waiver recommended for those up to ₹5 crore who file by month-end; both need legal changes and the framework is pending ([PGT](https://www.pgtandassociates.com/post/57th-gst-council-meeting-8-october-2026-highlights); [TaxCorp](https://thetaxcorp.in/article/arqp-scheme-gst-councils-57th-meeting-greenlights-annual-return-with-quarterly); [TaxGuru](https://taxguru.in/goods-and-service-tax/57th-gst-council-meeting-8-october-2026-analysis.html)). **[SECONDARY]**; no notification found.
- West Bengal cut its intra-State e-way threshold to ₹50,000 from 1 June 2026 ([WB Trade Circular](https://comtax.wb.gov.in/GST/GST_Trade_Circulars/WBGST_TC_01_2026_20260525.pdf)), though one item gives December ([Sea Trade News](https://indiaseatradenews.com/west-bengal-to-reduce-intrastate-e-way-bill-threshold-to-rs-50000/)).

**GSP and ASP routes and costs**
- JSON upload needs no GSP (`reports/GST filing review of Grocery Khata.md`, citing Tally).
- No public return-filing price was found. Masters India quotes by sales, Sandbox is described as pay-per-call with a free developer tier, MasterGST shows "5000 INR" with no unit, and WhiteBooks lists a ₹14,999 a month startup tier in a comparison it wrote itself. GSTIN lookup only is listed from ₹0.40 ([WhiteBooks](https://whitebooks.in/best-gst-api-india/); [MasterGST](https://mastergst.com/gst/gst-developer-api-portal.html); [gstinapi.in](https://www.gstinapi.in/pricing)). **[SECONDARY, vendor]**
- Earlier work: ASP under an existing GSP is the workable route, and becoming a GSP is off the table (`reports/GST filing review of Grocery Khata.md`).

**E-invoice and e-way bill routes**
- Free GePP and GePP-On tools exist for small taxpayers issuing 10-12 invoices a day, plus IRP web and bulk routes ([ClearTax](https://cleartax.in/s/gst-gepp-e-invoicing); [NIC manual](https://taxguru.in/wp-content/uploads/2022/11/NIC-GePP-On-Tool-User-Manual.pdf)). **[SECONDARY]**
- Software integrates through a GSP. Direct API eligibility is quoted at ₹500 crore or ₹100 crore in different sources ([TaxGuru FAQ](https://taxguru.in/goods-and-service-tax/faqs-e-invoicing-gst.html)). **[UNCONFIRMED]**
- 30-day reporting limit: AATO ₹10 crore and above from 1 April 2025 ([IRP release notes](https://einvoice6.gst.gov.in/content/notifications/); [advisory copy](https://www.mahagst.gov.in/public/uploads/gstnadvisory/1760531580_293%20Advisory%20Time%20Limit%20for%20Reporting%20e%20Invoice%20on%20the%20IRP%20Portal%20%20Lowering%20of%20Threshold%20to%20AATO%2010%20Crores%20and%20Above.pdf)).
- E-way: ₹50,000 inter-State under Rule 138 per guides; intra-State limits vary by state ([Accountune](https://www.accountune.com/e-way-bill-2026-complete-guide); [myBillBook](https://mybillbook.in/s/eway-bill-limit/)). **[SECONDARY]**

**What rivals provide**

| Product | Output | Direct filing | Reconciliation | E-invoice, e-way | Evidence |
|---|---|---|---|---|---|
| myBillBook | GSTR-1 **Excel**, then the GST Offline Tool makes JSON; HSN summaries and dates may need portal fixes | No | Not in guide | Not checked | [Help guide](https://knowledge.mybillbook.in/articles/8284120-gst-filing-help-guide-for-mybillbook-users); a review says JSON is produced in-app ([review](https://ailistingtool.com/blog/my-bill-book-complete-guide-gst-billing-software)) |
| Vyapar / TaxOne | GSTR-1 Excel or JSON; only "Saved & Tally Synced" data | Not stated | 2A/2B retrieval mentioned | Not checked | [TaxOne help](https://taxone.vyapar.com/help/articles/download-gstr-1-report-json-or-excel); [Vyapar video](https://vyaparapp.in/videos/how-to-download-json-file) |
| Swipe | GSTR-1 and 40+ reports | Not confirmed | Not found | E-way on JET; e-invoice on RISE+ at ₹7,499 a user a year per listing | [GetApp](https://www.getapp.com/finance-accounting-software/a/swipe/); [TrustRadius](https://www.trustradius.com/products/swipe/pricing) |
| Zoho Books | GSTR-1, 3B | Yes, paid tiers, per partner pages | Pull 2B from the 14th and match | IRP and e-way in app | [Patron](https://www.patronaccounting.com/blog/gstr1-gstr3b-zoho-books-filing); [Digiwah](https://digiwah.com/zoho-books-gst/) |
| ClearTax / ClearGST | Returns and reconciliation | Yes | 2B vs purchase register at GSTIN and PAN level, vendor sharing, auto-fills Table 4 | Yes | [ClearTax docs](https://docs.cleartax.in/product-help-and-support/gst-compliance/gst-enterprise-gstr-3b/gstr-2b-vs-pr-reconciliation-and-itc-claim-guide) |
| TallyPrime 5.0+ | GSTR-1, 3B, CMP-08 | Yes, connected | Portal party validation | Yes | `reports/Tally export for paid shops.md` |

**CA workflow**: CAs ask for sales and purchase registers, GSTR-2B, books, and debit and credit notes; published filing fees are ₹500-1,500 a month (`reports/Shopkeeper GST and ITR workflow.md`). The registered person remains responsible for what a practitioner files (same report, section 48).

**GSTR-2B [PRIMARY]**: generated on the 14th of the following month, or the month after the quarter for quarterly filers; cut-off from the 12th to the 11th for monthly GSTR-1 filers and from the 14th to the 13th for quarterly filers; documents land in the next open GSTR-2B regardless of invoice date; ITC-available and ITC-not-available tables, credit notes, imports; downloadable as Excel or JSON ([portal FAQ](https://tutorial.gst.gov.in/userguide/returns/FAQ_gstr2b.htm)). That FAQ does not mention IMS. Table 4 has been auto-filled from GSTR-2B and IMS since the October 2025 period according to secondary guides ([TaxAJ](https://www.taxaj.com/learn/gstr-3b-table-4-itc-hard-locking-from-july-2026-no-manual-editing-surv/)).

**Gaps in our export [REPO]** (`backend/src/GroceryKhata.Api/Ledger/GstExport.cs`)
- `Summary()` groups HSN by code and rate with no B2B and B2C split, no UQC (no `Unit` to UQC map exists), and credit notes are not netted into it (`:370-375`). Negative quantities will need care.
- There is no Table 13 block. The DTO has only first and last bill numbers, no separate credit-note series or cancelled count per series (`:191-192`, `:361`).
- No place-of-supply column, no State-wise B2C grouping, no inter-State B2C above ₹1 lakh section.
- Vouchers post to one "Sales" ledger in Accounting Voucher View with no HSN or rate on entries (`:282-292`). The class comment says Tally builds GSTR-1, GSTR-3B and the HSN summary from these (`:26-29`), which looks doubtful for HSN and rate-wise tables. Credit Note vouchers omit party GSTIN and place of supply (`:308-310`). A real TallyPrime import should test this.
- The `Composition` flag is reported, but no quarter view for CMP-08 or year view for GSTR-4 exists.
- `Supplier` has only name and phone; `Purchase` has a bill number and date, and lines have rate, taxable value and GST with no CGST, SGST and IGST split (`Ledger/Suppliers.cs:12-70`). No supplier GSTIN means GSTR-2B matching is not possible today.

### Inferences
**Minimum output (parity, about the market baseline)**
1. GSTR-1 workbook in the portal's Excel template shape, plus direct JSON: B2B, B2CL, B2CS, CDNR, CDNUR, HSN B2B and B2C tabs, document summary. Add a monthly and quarterly switch and IFF.
2. GSTR-3B worksheet (3.1, 3.2, Table 4 from purchases), clearly a worksheet, not a file.
3. CMP-08 quarter summary and GSTR-4 annual sheet for composition shops.
4. Pre-export checks: invalid GSTIN, missing HSN or UQC, wrong digits for AATO, invoice-number characters, duplicate numbers, negative HSN lines, place of supply.
5. Tally XML with rate-wise ledgers, tested on real TallyPrime.

**Leading output**
1. **Portal-first data quality**: the export passes the current portal on first upload, proven per release with real uploads. Rivals' own guides admit manual fixes on the portal, which is the gap to attack.
2. **"Return Ready" score** per period with one-tap fixes and a plain Hindi reason for each.
3. **Lock awareness**: a GSTR-1 vs books vs 3B check before the 11th, then a "fix through GSTR-1A now" prompt before 3B. A bill edited after filing raises an amendment task.
4. **GSTR-2B match from an uploaded file**, no GSP needed: the shop or CA uploads JSON or Excel. Match on supplier GSTIN, normalised invoice number, date, taxable value and tax, with a small tolerance. Buckets: matched, value mismatch, in 2B only, in books only, ITC blocked or not available. Add "WhatsApp this supplier" for missing invoices and an IMS action list for the CA. It needs supplier GSTIN, tax heads and invoice date first. No low-cost rival was confirmed to offer this, but Vyapar TaxOne is moving toward it.
5. **CA workspace**: scoped, logged, revocable access, multi-client deadline board, one-click pack with GSTR-1 JSON and Excel, 2B result, Tally files and the turnover bridge.
6. **Regime-aware output**: unregistered, composition, regular monthly, QRMP, later ARQP, from one stored ledger, with a thin export layer that a form change does not break.
7. **Direct filing as a later add-on**: only after written GSP quotes and a pilot showing shops finish OTP and EVC. Wording stays "app prepares, CA reviews, shop approves".
8. **E-invoice and e-way**: an ₹5 crore warning and a rolling-turnover alert now; e-way bill JSON or GSP only for trades that truly carry ₹50,000 loads, such as hardware or cement.

**Order**: fix bill content, then HSN, UQC and Table 13 in the export, then JSON with real upload tests, then supplier GSTIN and tax heads, then 2B match, then the CA workspace. This keeps the earlier conclusion that correctness, not a filing button, is the product.

**Note for multi-trade shops**: composition rates and bill wording may differ for restaurants and service providers under the new section 10(2A) category. Our composition logic should not assume the 1% trader case, subject to CA review.

### Gaps
- The official GSTR-1 JSON schema was not obtained. Use the current offline tool's generated JSON and real uploads as the reference, and do not rely on community specs.
- Whether Table 12 value checks have moved from warning to blocking by November 2026, and whether Phase 4 was announced, was not found.
- Direct-filing confirmation for Swipe; Vyapar and myBillBook GSTR-3B output in current versions; current Zoho plan limits. Zoho's GSP claim comes from partner pages.
- No public GSP pricing for return filing, e-invoice or e-way bill. Written quotes are needed.
- GSTR-2B JSON field names were not inspected. A real sample is needed. The IMS interaction with credit notes was not researched from a primary source.
- The current barred-period list, and the 30 November 2026 credit-note and ITC cut-off from earlier reports, were not re-verified here.
- The portal homepage reportedly lists GSTR-1 on 11 November, IFF on 13 November and GSTR-3B on 20 November for October 2026, but this came from a search excerpt; my fetch of [gst.gov.in](https://www.gst.gov.in/) showed no dates, and only a "Comprehensive_changes_GST_2026" banner whose content is unknown.

## Are the earlier conflicts on the e-invoice ₹5 crore rule and GSTR-3B lock dates resolved?

### Takeaway
The e-invoice threshold is confirmed by the primary notification at ₹5 crore from 1 August 2023, with the legal test being turnover that exceeds ₹5 crore in any preceding year from 2017-18, not "₹5 crore or more". The lock dates are confirmed as two steps, Table 3.2 from the April 2025 period and auto-populated liability from the July 2025 period, but whether Table 3.2 really locked in April and whether Table 4 ITC is locked now remain unconfirmed.

### Cited Findings

**E-invoice**
- Notification 10/2023-Central Tax, 10 May 2023, substitutes "five crore rupees" for "ten crore rupees" in Notification 13/2020 from 1 August 2023 ([official copy on IRP](https://einvoice6.gst.gov.in/content/wp-content/uploads/2023/05/GST-notification-10-central-tax-english-2023.pdf)). **[PRIMARY, read]**
- Notification 13/2020 covers persons whose aggregate turnover in any preceding financial year from 2017-18 onwards **exceeds** the set amount, leaving out rule 54 classes such as insurers, banks and passenger transport, and SEZ units ([ICAI copy](https://vasai.icai.org/detail/38866.aspx); [compiled PDF](https://d23z1tp9il9etb.cloudfront.net/download/gstlaw/NOTIFICATION%20NO.%2013_2020-CENTRAL%20TAX%20[G.S.R.%20196(E%20-%20Copy1728968655.pdf)). Seen through a search excerpt, not read in full.
- Rule 46(s) also uses "more than the aggregate turnover as notified" ([CGST Rules](https://d23z1tp9il9etb.cloudfront.net/download/gstlaw/2025/The%20Central%20Goods%20and%20Services%20Tax%20Rules,%202017.pdf)).
- **Source of the conflict**: the IRP's own summaries say "Rs 5 crore or more" and "Rs. 5 Cr. and above" ([IRP notifications](https://einvoice6.gst.gov.in/content/notifications/); [IRP post](https://einvoice6.gst.gov.in/content/e-invoicing-mandate-extended-to-businesses-with-an-atto-of-rs-5-cr/)). The legal text is "exceeds".
- **Later change**: the IRP list ends at 2023, but it also omits Notification 20/2025 that its own release notes cite, so the list alone cannot prove that nothing changed ([IRP notifications](https://einvoice6.gst.gov.in/content/notifications/)). Commentary to mid-2026 says ₹5 crore stands and that talk of ₹3 crore or ₹2 crore has no notification ([Xflow](https://www.xflowpay.com/blog/e-invoice-limit); [Accountune](https://accountune.com/e-invoicing-compulsory-india-small-business-2026)). **[SECONDARY]**
- The test is at PAN level across GSTINs ([IRP post](https://einvoice6.gst.gov.in/content/crossed-the-e-invoicing-turnover-limit-here-are-5-things-to-do-next/)), and any past year counts, so a shop that once crossed stays covered.

**GSTR-3B lock timeline**

| Date | Event | Status |
|---|---|---|
| 17 Oct 2024 | Advisory proposes lock from January 2025 | [EY](https://www.ey.com/en_in/technical/alerts-hub/2024/10/gstn-issues-advisory-on-hard-locking-of-auto-populated-values-in-form-gstr-3b) **[SECONDARY]** |
| 27 Jan 2025 | Not implemented from January period | Search excerpt of [GSTN advisory 578](https://services.gst.gov.in/services/advisoryandreleases/read/578) |
| 11 Apr 2025 | **Table 3.2** inter-State values non-editable from **April 2025** period; fix via GSTR-1A or a later GSTR-1 or IFF | [Advisory copy](https://www.mahagst.gov.in/public/uploads/gstnadvisory/1760596799_340%20Advisory%20on%20reporting%20values%20in%20Table%203.2%20of%20GSTR-3B.pdf) **[PRIMARY-COPY, read]** |
| 7 Jun 2025 | **Auto-populated liability** non-editable from **July 2025** period, filed in August 2025; fix via GSTR-1A before filing | [Advisory copy](https://www.mahagst.gov.in/public/uploads/gstnadvisory/1760596521_352%20Advisory%20regarding%20non-editable%20of%20auto-populated%20liability%20in%20GSTR-3B.pdf) **[PRIMARY-COPY, read]** |
| Reported 2026 | Table 4 ITC lock "around July 2026" | Claimed by [Taxscan](https://www.taxscan.in/top-stories/big-gst-change-from-july-2026-gstr-3b-itc-locking-explained-1448389) and [Busy](https://busy.in/business-updates/how-to-fix-gstr-3b-hard-block/); [TaxAJ](https://www.taxaj.com/learn/gstr-3b-table-4-itc-hard-locking-from-july-2026-no-manual-editing-surv/) says as of 20 August 2026 no GSTN advisory confirms it. **[UNCONFIRMED]** |

- The portal's GSTR-3B FAQ still describes editable fields with red highlights and soft warnings, so it appears stale against the June 2025 advisory ([portal FAQ](https://tutorial.gst.gov.in/userguide/returns/GSTR3B.htm)).
- Commentary treats the lock as live; October 2026 articles do too ([PGT](https://www.pgtandassociates.com/post/gstr-1-iff-due-date-october-2026)). A law firm questions it against section 39(9) rectification ([Lakshmikumaran](https://lakshmisri.com/insights/articles/hard-locking-gstr-3b-a-new-compliance-milestone-and-its-pitfalls)). The July 2025 advisory does not name table numbers; the "Tables 3.1 and 3.2" scope comes from secondary sources.

### Inferences
- Update our reports: say "e-invoicing applies where turnover exceeded ₹5 crore in any year since 2017-18", and warn at about ₹4.5 crore on a PAN-wide view, not on a single GSTIN.
- Earlier wording that corrections "must go through GSTR-1A" is too narrow: the April 2025 advisory also allows amendment through a later GSTR-1 or IFF for Table 3.2. Product copy should offer both, with the CA choosing.
- Treat ITC as locked in design, because the worst case is cheap to support: the 2B match should be right whether or not Table 4 is editable. Do not state as a fact that Table 4 is locked.

### Gaps
- Whether the April 2025 Table 3.2 lock took effect on time or moved with the July 2025 change. The June advisory says liability was still editable "as of now", which may refer only to other tables.
- Live portal behaviour was not observed, and a logged-in test filing by a CA is the only direct check.
- A GSTN advisory on Table 4 hard-locking, if one exists after August 2026, was not found.
- The full current text of Notification 13/2020 as amended, and any 2024-2026 amendment to it, should be checked at CBIC.
