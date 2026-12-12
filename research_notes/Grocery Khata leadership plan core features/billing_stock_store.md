# Leadership plan for counter billing, stock management and the online store (checked 7 Nov 2026)

Method and limits:
- Repo findings come from reading code on `feature/phase1-walking-skeleton`, working tree included. Nothing was run: no dev server, no device, no printer. Tap counts are read from code, not timed.
- Market findings come mostly from vendor pages and help docs. Items marked (search summary) were not opened. **No rival publishes measured seconds or taps per bill, and I found no independent timing test.** YouTube demos were not viewed. Google Play and Reddit were not reached.
- Effort labels are my estimates for one founder working with AI help: S = up to 2 days, M = up to 1 week, L = 2 to 3 weeks. Impact labels are my judgement. No shopkeeper has validated any ranking here.
- The ranked lists are subject to the existing strategy report: safety work first, ten-shop pilot, hardware and paint as the lead trade, kirana as a defended second front.

**Earlier reports that are now stale, so do not carry these forward:**

| Earlier statement | Today's code |
|---|---|
| Bill lines do not store cost; supplier dues do not exist; no real P&L (Shop inventory report) | `BillLine.UnitCost` is snapshotted — [LedgerService.cs:291](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs). Supplier ledger, multi-line purchases and moving average exist — [Suppliers.cs:118,243](backend/src/GroceryKhata.Api/Ledger/Suppliers.cs). P&L routes exist — [Reports.cs:162](backend/src/GroceryKhata.Api/Ledger/Reports.cs) |
| Order actions and purchases fail offline (Buy and sell review) | Order actions fall back to the outbox — [OrderScreen.tsx:72](frontend/src/screens/OrderScreen.tsx). Supplier bills and payments queue too — [SuppliersScreen.tsx:154,166](frontend/src/screens/SuppliersScreen.tsx) |
| New orders seen by 30-second polling | The shop side now long-polls `/v1/orders/wait` — [orderAlerts.ts:33,57](frontend/src/lib/orderAlerts.ts). The customer status page still polls every 30 s — [StoreApp.tsx:320](frontend/src/screens/store/StoreApp.tsx) |
| Low-stock list by supplier is a future idea | Built: `/reorder` groups by last supplier, suggests a month's cover and sends by WhatsApp — [PharmacyAssist.cs:83-87](backend/src/GroceryKhata.Api/Ledger/PharmacyAssist.cs), [PharmacyAssistScreens.tsx:39-60](frontend/src/screens/PharmacyAssistScreens.tsx) |
| Supplier-bill photo reading is a feature "rivals mostly lack" | Wrong now. Vyapar and myBillBook both sell it, and **ours is medical-only** (see the stock section) |
| myBillBook bill scanning is mobile only | Its page now says mobile and web — [myBillBook](https://mybillbook.in/s/features/scan-and-record-bills/) |

## Billing: seconds and taps, rival features, our flow and the fastest achievable

### Takeaway
Our item-entry path is already competitive, but the steps around it are weak: printing, credit bills, phone scanning, payment split and returns. Nobody can currently claim "fastest" with evidence, so the winning move is to fix about ten small frictions, make printing work offline, and then publish a measured seconds-per-bill figure.

### Cited Findings

**What "best" means to a shopkeeper (from sources plus my reading):**
- Rival pitches centre on queues: Vyapar's promise is to "speed up checkouts during rush hours" — [Vyapar grocery POS](https://vyaparapp.in/pos-software/grocery)
- Hardware fit matters. A neutral-style checklist says to test that item, weight, rate, GST and stock reach the bill without retyping — [VasyERP](https://vasyerp.com/the-retail-guru/?p=62225) (search summary; vendor)
- Staff fraud at the counter is real. A Gofrugal case study reports a staff member could hold a bill, collect the money and erase the bill — [Gofrugal Daily Mart](https://cdn-origin.gofrugal.com/customers/daily-mart.html) (vendor case study)

**Speed benchmarks. All are weak:**
- No authoritative cashier benchmark was found. Anecdotal targets cluster at 20 to 30 items a minute. Aldi is reported at about 1,200 items an hour, roughly 20 a minute — [The Takeout](https://www.thetakeout.com/1870104/why-aldi-cashiers-sit-register/) (search summary). One cashier's blog gives a required 26 a minute — [Goodreads blog](https://www.goodreads.com/author_blog_posts/3645360-rage-against-the-machine) (search summary, unverified). This implies 2 to 3 seconds per scanned item.
- Vendor claims are qualitative: myBillBook says "a matter of seconds" — [myBillBook POS](https://mybillbook.in/pos). Vyapar's grocery page gives no figure — [Vyapar](https://vyaparapp.in/pos-software/grocery). Gofrugal says "superfast" — [Gofrugal](https://www.gofrugal.com/billing-software/barcode-weight-based-billing-pos.html). Swipe's "under 10 seconds" and Udyog's "8 seconds" voice bill are already in earlier reports and are also vendor claims.

**Feature comparison. A dash means not confirmed, not absent.**

| Capability | Vyapar | myBillBook | Marg | TallyPrime | Gofrugal / supermarket POS | Grocery Khata (code) |
|---|---|---|---|---|---|---|
| Keyboard | Alt+D opens POS; no other keys documented on that page — [guide](https://vyaparapp.in/guides/how-to-do-pos-billing-with-vyapar) | F1 search, F6 print, F7 save, Ctrl+I new item — [POS page](https://mybillbook.in/pos) | F2 new sale (Desktop report); no full map found — [Marg search](https://margcompusoft.com/retail/retail_software.html) | Keyboard-first (Desktop report) | — | F2, F4, Ctrl+Enter, Ctrl+P, Esc, `2*` — [BillScreen.tsx:206-216](frontend/src/screens/BillScreen.tsx) |
| Barcode | External scanner for dedicated POS, phone camera not a substitute there — [guide](https://vyaparapp.in/guides/how-to-do-pos-billing-with-vyapar); grocery page says camera works — [page](https://vyaparapp.in/pos-software/grocery). Conflict, probably POS versus normal invoice | Scanner adds items; labels printable — [POS](https://mybillbook.in/pos) | Scan to bill — [Marg](https://margcompusoft.com/retail/billing_software.html) | Scanner input; official help says it cannot print labels, a partner blog disagrees — [Tally help](https://help.tallysolutions.com/tally-prime/sales-process/point-of-sale-tally/) (search summary) | Standard | USB scanner; camera only where `BarcodeDetector` exists; EAN-13 tags — [BillScreen.tsx:50-65](frontend/src/screens/BillScreen.tsx), [TagsScreen.tsx](frontend/src/screens/TagsScreen.tsx) |
| Weighing scale | USB or Bluetooth scale, desktop POS only — [guide](https://vyaparapp.in/guides/how-to-do-pos-billing-with-vyapar) | Not mentioned | Via third-party integrator — [Hindustan Scale](https://www.hindustanscale.com/erp-billing-integration-solutions-for-weighing-scales/) (search summary) | — | Scale barcode with weight or price, EAN-13/PLU, plus direct scale reading — [Gofrugal](https://www.gofrugal.com/billing-software/barcode-weight-based-billing-pos.html) | None: no serial code; `navigator.serial` absent. Codes are matched whole, so an embedded-price label will not resolve — [BillScreen.tsx:51-55](frontend/src/screens/BillScreen.tsx) |
| Hold bill | Not found | "Hold & Create Another", up to 5 screens — [help](https://knowledge.mybillbook.in/articles/8679710-how-to-use-pos-billing-in-mybillbook-web-app), [POS](https://mybillbook.in/pos) | Not found | — | — | Unlimited, one device only, no key — [BillScreen.tsx:69-88](frontend/src/screens/BillScreen.tsx) |
| Offline | Claimed for invoices and cash; card claim inconsistent; e-way and e-invoice need internet — [grocery page](https://vyaparapp.in/pos-software/grocery), [guide](https://vyaparapp.in/guides/how-to-make-bills-offline-in-vyapar) (search summary) | Not stated on POS pages | Hybrid sync claim — [Marg](https://margcompusoft.com/m/?p=48527) (search summary) | Local desktop | Vendor claim of uninterrupted billing — [Gofrugal blog](https://cdn.gofrugal.com/blog/retail/billing-software/essential-features.html) (search summary) | Bill save is offline; **printing is not** (see below) |
| Payment modes | EDC links for Pine Labs, PhonePe, Razorpay — [guide](https://vyaparapp.in/guides/how-to-do-pos-billing-with-vyapar) | Cash, UPI, card, net banking, bank transfer — [help](https://knowledge.mybillbook.in/articles/8679710-how-to-use-pos-billing-in-mybillbook-web-app) | — | Split across modes, cash tendered and balance shown — [Tally help](https://help.tallysolutions.com/docs/te9rel62/Advanced_Features/Advanced_Inventory_Features/POS_Invoice_MultiMode_Pymt.htm) (search summary) | — | Cash and UPI only, one mode per bill — [LedgerEntities.cs:98](backend/src/GroceryKhata.Api/Ledger/LedgerEntities.cs). No cash tendered or change helper (grep: no hits) |
| Returns | Tracked for stock; flow not described — [page](https://vyaparapp.in/pos-software/grocery) | Sale Return listed — [POS](https://mybillbook.in/pos) | "Load Item from Other Bill" — [Marg](https://margcompusoft.com/retail/retail_software.html) (search summary) | — | — | Credit notes and exchange from the bill's print page, owner only — [PrintScreen.tsx:99](frontend/src/screens/PrintScreen.tsx) |
| Multi-counter | Claimed; a FAQ says "online mode" (search summary); per-user accounts, conflict handling not described — [page](https://vyaparapp.in/use-cases/manage-multiple-counters) | Multiple outlets, not counters — [POS](https://mybillbook.in/pos) | — | — | Standard for chains | Any logged-in device can bill. No counter, till or shift concept (grep: no hits) |
| Price signal | Third-party only | "From ₹142/mo" on POS page conflicts with ₹3,490/yr entry and POS in Pro Max on the pricing page — [POS](https://mybillbook.in/pos), [pricing](https://mybillbook.in/pricing) | Reseller ₹12,600 to ₹15,600 — [IndiaMART](https://m.indiamart.com/marg-solution-india/pos-software.html) (search summary) | Earlier notes | Not found | Silver ₹999, Gold ₹1,999 a year |

**Our current flow, counted from [BillScreen.tsx](frontend/src/screens/BillScreen.tsx):**

| Scenario | Actions today | Friction in code |
|---|---|---|
| Counter PC, USB scanner, 5 packed items, cash, no print | 5 scans + Ctrl+Enter | None: focus returns to the search box (line 156) |
| Same with print | + Ctrl+P, then the browser dialog, then back | Leaves the bill screen for `/print/bill/{id}`, which **fetches the bill from the server** (`PrintScreen.tsx:159`). An unsynced bill shows "This is not on the server yet" (`en.ts:759`). Bill numbers are allocated on the server (`LedgerService.cs:394,779`), so an offline bill has no number to print |
| Counter PC, typed names | 5 x (name, Enter), and likely one more key per line | Enter adds only the top match (line 247), with no arrow keys. Search text is cleared only with a `2*` prefix or a barcode (lines 56, 149), so after plain Enter the old text stays and the next letters append. Read from code, not reproduced |
| Phone, tiles, cash | 5 tiles + bill bar + Save = about 7 taps | Matches the earlier 6 to 7 estimate |
| Phone camera, 5 items | 5 x (tap Scan, aim) + bar + Save | Scan sheet closes after every code (line 268). No continuous mode |
| Credit bill | + choose customer + clear and enter paid amount = +3 or more | Customer is a plain `<select>` of all customers with no search (line 464). Paid defaults to the full total, so a full-credit bill needs typing `0`. No "all on khata" action |
| UPI | + UPI chip, then shop checks phone, then Save | Noted in code: "the app can't see the payment itself" (line 604) |
| Loose goods | Tile, then type quantity | No ₹-value entry ("₹20 ka jeera"), no 250 g or 500 g chips. An unlisted loose item needs a sheet with 4 fields (line 546) |
| Unknown barcode | Error text only | `scanMiss` shows not found (lines 245, 269), with no create-from-here. Master CSVs carry no barcode column — [kirana-master.csv](backend/src/GroceryKhata.Api/Catalogue/Data/kirana-master.csv) |

Other points from code:
- No hold key, no payment-mode key, no customer key: the key list covers only search, paid, save, print, quantity, clear — lines 206-216.
- No audible scan feedback or spoken total (grep for `AudioContext`, `beep`, `speechSynthesis`: no hits).
- A product has one barcode field — [Product.cs:109](backend/src/GroceryKhata.Api/Catalogue/Product.cs).
- No ESC/POS, Bluetooth or USB printing code: `package.json` has no such library and `navigator.bluetooth` and `navigator.usb` are absent.
- Held bills leave no audit trail. The audit table covers products, customers and orders — [Audit.cs](backend/src/GroceryKhata.Api/Persistence/Audit.cs).

**Browser hardware routes:**
- Web Serial needs HTTPS and a user gesture, and covers USB CDC-ACM and Bluetooth SPP devices; `getPorts()` returns earlier grants. MDN marks it limited availability — [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Web_Serial_API)
- WebUSB and Web Bluetooth are Chromium only, HTTPS, per-origin; BLE is called reliable by one plugin's docs, and a printer must advertise a known GATT write service — [thermal_printer_flutter](https://pub.dev/packages/thermal_printer_flutter) (search summary). Openbravo reported ESC/POS working over both in 2019 — [Openbravo](https://www.openbravo.com/blog/?p=63804) (search summary, dated)
- `BarcodeDetector` is experimental with limited availability — [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Barcode_Detection_API)

### Inferences

**Fastest achievable. These are design targets I derived, not measurements:**

| Scenario | Today | Target |
|---|---|---|
| 5 packed items, scanner, cash, printed | 6 keys + dialog + page change | 6 keys, receipt prints with no dialog, about 15 to 20 s, limited by scanning at 2 to 3 s an item |
| 5 tiles on phone, cash | About 7 taps | 6 taps, with a pinned save button |
| Regular khata customer | About 10 or more taps | Customer by last 4 digits or recent chip, then one "Khata" key: 2 extra actions |
| Same basket as last time | Full re-entry | "Repeat last bill": 3 actions |
| 5 items, phone camera | 10 or more | Continuous scan: 5 aims + 2 taps |

**Ranked features.** "Parity" means rivals already have it. "Lead" means I found no rival with it.

| # | Feature | Impact | Effort | Class | Note |
|---|---|---|---|---|---|
| 1 | Receipt built on the device from the saved cart, works offline; provisional device-prefixed number until sync | Very high | M | Lead if offline print is proven | Blocks every shop with a printer. Numbering needs a CA's view |
| 2 | Thermal output: tuned 58 and 80 mm print CSS first, then ESC/POS over Web Bluetooth (Android) and WebUSB (PC) | Very high | M to L | Parity | Earlier reports flag it; test on 3 cheap printers first |
| 3 | Small keyboard fixes: clear after add, arrow keys in results, F-keys for hold, cash, UPI, khata, customer | High | S | Parity plus | Largest gain per hour of work |
| 4 | Customer finder: name, phone digits, recent chips, balance and credit-limit shown, one-key "All on khata" | High | S | Lead | Credit is our home ground, yet it is our slowest bill. `CreditLimit` exists on Customer, enforcement not traced |
| 5 | Cash tendered and change; split payment; card as a mode | High | M | Parity | Split touches cash book and Tally vouchers, so test those |
| 6 | Continuous camera scan and a fallback decoder, lazy-loaded inside the 130 KB budget | High on phones | S to M | Parity plus | Vyapar's dedicated POS is desktop-only, so a good phone scanner is an opening |
| 7 | Loose goods: `₹20` value entry, 250 g, 500 g and 1 kg chips | High for kirana | S | Lead | No rival doc found covering value entry |
| 8 | Repeat last bill, and "usual items" chips per customer | Medium to high | S | Lead | Marg's "load item from other bill" is the nearest |
| 9 | Unknown barcode: add here, link to a master item, remember it; several barcodes per item | Medium to high | M | Parity plus | Stops the first week of scanning from failing |
| 10 | Counter returns: find bill by number or scan, last 20 bills, staff allowed up to a limit | Medium | M | Parity | Today owner only, and reached through the print page |
| 11 | Scan beep, error tone, spoken total and "₹240 received" | Medium | S | Lead on PWA | Cheap, and works in a noisy shop |
| 12 | Built-in timer: seconds and actions per bill, shown to the owner | Medium, but enables the claim | S | Lead | The only route to an honest "fastest" claim |
| 13 | Scale labels: parse in-store EAN-13 with embedded price or weight | Medium for larger shops | S | Parity | Prefix layout must follow the scale's settings |
| 14 | Live scale via Web Serial on a Windows PC | Low to medium | M | Parity | Hardware untested; most small shops likely use unconnected scales (unverified) |
| 15 | Cloud held bills, counter identity, shift close | Low now | L | Parity | Wait for a two-counter shop in the pilot |

Trade note: hardware and paint bills are long, mostly unbarcoded and usually on credit, so items 3, 4 and 8 matter most for the lead trade. Items 7, 11 and 13 matter for kirana.

### Gaps
- No independent seconds-per-bill data for any rival. A fair comparison needs a hands-on stopwatch trial of Vyapar, myBillBook and ours with the same 5, 15 and 30 line baskets.
- Marg's F-key map, Vyapar's hold-bill status and Vyapar's offline multi-counter behaviour were not confirmed.
- Web Serial and Web Bluetooth on Android, and BarcodeDetector on Windows Chrome, are unconfirmed: the MDN compatibility tables did not load.
- Silent printing from a browser on a counter PC was not researched. No source was gathered on kiosk printing.
- Whether a device-prefixed or provisional bill number satisfies GST invoice serial rules needs a CA check.
- Shares of Indian small shops with printers, scanners or connected scales: no reliable source found.

## Stock: rivals, true shopkeeper pains and what we have built

### Takeaway
On paper we match rivals on low stock, reorder, purchase entry and margin, and our WhatsApp reorder grouped by supplier is ahead of what small-shop apps document. But two strong features are locked to medical shops, the stock count is too crude to use, and nothing measures shrinkage. The lead comes from making stock numbers believable with very little typing.

### Cited Findings

**True pains. Evidence is weak: no peer-reviewed kirana inventory study was found.**
- Most kirana owners reportedly track buying by memory, registers or a basic app. This is an uncited blog statement — [Petpooja](https://blog.petpooja.com/operations-workflows/inventory-mistakes-retail-stores-make/) (search summary)
- Shrinkage is put at 1.5 to 3% of revenue for Indian FMCG retail, with no primary source named — [Vasy ERP](https://vasyerp.com/the-retail-guru/?p=62169) (search summary; vendor). Administrative errors are cited at 27% of shrinkage, a global NRF figure quoted by a Shopify page (search summary, URL not captured, so treat as unverified)
- Unchecked stock entry and open access made shrinkage untraceable at one store, which reported "at least one theft daily". Audit reports, reviewed every four days, exposed erased and held bills — [Gofrugal Daily Mart](https://cdn-origin.gofrugal.com/customers/daily-mart.html) (vendor case study, no rupee figure)
- Short-shelf-life stock being discarded is reported at a Delhi shop — [Outlook Business](https://www.outlookbusiness.com/corporate/kiranas-embrace-tech-to-counter-quick-commerce-threat)
- Bill scanning still needs review: Vyapar warns blurry, faded or handwritten bills need more checking — [Vyapar](https://vyaparapp.in/ocr-scanner-software)

**What rivals do:**

| Need | Vyapar | myBillBook | Gofrugal | Busy / others | Grocery Khata (code) |
|---|---|---|---|---|---|
| Low stock | Alerts and report — [page](https://vyaparapp.in/pos-software/grocery) | Low stock report (Inventory report) | Min levels per item, category, outlet — [Gofrugal](https://www.gofrugal.com/retail/features/procurement-software.html) | Reorder report — [Busy](https://busy.in/accounting-software/retail-shop/kirana-store/) (search summary) | `ReorderLevel`, filter, count — [Product.cs:64](backend/src/GroceryKhata.Api/Catalogue/Product.cs), [ItemsScreen.tsx:29-40](frontend/src/screens/ItemsScreen.tsx). Level is typed by hand |
| Reorder | Purchase orders to vendors; no suggested quantity described | Not confirmed | Draft PO on breach; AI uses velocity, seasonality and lead time (marketing); invoice, PO and GRN matched — [Gofrugal](https://www.gofrugal.com/retail/features/procurement-software.html) | — | Out, low, or under two weeks' sales; suggests a month; grouped by last supplier; WhatsApp send — [PharmacyAssist.cs:83-87](backend/src/GroceryKhata.Api/Ledger/PharmacyAssist.cs). Owner only. No lead time, seasonality or received-versus-ordered check |
| Expiry | Alerts, FIFO, expired report — [page](https://vyaparapp.in/pos-software/grocery) | Not confirmed here | Batch and expiry — [Gofrugal](https://www.gofrugal.com/inventory-management-software/reduce-dead-stocks.html) (search summary) | — | Strong but **medical UI only**: batches, earliest-expiry-first selling, block on expired, returns with credit note — [Batches.cs:176-215](backend/src/GroceryKhata.Api/Catalogue/Batches.cs), [ReturnsScreen.tsx](frontend/src/screens/ReturnsScreen.tsx). The `batches` screens are Medical, MedicineStock, Returns, Suppliers |
| Purchase from photo | PDF or image; phone QR upload, 5 files of 10 MB; item matching; "99.9%" appears only in video metadata; Windows app — [Vyapar](https://vyaparapp.in/ocr-scanner-software) | "Mira AI": party, item, HSN, tax; remembers corrected mappings; Incomplete Scans; mobile and web — [myBillBook](https://mybillbook.in/s/features/scan-and-record-bills/) | Not checked | Munim "under 120 seconds", hisabkitab from ₹2,999/yr — [Munim](https://themunim.com/billing-software/ai-purchase-bill-scanner/), [hisabkitab](https://hisabkitab.co/ai-accounting-software-for-small-businesses-in-india-(2026-guide)) (search summary, vendor) | Reader checks totals, MRP changes, expired lines — [InvoicePhotos.cs](backend/src/GroceryKhata.Api/Ledger/InvoicePhotos.cs). **Prompt says pharmaceutical distributors, and the button shows only for `medical`** — [SuppliersScreen.tsx:223](frontend/src/screens/SuppliersScreen.tsx). Needs AI keys |
| Stock audit | No workflow found | Not found | GoSure StockTake: assign by category and day, scan-only mode, discrepancy report, recount, bulk zero, count during open hours; "10.2 seconds an item" and "100% accuracy" are vendor claims — [Gofrugal](https://cdn-origin.gofrugal.com/inventory-app/stock-taking.html) | — | One long list, every product, no search, category filter, barcode or recount. Book quantity shown while counting. Direct API call, unsaved until the end — [StocktakeScreen.tsx](frontend/src/screens/StocktakeScreen.tsx) |
| Dead stock | Not found | Not found | Formula and advice — [Gofrugal](https://www.gofrugal.com/inventory-management-software/reduce-dead-stocks.html) (search summary) | Busy fast/slow report; Goclixy stock-age at 30, 60, 90 days (search summary) — [Busy](https://busy.in/accounting-software/retail-shop/kirana-store/), [Goclixy](https://saas.goclixy.com/blog/retail-shop-inventory-management-india) | None found (grep for dead, slow, non-moving: no relevant hits). Item report sorts by profit, low margin and no cost, so items that never sold probably do not appear — [ItemMarginScreen.tsx](frontend/src/screens/ItemMarginScreen.tsx) |
| Margin | Item and bill profit (Inventory report) | Profit reports | Landing-cost settings (case study) | — | Cost snapshot per line, moving average with free units, below-cost and thin-margin warning at the counter, item report — [Suppliers.cs:243](backend/src/GroceryKhata.Api/Ledger/Suppliers.cs), [BillScreen.tsx:405-412](frontend/src/screens/BillScreen.tsx) |

Further code facts:
- Stock loss reasons are Damage, Wastage, CountCorrection, Return and Other — [Product.cs:220](backend/src/GroceryKhata.Api/Catalogue/Product.cs). There is no home use, expired, theft or supplier shortage reason. Home use was flagged in the Shop inventory report and remains absent.
- There is no per-item way to say "I do not count this item". Stock always drives `isLow` and the store's availability.
- No multi-godown (earlier audit). myBillBook gates godowns at Pro — [pricing](https://mybillbook.in/pricing).
- Bill cancel exists. I did not trace its role policy.

### Inferences

**What "best" means here, in my words:** I can trust the stock number without a Sunday count; I type almost nothing when goods arrive; I find out what is leaking in rupees; I know what to order when the salesman comes; my money is not stuck in dead stock.

The deepest pain is probably not missing reports. Shops stop entering purchases, the number goes wrong, and then every report is ignored. So accuracy with low effort is the real contest. Coverage (share of sales with cost, share of items counted in 30 days) should be our shown health metric, as the Shop inventory report argued.

**Ranked features:**

| # | Feature | Impact | Effort | Class | Note |
|---|---|---|---|---|---|
| 1 | Open bill-photo reading to all trades: generic prompt, batch optional, new-item creation from master list, remembered mappings | Very high | S to M | Parity first | We are behind on this for the lead trades. Persist the AI cap before opening it |
| 2 | "Don't count this item" per item or shop | High | S | Parity plus | Also unblocks the store (next section) |
| 3 | Stocktake rebuilt: search, scan, category, saved draft, offline, only-differences, recount | High | M | Parity with Gofrugal, lead among small-shop apps | Blind mode hides book quantity for helpers |
| 4 | "5 a day" spot count: app picks a few high-profit or suspicious items, 2 minutes, no shop closure | High | S after 3 | Lead | Builds on the cycle-count idea in the inventory report |
| 5 | Loss in rupees: new reasons, monthly loss and % of sales, trend, by item | High | S | Lead | Feeds the existing P&L |
| 6 | Counter exception log: held then abandoned carts, cancels, big discounts, price overrides, by staff | High for shops with helpers | M | Lead among small-shop apps | Answers the Daily Mart pattern directly |
| 7 | Dead stock view: unsold for 30, 60, 90 days, cash stuck, actions (discount, return to supplier, push to customers) | Medium to high | S | Parity plus | Needs stock movements only |
| 8 | Reorder for everyone: rename off the pharmacy route, let helpers see it without costs, per-supplier visit day and lead time | Medium to high | S to M | Lead | Fits the salesman habit noted in the Buy and sell review |
| 9 | "Asked but not in stock" key at the counter; lost-demand list joins reorder | Medium | S | Lead | No rival doc found. Demand data no one else captures |
| 10 | Ordered versus received: compare the WhatsApp order with the bill photo, flag shortages and rate rises | Medium | M | Lead for small shops | Gofrugal does this for larger retail |
| 11 | Cost-rise guard: on purchase, show new margin, suggest price, reprint tags | Medium | S to M | Lead | MRP change flag exists for medical |
| 12 | Light expiry for kirana: month only, chosen categories, near-expiry list, FEFO and returns reused | Medium | M | Parity | Keep out of the way for shops that do not want it |
| 13 | Voice count: "aata das kilo" into the stocktake | Low to medium | M | Unproven | Sarvam exists; noise accuracy unknown |
| 14 | Multi-godown | Low now | L | Parity | Only if hardware pilots ask |

### Gaps
- No measured data on what share of Indian small shops keep item-level stock, or why they stop.
- No credible Indian kirana shrinkage figure. Treat 1.5 to 3% as an unsourced vendor number.
- Real accuracy of any bill reader on Indian FMCG or hardware wholesale bills, including ours, is unknown. Ours was written for pharmacy bills and has only been shaped for those.
- Marg's and Tally's stock audit, dead stock and reorder features were not confirmed.
- Whether a cross-shop mapping of item names raises data-sharing issues under our terms needs checking.

## Online store: rival offers, what brings orders, and what we have built

### Takeaway
A store link alone does not bring orders: Dukaan's early numbers show millions of stores and few orders, and 76% of owners in one small survey had no interest in going online. What works for a neighbourhood shop is existing customers ordering on WhatsApp or phone with delivery from the shop and credit, so we should build for that and not for discovery. Our order-to-bill-to-khata chain is the real asset, but guest checkout cannot use khata, and stores without counted stock will likely show every item as out.

### Cited Findings

**What rivals offer:**

| Item | Vyapar | myBillBook | Dukaan | WhatsApp Business catalogue | ONDC |
|---|---|---|---|---|---|
| Cost | Free to create — [guide](https://vyaparapp.in/guides/how-to-create-an-online-store-in-vyapar) | Help says all plans, advanced items limited — [help](https://knowledge.mybillbook.in/articles/0552184-how-to-set-up-an-online-store-in-mybillbook-billing); pricing page lists it from Plus | Conflict: free in India — [App Store](https://apps.apple.com/app/id1560859298); Gold ₹3,199 a quarter and 1.49% fee — [Techjockey](https://techjockey.com/detail/dukaan) (search summary) | App is free | Via a seller app; ₹0 to ₹2,000 a month per one guide — [Incorpx](https://www.incorpx.io/blog/register-business-ondc-digital-commerce) (search summary) |
| Store setup | Minimum order value and delivery charges, choose items, preview, editable share message — [guide](https://vyaparapp.in/guides/how-to-create-an-online-store-in-vyapar) | Logo, categories, link; UPI, cards, cash on delivery — [help](https://knowledge.mybillbook.in/articles/0552184-how-to-set-up-an-online-store-in-mybillbook-billing) | Themes, accept or edit orders, online payment (search summary) — [Kripesh Adwani](https://kripeshadwani.com/dukaan-review/) | About 500 items on the app, each reviewed by WhatsApp; third-party sources only — [Chatarmin](https://chatarmin.com/blog/whatsapp-business-katalog) (search summary) | — |
| Order handling | Confirmed order becomes a sale invoice; "Call Store" and "Send WhatsApp" — [guide](https://vyaparapp.in/guides/how-to-create-an-online-store-in-vyapar) | Dashboard tracking; invoice conversion not documented | Accept, reject, edit | Cart arrives as a chat message; business follows up on payment; a sent cart cannot be edited (vendor guide citing Meta) | — |
| Credit on order | None found | None found | None found | Manual | None found |

Absence of khata on orders is "not found in these docs", not proof.

**Dukaan and the store-link model:**
- By March 2021 it reported over 32 lakh stores and more than nine lakh orders — [Telangana Today](https://telanganatoday.com/dukaan-aiding-small-businesses-to-go-digital). That is under one order per store over its life to that date (my arithmetic, early and dated).
- Dukaan moved towards enterprise and D2C brands, undated — [The Hard Copy](https://thehardcopy.co/how-dukaan-aims-to-be-indias-shopify/) (search summary). It cut headcount about 70% looking for product-market fit — [The Ken](https://the-ken.com/story/dukaans-anti-shopify-pitch-finds-one-big-taker-and-many-small-sceptics/) (search summary, paywalled). A claimed shutdown of its core product comes from a low-quality aggregator and is unconfirmed — [Loot Drop](https://www.loot-drop.io/startup/2425-dukaan)
- Outlook Business says the dukantech wave (Dukaan, Bikayi, Khatabook) lost momentum, and tech helped mainly stores with a unique selling point — [Outlook Business, Nov 2024](https://www.outlookbusiness.com/corporate/kiranas-embrace-tech-to-counter-quick-commerce-threat)

**ONDC:**
- Retail orders fell from a 65 lakh peak in October 2024 to about 40 lakh in May 2025. No official 2026 retail total was found (search summary) — [Business Standard](https://www.business-standard.com/companies/news/ondc-ecommerce-failure-struggles-india-125050501101_1.html)
- About 1.16 lakh retail sellers in 630+ cities at 9 December 2025 — [Taxscan](https://www.taxscan.in/top-stories/ondc-strengthens-fair-and-open-ecommerce-access-for-small-sellers-msmes-and-womenled-enterprises-across-630-cities-1440311) (search summary). Blogs claiming 3 to 5 lakh conflict with this.
- Paytm reportedly removed its ONDC shopping icon (search summary) — [ThePrint](https://theprint.in/economy/three-yrs-since-launch-govt-backed-e-commerce-network-ondc-is-a-tortoise-running-with-the-hares/2659194)
- New in 2026: DigiDukaan, a B2B pilot for how kiranas buy stock, begun in Hyderabad in March 2026 via Qwipo; its 10,000+ retailer figure reads as promotional — [Lapaas](https://voice.lapaas.com/ondc-digidukaan-kirana-b2b/) (search summary)

**What actually brings orders, against quick commerce:**
- A 2026 Haryana paper puts kiranas at about 91% of grocery in 2025 and 86% in 2030 (Redseer), and quick commerce's kirana-sourced sales at 21% of its 2024 sales. Datum, 3,000 adults in ten cities: 46% of quick-commerce buyers reduced kirana buying. All secondary, cited in — [Sawan and Maggu, NRFHH 2026](https://www.nrfhh.com/index.php/journal/article/download/3314/1930/7435)
- The threat is concentrated. Haryana had 333 dark stores in July 2026, 74.5% in Gurugram and Faridabad; 15 smaller cities had 7.2% — [same](https://www.nrfhh.com/index.php/journal/article/download/3314/1930/7435)
- In Patil's Pune survey (n = 25 owners, very small): 60% combined digital payments, WhatsApp or phone orders and home delivery, 48% delivered regularly, 4% built an app, 76% had no interest in moving online — [same](https://www.nrfhh.com/index.php/journal/article/download/3314/1930/7435)
- The same paper rates credit and small loose purchases as low vulnerability, and proximity, price and assortment as high — [same](https://www.nrfhh.com/index.php/journal/article/download/3314/1930/7435)
- An Indian Chamber "small sample" survey, size not stated: 100% cite a loyal customer base relying on credit, 87% sachets and budget items, 73% personal service, 67% wholesaler relationships — [Indian Chamber](https://indianchamber.org/upload/page/pdf/quick-commerce.pdf). Treat as direction only.
- A real delivery promise from one Delhi shop: free above ₹200 within 1 km, above ₹500 within 2 to 3 km, 30 minutes within 2 km, orders on WhatsApp Business — [Outlook Business](https://www.outlookbusiness.com/corporate/kiranas-embrace-tech-to-counter-quick-commerce-threat)
- Quick-commerce tier-2 economics are questioned: low density, small tickets, low frequency (JM Financial, search summary) — [Outlook Business](https://www.outlookbusiness.com/amp/story/in-depth/blinkit-goes-big-in-smaller-cities-can-it-sustain-in-kirana-strongholds). Blinkit reportedly plans 3,000 dark stores by March 2027 with a top-city focus — [CIOL](https://www.ciol.com/news/blinkit-plans-3000-dark-stores-by-march-2027-keeps-focus-on-top-cities-10576163) (headline only)

**WhatsApp API cost:**
- Billing is per delivered template since 1 July 2025. India marketing is about ₹0.86 a message from 1 January 2026; utility about ₹0.115 to ₹0.16, free inside an open service window. Third-party figures that differ slightly — [MyOperator](https://myoperator.com/blog/whatsapp-business-api-pricing-india-2026), [eCorpIT](https://ecorpit.com/whatsapp-business-api-cost-india-d2c-2026/) (search summary). BSP fees are extra.

**What we have built ([StoreEndpoints.cs](backend/src/GroceryKhata.Api/Planner/StoreEndpoints.cs), [StoreApp.tsx](frontend/src/screens/store/StoreApp.tsx), [MyStoreScreen.tsx](frontend/src/screens/MyStoreScreen.tsx)):**

Working:
- Guest checkout with no account, aisle browsing, photos, MRP strike-through, Hindi toggle, QR poster, WhatsApp share, stock reservation, private status link, "WhatsApp the shop" button.
- Order to bill to khata: on delivery the customer is matched by phone or created, and the bill is posted with paid amount and mode — [OrderEndpoints.cs:182-212](backend/src/GroceryKhata.Api/Planner/OrderEndpoints.cs). Rivals document invoice conversion at best.
- Logged-in households get more: substitute approval and "order again" — [PlanHomeScreen.tsx:59-65](frontend/src/screens/planner/PlanHomeScreen.tsx), [PlannerEndpoints.cs:24](backend/src/GroceryKhata.Api/Planner/PlannerEndpoints.cs).

Missing or wrong:
- **Likely blocker:** an item is orderable only if `Stock - Reserved > 0`, and the cart clamps to that — [StoreApp.tsx:134,177](frontend/src/screens/store/StoreApp.tsx). Opening stock from the picker is optional — [ProductEndpoints.cs:115](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs). So a shop that does not count stock would show everything out. Inferred from code, not run.
- **Guest orders are hard-set to cash** (`Payment = OrderPayment.Cash`, line 166), with no khata choice at checkout. The shopkeeper can still post to khata at delivery.
- **Trust gap:** the guest's phone is unverified, and the bill matches a customer by that phone. Someone typing a regular's number could lead to a debt on the wrong ledger if the shop chooses khata. It is the same family as the mistyped-phone exposure.
- No item search in the store (no search input in `Catalogue`). Items appear only after choosing an aisle, with no favourites or best sellers.
- No minimum order, delivery charge, free-delivery threshold, radius, opening hours or closed flag (grep: no hits). `Slot` is free text. Vyapar has minimum order and delivery charges.
- No payment at checkout. A pay page exists (`GetPayAsync`) but the status page does not link it.
- No "order again" on the guest store: only links to past orders.
- No status message to customers: `OrderEndpoints.cs` has no WhatsApp or notify call to the customer. They must reopen the link.
- Inbound WhatsApp works only for people with a Grocery Khata account; others are told to create one, and it needs Meta keys — [WhatsAppOrders.cs:144-149](backend/src/GroceryKhata.Api/Planner/WhatsAppOrders.cs). So an ordinary customer cannot order that way.
- Store URL is `/#/s/{slug}` — [MyStoreScreen.tsx:11](frontend/src/screens/MyStoreScreen.tsx). A hash route gives no per-shop link preview (inference).
- `Features.Store` appears only in plan lists, never on an endpoint (grep). This confirms the earlier unconfirmed gap for Store. `RequireFeature` does exist for others.
- Bill receipts carry no store link — [en.ts:329-337](frontend/src/i18n/en.ts). The manifest has no `share_target` — [vite.config.ts](frontend/vite.config.ts).

**A cheap route for WhatsApp orders:** an installed PWA can register as a share target and receive text and files. Audio is not explicitly confirmed, and support is limited — [MDN](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest/Reference/share_target)

### Inferences

**What "best" means here:** orders from people I already know, in the WhatsApp they already use; I promise what I can deliver; credit works as it does at the counter; no extra typing, because the order becomes the bill and the khata entry.

**Positioning against quick commerce:** do not compete on minutes or price. Compete on credit, no minimum, loose and sachet items, "the shop knows you", substitution with consent, and a promise such as "by 30 minutes within 2 km". In towns with no dark stores, the competitor is the phone call, so the app must be easier than phoning. The evidence is thin and small-sample but consistent in direction.

**Do not build:** ONDC integration, WhatsApp catalogue sync (500-item cap, no khata, adds review work), themes, custom domains, or a shop discovery marketplace. Recheck DigiDukaan later, on the buying side.

**Cost check (my arithmetic):** 500 customers x 4 marketing nudges a month at ₹0.86 is about ₹1,720 a month, more than the ₹999 Silver plan costs in a year. Two utility updates per order at about ₹0.12 are cheap. So order updates can go through the API once approved, but repeat-order nudges should be shopkeeper-tapped `wa.me` messages or a paid pack.

**Ranked features:**

| # | Feature | Impact | Effort | Class | Note |
|---|---|---|---|---|---|
| 1 | Fix availability: uncounted items stay orderable, and the shop marks "out today" | Blocker | S | Fix | Shares work with stock item 2 |
| 2 | Share to Grocery Khata: long-press a WhatsApp message, photo or voice note, share to the app, get a draft bill with the customer matched | Very high | M | Lead | Reuses the AI order reader. No Meta approval or per-message fee. Test on low-end Android |
| 3 | Khata at checkout for verified regulars: signed link from the shop's own message or bill, no OTP; credit limit respected; guests stay cash | Very high | M | Lead | Also closes the phone-spoof gap |
| 4 | Item search, plus "your usual" and best sellers on the first screen | High | S | Parity plus | Search is table stakes |
| 5 | Order again on the guest store, by remembered phone or signed link | High | S to M | Lead for shop stores | Reuses planner logic |
| 6 | Delivery promise: minimum order, free above, charge, hours, closed, slot chips, shown as one line | High | M | Parity | Charge must flow to the bill and GST correctly |
| 7 | Status in WhatsApp: shop taps `wa.me` now ("packed, coming in 20 minutes"), API utility message later | High | S then M | Parity | |
| 8 | Pay after packing: UPI link for the final amount on the status page and message | Medium to high | S | Parity | Uses existing pay page; matching remains manual |
| 9 | Store link in every receipt and reminder, plus counter sticker | Medium to high | S | Lead on cost | Distribution through existing customers |
| 10 | Path URL with a per-shop link preview | Medium | S to M | Parity | Better WhatsApp sharing |
| 11 | Order-and-pack mode: pick list, one tap pack and deliver, loud ring | Medium | S to M | Parity plus | Earlier report |
| 12 | Delivery round: batch orders, helper's phone link, collect cash | Low to medium | M | Lead | `Trips` exists for service; wait for demand |
| 13 | Enforce `Features.Store` | Commercial | S | Fix | |

### Gaps
- Conversion data for any Indian shop store: orders per store per month, repeat rate. Only Dukaan's 2021 totals were found, and those are vendor figures with no recent update.
- Current quick-commerce fees and minimums: search returned nothing reliable. The Business Standard tier-2 article returned HTTP 403.
- Whether myBillBook's store syncs stock or converts orders to invoices was not confirmed.
- Meta's own catalogue limits were not read. Figures are third-party.
- Whether Dukaan's core product is still sold to small merchants is unresolved.
- No A/B evidence on repeat-order nudges for neighbourhood shops.
- Whether WhatsApp's Android share sheet passes voice notes to a PWA needs a device test.
- Rival apps may have credit-on-order paths not shown in their docs. Check hands-on before claiming a first.

## Signature features that are hard to copy

### Takeaway
Five combinations stand out, and each relies on something rivals lack in one place: a customer-visible ledger, trade master lists, or per-customer item history. None is a moat yet, because none is proven in a shop, and single pieces such as OCR are easily copied. Their strength is the chain.

### Cited Findings
Evidence for the building blocks:
- Ledger integrity, disputes and customer view — [app_current_state.md](research_notes/Grocery%20Khata%20competitive%20winning%20strategy/app_current_state.md)
- Credit is a low-vulnerability loyalty anchor — [NRFHH 2026](https://www.nrfhh.com/index.php/journal/article/download/3314/1930/7435)
- Rivals' OCR exists, with per-account remembered mappings — [myBillBook](https://mybillbook.in/s/features/scan-and-record-bills/), [Vyapar](https://vyaparapp.in/ocr-scanner-software)
- Refill-gap logic from khata bills exists for medicine — [PharmacyAssist.cs:31-34](backend/src/GroceryKhata.Api/Ledger/PharmacyAssist.cs)
- Trade logic at the bill exists: tablets from a strip, TMT bars to kg, size picks, serials, tinted lines, transport charges — [BillScreen.tsx](frontend/src/screens/BillScreen.tsx)
- Gofrugal's audit story shows shrink control sells, but in a heavier product — [Daily Mart](https://cdn-origin.gofrugal.com/customers/daily-mart.html)

### Inferences

All of this section is my judgement.

| # | Signature | Chain | Why rivals find it hard | First proof in the pilot | Builds on |
|---|---|---|---|---|---|
| 1 | **WhatsApp to khata in one step** ("Likh do") | Customer's message, voice or photo; draft bill; substitute consent; posted to a khata the customer can see and dispute; reminder | Billing apps have stores but no customer-side ledger; ledger apps have no orders; quick commerce has no credit | Share of a shop's WhatsApp orders billed in under 60 seconds, with no disputes | Store 2, 3, billing 4 |
| 2 | **Bill to shelf** | Supplier photo; line matched to master item with Hindi name and HSN; moving cost; margin alert; new tag; supplier khata; Tally Purchase voucher | OCR copies fast, but the canonical trade lists and the end of the chain take longer. A shared alias table improves with each shop, if privacy allows | Minutes per 30-line bill; share of lines needing no correction | Stock 1, 11, Tally plan |
| 3 | **Believable stock** ("stock ka khata") | Append-only movements; "5 a day" counts of high-profit items; loss in rupees; staff exception log; P&L line | Needs ledger discipline and cost snapshots. Small-shop apps treat stock as a number, and heavy ERPs need trained staff | Variance found in rupees in 30 days; counts done per week | Stock 3 to 6 |
| 4 | **Trade-aware counter** | One fast screen that changes by trade: `₹20` loose and scale labels for kirana, strip-loose and FEFO for medical, tints and painter commission, sizes, serial with warranty, site and transport | Generic item models cannot express this without a rewrite | Seconds per bill by trade, against Vyapar and myBillBook in a stopwatch test | Billing 3, 7, 12 |
| 5 | **The shop remembers your household** | Per-customer item gaps from khata bills; shop-approved "your usual is due" draft sent by `wa.me`; one tap to order; on khata | Only credit customers give named, item-level history at scale. POS apps mostly see walk-ins, and quick commerce cannot give credit. Medicine refills are already coded | Repeat orders per customer per month | Store 5, billing 8, `/refills` |

Honest limits:
- #1 and #5 depend on shops wanting orders at all, and 76% in a 25-owner survey did not want to go online. The framing must be "your WhatsApp, less typing", not "go online".
- #2 needs real AI keys, cost control and evidence on non-pharmacy bills. It is the most copyable.
- #3 sells best to shops with helpers, and a one-person shop may not care about the exception log.
- #4 is the best fit for the hardware and paint lead. #1 and #5 are the kirana defence.
- A funded rival could copy any single link in months. What is slow to copy is customer-side trust, trade data and the habit of daily use. Those have to be earned in shops, so sequencing matters more than the list.

**Suggested first slice for the pilot, once the safety stage is done:** local receipt plus thermal print; keyboard and customer finder fixes; bill photo for all trades; "don't count this item"; store search; share to Grocery Khata; seconds-per-bill timer. By my estimates that is about 4 to 6 weeks of solo work, and it should be checked against the five basics already in the strategy report, since printing overlaps.

### Gaps
- No shopkeeper interviews support these. Test the five as plain-language offers with 10 shops before building #3 or #5 fully.
- Whether any rival already has a customer-side ledger with item disputes was not tested hands-on.
- Cross-shop alias learning needs a privacy and terms review.
- Willingness to pay for any signature feature is unknown, including whether #2 or #3 can justify a trade pack.
