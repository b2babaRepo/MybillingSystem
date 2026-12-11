# Marg ERP 9+ and billing for ply, timber, laminate and hardware shops: research notes

Researched 2026-12-10. Labels used below:
- **[DOC]**: documented on a primary or official page (Marg Care, a CBIC/State GST notification).
- **[VENDOR]**: vendor marketing claim, not verified.
- **[INFER]**: my inference.

---

## 1. Marg ERP 9+: what it actually documents for ply, carpet and dimension items

### 1.1 "Ply wise" setup (a secondary batch dimension, not area billing)
- Article: "How to Enable Ply wise Setup in Marg ERP Software?" https://care.margcompusoft.com/margerp/batch/45873/1/How-to-enable-Ply-wise
- Steps [DOC, from page snippet and the start of the article]:
  1. Masters > Marg Setups > Control Room.
  2. Open the Batch setup window.
  3. Set the field "Secondry in BATCH/MRP/REF/SIZE/TAG/SHADE/BILL/THAN/CONSIG/CARPET" to "Ply".
  4. Enter the "Name of Ply" (the label the user wants for that column).
  5. Press Esc twice, then answer "Yes" to save.
  6. A "Secondary" option then becomes available in Item Master. See the related article "How to enable/disable Batch, Size, MRP, Ref on item": https://care.margcompusoft.com/margerp/inventory-master/3318/1/How-to-enable-disable-Batch,Size,MRP,Ref-on
- The full option list for that dropdown is BATCH / MRP / REF / SIZE / TAG / SHADE / BILL / THAN / CONSIG / CARPET (+ PLY). So Marg treats "Ply" and "Carpet" as one more stock-tracking sub-key under an item. It works like Size (garments), Shade (paint) or Than (textile roll).
- The documentation never says these modes calculate area. [INFER] In practice "Ply" mode lets stock be held per thickness/grade/lot as a secondary key under one item. It does not compute L×W→sq ft.
- Sibling articles:
  - Size wise: https://care.margcompusoft.com/margerp/size/45865/1/How-to-enable-Size-wise
  - Bill wise: https://care.margcompusoft.com/margerp/batch/45876/1/How-to-enable-Bill-wise
  - Date wise: https://care.margcompusoft.com/margerp/batch/45874/1/How-to-enable-date-wise
  - Batch wise: https://care.margcompusoft.com/margerp/batch/2255/1/how-to-enable-batch-wise-setup-in-marg-software
- No Marg Care article was found for "Carpet wise" setup itself. The option exists only in the dropdown list.

### 1.2 Dimension, sq ft and cft billing in Marg: NOT documented
I searched Marg Care for sq ft, square feet, length width, dimension, feet wise, meter wise, carpet, timber, cft and area wise billing. **No article describes L×W(×T) quantity calculation, sq ft or cft billing.**
- "Area" in Marg means a sales territory master (customer area, MR, route), not a measured area:
  - https://care.margcompusoft.com/margerp/sale/2752/1/Ask-to-select-area-while
  - https://care.margcompusoft.com/margerp/management-reports/37563/1/How-to-see-Area-wise
- The closest formula features:
  - **Item bundle / set**: the QTY field takes a formula and the "Bill*Formula" option applies it at load time [DOC]. https://care.margcompusoft.com/margerp/billing/1593/1/how-to-create-set-of-item-bundle-in-marg-software
  - **Multi Unit Billing**: one item has two units with a Conversion factor and a Decimal flag. The rate is entered for the larger unit, and billing can use the single-unit rate or the multi-unit rate [DOC]. The example is strip/tablet. [INFER] A ply shop would set Sheet ↔ Sq ft at 32 sq ft per 8×4 sheet. That is a fixed conversion, not per-line L×W.
    - https://care.margcompusoft.com/margerp/inventory/2001/1/How-we-can-enable-multi
    - Marg Books version: https://care.margcompusoft.com/marg-book/controlsetup/177679/9/how-to-configure-multi-unit-setup-in-marg-books
    - Changing a conversion when rates already exist: https://care.margcompusoft.com/margerp/inventory-master/132491/1/When-change-or-feed-conversion
    - Lengthening the conversion field: https://care.margcompusoft.com/margerp/inventory-master/183832/1/how-to-increase-length-conversion-field-in-item-master-of-marg-erp-software
  - **Convert qty to the customer's amount**: press "/" in billing and enter "Convert In" = available amount; quantities scale down [DOC]. https://care.margcompusoft.com/margerp/sale/4370/1/How-to-convert-qty-according
  - **Decimal qty auto round-off fix**: https://care.margcompusoft.com/margerp/batch/170252/1/if-item-qty-automatically-round-off-in-the-sale-purchase-bill-then-how-to-resolve-it-in-marg-software
  - **Batch/Size column in sale and purchase bills**: https://care.margcompusoft.com/margerp/batch/384/1/how-to-enable-batch-size-column-in-sale-purchase-bill-in-marg-software
- Marg's marketing pages cover hardware and paint shops: multi discount schemes, multi stores, 1000+ MIS reports, ERP-to-ERP order. They contain nothing on ply or sq ft [VENDOR].
  - https://www.softwaresuggest.com/marg-hardware-and-paint
  - https://margcompusoft.com/pos-software-for-hardware-store.html (certificate error when fetched)
- Note on access: Marg Care pages are about 0.6 to 0.9 MB, mostly navigation and embedded images. Direct curl returns HTTP 406, so the full step text could only be partly read. Verify the steps in a live Marg install.
- **Takeaway:** Marg has no native per-line L×W sq ft or L×W×T cft billing. This is a real gap our product can fill.

---

## 2. Competitor and specialist ply/timber software: advertised features (all [VENDOR])

| Product | URL | Ply/timber-specific features claimed |
|---|---|---|
| HisabKitab (hardware & plywood) | https://hisabkitab.co/industries/hardware-plywood-business | Billing in sq ft, cu ft and running ft; automatic conversion between sheets, bundles, sq ft and cu ft; multi-unit stock; barcode labels; delivery challans to project sites; estimates and sale orders; multi-location stock (2 on the Advance plan); e-way bill (500 / 1,500 / unlimited by plan); contractor credit ageing. No carpenter loyalty. |
| Hitech Billsoft (billingsoftwareindia.in) | https://billingsoftwareindia.in/services/plywood-laminates-store-billing-software/ | Billing by sq ft, sheet size, length, thickness or custom units; barcode labels showing size; GST with HSN; e-way bill; debit note for damaged purchases; staff commission (% of sale or % of profit); repeat-customer loyalty; WhatsApp invoice; offline mode. |
| SixOrbit "Wood & Surface" | https://sixorbit.com/industries/wood-surface | Sq ft from dimensions converted to a sheet count with a wastage factor; door-frame calculation with wastage; veneer groups (sizes, colour coding); cut-piece tracking with measurements; grade/brand/thickness pricing; cutting service and job work; interior project quotes; carpenter project estimation; sample tracking; bundle/lot tracking; dealer price lists; damage and returns; "Influencer Network" for architects and trade influencers; plywood manufacturing (peeling, pressing, grading). |
| ECOUNT Ply Lam | https://technologycounter.com/products/ecount-ply-lam | Stock sheets by attributes (size, thickness, design/catalogue); barcode billing. |
| Perfect Software (Nadiad), Timber & Sawmill | https://m.indiamart.com/perfect-software-nadiad/timber-software.html | CFT, CBM and Ghanfoot (Gujarati: cubic foot) calculation; size, drum and pallet calculation; Jalau (firewood) billing and challan; Forest Pass challans in English and Gujarati; freight note; C-form letter. Single-user desktop, Rs 10,000 lifetime licence. |
| Rudransh Infotech, Plywood Hardware Billing | https://m.indiamart.com/rudranshinfotech/billing-software.html | Generic multi-user package, about Rs 15,000. |
| Vyapar | https://vyaparapp.in/free/inventory-management-software/plywood ; https://vyaparapp.in/free/billing-software-for-retail-shop/timber-business | Multi-warehouse; categorisation; custom templates; notes that plywood is often bought by cubic feet. No dimension calculator claimed. |
| Busy | https://busy.in/download/plywood-bill-template.md | Only a sample plywood company data file and bill template. No dedicated vertical. |

Common feature set across vendors (what a ply/timber trader expects):
1. **Dimension billing**:
   - Sheet goods: L×W→sq ft, with rate per sq ft or per sheet.
   - Timber: L×W×T→cft.
   - Mouldings, beading, edge band, profiles: running feet (rft).
   - Each line has Pieces × per-piece area, plus total area.
2. **Unit conversion**: sheet ↔ sq ft (8×4 = 32 sq ft); bundle/packet ↔ pcs; cft ↔ CBM (1 m³ = 35.3147 cft).
3. **Variant matrix**: brand × grade (MR/BWR/BWP/fire-retardant) × thickness (4/6/9/12/16/18/19/25 mm) × size (8×4, 7×4, 6×4, 8×3, 7×3, 6×3).
4. **Laminate / veneer catalogue numbers** with finish and design code, stocked per sheet (usually 8×4; 0.8 / 1.0 / 1.25 mm).
5. **Cutting**: cut-piece and offcut stock with dimensions; cutting service charge; cut-list from a carpenter's order.
6. **Quotation → sale order → delivery challan → invoice**. Site delivery with vehicle and driver; e-way bill (bulky goods often go over Rs 50,000).
7. **Godown / multi-location**; damage and breakage write-off; purchase return with debit note.
8. **Carpenter / architect / contractor**: tag on the bill (influencer), commission or points ledger, payout tracking.
9. **Timber / saw mill**: log measurement (girth or Hoppus), sawing yield and sawn-output tracking, forest transit pass (state-specific), job-work sawing charges per cft, firewood (jalau) and sawdust by-product sales.

---

## 3. Measurement formulas (reference)
- **Sq ft** from L and W in feet = L × W. From inches = L × W / 144. From mm = L × W / 92,903.04 (1 sq ft = 92,903.04 mm²).
  - 8×4 ft sheet = 32 sq ft.
  - 2440×1220 mm sheet = 2.9768 m² ≈ 32.04 sq ft.
- **Sawn timber cft** (common Indian practice):
  - L(ft) × W(in) × T(in) / 144.
  - All dimensions in inches: L × W × T / 1728.
  - Metric: CBM = L × W × T in metres.
  - Sources: Hoppus page (cubic-foot definitions) https://en.wikipedia.org/wiki/Hoppus ; the Indian convention is widely used but I found no single official source.
- **Round logs (Hoppus / quarter-girth)**:
  - Hoppus cu ft = (mid-girth in inches / 4)² × length in ft / 144.
  - 1 Hoppus ft ≈ 1.273 true cu ft. 1 Hoppus ton = 50 h ft = 1.8027 m³.
  - Source: https://en.wikipedia.org/wiki/Hoppus
  - Indian forest depots also use girth-class tables and true-volume formulas (Huber/Smalian). These vary by state. [INFER]
- **Running feet**: length in ft × pcs.

---

## 4. GST: HSN and rates (primary source checked)

**Primary source:** Notification No. 9/2025-Central Tax (Rate), dated 17.09.2025, effective 22.09.2025.
- It supersedes 1/2017-CT(R). The schedules are now: Sch I 2.5% CGST (= 5% total), Sch II 9% CGST (= 18%), Sch III 20% CGST (= 40%), and so on.
- I read the identical Maharashtra SGST copy, Notification 9/2025-State Tax (Rate), dated 17.09.2025: https://www.mahagst.gov.in/public/uploads/mvatservices/1770972247MGST%20Rate%20Noti.%209%20of%202025%20dt.17.09.2025%20(1).pdf
- Cross-checked against the West Bengal Commercial Taxes "Consolidated GST Rate Chart of Goods w.e.f. 22.09.2025, as amended up to 31.03.2026": https://comtax.wb.gov.in/GST/GST_PPU/CONSOLIDATED%20GST%20RATE%20CHART%20OF%20GOODS_20260416.pdf. Every row below shows validity "22.09.2025-" (no end date), so these rates were unchanged as of 31.03.2026.
- CBIC FAQ / press release: https://gstcouncil.gov.in/sites/default/files/2025-09/faq.pdf ; https://gstcouncil.gov.in/sites/default/files/2025-09/press_release_press_information_bureau.pdf

| HSN | Item | Rate from 22.09.2025 | Schedule / S.No. (9/2025) | Note |
|---|---|---|---|---|
| 4403 | Wood in the rough (logs) | 18% | Sch II 153 | Unchanged |
| 4407 | Wood sawn or chipped (sawn timber) | 18% | Sch II 154 | Unchanged |
| 4408 | Veneer sheets ≤6 mm, other than for match splints | 18% | Sch II 155 | The match-splint variant is 5% (Sch I 298) |
| 4409 | Continuously shaped wood (mouldings, T&G, beading), other than bamboo flooring | 18% | Sch II 156 | Bamboo flooring is 5% (Sch I 299) |
| 4410 | Particle board / OSB, other than "specified boards" | 18% | Sch II 157 | — |
| 4411 | Fibre board (MDF/HDF), other than specified boards | 18% | Sch II 158 | — |
| 4412 | Plywood, veneered panels and similar laminated wood (incl. blockboard, flush-door core) | 18% | Sch II 159 | No 5% sub-entry in the notification text. Ignore blogs claiming 5% |
| 4413 | Densified wood | 18% | Sch II 160 | — |
| 4418 | Builders' joinery and carpentry (doors, frames, shuttering, assembled flooring), other than bamboo | 18% | Sch II 162 | Bamboo wood building joinery is 5% (Sch I 303) |
| 4421 | Other articles of wood (paving blocks etc.) | 18% | Sch II 163 | Some items are 5% (Sch I 306: hangers, spools, match splints...) |
| 44 / any Ch. | "Specified boards": cement bonded particle board, jute particle board, rice husk board, GRG board, sisal-fibre board, bagasse board, cotton stalk particle board, agro-residue particle/fibre board | 5% | Sch I 292 | Reduced from 12% |
| 44 / any Ch. | Resin bonded bamboo mat board; bamboo flooring tiles | 18% | Sch II 164 | — |
| 4823 | Other paper/paperboard cut to size (decorative paper laminates are commonly put here, e.g. 4823 90) | 18% | Sch II 189 | Paper pulp moulded trays etc. are 5% (Sch I 323) |
| 3921 | Other plates, sheets, film, foil, strip of plastics (PVC/acrylic laminates, some HPL) | 18% | Sch II 122 | — |
| 3918 | Plastic floor and wall coverings (PVC/SPC flooring, wall panels) | 18% | Sch II 119 | — |
| 7318 | Screws, bolts, nuts, washers, of iron or steel | 18% | Sch II 296 | — |
| 8302 | Base metal fittings for furniture and doors (hinges, channels, handles, brackets) | 18% | Sch II 377 | — |
| 3506 | Prepared glues and adhesives (Fevicol-type) | 18% | Sch II 75 | — |
| 3208 / 3209 | Paints and varnishes (non-aqueous / aqueous), incl. PU and melamine wood finishes | 18% | Sch II 50 / 51 | — |
| 3210 | Other paints and varnishes | 18% | Sch II 52 | — |
| 3405 | Polishes and creams for furniture and floors | 18% | Sch II 70 | — |
| 9403 | Furniture (other than bamboo, cane or rattan) | 18% | Sch II 612 | Bamboo, cane or rattan furniture is 5% (Sch I 490) |

**Effect of GST 2.0 (56th Council, Sept 2025) on a ply/timber shop:**
- The core goods (plywood, timber, veneer, MDF, particle board, laminates, hardware, adhesives, polish) **stayed at 18%**. Before the change they were already 18% (plywood moved from 28% to 18% in Nov 2017; paints and varnish in 2018).
- The changes that matter are the 12% → 5% moves for agro-residue boards, bamboo flooring and joinery, wooden tableware, marquetry and some small wooden articles. These are niche for a ply shop.
- Blog claims are inconsistent: one says "4412 partly 5%", another quotes "9%" (that is the CGST half). The notification text does not support either. Verify against the notification.
- Unverified: amendments in 2026 (01/2026 dated 30.04.2026 for Finance Act 2026 tariff alignment; 02/2026 and 04-10/2026 dated Oct 2026 after the 57th Council). I did not confirm whether any of them touch Chapter 44. Re-check CBIC (https://cbic-gst.gov.in, "CGST Rate notifications") before hard-coding rates. Summary pages: https://taxguru.in/type/central-tax-rate-notifications/ ; https://cleartax.in/s/gst-notifications-summary
- E-way bill: needed when consignment value exceeds Rs 50,000. Ply and timber loads usually cross this.

---

## 5. Carpenter (mistri) / architect commission and loyalty schemes
**Manufacturer-run QR / coupon points programs [DOC on app stores or press]:**
- Greenply: Green Samriddhi / Green Access apps for rewarding carpenters and architects (IBS case study) https://ibscdc.org/Case_Studies/Marketing/Marketing%20Strategies/MM0087.htm
- Greenpanel Mitr (Mar 2024): MDF and ply points, redeemable as bank cashback or rewards. https://www.storyboard18.com/brand-marketing/greenpanel-launches-greenpanel-mitr-application-26180.htm
- Stylam "Leaders of Stylam": laminate QR-scan points for contractors. https://www.plyreporter.com/article/143669/EMAG
- Dorset Mitron (hardware, coupon scan): https://apps.apple.com/us/app/id6468886566
- Blum Club (fittings, points on purchases by contractors and technicians): https://www.blum.com/in/en/services/services-for-contractors-and-carpenters/blum-club-app/
- Also: Corbett Plywood app, Magnus reward program, Samrat Carpenter Yojana, Grassim Rewards (Birla Opus paints), KPI Partners.
- Other well-known programs I could not confirm in this session: CenturyPly, Pidilite/Fevicol "Fevicol Champions Club", Hettich.

**Dealer-level practice [INFER; trade knowledge, no good written source found]:**
- The carpenter or contractor brings the customer and the dealer pays a commission ("mistri commission", often a % of the bill or Rs per sheet), in cash or as credit against the carpenter's own purchases.
- Architects and interior designers get a referral %.
- Dealers want:
  - an "Influencer / Carpenter" field on each bill
  - an auto-accrued commission by % or per unit, per item group
  - a carpenter ledger with payouts
  - a hidden commission (not printed on the customer copy)
  - a carpenter-wise sales report
- Note: commission paid to a carpenter is income in the carpenter's hands. TDS 194H may apply when commissions to one person exceed Rs 20,000 per FY (threshold raised from Rs 15,000 by Finance Act 2025). Verify before building TDS logic.
- Supporting context:
  - The dealer guide stresses knowing carpenters as the core channel: https://calcguru.in/how-to-start-a-plywood-and-timber-depot-in-india/
  - The same guide says the plywood QCO (BIS mandatory: IS 303, IS 710, etc.) has been fully in force since 28 Aug 2025, with no dealer stock exemption [VENDOR/blog, verify with BIS].

---

## 6. Implications for our product (vs Marg) [INFER]
1. Add a per-line **measure mode** on the item: Pcs / SqFt / RFt / CFt / CBM. The line captures L, W, (T), unit (ft/in/mm), Pcs → computed Qty, then Rate per measure unit or per piece.
2. Add an item **variant matrix** (brand × grade × thickness × size) and laminate catalogue no., which Marg would represent only as "Ply" secondary batch.
3. Track offcut / cut-piece stock with dimensions.
4. Carpenter / architect influencer on the bill, with commission ledger and payout.
5. Quotation → challan (site delivery) → invoice, plus e-way bill.
6. Timber: log intake by girth and length (Hoppus or true volume), sawn output in cft, sawing job-work charges.
7. HSN defaults: 4412 / 4407 / 4403 / 4408 / 4410 / 4411 / 4418 / 4823 / 3921 / 7318 / 8302 / 3506 / 3208 / 3209 / 3405, all at 18%; specified agro boards and bamboo flooring at 5%.
