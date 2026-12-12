# Indian hardware, sanitary, paint and building-material shops: workflows, pain points, competitor answers

Note: this is a light research pass (about 10 tool calls). Most competitor claims come from vendor marketing pages. Supreme, Astral, Jaquar, Cera, Havells and Tata Steel scheme pages were not found or fetched.

## Daily workflows (contractors, site credit, quotations, partial delivery, returns, loose/box, cut length, weighing)

### Takeaway
The core flows are: contractor credit ledgers with limits and reminders, quotation to invoice, delivery challans for part deliveries to a site, variant-level SKUs (one "GI pipe" is many sizes), and multi-unit selling (box/piece, metre, kg). Vendors rarely describe true site-wise ledgers or cut-length offcut tracking.

### Cited Findings
- One "GI pipe" is effectively ten products (half-inch to four-inch), each with its own price, stock and HSN-linked GST rate. Hence variant-wise billing by size, grade and gauge — [Accountune](https://accountune.com/hardware-store-billing-software)
- Pain points listed: handwritten multi-item contractor bills take minutes and contain errors; undated register entries make "already paid" disputes unprovable, leading to write-offs; fast-moving sizes run out unnoticed; wrong GST slab causes GSTR-1 mismatches and contractor ITC problems; re-keying invoices into the e-way bill portal delays dispatch; owners lack accounting staff — [Accountune](https://accountune.com/hardware-store-billing-software)
- Delivery challans let goods leave before the bill (partial deliveries, material sent to a site on approval, godown transfers) and convert to tax invoices. Quotations are sent on WhatsApp and converted to invoices. Contractor credit limits and WhatsApp reminders; separate B2B/B2C price lists; stock split between shop and godown — [Accountune](https://accountune.com/hardware-store-billing-software)
- Accountune does not describe a sales-return workflow, a site-wise ledger, or length as a unit beyond "multi-unit pricing (kg, ft, packs)" — [Accountune](https://accountune.com/hardware-store-billing-software)
- Gofrugal: repack bulk purchases into smaller units with a price per unit; sell by the metre or by the piece; buy by weight and sell in pieces or metres; quotations convert to invoices; sales returns and damaged goods; salesperson reports — [Gofrugal](https://www.gofrugal.com/retail/specialized-retail-pos/hardware-shop-software.html)
- myBillBook: mixed-unit billing (kg, metre, piece) on one GST bill, alternate units, rack location, low-stock alerts for screws and fittings, contractor dues sorted by due date and risk, WhatsApp statements, matching payments to invoices. A customer testimonial raises paint expiry — [myBillBook](https://mybillbook.in/s/billing-software-for-hardware-store/)
- Blueprimes lists "Length & Cutting Items" and retail/wholesale/contractor pricing (heading only, no detail) — [Blueprimes](https://blueprimes.com/?p=1944)
- BillClap: unit conversion such as 1 Box = 12 Pcs, and "Udhaar Khata" contractor reminders — [BillClap](https://www.billclap.com/billing-software-for-hardware-stores)

### Inferences
- What sets an app apart: (1) site/project sub-ledgers under one contractor; (2) quotation, then several challans, then invoicing what was delivered, with a balance-to-deliver view; (3) returns of unused site material against the original bill or challan; (4) cut-length sales (a coil or pipe in metres, with offcut stock) and loose nails by weight; (5) box-or-loose pricing with automatic conversion. Most competitors cover only 4 and 5, and only partly.
- Plumbers, electricians and masons act as influencers who bring walk-in customers. Shops track their commission or points per referral (see the paint/loyalty section).

### Gaps
- No primary owner interviews or forum threads found on site-wise credit or cut-length practice. Vendors' claims of cut-length support are unverified.

## Paint dealers: tinting, painter loyalty, claims and targets

### Takeaway
Paint companies run painter loyalty themselves (tokens in bulk packs, scanned in company apps), and the dealer is the redemption point. Tinting machines tie the dealer to the brand. Billing software rarely integrates with either, so shops need to record token payouts to painters and the tinted shade or base on each bill.

### Cited Findings
- Asian Paints Painter Token Scheme: open to Indian painters over 18 buying eligible packs from authorised dealers. Tokens are redeemed at the dealer at the dealer's discretion, and Asian Paints has no role in the painter-dealer transaction — [Asian Paints T&C](https://www.asianpaints.com/campaign/token-scheme/terms-and-conditions.html)
- Painters scan token barcodes in the scanner app, often with help from the dealer or company staff (forum, anecdotal) — [NoBroker forum](https://nobroker.in/forum/how-to-redeem-asian-paints-token)
- Gift-voucher benefits under the DecorPro (contractor) programme attract tax under Section 194R — [Asian Paints DecorPro](https://www.asianpaints.com/decorpro/benefits-revamp.html)
- Tinting machines were placed in retail outlets partly to secure dealer loyalty (older article) — [Business Standard](https://business-standard.com/article/management/messages-in-coats-106031701043_1.html)
- A secondary analysis claims more than 60,000 in-store tinting machines, with dispensers linked to POS (not a company disclosure) — [pestel-analysis](https://pestel-analysis.com/products/asianpaints-business-model-canvas)
- Ashirvad (pipes): dealers transfer points to plumbers in the "Dealer Mitra" app by QR code, plumber ID or mobile number. Dealer club enrolment runs through the Ashirvad Mitra app — [Ashirvad](https://www.ashirvad.com/loyalty/)

### Inferences
- Useful features: a painter/plumber/electrician field on each bill, influencer-wise sales reports, a ledger of token cash paid out, tint shade/base code on the line, and paint batch/expiry.
- Company claims and targets (quarterly slabs, turnover discounts, credit notes) call for purchase-scheme tracking: expected versus received credit notes.

### Gaps
- No primary pages found for Berger or Nerolac colour systems, or for dealer target/claim slabs. Supreme, Astral, Havells, Jaquar, Cera and Tata Steel scheme details were not found.

## Wholesale: party rates, company schemes, cheques, salesman routes

### Takeaway
Competitors offer party-wise price lists, bulk discount rules, salesman reports and payment reminders. Cheque/PDC tracking and route-wise beat collection were not found in hardware-specific vendor pages.

### Cited Findings
- Separate B2B/B2C price lists; supplier POs, partial payments and price history — [Accountune](https://accountune.com/hardware-store-billing-software)
- Rule-based bulk discounts, supplier batch numbers — [myBillBook](https://mybillbook.in/s/billing-software-for-hardware-store/)
- Salesperson performance and batch-wise deals — [Gofrugal](https://www.gofrugal.com/retail/specialized-retail-pos/hardware-shop-software.html)

### Inferences
- Cheque collection (PDC register, bounce handling) and salesman route collection are likely gaps worth checking against BUSY and Marg, which are strong here.

### Gaps
- No sourced data on company scheme mechanics (Supreme, Astral and others).

## GST specifics

### Takeaway
After GST 2.0 (effective 22 September 2025), cement moved from 28% to 18%. Tiles, sanitaryware, taps, paint and most hardware are at 18%. Marble/granite blocks and some bricks are at 5%. The e-way bill threshold is ₹50,000 inter-state, and intra-state limits vary by state.

### Cited Findings
- Cement 28% to 18% from 22 September 2025 (Notification 9/2025-CT(Rate), dated 17 September 2025); roughly ₹30-35 cheaper per bag — [PIB](https://pib.gov.in/FactsheetDetails.aspx?Id=150297); [Tally](https://tallysolutions.com/gst/gst-on-cement-tax-rate-applicability/); [Business Standard](https://www.business-standard.com/amp/industry/news/gst-rate-cut-to-lower-cement-prices-by-30-to-35-per-bag-reports-ind-ra-125091001256_1.html)
- Ceramic/vitrified tiles (6907), sanitaryware (6910), taps and valves at 18%; marble/granite blocks (2515/2516) 12% to 5%; polished slabs (6802) at 18% — [BUSY tiles](https://busy.in/gst-rates/tiles/); [ConstructionPlacements](https://www.constructionplacements.com/gst-rates-on-construction-services-materials-india-sept-2025-update); [GST Council PR](https://gstcouncil.gov.in/sites/default/files/2025-09/press_release_press_information_bureau.pdf)
- Conflict: JK Cement says tiles and paints moved from 28% to 18% — [JK Cement](https://www.jkcement.com/construction-materials-gst-2025-guide/). Bajaj lists roofing and earthen tiles at 5% — [Bajaj](https://bajajfinserv.in/cement-gst-rate). Paint (3208/3209) is 18% now; whether it was previously 28% is not confirmed by an official source.
- Clay/fly-ash bricks and unpolished stone blocks at 5% — [Accountune](https://accountune.com/hardware-store-billing-software)
- E-way bill: ₹50,000 inter-state. Intra-state ₹1 lakh in Maharashtra, Delhi, Punjab, Tamil Nadu, Bihar; ₹2 lakh in Rajasthan; West Bengal is listed differently by different sources — [ClearTax](https://cleartax.in/s/state-wise-threshold-limits-e-way-bills); [Mondaq](https://www.mondaq.com/india/tax-authorities/1615944/eway-bill-limit-2025-state-wise-list-thresholds)

### Inferences
- Steel goes on one bill alongside cement and 5% items, so mixed-rate bills, an HSN master and state-aware e-way prompts matter. Old pre-September 2025 cement stock and credit notes needed rate-change handling.

### Gaps
- Composition limit (commonly ₹1.5 crore for traders) not verified in this pass. Exact steel and pipe HSN rates not sourced (believed 18%).

## Competitor offerings and complaints

### Takeaway
Cloud apps (myBillBook from ₹3,490/year, Vyapar, BillClap, Gofrugal) cover multi-unit, quotations, credit reminders and e-way bills. Marg's main complaint is poor post-sale support.

### Cited Findings
- myBillBook plans: Plus ₹3,490/year, Pro ₹3,990/year, Pro Max from ₹570/month (e-invoice, unlimited e-way bills, 3 users) — [myBillBook](https://mybillbook.in/s/billing-software-for-hardware-store/)
- Vyapar has a hardware-store page — [Vyapar](https://vyaparapp.in/free/billing-software-for-retail-shop/hardware-stores) (not fetched)
- Marg ERP: Capterra 3.2/5 (54 reviews), support 2.9/5; complaints of slow tickets and no after-sale support; praise for barcode and GST features — [Capterra](https://www.capterra.com/p/151832/Erp-Software-9/); [GetApp](https://www.getapp.com/customer-management-software/a/marg-erp-9/); [Trustpilot](https://au.trustpilot.com/review/margbooks.com); [ConsumerComplaints (2023)](https://www.consumercomplaints.in/marg-compusoft-b111674)

### Inferences
- Positioning against Marg: responsive support plus hardware-native flows (site ledgers, cut length, influencer points).

### Gaps
- BUSY, Tally add-ons and Khatabook hardware features were not examined. No YouTube or Reddit owner complaints were collected.
