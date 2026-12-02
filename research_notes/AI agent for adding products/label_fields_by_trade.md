# Label and supplier-bill fields by trade (India, 2026): what an AI must extract to create a correct product record

Scope note: research done 2 Dec 2026 with web search only. Direct page fetches failed for cdsco.gov.in and invoicedataextraction.com (session network does not allow those hosts), so CDSCO findings come from search-result summaries of CDSCO PDFs, not from reading them in full. Many GST rate facts come from secondary sites (Tally, ClearTax, Business Today, Taxguru) plus one PIB document; the CBIC notification text itself was not read. Items marked "(background, unverified)" are from general trade knowledge and should be checked before use.

## 1. Medical / pharmacy: what the strip/carton and the distributor bill show

### Takeaway
A medicine record needs brand, salt composition and strength, dosage form, pack (e.g. 10 tablets per strip, 10 strips per box), manufacturer, batch, mfg/expiry, MRP, schedule marking, HSN and GST rate (5% for most medicines since 22 Sep 2025, nil for a listed set of life-saving drugs). Batch, expiry, MRP and GST must be confirmed per purchase, never guessed; the same product name arrives with a new batch/expiry/MRP on every bill.

### Cited Findings
- Label (Rule 97, Drugs and Cosmetics Rules 1945): Schedule H drugs carry an "Rx" symbol at top-left and the warning "Schedule H drug - Warning: To be sold by retail on the prescription of a Registered Medical Practitioner only"; Schedule H1 drugs have Rx in red and a red-bordered boxed warning ("It is dangerous to take this preparation except in accordance with the medical advice"); Schedule X drugs carry "XRx" in red at top-left; narcotic drugs carry "NRx". Sources are secondary and disagree on whether Schedule G gets an Rx symbol or only a boxed warning — [GKToday](https://www.gktoday.in/schedule-h-schedule-x-and-schedule-h1-drugs/); [Medindia](https://medindia.net/amp/patientinfo/drugs-and-cosmetics-rules-schedule-h-schedule-h1-drugs.htm); [Wikipedia: Schedule H](https://en.wikipedia.org/wiki/Schedule_H); [Medical Dialogues on stricter labelling](https://business.medicaldialogues.in/labelling-norms-for-high-risk-medicines-made-stringent-check-out-details)
- QR/barcode rule: notification G.S.R. 823(E) dated 17 Nov 2022 amended the Drugs Rules so the top 300 brands listed in Schedule H2 must print a barcode/QR code on the primary pack label (or secondary label if space is inadequate), in force from 1 Aug 2023; purpose is authentication by scanning — [CDSCO QR FAQ (via search)](https://cdsco.gov.in/opencms/resources/UploadCDSCOWeb/2018/UploadPublic_NoticesFiles/Final%20FAQs%20on%20QR%20code%2021.07.2023.pdf); [Rajya Sabha answer, Feb 2025](https://rsdebate.nic.in/bitstream/123456789/757711/1/PQ_267_04022025_U185_p189_p189.pdf); [CDSCO spurious drug guidance](https://cdsco.gov.in/opencms/export/sites/CDSCO_WEB/Pdf-documents/Guidance-for-Identification-and-Verification-of-Spurious-Drugs.pdf)
- The QR data elements (per the 2022 rule) are reported as nine items, including unique product identification code, proper/generic name, brand name, manufacturer name and address, batch number, date of manufacture, expiry date, and manufacturing licence number — [Onmanorama UPSC explainer, Jun 2026](https://www.onmanorama.com/upsc/current-affairs/2026/06/26/qr-codes-now-mandatory-for-vaccines-cancer-drugs.html) (exact list not verified against the gazette)
- Expansion in 2026: a June 2026 notification extends Schedule H2 QR to vaccines, anti-cancer drugs, narcotic and psychotropic drugs (reported effective 1 July 2026) and antimicrobials (from 1 July 2028) — [The Print](https://theprint.in/health/qr-codes-now-mandatory-on-vaccines-anti-cancer-drugs-as-govt-hopes-to-curb-fake-pharma-market/2969973/); [Daily Pioneer](https://dailypioneer.com/india/qr-codes-made-mandatory-on-vaccines-antimicrobials-cancer-and-narcotic-drugs-to-curb-counterfeits); [BioSpectrum](https://www.biospectrumindia.com/public/news/22/28027/health-ministry-extends-qr-code-based-drug-product-identification-framework.html) (news sources; check gazette for dates)
- GST: medicines moved from 12% to 5% effective 22 Sep 2025; a list of life-saving drugs became nil-rated (EY says 36, GoodReturns says 33 — conflicting) — [EY alert](https://www.ey.com/content/dam/ey-unified-site/ey-com/en-in/alerts-hub/2025/09/gst-reduction-on-medicines-and-medical-devices-for-affordable-healthcare.pdf); [GoodReturns](https://www.goodreturns.in/news/new-gst-rates-cut-costs-on-medicines-healthcare-products-from-sept-22-insurance-premiums-at-0-1454267.html); [PIB factsheet](https://pib.gov.in/FactsheetDetails.aspx?Id=149272)
- Not every HSN 3004 product is automatically 5%; taxable rates are in Notification 9/2025-CT(Rate) and exemptions in 10/2025-CT(Rate) (secondary source) — [GimBooks HSN 3004 sheet](https://www.gimbooks.com/blog/content/files/2026/10/medicine-hsn-3004-gst-rate-reference-sheet-pdf-2026.pdf)
- Finance Ministry said old stock did not need relabelling after the GST cut; government asked pharma to revise MRPs — [Business Standard](https://www.business-standard.com/economy/news/gst-2-finance-ministry-no-relabel-medicines-stock-125091601334_1.html); [NewsBytes](https://www.newsbytesapp.com/news/business/government-orders-pharma-to-cut-mrps-after-gst-rate-revision/story)
- Distributor bill: shows PTR (price to retailer); PTS (price to stockist) appears on manufacturer-to-distributor invoice and is usually not seen by the chemist; free-quantity/scheme column carries units like the "+1" in 10+1; pharma invoices carry batch, mfg and expiry dates, pack/strip, free qty, PTR, MRP, GST %, HSN — [Petpooja chemist bill guide](https://blog.petpooja.com/finance-compliance/pharmacy-billing-software-what-chemist-bill-carry/); [Petpooja pharmacy template](https://blog.petpooja.com/templates-checklist/pharmacy-medical-store-billing-template/); search summary of [invoicedataextraction.com](https://invoicedataextraction.com/blog/india-pharma-distributor-invoice-batch-expiry-extraction) (page could not be fetched)
- Distributor margin example: a Jan Aushadhi (PMBI) tender sets distributor margin at 10% of PTR; tenders require batch and expiry on the invoice to match physical stock — [PMBI EOI](https://www.pmbi.co.in/old-tender/EOI_DISTRIBUTOR_030417.pdf); [IISc tender](https://iisc.ac.in/wp-content/uploads/2024/06/IIScallopathicmedicinetenderdoc.pdf)
- Retail records (Rule 65 summary by a vendor): chemist's name, address, drug licence number, bill serial, drug and quantity; for Schedule H-type drugs also manufacturer, batch and expiry; purchase records should carry the supplier's licence number and batch — [Petpooja](https://blog.petpooja.com/finance-compliance/pharmacy-billing-software-what-chemist-bill-carry/)

### Inferences
- Field checklist for the AI (medicine):
  - Item master (stable): brand name; generic/salt composition with strength per unit (e.g. "Paracetamol 650 mg"); dosage form (tablet, capsule, syrup, injection, cream, drops); pack description (e.g. "10 tablets/strip"; box "10x10"); manufacturer/marketer; schedule (H, H1, X, G, OTC/none); Rx flag; HSN (3004 for packaged doses; 3003 for not-in-dose bulk); GST rate; QR/barcode present.
  - Batch record (per purchase line): batch no; mfg date; expiry date (month/year); MRP (per pack); PTR; qty; free qty; scheme text; discount %; supplier name, GSTIN, drug licence nos (often two: Form 20B/21B style numbers — background, unverified).
- Units: record three levels — loose unit (tablet), strip (sale unit), box (purchase unit) — with conversion factors. A "10x10" bill line means 10 strips of 10; a "1x15" line means one strip of 15. Bill quantity is usually in strips or boxes; MRP on the bill is usually per strip/pack, not per tablet. Loose-tablet price = strip MRP / units per strip. This is the commonest source of 10x price errors.
- Free qty must be stored separately (cost per unit = amount / (qty + free)); PTR is purchase cost, never the selling price.
- Typical AI errors: confusing brand variants (e.g. "650" vs "500", "SR/XR/CR/MR", "Forte", "Plus/DS" which change composition); reading PTR as MRP; per-box vs per-strip MRP; mixing mfg and expiry dates; dropping schedule marking; applying 12% (old rate) or assuming all 3004 = 5% when the item is a nil-rated drug or a cosmetic/nutraceutical with 3004-like presentation; treating Ayurvedic (HSN 3004 still, but different licence) or FSSAI nutraceuticals (Chapter 21) as allopathic.
- Must be confirmed by shopkeeper: batch, expiry, MRP, GST rate, schedule. Safe to prefill (then show): salt composition, dosage form, manufacturer, pack size, HSN chapter — but from the label/bill, not from model memory.

### Gaps
- Could not read the CDSCO QR FAQ or gazette text directly; exact 9 QR data elements and whether a 2026 amendment changed them are unverified.
- Exact nil-rated drug list count (33 vs 36) and notification numbers unconfirmed against CBIC.
- Drug licence number formats on distributor bills (Form 20/21, 20B/21B) are background knowledge, not sourced here.

## 2. Grocery / kirana / FMCG

### Takeaway
Packaged goods carry Legal Metrology declarations (name/address of manufacturer/packer/importer, country of origin for imports, common/generic name, net quantity, month and year of manufacture, MRP inclusive of all taxes, consumer care details, and since 2022 unit sale price) plus FSSAI-specific items for food (FSSAI logo + licence number, veg/non-veg mark, ingredients, nutrition, best-before/use-by). The EAN-13 barcode is the best product key but is not proof of origin or of price; loose items on kachcha bills have none of this and must be created by hand.

### Cited Findings
- Rule 6 mandatory declarations on retail packages: name and address of manufacturer/packer/importer, country of origin, common or generic name of commodity, net quantity, date of manufacture, MRP, consumer care details — [iPleaders](https://blog.ipleaders.in/legal-metrology-rules/); [ONDC compliance handbook](https://www.ondc.org/legal-compliance-handbook/Annexure---B.1085767691.html); [consolidated Rules (Khaitan, amended to Feb 2026)](https://www.khaitanco.com/sites/default/files/2026-03/Legal%20Metrology%20%28Packaged%20Commodities%29%20Rules%202011.pdf)
- A 2023 Government letter quotes the MRP form as "Maximum Retail Price (MRP) Rs.... Inclusive of all taxes" and consumer care details (name, address, phone, email of the complaints contact) — [Consumer Affairs, Jul 2024 doc](https://consumeraffairs.nic.in/sites/default/files/14-July-2024.pdf)
- Amendment timeline: 2021 amendment's new labelling norms (incl. unit sale price) postponed to 1 Oct 2022 — [SCC Online](https://www.scconline.com/blog/post/2022/03/30/implementation-of-new-labelling-norms-extended-vide-legal-metrology-packaged-commodities-amendment-rules-2022/); [Mondaq](https://www.mondaq.com/india/government-contracts-procurement-ppp/1179626/legal-metrology-packaged-commodities-amendment-rules-2022); a QR code provision was added to rule 6 (2022/2023) — [Consumer Affairs QR notification](https://consumeraffairs.nic.in/sites/default/files/uploads/legal-metrology-acts-rules/2023.6.23%20QR%20Code%20PCR%20amendment.pdf); a further amendment effective 24-10-2025 appears in the consolidated text (contents not confirmed) — [Khaitan consolidated PDF](https://www.khaitanco.com/sites/default/files/2026-03/Legal%20Metrology%20%28Packaged%20Commodities%29%20Rules%202011.pdf)
- FSSAI Labelling & Display Regulations 2020: FSSAI logo and licence number required on pre-packaged food; non-veg food with animal-origin ingredients/additives must carry the non-veg symbol and colour code (brown triangle per a blog; the older brown circle is outdated); veg/non-veg logo cannot be exempted for small packs; product name and veg/non-veg logo must be on the front of pack — [FSSAI FAQ Labelling 2022](https://fssai.gov.in/upload/uploadfiles/files/FAQ_Labelling_Display_23_06_2022.pdf); [FSSAI FAQ Nov 2023](https://mail.fssai.gov.in/upload/uploadfiles/files/FAQ_Labelling_Display_01_11_2023.pdf); [FSSAI compendium](https://fssai.gov.in/upload/uploadfiles/files/Compendium_Labelling_Display_04_01_2022.pdf); [Petpooja FSSAI logo rules](https://blog.petpooja.com/finance-compliance/fssai-logo-rules-packaging-menu/)
- FSSAI licence number described as 14 digits (commercial blog, not verified officially) — [Petpooja](https://blog.petpooja.com/finance-compliance/fssai-logo-rules-packaging-menu/)
- GS1 India's prefix is 890; GS1 says prefixes identify the issuing member organisation, not country of origin — [GS1 prefixes](https://gs1.org/prefixes); [GS1 India](https://gs1india.org/get-a-barcode); [legal commentary on 890](https://advocategandhi.com/decoding-the-890-barcode-prefix-legal-commercial-regulatory-significance/)
- GST 2.0 (22 Sep 2025): slabs 5%, 18% plus 40% for sin/luxury goods (with nil and special rates retained); toothpaste, shampoo, hair oil, soap, toothbrush, shaving cream 18% -> 5%; UHT milk and pre-packed labelled paneer/chena 5% -> nil; butter, cheese, namkeen reported 12% -> 5% (single source, Testbook); carbonated drinks in 40% — [PIB rate document](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/sep/doc202594628401.pdf); [Tribune](https://www.tribuneindia.com/news/business/gst-overhaul-whats-cheaper-whats-costlier); [Tally](https://tallysolutions.com/gst/new-gst-rates-september-2025-business-impact/); [Testbook](https://testbook.com/blog/new-gst-rates-gst-council-approves-two-tier-tax-implementing-september-22/); [Tax2Win](https://tax2win.in/guide/gst-2-0-key-changes-indian-consumers-must-know)

### Inferences
- Field checklist (packaged FMCG): EAN-13 barcode (and any multipack ITF-14/inner pack code); brand; product name/variant; net quantity with unit (g/kg/ml/L/N); pack type; MRP (as printed, incl. taxes); unit sale price (optional to store); manufacturer/marketer; FSSAI licence no (food); veg/non-veg; best-before/use-by or mfg date (batch-level, not item-level); HSN; GST rate; category.
- Supplier (distributor) bill gives: item description (often abbreviated, e.g. "SURF EXL 1KG"), HSN, qty in cases/outers with pcs per case, rate (landing price before GST), scheme/discount, MRP column (not always), GST %. AI must convert case quantities to pieces and must not treat the bill rate as selling price.
- MRP changes over time for the same EAN (old/new stock post-GST cut) — keep MRP per batch/lot, or allow multiple MRPs per barcode.
- Kachcha (non-GST, handwritten) bills for loose items (rice, dal, sugar, spices): only name, qty in kg, rate. AI should create loose items with unit = kg/g, no barcode (or an internal/scale PLU), HSN chosen from the commodity (e.g. pre-packed labelled vs loose may differ in GST — background, unverified detail) and must ask shopkeeper for selling price.
- Typical AI errors: same barcode for different sizes is impossible but different barcodes for "same" product variant are common (promo packs, "+20% free"); reading net weight "1 kg" vs "1 kg + 100 g free"; confusing best-before period ("best before 9 months from packaging") with a date; taking pre-GST-2.0 rate (18% toothpaste) from old memory.

### Gaps
- Exact text of unit sale price requirement and the 24-10-2025 amendment not retrieved.
- GST treatment of loose vs pre-packed labelled staples after GST 2.0 not verified in this pass.
- Official confirmation of FSSAI licence digit count not found.

## 3. Jewellery

### Takeaway
Gold jewellery must carry a three-part BIS hallmark — BIS logo, purity (22K916, 18K750, 14K585), and a unique 6-character alphanumeric HUID — and sale of gold jewellery without HUID is prohibited from 31 Mar 2023 (silver HUID made compulsory for hallmarked silver from Dec 2025 reporting). Because every HUID is unique to one piece and verifiable in BIS CARE, the AI must read it exactly from the piece/bill or leave it blank; never infer or generate it.

### Cited Findings
- Hallmark since 1 Jul 2021 consists of BIS logo, purity in carat and fineness, and 6-digit alphanumeric HUID; HUID is unique for each item and traceable — [BIS hallmarking FAQ](https://www.bis.gov.in/hallmarking-overview/hallmarking-faqs/hallmarking-faq); [BIS HUID implementation](https://services.bis.gov.in/tmp/implemetationofHUID_tgWc_2021-06-21.pdf)
- After 31 Mar 2023, selling gold jewellery/artefacts without 6-digit HUID is prohibited; HUID verifiable via "Verify HUID" in BIS CARE app — [PIB](https://pib.gov.in/PressReleasePage.aspx?PRID=1904262)
- Purity grades 22K916, 18K750, 14K585 — [BIS hallmarking FAQ](https://www.bis.gov.in/hallmarking-overview/hallmarking-faqs/hallmarking-faq); [Upstox](https://upstox.com/news/personal-finance/commodities/3-marks-on-hallmarked-gold-you-must-know-before-buying-jewellery/article-194571/)
- HUID made compulsory for hallmarked silver; mark shows BIS logo, "SILVER", purity grade, HUID (news report, Dec 2025) — [Business Today](https://www.businesstoday.in/personal-finance/investment/story/silver-jewellery-gets-safer-govt-makes-huid-compulsory-for-hallmarked-silver-boosting-transparency-consumer-trust-505408-2025-12-06)
- Bills: gross weight includes stones/beads/enamel; stone weight shown separately; net weight = metal weight used for billing; gold value = net weight x rate/gram; then making charges, discount, taxable value, GST — [myBillBook](https://mybillbook.in/blog/how-to-create-gst-bills-for-gold-and-silver-jewellery/); for hallmarked articles the invoice should state each article's description, net precious-metal weight, purity in carat and fineness, and hallmarking charges — [BIS sample jewellery bill](https://services.bis.gov.in/tmp/Jewellerybill_24112024200236.pdf); [Jupiter](https://jupiter.money/blog/how-to-buy-gold-jewellery/)
- GST: jewellery 3%; making charges treatment conflicts — Tally says making charges are generally 5% when shown separately (job-work view), another Tally article says 3% on the full value including making, a presentation argues 18% — [Tally HSN guide](https://tallysolutions.com/gst/jewellery-hsn-code-gst-rate-classification-invoicing-guide-for-businesses/); [Tally silver/diamond guide](https://tallysolutions.com/gst/gst-on-silver-diamond-precious-stones-tax-guide-for-jewellery-retailers/); [GST Council sectoral FAQ](https://gstcouncil.gov.in/sites/default/files/2024-02/sectoral-fq-gems-jewellery.pdf); [SlideShare](https://www.slideshare.net/SNPanigrahiPMP/gst-on-gems-jewelry-a-detailed-analysis-by-sn-panigrahi)

### Inferences
- Field checklist: metal (gold/silver/platinum); purity code (916/750/585; silver grades); HUID (exact, per piece); article type (ring, chain, bangle...); gross wt, stone wt, net wt (g, 3 decimals); stone details (type, carat, count, value); making charge (per gram, % or flat); wastage %; hallmarking charge; HSN 7113; GST 3% on metal (+ making charge treatment per shop's CA advice); tag/barcode no.
- A jewellery "product" is effectively a unique piece (serialised), not an SKU with stock count; price is computed at sale from the day's metal rate, so the AI should not store a fixed selling price.
- Karigar (job-work) bills show metal issued/received, purity, wastage and labour per gram; wholesaler bills show net wt, touch/purity, rate or "fine weight" settlement. AI should map fine weight = net wt x purity.
- Typical errors: reading 916 as carat; mixing gross and net weight; OCR confusions in HUID (0/O, 1/I, 8/B, 5/S); inventing HUID for unhallmarked old stock; applying 3% to making charges when the shop's practice differs. Must confirm: HUID, weights, purity, making charges, GST.

### Gaps
- No authoritative ruling found settling GST on separately shown making charges for retail sales.
- Silver HUID effective date and whether silver hallmarking itself is mandatory or voluntary not confirmed from BIS.

## 4. Hardware, paint, electrical

### Takeaway
These trades are SKU-heavy and size-driven: the critical fields are brand, product line, size/rating (pipe dia and class, wire sq mm and coil length, MCB current/curve/poles, paint pack litres and base), and the ISI/IS number where BIS certification is compulsory. Paint is additionally keyed by shade code + base, since tinted paint is mixed at the dealer. Paints and cement fell from 28% to 18% GST in Sept 2025.

### Cited Findings
- Electrical QCOs: the 2003 Electrical Wires, Cables, Appliances and Protection Devices QCO required the BIS Standard Mark (ISI) on items incl. IS 8828 MCBs and IS 3854 switches; newer Electrical Equipment QCO 2020 and a 2025 amendment (implemented 10 May 2025) cover low-voltage switchgear; a household appliances safety QCO 2025 was slated for 19 Mar 2026 — [courtkutchehry 2003 QCO](https://www.courtkutchehry.com/bare-acts/electrical-wires-cables-appliances-and-protection-devices-and-accessories-quality-control-order-); [BIS Newsletter June 2025](https://www.bis.gov.in/wp-content/uploads/2025/06/BIS-Newsletter-June-Edition.pdf); [MHI EEQCO FAQ](https://heavyindustries.gov.in/sites/default/files/2024-03/electrical_equipment_quality_control_order_important_links_frequently_asked_questions.pdf); [BIS compulsory certification list](https://www.bis.gov.in/product-certification/products-under-compulsory-certification/scheme-i-mark-scheme/?lang=en)
- House wires (IS 694:2010): category codes for environment and flame retardancy (FR, FR-LSH); identification on reel/drum or label on coil; brand, size, FR type and ISI mark printed along the wire; Havells 1.5 sq mm FR standard coil length 90 m — [IS 694 (consumer helpline copy)](https://consumerhelpline.gov.in/public/assets/docs/bis/694.pdf); [BIS PM 694](https://bis.gov.in/PDF/cart/PM_694.pdf); [Finolex FR Gold](https://www.finolex.com/UploadedDocs/FR_Gold.pdf); [Havells listing](https://havells.com/reo/home-electricals/wrffdnba11x5-c.html); a retailer sells 1.5 sq mm FR in 200 m coils too — [L&T SuFin](https://lntsufin.com/product/1-5-sqmm-200-m-fr-electric-wire-black/16334-766)
- Paint: authorised dealers tint the can on site; shade formulations are entered in the tinting machine; customers can bring a shade code to a dealer; not all shades available in all products — [Asian Paints FAQ](https://www.asianpaints.com/content/ap/eg/en/home/resources/tools/faqs.html); [Asian Paints colours](https://www.asianpaints.com/content/id.html); [ace apex shade card](https://www.asianpaints.com/content/dam/asian_paints/products/shade-card/ace-apex-shade-card.pdf)
- GST: paints and cement 28% -> 18%; ACs and TVs above 32 inches 28% -> 18% — [Taxguru](https://taxguru.in/?p=985223); [PIB rate document](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/sep/doc202594628401.pdf)

### Inferences
- Hardware fields: brand; item type; material/grade (e.g. CPVC/UPVC/GI, SS 304); size (pipe OD/nominal in mm or inches; pressure class/SDR; length per piece); fitting type (elbow, tee 90°/45°); finish; pack count (box of 100 screws); unit (pcs, kg, ft, m); IS number/ISI where printed; HSN (chapter 39 plastics, 73 iron/steel articles, 84/85 tools/electricals); GST.
- Paint fields: brand; product line (e.g. emulsion name); finish/sheen; base (white base / pastel / mid-tone / deep / clear — background, base names vary by brand); pack size (L or kg: 0.9/1/3.6/4/9/10/18/20); shade code and name (for tinted sales); colourant/tinter as separate SKU; HSN 3208/3209/3210; GST 18%. Treat "product + base + pack" as the stock SKU and shade as a sale-time attribute; MRP printed on base can.
- Electrical fields: brand; series/model no.; for wire — size sq mm, cores, conductor (Cu/Al), insulation (FR/FR-LSH/HFFR), colour, coil length (m); for MCB/RCCB — current (A), curve (B/C/D), poles (SP/DP/TP/TPN/4P), breaking capacity (kA), RCCB sensitivity (mA); for switches/sockets — A rating, module size, series/colour; for lights/fans — wattage, colour temp, sweep; IS number/ISI CM/L licence no.
- Dealer bills often use brand catalogue codes (e.g. MCB part numbers, wire item codes) plus abbreviated text; AI should keep the catalogue code as a supplier code and parse ratings from the description, then confirm.
- Typical errors: 1.5 vs 2.5 sq mm; 90 m vs 180 m vs 200 m coil; pricing per metre vs per coil; C16 vs B16, SP vs DP; litre vs kg packs for putty/primer; colour variants of the same wire treated as one SKU (they are separate stock); ISI mark absent on non-compliant stock.

### Gaps
- Current exact list of hardware/paint items under compulsory BIS certification not compiled; status of IS 694 under current QCO not confirmed.
- No sourced example of a paint dealer bill layout or brand base naming conventions.

## 5. Beauty / cosmetics

### Takeaway
Under the Cosmetics Rules 2020, labels carry product name, manufacturer, ingredients, net quantity, batch no (exempt for small packs: ≤10 g / ≤25 ml, and soaps), "use before"/expiry (month and year), and the manufacturing licence number ("M"/"Mfg. Lic. No") or import registration number ("RC No") for imports. Many personal-care items (toothpaste, shampoo, soap, hair oil) moved to 5% GST in Sept 2025; other cosmetics generally stay at 18% (background, unverified per item).

### Cited Findings
- Cosmetics Rules 2020 effective 15 Dec 2020; "use before"/expiry is the date up to which product keeps characteristics; label may show month/year; batch number on label, not applicable for ≤10 g solids, ≤25 ml liquids and soaps; mfg licence number preceded by "M"/"M.L. No"/"Mfg. Lic. No"; imported cosmetics must be registered with CDSCO and show registration number preceded by "RC"/"Reg." plus holder's name and address — [Cosmetics Rules 2020 (CDSCO)](https://cdsco.gov.in/opencms/resources/UploadCDSCOWeb/2022/cos_rules/Cosmetics%20Rules%202020.pdf); [CDSCO import guidance](https://cdsco.gov.in/opencms/export/sites/CDSCO_WEB/Pdf-documents/cosmetics/Guidance-Document-on-Registration-and-Import-of-cosmetics-into-India-converted.pdf); [Corpbiz summary](https://corpbiz.io/learning/labelling-standards-for-cosmetics-under-cosmetics-rules-2020/)
- CDSCO lists labels missing batch no, mfg licence no, use-before/expiry as common non-compliances — [CDSCO non-compliances](https://cdsco.gov.in/opencms/export/sites/CDSCO_WEB/Pdf-documents/cosmetics/General-Non-compliances-Observed-converted.pdf)
- GST: shampoo, hair oil, toothpaste, toothbrush, soap, shaving cream 18% -> 5% — [Tribune](https://www.tribuneindia.com/news/business/gst-overhaul-whats-cheaper-whats-costlier)
- Legal Metrology declarations (MRP, net quantity, consumer care) also apply to cosmetic retail packs — [iPleaders](https://blog.ipleaders.in/legal-metrology-rules/)

### Inferences
- Field checklist: EAN; brand; product line; variant/shade (lipstick shade number); net qty; MRP; mfg/import licence no (useful to flag grey imports lacking RC No); batch; expiry or PAO (period-after-opening jar symbol, e.g. "12M" — background; Indian rules centre on use-before date); HSN (3303 perfumes, 3304 make-up/skin, 3305 hair, 3306 oral, 3307 shaving/deodorant, 3401 soap); GST per HSN.
- Typical errors: shade/variant collapse (one item for 20 shades); confusing PAO "12M" with expiry; same EAN for gift sets vs singles; applying 5% to all cosmetics because "shampoo is 5%" (make-up, perfumes likely remain 18% — confirm).

### Gaps
- Item-by-item GST 2.0 rates for make-up, perfumes, face creams not verified.
- Whether Indian rules require PAO for products with shelf life >30 months not confirmed.

## 6. Clothes / garments (and footwear)

### Takeaway
Garment records are size x colour variants of a style; GST depends on the per-piece sale value: since 22 Sep 2025 apparel (HSN chapters 61 knitted, 62 woven) and footwear are 5% up to Rs 2,500 per piece/pair and 18% above (previously the threshold was Rs 1,000 and 12% above). Because the rate depends on the actual transaction value per piece, the AI should store the rule (threshold), not a fixed rate, and a discount can move an item across the slab.

### Cited Findings
- Threshold raised from Rs 1,000 to Rs 2,500 for 5% on apparel and footwear; above Rs 2,500 per piece 18% (up from 12%); effective 22 Sep 2025; value is per piece, not aggregated across a bill — [PIB factsheet](https://pib.gov.in/FactsheetDetails.aspx?Id=150293); [CAclubindia](https://www.caclubindia.com/news/gst-rate-on-apparel-rationalised-18-percent-tax-for-garments-above-rs-2500-25945.asp); [Business Today](https://www.businesstoday.in/latest/economy/story/gst-council-to-slash-tax-on-footwear-apparel-priced-under-rs-2500-to-5-492398-2025-09-03); [The Munim](https://themunim.com/blog/gst-on-clothes-apparel/)
- Industry bodies (RAI) objected to 18% slab — [Upstox](https://upstox.com/news/business-news/tax/gst-rejig-garments-priced-above-2-5-k-to-be-costlier-will-hurt-middle-class-affordability-say-industry-bodies/article-180738)
- Legal Metrology 2022 Third Amendment exempted garments and hosiery sold loose from 6 declarations under the Packaged Commodities Rules — [Consumer Affairs notification](https://consumeraffairs.nic.in/sites/default/files/uploads/legal-metrology-acts-rules/2022%203rd%20amendment%20in%20PCR%20Garments.pdf); [SCC Online](https://www.scconline.com/blog/?p=264726)

### Inferences
- Field checklist: brand; style/article no; category (shirt, kurti, jeans...); gender/age; size (S/M/L/XL, 28-40 waist, kids by age); colour; fabric/composition (e.g. 100% cotton); knitted vs woven (determines ch. 61 vs 62); MRP per piece; HSN (4/6/8 digit); GST rule = 5% if sale value ≤ Rs 2,500/piece else 18%; barcode per size-colour.
- Supplier bills often list one line per style with a size set ("S-M-L-XL 1-2-2-1") and a single rate; AI must explode into size variants and confirm the set ratio.
- Footwear same 2,500 rule per pair (HSN chapter 64); key fields size system (UK/IND/EU), colour, article no.
- Typical errors: using MRP rather than actual discounted sale value to pick slab; storing fixed 12% (old) rate; collapsing sizes; misreading "Rs 2,499" vs "2,599" across the threshold. Must confirm: MRP per size (some brands price XXL higher), HSN chapter.

### Gaps
- CBIC notification wording (whether "sale value not exceeding Rs 2,500 per piece" is inclusive) not read directly.

## 7. GST 2.0 slab mapping and common HSN mistakes

### Takeaway
From 22 Sep 2025 most goods sit in 5% or 18%, with nil for some essentials and 40% for sin/luxury goods (special low rates such as 3% for jewellery continue). The HSN on a supplier bill is a strong hint but not a rate lookup by itself: the rate can depend on HSN plus a condition (pre-packed labelled, price per piece, specific drug list).

### Cited Findings
- Two main slabs (5%, 18%) plus 40% for sin/luxury (luxury cars, cigarettes/tobacco, carbonated drinks, motorcycles >350cc) — [Tax2Win](https://tax2win.in/guide/gst-2-0-key-changes-indian-consumers-must-know); [PIB rate document](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/sep/doc202594628401.pdf); [GST Council FAQ](https://gstcouncil.gov.in/sites/default/files/2025-09/faq.pdf)
- Rate changes are notified in CBIC rate notifications; one source names Notification 9/2025-CT(Rate) dated 17 Sep 2025 — [GST Council FAQ](https://gstcouncil.gov.in/sites/default/files/2025-09/faq.pdf); [Zoho Books](https://www.zoho.com/books/academy/in/taxes-and-compliance/gst-rate-change-2025.html)
- Non-electronic toys 12% -> 5%; notebooks, pencils, erasers, crayons, maps/charts to nil — [Testbook](https://testbook.com/blog/new-gst-rates-gst-council-approves-two-tier-tax-implementing-september-22/); [5paisa](https://www.5paisa.com/index.php/blog/gst-rates-india-2025)

### Inferences
- Safe pattern: read HSN and GST % from the supplier bill line (supplier has to charge the rate), propose that as the item rate, and flag when (a) bill date is before 22 Sep 2025, (b) rate is 12% or 28% (obsolete slabs for most goods — likely an old bill or error), (c) HSN chapter and rate disagree with a reference table, (d) item has a conditional rate (garments/footwear threshold; medicines nil list; loose vs packaged food).
- Common mistakes: 4-digit vs 6/8-digit HSN; using supplier's HSN for a different pack type; copying CGST % as total rate (bill shows CGST 2.5% + SGST 2.5% = 5%, or IGST 5% for inter-state); assuming MRP excludes tax.

### Gaps
- Full HSN-to-rate table not compiled; the CBIC notification schedule was not read.

## 8. Other trades (short notes)

### Takeaway
Same pattern: packaged items follow Legal Metrology + FSSAI/BIS where relevant; the trade-specific attributes are what differ.

### Cited Findings
- Dairy: UHT milk and pre-packed labelled paneer/chena moved to nil; butter/cheese reported 12% -> 5% — [Tally](https://tallysolutions.com/gst/new-gst-rates-september-2025-business-impact/); [Testbook](https://testbook.com/blog/new-gst-rates-gst-council-approves-two-tier-tax-implementing-september-22/); [Latestly FAQ on paneer vs cheese](https://www.latestly.com/business/gst-2-0-faqs-why-are-paneer-and-cheese-taxed-differently-what-is-the-new-gst-rate-on-cars-your-key-questions-answered-7093097.html/amp)
- Toys: non-electronic toys 5% — [Testbook](https://testbook.com/blog/new-gst-rates-gst-council-approves-two-tier-tax-implementing-september-22/)
- Stationery: notebooks, pencils, erasers, crayons nil — [5paisa](https://www.5paisa.com/index.php/blog/gst-rates-india-2025)
- Footwear: 5% up to Rs 2,500 per pair, 18% above — [PIB factsheet](https://pib.gov.in/FactsheetDetails.aspx?Id=150293)

### Inferences
- Sweets/namkeen: loose sweets sold by kg (unit kg, price per kg, short shelf life, FSSAI registration of the shop); packaged namkeen needs full FSSAI label. GST for sweets not confirmed in this research.
- Dairy: short expiry, batch/date critical; pouch milk vs UHT differ in GST.
- Toys: BIS Toys QCO (IS 9873 / IS 15644) requires ISI on toys (background, unverified here); fields: age grade, battery/electric vs non-electric (affects GST), brand, model.
- Stationery: pack count (pages, GSM, ruling), brand, size (A4/long book); many items now nil — confirm per item.
- Mobile/electronics: serialised by IMEI/serial number (capture per unit), model, RAM/storage, colour, warranty; GST for phones not confirmed in this research (background: 18%); TVs >32" and ACs now 18%.
- Footwear: size (UK/IND), colour, article; price-threshold GST.

### Gaps
- GST rates for sweets, ghee, mobile phones not found in this research pass.
- BIS toys and footwear QCO details not researched.

## 9. Which fields AI may fill vs must be confirmed

### Takeaway
AI may prefill descriptive fields read directly from the label or bill (name, brand, size, pack, composition, HSN as printed) but must have the shopkeeper confirm anything with legal or money consequences: selling price/MRP, GST rate, HUID, batch, expiry, drug schedule, weights and purity.

### Cited Findings
- HUID is unique per piece and verifiable, so any guessed value would be a false hallmark identifier — [BIS hallmarking FAQ](https://www.bis.gov.in/hallmarking-overview/hallmarking-faqs/hallmarking-faq); [PIB](https://pib.gov.in/PressReleasePage.aspx?PRID=1904262)
- Batch and expiry must match invoice and physical stock (tender requirement) — [IISc tender](https://iisc.ac.in/wp-content/uploads/2024/06/IIScallopathicmedicinetenderdoc.pdf)
- MRP must be the printed "inclusive of all taxes" price — [Consumer Affairs doc](https://consumeraffairs.nic.in/sites/default/files/14-July-2024.pdf)
- GST rates changed on 22 Sep 2025 and some rates are conditional (garment per-piece value, nil-rated drug list) — [PIB factsheet](https://pib.gov.in/FactsheetDetails.aspx?Id=150293); [EY](https://www.ey.com/content/dam/ey-unified-site/ey-com/en-in/alerts-hub/2025/09/gst-reduction-on-medicines-and-medical-devices-for-affordable-healthcare.pdf)

### Inferences
- Safe to prefill (show for review): product name, brand, variant, size/rating, net qty and unit, pack conversion (strip/box, case/pcs), composition, manufacturer, category, barcode (scanned, not typed), HSN as printed on bill.
- Must confirm (never invent; leave blank if unreadable): selling price and MRP; GST rate (especially conditional ones); HUID; purity and weights; batch; expiry/best-before; drug schedule/Rx flag; licence numbers; IMEI/serials.
- Never source these from model memory: MRP, GST rate on old knowledge, HUID, expiry. Show source (label photo / bill line) next to each extracted value with a confidence flag.

### Gaps
- No official guidance found on AI/automated product data entry in Indian retail; recommendations above are inferences.
