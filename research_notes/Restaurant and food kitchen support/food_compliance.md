# Tax and licensing compliance for small Indian food businesses (2025-2026)

Scope: restaurants, dhabas, cafes, cloud kitchens, caterers, tiffin services, sweet shops, home food makers. Most sources found are secondary (tax blogs, POS vendors). No CBIC notification text was fetched successfully. Treat the rates below as needing a final check against cbic-gst.gov.in.

## GST: restaurant rates, hotel tariff rule, catering, sweets, section 9(5), composition, invoices, 2025 rationalisation

### Takeaway
After GST 2.0 (in force 22 Sep 2025), restaurant service is still 5% without ITC for standalone restaurants, cafes, dhabas, cloud kitchens and takeaway. It is 18% with ITC only at "specified premises", meaning hotels with room tariffs above Rs 7,500. Standalone outdoor catering is 5% without ITC; catering at specified premises is 18%. Swiggy and Zomato pay the 5% on restaurant orders under section 9(5), so the restaurant must leave those sales out of its own tax liability. Composition restaurants pay 5% on turnover up to Rs 1.5 crore and cannot collect GST from customers.

### Cited Findings
- GST 2.0 took effect 22 Sep 2025. Restaurant services are 5% without ITC for standalone restaurants, cloud kitchens, cafes, QSRs and food trucks — [TaxAJ](https://www.taxaj.com/learn/?p=497); [Disytax](https://disytax.com/?p=24761)
- A post-22 Sep 2025 rate table:
  - AC and non-AC restaurants: 5%, no ITC
  - Takeaway: 5%, no ITC
  - Standalone outdoor catering: 5%, no ITC
  - Outdoor catering at specified premises: 18% with ITC
  - Restaurants in hotels with room tariff above Rs 7,500: 18% with ITC

  The same table says outdoor catering was "18%" before. That conflicts with the long-standing 5% rate for standalone catering and is likely an error — [Busy.in](https://busy.in/gst-rates/restaurant/)
- Sources disagree on the exact boundary, "Rs 7,500 or more" vs "more than Rs 7,500". The 18% rate draws industry objections (FHRAI) — [Outlook Money](https://www.outlookmoney.com/tax/18-gst-for-restaurants-in-hotels-with-rs-7500-plus-tariff-industry-calls-for-rollback-ahead-of-tourist-season); [TaxGuru](https://taxguru.in/goods-and-service-tax/gst-food-items-restaurants-rules-rates-explained.html)
- From 1 April 2025, "specified premises" no longer depends on the declared tariff — [result summary citing Disytax/IncorpX](https://www.incorpx.io/blog/gst-on-restaurant-food-services-rates-2026). Not from a source: my understanding is that Notification 05/2025-CTR now bases it on the actual value of accommodation above Rs 7,500 in the preceding FY, or on a hotel's opt-in declaration. Unverified.
- Heading 9963 has six entries. Where no entry matches, the residual 18% applies — [IncorpX SAC 9963](https://www.incorpx.io/sac-codes/heading-9963)
- Sweets and namkeen:
  - Indian sweets and loose namkeen were already 5% and did not change in Sep 2025.
  - Packed namkeen and similar snacks fell from 12% to 5%.

  [Petpooja](https://blog.petpooja.com/finance-compliance/gst-on-sweets-and-festive-food-full-list/); [search summary](https://disytax.com/?p=24761)
- Section 9(5): Notification 17/2021-CT(Rate), effective 1 Jan 2022, makes the e-commerce operator (Swiggy/Zomato) the deemed supplier of restaurant service, except at specified premises. The ECO collects and pays the 5% in cash. ITC is not available on these supplies — [ClearTax](https://cleartax.in/s/gst-on-notified-services-ecommerce-operators-95); [GSTHero](https://gsthero.com/blog/gst-on-restaurant-services-offered-through-ecos-dec-2021-status-cbic-clarification/)
- Platform delivery and platform fees are a separate service at 18%. Restaurant service through an ECO stays at 5% after Sep 2025 — [Busy.in ECO](https://busy.in/gst-rates/ecommerce-operator)
- Restaurants must still disclose ECO sales in their GSTR-1 and GSTR-3B — [HNA LLP PDF](https://hnallp.com/assets/articles/512b2-20thjan24_gst-return-disclosures-for-restaurants_tr.pdf)
- Composition scheme: 5% flat on turnover, with a turnover limit of Rs 1.5 crore, no ITC, and no GST collected from customers — [ClearTax](https://cleartax.in/s/gst-composition-scheme-restaurants); [Busy.in](https://busy.in/gst/taxability-of-restaurants-under-gst-composition-scheme)
- Tiffin services: no tiffin-specific exemption was found. They are treated as an ordinary supply, with only the general registration threshold for small suppliers — [Cashflo](https://www.cashflo.io/magazine/gst-compliance-for-restaurants-food-businesses-in-india)

### Inferences
- The app needs a per-outlet "GST regime" setting:
  - (a) regular 5% without ITC (default)
  - (b) specified premises 18% with ITC
  - (c) composition: issue a bill of supply, show no tax, show the "composition taxable person" wording
  - (d) unregistered
- Orders need a channel tag: dine-in, takeaway, own delivery, or Swiggy/Zomato. Aggregator orders go out of output tax and into the 9(5) section of GSTR-1 (Table 14/15). Aggregator payouts must be reconciled net of commission (18% GST on the commission, but the restaurant cannot use that ITC under the 5% regime).
- A sweet shop that also serves food needs per-item treatment. Over-the-counter sale of goods is 5% under HSN 2106/1704 etc. Food served is restaurant service (SAC 9963), also 5% without ITC. The rates match, but the classification and ITC treatment differ: goods sold over the counter may carry ITC, while restaurant service does not. Verify this before building it.
- Invoice and bill fields to support:
  - GSTIN
  - Serial number (unique within the FY)
  - Date
  - SAC 996331 / HSN
  - Rate, with CGST/SGST split
  - Place of supply
  - The bill of supply variant for composition
  - FSSAI number (see below)

### Gaps
- Primary text of the Sep 2025 rate notifications (No. 9/2025-CTR and the services notification) was not fetched, so the exact 18%/5% wording for specified premises is unconfirmed.
- The April 2025 change to the specified-premises definition is only partly verified.
- I found no source on whether a composition restaurant also selling through Swiggy can stay in composition. Historically, composition dealers can supply services through ECOs only in limited cases. Unverified.

## FSSAI: registration vs licence, number on bills, hygiene rating, records

### Takeaway
FSSAI raised the thresholds from 1 April 2026: basic registration up to Rs 1.5 crore turnover, state licence above Rs 1.5 crore up to Rs 50 crore, central licence above Rs 50 crore. Registration and licences are now perpetual. Since 2021-22, the 14-digit FSSAI number must appear on every bill or receipt. The hygiene rating is voluntary.

### Cited Findings
- FSSAI order dated 13 Mar 2026 sets the new limits: registration up to Rs 1.5 cr, state licence above Rs 1.5 cr up to Rs 50 cr, central licence above Rs 50 cr. These replace the earlier Rs 12 lakh and Rs 20 crore limits — [FSSAI order PDF](https://www.fssai.gov.in/upload/advisories/2026/03/69b4054bb6cd6Order%20dated%2013thMarch2026_Revised%20Turnover%20threshold.pdf); [Mondaq](https://www.mondaq.com/india/food-and-drugs-law/1801924/); [IRIS MSME](https://irismsme.com/blog/msme-alert-fssai-turnover-limits-revised-from-1-april-2026)
- Effective 1 Apr 2026. Perpetual validity replaced the 1-5 year renewal cycle. Registration fee is about Rs 100 per year — [IndiaLaw](https://www.indialaw.in/md/blog/food/fssai-2026-revised-turnover-thresholds-for-licensing/); [Drishti IAS](https://www.drishtiias.com/daily-updates/daily-news-analysis/reforms-in-indias-food-safety-framework/print_manually)
- A central licence is needed regardless of turnover for importers, e-commerce FBOs and operations in several states (head office). Each premises is licensed separately — [Tally](https://tallysolutions.com/business-guides/fssai-licence-requirements-for-manufacturers-restaurants-traders-e-commerce-more/)
- An FSSAI order of 8 Jun 2021 requires the 14-digit licence or registration number on cash receipts, invoices, cash memos and bills, initially from 1 Oct 2021. Enforcement was later rescheduled, with sources citing 1 Jan 2022. Computer-generated government documents such as e-way bills are exempt — [FSSAI order PDF](https://mail.fssai.gov.in/upload/advisories/2021/10/6156936ac80bbOrder_License_Number_Print_01_10_2021.pdf); [TaxGuru](https://taxguru.in/corporate-law/fssai-food-businesses-mention-license-no-invoices-w-e-f-1st-october-2021.html); [SS Rana](https://ssrana.in/articles/fssai-license-no-mandatory-receipts-restaurants/)
- A Food Safety Display Board must be shown prominently in restaurants — [search summary, Lexplosion](https://lexplosion.in/the-new-norm-of-mandating-license-number-on-invoice-bills-strengthening-food-safety-compliance-in-india/)
- Hygiene rating:
  - Voluntary, under Eat Right India.
  - Requires an active FSSAI licence, Schedule 4 compliance and an FSDB.
  - One FoSTaC-trained Food Safety Supervisor is required per 25 food handlers.
  - Audited by FSSAI-recognised auditors, shown as a smiley rating.

  Reports that it would become mandatory are unconfirmed — [FSSAI hygiene portal](https://hygiene.fssai.gov.in/about.php); [Petpooja](https://blog.petpooja.com/finance-compliance/fssai-hygiene-rating-restaurant/); [Restaurant India](https://www.restaurantindia.in/news/fssai-to-make-food-hygiene-ratings-mandatory-for-all-restaurants.n18828)

### Inferences
- The app should hold the FSSAI number and type (registration, state, central) per outlet and print it on every bill, KOT-to-bill and online invoice. It should block bill printing if the number is missing, or show a warning.
- Use the new Rs 1.5 cr / Rs 50 cr thresholds for turnover alerts. Leftover content showing Rs 12 lakh / Rs 20 cr is stale. (The repo's existing GST/44AD alerts may have similar threshold logic to update.)
- Useful record-keeping features: supplier purchase records (traceability), stock with expiry, cleaning/pest-control and staff medical/training logs (Schedule 4), and FSS training certificate dates.

### Gaps
- Form D1 annual return: not confirmed by any fetched source. My background understanding is that it applies to licensed manufacturers and some others, not to registered petty FBOs or restaurants, and is due 31 May. Unverified.
- Schedule 4 record list details were not fetched.
- I could not determine whether home food makers below Rs 1.5 cr selling via Swiggy/Zomato or Instagram need only registration. They likely do, but the platform's ECO status may impose its own requirements.

## Other licences: trade, eating house, fire NOC, shop act; packaging/labelling; TCS by ECOs

### Takeaway
These are state and city licences and vary widely. A police "eating house" licence applies in cities such as Delhi and Chennai. A municipal trade/health licence is needed. A fire NOC depends on seating or area (for example, 50+ seats in Delhi), and Shops and Establishments registration applies. Packed food such as pickles or namkeen must carry full FSSAI labels under the Labelling and Display Regulations 2020. ECOs collect GST TCS at 0.5% (since 10 Jul 2024) on non-9(5) supplies and deduct 194-O TDS at 0.1%.

### Cited Findings
- The eating house licence is issued by the police, for example under s.112 Delhi Police Act 1978 or s.35(2) TN Police Act. Sources give 35-60 days to process and about 3 years' validity — [Corpseed](https://corpseed.com/knowledge-centre/how-to-obtain-eating-house-license); [iPleaders](https://blog.ipleaders.in/licenses-required-to-open-a-cafe-in-delhi/)
- In Delhi, a fire NOC is needed for 50+ seats. Other places use floor-area thresholds. The fire department inspects before issuing — [SS Rana](https://ssrana.in/articles/noc-from-fire-services-department-additional-compliance-for-restaurants/); [iPleaders](https://blog.ipleaders.in/restaurant-licensing-registration-india-requirements/)
- The trade/health licence comes from the municipal corporation or health department. Typical licence lists include Shops and Establishments, signage, music (PPL/IPRS) and liquor (only if serving alcohol) — [Gofrugal](https://www.gofrugal.com/blog/restaurant-licenses/); [Petpooja](https://blog.petpooja.com/indian-restaurant-licenses/)
- The FSS (Labelling and Display) Regulations 2020 supersede the 2011 packaging and labelling rules. They cover mandatory declarations (Reg 4, Reg 7/Schedule II), mandatory sodium and dietary-fibre declarations, exemptions (Reg 8), and display of the mandatory declarations by e-commerce sellers — [FSSAI compendium](https://fssai.gov.in/upload/uploadfiles/files/Compendium_Labelling_Display_04_01_2022.pdf); [TaxGuru](https://taxguru.in/corporate-law/food-safety-standards-labelling-display-regulations-2020.html)
- A later amendment reportedly makes the expiry date mandatory and "best before" optional. This comes from one practitioner source and needs verification — [Lexplosion](https://lexplosion.in/?p=133607)
- GST TCS (s.52) is 0.5% (0.25% CGST + 0.25% SGST, or 0.5% IGST) from 10 Jul 2024 — [Patron Accounting](https://www.patronaccounting.com/blog/tcs-section-52-ecommerce-gst-explained); [CBIC circular 194](https://gstcouncil.gov.in/sites/default/files/2024-06/circular-cgst-194.pdf)
- s.194-O TDS is 0.1% of gross sales — [Patron Accounting](https://www.patronaccounting.com/blog/section-194o-tds-ecommerce-guide). My understanding is that this applies from 1 Oct 2024 under Finance (No.2) Act 2024. Not confirmed in the search results.

### Inferences
- GST TCS does not apply to restaurant-service orders where the ECO pays the tax under 9(5). It does apply to packed-goods sales through platforms that are not 9(5), for example a sweet shop selling packed boxes via a quick-commerce marketplace. 194-O TDS applies to restaurant payouts regardless. The app should capture TCS (credit in the electronic cash ledger via GSTR-8 data) and TDS (Form 26AS) from aggregator settlement reports.
- A licence register with expiry dates and reminders (fire NOC, trade licence, eating house, shop act, FSSAI for older non-perpetual licences) is a cheap, high-value feature. Rules are city-specific, so make it user-configurable, not hardcoded.
- A label generator for packed items (pickles, namkeen, sweets boxes) should include:
  - Product name
  - Ingredients in descending order
  - Allergens
  - Nutrition (energy, protein, carbs, sugar, fat, sodium)
  - Veg/non-veg logo
  - Net quantity
  - Lot number
  - Date of manufacture and expiry
  - FBO name and address
  - FSSAI logo and number
  - MRP (Legal Metrology)
  - Customer care
- Liquor is out of scope: no excise licence unless alcohol is served.

### Gaps
- Exemptions in Reg 8 and relief for small or loose sweets were not fetched. Loose sweets in sweet shops have a separate FSSAI rule (display of the "best before" date on trays, from 2020), which I did not verify this session.
- State-wise Shops and Establishments thresholds were not researched.
- Legal Metrology Packaged Commodities rules were not researched.

## Income tax: 44AD presumptive for small food businesses

### Takeaway
For FY 2025-26, food businesses run by resident individuals, HUFs or firms (not LLPs) can use s.44AD. Deemed profit is 6% of digital receipts and 8% of cash receipts. The turnover limit is Rs 2 cr, or Rs 3 cr if cash receipts are 5% or less. Opting out triggers a five-year lock-out. The new Income Tax Act 2025 consolidates these provisions (s.58) for later years.

### Cited Findings
- 44AD limits: Rs 2 cr, or Rs 3 cr if cash receipts and payments are 5% or less. Deemed profit is 6% digital / 8% cash. Covers resident individuals, HUFs and firms, not LLPs. Five-year lock-in — [ClearTax](https://cleartax.in/s/section-44ad-presumptive-scheme); [Tax2Win](https://tax2win.in/guide/section-44ad-presumptive-scheme)
- The Income Tax Act 2025 consolidates 44AD/44ADA/44AE into s.58 — [Ideas for India](https://www.ideasforindia.in/topics/money-finance/indias-new-tax-code-rewards-digital-traders---but-still-makes-them-do-the-math-themselves)

### Inferences
- Restaurants are not on the excluded list (agency, commission, 44AE transport), so they qualify. This is my reading; no source addressed restaurants specifically.
- Aggregator receipts come by bank transfer and count as digital (6%). UPI counts as digital. The app's cash/digital split (already built for 44AD in this repo) applies directly.

### Gaps
- Effective date and transition of the new Income Tax Act 2025 (expected from 1 Apr 2026, i.e. FY 2026-27). Not verified this session.
