# Laws and compliance rules for a retail jewellery shop in India (billing and record-keeping software view)

Research date: 20 Nov 2026. Most sources found were secondary (tax portals, consultancies, trade press). Primary sources used: bis.gov.in (hallmarking jewellers page), RSM summary of the 28 Dec 2020 PMLA notification, gstcouncil.gov.in AAR PDFs (search hits only), PRS / India Code state Acts (search hits only). Items not verified against primary text are flagged.

## BIS hallmarking: mandatory scope, HUID, exemptions, bill contents, registration, penalties

### Takeaway
Gold jewellery/artefacts sold in notified districts by jewellers with turnover above Rs 40 lakh must carry a 3-part hallmark (BIS logo, purity in carat + fineness, 6-digit HUID). The bill must separately show each article's description, net precious-metal weight, purity (carat and fineness) and hallmarking charges, plus a statement that purity can be checked at any BIS-recognised AHC. Printing HUID on the bill is currently voluntary per BIS, but the software should support it. Notified districts were expanded repeatedly in 2026 (latest reported: 398 districts, Nov 2026).

### Cited Findings
- Mandatory mark has three components: BIS Standard Mark, purity in carat and fineness, and the six-digit HUID; jeweller may add own mark — [BIS: Hallmarking – Jewellers](https://www.bis.gov.in/hallmarking-jewellers/?lang=en)
- Articles must be hallmarked in the grades of IS 1417 (an article may be marked in the next lower grade) — [BIS](https://www.bis.gov.in/hallmarking-jewellers/?lang=en)
- Bill for hallmarked articles must separately show: description of each article, net weight of precious metal, purity in carat and fineness, and hallmarking charges; bill should state the consumer can verify purity at any BIS-recognised AHC — [BIS](https://www.bis.gov.in/hallmarking-jewellers/?lang=en)
- Putting HUID on invoices is currently voluntary; maintaining a record of HUIDs is not mandatory — [BIS](https://www.bis.gov.in/hallmarking-jewellers/?lang=en); same point repeated in [Corpseed](https://www.corpseed.com/law-update/gold-hallmarking-fourth-amendment-order-2026)
- Consumers verify HUID via "Verify HUID" in the BIS Care app — [BIS](https://www.bis.gov.in/hallmarking-jewellers/?lang=en)
- Registration: every manufacturer, wholesaler, distributor or retailer selling hallmarked gold/silver articles must register with BIS, online via NSWS (nsws.gov.in) or manakonline.in; no fee, granted instantly, valid for life; job-work artisans outside the sales chain may be exempt with supporting documents — [BIS](https://www.bis.gov.in/hallmarking-jewellers/?lang=en)
- Turnover exemption: jewellers with annual turnover up to Rs 40 lakh are outside mandatory hallmarking (may register voluntarily) — [BIS](https://www.bis.gov.in/hallmarking-jewellers/?lang=en)
- Article exemptions (existing, not changed in 2026): gold articles under 2 g; Kundan, Polki and Jadau jewellery; certain export / re-import / exhibition articles; bullion forms (bars, sheets, rods, wires, coins); medical/dental/veterinary/scientific/industrial articles; incomplete articles for further manufacturing; gold watches and fountain pens — [Corpseed](https://www.corpseed.com/law-update/gold-hallmarking-fourth-amendment-order-2026); 2 g and Kundan/Polki/Jadau also in [IMPRI](https://www.impriindia.com/insights/policy-update/bis-gold-hallmarking-2021-certifying-purity-and-building-consumer-trust-in-india/)
- Exemptions are product-based, not seller-based; hallmarking is required at the first point of sale in the chain — [Agile Regulatory](https://www.agileregulatory.com/latest-updates/latest-bis-hallmarking-changes-you-should-know)
- HUID mandatory on newly hallmarked gold from 1 April 2023 — [Agile Regulatory](https://www.agileregulatory.com/latest-updates/latest-bis-hallmarking-changes-you-should-know)
- Silver: HUID-based hallmarking for silver jewellery/artefacts effective 1 Sept 2025; silver hallmarking itself remains voluntary (HUID required if hallmarked) — [World Trade Scanner](https://worldtradescanner.com/Update%20on%20Mandatory%20HUID%20for%20Silver%20Jewellery.htm) (secondary)
- RECENT CHANGE: Hallmarking of Gold Jewellery and Gold Artefacts (Fourth Amendment) Order, 2026, S.O. 5997(E) dated 2 Nov 2026 (Gazette 3 Nov 2026), raises notified districts from 392 to 398 (adds West Champaran, South West Delhi, Panchmahal, Bulandshahr, Sant Kabir Nagar, Rudraprayag); effective on Gazette publication, no transition period. Previous amendment S.O. 4345(E) dated 3 Aug 2026. Principal order: Hallmarking of Gold Jewellery and Gold Artefacts Order, 2020 — [Corpseed](https://www.corpseed.com/law-update/gold-hallmarking-fourth-amendment-order-2026)
- Earlier 2026 figure: sixth phase (effective 2 March 2026) brought coverage to 380 districts — [IMPRI](https://www.impriindia.com/?p=74995); [Asianet](https://newsable.asianetnews.com/business/gold-hallmarking-coverage-expands-to-380-districts-with-7-new-additions-articleshow-ohvg5aa). Counts conflict with Corpseed's 392/398 because of later 2026 amendments.
- Penalties (BIS Act 2016): s.29(1) misuse of Standard Mark incl. hallmark — up to 1 year imprisonment, or fine min Rs 1 lakh up to 5x value of goods, or both; s.29(3) contravention of s.17 — up to 2 years, or fine min Rs 2 lakh (first) / Rs 5 lakh (subsequent) up to 10x value, or both — [BIS](https://www.bis.gov.in/hallmarking-jewellers/?lang=en)
- Consumer compensation, Rule 49 BIS Rules 2018: if a hallmarked article is found short of the marked purity, compensation = 2x the difference (on shortfall for weight sold) plus testing charges — [BIS](https://www.bis.gov.in/hallmarking-jewellers/?lang=en)

### Inferences
- Software should hold, per item: metal, karat (e.g. 14K/18K/22K/24K per IS 1417), fineness (585/750/916/999), gross weight, net metal weight, stone weight, HUID (6 alphanumeric chars), hallmarking charge; and print the BIS-required lines on every bill. HUID on bill: support and default ON though not mandatory.
- Shop settings should capture BIS registration number, district, and turnover band; a rule check can warn when a non-exempt item (>= 2 g, not Kundan/Polki/Jadau) lacks HUID in a notified district. The district list changes several times a year, so it must be data, not code.

### Gaps
- Official BIS list of 398 districts and the Gazette text of S.O. 5997(E) not read directly.
- Exact IS 1417 grade list not extracted (commonly 14/18/20/22/23/24K) — not verified this session.
- Whether silver HUID has become mandatory anywhere by late 2026 not confirmed.

## GST on jewellery: rates, making charges, old gold exchange, karigar job work, HSN, composition, e-invoice/e-way bill

### Takeaway
Retail sale of gold/silver jewellery is 3% GST on the whole transaction value, including making charges (CBIC FAQ position), even if making is shown separately; rate unchanged after GST 2.0 (22 Sept 2025). Karigar job work on a jeweller's gold is 5% (SAC 9988), under RCM if the karigar is unregistered. Old gold bought from a consumer carries no GST; on exchange, the dominant view is GST on full value of new jewellery (not the net), but sources conflict. Chapter 71 goods are exempt from national e-way bill but some states (Rule 138F, Kerala from 20 Jan 2025) require intra-state e-way bills.

### Cited Findings
- Gold, silver, platinum bars, coins and jewellery: 3%; making charges on jewellery sold by the jeweller are part of value at 3%; cut and polished diamonds 0.25%; karigar job work generally 5% on job charges; repair of customer's jewellery 18% ("check the classification") — [TaxAJ](https://www.taxaj.com/learn/?p=91066)
- CBIC gems and jewellery FAQ (Q7, as quoted): GST payable at 3% of the total transaction value of jewellery whether making charge is shown separately or not — [TaxGuru](https://taxguru.in/?p=618100) (secondary; FAQ not read directly)
- Conflicting view: some sources describe the invoice as gold at 3% and making at 5% on separate lines — [IIFL](https://www.iifl.com/blogs/gold-loan/gst-on-gold-jewellery-in-india-hsn-code-rate-and-invoice-rules); [Accountune](https://accountune.com/hsn-code-jewellery); and a TaxGuru article argues making charges on customer-supplied gold attract SAC 998892 at 18% — [TaxGuru](https://taxguru.in/?p=1015021)
- 3% rate on gold/jewellery left unchanged by GST 2.0 rate rationalisation (effective 22 Sept 2025) — [Business Standard](https://www.business-standard.com/industry/news/gst-rate-for-jewellery-unchanged-at-3-pc-but-industry-sees-indirect-gains-125090401225_1.html); [Angel One](https://www.angelone.in/news/market-updates/why-gold-is-taxed-at-3-gst-under-gst-2-0-when-slabs-are-5-and-18)
- Job work: registered karigar charges 5% on job work value only; if karigar unregistered, jeweller pays 5% under reverse charge and can claim ITC; gold sent under job-work challan must return within one year (s.143 CGST Act) — [TaxAJ](https://www.taxaj.com/learn/?p=91066); [Masters India](https://www.mastersindia.co/gst/gst-on-gold/)
- Advance ruling: gold retained by a job worker forms part of job work value, taxable at 5% under SAC 9988 — [GST Council AAR (Aabhushan Jewellers)](https://gstcouncil.gov.in/sites/default/files/AAR/aabhushan_jewellers_pvt_ltd_advance_ruling.pdf)
- HSN 7113 = articles of jewellery (3%) — [Accountune](https://accountune.com/hsn-code-jewellery)
- Old gold exchange: old gold bought from an unregistered customer attracts no GST; GST due on full value of the new jewellery — [TaxAJ](https://www.taxaj.com/learn/?p=91066); conflicting claims that only the difference is taxed appear in consumer blogs — e.g. [Bajaj Finserv](https://www.bajajfinserv.in/insights/4-ways-gst-affects-gold-jewellery)
- Margin scheme (Rule 32(5) CGST Rules) for resale of second-hand jewellery bought from individuals: allowed by Karnataka AAR in Aadhya Gold (KAR ADRG 35/2021, 9 July 2021) where form was not altered; Karnataka AAR White Gold Bullion (KAR ADRG 20/2023) held melted gold does not qualify; Kerala AAR (Best Money Gold) denied margin scheme for second-hand gold — [TaxGuru](https://taxguru.in/goods-and-service-tax/gst-sale-second-hand-gold-jewellery-purchased-individuals.html); [TaxTMI](https://www.taxtmi.com/tmi_blog_details?id=677024); [ZeeBiz](https://zeebiz.com/markets/commodities/news-landmark-big-news-for-jewellers-gst-to-be-paid-only-on-margin-earned-on-resale-of-second-hand-jewellery-aar-160952)
- E-way bill: Chapter 71 goods (except imitation jewellery HSN 7117) exempt from mandatory e-way bill under Rule 138(14) CGST Rules; Rule 138F (inserted w.e.f. 4 Aug 2023) lets states require intra-state e-way bill for gold/precious stones (threshold Rs 2 lakh or state-notified); Kerala mandatory from 20 Jan 2025 for consignments >= Rs 10 lakh — [IndiaFilings](https://www.indiafilings.com/learn/eway-bill-applicability-for-gold-and-precious-stones); [Taxscan](https://www.taxscan.in/kerala-sgst-dept-notifies-e-way-bill-mandatory-for-intra-state-movement-of-gold-and-precious-stones/486687); [TaxHeal](https://www.taxheal.com/?p=97589)
- Karigars with turnover above Rs 20 lakh must register — [TaxAJ](https://www.taxaj.com/learn/?p=91066) (not independently verified)
- Rate notifications referenced: Notification 1/2017 and 11/2017-Central Tax (Rate), as amended — [TaxAJ](https://www.taxaj.com/learn/?p=91066)
- RECENT (unverified): a 2026 page refers to changed import duty on gold/silver from 13 May 2026 — [CalcGuru](https://calcguru.in/?p=10289) (title only; not relevant to retail billing rates)

### Inferences
- Default billing model: one taxable value per line (metal value + making + other charges) at 3%; allow making to be shown as a separate visible column but taxed at 3% for jewellery sale. Separate tax codes needed for: 0.25% (loose cut/polished diamonds), 5% job work (SAC 9988, RCM toggle for unregistered karigar), 18% repairs/services.
- Exchange: record old-gold purchase as a separate purchase voucher (no GST, from unregistered person) and set it off as payment against the sale invoice; tax the full new-jewellery value. Margin scheme should be an advanced, opt-in mode with a warning that only AAR support exists.
- Job-work challan register with 1-year return tracking is needed.
- Kerala (and any state notifying under Rule 138F) needs intra-state e-way bill support for stock transfers / consignments above the state threshold.

### Gaps
- Composition scheme eligibility for jewellers not found; it is commonly stated that composition is available to traders up to Rs 1.5 crore (not verified this session), and whether gold traders are excluded is unconfirmed.
- E-invoice threshold (commonly Rs 5 crore AATO since Aug 2023) not verified in this session's sources.
- HSN codes 7108 (gold), 7106 (silver), 7102 (diamonds), 7117 (imitation) only partly sourced (7113 and 7117 cited). Rates for silver articles assumed 3% per TaxAJ "gold, silver, platinum ... jewellery".
- CBIC gems & jewellery FAQ not fetched directly.

## PAN/Aadhaar thresholds, cash limits, TCS history, SFT reporting, PMLA obligations

### Takeaway
KYC (PAN/Aadhaar) is required only for jewellery purchases at or above Rs 2 lakh; cash receipt of Rs 2 lakh or more from one person in a day / one transaction / one event is barred (old s.269ST, now s.186 of the Income-tax Act, 2025 from 1 April 2026) with a 100% penalty. TCS on cash jewellery sales (s.206C(1D)) existed only 1 June 2016 to 31 March 2017. Cash receipts above Rs 2 lakh for sale of goods are SFT-reportable (Rule 114E / Form 61A; reportedly Form 165 under the 2026 Rules). Dealers in precious metals/stones are PMLA reporting entities (since 28 Dec 2020) for cash transactions of Rs 10 lakh or more (single or linked).

### Cited Findings
- Department of Revenue clarification: purchases of gold, silver, jewellery or precious stones below Rs 2 lakh do not require PAN/Aadhaar as mandatory KYC — [Deccan Herald](https://www.deccanherald.com/business/no-new-kyc-disclosure-for-jewellery-purchase-kyc-only-for-high-value-cash-purchases-revenue-department-936757.html); [Madhyamam](https://english.madhyamam.com/business/kyc-not-mandatory-for-purchase-of-jewellery-below-rs-2-lakhs-dor-clarifies-694326)
- KYC necessary for transactions over Rs 2 lakh (income tax perspective) — [RSM India newsflash](https://www.rsm.global/india/sites/default/files/media/RSM%20India/Publications/2021/rsm_india_newsflash_-_record_of_cash_transactions_in_gems_jewellery_over_and_above_rs._10_lakhs_mandatory_under_pmla.pdf)
- PAN needed for jewellery sales of Rs 2 lakh or more; cash receipts of Rs 2 lakh or more from one person in a day, for one transaction or event, not allowed; penalty equal to amount — [TaxAJ](https://www.taxaj.com/learn/?p=91066)
- RECENT CHANGE (1 April 2026): under the Income-tax Act, 2025, old s.269ST maps to s.186 (Rs 2 lakh limit and three tests unchanged); s.185 = old 269SS (loans/deposits); penalty clause 451 replaces s.271DA (100% of receipt) — [TaxHeal](https://www.taxheal.com/new-cash-transaction-limits-under-the-income-tax-act-2025.html); [eFileTax](https://www.efiletax.in/blog/clause-451-vs-section-271da-new-penalty-rules-for-cash-transactions); [TaxClue](https://www.taxclue.in/blog/section-269ss-269st-income-tax-act-2025-mapping/). One blog cites s.221 instead — [IncorpX](https://www.incorpx.io/blog/cash-transaction-limits-small-business-2026) (outlier)
- TCS history: Finance Act 2016 introduced TCS on cash sales w.e.f. 1 June 2016, including 1% on jewellery above Rs 5 lakh and bullion above Rs 2 lakh in cash (s.206C(1D)); Finance Act 2017 omitted (1D)/(1E) w.e.f. 1 April 2017 because of the new s.269ST cash ban — [Taxscan](https://www.taxscan.in/purchase-jewellery-rs-2-lakhs-cash-will-attract-1-tcs-april-1st/5682); [TaxHeal](https://taxheal.com/no-tcs-sale-jewellery-w-e-f-01-04-2017.html)
- SFT: Rule 114E (2016) makes receipt of cash exceeding Rs 2,00,000 for sale of goods or services a reportable transaction — [Business Standard (CBDT release)](https://business-standard.com/article/government-press-release/reporting-cash-transactions-under-rule-114e-of-income-tax-rules-1962-116122300464_1.html)
- RECENT (unverified): under Income-tax Rules 2026 the cash-receipt SFT is reported in Form 165 (replacing Form 61A) and Rule 159 replaces Rule 114B — [HYDICAI newsletter](https://hydicai.org/assets/uploads/newsletters/84a5e3e3-7031-4a22-b270-9dfff93219dc.pdf)
- PMLA: Notification No. 8/2017 (15 Nov 2017) relaxation withdrawn by Notification F. No. P-12011/14/2020 dated 28 Dec 2020; dealers in precious metals/stones are "persons carrying on designated businesses or professions" if they engage in cash transactions with a customer >= Rs 10 lakh in a single operation or several linked operations — [RSM India](https://www.rsm.global/india/sites/default/files/media/RSM%20India/Publications/2021/rsm_india_newsflash_-_record_of_cash_transactions_in_gems_jewellery_over_and_above_rs._10_lakhs_mandatory_under_pmla.pdf)
- PMLA s.12 requires reporting entities to maintain records of all transactions; reportable items include cash transactions of Rs 10 lakh or more (single or series in a month) and suspicious transactions (e.g. unaccounted stock) — [RSM India](https://www.rsm.global/india/sites/default/files/media/RSM%20India/Publications/2021/rsm_india_newsflash_-_record_of_cash_transactions_in_gems_jewellery_over_and_above_rs._10_lakhs_mandatory_under_pmla.pdf)
- FIU-IND registration on FINGate portal is free; Principal Officer and Designated Director must be registered; Rs 2 lakh KYC limit does not override the Rs 10 lakh linked-transaction trigger — [CalcGuru](https://calcguru.in/?p=4955)
- Non-compliance as reporting entity attracts monetary penalty (distinct from the offence of money laundering) — [Indian Jeweller](https://www.indianjeweller.in/Indian-Jewellery-News/12865/index.html)
- One vendor states the threshold as Rs 10 lakh per customer per financial year — [Innoviti](https://innoviti.com/blogs/payment-faqs-for-jewellery-and-gold-retail-business-owners-in-india/); conflicts with the "single or linked / monthly" framing above.

### Inferences
- Software controls: (1) block or hard-warn cash receipt >= Rs 2 lakh per customer per day / per bill / per occasion (aggregate across split bills and advances); (2) require PAN (or Form 60) when bill value >= Rs 2 lakh; (3) monthly per-customer cash aggregation report flagging >= Rs 10 lakh for PMLA CTR; (4) SFT export of customers with cash receipts > Rs 2 lakh in the FY; (5) customer KYC store with document images. No TCS logic needed for jewellery (but check s.206C(1F)/luxury-goods TCS lists — not covered).
- PMLA s.12 record retention is generally 5 years (not confirmed in sources this session).

### Gaps
- FIU-IND primary guidance (CTR monthly due date, STR timelines, retention period) not read; fiuindia.gov.in not fetched.
- Rule 114B (PAN for purchase of goods > Rs 2 lakh per transaction, any mode) and its 2026 renumbering not verified from official text.
- Whether jewellery is in the 2025 notified "luxury goods" list for TCS above Rs 10 lakh under s.206C(1F) was not checked.

## Buying old gold from the public; girvi / pawnbroking licences and interest caps

### Takeaway
No central rule specific to buying old gold from consumers was found beyond GST (no tax on purchase from unregistered persons), income tax cash limits and PMLA. Girvi/pawnbroking is governed by state Pawn Brokers and Money-Lenders Acts (licence per shop, security deposit in Karnataka, state interest caps). Interest cap figures found are from blogs and unverified.

### Cited Findings
- Old gold bought from an unregistered customer attracts no GST — [TaxAJ](https://www.taxaj.com/learn/?p=91066)
- Common practice: many jewellers accept old gold without bills and pay in cash (descriptive, not legal) — [Business Standard](https://business-standard.com/amp/article/markets/pmla-scare-changes-jewellery-business-customers-prefers-barter-117092900541_1.html)
- Tamil Nadu: pawnbroker licence under the Tamil Nadu Pawn Brokers Act, 1943 and Rules; licence required for each shop/place of business — [Revenue admin note](https://revenue-admin.notion.site/Pawnbrokers-Act-c15ceeafb29d4fcaa2398313621ba296)
- Karnataka Pawn Brokers Act, 1961: licence only on payment of security deposit (after 1985 amendment) — [India Code (Karnataka Act 13 of 1962)](https://www.indiacode.nic.in/bitstream/123456789/7163/1/13%20of%201962%20%28E%29.pdf)
- Karnataka Money-Lenders Act, 1961: register of money-lenders, licence requirement, application — [India Code (Karnataka Act 12 of 1962)](https://www.indiacode.nic.in/bitstream/123456789/7208/1/12_of_1962_%28e%29.pdf)
- Maharashtra Money-Lending (Regulation) Act, 2014; Tamil Nadu Money Lenders Act, 1957; blog-listed caps: Karnataka 18%, Maharashtra 18-24%, Tamil Nadu 12-24% (secured/unsecured) — [Vistar Kriya blog](https://vistarkriyablog.blogspot.com/2026/04/sahukari-license-money-lender-license.html) (unverified)
- Tamil Nadu Prohibition of Charging Exorbitant Interest Act, 2003 overlaps with pawn rules — [IIFL](https://www.iifl.com/blogs/gold-loan/gold-loan-new-rules-in-tamil-nadu-2026-state-wise-impact-guide)

### Inferences
- Software should: store a purchase voucher for every old-gold buy (seller name, address, ID proof, photo, item description, gross/net weight, tested purity, rate, amount, payment mode), enforce the Rs 2 lakh cash limit on payouts too, and include these in the PMLA cash aggregation.
- Girvi module should be state-configurable: licence number, max interest rate per state, pawn ticket with serial number, loan register, redemption and auction notice dates.

### Gaps
- State second-hand/old-gold purchase registers or police reporting duties (e.g. under state police acts) — no sources found.
- Exact statutory interest caps and pawn-ticket formats per state not verified from Acts or notifications.

## Weighing scale legal metrology

### Takeaway
Scales used in trade must be verified and stamped under the Legal Metrology Act, 2009; jewellers typically need class I/II precision balances with a verification interval (e) of 0.001 g if weights are billed to milligrams. No official Indian source was retrieved this session.

### Cited Findings
- Verification interval e vs display division d: if e = d the scale may be used in trade to 0.001 g; if e = 10d only to 0.01 g — [Mettler-Toledo](https://www.mt.com/in/en/home/applications/Laboratory_weighing/legal-for-trade.html)
- Class II described as precision balances, 0.001 g <= e <= 0.05 g — [Gram Group](https://gram-group.com/accuracy-classes/) (EU/OIML basis)
- Indian vendor claims: precious metals need class I or II balances, calibrated by a government-licensed repairer or Legal Metrology Dept, with annual verification and stamping — [UP Scales blog](https://upscales.buyweighingmachine.com/blog/jewelry-gold-weighing-scales-0001g-accuracy-for-precious-metals-up-scales-delhi-ncr) (unverified)

### Inferences
- Software should round billed weights to the scale's verification interval (setting per scale: 0.001 g or 0.01 g) and store scale ID and stamping/verification due date with a reminder.

### Gaps
- Legal Metrology (General) Rules 2011 schedule for class requirements and state verification periodicity not read.

## Consumer rights: bill breakup, buy-back/exchange disclosure

### Takeaway
BIS rules require the bill to break out weight, purity and hallmarking charges per article, and Rule 49 gives a 2x compensation right on purity shortfall. No mandatory central rule on buy-back/exchange policy disclosure was found.

### Cited Findings
- Bill must separately show each article's description, net precious-metal weight, purity in carat and fineness, hallmarking charges, and a statement that purity can be checked at any BIS-recognised AHC — [BIS](https://www.bis.gov.in/hallmarking-jewellers/?lang=en)
- Purity shortfall compensation = 2x difference plus testing charges (Rule 49, BIS Rules 2018) — [BIS](https://www.bis.gov.in/hallmarking-jewellers/?lang=en)

### Inferences
- Best-practice bill layout: item, HSN, HUID, karat/fineness, gross wt, stone wt, net wt, rate per g, metal value, making (amount or %), stone value, hallmarking charge, taxable value, CGST/SGST or IGST at 3%, old-gold deduction shown as payment, payment modes; footer with BIS verification statement and shop's buy-back/exchange terms (printed policy is good practice, not confirmed as mandatory).

### Gaps
- Ministry of Consumer Affairs guidance specific to jewellery buy-back/exchange disclosure not found.
- Legal Metrology (Packaged Commodities) applicability to pre-packed jewellery/coins not checked.
