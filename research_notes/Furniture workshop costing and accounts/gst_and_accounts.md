# GST, accounting and profit reporting for small Indian furniture makers

Note: this was a short research pass (5 searches, snippets only, no full page fetches). Most sources are vendor and finance blogs, not CBIC or the Income Tax Department. Check every figure against primary notifications before building it into the app.

## GST rates, HSN codes, ITC, job work and composition

### Takeaway
After the 56th GST Council meeting, effective 22 Sep 2025, most wooden furniture (9403) and seating (9401) is reported at 18%. Bamboo, cane and rattan furniture is reported at 5%. Plywood and boards are reported at 18%. Goods sent to outside karigars are reported through ITC-04: annually if turnover is under Rs 5 crore, otherwise half-yearly.

### Cited Findings
- The 56th GST Council meeting was held on 3 Sep 2025, and its rate changes for goods took effect on 22 Sep 2025. Wooden furniture under 9403 (beds, wardrobes, tables) is reported at 18% — [legaldev.in](https://legaldev.in/blog/gst-on-furniture-2026); [Tally](https://tallysolutions.com/gst/hsn-code-9403-product-classification-gst-rate-business-filing-guide/)
- Wooden chairs and seats fall under 9401 at 18% — [Razorpay](https://razorpay.com/learn/gst-rate-on-furniture/)
- Bamboo, cane and rattan furniture is at 5% (down from 12%) — [legaldev.in](https://legaldev.in/latest/gst-on-furniture)
- Furniture parts (94039000) remain at 18% — [Tally](https://tallysolutions.com/gst/hsn-code-9403-product-classification-gst-rate-business-filing-guide/)
- Plywood, laminated wood and particle board (4412 and related headings) are at 18%. Sources conflict on wood chips, sawdust and waste wood: some list 5%, while Razorpay says 18%. Busy.in's figures are internally inconsistent — [Busy](https://busy.in/gst-rates/wood); [Razorpay](https://razorpay.com/learn/gst-rate-on-furniture/)
- Sources disagree on polyurethane foam and plastic furniture fittings (3921/3926): directories show 12%, 18% or 28%, mostly from before the rationalisation — [RegisterKaro 392113](https://www.registerkaro.in/hsn/gst-rate-hsn-code-392113); [RegisterKaro 392630](https://www.registerkaro.in/hsn/gst-rate-hsn-code-392630)
- Job work example: a furniture maker that outsources shaping and finishing to a smaller workshop is the "principal", and the workshop is the "job worker" under the CGST Act — [ClearTax](https://cleartax.in/s/gst-on-job-work)
- ITC-04 is filed annually if turnover is under Rs 5 crore and half-yearly otherwise. Due dates are 25 Oct and 25 Apr. Moulds, dies, jigs and tools are exempt from the time limits for return — [VJM Global](https://www.vjmglobal.com/es/blog/supply-goods-job-work-have-filed-your-itc-04); [GSTHero](https://gsthero.com/blog/form-itc-04-job-work-a-complete-guideline-to-claim-input-tax-credit/)
- The composition scheme limit is Rs 1.5 crore (Rs 75 lakh in special category states) — [Suvit](https://www.suvit.io/post/gst-composition-scheme)

### Inferences
- The app should store an HSN code and GST rate per item and per raw material, with an effective-from date, because rates changed mid-FY on 22 Sep 2025.
- A job-work register (challan out, quantity, date, return date, karigar) is needed to produce ITC-04 data.
- From general GST law, not verified this pass: inputs go back to the principal within 1 year and capital goods within 3 years, or the supply is deemed made.

### Gaps
- Not confirmed: the post-2025 rates for PU foam, upholstery fabric (chapters 54/55/58/60), hardware such as hinges, channels and screws (8302/7318), sawn wood (4407), and job-work services (SAC 9988).
- Not confirmed: the composition rate for manufacturers (believed to be 1% total, unverified), and whether composition dealers can use job work.
- No sources were found on ITC rules for machines (capital goods) or electricity. Note that electricity is outside GST, so there is no ITC on the power bill.

## GST returns cycle, e-invoice and e-way bill

### Takeaway
Reported thresholds: e-invoice is mandatory above Rs 5 crore aggregate turnover, and GSTR-9 is permanently optional up to Rs 2 crore (Notification 15/2025-CT). The e-way bill threshold and the details of QRMP were not confirmed.

### Cited Findings
- E-invoice is mandatory where combined aggregate turnover across all GSTINs exceeds Rs 5 crore. A bill of supply (composition or exempt) needs no IRN — [Sansa Legal](https://www.sansalegal.com/post/gst-e-invoicing-april-2026-rs-5-crore-threshold-and-new-compliance-rules); [Equitylist](https://www.equitylist.co/blog-post/gst-e-invoicing)
- Notification 15/2025-CT permanently exempts taxpayers with turnover up to Rs 2 crore from filing GSTR-9, from FY 2024-25 — [CA Rajput](https://carajput.com/blog/exemption-compliance-of-gstr-9-9c-for-small-taxpayer/)

### Inferences
- Most target workshops (under Rs 5 crore) will not need e-invoicing, but the app should flag when cumulative turnover approaches Rs 5 crore.

### Gaps
- Not confirmed: the e-way bill threshold, commonly Rs 50,000 consignment value with state variations.
- Not confirmed: the QRMP eligibility of Rs 5 crore, monthly PMT-06 payment and IFF.
- Not confirmed: GSTR-1 and GSTR-3B due dates (commonly the 11th and 20th; the 13th and 22nd/24th under QRMP).

## Manufacturing P&L structure and depreciation

### Takeaway
No sources were gathered this pass. The structure below is standard accounting, not sourced.

### Cited Findings
- None.

### Inferences
- Standard form (unsourced):
  - Cost of goods manufactured = opening raw material + purchases − closing raw material + direct labour/karigar + factory overheads (power, rent, consumables) + opening WIP − closing WIP.
  - COGS = opening finished goods + COGM − closing finished goods.
  - Gross profit = sales − COGS.
  - Net profit = gross profit − admin and selling expenses − depreciation − interest.
- The app needs month-end stock counts or valuations for raw material, WIP and finished goods.

### Gaps
- Not verified: Income Tax WDV depreciation rates. The commonly cited general plant and machinery rate is 15%, halved if the asset is used for under 180 days. These need an Income Tax Rules (Appendix I) citation.

## Income tax: 44AD, audit, TDS 194C

### Takeaway
44AD applies up to Rs 2 crore turnover, or Rs 3 crore if cash receipts are 5% or less. Deemed profit is 6% of digital and 8% of cash receipts. 194C TDS is 1% (individual/HUF) or 2% (others), with thresholds of Rs 30,000 per payment and Rs 1 lakh per year. From FY 2026-27 the new Income Tax Act 2025 renumbers these: 44AD becomes Section 58 and 194C becomes Section 393.

### Cited Findings
- 44AD limits: Rs 2 crore, or Rs 3 crore if cash receipts are 5% or less. Deemed profit is 6% (digital) or 8% (cash). A non-account-payee cheque counts as cash — [CalcGuru](https://calcguru.in/?p=8194); [TaxAJ](https://www.taxaj.com/learn/?p=516)
- 194C: 1% for individuals and HUFs, 2% for others. Thresholds are Rs 30,000 per single payment and Rs 1,00,000 aggregate per year, unchanged for FY 2025-26 — [TaxGuru](https://taxguru.in/?p=1002776); [India Briefing](https://india-briefing.com/news/a-guide-to-indias-tds-rates-for-fy-2025-26-36999.html)
- Under the Income Tax Act 2025, Section 58 keeps the 44AD benefit largely intact, and 194C maps to Section 393(1) — [TaxScan](https://www.taxscan.in/top-stories/section-58-vs-section-44ad-what-changes-for-small-businesses-under-new-income-tax-act-1448084); [TaxGarden](https://taxgarden.in/blog/income-tax-for-contractors-sub-contractors-india-ay-2026-27)

### Inferences
- The app should split receipts into cash and digital (this drives both the 44AD rate and the limit) and track cumulative payments per karigar or contractor to alert at the 194C thresholds.

### Gaps
- No source was gathered on the tax audit (44AB) thresholds. They are commonly Rs 1 crore, or Rs 10 crore if cash is 5% or less, plus the 44AD opt-out rule. Not verified.

## Labour law: minimum wages, ESI, PF

### Takeaway
Not researched this pass, because the tool budget was used up.

### Cited Findings
- None.

### Inferences
- Commonly known figures, unverified:
  - EPF applies at 20+ employees, with 12%/12% contributions on a wage ceiling of Rs 15,000.
  - ESI applies at 10+ employees, for wages up to Rs 21,000, at 3.25% employer and 0.75% employee.
  - Minimum wages are set per state and skill level.
  - The new Labour Codes, notified in Nov 2025, may change these. Verify.

### Gaps
- All labour figures need EPFO, ESIC and state minimum-wage sources.
