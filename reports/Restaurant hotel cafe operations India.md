# Small kitchens and lodges need tax-aware workflow

Indian restaurants, cafes and small lodges in 2025-2026 run on a simple loop: the order becomes a KOT, the KOT becomes the bill, and the bill closes at day end. Rooms follow a similar loop: booking, check-in, nightly charge, checkout. What makes billing software hard is the tax and compliance layer around that loop, not the loop itself. **Restaurant service is 5% GST without ITC everywhere except "specified premises", which pay 18% with ITC.** From 1 April 2025 a premises counts as specified if any room there sold above **Rs 7,500 per unit per day in the previous financial year** ([TaxGuru CBIC FAQ](https://taxguru.in/goods-and-service-tax/faqs-restaurant-service-supplied-specified-premises.html)). Rooms themselves are **5% without ITC up to Rs 7,500 a night and 18% with ITC above it** from 22 September 2025, tested on the actual price charged for each room-night ([Petpooja](https://blog.petpooja.com/finance-compliance/gst-on-hotel-rooms-slab-wise-rates/)). On Swiggy and Zomato orders the platform, not the restaurant, pays the 5% under section 9(5) ([CBIC Circular 167/2021](https://www.gstcouncil.gov.in/sites/default/files/2024-06/circular-167-2021-gst.pdf)). Service charge cannot be added by default ([Delhi HC](https://delhihighcourt.nic.in/app/showFileJudgment/PMS28032025CW106832022_170351.txt)). Lodges must file Form C for every foreign guest within 24 hours ([india.gov.in](https://www.india.gov.in/online-form-c-bureau-immigration)) and face police KYC drives that now cover every occupant of a room. The market splits in two. Petpooja (from **Rs 12,000 a year**, about Rs 32,000+ for the full stack) and eZee (about **Rs 2,250-7,500 a month**) cover operations deeply but cost a lot. Vyapar, myBillBook and Busy are cheap and strong on accounting but thin on KOT controls, room boards and police registers. A small-shop app that already has billing, stock and khata can fill that gap. To do it, it needs a lean KOT-and-table flow with leakage controls, a recipe-based stock deduction, aggregator and OTA payout reconciliation, a per-night room GST engine and a digital guest register. A few tax points remain disputed and need a CA's sign-off before the logic ships.

Background: an earlier report, [Restaurant and food kitchen support](Restaurant%20and%20food%20kitchen%20support.md), covered the kitchen side (caterers, tiffin services, recipe costing). This report focuses on dine-in service, lodges and compliance.

## One flag sets the restaurant rate for a whole year: Rs 7,500 room value

The restaurant rate is no longer something the outlet chooses on each invoice. It is a status attached to each premises for each financial year. Notification 05/2025-CT(Rate) removed the old "declared tariff" test and rewrote "specified premises" with effect from 1 April 2025 ([GST Council PDF](https://gstcouncil.gov.in/sites/default/files/2025-01/ctr05-2025.pdf)). Under the CBIC FAQ, **a premises becomes specified automatically if any accommodation unit was supplied above Rs 7,500 per unit per day in the preceding year**. The test uses the transaction value, because hotels price dynamically. The status is then fixed for the whole year, with no grace period ([TaxGuru CBIC FAQ](https://taxguru.in/goods-and-service-tax/faqs-restaurant-service-supplied-specified-premises.html)).

Hotel accommodation providers can also opt in or out:

| Form | Purpose | When to file |
|---|---|---|
| Annexure VII | Opt in (existing registrant) | 1 January to 31 March of the preceding year |
| Annexure VIII | Opt in (new registrant) | Within 15 days of the REG-02 acknowledgement (ARN) |
| Annexure IX | Opt out | 1 January to 31 March |

Each premises needs its own declaration ([TaxGuru CBIC FAQ](https://taxguru.in/goods-and-service-tax/faqs-restaurant-service-supplied-specified-premises.html)). The GSTN advisory moved filing onto the portal, with the FY 2026-27 window running from 1 January to 31 March 2026 ([GSTN advisory](https://www.mahagst.gov.in/public/uploads/gstnadvisory/1768891705_391%20Advisory%20on%20Filing%20Opt-In%20Declaration%20for%20Specified%20Premises,%202025.pdf)). **Standalone restaurants cannot opt into 18%** ([Taxscan](https://www.taxscan.in/gst/gst-on-the-hospitality-industry-in-india-everything-you-need-to-know-about-gst-20-2)). The GST 2.0 changes of September 2025 left this restaurant split unchanged ([Razorpay](https://razorpay.com/learn/gst-on-food-and-restaurants/)).

Restaurant service is defined by the activity, not the premises, so **cloud kitchens are restaurant service too** ([CA Sahuja](https://www.casahuja.com/2026/09/gst-on-restaurant-cloud-kitchen-sales.html)). The FAQ's mall example shows why the flag must be stored per outlet. A restaurant inside the declared hotel address pays 18%, while another outlet in the same mall pays 5%. The 5% rate has a further cost: inputs used only for it carry no ITC, and common credit is reversed as if for an exempt supply ([TaxGuru CBIC FAQ](https://taxguru.in/goods-and-service-tax/faqs-restaurant-service-supplied-specified-premises.html)). The design follows directly. The outlet stores a per-year status (auto, opted in or opted out), and a lodge running the same app can work out the auto test from its own room invoices for the previous year. Commentators argue that the Annexure forms conflict with the statutory definition, but that dispute is unresolved and does not change what software should do today.

Outdoor catering follows the same flag. Event catering is **5% without ITC, and this rate is mandatory** for non-specified premises. Caterers in or at specified premises pay 18%. A bare banquet-hall rental with no food is 18% as renting of immovable property ([Mondaq](https://webiis10.mondaq.com/india/sales-taxes-vat-gst/1614240/gst-on-catering-services-banquet-hall-rates-in-india); [Taxscan AAR](https://www.taxscan.in/top-stories/aarrulesoutdoorcateringservicestaxableat5rulesactivityiscompositesupplus-984ofcgsttngstacts-1446218)). Busy's rate page claims 18% for outdoor catering, but it labels its own rates "expected" and contradicts itself, so it should not be relied on ([Busy](https://busy.in/gst-rates/outdoor-catering-services/)).

### Aggregator orders, composition, liquor and service charge each change the bill

Since 1 January 2022, **Swiggy and Zomato are the deemed suppliers of restaurant service** and pay the 5% themselves. The restaurant still reports these sales, but without paying tax on them:

- in **GSTR-1 Table 14(b)** ([GST portal help](https://tutorial.gst.gov.in/contextualhelp/Einv/SUPECO_14.htm));
- in **GSTR-3B Table 3.1.1(ii)**, kept out of 3.1(a) ([ClearTax](https://cleartax.in/s/table-3-1-1-of-gstr-3b-for-e-commerce-transactions-under-95)).

Older advice to use Table 8 and 3.1(c) has been superseded ([CAclubindia](https://www.caclubindia.com/articles/gst-on-restaurant-services-through-zomato-swiggy-etc-reporting-in-gstr-3b-47550.asp)). Three limits apply to 9(5):

- Restaurants in specified premises are excluded from 9(5) and pay their own 18%.
- Packaged goods, sweets and bakery items sold through a platform can fall under section 52 TCS instead ([CA Sahuja](https://www.casahuja.com/2026/09/gst-on-restaurant-cloud-kitchen-sales.html)).
- The section 52 TCS rate itself was cut to **0.5% from 10 July 2024** ([Taxmann](https://www.taxmann.com/post/blog/ecos-to-collect-0-5-tcs-on-net-value-of-taxable-supplies-made-through-it-by-other-suppliers-notification/)). Pages that still quote 1% are out of date.

So each aggregator order should record the platform's GSTIN and print a "GST payable by e-commerce operator u/s 9(5)" note.

Composition restaurants pay **5% (2.5% CGST + 2.5% SGST)**, issue a bill of supply and get no ITC ([TaxGuru](https://taxguru.in/goods-and-service-tax/analysis-composition-levy-section-10-cgst-act-2017.html)). Whether a composition restaurant may sell on aggregators is genuinely disputed:

- **Permissive view:** 9(5) supplies carry no section 52 TCS, so the section 10(2)(d) bar does not apply ([CA Sahuja](https://www.casahuja.com/2026/09/gst-on-restaurant-cloud-kitchen-sales.html)).
- **Restrictive view:** services through any e-commerce operator still bar composition ([CA Karan Seth notes](https://bhagyaachievers.com/data/community-data-files/students-notes/1779897212IDT%20chart%20Book%20Ch%20ECO%20by%20CA%20Karan%20seth.pdf)).

The app should warn when a composition outlet turns on aggregator channels, not block it.

**Alcohol for human consumption is outside GST.** Restaurants bill it separately under state VAT, need a separate VAT registration, and report it as non-GST in GSTR-1 Table 8 ([Razorpay](https://razorpay.com/learn/gst-on-food-and-restaurants/)). That means a separate bill series with a state-configurable VAT rate.

**Every food business must print its 14-digit FSSAI number on every bill**, a rule enforced since 1 January 2022 ([FSSAI order](https://mail.fssai.gov.in/upload/advisories/2021/10/6156936ac80bbOrder_License_Number_Print_01_10_2021.pdf)).

Service charge is now settled law for billing purposes. On 28 March 2025 the Delhi High Court upheld the CCPA guidelines: **service charge must be voluntary and cannot be added to the bill by default** ([Bar & Bench](https://www.barandbench.com/news/restaurants-and-hotels-cannot-levy-mandatory-service-charge-delhi-high-court-clarifies)). The NRAI and FHRAI appeals were admitted with no interim relief, and the ban remained in force as of November 2026 ([Republic](https://www.republicworld.com/india/delhi-hc-clarifies-no-interim-relief-to-restaurants-against-ban-on-mandatory-service-charges-2026-11-19-141391)).

Packaging is unsettled. One view taxes separately charged packing as part of the composite 5% food supply ([Taxmann](https://www.taxmann.com/post/blog/gst-on-supply-of-food-beverage-services)); another taxes it at 18% ([TaxTMI](https://www.taxtmi.com/article/detailed?id=13608)). Defaulting to 5% with an override is the defensible choice. The platform's own delivery fee is its supply, not the restaurant's ([Taxmann](https://www.taxmann.com/post/blog/gst-on-supply-of-food-beverage-services)).

## KOT discipline, not menu design, is where owners lose money

The industry-standard floor flow is consistent across vendors:

1. A captain or biller punches items against a table, takeaway or delivery order.
2. The POS fires **one KOT per kitchen station** (cold section, main kitchen, bar). Each KOT carries a running serial number, a timestamp and modifier notes such as "Jain", "no onion" or "half plate".
3. The table stays "running" while further KOTs are added.
4. The same order becomes the GST bill without re-entry.

([Petpooja KOT glossary](https://blog.petpooja.com/glossary/kitchen-order-ticket/))

Changes are raised as modify, void or transfer KOTs. **Cancelling a KOT only pulls the dish from the kitchen; it does not remove the charge from a bill that has already printed**, which must be reversed separately ([Petpooja KOT cancellation](https://blog.petpooja.com/glossary/kot-cancellation/)). Tables can be moved or merged while orders are running, and each move is logged. Bills are split only at settlement, in one of three ways:

- by percentage;
- by price (each guest pays for their own items);
- by proportion (shared dishes divided, individual items kept).

Each split is its own tax document and can be paid in its own mode ([Petpooja split/merge](https://blog.petpooja.com/operations-workflows/split-restaurant-bill-merge-tables-without-errors/)). eZee Burrp and Yanolja document the same void-KOT and void-settled-receipt pattern ([eZee](https://cmezee.freshdesk.com/support/solutions/articles/9000258834-how-to-void-kot-in-ezee-burrp-7-0-)), so this is the norm across the industry, not one vendor's design.

Menus follow the same structure across vendors:

- items with **variants** (half and full is the dhaba staple);
- add-ons and modifiers;
- a kitchen station for each item;
- **separate price lists per channel** (dine-in, takeaway, delivery), because delivery carries commission and packaging costs ([Petpooja dynamic pricing](https://blog.petpooja.com/glossary/dynamic-pricing/));
- time-bound offers such as happy hour, which should always have an end date ([Petpooja discounts](https://blog.petpooja.com/operations-workflows/types-of-restaurant-discounts/)).

Stock follows the recipe. Each sale deducts raw material through item recipes, with **multi-stage recipes** for semi-finished goods, as in the chain kaju → kaju paste → kaju katli ([GoFrugal](https://www.gofrugal.com/restaurant/features/recipe-management-system.html)). Day-end reports compare actual consumption against what the recipes predict ([Petpooja material consumption](https://blog.petpooja.com/glossary/material-consumption/)).

Day end reconciles recorded sales against cash, card, UPI and online receipts, broken down by item, payment mode, discounts, taxes and expenses ([Petpooja day end](https://blog.petpooja.com/finance-compliance/restaurant-day-end-report-how-close-and-reconcile/)). A shift change closes one biller's drawer session and opens the next ([Petpooja shift change](https://blog.petpooja.com/glossary/quick-shift-change/)). An X report gives a mid-shift review; a Z report gives the final totals and resets them ([Petpooja Z report](https://blog.petpooja.com/glossary/z-report/)).

Owners care most about the leakage reports:

- KOT modifications;
- reprint counts;
- edits made after a bill is printed;
- complimentary (comp) orders.

Every action is stamped with user, time and terminal. The red-flag example is telling: **one biller with 14 cancelled KOTs in a week, all marked "wrong entry", all after 10 pm** ([Petpooja leakage panel](https://blog.petpooja.com/operations-workflows/read-your-pos-leakage-panel-cancels-waivers-reprints/)). The controls that matter are:

- preset mandatory cancel reasons (up to four);
- a separate "After Settlement Modification" right;
- refunds and settled-bill cancels limited to supervisors;
- a weekly five-minute review.

These controls matter more to a small owner than a kitchen display screen. "NC" (non-chargeable) bills, a common Indian POS term, behave like Petpooja's complimentary and waiver records. No source defines NC as a separate document type, so treat it as a comp that needs a reason and an approver.

The market is large and mostly informal. Food services were worth about **Rs 5.69 lakh crore in FY24, with 56% unorganised** ([NRAI](https://nrai.org/food-services-market-to-touch-rs-7-76-trillion-by-2028)). Most outlets are owner-run dhabas and cafes where price and simplicity decide the purchase. No independent survey measures leakage or POS adoption among them, so the size of the opportunity is an inference, not a measurement.

## Aggregators and OTAs both take 15-30% and hide it in the payout

The delivery side of a restaurant and the booking side of a lodge have the same problem: a platform takes a commission that is hard to see, then pays out a net figure that no longer matches the bills.

**Aggregators.** Swiggy and Zomato headline commissions run **16-30%** ([YourStory](https://yourstory.com/2025/07/zomato-swiggy-vs-restaurants-online-food-delivery-ondc-rapido)). Ads and banners push the effective rate to **35-40%** ([StartupTalky](https://startuptalky.com/food-delivery-apps-charges)). One Bengaluru restaurant received **under 40% of gross** after all charges ([Mint via Magzter](https://www.magzter.com/hi/stories/newspaper/Mint-Mumbai/RESTAURANTS-CHEW-ON-OLD-TRICKS-AS-AGGREGATORS-BITE)), and NRAI has flagged opaque ad deductions ([Storyboard18](https://www.storyboard18.com/advertising/nrai-flags-opaque-ad-spends-and-algorithmic-blind-spots-on-quick-commerce-platforms-84173.htm)). Petpooja sells reconciliation as a paid add-on. It matches payout files against POS orders and flags differences in amount, status and missing orders ([Petpooja reconciliation](https://www.petpooja.com/online-order-reconciliation)). Card payments are settled the next working day minus MDR, while P2M UPI settles with zero MDR, so bank deposits never match the day's sales one to one ([Petpooja bank deposits](https://blog.petpooja.com/operations-workflows/why-swiggy-zomato-sales-bank-deposits-never-match/)).

**OTAs.** Lodge commissions are contract-specific:

- **MakeMyTrip/Goibibo**: reportedly 15-22%, with a cap near 22% reached after boycotts ([Mordor Intelligence](https://www.mordorintelligence.com/industry-reports/india-online-accommodation-market)).
- **Booking.com**: about 15% baseline within a 10-20% range ([SmartOrder](https://www.smartorder.ai/resources/blog/the-complete-guide-to-ota-commission-rates.md)).
- **Agoda**: deducts commission from prepaid bookings and issues statements every two weeks. Since 2025 it has charged commission on the tax-inclusive rate, which FHRAI disputes ([Millennium Post](https://www.millenniumpost.in/business/fhrai-raises-unfair-practices-gst-compliance-concerns-against-agoda-607250)).
- **OYO**: owners in eight cities have protested unpaid minimum guarantees and deductions that were not in their contracts ([Inc42](https://inc42.com/buzz/oyo-hotel-protests-why-are-small-hotel-owners-feeling-cheated-by-oyo)).

The CCI fined MakeMyTrip-Goibibo **Rs 223.48 crore** in 2022 over price parity ([Inc42](https://inc42.com/buzz/makemytrip-and-oyo-partnership-raises-concerns-for-independent-hotels)).

On GST for OTA bookings, the platform pays under 9(5) only when the hotel itself is not liable to register. Registered hotels pay their own GST ([TaxTMI](https://www.taxtmi.com/tmi_blog_details?id=794221)).

Building direct API integrations is the wrong first move for a small-shop app. Aggregator APIs need partner status, and a channel manager needs a certified integration with each OTA. Even Hotelogix charges **$1 per room per month** for channel-manager connectivity alone ([Hotelogix](https://www.hotelogix.com/independent-property-pricing)). The cheaper path covers most of the pain:

- Tag every order or booking with its source and platform reference.
- Store the expected commission % for each source.
- Keep a receivable ledger per platform.
- Reconcile it against an uploaded payout statement: gross, minus commission, minus 18% GST on commission, minus TCS/TDS and ads, gives the expected net.

The GST on commission is a real cost for a 5% restaurant, because that restaurant cannot claim it back as ITC. The current section 194-O TDS rate on platform payouts was not verified in this research, so it should be a configurable field, not a hard-coded value.

## Lodges bill per room-night and register every occupant

**Room GST is charged per room per night**, on the price actually charged after discount:

- **Rs 7,500.00 or less: 5% without ITC.** Hotels in this slab cannot opt for 18% ([CAclubindia](https://www.caclubindia.com/news/finance-ministry-clarifies-hotels-up-to-rs-7500-tariff-to-pay-5-percent-gst-without-itc-25462.asp)).
- **Above Rs 7,500: 18% with ITC.**
- **There is no exemption below Rs 1,000.** It was withdrawn in July 2022, so a Rs 600 dharamshala room is taxable at 5%.
- **A room listed at Rs 9,000 and sold at Rs 6,800 is taxed at 5%.**
- **Rooms are not added together.** Two rooms at Rs 5,000 each are each taxed at 5%.

([Petpooja](https://blog.petpooja.com/finance-compliance/gst-on-hotel-rooms-slab-wise-rates/))

The 5% room supply is treated like an exempt supply, so common ITC, including on capital goods, must be reversed proportionately. Hotels with every room at Rs 7,500 or below reversed their credit balance as on 22 September 2025 ([TaxGuru](https://taxguru.in/goods-and-service-tax/gst-implication-hotel-industry-due-rate-rationalization-gst-2-0-regime.html)). Brigade Group still shows 0% for rooms under Rs 1,000 ([Brigade](https://www.brigadegroup.com/blog/hospitality/gst-on-hotel-rooms-india)); that is outdated. The practical rule for billing is to compute the rate on each night, not on the stay total. If a discount takes one night to Rs 7,500 or below, that night drops to 5%.

Two treatments are common practitioner views but have no source here:

- Adding an extra-bed charge into the per-unit value.
- Treating CP, MAP or AP meal packages as a composite supply taxed at the room rate.

These belong on the CA review list.

### Front-desk compliance

Compliance at the front desk is tightening:

- **Form C.** Every hotel, guest house and dharamshala must file Form C online at indianfrro.gov.in for each foreign guest within 24 hours of arrival. Nepal and Bhutan nationals are exempt ([india.gov.in](https://www.india.gov.in/online-form-c-bureau-immigration)). Airbnb's host guide says Form C is filed at both check-in and check-out ([Airbnb](https://es-l.airbnb.com/help/article/1641)). No official page confirms the departure filing nationwide.
- **Police KYC.** In July 2026 Hyderabad Police required every guest to be verified with a government photo ID. The register must hold names, addresses, phone numbers and check-in and check-out times for **all occupants, not just the person who booked**. ID copies must be kept and CCTV footage preserved ([Telangana Today](https://telanganatoday.com/hotels-lodges-under-police-scanner-for-lax-guest-verification-stress-on-kyc-norms)).
- **District and city portals.** Jhabua district wants monthly submissions to police ([Free Press Journal](https://www.freepressjournal.in/amp/indore/tenant-verification-made-mandatory-across-jhabua)). Ahmedabad links the Aadhaar App to its PATHIK reporting portal ([Asianet](https://newsable.asianetnews.com/amp/india/ahmedabad-crime-branch-pioneers-aadhaar-guest-verification-with-pathik-articleshow-kp5la61)).
- **Aadhaar photocopies.** UIDAI is moving hotels away from Aadhaar photocopies. Hotels would register as offline verification entities and verify guests by QR code or the Aadhaar App. Passport, driving licence and voter ID remain valid ([Business Today](https://www.businesstoday.in/india/story/do-you-still-need-aadhaar-for-hotel-check-ins-heres-what-is-changing-552102-2026-08-30)).

So the guest register should store the ID type, the last four digits and how the ID was verified, not an Aadhaar image. Because city portals differ, a date-wise register export (PDF or Excel) is the portable way to meet police requests. The Sarai Act and state-specific rules on keeping ID copies were not researched.

### Room operations

eZee Absolute's night audit sets the reference for the operating loop. It runs six steps:

1. Review pending reservations.
2. Release no-shows.
3. Check room status.
4. Check unsettled folios.
5. Post nightly charges.
6. Open the new working date.

An auto-audit option exists ([eZee night audit](https://yanoljacloudsolution.freshdesk.com/en/support/solutions/articles/9000234652-how-to-perform-night-audit-or-day-close-in-ezee-absolute-)). Checkout marks a room Dirty ([eZee room status](https://yanoljacloudsolution.freshdesk.com/en/support/solutions/articles/9000234807-how-to-configure-statuses-dirty-clean-for-rooms-in-ezee-absolute-)). eZee also publishes a help article on catching up a working date stuck in the past, which shows small owners do skip the audit. A small app should post nightly charges automatically instead of depending on a manual ritual.

Checkout is usually between 10 am and 12 noon. Early check-in, when it is charged, costs about **25-50% of the room rate** ([Skyscanner](https://www.skyscanner.co.in/hotels/advice/hotel-check-in-check-out)). Meal plans carry a value per person; one Ajmer property gives MAP and AP guests a Rs 375 meal credit when there is no buffet ([Ambassador Ajmer](https://ambassadorajmer.com/tariff)).

Folios must handle the following:

- restaurant KOTs posted to the room;
- laundry and minibar charges;
- advance payments;
- mixed payment modes;
- splitting charges between guests or combining them into one invoice;
- group bookings.

myBillBook's hotel page lists the same set ([myBillBook](https://mybillbook.in/s/hotel-billing-software/)). Company and travel-agent credit bills map directly onto a khata ledger.

## Incumbents leave a gap between Rs 400 and Rs 2,000 a month

| Vendor | Strength | Gap for a small outlet | Price signal |
|---|---|---|---|
| Petpooja | Deepest Indian restaurant POS: KOT, leakage panel, multi-stage recipes, aggregator integration and reconciliation; claims 1,00,000+ outlets | Captain app, KDS and reconciliation sit in higher Operations tiers | Base Rs 12,000; Operations Rs 20,000-30,000; Marketing Rs 10,000-30,000 ex-tax ([Petpooja pricing](https://petpooja.com/pricing)) |
| Restroworks (Posist) | Enterprise chains, cluster pricing, server tablet app | Quote-only pricing, little public documentation | "From $200" on Capterra ([Capterra](https://www.capterra.com/p/142877/Restroworks/pricing/)) |
| Marg ERP9+ Restaurant | KOT, KDS, table transfer, colour-coded table status, recipe and food cost, waiter-wise reports | Desktop/offline; no confirmed hotel room module | Rs 7,200 / 12,600 / 25,200 licence ([SoftwareSuggest](https://www.softwaresuggest.com/marg-restaurant)) |
| Vyapar | KOT, tables, recipe costing, split bills, UPI | Thin leakage controls; no hotel features found | Not captured ([Vyapar](https://vyaparapp.in/pos-software/restaurant)) |
| Busy | Accounting, stock, payroll, "recipe costing" | No KOT or table billing mentioned | Plan names only ([Busy](https://busy.in/accounting/key-benefits-of-using-restaurant-specific-accounting-software/)) |
| myBillBook | Room-wise billing, minibar, split or combined invoices, GSTR-1 | No room board, police register or night audit | Rs 349-399/month ([myBillBook](https://mybillbook.in/s/hotel-billing-software/)) |
| eZee Absolute | Full PMS with night audit and housekeeping | Costly for small properties; add-on costs | About Rs 2,250-7,500/month (third-party) ([TechImply](https://www.techimply.com/profile/ezee-absolute)) |
| Hotelogix | Cloud PMS, POS posting to folio, ID scanner | No police reporting mentioned; channel manager extra | $3.99-5.99 per room per month, minimums apply ([Hotelogix](https://www.hotelogix.com/independent-property-pricing)) |
| IndiaMART lodge apps | Cheap, local | Feature depth unknown | Rs 999/month to Rs 24,999 one-time ([IndiaMART](https://m.indiamart.com/smartsoftwaretechnologies/hotel-management-software.html)) |

Petpooja's base plan is labelled one-time on its page but described as annual by third parties, so treat it as per outlet per year until confirmed. No source documents Busy or Vyapar hotel features.

The pattern is clear. Accounting-first apps (Busy, Vyapar, myBillBook, Marg) are cheap but weak on the operational controls that stop leakage and keep lodges compliant. Operations-first products (Petpooja, eZee, Hotelogix) have those controls but cost three to twenty times more. The Rs 999 lodge apps show that owners will pay something in between.

### The must-have feature list

The list below takes what is established practice and legally required from the notes and orders it for a small-shop billing app that already has stock, BOM and khata.

| Priority | Restaurant / cafe | Lodge / guest house | Shared compliance and money |
|---|---|---|---|
| **Must, phase 1** | Order types: dine-in table, takeaway, own delivery, aggregator. Running table with several KOTs and station routing. Modifier notes. Modify or void KOT with a mandatory reason. Table move and merge. Split at settlement. Multi-mode settle. Variants (half/full) and per-channel prices | Room board (vacant clean, vacant dirty, occupied, out of order, arriving, due out). Booking with advance. Check-in capturing every occupant's ID type, last 4 digits and verification method. Automatic nightly charge posting. Checkout with early/late and extra-bed lines. Folio with KOT-to-room, laundry and minibar | FSSAI number, GSTIN and CGST/SGST split on the bill. Per-outlet, per-year specified-premises flag (auto, opt-in, opt-out). Per-night room slab (≤ 7,500 = 5%, > 7,500 = 18%). 9(5) note and platform GSTIN on aggregator orders. GSTR-1 Table 14(b) export. Service charge off by default and removable |
| **Must, phase 2** | Leakage controls: owner PIN for comp/NC and large discounts, reprint counter, after-print edit log, settled-bill cancel limited to a supervisor, daily leakage summary on WhatsApp. Shift change, X/Z reports, day end by payment mode | Foreign-guest fields (passport, visa, arrival, next destination) with a 24-hour Form C alert. Date-wise police register export. Rate plans with meal plan, child and extra-adult rules. Company/agent bill-to on khata credit. Split folio | Booking/order source tagging with commission %. Platform receivable ledger. Payout CSV reconciliation (commission, GST on commission, TCS/TDS, ads). Composition warning when aggregator channels are on |
| **Should, phase 3** | Recipe per item and variant with automatic deduction. Semi-finished production entry. Wastage with a reason. Theoretical vs actual variance. Happy-hour price windows. Token number for QSR counters | Availability calendar with manual blocks to avoid overbooking. Direct-booking link with UPI advance. Occupancy, ADR and RevPAR. Arrivals and departures lists | Separate liquor bill series with state VAT, reported as non-GST. ITC reversal working paper for 5% outlets. Outdoor-catering invoice following the premises flag |
| **Later / partner** | Captain app on staff phones, KDS, QR table ordering, direct Swiggy/Zomato API | OTA channel manager, Aadhaar QR offline verification (needs OVSE registration) | E-invoicing for large B2B customers |

## Conclusion

The defining feature of hospitality billing in India is that the tax rate depends on facts outside the single bill: last year's highest room price, which channel an order came through, whether the outlet is under composition, whether an item is liquor. Software that stores those facts once, per outlet and per year, and applies them automatically removes the main compliance risk for a small owner. That matters more than adding menu features. The second insight is that restaurants and lodges share one design. A KOT posted to a table and a nightly charge posted to a room are both lines on an open folio. That folio closes into a bill, a khata entry or a platform receivable, and day end reconciles all three against cash. An app that already has billing, stock and khata can therefore cover both segments with one engine rather than two products.

Four tax items should go to a CA or the CBIC notification text before code ships, because the notes rely on secondary sources or show disagreement:

- the per-room versus hotel-wide slab test for mixed tariffs, and how extra beds and meal plans are treated;
- whether separately charged packaging is taxed at 5% or 18%;
- whether a composition restaurant may sell through aggregators;
- the current section 194-O TDS rate, along with exact SAC codes.

Two newer items are worth watching: a reported Notification 6/2026 that allows limited ITC between 5% hotels, and the pending NRAI/FHRAI appeal on service charge. Either could change the defaults within a year.
