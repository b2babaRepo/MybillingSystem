# Multi-trade shop needs: grocery, water supply, beauty, sweets (as of 2 Nov 2026)

Researcher scope: kirana, 20 L water can / RO jar delivery, salon / beauty parlour, mithai and namkeen shops. Sources are mostly secondary (vendor blogs, tax-guide sites), labelled as such. A short search budget (about 10 calls) was used. Items marked [UNVERIFIED] come from the researcher's background knowledge or a single weak source, and need checking against the CBIC rate notifications (Notification 9/2025 and 10/2025-Central Tax (Rate), effective 22 Sep 2025) before shipping as defaults.

## Units, pricing, GST and HSN/SAC per trade

### Takeaway
After GST 2.0 (22 Sep 2025), all four trades sit mostly at 0% or 5%. Sweets/namkeen are 5% (HSN 2106), 20 L drinking water is 5% (HSN 2201), and salon services are 5% without ITC (SAC 9997xx). Retail cosmetics and some grocery items may still be 18%. The app needs per-item rates, and also a per-shop "services at 5% without ITC" setting.

### Cited Findings
- Sweets: traditional mithai under HSN 2106 90 was already 5% and did not change in Sep 2025. Namkeen/bhujia/mixture moved from 12% to 5% under GST 2.0 from 22 Sep 2025. Notification 9/2025-IT (Rate) Schedule I is cited (secondary) — [Busy: GST on sweets](https://busy.in/gst-rates/sweets/); [Petpooja blog](https://blog.petpooja.com/finance-compliance/gst-on-sweets-and-festive-food-full-list/); [Taxclue snacks](https://taxclue.in/gst-on-snacks). Some older pages still show 12% for namkeen. Treat those as outdated.
- 20 L drinking water: cut from 12% to 5% by the 56th GST Council, effective 22 Sep 2025. Other plain packaged water under heading 2201 went from 18% to 5%, and both now sit in one entry at S. No. 103 of Notification 10/2025-CT (Rate) (secondary) — [PrintWeek](https://printweek.in/news/gst-rates-to-be-cut-on-20-litre-water-bottles-exercise-books-to-5-59519); [WB Commercial Tax monthly update Sep 2025 (state govt PDF)](https://comtax.wb.gov.in/GST/GST_PPU/Monthly%20GST%20Updates[Part%20B]_Rate_September%202025_20251008.pdf). The 12% rate came in on 18 Jan 2018 (cut from 18%) — [howtoexportimport](https://howtoexportimport.com/Revised-GST-rate-on-Drinking-water-packed-in-20-li-8406.aspx). Conflict: a Bajaj Finserv page (June 2026) still says 18% for packaged water — [Bajaj Finserv](https://www.bajajfinserv.in/gst-on-water-supply). This looks outdated.
- 20 L HSN: 2201 10 10 is mineral water and 2201 90 is other (sources vary on which 8-digit code 20 L jars use) [UNVERIFIED] — [Busy HSN 22011010](https://busy.in/hsn/hsn-22011010.md).
- Salon services: beauty and well-being services cut from 18% to 5% without ITC from 22 Sep 2025 (56th Council). Codes: SAC 999721 (hairdressing/barber), 999722 (cosmetic, manicure, pedicure), 999729 (other beauty). Retail products are taxed as goods at their own rate — [Taxgarden 2026](https://taxgarden.in/blog/gst-on-beauty-salon-parlour-spa-services-india-2026); [Invoay](https://invoay.com/Blog/gst-cut-2025-salon-wellness-services-now-at-5/); [MioSalon blog, 18 Sep 2025, updated 24 Oct 2025](https://blog.miosalon.com/gst-rate-cut-2025-what-salon-wellness-businesses-need-to-know/). Under 5%, salons can no longer claim ITC on products, rent or utilities (MioSalon). Conflict: MioSalon says everyday grooming products (shampoo, hair oil, face powder) also fell to 5%, yet says standalone product sales stay at 18%. Make-up and other cosmetics are commonly 18% [rate per product UNVERIFIED]. The user's brief says "18% services GST", which is now outdated: services are 5%.
- Loose goods: Vyapar's grocery POS links to digital weighing scales and auto-captures weight. Prices can be set per kg, gram or dozen, and Vyapar generates barcodes for loose items — [Vyapar grocery POS](https://vyaparapp.in/pos-software/grocery); [Vyapar vegetable shop](https://vyaparapp.in/free/billing-software-for-retail-shop/vegetable-shop); [Vyapar barcode](https://vyaparapp.in/free/inventory-management-software/barcode).
- Expiry: Vyapar handles expiry inside batch tracking, prompts for a batch at sale (FIFO/FEFO) and shows an "Expiring Stocks" widget — [Vyapar expiry guide](https://vyaparapp.in/guides/how-to-add-expiry-dates-of-items-in-vyapar-app). myBillBook offers custom attributes such as weight and an item batch report with mfg and expiry dates (vendor page) — [myBillBook inventory](https://freetrial.mybillbook.in/best-inventory-management-software.html).

### Inferences
- Units needed: kirana — kg, g, L, ml, piece, packet, dozen. Water — can/jar (piece) plus a separate deposit line. Beauty — service (fixed price), optional duration in minutes, ml/piece for products. Sweets — kg/g (sold in 250 g / 500 g / 1 kg multiples), piece, box.
- Kirana GST mix [UNVERIFIED, from general knowledge of the post-Sep-2025 schedule]: loose unbranded rice, atta, dal, fresh vegetables, milk and curd/paneer (loose) are 0%. Pre-packaged labelled staples, sugar, tea, edible oil, ghee, butter, soaps, toothpaste and shampoo are mostly 5%. Some items such as aerated drinks are 40% and some cosmetics 18%.

### Gaps
- No primary CBIC notification text was fetched. Every rate must be confirmed against notification 9/2025-CT(R) Schedule I/II and 10/2025.
- The exact 8-digit HSN for 20 L jars (2201 10 10 vs 2201 90 90) is not confirmed.
- Whether a jar deposit attracts GST: a refundable security deposit is generally not consideration until it is forfeited [UNVERIFIED, no source found].

## Customers, credit and recurring orders (water, kirana, beauty, sweets)

### Takeaway
Water is the most subscription-like trade: daily or alternate-day cans on routes, a refundable jar deposit per connection, and a monthly bill. Kirana runs on khata (monthly credit to regular households). Beauty runs on appointments, memberships and packages. Sweets runs on walk-in cash plus festival advance and bulk orders.

### Cited Findings
- Water: BookWater (Chennai) sells 20 L cans on a subscription model, at Rs 55/can in Oct 2022 — [YourStory 2022](https://nextjs-prod.yourstory.com/2022/10/delivery-startup-bookwater-can-water-quality-iot-technology-chennai). New connections are issued against a refundable jar deposit (supplier page) — [jar product page](https://lagori.lovable.app/products/jai-hind-20-litre-jar). Water software (MilkMaster, vendor claims) offers a per-account deposit ledger, alerts for overdue jars, and a deposit refund workflow with approval — [MilkMaster water delivery](https://milkmaster.co/industries/water-delivery). Aggregator apps include Trishna (government OpenForge project, aimed at aggregating unorganised water suppliers) — [OpenForge Trishna](https://openforge.gov.in/projects/trishna) — and the Agua India dealer app — [App Store](https://apps.apple.com/app/id1503679371). WhatsApp ordering for RO/packaged-water plants is promoted for 2026 (vendor blog) — [RichAutomate](https://richautomate.in/blog/whatsapp-packaged-drinking-water-plant-india-2026).
- Beauty: MioSalon advertises GST billing, memberships, packages, reward points, rebooking, WhatsApp/SMS campaigns, retail inventory and tracking of products used in-house — [MioSalon blog](https://blog.miosalon.com/gst-rate-cut-2025-what-salon-wellness-businesses-need-to-know/).
- Sweets: Vyapar's sweet-shop page offers batch-wise production and expiry dates for laddu, barfi and milk sweets, near-expiry alerts, festival combo packs, festival advance-order booking with scheduled delivery, bulk/combo rates, festive greetings on invoices, and low-stock alerts for raw ingredients. It has no recipe or BOM feature — [Vyapar sweet shop](https://vyaparapp.in/free/billing-software-for-retail-shop/sweet-shop).
- Kirana: Vyapar is mobile-first and suits single kirana stores. A third-party review says a growing chain will outgrow it — [ITSupplyChain 2026](https://itsupplychain.com/10-best-billing-software-for-retail-shops-in-india-2026/).

### Inferences
- Water must-haves: customer route/area, daily delivery log (cans delivered and empties returned), a jars-outstanding balance, deposit received and refunded, a monthly auto-bill (cans x rate), and khata dues. Customers are households, offices and shops.
- Beauty must-haves: separate service and product items, appointments by staff and time slot, staff commission (percent or fixed per service), prepaid packages and memberships with balance redemption, and customer history. Mostly walk-in or UPI with little credit [inference].
- Sweets must-haves: weight billing (scale), shelf-life days per item (milk sweets 1-3 days, dry sweets and namkeen longer [UNVERIFIED]), made-in-house items (production entry adding stock, optionally consuming raw materials), and festival pre-orders (Diwali, Raksha Bandhan) with bulk corporate gift boxes.
- Kirana must-haves: khata with WhatsApp reminders (Khatabook-style), loose items by weight, barcodes for packaged items, expiry/batch, and home-delivery orders.

### Gaps
- Khatabook's and myBillBook's trade-specific pages, and salon apps' commission features, were not fetched directly.
- No independent data on typical credit periods or deposit amounts (commonly Rs 100-300 per jar [UNVERIFIED]).

## Starter item lists (10-20 per trade)

### Takeaway
These are suggested seed catalogues. Rates are best-effort post-22-Sep-2025 values. Only the sweets, namkeen, 20 L water and salon-service rates are sourced (see above). The rest are [UNVERIFIED].

### Cited Findings
- Sweets/namkeen at 5% HSN 2106 — [Busy](https://busy.in/gst-rates/sweets/). 20 L water at 5% — [PrintWeek](https://printweek.in/news/gst-rates-to-be-cut-on-20-litre-water-bottles-exercise-books-to-5-59519). Salon services at 5% SAC 9997 — [Taxgarden](https://taxgarden.in/blog/gst-on-beauty-salon-parlour-spa-services-india-2026).

### Inferences (suggested lists; all HSN and non-cited rates [UNVERIFIED])
- Kirana: loose rice (kg, 1006, 0%); loose atta (kg, 1101, 0%); toor dal (kg, 0713, 0% loose/5% packed); sugar (kg, 1701, 5%); salt (kg, 2501, 0%); mustard oil 1 L (8 digit 1514, 5%); refined oil 1 L (1512, 5%); tea 250 g (0902, 5%); milk 500 ml (0401, 0%); curd (0403, 0% loose); eggs (dozen/piece, 0407, 0%); onion and potato (kg, 0703/0701, 0%); bath soap (piece, 3401, 5%); toothpaste (3306, 5%); biscuits (packet, 1905, 5%); detergent (kg, 3402, 18%).
- Water: 20 L RO can refill (can, 2201, 5%); 20 L new can with water (piece, 5%); jar deposit (piece, non-taxable deposit); 1 L bottle case of 12 (2201, 5%); 500 ml bottle case (5%); dispenser rent (month, SAC 9973 [UNVERIFIED] 18%); bottom-load dispenser sale (8516/8418, 18% [UNVERIFIED]); delivery charge (per trip, follows the principal supply).
- Beauty services (5% no ITC): haircut men, haircut women, beard trim/shave (999721); hair colour, hair spa, keratin (999721/999729); facial, cleanup, threading, waxing (arms/legs), manicure, pedicure (999722); bridal make-up package (999722). Products: shampoo, hair oil, face cream, lipstick (3305/3304; 5% or 18% depending on item, conflicting sources).
- Sweets: kaju katli, motichoor laddu, besan laddu, gulab jamun, rasgulla, barfi, peda, soan papdi, jalebi (kg, 2106 90, 5%); bhujia, mixture, chana dal namkeen (kg/packet, 2106 90, 5%); samosa/kachori (piece; restaurant-style service may be 5% under SAC 9963 if sold as a service [UNVERIFIED]); gift box (piece, 4819, 5%/18% [UNVERIFIED]).

### Gaps
- No per-item rate verification against the CBIC schedule for kirana items or cosmetics.
- Whether a sweet shop serving on-premises (a counter with seating) must charge restaurant GST (5% under SAC 996331) was not checked.
