# Master item list per trade (Indian small shops), researched 2 Nov 2026

Scope note: about 11 searches and fetches. Vendor help pages for Vyapar, myBillBook, Khatabook, JioMart Partner and DotPe rarely say anything about pre-built catalogues, so many items below are listed as gaps. Secondary sources are labelled as such.

## How do Vyapar, myBillBook, Khatabook, JioMart Partner and DotPe offer ready item catalogues to new shops?

### Takeaway
I found no public documentation of a pre-loaded, trade-specific item library in Vyapar or myBillBook. Both document manual entry and Excel bulk import. The only "pick from suggestions" behaviour I could document is Dukaan's (type-ahead suggestions and shelf-photo upload). Khatabook, DotPe and JioMart Partner gave no verifiable catalogue details.

### Cited Findings
- myBillBook bulk upload is an Excel (.xlsx) template. Item Name, Sales Price and Purchase Price are required. HSN/SAC, GST rate and stock are optional. Each file holds up to 5,000 items, and a matching item name updates the existing item. The help article mentions no pre-built catalogue or business-type library. — [myBillBook KB: bulk add](https://knowledge.mybillbook.in/articles/0441947-how-to-add-items-in-bulk-using-mybillbook)
- myBillBook's standard flow is Items > Inventory > Create Item. — [myBillBook KB: inventory](https://knowledge.mybillbook.in/articles/4381436-how-to-add-and-manage-inventory-in-mybillbook)
- Vyapar guides describe +Add Item (name, unit, sale and purchase price) and Utilities > Import Items from Excel. No preloaded kirana library was found. — [Vyapar general store inventory blog](https://vyaparapp.in/blog/general-store-inventory-management/); [Vyapar inventory video](https://vyaparapp.in/videos/how-to-manage-inventory)
- Dukaan suggests matching products as the merchant types a product name. — [Dukaan help center](https://dukaan.help.center/article/5056-how-do-i-start-a-store-on-dukaan)
- Dukaan's "magic upload" (secondary trade press): the merchant photographs shelf stock, and products are categorised and uploaded with prices. — [FoodTechBiz](https://www.foodtechbiz.com/business-updates/dukaan-simplifies-inventory-management-with-magic-upload)
- JioMart sellers supply titles, images, prices and HSN codes, using per-category bulk templates (all secondary guides). The Kirana Partner programme is an O2O order model with a digital POS. — [thegstco](https://thegstco.com/hi/products/jiomart-seller-onboarding-timeline-requirements-and-process); [registerkaro](https://www.registerkaro.in/guides/how-to-register-as-a-seller-on-jiomart); [7knetwork](https://7knetwork.com/?p=240008); [ipsnews](https://ipsnews.net/business/?p=46585)
- Jio Commerce markets an "AI cataloging" product. — [jiocommerce.io](https://www.jiocommerce.io/ai-for-commerce/ai-cataloging)

### Inferences
- The common Indian pattern I could verify is an Excel template plus type-ahead. A pick-list of a few hundred starter items per trade would set an app apart from these tools, not just match them.
- A 5,000-row import ceiling (myBillBook) is a reasonable benchmark for our import limit.

### Gaps
- Khatabook (MyStore), DotPe and JioMart Partner catalogue sizes and selection UX: no primary pages found.
- Whether Vyapar's "demo items" ship with the app is unconfirmed.

## Sources for grocery master data in India, and licensing limits

### Takeaway
GS1 India DataKart is the authoritative source of brand-supplied product master data (GTIN-keyed), but it is gated: you register, GS1 contacts you, and pricing and reuse terms are not public. Open Food Facts is open (ODbL for data, CC-BY-SA for images) but thin for India, with about 10k products as of Sept 2024. Brand names and logos stay the owners' trademarks.

### Cited Findings
- DataKart is GS1 India's cloud repository of brand-uploaded product master data. Retailers pull it in their own formats. It has been linked to Verified by GS1 since 2019. BigBasket and others use it for listings. — [GS1 India DataKart search summary/pages](https://gs1india.org/datakart/); [GS1 UK article](https://www.gs1uk.org/insights/news/GS1India-building-trust-and-boosting-efficiency-with-verified-product-data)
- Coverage figures conflict: GS1 India says "over 20 million products", while a CII blog says 7 million (likely older; neither is dated). — [GS1 India](https://gs1india.org/datakart/); [CII blog](https://ciiblog.in/product-data-reliability-for-omni-channel-retail/)
- The DataKart retailer page lists no prices or reuse licence. Access is through an enquiry form, and the team reaches out. The page says trademarks and logos belong to their owners. — [DataKart for retailers](https://gs1india.org/datakart/datakart-for-retailers) (fetched Nov 2026; footer © 2026)
- Open Food Facts data is ODbL, images are CC-BY-SA, and share-alike requires sharing back mixed data. — [OFF producers guide](https://world.openfoodfacts.org/producers); [OFF ODbL wiki](https://wiki.openfoodfacts.org/ODBL_License)
- The OFF India database passed 10k products (Sept 2024 forum post). — [OFF forum](https://forum.openfoodfacts.org/t/open-food-facts-india-database-reaches-10k-product-milestone/681)
- Open Products Facts covers non-food items under the same open model. — [openproductsfacts.org](https://openproductsfacts.org/data)

### Inferences
- For a starter list, generic names ("Toor dal 1 kg", "Toilet soap 100 g") avoid trademark and image issues. Brand SKUs can come later from shop-entered data or a DataKart agreement.
- Mixing OFF data into our master list may trigger ODbL share-alike on the derived database. Keep it in a separate layer, or don't use it.
- Do not copy product photos from BigBasket or JioMart. Use icons instead, or shop-taken photos.

### Gaps
- DataKart fees, API terms and whether small software vendors can redistribute its data: not public.
- ONDC does not appear to publish a shared product master (no source found).

## Taxonomy: category trees for grocery, hardware and beauty; starter list size

### Takeaway
ONDC confirms grocery, beauty and personal care, home and kitchen, and electronics as top-level retail categories, but I could not retrieve its official sub-category list. Retailer trees (BigBasket) are the practical reference for grocery.

### Cited Findings
- ONDC covers categories including F&B, grocery, fashion, home and kitchen, electronics, and beauty and personal care (secondary, news). — [indbiz.gov.in](https://indbiz.gov.in/ondcs-touches-50-million-transactions-in-the-past-year)
- Under ONDC, each storefront has one catalogue of catalogue items (secondary dev docs). — [Setu ONDC docs](https://docs.setu.co/commerce/ondc/terminology-and-concepts)
- BigBasket uses grocery headings such as "Edible Oils & Ghee" and "Masalas & Spices" (retailer labels). — [BigBasket](https://www.bigbasket.com/sp/2402656s-foodgrainsoilsma?nc=hb)
- NIC 2008 classes retail of fruit and vegetables, and of bakery, dairy and eggs, as separate groups. — [worldoftaxonomy NIC 4721](https://worldoftaxonomy.com/system/nic_2008/node/4721)

### Inferences (not sourced; for design)
- Two levels is enough for a shop app: category (8 to 15 per trade) and item. Store HSN and the GST rate on each item, because they drive tax.
- Starter list size: the 5,000 import cap suggests full inventories run into the thousands. A starter pick-list of about 150 to 400 generic items per trade seems sensible, so the shop can tick through it in one sitting. This is my judgement, not a sourced benchmark.

### Gaps
- The official ONDC RET-domain category enum (ONDC GitHub / developer portal) was not retrieved.
- No Indian hardware, electrical, paints or building-materials taxonomy source was found.

## Keeping it current: curation, shop suggestions, duplicates, GST changes

### Takeaway
GST 2.0 (effective 22 Sept 2025) moved many staples, e.g. ghee from 12% and toilet soap from 18%, down to 5%. It shows that master rates must be data-driven and re-checked against CBIC notifications. Duplicates are commonly handled by name matching (myBillBook updates the existing item on a name match).

### Cited Findings
- From 22 Sept 2025, the main slabs are 5% and 18%, with a 40% band for luxury and sin goods. Ghee and butter went from 12% to 5%, and soap, shampoo and hair oil from 18% to 5% (secondary sources). — [Tally](https://tallysolutions.com/gst/new-gst-rates-september-2025-business-impact/); [Deccan Herald](https://www.deccanherald.com/amp/story/business%2Feconomy%2Frevised-gst-rates-full-list-of-items-that-will-get-cheaper-or-costlier-3711489); [ClearTax](https://cleartax.in/s/new-vs-old-gst-rates-comparison)
- myBillBook bulk import updates the existing item when names match. — [myBillBook KB](https://knowledge.mybillbook.in/articles/0441947-how-to-add-items-in-bulk-using-mybillbook)

### Inferences
- Key GST on HSN with an effective-from date, rather than a fixed rate per item, so the admin can push a rate change and shops can confirm it.
- Shop-added items become suggestions to an admin queue. Promote them when several shops add the same normalised name (lowercase, units standardised, e.g. "1kg" to "1 kg").
- Keep each shop's copy separate from the master. Updates are offered, not forced, so shop prices are kept.

### Gaps
- No vendor documentation was found on how Vyapar or Khatabook push GST changes into existing items, or on their de-duplication or admin curation workflows.
- An official CBIC notification for the Sept 2025 rates was not fetched.
