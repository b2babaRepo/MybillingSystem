# Cash/note counting, gold testing, POS and safe dealers in India: trade practice and dispatch

Research done 2 Dec 2026 with 12 web searches. Search snippets were used, but no full pages were fetched, so treat each finding as an excerpt to check against the source.

## Trade practice (brands, customers, warranty/AMC, spares, HSN/GST, RBI)

### Takeaway
Listings show a dealer market for Godrej and Maxsell note counters priced at roughly ₹7.5k to ₹37k, with one year of onsite warranty as the norm. Heading 8472 (office machines) is 18% GST. Safes under 8303 are mostly shown at 18%, but sources conflict. For banks, RBI's Master Direction on Note Sorting Machines (Oct 2026) sets authentication and fitness rules and requires quarterly calibration.

### Cited Findings
- Maxsell note counters on IndiaMART cost about ₹7,549 (Smart Plus) to ₹14,999 (MX50i). One Chennai dealer, "Arihant Maxsell Technologies", lists the MX50i at ₹18,990. Listings say Maxsell is popular with banks. — [IndiaMART Maxsell](https://m.indiamart.com/impcat/maxsell-currency-counting-machines.html)
- Godrej prices: Count Matic about ₹9,600. Crusader Lite ₹13,600 to ₹25,023 depending on the seller. Swift Turbo ₹36,890 on GeM against an MRP of ₹54,000. — [IndiaMART Godrej Crusader Lite](https://m.indiamart.com/proddetail/godrej-crusader-lite-currency-counting-machines-2856431876397.html); [GeM listing](https://org.gem.gov.in/cart/cart_global/directBuy/795730); [IndiaMART Count Matic](https://m.indiamart.com/proddetail/godrej-count-matic-currency-counting-machine-23770831097.html)
- A Jaipur listing for the Godrej Count Matic says it comes with "godrej 1 year onsite warranty". — [IndiaMART Jaipur](https://m.indiamart.com/city/jaipur/currency-counting-machines.html)
- Prices on GeM (Government e-Marketplace) suggest government and bank buyers purchase through GeM. — [GeM](https://org.gem.gov.in/cart/cart_global/directBuy/795730)
- XRF gold testers are sold by specialist instrument firms, for example Spectrovision, Microanalytik, Creyon Tech (XSTRONG) and Goldstark. — [IndiaMART gold testing machines](https://m.indiamart.com/impcat/gold-testing-machine.html); [Creyon Tech](https://m.indiamart.com/creyontech/gold-testing-machine.html)
- HSN 8472 (other office machines) is 18% GST. — [BUSY HSN 8472](https://busy.in/hsn/sub-chapter-8472.md); [ClearTax 8472](https://cleartax.in/s/other-office-machines-gst-rates-hsn-code-8472)
- HSN 8303 (armoured/reinforced safes, strong boxes): most sources say 18%, cut from 28% on 10 Nov 2017. One aggregator still shows 28%, and another mentions 5%/18% after the 2025 changes, which I could not verify. — [ClearTax 8303](https://cleartax.in/s/safes-strong-boxes-gst-rates-hsn-code-8303); [howtoexportimport](https://howtoexportimport.com/Revised-GST-rate-on-armoured-safes-safe-deposit-lo-8098.aspx); [taxclue 8303](https://taxclue.in/hsn-code/8303)
- GST 2.0: Notification 9/2025-Central Tax (Rate), dated 17 Sep 2025 and effective 22 Sep 2025, replaced 1/2017 and moved many 28% machines to 18% (for example AC units under 8415 and dishwashers under 8422). — [EY alert](https://www.ey.com/en_in/technical/alerts-hub/2025/09/cbic-issues-notifications-giving-effect-to-the-recommendations-made); [GST Council FAQ](https://gstcouncil.gov.in/sites/default/files/2025-09/faq.pdf)
- RBI Master Direction on Note Sorting Machines (2 Oct 2026, replaces earlier circulars):
  - Machines must check authenticity against RBI-disclosed features before any fitness sorting.
  - Notes that fail are classed as suspect or reject.
  - Fitness criteria cover soiling, limpness, dog-ears, tears, holes over 8 mm², and similar defects.
  - Phased-out series must be sorted as unfit.
  - Banks must test machines for accuracy every quarter and recalibrate them when needed.
  - [RBI Master Direction](https://rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=13723); [RBI notification 12347](https://rbi.org.in/scripts/NotificationUser.aspx?Id=12347&Mode=0)

### Inferences
- The sources show bank buyers (GeM, RBI rules), and gold testers sell to jewellers. That suggests the software needs B2B customer records with GSTIN and per-serial warranty tracking.
- Because banks must calibrate quarterly, dealers serving banks probably sell recurring calibration or AMC visits. A service-visit schedule per serial would fit this.
- The tax rate should be set per item (HSN and rate as master data), not hard-coded, given the 2025 changes and the conflicting figures for 8303.

### Gaps
- No sources found for typical AMC prices (₹/year), spare-part price lists (sensors, rollers, belts, displays, boards), or Kores, Bank-tech, Gobbler, Mycica or Unique dealer terms.
- No official HSN or rate found for note counters specifically (8472 is the likely heading but unconfirmed). Same for XRF gold testers (9022 or 9031?) and POS terminals (8470/8471/8443?). Check the CBIC schedule to Notification 9/2025.
- The rate for 8303 after 22 Sep 2025 is unverified.
- No BIS standard found for note counters.

## Delivery and dispatch (modes, LR, e-way bill, challans, status flow)

### Takeaway
An e-way bill is needed above ₹50,000 consignment value. Its validity starts when Part B (vehicle or transporter) is first entered: 1 day per 200 km. Only the vehicle number can be changed after Part B is submitted, and extensions can be made from 8 hours before to 8 hours after expiry. Demo, approval and repair movements go on a Rule 55 delivery challan, and inter-State job-work movements need an e-way bill whatever the value.

### Cited Findings
- Validity starts with the first Part B entry: 1 day up to 200 km, plus 1 day for each further 200 km or part (20 km per day for over-dimensional cargo). A new vehicle number does not reset validity. Only the vehicle number can be edited after Part B. Extension is allowed from 8 hours before to 8 hours after expiry, with a reason. — [GST Council EWB doc](https://www.gstcouncil.gov.in/sites/default/files/2024-02/electronic-way-bill-050819.pdf); [Tally validity calculator](https://tallysolutions.com/business-tools-templates/e-way-bill-validity-calculator/); [Business Standard](https://business-standard.com/article/economy-policy/part-b-to-determine-validity-of-e-way-bill-clarifies-finance-ministry-118033100748_1.html)
- Part B vehicle details may be skipped for legs under 50 km (supplier to transporter, or transporter to recipient). This comes from a secondary source and needs verifying. — [ClearTax](https://cleartax.in/s//eway-bill-gst-rules-compliance)
- Delivery challans with a value above ₹50,000 need an e-way bill. — [Vyapar e-way bill format](https://vyaparapp.in/z/e-way-bill-format)
- Rule 55 lets goods move without an invoice on a serially numbered delivery challan, for example job work, approval or supply of an unknown quantity. On the EWB portal, choose document type "Delivery Challan". The third proviso to Rule 138(1) requires an e-way bill for inter-State job-work movements regardless of value. — [Teachoo Rule 55](https://www.teachoo.com/6466/2155/Rule-55-GST---Transportation-of-goods-without-issue-of-invoice/category/Chapter-6-Tax-Invoice--Credit-and-Debit-Notes-Rules-(Rule-46-to-56)/); [taxguru job work EWB](https://taxguru.in/goods-and-service-tax/ewaybill-provisions-job-work.html); [ClearTax job work](https://cleartax.in/s/gst-eway-bill-manufacturers-compliance)
- The Allahabad High Court held that goods moved without a delivery challan and e-way bill are not properly documented. — [Taxscan](https://www.taxscan.in/top-stories/goods-sent-for-job-work-must-accompanied-with-delivery-challan-and-e-way-bill-allahabad-hc-1433106)
- For road movement, Part B needs either the date plus vehicle number or the date plus transporter ID. — [Tally e-Way Bill help](https://help.tallysolutions.com/e-way-bill-tallyprime-2-0/)

### Inferences
- A sensible dispatch record would hold:
  - mode (counter pickup / own staff / transporter / courier)
  - recipient name and phone
  - transporter name and GSTIN/ID
  - LR/docket number and date
  - vehicle number
  - freight paid or to-pay
  - EWB number and its validity end (computed from distance)
  - linked invoice or challan
- Use a status flow of Packed → In transit → Delivered, with "Returned/Failed" as an extra state (the Zoho ERP pattern, below).
- Demo and repair movements should be challans with a return-due tracker, not invoices.

### Gaps
- Not checked against the official ewaybillgst.gov.in FAQ: the exact ₹50,000 rule text (Rule 138(1) consignment value including tax), and state-specific intra-State thresholds.
- I found no source on how freight to-pay versus paid is shown on Indian LRs. It is common trade knowledge but unsourced here.

## Software support for LR/transport fields and proof of delivery

### Takeaway
Tally, Vyapar and Zoho all record transport, LR and vehicle fields and feed them into e-way bills. Zoho Inventory has manual Shipped → Delivered status. None of the products checked clearly offers OTP or e-signature proof of delivery out of the box.

### Cited Findings
- Tally: the LR-RR number and vehicle number go in Despatch Details (Party Details) or Statutory Details of the sales voucher. They print when "Print despatch details?" is on, which needs "Enable supplementary details" in F12. — [Tally help: Print LR-RR & vehicle no.](https://help.tallysolutions.com/docs/te9rel65/Tax_India/gst/print_lrrr_vehicle_no.html)
- Vyapar: transport fields can be configured and renamed (vehicle number, delivery date, transport name). They appear on sales, purchases and other stock transactions. The delivery challan is turned on in settings. — [Vyapar transport details video](https://vyaparapp.in/videos/how-to-add-transport-details); [Vyapar delivery challan](https://vyaparapp.in/videos/how-to-create-delivery-challan)
- Zoho Inventory: package status moves Not Shipped → Shipped → Delivered. There is a "Mark as Delivered" button, and "Mark as Undelivered" reverts it. The docs mention "signature" only as a carrier-rate option. A community thread asks for driver e-signature proof of delivery as a missing feature. Zoho ERP lists In Transit, Out For Delivery and Failed Delivery Attempt statuses. — [Zoho shipments help](https://www.zoho.com/inventory/help/sales-orders/shipments.html); [Zoho POD community](https://help.zoho.com/portal/en/community/topic/proof-of-delivery-problem?page=3); [Zoho ERP shipments](https://www.zoho.com/en-in/erp/help/inventory/shipments/shipments-operations.html)
- Zoho Books and ERP let you update e-way bill Part B details from a delivery challan. — [Zoho ERP update EWB](https://www.zoho.com/en-in/erp/kb/sales/delivery-challans/update-eway-bill-details.html)

### Inferences
- OTP or e-signature proof of delivery for own-staff delivery looks like a differentiator against desktop accounting tools (based on the products checked).

### Gaps
- Not researched: Busy, Marg, Shiprocket and Shipway B2B features.

## Accountability (audit trail and leakage controls)

### Takeaway
From FY 2023-24, companies must use accounting software that logs every transaction and every edit with its date, and the log cannot be switched off (proviso to Rule 3(1), Companies (Accounts) Rules). Auditors report on it under Rule 11(g).

### Cited Findings
- Rule 3(1) proviso: for FYs starting on or after 1 Apr 2023, the software must record an audit trail of every transaction and an edit log with change dates, and the trail cannot be disabled. It covers books of account only. The date was deferred by G.S.R. 235(E) of 31 Mar 2022. — [ICAI CA Journal](https://cajournal.icai.org/article-details/audit-trail-requirements-responsibilities); [taxguru practitioners guide](https://taxguru.in/company-law/audit-trail-compliance-rule-3-1-rule-11-practitioners-guide.html); [Deloitte](https://www2.deloitte.com/content/dam/Deloitte/in/Documents/risk/in-ra-mandatory-accounting-audit-trail-feature.pdf)
- Auditors must report under Rule 11(g) whether the audit trail operated throughout the year. — [Taxmann FAQ](https://www.taxmann.com/post/blog/faqs-statutory-auditors-duty-to-report-audit-trails)
- TallyPrime has an Edit Log feature to meet the rule. — [Tally Edit Log](https://tallysolutions.com/tally/audit-trail-in-tallyprime)

### Inferences
- The legal mandate covers companies only, but an edit log that cannot be switched off is now expected even by proprietorship dealers' CAs.
- Possible controls, all unsourced and suggested only: serial capture on every sale, challan and repair; part-issue logs per technician job; discount-approval limits.

### Gaps
- No sources found on fraud or leakage patterns specific to cash-machine dealers: unbilled serials, technicians pilfering parts, discount abuse.
