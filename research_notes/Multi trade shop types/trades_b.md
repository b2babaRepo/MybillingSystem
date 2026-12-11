# Multi-trade shop needs: building materials, paints, toys, clothes (researched 2 Nov 2026)

Note: Short research pass (7 searches, snippets only, no full page fetches). Vendor pages are marketing claims. Rates marked [UNVERIFIED] came from memory or from a single secondary source, so check them against CBIC notifications before coding them in.

## Building materials and paints: credit, site khata, challans, tinting, painter commission, e-way bills

### Takeaway
GST 2.0 (in force from 22 Sep 2025) cut cement and paints from 28% to 18%. Vendors (Vyapar, Marg) cover the basics: variants by shade and size, godowns, delivery challans and e-invoices. I found no vendor that documents a site-wise khata for contractors or painter commission tracking, so either could set Grocery Khata apart.

### Cited Findings
- GST 2.0 rates took effect 22 Sep 2025 — [EY alert](https://www.ey.com/content/dam/ey-unified-site/ey-com/en-in/alerts-hub/2025/09/gst-council-announces-major-rate-rationalization-and-trade-facilitation-measures.pdf)
- Cement went from 28% to 18% — [Zoho comparison table](https://help.zoho.com/portal/ja/community/topic/gst-2-0-is-here-stay-compliant-with-zoho-books-17-9-2025?page=41), [myBillBook (secondary)](https://mybillbook.in/blog/gst-rates/)
- Paints went from 28% to 18% — [Vyapar blog (secondary)](https://vyaparapp.in/blog/gst-rates-in-india-2025-updated-list-of-tax-rates/), [CA Sahuja (secondary)](https://www.casahuja.com/2025/09/gst-rates-restructured-from-22nd-sept.html)
- Vyapar (vendor claims) offers paint stock by type, colour and size; multiple godowns; barcode/QR scanning; GST invoices and e-invoicing; payment reminders by WhatsApp and SMS; Windows and Android apps; free Android app with a paid annual plan; 15-day trial — [Vyapar hardware page](https://vyaparapp.in/free/billing-software-for-retail-shop/hardware-stores), [Vyapar Kerala page](https://vyaparapp.in/free/billing-software-kerala)
- Marg ERP 9+ "Hardware & Paint" edition (aggregator listing) offers billing, multiple discount schemes, multi-store, delivery challans, GST returns, e-invoices, barcode labels and reorder alerts. No site or project challan feature was found — [SoftwareSuggest](https://www.softwaresuggest.com/marg-hardware-and-paint), [SoftwareAdvice](https://www.softwareadvice.com/erp/marg-erp-9-plus-profile)
- Tinting works like this: the customer brings a shade code to an Asian Paints Colour World dealer, who tints a base can in the shop. Dealers can also store a custom shade formula in the tinting machine — [Asian Paints FAQ](https://www.asianpaints.com/content/ap/eg/en/home/resources/tools/faqs.html), [Asian Paints UAE FAQ](https://beta.asianpaints.com/content/ap/uae/en/home/resources/tools/faqs/general.html)
- Painter token scheme: the painter redeems token value at the dealer's store, and Asian Paints "has no role to play" in the dealer–painter transaction. The scheme also covers bulk packs — [Asian Paints token scheme T&C](https://www.asianpaints.com/campaign/token-scheme/terms-and-conditions.html)
- Two blog posts on the same site give different names for Asian Paints' contractor and dealer loyalty programmes ("Colour Academy & Contractor Loyalty" vs "Color Next") — [almonds.ai (secondary, conflicting)](https://almonds.ai/tag/painter-loyalty-program/)

### Inferences
- **Must-haves for building materials:** a contractor account with sub-ledgers for each site or project; delivery challans that later convert to an invoice; vehicle and driver details on the challan; e-way bill fields; part payments and running credit; and selling in multiple units (bag, tonne, kg, piece, sq ft, running ft, brass for sand, cft).
- **Must-haves for paints:** items with base, shade code, pack size (200 ml, 1 L, 4 L, 10 L, 20 L) and tint-charge line; a painter or contractor tagged on each bill so the shop can calculate commission or tokens; and a payable ledger for each painter.
- Credit for contractors is usually long-running and settled by site or project. Customers are contractors, masons, painters, homeowners and builders.
- **HSN codes [UNVERIFIED, from memory]:** cement 2523; TMT/steel bars 7214; tiles 6907; sanitaryware 6910; PVC pipes 3917; paints 3208/3209; putty 3214; sand 2505 (sand and bricks may carry different rates); bricks 6901/6904.
- **Starter items:** OPC/PPC cement 50 kg bag; TMT bar 8/10/12 mm (kg); river sand/M-sand (brass/cft); 20 mm aggregate; red brick / fly-ash brick; binding wire; PVC pipe 1"; CPVC fittings; vitrified tile 2x2; wall putty 40 kg; primer 20 L; interior emulsion 4/10/20 L; exterior emulsion; enamel 1 L; distemper; thinner; waterproofing (e.g. 1 L/5 L); brush 4"; roller 9"; sandpaper.

### Gaps
- I did not verify the e-way bill threshold. The common figure is a consignment value of Rs 50,000 [UNVERIFIED], and some states set different thresholds for intra-state movement.
- I did not check rates for sand, bricks, tiles, steel or pipes after GST 2.0.
- I found no vendor documentation for site-wise khata or painter commission in Vyapar, myBillBook or Marg. Their absence from the search results does not prove the features are missing.
- I found no current point values for paint-brand painter programmes.

## Toys: MRP, BIS/ISI marking, seasonal demand, age groups

### Takeaway
Under the Toys (Quality Control) Order 2020, toys for children under 14 must meet the IS 9873 series of standards and carry the ISI mark under a BIS licence. Many toys moved to 5% GST from 22 Sep 2025. The app should store MRP, age group, the ISI/BIS licence (CM/L) number and the brand for each item.

### Cited Findings
- The QCO 2020 covers toys for children under 14. Toys must conform to 7 Indian Standards and carry the ISI mark under a BIS licence, and imported toys need BIS certification too — [Intertek bulletin](https://www.intertek.com/consumer/insight-bulletins/toy-order-2020-approved-india), [India Briefing (secondary)](https://www.india-briefing.com/news/bis-toy-certification-india-manufacturers-importers-guide-44957.html)
- The marking should show the model/type, the BIS CM/L licence number and the ISI mark, durably on the toy or its packaging, plus the manufacturer's name or trademark — [AgileRegulatory (secondary)](https://www.agileregulatory.com/blogs/bis-safety-requirements-for-toys-is-9873-part-1-2019)
- Sources give conflicting effective dates (1 Sep 2020, 1 Jan 2021, 1 Sep 2021) — [STC](https://www.stc.group/en/media/detail/1214), [iPleaders](https://blog.ipleaders.in/need-know-bis-compliance-toy-manufacturer/)
- In BIS circulars (2024), a first marking nonconformity counts as non-critical — [BIS circular](https://services.bis.gov.in/tmp/Circular_pjBV_2024-05-10.pdf)
- Wooden, metal and textile dolls and toys went from 12% to 5% — [Zoho table](https://help.zoho.com/portal/ja/community/topic/gst-2-0-is-here-stay-compliant-with-zoho-books-17-9-2025?page=41), [myBillBook (secondary)](https://mybillbook.in/blog/gst-rates/)

### Inferences
- **Must-haves:** MRP on the item, and a check that the selling price is not above MRP; age-band tag (0-2, 3-5, 6-8, 9-12, 12+); ISI/CM/L number field; barcode billing; brand and category; seasonal stock alerts.
- **Demand peaks:** Diwali, Christmas, birthdays, summer vacation, and festival items (Holi pichkari, Janmashtami). This comes from general knowledge, not a cited source.
- **HSN [UNVERIFIED]:** 9503 for toys; 9504 for games such as cards and board games (rate may differ); 9505 for festive articles.
- Whether plastic and electronic toys under 9503 are also 5% after GST 2.0 is not confirmed here [UNVERIFIED].
- **Starter items:** soft toy/teddy; doll; toy car (pull-back); remote-control car; building blocks; puzzle; board game (Ludo/snakes and ladders); playing cards; rattle; stacking rings; kitchen set; doctor set; water gun; balloon pack; cricket bat (kids); battery cells.

### Gaps
- I could not read the official gazette text for the QCO date or its amendments.
- I did not confirm the post-GST 2.0 rates for plastic and electronic toys under 9503 or for games under 9504.
- I found no cited data on seasonality for small toy shops.

## Clothes (garments and textiles): variants, barcodes, returns, Rs 2,500 GST threshold, alteration

### Takeaway
Since 22 Sep 2025, garments in Chapters 61 and 62 are taxed at 5% if the sale value is up to Rs 2,500 per piece and 18% above that. The test uses the sale value, not MRP. The app must therefore pick the rate for each line from the price after discount. Variants (size × colour), barcode labels and exchange handling are the core features; myBillBook's support for variants is unclear.

### Cited Findings
- Notification 9/2025-CT(Rate), dated 17 Sep 2025 and effective 22 Sep 2025, sets 5% for Ch 61/62 garments up to Rs 2,500 per piece and 18% above. The test is per piece on sale value — [Accountune (secondary)](https://accountune.com/hsn-code-readymade-garments), [Texprocil circular](https://texprocil.org/circular/1760162881-Eserve-158_of_2025.pdf), [EY](https://www.ey.com/content/dam/ey-unified-site/ey-com/en-in/alerts-hub/2025/09/gst-council-announces-major-rate-rationalization-and-trade-facilitation-measures.pdf)
- Before GST 2.0, the split was 5% for garments up to Rs 1,000 and 12% above. One table shows 12% for the upper slab, which conflicts with the 18% given by other sources — [MS Associates (conflicting)](https://www.msassociates.pro/gst/gst-apparel.php)
- Notification 9/2025 was later amended by Notification 19/2025-CT(Rate) dated 31 Dec 2025. Its current text was verified only up to 30 Apr 2026 — [TaxClue HSN 6109 (secondary)](https://taxclue.in/hsn-code/6109)
- myBillBook (vendor claims) offers tracking by size S–XXL, colour, style and brand; barcode scanners; thermal printers; and "exchange handling" — [myBillBook garment page](https://mybillbook.in/s/garment-shop-billing-software/)
- A myBillBook user feature request asks for native size/colour variants instead of a separate item for each variant. This suggests a gap, but the request may be out of date — [myBillBook Featurebase](https://mybillbook.featurebase.app/p/feature-request-add-product-variants-size-and-color-while-creating)
- BUSY and GoFrugal advertise variant-wise stock for boutiques and garment shops — [BUSY boutique](https://busy.in/accounting-software/retail-shop/boutique/), [GoFrugal](https://cdn-origin.gofrugal.com/retail/apparel-pos/garments-software.html)

### Inferences
- **Must-haves:**
  - item matrix (size × colour), with one barcode per variant and label printing
  - the GST rate chosen automatically for each line from the post-discount price per piece. A discount can push a Rs 2,700 shirt below Rs 2,500, which moves it to 5%.
  - exchanges as a return and resale with a credit note (the repo already has credit notes)
  - an alteration charge line, possibly a service at 18% [UNVERIFIED], with a ready date
  - fabric sold by metre with decimal quantities
  - season or end-of-season discounts
- **Customers:** walk-in families; credit to known regulars and some wholesale or reseller customers. For festival and wedding buying, customers often pay in instalments.
- **HSN [UNVERIFIED]:** knitted garments Ch 61 (6109 T-shirts, 6104 women's suits); woven Ch 62 (6203 men's trousers, 6205 shirts, 6204 women's); sarees 5007/5208/5407 by fibre; cotton fabric 5208; synthetic fabric 5407. Fabrics are generally 5% [UNVERIFIED after GST 2.0].
- **Starter items:** men's shirt; trousers; jeans; T-shirt; kurta; ladies' kurti; salwar suit set; saree (cotton/silk); leggings; kids' frock; kids' set; innerwear (vest/brief); nightwear; dupatta; cotton fabric (metre); shirting (metre); suiting (metre); towel; bedsheet; blouse piece.

### Gaps
- I did not see the full text of the Dec 2025 amendment (19/2025) or any later one, so I could not verify the current rates beyond Apr 2026.
- I did not confirm fabric and made-up article rates (bedsheets, towels in Ch 63) after GST 2.0.
- I did not confirm the GST rate for alteration services.
- I could not determine whether Vyapar or myBillBook offer native variant matrices or exchange workflows beyond their marketing copy.
