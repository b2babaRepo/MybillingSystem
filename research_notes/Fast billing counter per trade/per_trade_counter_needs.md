# Fast billing counter needs per retail trade (India, 2024-2026)

Note on sources: almost all trade-specific evidence is vendor marketing (GoFrugal, Vyapar, myBillBook, Tally, BUSY, LOGIC ERP, RoyalPOS, DineOpen, Fyond/GoClixy, Omunim listings). Feature claims are vendor-stated, not independently verified. I found no independent timing studies of Indian counters.

## What must differ per trade on the billing counter, and what can be one shared design?

### Takeaway
A shared counter frame works for every trade: one search/scan box, a cart, totals, tender, hold/resume, print or share. The differences sit in the line-item model: weight lines (kirana, sweets), variant lines (garments), unit and price-level lines (hardware), service lines with a staff member attached (salon), and computed gold lines (jewellery: weight × rate + making + wastage + stones, minus old gold). Build trade "line types" and keep the shell common.

### Cited Findings
**Kirana / grocery**
- Item master flags each item as unit-based or weight-based, and that flag drives billing. Scales print a barcode carrying item code + weight or price (PLU / EAN-13 / custom), and the POS reads the amount from the scan. Scales can also be linked live so weight enters the bill directly. GoFrugal suggests pre-weighing and labelling fast movers before peak hours. Speed claims are qualitative only ("superfast billing"); no numbers given — [GoFrugal weight+barcode billing](https://www.gofrugal.com/billing-software/barcode-weight-based-billing-pos.html)
- GoFrugal kirana counters advertise integrated scales and multiple payment modes. Its supermarket page describes billing loose items by weighed quantity — [GoFrugal kirana](https://gofrugal.com/retail/supermarket-pos/kirana-store-software.html); [GoFrugal supermarket](https://gofrugal.com/retail/supermarket-pos)
- Split tender (several payment modes on one bill) is listed by GoFrugal — [GoFrugal billing management](https://www.gofrugal.com/billing-management)
- Vyapar: set a per-kg or per-litre rate once and the price follows the weight or quantity sold — [Vyapar grocery](https://vyaparapp.in/grocery-billing-software)
- Hold/resume bill is advertised by Vyapar and myBillBook. Not confirmed for GoFrugal (search result summary only, unverified).
- MRP vs selling price: no source found on how vendors show MRP alongside selling price at the counter (gap).

**Clothes / garments**
- Each size-colour combination is its own stock line under one style (Tally, BillClap), with a barcode per variant and tag printing from the software (Tally, Accountune). BillClap blocks invoices on out-of-stock variants — [Tally garment](https://tallysolutions.com/billing-software/garment/); [BillClap](https://www.billclap.com/billing-software-for-garment-stores); [Accountune](https://accountune.com/garment-store-billing-software)
- Exchange: BUSY gives the example of swapping a kurti from size M to L — [BUSY garments](https://busy.in/accounting-software/garments/)
- Alteration: LOGIC ERP lists an "integrated alteration module". This was the only alteration feature found — [LOGIC ERP apparel](https://www.logicerp.com/retail/apparel-retail-software)
- Accountune states apparel GST is 5% up to ₹2,500 per piece and 18% above that. This is a vendor claim; check it against current notifications, because the GST rate structure changed in 2025. Either way, the counter needs per-line, price-dependent GST — [Accountune](https://www.accountune.com/best-billing-software-for-garment-shop)

**Electrical / hardware**
- Mixed units (metre for wire, box for MCBs, piece), purchase-to-sale unit conversion, and stock counts that stay correct across units — [Vyapar electrical](https://vyaparapp.in/free/billing-software-for-retail-shop/electrical)
- Retail / wholesale / contractor price levels, quotations that convert to invoices, and shelf-label printing — [Blueprimes](https://blueprimes.com/?p=1944)
- Multiple pricing levels for one product, and units in kg, pieces, sq ft and litres — [GoFrugal hardware](https://www.gofrugal.com/retail/specialized-retail-pos/hardware-shop-software.html)
- Contractor billing, multiple units, serial-number and warranty tracking — [BUSY electrical](https://busy.in/accounting-software/electrical-shop/)

**Beauty / cosmetics / salon**
- Services and products on one bill; staff assigned to services; commission and attendance tracking — [Vyapar salon](https://vyaparapp.in:443/free/billing-software-for-retail-shop/salon)
- myBillBook covers GST invoices for services and products but says stylist commission workflows should be evaluated separately (a weaker fit) — [myBillBook salon](https://mybillbook.in/s/billing-software-for-retail-shop/salon/)
- Salvio listings mention split payments, configurable commission rules, and splitting one service across stylists. The listing site accepts paid placement — [iTechGuides Salvio](https://www.itechguides.com/products/salvio/)
- Invoay: appointments, 5% GST billing, memberships, staff commission, WhatsApp reminders — [Invoay](https://invoay.com/salon-software-india/)

**Sweets / bakery / mithai**
- Petpooja Invoice connects to the weighing scale, works out GST, and keeps batch/expiry per item — [Petpooja bakery template](https://blog.petpooja.com/templates-checklist/bakery-sweet-shop-bill-format-template/)
- Petpooja's box checklist says net quantity on the label is the food weight, excluding tray and packaging. This matters for tare handling at the scale — [Petpooja sweet box checklist](https://blog.petpooja.com/templates-checklist/sweet-box-packaging-labelling-checklist/)
- RoyalPOS: touchscreen billing with mithai priced by weight, KDS/token display, and gift boxes as combos — [RoyalPOS](https://royalpos.in/sweet-shop-pos-software)
- DineOpen: auto-calculation of boxes and packaging — [DineOpen sweet shops](https://www.dineopen.com/for/sweet-shops)
- Quick buttons for best-selling sweets are recommended — [Billberry](https://billberrypos.com/?p=8896)
- LOGIC ERP supports counter, platform, hanging, price-computing and label-printing scales — [LOGIC ERP scale guide](https://www.logicerp.com/retail-pos-software/features/pos-integrated-weighing-scale)
- Petpooja's documentation on its own kg/250 g quick-quantity buttons and combo boxes was not found (gap).

**Jewellery**
- Price = net weight × day's gold rate + making + wastage % + stone value. HUID is stored per piece at stock-in (scanned or typed) and printed on the invoice. The rate is set daily (manually or from a feed) and can be overridden per bill; past bills keep their original rate. Old gold: weight + purity → melt value at current rate, minus a refining deduction of about 3-5%, credited against the new purchase. GST is 3% on gold and 5% on making/wastage (vendor-stated) — [Fyond (formerly GoClixy)](https://fyond.com/blog/jewellery-shop-billing-huid-gram-pricing-india)
- Making charge can be fixed, a percentage, or per gram — [Tally jewellery](https://tallysolutions.com/billing-software/jewellery/); per category, with stone costs separate — [Vyapar jewellery](https://vyaparapp.in/pos-software/jewellery)
- Bills should show the rate used and not change when the rate changes later — [myBillBook blog](https://mybillbook.in/blog/?p=10066)
- Record the sale and the old-gold exchange separately for accounting and tax — [GIMBooks](https://www.gimbooks.com/blog/best-jewellery-billing-software/)
- Omunim: barcode/RFID tag labelling, billing by weight, wastage, purity, karigar management, repair and estimate formats (third-party directories) — [Techjockey](https://www.techjockey.com/detail/omunim-accounting-software); [Capterra](https://www.capterra.in/software/1028283/omunim)

### Inferences
- Shared design: search/scan box, cart, hold/park, split tender, customer/khata, print/WhatsApp. Per-trade parts: the line-type editor (weight, variant picker, unit + price level, staff picker, gold calculator), quick-tile sets, and the extra bill sections (old gold, alteration, token number).
- Kirana and sweets share the weight engine: scale input, label barcode parsing, and per-kg rate. Sweets adds 250 g / 500 g / 1 kg tiles, boxes and tokens.
- Jewellery needs a "rate of the day" header, and it is the only trade where a line price is calculated rather than looked up.

### Gaps
- How MRP versus selling price is displayed or enforced at the kirana counter: no source found.
- Petpooja's own sweet-shop counter features (quick weight buttons, token, combos): not documented in what I found.
- Ginesys and Wondersoft counter design: not researched (ran out of tool budget).
- How alterations are charged and tracked on garment bills.

## What search keys do staff actually use in each trade?

### Takeaway
The evidence points to barcode or tag scan wherever goods carry labels (garments, packaged grocery, jewellery tags/HUID, scale-printed weight labels), and to tiles or short codes for unlabelled goods (sweets, loose kirana). Hardware and salon depend on name search plus category. No source documents which keys staff actually use; this answer comes from feature lists.

### Cited Findings
- Grocery/weight: EAN-13, PLU and custom barcode formats are supported, and the scale label encodes item + weight/price — [GoFrugal](https://www.gofrugal.com/billing-software/barcode-weight-based-billing-pos.html)
- Garments: a barcode tag per size-colour variant — [Tally garment](https://tallysolutions.com/billing-software/garment/); [Accountune](https://accountune.com/garment-store-billing-software)
- Jewellery: a barcode/RFID tag per piece, plus the HUID stored per piece — [Omunim on IndiaMART](https://m.indiamart.com/omuniumsoftware/tag-printing-services.html); [Fyond](https://fyond.com/blog/jewellery-shop-billing-huid-gram-pricing-india)
- Sweets: quick-access buttons for best sellers and touchscreen tiles — [Billberry](https://billberrypos.com/?p=8896); [RoyalPOS](https://royalpos.in/sweet-shop-pos-software)
- Hardware: barcode and shelf labels are offered, but many SKUs are unlabelled — [Blueprimes](https://blueprimes.com/?p=1944)

### Inferences
- Salon: likely service menu tiles by category plus staff selection. Hardware: likely fuzzy name, size and spec search (for example "wire 1.5 sqmm"). Both are unverified.
- HUID is probably a lookup and print field rather than the main counter scan key; the per-piece tag barcode is the scan key (inferred from the Fyond workflow).

### Gaps
- No field study of the search keys staff actually use in Indian shops.
- Typical bill sizes (lines per bill) and peak-hour throughput per trade: no sources found.

## What evidence exists on speed (scanner vs typing, tiles vs search), and general POS UX?

### Takeaway
The evidence is thin. The best data is old US government pricing audits showing scanned prices are more accurate than keyed prices. There is no rigorous Indian or tiles-versus-search timing study. For web POS, HID keyboard-wedge scanners are standard and are detected by keystroke timing.

### Cited Findings
- FTC study: scanner price errors about 5% vs 16% for prices keyed manually into a register (pricing accuracy, not speed; dated) — [Supermarket News on FTC study](https://www.supermarketnews.com/grocery-operations/ftc-study-supermarketscanning-is-most-precise)
- A federal report found scanners usually produce fewer errors than manual entry, though individual stores can still have significant scanner errors — [Report on accuracy of checkout scanners](https://corpora.tika.apache.org/base/docs/govdocs1/172/172190.html)
- Supermarket training study: CBT-trained cashiers scanned 88.1% of items vs 86.1% for the control group, and had lower cash variance (US$287 vs US$651). Figures are from the search summary; the primary source was not opened — [Virginia report](https://rga.lis.virginia.gov/Published/1991/HD20/PDF) (unverified)
- The claim of "1 error per 300 keystrokes" for manual entry appears in vendor blogs with no primary source (unverified).
- Keyboard-wedge scanners appear as a keyboard, so scans work in any app; UWP's native API needs HID POS mode instead — [Microsoft Learn](https://learn.microsoft.com/en-us/windows/uwp/devices-sensors/pos-barcodescanner-configure)
- Shopify POS: an HID scanner may first be detected as a keyboard, and the device type has to be changed in the app — [Shopify help](https://help.shopify.com/en/manual/sell-in-person/hardware/barcode-scanners/hid-scanners)
- Browser detection: onScan.js notes scanners type about 1 character per 10 ms, and its default timeout is 130 ms. simple-barcode-scanner uses a 50 ms maximum gap. sequence-listener uses 75 ms and a minimum length of 5. onScan also handles paste-mode scanners — [onScan.js](https://github.com/axenox/onscan.js); [simple-barcode-scanner](https://www.npmjs.com/package/simple-barcode-scanner); [sequence-listener](https://github.com/kegi/sequence-listener)
- Split tender — [GoFrugal](https://www.gofrugal.com/billing-management); hold/resume — Vyapar and myBillBook (search summary, unverified)

### Inferences
- Design pattern for a web counter: keep focus on one input. Treat a fast keystroke burst ending in Enter as a scan (add to cart, or qty+1 on repeat); treat slower typing as search (short code, name, transliterated Hindi). Expose a command palette and function keys for power users, and large tiles for low-literacy staff.
- Tiles suit small, fixed, unlabelled catalogues (sweets, salon services). Search and scan suit large catalogues (hardware, grocery). This is reasoning, not a measured result.

### Gaps
- No NN/g or Baymard research specific to POS counters was retrieved. I did not verify Square/Shopify POS design notes on tiles vs search.
- No studies on accessibility for low-digital-literacy shop staff in India (icons, vernacular labels, voice) were found within the tool budget.
- Ginesys, Wondersoft, Kanak and GoFrugal vertical demos (YouTube) were not reviewed.
