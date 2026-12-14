# GST and compliance rules for restaurants, cafes and small hotels/lodges (India, as of Dec 2026)

Scope note: Most sources are secondary (TaxGuru, Taxmann, Petpooja, CA blogs) summarising CBIC notifications and FAQs. Primary notification PDFs were not opened in full except via summaries. Items marked UNVERIFIED need a check against the CBIC notification text before coding.

## Restaurant service GST after GST 2.0, and how "specified premises" is decided

### Takeaway
Restaurant service (dine-in, takeaway, cafe, cloud kitchen, room service) is 5% without ITC everywhere except "specified premises", where it is 18% with ITC. From 1 Apr 2025 a premises is "specified" if any room in it was sold above Rs 7,500 per unit per day (on the actual transaction value) in the previous FY. A hotel can also opt in by declaration (Annexure VII) or opt out (Annexure IX). Standalone restaurants cannot opt for 18%. The 22 Sep 2025 GST 2.0 changes did not alter this restaurant split.

### Cited Findings
- 18% with ITC = Entry 7(vi) of Notification 11/2017-CTR; 5% without ITC = Entry 7(ii). — [TaxGuru FAQ summary](https://taxguru.in/goods-and-service-tax/faqs-restaurant-service-supplied-specified-premises.html)
- Notification 05/2025-CT(Rate) dropped the "declared tariff" definition and rewrote "specified premises" with effect from 1 Apr 2025. — [GST Council PDF ctr05-2025](https://gstcouncil.gov.in/sites/default/files/2025-01/ctr05-2025.pdf); [TaxGuru](https://taxguru.in/goods-and-service-tax/gst-rate-changes-hotels-restaurant-services-wef-01-04-2025.html)
- CBIC FAQ (as summarised):
  - A premises is specified if, in the preceding FY, it supplied hotel accommodation with "value of supply of any unit of accommodation above Rs 7,500 per unit per day or equivalent". The test is the transaction value charged, not a declared tariff, because hotels use dynamic pricing (Q3, Q4).
  - Meeting the test makes the premises specified automatically, with no declaration needed (Q1, Q7).
  - Status is fixed for the whole FY (Q6). There is no grace period, and the status on 31 March is final (Q26).
  - Forms:
    - Annexure VII: opt-in by an existing registrant, filed 1 Jan to 31 Mar of the preceding FY. It continues until opt-out.
    - Annexure VIII: opt-in by a new registrant, within 15 days of the REG-02 ARN.
    - Annexure IX: opt-out, filed 1 Jan to 31 Mar.
  - Each premises needs its own declaration (Q13, Q16).
  - Mall example: a restaurant inside the declared address pays 18%, and another outlet in the same mall pays 5% (Q18).
  - Inputs used only for 5% restaurant supply: no ITC. Common ITC is reversed as if for an exempt supply (Q17).
  - Source: [TaxGuru CBIC FAQ](https://taxguru.in/goods-and-service-tax/faqs-restaurant-service-supplied-specified-premises.html)
- Only hotel accommodation providers can file the Annexure VII opt-in, not restaurants. — [search summary of TaxGuru/TMI sources](https://www.taxtmi.com/tmi_blog_details?id=794221)
- GSTN advisory: for FY 2026-27, Annexure VII opt-in was open 01.01.2026 to 31.03.2026, now filed on the portal. — [MahaGST GSTN advisory PDF](https://www.mahagst.gov.in/public/uploads/gstnadvisory/1768891705_391%20Advisory%20on%20Filing%20Opt-In%20Declaration%20for%20Specified%20Premises,%202025.pdf)
- Standalone establishments cannot declare themselves specified premises to charge 18% with ITC. — [Taxscan GST 2.0 hospitality](https://www.taxscan.in/gst/gst-on-the-hospitality-industry-in-india-everything-you-need-to-know-about-gst-20-2)
- Restaurant 5%/18% split described as unchanged post-Sep 2025. — [Djubo](https://www.djubo.com/blog/gst-reforms-2025-hotels-restaurants); [Razorpay 2026](https://razorpay.com/learn/gst-on-food-and-restaurants/)
- Restaurant service is defined by activity, not by premises (Circular 164/20/2021), so cloud kitchens are restaurant service. — [CA Sahuja, Sep 2026](https://www.casahuja.com/2026/09/gst-on-restaurant-cloud-kitchen-sales.html)
- Commentators argue Annexure VII/VIII/IX conflict with the statutory definition of specified premises. This is disputed and unresolved. — [TaxGuru search result](https://taxguru.in/goods-and-service-tax/faqs-restaurant-service-supplied-specified-premises.html)

### Inferences
- Data model: store a per-outlet flag `isSpecifiedPremises` per FY, with values auto (previous-FY max room rate > 7500), opted-in, or opted-out. It locks the restaurant rate at 5% (no ITC) or 18% (ITC) for the whole FY. A lodge's billing software can compute the auto test from its own previous-FY room invoices: max per-unit-per-day value > 7,500.
- 5% no-ITC restaurants must still track ITC on purchases for reversal under Rule 42/43 if they make other taxable supplies.

### Gaps
- SAC codes were not confirmed from a primary source in this session. From memory of the CBIC SAC scheme (verify before coding):
  - 996331: restaurants, cafes and similar eating facilities, including takeaway, room service and door delivery
  - 996332: food services by hotels, inns, guest houses and clubs
  - 996333: canteens
  - 996334: catering at exhibition halls, events, marriage halls and outdoor/indoor functions
  - 996311: room or unit accommodation by hotels, inns, guest houses and clubs
  - Many billing tools use 9963 at 4 digits. Under 5 crore turnover, a 4-digit HSN/SAC is required on B2B invoices (from memory).

## Hotel/lodge room GST slabs, value basis, extra bed and meal plans

### Takeaway
From 22 Sep 2025 (Notification 15/2025-CT(Rate)), rooms with a value of supply up to Rs 7,500 per unit per day are 5% without ITC (earlier 12% with ITC). Above Rs 7,500 they are 18% with ITC. There is no exemption below Rs 1,000; that was withdrawn on 18 Jul 2022. The slab is tested on the actual transaction value per room per night after discounts. Rooms are not aggregated. Hotels at 5% cannot opt for 18%.

### Cited Findings
- Notification 15/2025-CT(Rate), dated 17 Sep 2025 and effective 22 Sep 2025, created the two-slab structure.
- Notification 04/2022-CT(Rate) omitted the Rs 1,000 exemption (Entry 14 of 12/2017) from 18 Jul 2022, so a Rs 600 room is now 5%.
- Notification 20/2019-CT(Rate) moved the test from declared tariff to transaction value from 1 Oct 2019.
- Example: a room listed at 9,000 and sold at 6,800 is 5%. Two rooms at 5,000 each are each 5%.
- Some summaries put a room at exactly 7,500 in the higher slab. The notification wording "up to Rs 7,500" means 7,500.00 is 5% and above it is 18%.
- Source for the five points above: [Petpooja](https://blog.petpooja.com/finance-compliance/gst-on-hotel-rooms-slab-wise-rates/)
- Finance Ministry FAQ: hotels up to Rs 7,500 cannot opt for 18% with ITC and must charge 5%. — [CAclubindia](https://www.caclubindia.com/news/finance-ministry-clarifies-hotels-up-to-rs-7500-tariff-to-pay-5-percent-gst-without-itc-25462.asp)
- CBIC FAQ-1 (3 Sep 2025) and FAQ-2 (16 Sep 2025), Q9, on the 5% room supply:
  - It is treated on par with an exempt supply, and common ITC is reversed proportionately under s.17(2), including capital goods.
  - A hotel with all rooms at or below 7,500 reverses its electronic credit ledger balance as on 22 Sep 2025.
  - ITC could be used for supplies up to 21 Sep 2025.
  - Source: [TaxGuru GST 2.0 hotel](https://taxguru.in/goods-and-service-tax/gst-implication-hotel-industry-due-rate-rationalization-gst-2-0-regime.html)
- Conflict: Brigade Group blog lists 0% for rooms up to Rs 1,000. This is contradicted by Petpooja and the 2022 withdrawal, and is likely wrong. — [Brigade](https://www.brigadegroup.com/blog/hospitality/gst-on-hotel-rooms-india) vs [Petpooja](https://blog.petpooja.com/finance-compliance/gst-on-hotel-rooms-slab-wise-rates/); [Tribune 2022 on withdrawal](https://m.tribuneindia.com/news/himachal/hoteliers-upset-over-gst-on-rooms-below-1k-408940)
- UNVERIFIED: a reported Notification 6/2026-CT(Rate) lets a 5% hotel take ITC on accommodation bought from another hotel in the same line of business, capped at 5%. The 57th GST Council meeting (reported 8 Oct 2026) reportedly did not change hotel rates. — [A2Z Taxcorp](https://a2ztaxcorp.net/services-rate-notification-amended-itc-in-the-same-line-of-business-allowed-for-5-hotel-accommodation-restaurant-and-outdoor-catering-services-5-option-for-passenger-transport-and-renting-of-electr/); [search summary](https://taxguru.in/?p=1105553)

### Inferences
- Compute the slab per room-night on the net charged value after discount. A reasonable implementation also adds the extra-bed charge into the unit value if it is billed for the same unit. This is a common practitioner view, not confirmed here.
- Meal plans: CP/MAP/AP packages are typically treated as a composite supply with accommodation as the principal supply, so the whole package takes the room rate. This is the usual reading of s.8 CGST and is not confirmed by a source in this session. Billing food separately in-house would instead attract the restaurant rate.

### Gaps
- No primary source found on extra bed inclusion in the per-unit value, or on CP/MAP/AP composite treatment.
- The Notification 15/2025 text itself was not opened.

## Outdoor catering and banquet

### Takeaway
Event-based outdoor catering, including catering with a hall/premises rental, is 5% without ITC unless the caterer is in or is a specified premises, in which case it is 18% with ITC. The 5% entry is mandatory for non-specified premises. A bare banquet hall rental without food is 18% (renting of immovable property). Some blogs claim outdoor catering is 18% after GST 2.0; that claim is low-quality and contradicted.

### Cited Findings
- Outdoor catering at non-specified premises is 5% without ITC under Entry 7(iv), which is mandatory (AAR). Catering by suppliers at or located in specified premises is 18% with ITC. Composite catering plus premises rental follows the same split. A bare banquet hall rental is 18% with ITC. — [Mondaq](https://webiis10.mondaq.com/india/sales-taxes-vat-gst/1614240/gst-on-catering-services-banquet-hall-rates-in-india); [Taxscan AAR](https://www.taxscan.in/top-stories/aarrulesoutdoorcateringservicestaxableat5rulesactivityiscompositesupplus-984ofcgsttngstacts-1446218)
- "Outdoor catering" is restricted to event-based, occasional functions. — [TMI forum](https://www.taxtmi.com/forum/issue?id=117195)
- The revised specified-premises definition also governs the catering rate (CBIC FAQ Q23). — [TaxGuru FAQ](https://taxguru.in/goods-and-service-tax/faqs-restaurant-service-supplied-specified-premises.html)
- Conflict: Busy.in claims non-restaurant outdoor catering and wedding composite contracts are 18%. The page is internally inconsistent and labels its rates "expected", so treat it as unreliable. — [Busy](https://busy.in/gst-rates/outdoor-catering-services/)

### Inferences
- Default catering invoices to 5% (no ITC), switching to 18% only when the outlet's specified-premises flag is on.

### Gaps
- Canteen/contract catering (for example office mess) rates were not researched.

## Section 9(5) e-commerce (Swiggy/Zomato, OTAs), TCS and TDS

### Takeaway
Since 1 Jan 2022, the food aggregator is the deemed supplier and pays the 5% on restaurant orders. The restaurant's invoice to the customer via the app carries no GST liability for the restaurant. The restaurant reports these sales in GSTR-1 Table 14(b) and GSTR-3B Table 3.1.1(ii), without paying tax and keeping them out of 3.1(a). Section 52 TCS (now 0.5%) does not apply to 9(5) restaurant supplies, but does apply to goods (packaged items) sold via an ECO. Hotels inside specified premises are outside 9(5) and pay 18% themselves. For rooms, the OTA pays under 9(5) only when the hotel is not liable to register; registered hotels pay their own GST and the OTA collects TCS.

### Cited Findings
- Restaurant service via ECO moved to 9(5) by Notification 17/2021-CT(Rate), effective 1 Jan 2022.
  - Circular 167/23/2021: a restaurant need not register merely for ECO sales.
  - Restaurants in specified premises are excluded from 9(5).
  - Sweets, bakery and packaged goods may fall under s.52 TCS instead.
  - Source: [CA Sahuja, Sep 2026](https://www.casahuja.com/2026/09/gst-on-restaurant-cloud-kitchen-sales.html); [Circular 167/2021 PDF](https://www.gstcouncil.gov.in/sites/default/files/2024-06/circular-167-2021-gst.pdf)
- GSTR-1:
  - Table 14(a): supplies on which the ECO collects TCS.
  - Table 14(b): supplies on which the ECO pays tax under 9(5).
  - Table 15: reported by the ECO.
  - Tables 14/15 were added by Notification 26/2022-CT.
  - Source: [GST portal help Table 14](https://tutorial.gst.gov.in/contextualhelp/Einv/SUPECO_14.htm); [TaxGuru](https://taxguru.in/goods-and-service-tax/advisory-gstr-1-iff-tables-14-15.html)
- GSTR-3B: the ECO reports 9(5) supplies in Table 3.1.1(i). The supplier reports them in 3.1.1(ii) and not in 3.1(a). — [ClearTax](https://cleartax.in/s/table-3-1-1-of-gstr-3b-for-e-commerce-transactions-under-95)
  - Older conflicting guidance said to use Table 8 of GSTR-1 and 3.1(c) of GSTR-3B "for the time being". It is superseded by Table 14 / 3.1.1. — [CAclubindia](https://www.caclubindia.com/articles/gst-on-restaurant-services-through-zomato-swiggy-etc-reporting-in-gstr-3b-47550.asp)
- Section 52 TCS was cut from 1% to 0.5% (0.25% CGST + 0.25% SGST, or 0.5% IGST) by Notification 15/2024-CT and 01/2024-IT dated 10 Jul 2024. — [Taxmann](https://www.taxmann.com/post/blog/ecos-to-collect-0-5-tcs-on-net-value-of-taxable-supplies-made-through-it-by-other-suppliers-notification/); [GST Council PDF](https://gstcouncil.gov.in/sites/default/files/2024-09/central-tax-15h-2024-11072024.pdf)
  - The CA Sahuja page still says 1%, which is outdated.
- The 55th GST Council clarified that ECOs pay 9(5) tax in cash and need not reverse ITC. — [CA Sahuja](https://www.casahuja.com/2026/09/gst-on-restaurant-cloud-kitchen-sales.html)
- Accommodation via ECO falls under 9(5) except where the supplier is liable to register under s.22(1). Notification 08/2025-CT(Rate) aligned 17/2017-CT(Rate) with the new definitions from 1 Apr 2025. — [search summary of TMI/TaxGuru](https://www.taxtmi.com/tmi_blog_details?id=794221); [Lookuptax](https://lookuptax.com/tax-changes/india/gst-specified-premises-hotels-2025)
- 194-O income-tax TDS on ECO payouts: 1% was reduced to 0.1% from 1 Oct 2024 (Finance (No.2) Act 2024). This comes from memory and was NOT verified in this session.

### Inferences
- Aggregator orders: the bill should show "GST payable by ECO u/s 9(5)" with the GSTIN of the ECO. Store the ECO GSTIN per order for Table 14(b).
- Payout reconciliation should net platform commission (18% GST charged to the restaurant on commission; ITC is blocked if the restaurant is at 5%) and TDS 194-O. GST TCS is only on goods supplies.

### Gaps
- The 194-O current rate has no source in this session.
- The exact current wording of the 9(5) accommodation entry was not opened. Under GST 2.0, whether OTAs pay 5% or the slab rate under 9(5) is unconfirmed.

## Composition scheme for restaurants

### Takeaway
Restaurants can opt for composition under s.10(1)(b) at 5% (2.5% CGST + 2.5% SGST), issue a bill of supply without collecting tax, and have no ITC. The turnover limit is Rs 1.5 crore (Rs 75 lakh in special-category states, from memory). Whether a composition restaurant may sell on Swiggy/Zomato is disputed. The permissive view is that 9(5) supplies bear no s.52 TCS, so the s.10(2)(d) bar does not bite. The restrictive view is that services through any TCS-liable ECO bar composition. The 2023 relaxation covered goods only.

### Cited Findings
- Composition restaurant rate: 2.5% + 2.5% = 5%. The s.10(2)(d) bar is on supplies through TCS-collecting ECOs. — [TaxGuru](https://taxguru.in/goods-and-service-tax/analysis-composition-levy-section-10-cgst-act-2017.html)
- Permissive view (9(5) supplies are not s.52 TCS supplies) versus non-uniform departmental positions. — [CA Sahuja](https://www.casahuja.com/2026/09/gst-on-restaurant-cloud-kitchen-sales.html); [TMI forum](https://www.taxtmi.com/forum/issue?id=119786)
- Restrictive view: composition suppliers are still not permitted to supply services through an ECO. — [CA Karan Seth chart notes](https://bhagyaachievers.com/data/community-data-files/students-notes/1779897212IDT%20chart%20Book%20Ch%20ECO%20by%20CA%20Karan%20seth.pdf)

### Inferences
- The software should warn, not block, when a composition outlet enables aggregator channels.
- Composition outlets must print "composition taxable person, not eligible to collect tax on supplies" on the bill of supply. This is the standard Rule 46/49 wording, from memory.

### Gaps
- No CBIC circular directly resolves composition plus 9(5). The Rs 1.5 cr limit was not confirmed by a source in this session.

## Service charge and tips

### Takeaway
Restaurants and hotels cannot add service charge by default or make it mandatory. The CCPA guidelines of 4 Jul 2022 were upheld by the Delhi HC single judge on 28 Mar 2025. NRAI and FHRAI appeals were admitted by a Division Bench, but no interim relief was given (reiterated Nov 2026) and no merits ruling has been made. Service charge must be voluntary and optional, cannot be added to the bill total by default, and if collected is not to be labelled otherwise. Tips are voluntary.

### Cited Findings
- On 28 Mar 2025, Justice Prathiba M. Singh dismissed the NRAI/FHRAI petitions and held the CCPA guidelines must be mandatorily complied with. — [Delhi HC judgment](https://delhihighcourt.nic.in/app/showFileJudgment/PMS28032025CW106832022_170351.txt); [Bar & Bench](https://www.barandbench.com/news/restaurants-and-hotels-cannot-levy-mandatory-service-charge-delhi-high-court-clarifies)
- The Division Bench admitted the appeals with no interim relief. The Nov 2026 report says the ban remains operative. — [LiveLaw](https://www.livelaw.in/high-court/delhi-high-court/delhi-high-court-admits-restaurants-appeals-against-ban-on-mandatory-service-charge-grants-no-interim-relief-559090); [Republic, Nov 2026](https://www.republicworld.com/india/delhi-hc-clarifies-no-interim-relief-to-restaurants-against-ban-on-mandatory-service-charges-2026-11-19-141391)
- The bench criticised service charge on items already sold above MRP (Aug 2025). — [Business Standard](https://www.business-standard.com/india-news/delhi-high-court-restaurant-service-charges-mrp-pricing-consumer-rights-125082300399_1.html)

### Inferences
- Billing UI: service charge off by default, as an optional line the customer can remove.
- GST on voluntary service charge follows the main supply (5% or 18%) when it is collected as part of the consideration. This is a practitioner view and was not sourced in this session.

### Gaps
- The appeal outcome is pending as of Dec 2026.

## FSSAI on bills, Form C, guest register, local taxes

### Takeaway
- FSSAI: since 1 Jan 2022, all food business operators, including basic registration holders, must print their 14-digit FSSAI licence or registration number on every cash memo, bill and invoice.
- Form C: lodges must file Form C online (indianfrro.gov.in) for each foreign guest within 24 hours of arrival. Nepal and Bhutan nationals are exempt. Some sources say 12 hours for Pakistani, Chinese and Bangladeshi nationals, which is disputed.
- Guest register: lodges must keep a guest register (Form B, formerly Form F, under the Registration of Foreigners Rules 1992) plus state police/Sarai Act requirements for ID copies.
- Luxury/tourism tax: state luxury tax on rooms was subsumed into GST in 2017. Liquor is outside GST and taxed under state VAT/excise.

### Cited Findings
- FSSAI order of 8 Jun 2021: the 14-digit number on bills, with enforcement from 1 Jan 2022, re-affirmed by an order of 13 Sep 2022. No new transaction document is needed. — [FSSAI order PDF](https://mail.fssai.gov.in/upload/advisories/2021/10/6156936ac80bbOrder_License_Number_Print_01_10_2021.pdf); [Tally](https://tallysolutions.com/accounting/fssai-registration-number-on-invoices-mandatory-from-1st-january-2022)
- Form C:
  - Filed within 24 hours by hotels, guest houses, dharamshalas and so on, one per foreign guest. Nepal and Bhutan are exempt.
  - Basis: the Foreigners Act 1946 and the Registration of Foreigners Rules 1992. The guest register is Form B.
  - Source: [india.gov.in](https://www.india.gov.in/online-form-c-bureau-immigration); [Airbnb help](https://www.airbnb.co.in/help/article/1641); [Wikipedia](https://www.wikipedia.org/wiki/Foreigner_registration_in_India)
- Alcoholic liquor for human consumption is constitutionally outside GST. Restaurants bill it separately under state VAT, need VAT registration, and report it as non-GST in GSTR-1 Table 8. — [Razorpay 2026](https://razorpay.com/learn/gst-on-food-and-restaurants/); [Business Standard 2017](https://business-standard.com/amp/article/economy-policy/don-t-levy-gst-on-alcohol-finance-ministry-cautions-restaurants-117071101304_1.html)

### Inferences
- The bill template needs fields for FSSAI number, GSTIN, SAC, rate split (CGST/SGST or IGST) and the 9(5) note.
- Lodges need a guest register capturing ID type/number, nationality, passport/visa for foreigners, and a Form C filed flag with a 24-hour timer.
- Liquor needs a separate bill series with a state VAT rate configurable per state, and no GST.

### Gaps
- Sarai Act 1867 and state police guest-register rules (ID copy retention) were not sourced in this session. Requirements vary by state and city police orders.
- Residual state tourism cesses were not researched.
- The 12-hour Form C rule for certain nationals is unconfirmed.
