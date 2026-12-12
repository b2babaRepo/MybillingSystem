# Indian GST Compliance for Small Kirana/Grocery Shops (as of 1 November 2026)

Source note: official sites gave little. The CBIC rates page redirects GST content elsewhere and the PIB factsheet returned 403, so PIB text below is via search excerpt. No notification text was read directly. Sources marked (secondary) are blogs or vendors. Sources marked (official host) sit on a government or GST Council domain. Treat every rate as needing a check against Notification 9/2025-CT(R) and its amendments before it goes into product code.

## 1. Registration, composition scheme and QRMP

### Takeaway
Goods-only shops register above Rs 40 lakh (Rs 20 lakh in most special category states). Composition (Rs 1.5 crore limit) and QRMP (up to Rs 5 crore) are the two simplifications. Billing software needs a per-shop "regular / composition" mode.

### Cited Findings
- Goods threshold is Rs 40 lakh in normal states and generally Rs 20 lakh in special category states; sources conflict on Assam, J&K and Ladakh; inter-state taxable suppliers may face no threshold — [TaxGuru (secondary)](https://taxguru.in/goods-and-service-tax/threshold-limits-regular-composition-registration-gst-law.html); [ClearTax (secondary)](https://cleartax.in/s/special-category-states-in-gst)
- Composition limit is Rs 1.5 crore from 1 April 2019; special category states may set lower limits, with Rs 75 lakh often cited — [CAclub (secondary)](https://www.caclub.in/composition-scheme-threshold-limit-increased-to-rs-1-5-crore-for-suppliers-of-goods-under-gst/)
- CMP-08 is quarterly, due the 18th of the month after the quarter — [ClearTax (secondary)](https://cleartax.in/s/form-cmp-08)
- CMP-08 late fee is reported as Rs 200/day capped at Rs 5,000, with 18% p.a. interest on late tax — [Busy (secondary)](https://busy.in/gst/step-by-step-guide-to-filing-gst-cmp-08)
- GSTR-4 due date conflicts: 30 April after the year is the general position, but one source says 30 June — [Angel One (secondary)](https://www.angelone.in/knowledge-center/income-tax/gstr-4); [Legal Suvidha (secondary)](https://legalsuvidha.com/blog/how-to-file-gstr-4-and-cmp-08-composition)
- QRMP: turnover up to Rs 5 crore; quarterly GSTR-1 due the 13th; optional IFF for B2B invoices in months 1-2, due the 13th, reported Rs 50 lakh monthly cap, no direct late fee; PMT-06 due the 25th for months 1-2; quarterly GSTR-3B due the 22nd or 24th by state — [ClearTax (secondary)](https://cleartax.in/s/steps-tax-payments-under-qrmp-scheme); [TaxGuru (secondary)](https://taxguru.in/goods-and-service-tax/quarterly-return-monthly-payment-qrmp-scheme-analysis.html); [Clever Coins (secondary)](https://clevercoins.org/qrmp-scheme/)
- Rule 14A (from 1 November 2025, Notification 18/2025-CT): optional fast registration where monthly output tax on B2B supplies is at most Rs 2.5 lakh; exit by REG-32 — [Taxmann (secondary)](https://www.taxmann.com/post/blog/gstn-introduces-simplified-gst-registration-scheme-under-rule-14a); [TaxGuru (secondary)](https://taxguru.in/goods-and-service-tax/gstn-advisories-key-enhancements-gstr-3b-lut-filing-return-unbarring-compliance-modules.html)
- Rule 49 bill of supply carries fewer fields than a tax invoice as no tax is shown — [Tally (secondary)](https://tallysolutions.com/gst/gst-invoice-format-mandatory-fields-rules-and-examples-for-businesses/)

### Inferences
- A B2C-heavy kirana under Rs 40 lakh turnover selling mostly exempt goods may not need registration at all, so the app should work with GST off.
- Composition suits a B2C shop; its customers get no ITC, which hurts sales to registered buyers.

### Gaps
- Not sourced in this run (from background knowledge, verify): composition rate of 1% (0.5% CGST + 0.5% SGST) for traders; bar on inter-state outward supplies; no ITC; no tax collected from customers; the words "composition taxable person, not eligible to collect tax on supplies" on the bill of supply. My searches did not return these.
- Current GSTR-4 late fee for non-nil returns: only historical figures found.
- Exempt-only turnover rule (registration not required for wholly exempt suppliers): not sourced.

## 2. GSTR-1, GSTR-1A, GSTR-3B, IFF and recent changes

### Takeaway
Since the July 2025 period, GSTR-3B sales liability is locked to GSTR-1 data, so the sales data from billing software must be right before 3B. Returns older than three years are barred, with an officer-approved unbarring route since February 2026.

### Cited Findings
- GSTR-1 monthly is due the 11th; GSTR-1A lets a filer add or correct same-period invoices after GSTR-1 and before GSTR-3B, and closes once 3B is filed — [TaxAJ (secondary)](https://www.taxaj.com/learn/?p=392); [TaxAJ (secondary)](https://www.taxaj.com/learn/?p=384)
- Hard lock: per the 7 June 2025 advisory, auto-populated Table 3 liability cannot be edited from the July 2025 period; corrections go through GSTR-1A — [ClearTax (secondary)](https://cleartax.in/s/gst-return-filing-rule-changes-from-july-2025)
- Legal commentary questions the lock against section 39(9) rectification — [Lakshmikumaran (secondary, law firm)](https://lakshmisri.com/insights/articles/hard-locking-gstr-3b-a-new-compliance-milestone-and-its-pitfalls)
- Three-year bar: applied to GSTR-3B from the July 2025 period per ClearTax; from 1 December 2025 the portal blocks October 2022 monthly returns, July-September 2022 quarterly returns, FY 2021-22 GSTR-4 and FY 2020-21 GSTR-9/9C — [ClearTax (secondary)](https://cleartax.in/s/gst-return-filing-rule-changes-from-july-2025)
- Unbarring: 4 February 2026 portal facility, "Application for Unbarring Returns", decided by the jurisdictional officer — [TaxGuru (secondary)](https://taxguru.in/goods-and-service-tax/gstn-advisories-key-enhancements-gstr-3b-lut-filing-return-unbarring-compliance-modules.html)
- Interest: from the January 2026 period it is auto-computed after credit for the minimum cash ledger balance; the figure can be raised, not lowered — [ClearTax (secondary)](https://cleartax.in/s/gst-interest-calculation-changes-2026)
- Late fee: Rs 50/day, Rs 20/day for nil, nil cap Rs 500; turnover caps reported as Rs 2,000 (up to 1.5 crore), Rs 5,000 (1.5-5 crore), Rs 10,000 (above 5 crore), though the notification cited differs by source — [CalcGuru (secondary)](https://calcguru.in/gst-late-fee-calculator/)
- GSTR-9/9C for FY 2025-26 enabled from 8 October 2026; due 31 December 2026 — [TaxO (secondary)](https://taxo.online/latest-news/14-10-2026-gstn-enables-gstr-9-and-gstr-9c-for-fy-2025-26-on-gst-portal/)
- 57th GST Council (8 October 2026; one source says 7 October) recommended, not confirmed as notified: late-fee waiver for turnover up to Rs 5 crore if filed by the end of the due month; in-principle ARQP (annual return, quarterly payment) for B2C-focused small businesses, no rules or date; a GSTR-3B/GSTR-1 mismatch correction mechanism from April 2027 — [India Briefing (secondary)](https://www.india-briefing.com/news/india-gst-reforms-2026-gst-council-recommendations-47313.html/)

### Inferences
- Software should export GSTR-1 before the 11th or 13th and warn that corrections after 3B filing need a later-period amendment.
- ARQP could reshape filing for exactly this user base. Keep the return-export layer flexible.

### Gaps
- GSTN advisory text was not read directly.
- Statutory sections behind the three-year bar: my sources did not cite them (Finance Act 2023 amendments are believed to be the basis; verify).
- Notification status of 57th Council items as of 1 November 2026.
- Whether GSTR-1 must be filed before the next period's GSTR-1, or sequentially before 3B: not researched.

## 3. Invoices, HSN, B2C/B2B reporting and credit notes

### Takeaway
Registered shops issue a tax invoice (Rule 46) or bill of supply (Rule 49), or a combined document for mixed baskets to unregistered buyers (Rule 46A). Up to Rs 5 crore turnover, 4-digit HSN is mandatory on B2B and Table 12 now splits B2B and B2C.

### Cited Findings
- Rule 46 field count is cited as 16 or 17; includes supplier GSTIN and signature, plus place of supply and state code for inter-state — [Tally (secondary)](https://tallysolutions.com/gst/gst-invoice-format-mandatory-fields-rules-and-examples-for-businesses/); [Invoice Data Extraction (secondary)](https://invoicedataextraction.com/blog/india-gst-invoice-requirements-rule-46)
- Rule 46A allows one invoice-cum-bill of supply for taxable plus exempt supplies to an unregistered person — [GSTGyaan (secondary)](https://gstgyaan.com/rule-46a-of-the-cgst-rules-invoice-cum-bill-of-supply)
- HSN (Notification 78/2020): up to Rs 5 crore, 4 digits on B2B, optional on B2C; above Rs 5 crore, 6 digits on all invoices — [LiveLaw (secondary)](https://livelaw.in/news-updates/goods-and-service-tax-network-gstn-gst-portal-204679)
- Phase 3 from the May 2025 period: Table 12 has separate B2B and B2C tabs, and Table 13 (documents issued) became mandatory; value mismatches are warnings only — [GSTN advisory on MahaGST (official host)](https://www.mahagst.gov.in/public/uploads/gstnadvisory/1760596735_345%20Reporting%20of%20HSN%20codes%20in%20Table%2012%20and%20list%20of%20documents%20in%20table%2013%20of%20GSTR%201%201A.pdf)
- Phase 4 was "to be communicated" as of January 2025; no later notice found — [GSTGyaan (secondary)](https://gstgyaan.com/pdf/advisory-on-hsn-validation-dated-08-01-2025.pdf)
- B2C reporting: Table 5 covers inter-state unregistered invoices above Rs 1 lakh from August 2024 (previously Rs 2.5 lakh); others go in Table 7 as rate-wise summary — [ClearTax (secondary)](https://cleartax.in/s/details-mentioned-return-gstr-1); [Bajaj Finserv (secondary)](https://www.bajajfinserv.in/b2cl-meaning-in-gst). Older guides still say Rs 2.5 lakh.
- Credit notes: must be declared by 30 November after the financial year of supply, or the annual return date if earlier; for FY 2025-26 that is 30 November 2026; afterwards only a commercial note without GST adjustment — [ThetaxCorp (secondary)](https://thetaxcorp.in/article/gst-year-end-compliance-action-points-for-fy-2025-26-itc-credit-notes-rcm)
- ITC deadline under section 16(4) for FY 2025-26 is the same date — [same source](https://thetaxcorp.in/article/gst-year-end-compliance-action-points-for-fy-2025-26-itc-credit-notes-rcm)

### Inferences
- Item master needs HSN, rate, taxability, and a "pre-packaged and labelled" flag. Store 6 or 8 digits and output as required.
- Software should keep a gapless invoice series per financial year, since Table 13 reports document ranges.
- Software should capture buyer GSTIN to split B2B from B2C.

### Gaps
- Full Rule 46 field list was not read from the primary text. Expected from background knowledge: name, address, GSTIN; serial up to 16 characters unique per FY; date; buyer details; HSN; description; quantity; value; rate; tax amounts; place of supply; signature. Verify.
- Rs 200 rule (no tax invoice needed for an unregistered buyer below Rs 200, and a daily consolidated invoice, Rule 46 proviso / section 31(3)(b)): my searches did not confirm it. Verify before design relies on it.
- Bill of supply Rs 200 waiver: same.

## 4. Rates for grocery goods after GST 2.0

### Takeaway
Since 22 September 2025 most grocery packaged goods are at 5%, staples are nil when loose, and a few remain at 18% or 40%. Secondary rate lists contradict each other and PIB, so the table is not safe for direct product use.

### Cited Findings
- Legal basis: Notification 9/2025-CT(R), 17 September 2025, effective 22 September 2025 — [TaxO (secondary)](https://taxo.online/latest-news/17-09-2025-cbic-issued-various-notifications-to-give-effect-to-the-recommendations-of-the-56th-council-meeting-in-respect-to-rate-on-goods/)
- PIB factsheet: UHT milk, pre-packaged and labelled chena/paneer, pizza bread, khakhra, chapati/roti moved from 5% to nil; paratha/parotta from 18% to nil — [PIB (official, search excerpt only)](https://pib.gov.in/FactsheetDetails.aspx?Id=149290)
- Pre-packaged definition: retail commodities of not more than 25 kg or 25 litre, pre-packed under Legal Metrology; a 30 kg atta pack is exempt — [GST Council FAQ (official host, 2022 era)](https://gstcouncil.gov.in/sites/default/files/2024-02/faqs_gst_prepackaged.pdf)
- Pre-packaged rice, atta and similar at 5% since 18 July 2022; no post-2025 primary confirmation, though a 2026 secondary list still shows it — [Accountune (secondary)](https://www.accountune.com/fmcg-gst-rate-list-kirana-store-2026)

| Item | Rate per sources | Status |
|---|---|---|
| Rice, atta, pulses: loose / pre-packaged | 0% / 5% | Secondary; Accountune says "branded", but the test since 2022 is pre-packaged and labelled |
| Salt, eggs, fresh milk | 0% | Secondary |
| UHT milk | 0% | PIB excerpt |
| Paneer | 0% loose and pre-packaged | PIB; Accountune's "5% branded" is contradicted, treat as wrong |
| Roti, chapati, khakhra, paratha | 0% | PIB excerpt |
| Plain bread | 0% | Secondary; pre-packaged not stated |
| Sugar, tea, coffee, edible oil, packaged curd | 5% | Secondary |
| Ghee, butter, cheese | 5% (from 12%) | Secondary, consistent |
| Biscuits, chocolate, noodles | 5% (from 18%) | Secondary; one summary gives 12% as the old rate |
| Namkeen | 5% (from 12%) | Secondary |
| Soap bar, shampoo, toothpaste | 5% (from 18%) | Secondary, consistent; see [Taxheal](https://www.taxheal.com/?p=139130) on laundry bars |
| Detergent powder (3402) | 18% | [Busy (secondary)](https://busy.in/gst-rates/soap) and most sources; Accountune says 5%, and some 3402 lines show 5%/18% by description. Unresolved |
| Fruit juice, packaged water | 5% | Secondary; Accountune says confirm |
| Carbonated drinks | 40% | Accountune only; not confirmed by PIB search |
| Cigarettes, pan masala | 40% from 1 February 2026 with cess replaced by new levies; bidi 18% | [Outlook Business](https://www.outlookbusiness.com/news/additional-excise-duty-on-tobacco-health-cess-on-pan-masala-to-be-effective-feb-1); [Tally](https://tallysolutions.com/smart-moves/expert-insights/paandemic-of-taxes-getting-ready-for-feb-1st-gst-shake-up/). Accountune's "28% plus cess, deferred" is outdated |

### Inferences
- Rate should be data, with effective dates, never hard-coded, since mixed-rate history needs correct old-rate credit notes.
- The Accountune page, despite a July 2026 title, has at least three apparent errors, so do not use it as a seed list.

### Gaps
- Exact rates not found: jaggery, spices, dry fruits (mostly 5% expected, unverified), branded bread, ice cream.
- Later amendments to Notification 9/2025 not reviewed.
- Tobacco retailer treatment under the MRP-based valuation: not researched.

## 5. E-invoicing, credit sales (khata) and record retention

### Takeaway
E-invoicing is mandatory only above Rs 5 crore, so it does not bind typical kiranas. Khata sales are taxed at invoice time, not when paid (background knowledge, verify). Keep records about six years after the annual return due date (unverified).

### Cited Findings
- E-invoicing threshold is Rs 5 crore since 1 August 2023, unchanged as of June 2026; a Rs 2 crore proposal is reported as not notified — [Tally (secondary)](https://tallysolutions.com/accounting/e-invoicing-rules-in-india/); [Accountune (secondary)](https://www.accountune.com/e-invoicing-compulsory-india-small-business-2026)
- 30-day IRP limit applies at Rs 10 crore and above from 1 April 2025 — [Tally (secondary)](https://tallysolutions.com/business-guides/e-invoicing-compliance-rules-in-2026/)
- E-invoicing applies to B2B; the 57th Council recommended extension to some RCM transactions at Rs 5 crore+, and GSTN's 16 October 2026 advisory covers self-invoices — [India Briefing (secondary)](https://www.india-briefing.com/news/india-gst-reforms-2026-gst-council-recommendations-47313.html/); [TaxGuru (secondary)](https://taxguru.in/goods-and-service-tax/gst-related-advisories-updates.html)

### Inferences
- Software need only warn as turnover nears Rs 5 crore.
- The khata ledger and the GST sale record must be separate concepts: a khata payment is a receipt, not a new sale, and must not generate tax.

### Gaps
- Time of supply and section 31 timing for credit sales: no source returned. Background knowledge: invoice at or before removal/delivery of goods; tax is due regardless of collection. Verify.
- Section 36 retention: search confirmed the section title only. Background knowledge: 72 months from the annual return due date. Verify.
- Bad-debt relief on unpaid khata: no source found; I am not aware of a relief mechanism. Verify.
- Rule 37 ITC reversal for buyers unpaid after 180 days: applies to registered buyers using khata; not researched.
- E-way bill thresholds: out of scope and not researched.
