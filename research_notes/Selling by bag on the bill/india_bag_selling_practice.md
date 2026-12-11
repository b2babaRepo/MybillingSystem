# Selling by bag (bori/katta) vs loose at Indian kirana/wholesale counters, and how billing software models it

## Counter practice: bag rate vs loose, mixed lines, tare, naming

### Takeaway
Bulk packs are priced lower per kg than small or loose quantities, and mandi practice treats the empty-bag weight (tare, "bardana") as a separate, legally defined deduction that people often dispute. I found no authoritative written source describing kirana counter conventions such as "2 bags + 5 kg" lines or bag-vs-khula rate cards. Those remain domain knowledge.

### Cited Findings
- B2B listings show the per-kg price falling as pack size grows. Rajdhani Maida costs Rs 35.4/kg in a 10 kg pack and Rs 65.1/kg in a 1 kg pack (Indore). The pattern is not strictly monotonic: 30 kg chakki atta is Rs 38.01/kg against Rs 35.2/kg for the 10 kg pack. Prices vary by city (Delhi 30 kg: Rs 36.2/kg) — [Hyperpure Indore](https://www.hyperpure.com/ind/indore/atta-maida-sooji); [Hyperpure Delhi](https://www.hyperpure.com/ind/delhi/atta-maida-sooji)
- Online retail sells "loose" staples per 1 kg: loose wheat atta at Rs 35/kg and sugar at Rs 43/kg — [BigBasket loose](https://www.bigbasket.com/pb/loose/)
- Punjab Market Committee bye-laws define tare as "the exact weight of the gunny bag or packing material used". Weight adjustment after a test weighment applies to spot transactions — [Indian Kanoon, Punjab bye-laws](https://future.indiankanoon.org/doc/113173306/)
- The state market board sets standards for the net weight of produce filled in a bag, half bag or "palli" — [Indian Kanoon](https://future.indiankanoon.org/doc/159433315/)
- Tare disputes are common:
  - In Karnal, a new empty katta of 580 g was used as the reference weight.
  - In Muktsar, empty 30 kg bags were allegedly recorded at about 200 g against an actual weight of about 90 g.
  - In Sirsa, scales allegedly inflated paddy bag weights by 300–500 g.
  — [Tribune Muktsar](https://www.tribuneindia.com/news/punjab/commission-agent-in-dock-for-cheating-wheat-farmers-in-muktsar/amp); [Tribune Sirsa explainer](https://www.tribuneindia.com/news/haryana/explainer-why-disputes-over-weighing-sparked-tension-in-sirsas-grain-market); [Yugmarg](https://www.yugmarg.com/news/927-farmers-allege-discrepancies-in-paddy-weighing.aspx)
- Tally's own example states that "1 Bag = 50 Kg" is usual but that a bag "may not always" weigh 50 kg, so bag weight varies in practice — [Tally help: Units of measurement](https://help.tallysolutions.com/units-of-measurement/)

### Inferences
- A bill line needs two prices: a bag rate, usually lower per kg, and a loose (khula) kg rate. It should not derive one from the other.
- Tare matters mostly on the buying side (mandi/farmer purchases, gross minus bardana). For retail sale of sealed bags, the bag is sold as a counted unit.
- Mixed lines (2 bags + 5 kg) can be modelled as two lines, or as one line in the compound form Tally uses.

### Gaps
- I found no written source on bulk-buyer quantity discounts, credit (udhaar) customers buying by bag, or regional usage of "katta" vs "bori". Common usage: katta = woven PP sack, bori = jute/gunny sack. This is not sourced.
- I found no published rounding conventions for electronic counter scales.

## Software models (Tally, Vyapar, Marg, Busy, myBillBook, Zoho, others)

### Takeaway
Every major Indian tool uses a base unit plus an alternate/secondary unit with a conversion factor. Tally separates fixed compound units from variable "alternate units". Marg supports unit-wise rates at billing. Stock is generally held in the base unit.

### Cited Findings
- **Tally Prime, compound vs alternate units.** Compound units are for constant conversions. For a bag that does not always weigh 50 kg, Tally recommends the alternate unit. Setup: F12 > Use Alternate Units = Yes, then enter the conversion. Up to 4 decimals. The alternate unit cannot be altered once set — [Tally help](https://help.tallysolutions.com/units-of-measurement/); [Tally: manage stock item](https://help.tallysolutions.com/tally-prime/inventory/manage-stock-item-tally/)
- **Tally third-party TDL add-on.** Vendors sell an add-on to override fixed unit conversions per transaction. This shows demand for per-bill actual bag weight — [IndiaMART listing](https://m.indiamart.com/proddetail/override-fixed-unit-conversisons-tdl-in-tally-prime-2850209817112.html)
- **Vyapar.** You choose a base unit and a secondary unit and can enter a conversion rate between them. I found no bag-specific example — [Vyapar video](https://vyaparapp.in/videos/how-to-add-inventory-units)
- **Marg ERP.** Users "can sell the products in different units and at different rates" and specify which unit's rate a line is billed in. The sale bill can prompt for unit-wise rates. A unit-pick window (kg/qtl/bag) appears during billing and can be disabled. Single-unit vs multi-unit rate selection is set in the Control Room — [Marg Care 53275](https://care.margcompusoft.com/margerp/inventory/53275/1/how-to-enable-unit-wise-rate-window-while-billing-in-marg-software); [Marg Care 51381](https://care.margcompusoft.com/margerp/inventory/51381/1/At-the-time-of-multi); [Marg Care 169798](https://care.margcompusoft.com/margerp/inventory/169798/1/How-to-set-the-rate)
- **Marg Books.** A setting picks the item rate at billing time according to the unit chosen — [Marg Books 177679](https://care.margcompusoft.com/marg-book/controlsetup/177679/9/how-to-configure-multi-unit-setup-in-marg-books)
- **Busy.** The item master holds the main unit, the alternate unit and a conversion factor. A third "packaging unit" is optional. Vouchers accept quantity in the main, alternate or packaging unit. An alternate-unit price shows as zero if the conversion factor is wrong. The alternate unit is locked once the item is used — [Busy multi-unit](https://busy.in/accounting-software/multiple-unit-inventory-management/); [Busy FAQ](https://busy.in/faqs/how-do-you-account-for-inventory-items-with-different-units-of-measurement-in-voucher-entries-answerid-41917/)
- **myBillBook.** "+ Alternate Unit" sets a ratio (example: 1 Box = 10 Pieces). The primary unit is locked after first use. An optional "Show Alternate Unit on Invoice" setting prints the conversion in the description, e.g. "Rice – 5 Kg (5,000 Grams)" — [myBillBook units](https://knowledge.mybillbook.in/articles/5396207-how-to-add-or-edit-units-of-an-item-in); [myBillBook alt unit on invoice](https://knowledge.mybillbook.in/articles/4853400-how-to-show-alternate-units-on-invoices)
- **Refrens.** Example: 1 Bag = 25 KG with kg as the base unit. A Rs 150/kg rate converts to Rs 300 per bag, which is a pure conversion example. Stock is always deducted in the base unit — [Refrens help](https://help.refrens.com/en/article/how-to-manage-units-of-measurement-conversion-a78fnp/)
- **Logic ERP.** A "Rate Per" setting lets a rate be quoted per kg while the line is entered in bags (example: a 10 kg bag) — [Logic ERP Rate Per](https://kb.logicerp.com/logic-erp-learning-hub-tutorials-and-best-practices/setups/configurations/sale-voucher-configuration/other-settings-2/rate-per)
- **Zoho Inventory.** Has unit conversion settings, but community threads show users struggling with buy-in-one-unit, sell-in-another workflows — [Zoho unit conversion](https://www.zoho.com/us/inventory/help/settings/unit-conversion.html); [Zoho community](https://help.zoho.com/portal/en/community/topic/unit-of-conversion-unit-measurements-has-anyone-successfully-figured-this-out?page=4)
- **Odoo.** Example: 1 Bag = 25 kg. Units must belong to the same category (weight) — [Odoo forum](https://www.odoo.com/hi_IN/forum/help-1/2-units-of-mesure-per-product-271835)

### Inferences
- The industry pattern is:
  - base unit KG for stock;
  - a BAG alternate unit with an editable conversion;
  - a per-unit selling price, so the bag rate is set independently, not as kg rate × 50;
  - a unit picker on the bill line.
- The most common complaints are locked conversions and mismatched rates. That argues for:
  - allowing per-line actual bag weight;
  - treating the bag price as a separate field.
- Stock display such as "12 bags 20 kg" corresponds to Tally's compound-style display. I did not verify this in other products.

### Gaps
- I could not read the body of Tally's "Using Alternate Units in Invoice" page (the fetch returned only navigation). Exact invoice-line behaviour is unverified.
- I found no docs for GoFrugal, Swipe or Khatabook on bag units.
- Vyapar's exact rate handling per secondary unit is unconfirmed.

## GST UQC and invoicing

### Takeaway
BAG and KGS are both valid GST UQCs. A GST invoice and the HSN summary must carry quantity plus a UQC from the official list, with OTH as the fallback.

### Cited Findings
- BAG (Bags) and KGS (Kilograms) appear on the GST UQC list. 1 kg of wheat is shown as "1 KGS" — [Tally UQC list](https://tallysolutions.com/gst/uqc-unit-quantity-code-under-gst/); [ClearTax UQC](https://cleartax.in/s/gst-unit-quantity-code-uqc)
- GST invoices must contain quantity and UQC (per Section 31). The portal accepts only codes from the list, and OTH is used for others — [Masters India](https://www.mastersindia.co/blog/unique-quantity-code/); [Quicko](https://learn.quicko.com/unit-quantity-codes-uqc-gst)
- Sources disagree on whether the list derives from customs codes — [LegalWiz](https://www.legalwiz.in/blog/unique-quantity-code-list-and-common-mistakes) vs [Quicko](https://learn.quicko.com/list-of-unit-quantity-codes-uqc-gst)

### Inferences
- A single bill containing both bag and kg lines for the same HSN produces mixed UQCs. Many filers convert everything to KGS for the HSN summary so totals add up. This is a recommendation and is not sourced.

### Gaps
- I found no official guidance on whether the HSN summary must use one UQC per HSN.

## Legal metrology: loose vs packaged, bags over 25 kg

### Takeaway
The Packaged Commodities Rules 2011 (Rule 3) historically exclude packages over 25 kg/25 L, so large bags generally need no MRP or retail-pack declarations. A 2024 proposal sought to extend the rules to retail bags. Sources conflict on the agri-produce over-50 kg carve-out. Loose goods weighed at the counter are not "pre-packaged".

### Cited Findings
- Rule 3 excludes packages above 25 kg/25 L. One source says the agricultural farm produce over-50 kg exclusion was omitted by GSR 629(E) of 23.6.2017. A consolidated text "amended upto Feb 13, 2026" still lists it. This conflict is unresolved — [Khaitan consolidated rules](https://www.khaitanco.com/sites/default/files/2026-03/Legal%20Metrology%20%28Packaged%20Commodities%29%20Rules%202011.pdf); [Consumer Affairs updated rules](https://consumeraffairs.nic.in/organisation-and-units/division/legal-metrology/updated-package-commodity-rule)
- In 2024, the Department of Consumer Affairs proposed amending Rule 3 so the rules apply to commodities sold in retail bags, excluding industrial or institutional buyers. The comment deadline was extended to 30.08.2024. I found no evidence that it was finalised — [Consumer Affairs notice, Aug 2024](https://consumeraffairs.nic.in/sites/default/files/02-Aug-2024.pdf); [TaxGuru](https://taxguru.in/corporate-law/public-comments-solicited-proposal-amend-rule-3-legal-metrology-packaged-commoditiesrules2011.html)
- **GST link.** Since July 2022, GST on "pre-packaged and labelled" food grains/atta ties to the Legal Metrology definition. Packs over 25 kg fall outside it, so the 5% GST on pre-packed goods did not apply to over-25 kg bags under the 2022 FAQs — [VATupdate 2022 taxability](https://www.vatupdate.com/wp-content/uploads/2022/07/2022-07-17-Taxability.pdf)

### Inferences
- The app could flag items as "pre-packaged/labelled" vs loose/large-bag for GST rate purposes. A 25 kg bag (at or below 25 kg) can attract a different GST rate than a 26–50 kg bag of the same grain under the 2022 regime. GST rates were later rationalised, so current rates need checking.

### Gaps
- I did not check the post-2025 GST rate rationalisation for staples.
- I found no source on counter weighing-scale rules, such as verification stamps or class III scales for loose sale.
