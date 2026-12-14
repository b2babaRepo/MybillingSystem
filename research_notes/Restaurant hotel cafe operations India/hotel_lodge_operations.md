# Small hotel / lodge / guest house / dharamshala operations in India (reservations, front desk, billing), 2025-2026

Research date: 9 Dec 2026. About 18 searches and fetches. Many vendor pricing pages are not public, so a lot of the pricing comes from third-party listings and is marked as such.

## 1. Reservation to checkout workflow (booking, rate plans, check-in ID, police/C-Form, room status, night audit, extra charges)

### Takeaway
The core loop is: booking with advance, then check-in with photo ID and a full guest register for all occupants, then C-Form within 24 hours for foreigners, then nightly charge posting and night audit, then checkout with late or extra charges, then the room goes Dirty. Compliance is tightening in 2026. Police are pushing KYC for all occupants (Hyderabad, July 2026), and UIDAI is moving hotels away from Aadhaar photocopies towards QR or Aadhaar-app offline verification by registered "OVSE" entities.

### Cited Findings
**Foreign guests (C-Form)**
- Any hotel, guest house, dharmashala, individual house, hospital or institute that houses foreigners must submit Form C to the registration authority within 24 hours of arrival. — [Wikipedia: Foreigner registration in India](https://www.wikipedia.org/wiki/Foreigner_registration_in_India); [IIT ISM guideline PDF](https://ir.iitism.ac.in/information-portal/assets/files/guidliesvisitors/Guidleline%20regarding%20foreigner's%20visit.pdf)
- The form is filed online at indianfrro.gov.in/frro/FormC. — [Udaipur Times](https://udaipurtimes.com/administration/now-foreigners-can-fill-c-forms-online/c74416-w2859-cid115114-s10702.htm); [india.gov.in: Online Form C](https://www.india.gov.in/online-form-c-bureau-immigration)
- Airbnb's host guide says C-Forms are submitted twice per foreign guest, once at check-in and once at check-out. Documents needed are the passport photo page and the visa copy. If online filing fails, a paper form goes to the local FRRO, or to the Superintendent of Police where there is no FRRO, and not to the local police station. — [Airbnb help 1641](https://es-l.airbnb.com/help/article/1641) (secondary source; rules vary by city)
- Accommodation providers also register on the FRRO portal first (a one-time hotel registration). Requirements vary by state and city; Bengaluru has its own residence reporting. — [Fragomen](https://www.fragomen.com/insights/residence-reporting-form-introduced-in-bengaluru.html)

**Indian guests: ID, register, police**
- Hyderabad Police (Telangana Today, 4 July 2026) require hotels to:
  - verify every guest with a valid government photo ID;
  - keep a register with names, addresses, contact details and check-in and check-out times for all occupants of a room, not only the person who booked;
  - keep ID copies for official verification;
  - keep CCTV working and preserve footage;
  - report suspicious guests to police.
  — [Telangana Today](https://telanganatoday.com/hotels-lodges-under-police-scanner-for-lax-guest-verification-stress-on-kyc-norms)
- Jhabua district (MP) requires hotels and guest houses to collect ID proof and submit monthly records to police. — [Free Press Journal](https://www.freepressjournal.in/amp/indore/tenant-verification-made-mandatory-across-jhabua)
- Ahmedabad Crime Branch links the Aadhaar App to its PATHIK guest-reporting software. Some cities run their own online police guest-reporting portals. — [Asianet Newsable](https://newsable.asianetnews.com/amp/india/ahmedabad-crime-branch-pioneers-aadhaar-guest-verification-with-pathik-articleshow-kp5la61)
- UIDAI's proposed framework (still described as "may soon" in Aug 2026):
  - hotels must register as Offline Verification Seeking Entities (OVSEs);
  - verification is by secure QR scan, the Aadhaar App, or approved offline APIs;
  - no photocopies are collected or stored;
  - Aadhaar is not mandatory, and passport, driving licence or voter ID remain acceptable.
  — [Business Today, 30 Aug 2026](https://www.businesstoday.in/india/story/do-you-still-need-aadhaar-for-hotel-check-ins-heres-what-is-changing-552102-2026-08-30); [Business Standard, Dec 2025](https://www.business-standard.com/india-news/uidai-to-mandate-registration-for-entities-using-aadhaar-verification-125120700522_1.html); [BiometricUpdate](https://www.biometricupdate.com/202512/india-to-ban-aadhaar-photocopying-as-uidai-moves-to-regulate-private-sector-verification)
- The Tourism Ministry lists an optional Aadhaar-based verification facility among its anti-fraud measures (Feb 2026). — [tourism.gov.in PDF](https://tourism.gov.in/sites/default/files/2026-02/Measures%20to%20Curb%20the%20Fraudulent%20Practices%20in%20Tourism%20Sector.pdf)
- The DPDP Act is reshaping check-in consent and privacy clauses for guest data. — [Bar & Bench](https://www.barandbench.com/view-point/privacy-clauses-at-check-in-how-data-laws-are-reshaping-hotel-contracts)

**Check-in and checkout times, early and late charges, meal plans**
- Checkout in India is usually 10 am to 12 noon. Early check-in is sometimes free, otherwise often charged at 25-50% of the room rate for guaranteed early access. Late checkout depends on availability and may be charged. — [Skyscanner India](https://www.skyscanner.co.in/hotels/advice/hotel-check-in-check-out)
- Guaranteed early check-in at Oberoi Bengaluru requires booking from the previous night, which in effect charges one extra night. — [Oberoi policies](https://oberoihotels.com/hotels-in-bengaluru/policies)
- Meal-plan rule example (Ambassador Ajmer tariff): MAP and AP guests are offered a fixed thali or a meal credit of INR 375 per person when there is no buffet. The software therefore needs meal plans attached to rate plans, with a per-person meal value. — [Ambassador Ajmer tariff](https://ambassadorajmer.com/tariff)
- Child meal policy example: free up to age 6, 50% of the meal-plan rate for ages 6-12. — [Oberoi Ranthambhore](https://www.oberoihotels.com/hotels-in-ranthambhore-vanyavilas-resort/policies)

**Room status and night audit (as implemented by eZee)**
- eZee Absolute night audit runs six steps:
  1. pending reservations
  2. release reservations (no-shows)
  3. room status
  4. unsettled folios
  5. post nightly charges
  6. create new day
  Access is controlled by a user privilege, and an auto night audit option exists. — [eZee help: night audit](https://yanoljacloudsolution.freshdesk.com/en/support/solutions/articles/9000234652-how-to-perform-night-audit-or-day-close-in-ezee-absolute-); [eZee help: auto night audit](https://yanoljacloudsolution.freshdesk.com/en/support/solutions/articles/9000234593-is-it-possible-to-have-auto-night-audit-feature-in-ezee-absolute-)
- eZee housekeeping has two default statuses, Dirty and Clean. Checkout sets a room to Dirty, and custom statuses can be added. — [eZee help: room statuses](https://yanoljacloudsolution.freshdesk.com/en/support/solutions/articles/9000234807-how-to-configure-statuses-dirty-clean-for-rooms-in-ezee-absolute-)
- If the night audit is skipped, the "working date" stays in the past. eZee has a help article on catching up, which shows owners do skip it. — [eZee help: working date](https://yanoljacloudsolution.freshdesk.com/en/support/solutions/articles/9000234644-the-working-date-is-past-date-how-i-can-bring-it-to-the-current-actual-date-in-ezee-absolute-)

### Inferences
- Minimum compliant check-in screen:
  - each occupant's name, address, phone and ID type and number;
  - ID photo and guest photo;
  - check-in and check-out timestamps;
  - for foreigners, extra fields for passport, visa, arrival date, "coming from" and "next destination", plus a reminder that the C-Form is due within 24 hours (with an arrival and a departure reminder).
- Design for "verified via Aadhaar QR / app" rather than storing Aadhaar images. Store the ID type, the last 4 digits and the verification method, so the app stays future-proof against UIDAI's photocopy ban.
- A per-city police register export (PDF or Excel of the guest register by date) covers most police demands, because city portals (PATHIK etc.) are not uniform.
- Room states to model: Vacant-Clean, Vacant-Dirty, Occupied, Out of Order, Reserved/Arriving, and Due Out. A simple "day close" can auto-post the nightly room charge and flag no-shows.
- Rate plans should hold a meal plan (EP/CP/MAP/AP), an extra-adult and extra-bed charge, a child policy, and a checkout mode (fixed-time 12 noon or 24-hour). Early and late charges should be either a % of the rate or a flat amount.

### Gaps
- I found no authoritative source defining EP/CP/MAP/AP. Standard industry usage is EP = room only, CP = room + breakfast, MAP = breakfast + one major meal, AP = all meals, but this is not cited.
- I found no source documenting the "24-hour checkout" practice at pilgrim lodges and dharamshalas. Listings found show 10-12 noon checkouts. It is widely practised anecdotally but unconfirmed.
- I found no official BoI or FRRO page stating whether a departure C-Form submission is mandatory nationwide; only Airbnb's guide says so.
- I found no source on extra-bed charge norms.

## 2. Folio: POS/KOT to room, laundry, minibar, advances, split folio, company credit, GST slab

### Takeaway
The folio must post room charges per night plus restaurant KOT, laundry and minibar charges to the room, take advances and mixed payments, split bills, and apply GST per night by tariff slab. Since 22 Sep 2025, rooms up to ₹7,500 per night are taxed at 5% without ITC, and rooms above ₹7,500 at 18% with ITC. Restaurant and room-service GST depends on whether the premises is "specified premises".

### Cited Findings
- 56th GST Council (3 Sep 2025): accommodation up to ₹7,500 per unit per day cut from 12% to 5% (no ITC), effective 22 Sep 2025; above ₹7,500 is 18% with ITC. — [Taxscan](https://www.taxscan.in/gst/gst-on-the-hospitality-industry-in-india-everything-you-need-to-know-about-gst-20-2); [Upstox](https://upstox.com/news/business-news/tax/which-hotel-rooms-fall-under-the-new-5-gst-slab-how-much-would-you-save/article-180877); [ClearTax](https://cleartax.in/s/impact-of-gst-hospitality-industry)
- "Specified premises" (from 1 Apr 2025) means a hotel where any unit's value exceeded ₹7,500 in the previous financial year. Restaurant and room service there is taxed at 18% with ITC; elsewhere at 5% without ITC. — [Business Today, Apr 2025](https://www.businesstoday.in/personal-finance/tax/story/18-gst-hits-hotel-restaurants-where-room-tariff-exceeds-rs-7500-per-day-check-details-470411-2025-04-02); [Angel One](https://www.angelone.in/blog/18-gst-for-restaurant-services-in-hotels-with-tariffs-above-7500-what-it-means)
- The slab is applied on the actual transaction value, not the declared tariff. Some sources apply it per room, others treat it as hotel-wide. Sources conflict on whether rooms under ₹1,000 are exempt. — [Bajaj Finserv](https://www.bajajfinserv.in/all-about-gst-on-hotel-rooms); [Brigade](https://www.brigadegroup.com/blog/hospitality/gst-on-hotel-rooms-india)
- myBillBook's hotel billing offers:
  - room-wise billing with beds, extra stay time and minibar items;
  - charges split among guests or combined into one invoice at checkout;
  - group bookings;
  - multiple payment modes on one bill (UPI, card, cash, deposits);
  - HSN-based GST that feeds GSTR-1;
  - WhatsApp invoices.
  — [myBillBook hotel billing](https://mybillbook.in/s/hotel-billing-software/)
- Indian hotel ERPs (Matiyas) list KOT management and "direct room posting for in-house guests" as core features. BharatERP Hotel routes KOT and table orders through its restaurant module into reservations. — [Matiyas](https://www.matiyas.com/?p=29672); [BharatERP Hotel](https://bharaterp.com/bharaterp_hotel_management_software.html)
- Hotelogix POS covers restaurant and spa and integrates with the front desk so charges go to the guest bill. — [Hotelogix pricing/features page](https://www.hotelogix.com/pricing-pms.php)

### Inferences
- GST should be computed per night on the actual per-night room value, not on the stay total. A 3-night stay at ₹8,000 per night is 18% each night, even with a discount on the total. If a discount takes a night to ₹7,500 or below, that night drops to 5%.
- The property needs a "specified premises" flag, auto-derived from last financial year's maximum room value, so the app picks the right food GST rate.
- Folio features worth building, in priority order:
  1. advance receipt linked to the booking;
  2. nightly room-charge auto-posting;
  3. add-on lines (extra bed or person, early or late fee, laundry, minibar, KOT);
  4. mixed payments;
  5. a company/agent "bill to" on credit, which flows into the khata or receivables ledger;
  6. split folio (room to company, extras to guest).
- Corporate and travel-agent credit bills map naturally onto an existing khata (credit ledger) model.

### Gaps
- I found no primary CBIC notification text. Notification 15/2025-CTR is cited by secondary sources but was not fetched.
- I did not confirm whether the per-room or hotel-wide test applies for mixed tariffs.

## 3. OTAs, commissions, channel managers, payout reconciliation

### Takeaway
Small Indian lodges list on MakeMyTrip/Goibibo (one company), Booking.com, Agoda and OYO. Commissions are contract-specific and not published:
- MMT/Goibibo: reported at 15-22%+
- Booking.com: about 15% baseline (range 10-20%)
- Agoda: deducts commission from prepaid bookings and issues bi-weekly statements; since 2025 it charges commission on the tax-inclusive rate, which FHRAI disputes

Overbooking from manual multi-OTA updates is the main operational risk. Channel managers fix this, at around $1 per room per month (Hotelogix add-on).

### Cited Findings
- MMT commissions were reportedly 15-18% earlier, with demands toward 40-45%. Hotel-association boycotts reportedly forced a cap near 22%. This is a secondary source and the cap is undated. — [Mordor Intelligence](https://www.mordorintelligence.com/industry-reports/india-online-accommodation-market); [Skift 2019](https://skift.com/2019/01/24/makemytrip-steams-ahead-despite-growing-hotel-commission-protests/)
- In 2022 the CCI fined MakeMyTrip-Goibibo ₹223.48 crore over price-parity and other unfair practices (complaint by FHRAI), and OYO was also found at fault. — [Inc42](https://inc42.com/buzz/makemytrip-and-oyo-partnership-raises-concerns-for-independent-hotels); [Mordor](https://www.mordorintelligence.com/industry-reports/india-online-accommodation-market)
- Ahmedabad hoteliers boycotted MMT and Goibibo over heavy commission and discounts. FHRAI says OTAs further discount rates that hotels had already discounted. — [Zee Biz](https://www.zeebiz.com/india/news-ahmedabad-hoteliers-boycott-makemytrip-goibibo-on-heavy-commission-discounts-74290); [Inc42](https://inc42.com/buzz/hotel-lobby-threatens-online-bookings-websites-with-nationwide-protests)
- Booking.com commission is about 10-20%, with about 15% the usual baseline for independents, as set in the Accommodation Agreement. — [SmartOrder OTA guide](https://www.smartorder.ai/resources/blog/the-complete-guide-to-ota-commission-rates.md)
- Agoda deducts commission from prepaid bookings and issues Commercial Statements bi-weekly. In April 2025 FHRAI objected to Agoda's "Reference Sell Rate" model, which charges commission on the rate including taxes, and alleged that Agoda does not charge GST on its commission. — [Agoda partner hub](https://www.partnerhub.agoda.com/?p=7221); [Millennium Post](https://www.millenniumpost.in/business/fhrai-raises-unfair-practices-gst-compliance-concerns-against-agoda-607250)
- Booking.com is subject to the Equalisation Levy. TDS treatment on its commission is debated. — [TaxGuru](https://taxguru.in/?p=892587)
- OYO owners in Nashik, Pune, Kota, Manali, Jaipur, Ahmedabad, Bengaluru and Delhi protested unpaid minimum guarantees and deductions not in their contracts. — [Inc42](https://inc42.com/buzz/oyo-hotel-protests-why-are-small-hotel-owners-feeling-cheated-by-oyo)
- Overbooking typically happens when one OTA is not updated 10-15 minutes after a sale elsewhere. This is a vendor claim. — [eGlobe](https://eglobe-solutions.com/blog/channel-manager-vs-manual-ota-management.html)
- Some OTA contracts extend commission to upsells such as breakfast or early check-in. — [AxisRooms blog](https://blog.axisrooms.com/ota-management-for-indian-hotels/)
- Hotelogix's channel manager connect and booking engine each cost $1 per room per month (minimum $25). — [Hotelogix pricing](https://www.hotelogix.com/independent-property-pricing)

### Inferences
- A small-shop app should not build OTA connectivity first. Building a channel manager means certified API integrations with each OTA, which is costly.
- Higher value for a small-shop app:
  1. record the booking source (Walk-in, Phone, MMT, Booking.com, Agoda, OYO, Agent) on each booking;
  2. record the commission % per source and whether the booking was prepaid (OTA collects) or pay-at-hotel;
  3. an "OTA receivable / payable" ledger per OTA, so the monthly or bi-weekly payout statement can be ticked off against bookings. This includes commission, GST on commission, TCS/TDS deducted, and net payout.
- A manual "block room" on the availability calendar lowers overbooking risk when one person updates the OTA extranets.

### Gaps
- I found no official 2025-26 commission figures for MMT/Goibibo or OYO, and no published Booking.com India rate.
- I did not research details of TCS (Sec 52 GST) or TDS (194-O) deductions by OTAs on payouts, which matter for reconciliation.

## 4. Reports

### Takeaway
Standard small-hotel reports are occupancy %, ADR, RevPAR, arrival and departure lists, the guest/police register, unsettled folios, and a GST report (GSTR-1 split by 5% and 18% rates). eZee's night audit produces financial, room-status and reservation reports.

### Cited Findings
- eZee's night audit generates financial, room-status and reservation reports and checks unsettled folios. — [eZee help](https://yanoljacloudsolution.freshdesk.com/en/support/solutions/articles/9000273538-how-to-perform-night-audit-or-day-close-)
- myBillBook's HSN-based tax lines feed a GSTR-1 report. — [myBillBook](https://mybillbook.in/s/hotel-billing-software/)
- Police registers require check-in and check-out times and details of all occupants. — [Telangana Today](https://telanganatoday.com/hotels-lodges-under-police-scanner-for-lax-guest-verification-stress-on-kyc-norms)

### Inferences
- The formulas are standard industry definitions (not separately sourced):
  - Occupancy % = room-nights sold ÷ room-nights available
  - ADR = room revenue ÷ room-nights sold
  - RevPAR = room revenue ÷ room-nights available (= Occupancy × ADR)
- A dharamshala or trust may also need donation receipts. This is unresearched.

### Gaps
- I did not fetch vendor report lists, such as the full eZee report catalogue.

## 5. Software landscape and prices (eZee, Hotelogix, Marg, Busy, Vyapar, myBillBook, low-cost lodge apps)

### Takeaway
eZee Absolute (cloud PMS, now under Yanolja) costs about ₹2,250-7,500 per month per third-party listings. Hotelogix has a freemium tier, then $3.99-5.99 per room per month with minimums of $65-90. Generic Indian GST billing apps (myBillBook at ₹349-399 per month, Vyapar) do room-wise invoices but not room-status boards, police registers or night audit. Marg is a restaurant and KOT product; I found no confirmed hotel room module. Cheap lodge apps from IndiaMART sellers cost ₹999 per month, or ₹12,000-35,000 one-time or per year.

### Cited Findings
- eZee Absolute (third-party listings):
  - TechImply, INR per month: Classic ₹2,250, Elite ₹4,500, Star ₹5,250, Champion ₹7,500; monthly, yearly or perpetual licence. — [TechImply](https://www.techimply.com/profile/ezee-absolute)
  - Capterra, USD per month (flat): $23.86 / $47.73 / $55.68 / $79.55.
  - Reviewers mention pricey add-ons and higher relative cost for small properties. — [Capterra pricing](https://www.capterra.com/p/135751/eZee-Absolute/pricing/)
- eZee Centrix (channel manager) is listed from ₹3,000 per month. — [TechJockey](https://www.techjockey.com/category/hms-hotel-management-software/android?page=3)
- Hotelogix (official page as summarized by search): Freemium $0; Premium $3.99 per room per month (min $65); Enterprise $5.99 per room per month (min $90). Booking engine and channel manager connect cost $1 per room per month each. The live page now says "contact for pricing". — [Hotelogix independent pricing](https://www.hotelogix.com/independent-property-pricing); [Hotelogix pricing-pms](https://www.hotelogix.com/pricing-pms.php)
- Hotelogix includes housekeeping with real-time room status, POS posting to the front desk, a channel manager, and ID-scanner integrations. Police reporting is not mentioned. — [Hotelogix pricing-pms](https://www.hotelogix.com/pricing-pms.php)
- Marg ERP9+ Restaurant has KOT, table creation and transfer, and reservation. I found no Marg hotel-room module in the search; a Marg channel partner only advertises "hotel management software development". — [SoftwareSuggest](https://www.softwaresuggest.com/marg-restaurant); [IndiaMART Marg Solution](https://m.indiamart.com/marg-solution-india/software-development-service.html)
- myBillBook plans: Plus ₹349/month or ₹3,490/year; Pro ₹399/month or ₹3,990/year; Android Silver ₹199/month. Hotel features are room-wise billing, extra stay time, minibar, split or combined invoices, group bookings and GST. — [myBillBook](https://mybillbook.in/s/hotel-billing-software/)
- Low-cost lodge software:
  - Smart Software Technologies lodge billing/management: ₹999/month (Android, iOS, Windows). — [IndiaMART](https://m.indiamart.com/smartsoftwaretechnologies/hotel-management-software.html)
  - AB Lodging Software (Android): from ₹24,999. — [TechJockey](https://www.techjockey.com/detail/ab-lodging-software)
  - HotelX: ₹12,000 per copy. — [IndiaMART HotelX](https://m.indiamart.com/zeniappliedsciences/management-software.html)
  - A web booking-management tool: ₹35,000/year. — [IndiaMART category](https://m.indiamart.com/impcat/hotel-booking-software.html)
  - Residency "Lodge Software". — [IndiaMART Jesussoft](https://m.indiamart.com/jesussoft/hotel-software.html)

### Inferences
- Price gap: GST billing apps cost ₹200-400 per month but lack room operations. A real PMS costs ₹2,000-7,500+ per month. A small-shop app that adds a room board, guest register with ID, advance and folio, and C-Form reminder on top of existing billing and khata could sit in the ₹300-1,000 per month band, which the ₹999 lodge apps already occupy.

### Gaps
- I found nothing on Busy or Vyapar hotel-specific features or prices (no results returned).
- I did not confirm eZee's official INR rate card or eZee FrontDesk (desktop) pricing; its features page returned 404.

## 6. Pain points of small lodge owners

### Takeaway
The main documented pain points are OTA commission and discounting, parity pressure, OYO deductions and unpaid guarantees, overbookings from manual multi-OTA updates, and direct bookings leaking to OTAs. Compliance burden is growing: police KYC for all occupants, CCTV, the C-Form, and the Aadhaar photocopy ban.

### Cited Findings
- Small hotels feel OTA costs more acutely because they have less leverage. — [Little Hotelier](https://www.littlehotelier.com/blog/get-more-bookings/make-ota-commissions-less-painful-small-hotel)
- OYO owners report deductions not in their contracts and unpaid minimum guarantees, and some are considering legal action. — [Inc42](https://inc42.com/buzz/oyo-hotel-protests-why-are-small-hotel-owners-feeling-cheated-by-oyo)
- Hotels have boycotted and protested MMT and Goibibo over commission and further discounting. — [Quartz](https://qz.com/india/1484719/makemytrip-goibibo-oyo-face-backlash-from-some-indian-hotels); [Zee Biz](https://www.zeebiz.com/india/news-ahmedabad-hoteliers-boycott-makemytrip-goibibo-on-heavy-commission-discounts-74290)
- Overbookings come from delayed updates. A vendor puts the cost at about ₹15K per incident (unverified). — [eGlobe](https://eglobe-solutions.com/blog/channel-manager-vs-manual-ota-management.html)
- Margin erosion comes from discount stacking, commission drift and policy mismatches. — [AxisRooms](https://blog.axisrooms.com/ota-distribution-mistakes/)
- Guests check the hotel website and then book on an OTA because it feels safer or cheaper. — [Hospitality Net](https://www.hospitalitynet.org/opinion/4135400/why-guests-visit-your-hotels-website-then-book-on-bookingcom-and-what-to-fix-this-week)
- Police are cracking down on lax guest verification (Hyderabad, 2026). — [Telangana Today](https://telanganatoday.com/hotels-lodges-under-police-scanner-for-lax-guest-verification-stress-on-kyc-norms)
- eZee reviewers complain about add-on costs and higher relative cost for small properties. — [Capterra](https://www.capterra.com/p/135751/eZee-Absolute/pricing/)

### Inferences
- Features that address these pains cheaply:
  - booking-source and commission tracking with an OTA payout reconciliation ledger;
  - a single availability calendar with manual blocks;
  - a direct-booking link or WhatsApp booking with UPI advance (cuts commission);
  - a compliant digital guest register and police export;
  - a C-Form due alert;
  - cash drawer and shift close against the room board (a leakage control; for example, a room is occupied but no bill exists).

### Gaps
- I found no sourced evidence on front-desk cash leakage (unbilled walk-ins, under-reported room nights), although it is a commonly cited owner concern.
- I found nothing specific on dharamshala or trust operations (donation-based tariffs, 80G receipts, pilgrim 24-hour stays).
