# Marg ERP 9+ for hardware, sanitary, paint and building-material shops (India, as of Dec 2026)

Method note: about 13 searches and fetches. Marg's own industry pages say little that is specific to hardware. Most of the detail comes from Marg Care help articles (care.margcompusoft.com), which cover the general ERP 9+, not a hardware edition. Menu paths are quoted from search snippets of those articles. I did not open the full pages, so check before relying on them.

## Item master: units, variants, brand, MRP, barcode

### Takeaway
Marg sells a "Hardware and Paint" listing of ERP 9+. Its item master is the generic one: two units with a conversion, unit-wise rates at billing, company/brand grouping, MRP-wise stock and barcodes. I found nothing documented for lengths (feet/metre), size/variant matrices or sanitary finish variants.

### Cited Findings
- Marg markets "MARG ERP 9+ Hardware and Paint" as a complete inventory and accounting solution for hardware and paint shops. Listed features: multi-discount schemes, item sets (sell several items with one selection), multiple stores/locations, MRP-wise stock with automatic rate calculation, barcode scanning and printing, purchase orders, smart re-ordering, outstanding bills, bank reconciliation, TDS/TCS, GST, e-way bill, MIS reports, job work, expiry, loyalty program, access control, email/SMS, mobile app — [SoftwareSuggest](https://www.softwaresuggest.com/marg-hardware-and-paint); [SaasCounter](https://www.saascounter.com/products/marg-hardware-and-paint)
- That same listing does not mention units, unit conversion, rate lists, godowns, serial numbers, quotations, challans or PDC — [SoftwareSuggest](https://www.softwaresuggest.com/marg-hardware-and-paint)
- Multi-unit billing: one item can be sold or bought in two units, a smaller Unit-1 and a larger Unit-2 with a conversion (example PCS/Strip). This is a general ERP 9+ feature — [Marg Care](https://care.margcompusoft.com/margerp/inventory/2001/1/How-we-can-enable-multi)
- An option makes the sale bill ask for unit-wise rates — [Marg Care](https://care.margcompusoft.com/margerp/inventory/53275/1/how-to-enable-unit-wise-rate-window-while-billing-in-marg-software)
- The bill print format can show quantity in both units — [Marg Care](https://care.margcompusoft.com/margerp/gui-format/181709/1/how-to-print-qty-of-both-unit-in-bill-format-of-chemist-setup-in-marg-software)
- Marg's billing page lists Hardware/Sanitary as a vertical and claims barcode and shortcut billing is about 50% faster — [Marg (Kenya landing page)](https://margcompusoft.com/lp/billing-and-accounting-software-kenya)

### Inferences
- The model appears to be two units with one conversion factor. A third unit (box → packet → piece) or a cut-length unit (pipe in feet, sold by the metre) probably needs workarounds.
- "Company" in Marg acts as the brand/manufacturer grouping. Many rate and discount masters are keyed by company (see Pricing below).

### Gaps
- No source on size/variant matrices (pipe diameters, tile sizes), weight-based (kg/bag) pricing, or rate per sq ft.

## Paint: tinting, shades, base + colourant, painter loyalty

### Takeaway
I found no evidence that Marg connects to tinting machines or prices base plus colourant. The general "loyalty program" is the only nearby feature. Competitors advertise shade and tint features.

### Cited Findings
- No Marg link to shade/colourant data or tinting machines turned up. Tinting software such as Innovatint (multi-machine, formula database) and Tintelligence runs separately — [Innovatint](https://vibrantz.com/innovatint); [DirectIndustry Tintelligence](https://www.directindustry.com/prod/fast-fluid/product-132039-2795713.html)
- Competitor BUSY advertises shade-wise and batch-wise stock, pack sizes, colour formulas and multi-godown stock for paint shops — [BUSY paint shop](https://busy.in/accounting-software/paint-shop/)
- BluePrimes advertises tint codes, shade cards, project billing and contractor credit — [BluePrimes](https://blueprimes.com/?p=1944)
- The Marg hardware/paint listing includes a "loyalty program" and "job work" — [SoftwareSuggest](https://www.softwaresuggest.com/marg-hardware-and-paint)

### Inferences
- Painter/contractor commission in Marg would likely be built from salesman/MR fields or loyalty points, not a dedicated painter module (not verified).

### Gaps
- No source on painter or contractor commission inside Marg.

## Pricing: party rates, A/B/C, quantity slabs, schemes

### Takeaway
Pricing is Marg's strongest documented area. A "Rate & Discount Master" holds party-wise rates, party categories, company-wise party discounts and margins, quantity-wise rate/scheme with validity dates, and date-wise rates.

### Cited Findings
- Quantity-wise rate/scheme: rate and discount % by quantity threshold, with validity dates, for all or selected items. Path: Masters > Rate & Discount Master > Bill, Quantity & Other > Qty wise Rate/Scheme — [Marg Care](https://care.margcompusoft.com/margerp/rate-and-discount-master/480/1/How-to-set-Item-wise); [Marg Care](https://care.margcompusoft.com/Question.aspx/2205/1/null)
- Party wise Company Discount: Masters > Rate & Discount Master > Party Special. It can override the item-master discount — [Marg Care](https://care.margcompusoft.com/margerp/inventory-master/173970/1/How-to-solve-this-issue)
- Party categorization with a discount per category. This gives the retail/contractor/dealer price-tier mechanism — [Marg Care](https://care.margcompusoft.com/margerp/rate-and-discount-master/33709/1/How-to-set-party-categorization)
- Party-wise sale rate (set from the ledger master) — [Marg Care](https://care.margcompusoft.com/margerp/ledger-master/15461/1/how-to-set-party-wise-sale-rate-in-marg-software)
- Company-wise party margin / price list — [Marg Care](https://care.margcompusoft.com/margerp/rate-and-discount-master/185573/1/how-to-set-company-party-wise-margin-in-marg-erp-software)
- Date-wise rates — [Marg Care](https://care.margcompusoft.com/margerp/rate-and-discount-master/175361/1/How-to-set-Date-wise)
- Company-wise settings — [Marg Care](https://care.margcompusoft.com/margerp/rate-and-discount-master/178631/1/How-to-set-Company-wise)
- An option makes billing ask whether to apply the party-wise item discount — [Marg Care](https://care.margcompusoft.com/margerp/inventory/31998/1/how-to-set-software-should-ask-to-apply-party-wise-item-discount-while-billing-in-marg-software)

### Inferences
- Contractor vs retail pricing would be set up through party categorization or party-wise rates.

### Gaps
- Not confirmed whether party and quantity slab can be combined in one rule.
- Named Rate A/B/C fields are not confirmed from sources.

## Selling: quotation → order → challan → bill, credit, PDC, outstanding

### Takeaway
The full document chain is documented. Quotation loads into a sales order with Ctrl+T. Challans convert to bills singly or in bulk. Credit limit and sales limit can warn or block. Marg Books documents PDC. I found nothing on site/project-wise billing.

### Cited Findings
- Load a quotation into a sales order: Transactions > Sales Order, then Ctrl+T — [Marg Care](https://care.margcompusoft.com/margerp/sale-order/70239/1/How-to-load-quotation-in)
- Party-wise pending order summary — [Marg Care](https://care.margcompusoft.com/margerp/sale-order/2677/1/How-to-check-All-Party)
- Convert a challan to a bill by loading it by challan number — [Marg Care](https://care.margcompusoft.com/margerp/inventory/135977/1/How-we-can-load-challan)
- Bulk conversion: Daily Reports > Daily Working > Challan To Bill, confirmed by typing "SURE" — [Marg Care](https://care.margcompusoft.com/margerp/daily-working/478/1/How-to-convert-multiple-Challan)
- Party credit limit. The software can stop billing a party whose limit is crossed — [Marg Care](https://care.margcompusoft.com/margerp/ledger-master/35166/1/how-to-set-software-will-stop-the-billing-of-that-party-whose-credit-limit-has-been-crossed-in-marg-software)
- "Strict" credit limit for selected ledgers — [Marg Care](https://care.margcompusoft.com/margerp/ledger-master/184943/1/how-to-enter-credit-limit-and-set-credit-limit-as-follow-strictly-for-selected-ledger-in-marg-erp-software)
- Party sales limit, which raises a "Party Cross Sales Limit" alert — [Marg Care](https://care.margcompusoft.com/margerp/inventory/2674/1/if-party-cross-sale-limit-alert-appears-while-billing-then-how-to-resolve-it-in-marg-software)
- Bulk credit limits and credit days via Multi Editing — [Marg Care](https://care.margcompusoft.com/margerp/rate-and-discount-master/31997/1/how-to-set-all-party-credit-limit-at-once-in-marg-software); [Marg Care](https://care.margcompusoft.com/margerp/multi-editing/1623/1/How-to-Set-Credit-Days)
- PDC (Marg Books): receive advance cheques and link them to outstanding bills. Deposit through Banking > PDC Cheque > Pay-in slip — [Marg Care](https://care.margcompusoft.com/marg-book/pdc-cheques-cash/171000/9/Process-of-PDC-Receive-in)
- Outstanding bills appear in the hardware listing — [SoftwareSuggest](https://www.softwaresuggest.com/marg-hardware-and-paint)

### Gaps
- Site/project-wise billing, ageing report names and SMS/WhatsApp reminder specifics were not verified for ERP 9+. The PDC menu path is documented only for Marg Books.

## Buying: PO, GRN, schemes, claims, returns

### Takeaway
Purchase orders and smart reorder are listed. Purchase challan to bill conversion exists. I found no hardware-specific source on GRN, company scheme or claim tracking.

### Cited Findings
- Purchase order and smart re-ordering — [SoftwareSuggest](https://www.softwaresuggest.com/marg-hardware-and-paint)
- Location-wise reorder points with automatic ordering — [Marg retail](https://margcompusoft.com/retail/retail_software.html)
- Purchase challan conversion (Marg Books) and re-conversion of purchase bills (ERP) — [Marg Care](https://care.margcompusoft.com/marg-book/challans/170911/9/How-to-convert-Purchase-Challan); [Marg Care](https://care.margcompusoft.com/margerp/purchase/167077/1/How-to-Re-convert-Purchase-Bill)

### Gaps
- Not verified: purchase return, supplier claims or scheme receivable tracking.

## Stock: godowns, serials, reorder, dead stock

### Takeaway
Multi-store/godown and reorder are supported. I found no Marg source for serial-number tracking (pumps, motors) or a named dead-stock report.

### Cited Findings
- Multiple stores/locations — [SoftwareSuggest](https://www.softwaresuggest.com/marg-hardware-and-paint)
- Reorder level report (on Marg on Cloud) — [TallyStack](https://www.tallystack.in/blog/tally-on-cloud/how-to-manage-inventory-using-marg-on-cloud/)
- Marg mentions managing "focused, dump and near expiry stock" — [TechJockey](https://www.techjockey.com/detail/margerp-9)
- Batch search at billing exists. No serial/IMEI page turned up for Marg, though Logic ERP documents IMEI/serial billing — [Marg Care](https://care.margcompusoft.com/margerp/inventory/3660/1/How-to-search-item-with); [Logic ERP](https://kb.logicerp.com/logic-erp-in-action-a-feature-overview/distribution/billing/serial-number-imei-wise-billing-for-electronic-goods)

### Gaps
- Serial-number warranty tracking and stock valuation methods were not verified.

## GST: HSN rates, e-way bill, e-invoice, RCM

### Takeaway
GST, e-way bill and e-invoice are advertised. Cement moved from 28% to 18% from 22 Sep 2025 under GST 2.0. Any software needs that HSN rate updated, but I found no Marg-specific note on it.

### Cited Findings
- GST compliance and e-way bill — [SoftwareSuggest](https://www.softwaresuggest.com/marg-hardware-and-paint)
- Marg advertises "easy e-invoice generation" — [Marg garments page](https://margcompusoft.com/garments-shop-invoicing-software.html)
- Cement GST cut from 28% to 18%, effective 22 Sep 2025 (CBIC notified 17 Sep). PIB factsheet dated 19 Sep 2025 — [PIB](https://pib.gov.in/FactsheetDetails.aspx?Id=150297); [Business Standard](https://www.business-standard.com/industry/news/gst-council-cuts-cement-construction-materials-boost-affordable-housing-125090400622_1.html)
- The cut is about ₹25–30 lower per bag — [Outlook Business](https://www.outlookbusiness.com/markets/gst-overhaul-what-does-tax-cuts-mean-for-cement-players)

### Gaps
- No Marg source found on RCM for GTA/transport, or on steel and pipe rates.

## Reports

### Takeaway
Generic MIS, sale analysis, registers, outstanding, reorder and pending orders. I found no hardware-specific report list.

### Cited Findings
- MIS reports — [SoftwareSuggest](https://www.softwaresuggest.com/marg-hardware-and-paint)
- Series-wise sale analysis and purchase register — [Marg Care](https://care.margcompusoft.com/margerp/sale-analysis/78746/1/How-to-view-series-wise); [Marg Care](https://care.margcompusoft.com/margerp/purchase-register/185487/1/how-to-view-series-wise-purchase-register-in-marg-erp-software)
- Item-wise sales by customer mobile number — [Marg Care](https://care.margcompusoft.com/margerp/sale/161583/1/how-to-view-item-wise-sale-report-on-the-basis-of-mobile-number-in-marg-software)

## Pricing of editions

### Takeaway
List prices reported for late 2026, before 18% GST: Nano about ₹5,550, Basic ₹10,300, Silver ₹13,900, Gold ₹26,000 (unlimited users). Older or dealer quotes: Silver ₹12,600, Gold ₹25,200. These figures come from aggregators that cite a Marg price list. I did not check them against Marg directly.

### Cited Findings
- Nano ₹5,550 / Basic ₹10,300 / Silver ₹13,900 / Gold ₹26,000 plus GST, citing a Marg list checked Nov 2026 — [itforsme](https://itforsme.in/pricing/marg-erp-india); [echai](https://echai.ventures/explore/tools/marg-erp)
- Silver ₹12,600 single-user, Gold ₹25,200 multi-user (older or dealer figures) — [IndiaMART](https://m.indiamart.com/impcat/marg-application-software-packages.html); [IndustryBuying](https://www.industrybuying.com/brands/marg-16172/it-security-3369/accounting-software-16219)
- Annual renewal reportedly about ₹4,200 (Silver) and ₹7,200 (Gold). Extra users about ₹3,000 — [erpresearch](https://www.erpresearch.com/pricing/marg-erp)

### Gaps
- The official Marg price page was not fetched. No separate price for a hardware edition was found; it appears to be the same ERP 9+ licence.
