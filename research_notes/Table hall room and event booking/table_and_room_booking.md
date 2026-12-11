# Table and room booking for small Indian restaurants, lodges, guest houses and dharamshalas

Note: this was a short research pass (about 10 searches). Most of the sources are vendor blogs, so their figures are indicative only. Items with no source are either listed as Inferences or as Gaps.

## Table booking: how small restaurants take reservations

### Takeaway
Bookings come in from phone, walk-ins, Zomato Dining/District, EazyDiner and the restaurant's own link. The leading Indian POS (Petpooja) treats reservations as a paid add-on that combines a walk-in queue, table assignment by party size, and a refundable deposit link to cut no-shows.

### Cited Findings
- Petpooja's Table Reservation Manager is an add-on to POSS. It manages the queue and reservations, and staff assign tables from the app. — [Petpooja](https://www.petpooja.com/poss/table-reservation-manager)
- It takes bookings from Zomato Dining, District, EazyDiner, a branded link, phone calls and walk-ins, and shows live table status from billing. — [Petpooja](https://www.petpooja.com/poss/table-reservation-manager)
- It offers a shareable booking link with a refundable deposit to reduce no-shows. It also has a live walk-in queue with wait times, and guests in the queue can pre-order (a KOT goes to the kitchen). — [Petpooja](https://www.petpooja.com/poss/reservation-manager)
- It matches party size to a suitable table. A 2026 Petpooja blog says it runs at 500+ restaurants across 80+ cities. — [Petpooja blog](https://blog.petpooja.com/industry-business-guides/table-reservation-software-restaurants-india/)
- Zomato used to charge Rs 10,000 per location per month for table booking (2015). It dropped per-cover and platform fees in 2017. — [Medianama](https://www.medianama.com/2017/10/223-zomato-removes-table-reservation-fee/), [Restaurant India](https://www.restaurantindia.in/news/the-online-restaurant-discovery-and-food-ordering-platform-has-waived-off-per-cover-fee-or-platform-fee-for-restaurants.n14838)
- EazyDiner charged restaurants a per-person commission: Rs 150 at five-star restaurants and Rs 100 elsewhere. The figure comes from an undated founder quote. — [Outlook Business](https://www.outlookbusiness.com/big-idea/dining-out-made-easier-1956)

### Inferences
- Minimum the app needs: a booking record with name, phone, party size, date and time slot, table(s), source (phone/WhatsApp/Zomato/District/EazyDiner/walk-in), an occasion note (birthday cake, decoration), an optional advance, and a status (booked, seated, no-show, cancelled). Add a walk-in waitlist with estimated wait time, and link a seated booking to the open table bill so the advance is adjusted against the final bill.
- Big-group deposits can reuse the app's existing UPI QR flow. Record the advance as a customer credit in the khata.

### Gaps
- No 2025-26 data found on District or EazyDiner partner fees. The same goes for typical table turn times and Indian no-show rates.
- Petpooja's add-on price was not published in the results.

## Room booking: workflow for small hotels, lodges and dharamshalas

### Takeaway
Small properties need a room-type availability calendar, advance collection, guest ID capture (with Form C for foreigners within 24 hours), and a folio that collects room service and extras before checkout. OTAs take roughly 15-30% commission, and double bookings across channels are the main pain point.

### Cited Findings
- Anyone who accommodates foreigners for money must submit Form C within 24 hours of arrival. This covers hotels, guest houses and private hosts. Each foreign guest needs a separate form with passport, visa, arrival/departure dates and purpose of visit. — [NRI Information](https://nriinformation.com/visa-oci/c-form-hosting-foreign-guest-india), [Airbnb India help](https://www.airbnb.co.in/help/article/1641), [Maharashtra Police C Form](https://citizen.mahapolice.gov.in/Citizen/downloadPdf/15_C%20Form%20(%20English).pdf)
- Sources disagree on whether departure must also be reported. — [NRI Information](https://nriinformation.com/visa-oci/c-form-hosting-foreign-guest-india)
- StayFlexi's blog reports that GST on hotel rooms was cut to 5% (2025 rationalisation). The exact slab conditions should be checked separately. — [StayFlexi](https://business.stayflexi.com/blog/gst-on-hotel-rooms-in-india-reduced-to-5-what-every-hotelier-needs-to-know-in-2025)
- MakeMyTrip/Goibibo commissions: FHRAI said 20-40% (against a normal 12-15%), and Treebo cited 25-30%. These figures are from 2017-2019. — [The Statesman](https://www.thestatesman.com/business/fhrai-puts-makemytrip-goibibo-notice-warns-nationwide-protest-issues-not-resolved-amicably-1502714077.html), [Medianama](https://www.medianama.com/2017/04/223-treebo-makemytrip/)
- CCI fined MMT/Goibibo Rs 223.48 crore and OYO Rs 168.88 crore. — [Wikipedia: MakeMyTrip](https://en.wikipedia.org/wiki/MakeMyTrip)
- OYO commission is commonly cited at 20-30%. OYO itself says it has never charged above 25%. One owner claims hidden charges push total deductions to 50-55% (unverified). — [Lapaas Voice](https://lapaasvoice.com/startup/oyo/business-model/), [Inc42](https://inc42.com/?p=143009)
- Booking.com charges about 15% (range 10-25%). Visibility programmes push it to 25%+, and payment processing adds 1.1-3.1%. — [Zeevou](https://zeevou.com/blog/booking-com-fees-what-hosts-need-to-know/), [Guesty](https://www.guesty.com/blog/how-much-does-booking-com-charge-hosts)
- Airbnb uses either a split fee (host about 3%) or a host-only fee (14-16%). GST is added on the fee in India (forum source). — [Rental Systems](https://www.rentalsystems.com/guides/how-much-does-airbnb-take), [Airbnb community](https://community.withairbnb.com/t5/Help-with-your-business/commissions/m-p/2153170)
- A small listed Dharamshala lodge takes bookings by phone and email, and another accepts cash only. — [The Lodge](https://thelodgedharamsala.yolasite.com), [Hotels.com](https://hotels.com/ho1112883616/the-lodge-by-cyber-tatva-dharamshala-india)

### Inferences
- Core data model:
  - room types with rooms
  - a booking with check-in/out dates, guests, ID type and number (plus a photo), a foreigner flag that prompts a Form C reminder, source/OTA, OTA reference, advance, and an extra-bed charge
  - folio lines for room nights, extras, food from the restaurant module, early check-in/late check-out, GST and payments
  - a final bill with a UPI QR
- For OTA bookings, store gross amount, commission and net payout so the owner can reconcile payouts. Missing OTA references are a known reconciliation failure point (see below).

### Gaps
- No primary 2025-26 MMT/Goibibo commission figure was found.
- No data found on typical cancellation/refund policies or advance percentages at small lodges, or on how dharamshalas run donation-based stays.

## Software for small properties (2025-2026)

### Takeaway
Indian PMS tools (eZee Absolute, Hotelogix, Djubo, StayFlexi, AxisRooms, eGlobe) cost roughly Rs 25,000 to 1.5 lakh+ per year, and channel managers are often sold separately. Price quotes are inconsistent, and many small owners stay on registers, Excel and WhatsApp.

### Cited Findings
- Hotelogix: one source says Rs 3,000-12,000 per month, another says Rs 50,000-1,50,000 per year. eZee Absolute: Rs 4,500-15,000 per month, or Rs 25,000-1,00,000 per year. — [AxisRooms blog](https://blog.axisrooms.com/best-hotel-booking-engine-india), [Codingclave 2026](https://codingclave.com/blog/best-hotel-management-software-india-2026)
- eZee's channel manager (Centrix) and booking engine are separate products from the PMS. — [Codingclave](https://codingclave.com/blog/hotel-software-list-india-2026)
- StayFlexi is cited at "from $2 per room" and "$40 per month" (Capterra, possibly not India pricing). Djubo publishes no prices. — [Capterra](https://www.capterra.in/software/76374/hotelogix), [AxisRooms on Djubo](https://blog.axisrooms.com/djubo-alternatives-in-india/)

### Inferences
- The gap to target is a cheap, Hindi-first lodge register built into billing/khata, with no OTA sync at first. An iCal or manual "stop-sell reminder" can come later.

### Gaps
- No verified current price list for Djubo, StayFlexi or OYO OS. No survey data found on how many owners use registers or WhatsApp.

## Common problems: double booking, unpaid balances, OTA reconciliation

### Takeaway
Double bookings come from delayed or manual inventory updates across channels. Reconciliation breaks along the chain from OTA to channel manager to PMS to ledger to bank.

### Cited Findings
- Overbookings come from inventory discrepancies, delayed channel updates, and simultaneous bookings from different sources. — [Hospitality Net](https://www.hospitalitynet.org/explainer/4133757/how-automated-channel-management-prevents-overbookings-and-keeps-your-rates-right-on-every-platform)
- Manual OTA closures depend on staff speed and memory. Tools that rely on scraping or third-party relays are slow and can cause overbookings. — [AxisRooms SOP](https://blog.axisrooms.com/hotel-channel-manager-peak-season-sop/), [eGlobe](https://eglobe-solutions.com/blog/channel-manager-vs-manual-ota-management.html)
- Reconciliation chain: OTA to channel manager to PMS to ledger to bank. Bookings without an OTA reference on the folio force finance staff to back-fill from records. — [Terra Insight](https://www.terra-insight.com/insights/hotel-pms-channel-manager-reconciliation/)

### Inferences
- In-app guards: block overlapping room assignments, show a "balance due" on every booking and at checkout, list "OTA payout pending" items, and post an unpaid balance to the guest's khata.

### Gaps
- No independent data on how often double bookings or unpaid balances happen at Indian small properties.
