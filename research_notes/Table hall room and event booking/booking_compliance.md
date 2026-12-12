# Compliance rules for Indian room, hall, banquet and event booking businesses (2025-2026)

Note: most sources are secondary (TaxGuru, practitioner blogs). Notification texts were not fetched directly; verify on CBIC / DPIIT / FRRO before building hard rules.

## GST: room tariffs, halls, banquets, composite supply, advances, cancellations, refunds

### Takeaway
From 22 Sep 2025, rooms valued at up to Rs 7,500 per unit per day carry 5% GST without ITC, and rooms above that carry 18% with ITC. Rooms under Rs 1,000 have historically been exempt. Hall rent alone is 18%. Catering is 5% without ITC unless it is served at "specified premises", where it is 18% with ITC. GST is due on advances for services. Cancellation charges and forfeitures generally take the rate of the booked service.

### Cited Findings
- **Room rates:** Notification 15/2025-CT(Rate) of 17 Sep 2025, effective 22 Sep 2025, sets 5% without ITC for accommodation up to Rs 7,500 per unit per day (previously 12% in the Rs 1,001-7,500 band) and 18% with ITC above that. The finance ministry confirmed that the 5% rate carries no ITC. Sources: [TaxGuru](https://taxguru.in/goods-and-service-tax/gst-implication-hotel-industry-due-rate-rationalization-gst-2-0-regime.html); [VATupdate](https://www.vatupdate.com/2025/09/18/finance-ministry-confirms-no-itc-for-hotel-rooms-under-rs-7500-with-5-gst-rate/); [Bajaj Finserv](https://www.bajajfinserv.in/all-about-gst-on-hotel-rooms)
- **Which value sets the slab:** one source says the actual invoiced value per unit per day decides the slab, not the declared tariff. Another says a room at exactly Rs 7,500 is in the 5% slab. Sources: [themunim](https://themunim.com/blog/gst-on-hotel-rooms/); [Masters India](https://www.mastersindia.co/blog/gst-changes-hotel-industry-itc/)
- **Rooms under Rs 1,000:** these have been exempt since GST began. Source: [carajput](https://carajput.com/blog/gst-rate-on-hospitality-industry-hotel-rooms-in-india/)
- **Restaurants:**
  - Standalone restaurants pay 5% without ITC and cannot opt for 18%.
  - Restaurants in "specified premises" (hotels with any room above Rs 7,500) pay 18% with ITC.
  - A hotel with both 5% and 18% supplies must reverse ITC proportionately on common inputs.

  Sources: [djubo](https://djubo.com/blog/gst-reforms-2025-hotels-restaurants); [Masters India](https://www.mastersindia.co/blog/gst-changes-hotel-industry-itc/)
- **Hall without food:** renting a banquet or marriage hall without food is 18% with ITC, as renting of immovable property. Sources: [disytax](https://disytax.com/?p=24939); [Busy](https://busy.in/gst-rates/marriage-hall)
- **Catering:** outdoor catering is 5% without ITC (mandatory) unless it is at specified premises, where it is 18% with ITC. Sources: [Busy food](https://busy.in/gst-rates/food-business); [Mondaq](https://webiis10.mondaq.com/india/sales-taxes-vat-gst/1614240/gst-on-catering-services-banquet-hall-rates-in-india)
- **Hall + food packages:** sources conflict.
  - One source says a non-specified hall with catering is 5%.
  - Another says a standalone hall with food is 18%.
  - A third says any bundled package is 18% with ITC.

  Sources: [Busy](https://busy.in/gst-rates/marriage-hall); [disytax](https://disytax.com/?p=24939); [Mondaq](https://webiis10.mondaq.com/india/sales-taxes-vat-gst/1614240/gst-on-catering-services-banquet-hall-rates-in-india)
- **Advances:** Notification 66/2017-CT removed GST on advances for goods only. For services, the time of supply under s.13 is the earliest of invoice, receipt of payment or provision of service, so GST is due in the month the advance is received. Sources: [GST Council flyer](https://gstcouncil.gov.in/sites/default/files/e-version-gst-flyers/Time%20of%20supply%20in%20GST.pdf); [Tally](https://tallysolutions.com/gst/when-is-gst-payable-on-advance-payments-rules-for-goods-vs-services/)
- **Cancellation charges:** Circular 178/10/2022 (3 Aug 2022) treats cancellation charges for hotel and travel bookings as consideration for the booked service, taxed at the same rate (for example 5% on a 5% room, 18% on a banquet). Sources: [Khaitan](https://khaitanco.com/sites/default/files/2022-08/Ergo_05082022.pdf); [taxo.online](https://taxo.online/?p=94248); [kanakkupillai](https://www.kanakkupillai.com/learn/gst-on-hotel-rooms/)
- **Forfeited advances:** the same circular says liquidated damages are not always a supply. Forfeiture can be taxable where the booking contract provides for it (Schedule II 5(e)). This is disputed, with views that forfeiture is a breach consequence and not a supply. A 2025 advance ruling reportedly favoured taxability. Sources: [casahuja](https://www.casahuja.com/2025/07/forfeiture-of-booking-advances-under.html); [taxo.online](https://taxo.online/latest-articles/whether-forfeiture-of-deposit-amounts-to-supply-gst-articles/); [TaxTMI](https://www.taxtmi.com/forum/issue?id=120820)

### Inferences
- **Room rate engine:** the app needs a per-unit, per-day value test (rooms up to Rs 7,500 at 5%, above at 18%). It should recompute the rate when discounts or extra beds change the invoiced value, and flag the property as "specified premises" when any room exceeds Rs 7,500, because that changes restaurant and catering rates.
- **Line items:** package bookings should keep hall, food and decor as separate taxable lines, with a configurable "composite principal supply" rule, given the uncertainty about bundled packages.
- **Advances:** issue receipt vouchers with GST on advances. Issue refund vouchers or credit notes (s.34) on refunds. On cancellation, tax only the retained amount at the original rate.

### Gaps
- I did not read the text of Notification 15/2025 directly. Two points are unconfirmed:
  - Whether exactly Rs 7,500 falls in the 5% or the 18% band. The old wording used "above".
  - Whether the under-Rs 1,000 exemption continues unchanged.
- The tax treatment of hall + food + decor packages (composite vs mixed supply) has no authoritative CBIC clarification in the sources found.

## Guest records: register, ID, Form C, Sarai Act / police

### Takeaway
Hotels, guest houses and homestays must file Form C online for every foreign guest within 24 hours of arrival via indianfrro.gov.in, and keep a guest register. Indian-guest ID and register rules come from state police and Sarai Act-type laws and vary by state.

### Cited Findings
- **Form C:**
  - Form C must be filed online within 24 hours for any foreigner staying for payment, at hotels, guest houses, dharamshalas or private homes.
  - The property must first register on the Bureau of Immigration Form C portal, and FRRO approves the account. Approval can take about 7 days.
  - Form B is a guest register covering both Indian and foreign guests.

  Sources: [Business Standard](https://www.business-standard.com/finance/personal-finance/renting-your-home-to-foreigners-follow-these-rules-to-avoid-legal-trouble-124081500341_1.html); [Airbnb India](https://www.airbnb.co.in/help/article/1641); official portal: https://indianfrro.gov.in/frro/FormC
- **Legal basis:** a Goa government notice (Dec 2025) links the requirement to the Immigration and Foreigners Act, 2025, in force from Sep 2025. Earlier guidance relied on the Foreigners Act 1946 and the Registration of Foreigners Rules 1992. Source: [Goa govt](https://www.goa.gov.in/wp-content/uploads/2025/12/ONLINE-FILLING-OF.pdf)
- **Checkout reporting:** some FRROs (for example Chennai) also require checkout reporting. Source: [BAL](https://bal.com/perspectives/bal-news/foreign-residents-must-file-new-paperwork-from-landlords)

### Inferences
- **Guest register fields:** the register should capture for each guest:
  - name, address, nationality, ID type and number, ID scan
  - arrival and departure
  - for foreigners: passport and visa number, and a Form C submission number with a 24-hour deadline alert

### Gaps
- I did not research state Sarai Act and police verification rules (for example Delhi police lodge rules, Maharashtra rules). Ask local police.
- The rules under the 2025 Act may change the Form C format and timelines. Not verified.

## Events: music licences, noise, fire NOC, municipal, liquor, local taxes

### Takeaway
- **Weddings and music:** a DPIIT public notice of 24 Jul 2023 said s.52(1)(za) of the Copyright Act exempts music at weddings, but its status is contested and may be on hold. Other parties and corporate events need PPL/IPRS/Novex licences.
- **Noise:** loudspeakers are banned from 10 pm to 6 am, except in closed halls. The state may relax this until midnight for up to 15 days a year.

### Cited Findings
- **DPIIT notice and its status:**
  - The DPIIT notice of 24 Jul 2023 said "religious ceremony" includes marriage processions and related festivities, and directed copyright societies not to collect royalties for them.
  - Courts have narrowed this:
    - A Goa circular based on the notice was quashed.
    - A Gujarat HC ruling in the Novex case limited the exemption for commercial performances.
    - A Punjab and Haryana HC ruling rejected automatic cover for DJ-played recordings.
  - DPIIT reportedly put the notice on hold in Nov 2024.

  Sources: [SpicyIP](https://spicyip.com/2024/11/spicyip-tidbit-dpiit-hits-pause-on-public-notice-concerning-music-playing-at-weddings-amid-novex-case-appeal.html); [S.S. Rana](https://ssrana.in/articles/marriage-music-dpiit-issues-public-notice/); [Mondaq](https://www.mondaq.com/india/copyright/1550460/do-you-really-need-ppl-novex-and-iprs-licenses-for-weddings); [FoxMandal](https://foxmandal.in/news/goa-govts-music-at-weddings-circular-quashed/)
- **Noise rules:**
  - The Noise Pollution (Regulation and Control) Rules 2000 ban loudspeakers from 10 pm to 6 am, except in closed premises such as auditoria and community halls.
  - Rule 5(3) lets the state allow use until midnight on up to 15 notified festive days per year.
  - The boundary limit is 10 dB(A) above ambient or 75 dB(A), whichever is lower.
  - The Supreme Court (2005) upheld these rules and held that the state cannot delegate the exemption power.

  Sources: [SCC Online](https://scconline.com/blog/post/2017/04/18/use-of-loudspeaker-or-public-address-system-prohibited-from-10-pm-to-6-am/amp); [elaw rules](https://elaw.in/noise/rules.html); [Moneylife](https://moneylife.in/article/politics-of-noise-or-how-norms-are-drowned-in-the-cacophony/20090.html)

### Inferences
- **Event bookings:** the app should capture:
  - event type (wedding vs corporate/commercial), to prompt for music licences
  - indoor vs open lawn, and end time, with a warning after 10 pm for open venues
  - document slots for fire NOC, trade/eating-house licence, FSSAI and event liquor permit (state excise, one-day licence)

### Gaps
- I did not research fire NOC and occupancy limits, municipal or police event licences, or one-day liquor permit fees. These are all state-specific.
- I did not research local entertainment taxes that some municipalities still levy after GST. Luxury tax was subsumed into GST in 2017 (general knowledge, not sourced here).

## Consumer protection: refunds, cancellation, forfeiture disputes

### Takeaway
I found no specific sourced material in this pass. The GST forfeiture debate (above) touches on this, but consumer-law treatment was not researched.

### Cited Findings
- None sourced this pass.

### Inferences
- Under Indian contract law (s.74), forfeiting an entire advance can be challenged as unreasonable. Consumer commissions often order partial refunds. The app should store the signed cancellation policy (a slab by days before the event) on each booking and show it before payment. This is not sourced and needs verification.

### Gaps
- I did not research the Consumer Protection Act 2019 cases on banquet advance forfeiture, or the E-Commerce Rules 2020 refund-display duties.

## Income tax: TDS on hall rent (194I), 44AD/44ADA

### Takeaway
From 1 Apr 2025, TDS under s.194I applies when rent to one payee exceeds Rs 50,000 for a month or part of a month: 10% for land, building or furniture, 2% for plant and machinery. From 1 Apr 2026 this moves to s.393 of the Income-tax Act 2025.

### Cited Findings
- **Threshold:** Finance Act 2025 replaced the Rs 2.4 lakh per year threshold with Rs 50,000 per month (or part of a month). An association renting a hall above Rs 50,000 per month must deduct TDS. Sources: [StudyCafe](https://studycafe.in/no-tds-on-rent-if-monthly-rent-upto-rs-50000-budget-2025-364619.html); [TaxGuru](https://taxguru.in/income-tax/rent-crosses-rs-50000-individuals-deductors.html); [India Briefing](https://india-briefing.com/news/a-guide-to-indias-tds-rates-for-fy-2025-26-36999.html)
- **Rates and the 2026 Act:** 10% for buildings and 2% for plant and machinery. From 1 Apr 2026 this sits under s.393(1) of the new Act. Sources: [tax2win](https://tax2win.in/guide/section-194i-tds-on-rent); [TDSMAN](https://blog.tdsman.com/2026/05/tds-on-rent-section-3931-section-194i-a-b/)

### Inferences
- **TDS handling in the app:** record "TDS deducted by customer" on hall invoices for corporate clients, and track Form 16A / 26AS reconciliation.
- **Which TDS section applies:** whether a one-day hall booking with catering is "rent" (194I) or a "contract" (194C, 1-2%) depends on the facts. The app should let the user pick.
- **44AD:** hotels, halls and caterers are businesses, so 44AD presumptive tax (8%, or 6% on digital receipts, turnover up to Rs 2 crore / Rs 3 crore if cash is 5% or less) can apply. 44ADA is for professionals, so it does not apply. This is general knowledge, not sourced in this pass.

### Gaps
- No authoritative ruling on whether one-day banquet charges count as rent or as a contract was found.
- 44AD limits under the Income-tax Act 2025 were not verified.
