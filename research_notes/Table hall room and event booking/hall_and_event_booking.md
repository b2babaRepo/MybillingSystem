# Hall and Event Booking (Banquet halls, marriage lawns, community halls, party halls) - India

## Booking flow: enquiry, holds, advance, cancellation, deposit

### Takeaway
No industry-standard advance % or refund schedule exists. Terms are set per contract, and consumer law caps forfeiture. Demand clusters on muhurat dates (Nov/Dec, May peaks; Jul-Oct monsoon/chaturmas lull), so date holds and double-booking prevention are the core need.

### Cited Findings
- Cancellation terms for large events are "detailed in your contract"; one hotel says the advance deposit is non-refundable. A private venue uses a sliding scale: full refund 90+ days before, 50% at 30-89 days, none under 30 days. Sources are a Scribd template, a Jotform form and vendor pages, so treat this as illustrative only — [Function contract template](https://www.scribd.com/document/438020781/Function-Contract); [Jotform booking form](https://www.jotform.com/form/241487329830058)
- Under the Consumer Protection Act 2019 a banquet owner cannot arbitrarily forfeit the whole booking amount. The hall can keep a higher share if the date can't be rebooked. Written booking conditions (cancellation/refund) are expected — [Dainik Bhaskar column via JGU repository](https://pure.jgu.edu.in/id/eprint/8905/)
- Typical advances at risk run Rs 1-5 lakh. One example is Rs 2 lakh advance on a Rs 4 lakh total (~50%). Advice: put a refund % at each cancellation milestone in the contract. A "non-refundable in all events" clause does not justify keeping money when the vendor is at fault (Contract Act s.74 caps forfeiture at a reasonable pre-estimate of loss). This is a non-authoritative wiki — [RTI Wiki](https://righttoinformation.wiki/wedding-hall-booking-dispute-refund-india)
- Auspicious dates: May and November 2025 had the most Panchang wedding dates — [Bluestone](https://blog.bluestone.com/best-wedding-dates-in-2025-auspicious-hindu-panchang/). Panchangs disagree on exact dates — [ETV Bharat](https://www.etvbharat.com/en/!lifestyle/shubh-muhurat-wedding-dates-may-december-2025-auspicious-days-enn25050501662). Amar Ujala counted 105 muhurat days in 2025, with 14 in November and 3 in December — [Amar Ujala](https://www.amarujala.com/dehradun/marriage-shubh-muhurat-in-new-year-2025-for-105-days-maximum-14-days-in-november-three-in-december-2025-01-01)
- Venuelook said demand is "set to soar" in November on its 13 dates and listed popular December dates — [Venuelook](https://www.venuelook.com/blog/auspicious-hindu-wedding-dates-2025-best-marriage-dates-to-tie-the-knot). A Drik Panchang yearly muhurat list exists and could seed a calendar — [Drik Panchang](https://www.drikpanchang.com/shubh-dates/shubh-marriage-dates-with-muhurat.html?year=2025)
- Restaurant table bookings: Petpooja's Table Reservation Manager takes a refundable deposit through a shareable link to cut no-shows — [Petpooja](https://www.petpooja.com/poss/table-reservation-manager)

### Inferences
- App model: Enquiry -> Site visit (follow-up date) -> Tentative hold (expiry date/time, auto-release) -> Confirmed (token advance received) -> Payment milestones -> Event -> Final settlement -> Deposit refund. Slots are per hall per date: Morning / Evening / Full day / custom time. A hard block should stop two confirmed bookings on the same slot. Allow a tentative waitlist.
- Store the cancellation slab table (days-before -> refund %) on each booking and print it on the receipt/contract. Common Indian practice is a token advance, then ~50% some weeks before, then the balance before or on the day. This is not sourced; treat it as a configurable default.
- Mark muhurat dates on the calendar (premium pricing, shorter hold expiry).
- Security/damage deposit: handle it as a separate refundable liability in khata, not revenue. I found no source for typical amounts.

### Gaps
- No authoritative data on typical advance %, hold periods or security deposit amounts for small halls.
- Nothing citable on site-visit conversion or diary/WhatsApp practices (searches returned nothing).

## Pricing models and taxes

### Takeaway
There are two models: hall rent only (caterer outside or self-arranged), or a per-plate package with the hall bundled and a minimum guest count. Veg per-plate in 2025 listings ranges from about Rs 250-2,000 by city and tier, with non-veg Rs 100-800 higher. GST: hall rent is 18%. Bundled hall+food is mostly treated as 18% composite, though one source says 5%.

### Cited Findings
- Hyderabad example: 120-guest engagement at ~Rs 900/veg plate, hall and decor billed separately, plus GST. Mid-tier 200-300 guests: veg Rs 800-1,400, non-veg Rs 950-1,600. Weekends and peak season cost more — [Homestyler](https://www.homestyler.com/article/understanding-banquet-hall-pricing-in-hyderabad?lang=ko_KR)
- WedMeGood listings: Srinagar veg Rs 500-950, non-veg 600-1,400 — [WedMeGood](https://www.wedmegood.com/vendors/srinagar/wedding-venues/rawalpora/banquet-hall/). Pune Post 91: Rs 1,000 veg / 1,200 non-veg, 170-2,000 guests — [WedMeGood](https://www.wedmegood.com/wedding-venues/Post-91-Baner-496429). Chandigarh up to Rs 2,000 veg / 2,500 non-veg — [WedMeGood](https://www.wedmegood.com/vendors/chandigarh/wedding-venues/sector-22/banquet-hall/)
- Delhi Pearl Grand Galaxy minimum Rs 1,600 veg/plate — [WeddingBazaar](https://www.weddingbazaar.com/wedding-venues/delhi/pearl-grand-galaxy)
- GST: hall rent 18% (SAC 996601), unchanged after 22 Sep 2025. Hall+food+decor packages are taxed at 18% as a composite supply. Charitable/religious trust halls may be exempt if non-commercial — [Busy](https://busy.in/gst-rates/marriage-hall)
- Other guides: hall without food 18% with ITC; hall+catering at a "specified premises" (room tariff > Rs 7,500) 18%; outdoor catering 5% without ITC. One guide contradicts these, saying hall+catering packages are 5% without ITC. Verify against CBIC notifications — [Mondaq](https://webiis10.mondaq.com/india/sales-taxes-vat-gst/1614240/gst-on-catering-services-banquet-hall-rates-in-india); [Disytax](https://disytax.com/?p=24939)

### Inferences
- The package builder needs: base (hall rent per slot) + per-plate menu tiers (veg/jain/non-veg) x min guarantee + add-ons (decor, DJ, mehndi/haldi setup, baraat rooms, generator/diesel per hour, valet, extra hours) each with a GST rate. Bill = max(actual guests, guarantee) x plate rate + extras.
- GST rate should be configurable per line, with a warning that composite supply follows the principal supply.

### Gaps
- No sourced figures for minimum-guarantee norms, generator/valet/room charges or decor package prices.

## Event operations (BEO, vendors, staff, settlement)

### Takeaway
Software vendors converge on: inquiry -> booking -> function/event sheet (BEO) -> menu -> settlement/billing, plus a venue availability calendar. Settlement on actual guest count and damages is the final step.

### Cited Findings
- Dataman's banquet software covers inquiry, booking, settlement and billing, plus venue availability — [Newswire](https://www.newswire.com/news/dataman-offers-banquet-management-software-powerful-banquet)
- eZee FrontDesk has a banquet module with function prospects and event menu management. eZee BurrP POS lists banquet management with themes and seating arrangements — [Slideshare eZee FrontDesk](https://www.slideshare.net/slideshow/ezee-frontdeskpdf/252194241); [Slideshare BurrP](https://www.slideshare.net/slideshow/ezee-burrp-restaurant-pos-system-77254798/77254798)
- A Capterra reviewer couldn't make one combined room+banquet booking and found group invoices too long. They said combined bookings are common in their region — [Capterra eZee reviews](https://www.capterra.com/p/174449/eZee-Frontdesk/reviews/?page=2)
- A buyer checklist covers booking management, space allocation, scheduling and event coordination — [MyHotelLine](https://myhotelline.com/blog/top-features-a-hotelier-should-look-in-best-banquet-management-software)

### Inferences
- The existing "jobs" module maps well onto events: quote = proposal, advance = booking amount, materials = stock/catering issue, labour = karigar/vendor register (decorator, tent, DJ, photographer, waiters), final bill with profit. The event sheet is a printable/WhatsApp-shareable BEO: date/slot, host, guest count, menu, timings (setup, baraat arrival, food service, teardown), vendor list with contact and payment due, special notes.
- Final settlement: actual plates vs guarantee, extra hours, damages deducted from security deposit, and vendor payables posted to khata.

### Gaps
- No Indian-specific BEO template found; content above is design inference.

## Birthday and anniversary parties at restaurants/cafes

### Takeaway
Evidence is thin. Restaurants sell per-person packages (roughly Rs 450-1,250 in metro listings), sometimes with decor and cake. Some let guests bring their own cake and decor and pay only for food.

### Cited Findings
- South Delhi packages from ~Rs 800/person, a hotel near Rs 1,250/person. These are aggregator SEO pages, so reliability is low — [Digirake](https://knowledge.digirake.com/events/birthday-party/restaurants-birthday-party-south-delhi?amp=1)
- A Koramangala restaurant buffet runs Rs 450-600 per person including taxes — [Citizen Matters](https://citizenmatters.in/?p=26960)
- A Chennai cafe (2020) charged only for food and let guests bring cake and decorations — [Mylapore Times](https://mylaporetimes.com/2020/11/juice-world-now-hosts-small-birthday-parties-and-functions-as-well)
- Petpooja table reservation uses a refundable deposit link — [Petpooja](https://www.petpooja.com/poss/table-reservation-manager)

### Inferences
- A light "party booking" type: table/section, headcount, per-person package or a la carte, add-ons (cake by kg with message, balloon decor, theme), small advance via UPI, and a no-show forfeit rule.

### Gaps
- No confirmed Indian restaurant deposit policies found.

## Software in use and prices; how small halls actually manage

### Takeaway
Dedicated Indian banquet software costs roughly Rs 6,000-15,000 (one-time or monthly; most vendors are "price on request"). Marketplaces (WedMeGood, WeddingBazaar, Venuelook) are lead sources, not operations tools. Most small halls likely use paper diaries and WhatsApp, which is unverified.

### Cited Findings
- Blynk Banquet ~Rs 7,100/month; Caterease Rs 5,950 + GST; Meshink from Rs 15,000; Eventpro/Tripleseat/Pxier/MMI price on request; basic banquet software from ~Rs 8,378/month — [Techjockey](https://techjockey.com/blog/top-banquet-software-list); [Techjockey category](https://techjockey.com/category/banquet-management)
- CaterSoft from $79; Banquet Flow ~$149 (approximate) — [Capterra India](https://www.capterra.in/software/1238233/Banquet-Flow)
- NextEvent Banquet Hall Manager is an Android app for halls — [Google Play](https://play.google.com/store/apps/details?id=com.nextevent)
- WedMeGood vendor membership pricing was not found. One undated article mentions a 30% discount for members — [Inventiva](https://www.inventiva.co.in/?p=148320)

### Inferences
- Positioning: a cheap, Hindi-first, phone-based diary/calendar with WhatsApp sharing of quotes, receipts and event sheets, tied to existing khata and billing. That undercuts Rs 6-15k tools.

### Gaps
- No primary data on BookMyBanquet, Banquetbook or WedMeGood vendor tool pricing, and no Petpooja banquet module was confirmed. No survey on diary/WhatsApp usage.

## Common disputes

### Takeaway
The main disputes are refusal to refund advances, double-booked dates, last-minute extra charges, service shortfalls and guest-count disputes. Consumer commissions regularly order refunds with interest.

### Cited Findings
- Recurring disputes: double booking, last-day top-up demands (fuel, GST, overtime), substandard food/AC/generator, the vendor going silent ("ghost cancellation"), bounced refund cheques, advances taken for unavailable dates — [RTI Wiki](https://righttoinformation.wiki/wedding-hall-booking-dispute-refund-india)
- Hyderabad commission ordered refund of most of a Rs 1 lakh advance on a Covid cancellation — [Siasat](https://www.siasat.com/wedding-canceled-in-covid-19-lockdown-function-hall-asked-to-refund-rs-90k-3198784/amp/). Delhi forum ordered a Rs 2 lakh refund with 7% interest and rejected force majeure — [LawTrend](https://lawtrend.in/consumer-forum-orders-resort-developer-to-refund-advance-payment-after-covid-19-wedding-cancellation/). Pune (2025): Rs 40,000 plus 6% interest — [Punekar News](https://www.punekarnews.in/?p=211755)
- Chandigarh banquet owner fined for denying a refund after the venue was shifted — [Tribune](https://www.tribuneindia.com/news/chandigarh/event-venue-shifted-banquet-hall-owner-fined-for-denying-refund-524027)
- Delhi HC heard banquet owners' challenge to DDMA refund orders; outcome not found — [India Legal](https://indialegallive.com/constitutional-law-news/courts-news/delhi-hc-issues-notice-on-banquet-hall-owners-plea-against-govt-orders-to-refund-customers-whose-weddings-got-cancelled/)

### Inferences
- Product safeguards: slot-level lock, signed/acknowledged terms (WhatsApp receipt with a cancellation slab), all extras pre-listed with rates, guest count confirmed in writing N days before, a headcount log at the event, and a damage checklist with photos.

### Gaps
- Few 2024-2026 banquet-specific orders found. Guest-count dispute cases were not found specifically.
