# Export/import costing for small Indian furniture makers, and software tools

Note: I ran only a few searches. Most of the sources are third-party tariff sites, vendor pages and blogs. Check every rate against DGFT Appendix 4R/4RE, the CBIC tariff and the drawback schedule, and ICEGATE before building it into the app.

## Export costing (FOB/CIF build-up, LUT, IGST refund, drawback, RoDTEP, ISPM-15, EPCH, clusters)

### Takeaway
The export price build-up for wooden furniture is: ex-works cost, then export packing (wooden crates/pallets must meet ISPM-15), inland freight, CHA and port charges, which gives FOB; adding ocean freight and insurance gives CIF. Exports are zero-rated, either under LUT without paying IGST or with IGST paid and refunded. RoDTEP on chapter 9403 items appears to be small, around 0.7% of FOB.

### Cited Findings
- RoDTEP for 9403 91 00 (furniture parts) is reported at 0.7% of FOB for domestic tariff area exports, and 0.4% under Advance Authorisation, SEZ and EOU. The scheme is said to run to 31 Dec 2026 under Appendix 4R/4RE (Notification 32/2024-25, with later amendments). 9403 60 00 (other wooden furniture) is also reported at 0.7%. These are third-party pages and not verified against DGFT. — [taxclue 94036000](https://www.taxclue.in/hsn-code/94036000); [taxclue 94034000](https://www.taxclue.in/hsn-code/94034000)
- Under GST, an exporter can ship without paying IGST by filing a Letter of Undertaking (LUT) instead of a bond. The refund claim is filed on the GST portal, and a blog says within 2 years of the export date. — [Swipe blog](https://getswipe.in/blog/post/procedures-of-export-under-lut-and-refund-of-igst-in-gst-regime)
- ISPM-15 is mandatory for wood packaging (pallets, crates, dunnage) in international trade. The treatment is methyl bromide fumigation or heat treatment, done by accredited agencies, and customs requires the fumigation certificate at clearance. — [Jawahar Customs (JNCH) notice](https://jawaharcustoms.gov.in/information.aspx?PageID=431); [TaxGuru ISPM-15 instructions](https://taxguru.in/custom-duty/instructions-reiterating-compliance-international-standards-phytosanitary-measures-ispm15-respect-wood-packaging-material-exporters.html)
- Jodhpur is described as India's largest furniture export cluster for solid wood (sheesham, mango, acacia). — [Ximpex export guide](https://ximpex.in/guides/how-to-export-furniture-from-india)
- Jodhpur makers have faced worm-affected mango wood, which is a quality and fumigation risk. — [Ply Reporter](https://plyreporter.com/article/92821/current-issue)
- EPCH publishes export and import guidance columns for handicraft and furniture exporters. — [EPCH Impex column PDF](https://www.epch.in/sites/default/files/ecraftcil/issue82/pdf/7-ImpexColumn.pdf)

### Inferences
- The app needs an export quote sheet: material plus labour plus overhead gives ex-works cost; add export packing, fumigation certificate, inland freight to ICD/port, CHA/port/container loading charges and margin to reach FOB; add ocean freight and insurance to reach CIF. Quotes should be shown in USD/EUR at a chosen exchange rate.
- The quote sheet should track RoDTEP (about 0.7% of FOB) and duty drawback as expected receivables. It should also record LUT validity (one per financial year) and the IGST-refund status for each shipping bill.
- The IEC (from DGFT) and the LUT number should be stored in the shop profile.

### Gaps
- I did not find the duty drawback (AIR) rate for chapter 9403/9401 in CBIC's schedule.
- I found no source for typical CHA fees, container stuffing costs or inland freight rates (Jodhpur ICD to Mundra/Pipavav).
- I did not confirm the EPCH membership fee or the RCMC requirement.
- I found no source on IEC registration details or on the Saharanpur cluster specifically.

## Import costing (landed cost of hardware, fittings, veneer, machines; currency risk)

### Takeaway
Furniture fittings under HS 8302 42 carry about 15% basic customs duty (BCD), plus surcharges and 18% IGST, for a reported total of about 37-40% of CIF. The IGST portion can usually be claimed as input tax credit; BCD and the surcharges cannot.

### Cited Findings
- 8302 42 00 (base-metal fittings suitable for furniture): BCD 15%, AIDC 15% of BCD, SWS 10% of BCD, IGST 18%, for an effective total of about 40.39% of CIF. Third-party data. — [Eximpe 83024200](https://eximpe.com/hsncode-finder/83024200)
- 8302 41 90: BCD 15%, SWS 1.5% (of CIF), IGST 18%, total 37.47%. This leaves out AIDC, so it conflicts with Eximpe's figure. — [Treayo 83024190](https://treayo.com/en/hs/india/83024190)
- Older pages show 2017 rates (BCD 10%, IGST 28%), which are out of date. — [Eximguru 83023090](https://eximguru.com/indian-customs-duty/83023090-other.aspx)
- Guidance on importing furniture and home decor covers fumigation, BIS and duty. — [Eximpe blog](https://eximpe.com/blog/b2b/importing-furniture-home-decor-into-india-fumigation-bis-duty)

### Inferences
- The landed cost formula would be: assessable value = CIF (FOB + freight + 1.125% insurance if actual is unknown, a customs rule) × exchange rate. Then BCD on that value, SWS 10% of BCD, IGST on (value + BCD + SWS), then clearing/CHA charges and inland transport. The 1.125% figure comes from customs valuation rules and was not confirmed in this research. The non-creditable part (BCD + SWS + clearing + freight) should be spread across the item cost.
- For currency risk, the app should record the exchange rate at the PO date, at the bill of entry and at payment, and show the gain or loss.

### Gaps
- I did not find verified current rates for veneer (4408), woodworking machines (8465) or adhesives.
- I did not find the official CBIC/ICEGATE rates for 2025-26 budget changes.

## Software (Vyapar, myBillBook, Tally, Zoho Inventory, Marg, furniture ERPs)

### Takeaway
TallyPrime has the deepest features: multi-level BOM, job costing and job work. Vyapar offers basic BOM and job work challans. Zoho Inventory's BOM is assembly-level only and its multi-currency landed costing is restricted. Furniture makers who need production orders and WIP move to Odoo or ERPNext.

### Cited Findings
- TallyPrime lists multi-level BOM, job costing, and job work material issue and receipt. — [Tally manufacturing](https://tallysolutions.com/accounting-software/manufacturing-accounting-software); [Tally small manufacturers](https://tallysolutions.com/accounting/tallyprime-small-manufacturers-gst-production-payroll/)
- Vyapar offers job-work-out challans and BOM references on POs and invoices. — [Vyapar manufacturing ERP](https://vyaparapp.in/manufacturing/erp)
- A comparison article says Vyapar lacks advanced inventory features and that Tally suits inventory-heavy businesses. — [TallyAtCloud comparison](https://www.tallyatcloud.com/articles/tally-vs-vyapar-which-accounting-software-is-better-for-indian-businesses-detailed-comparison-guide)
- Zoho's knowledge base says it does not support manufacturing modules (this page may be dated). A third party describes Zoho Inventory's BOM as suited to assembly rather than complex manufacturing, and points to Zoho Manufacturing for multi-stage production. — [Zoho KB](https://www.zoho.com/om/inventory/kb/general-overview/zom-manufacturing-support.html); [Aaxonix](https://aaxonix.com/resources/glossary/bill-of-materials-bom-zoho-inventory/)
- In Zoho, item prices are stored in base currency. Users complain that one bill must use one currency, which blocks landed-cost entry when freight is paid in a different currency (e.g. a CNY PO with USD freight). — [Zoho KB currency](https://www.zoho.com/inventory/kb/items/item-price-currency.html); [Zoho community](https://help.zoho.com/portal/en/community/zoho-inventory/?page=2)
- Odoo Manufacturing covers BOMs, work centres, planning and subcontracting. — [Infintor](https://www.infintor.com/odoo-vs-tally-which-erp-is-best-for-your-business/)
- A custom kids' furniture maker has run ERPNext for 12 years. — [Frappe story](https://frappe.io/stories/Eudora%20Enterprises)

### Inferences
- There is a gap in the market for a mobile-first app for small workshops. It would combine a simple per-product BOM (wood in cft, ply, hardware, polish, labour), a production order and WIP stage tracker (cutting, carving, assembly, polish, packing), job work challans to outside carvers and polishers, an export quote (FOB/CIF) builder, and import landed-cost entry in multiple currencies.

### Gaps
- I did not verify myBillBook's or Marg's BOM, manufacturing or multi-currency features.
- I found no furniture-specific Indian ERP vendor, and no reviews or complaints from furniture users specifically.
