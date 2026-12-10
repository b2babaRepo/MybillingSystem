# Marg vs app: ply and wood shop

Checked on 10 Dec 2026. I made a test company in Marg ERP AI+ (Silver trial) and tried it hands-on, and I compared that with our app's `woodwork` shop type on `main` (945a98b). Web research notes are in [research_notes/Marg ply and wood shop/marg_ply_research.md](../research_notes/Marg%20ply%20and%20wood%20shop/marg_ply_research.md).

## 1. Test shop made in Marg

- **Company:** TEST PLY AND TIMBER MART (code TPATM), Station Road, Jaipur, Rajasthan (state 08), FY 2026-27, dummy phone.
  - No GSTIN and no password.
  - No other Marg company was changed.
- **Business type:** PLY / CARPET [FEET/MTR WISE]. This is one of Marg's ready-made types, next to Pharmacy, Grocery, Garment, Jewellery, Mobile and Restaurant.
- **Working style:** Secondary (Batch/MRP/Size/Serial).
- **What I saw while making it:**
  - The licence captions (D.L. No., Mfg. Lic., LST, Food Lic.) are pharmacy leftovers.
  - The GSTIN label itself is an editable field. A typo landed in it and changed the printed label.

## 2. Item master in Marg (plywood)

- **Item:** TEST PLY 18MM BWP, unit SQFT, GST 18%, MRP ₹120, purchase ₹75, Rate-A/B/C ₹100/95/90 per sq ft, Conv.Box 32 (sq ft in an 8×4 sheet).
- **Nothing ply-specific on the form.** There are no thickness, grade (MR/BWR/BWP), brand or sheet-size fields. Item Type offers only Normal / Costly / 8° / 24° storage, which comes from pharmacy.
- **Unit is cut to 3 letters.** SQFT shows as "SQF" in the item list.
- **GST entry is fiddly.** You type SGST 9 and Marg fills CGST 9 and IGST 18. Typing 9 into the total field gives "Tax % Not Allowed".
- **HSN check on save.** Saving without HSN gives "TAX ERROR: Item Tax 9+9% / HSN/SAC Tax 0+0%". You click OK and the item still saves.

## 3. Billing in Marg: size-wise sheets (the main ply feature)

Bill A000001 (Bill-Retail, cash):

1. After you pick the party, the header asks **"Rate in FEET/METER: F / M"**. The rate column header then reads RATE/F or RATE/M.
2. After you pick the item, the footer asks **"Ply: 0.0 X 0.0"**: length × width in feet.inches. I typed 8 × 4.
   - "No Ply Found!" shows if that size isn't in stock. You can still sell it.
3. QTY is the **number of sheets** (3).
4. Marg works out the area and charges the rate per sq ft:

| Sheets | Size | Area | Rate | Value | GST 18% | Bill |
|---|---|---|---|---|---|---|
| 3 | 8 × 4 ft | 96 sq ft | ₹100 / sq ft | ₹9,600 | ₹1,728 (SGST 864 + CGST 864) | **₹11,328** |

- **The area doesn't show on the line.** It shows only QTY 3, rate 100 and amount 11,328.
- **The MRP check uses the wrong base.** "MRP Value" showed ₹360 (3 × 120), so it compares sheets × per-sq-ft MRP.
- **Negative stock is allowed.** The line turns red and the bill still saves.
- **Saving:** a Save Bill / Exit box, then a print menu (Invoice, Estimate, Bank Letter, Packing Slip, Cover Note, Label, Barcode).

**Stock Status** after the sale: TEST PLY 18MM BWP −3, with a "Ply Detail" panel showing `8.00 X 4.00" −3 @ 100`. Stock is kept **per sheet size, counted in sheets**, but the total is labelled SQFT. That label is wrong.

So Marg does do dimension billing for ply. Its help site doesn't document it, which is why the web research missed it. I did not see a cft (L × W × thickness) mode for timber logs or sawn wood.

## 4. Our app today (woodwork shop type)

| Area | Our app | Marg |
|---|---|---|
| Shop type | `Woodwork`: plywood, timber, laminates, fittings; carpenters bring customers; furniture workshops | PLY / CARPET [FEET/MTR WISE] |
| Units | piece, sq_ft, running_ft, cft, metre and more; GSTR UQC mapping (SQF, CBM) | One unit per item plus a number conversion (Conv.Box) |
| Master list | 58 woodwork items: beds, sofas, tables, doors, windows, modular kitchen, plywood/MDF/block board, laminate, timber (cft), fittings, polish, labour | None; you type every item |
| **Sheet size on the bill line (L × W → sq ft)** | **No.** You type the sq ft yourself, or sell per piece | **Yes.** Feet or metre per bill, L × W per line, area × rate |
| **Stock per sheet size** | **No.** One stock figure per item | **Yes.** Ply detail per size |
| **Timber cft from L × W × T** | **No.** Unit cft exists, but no calculator | Not seen |
| Carpenter / mistri commission | **Yes.** Fitter picked on the bill, commission % per fitter, payouts (shared with painters and electricians) | Not seen in this type |
| Site delivery, challan, vehicle | Yes (trade bill: site, vehicle, challan) | Challan → bill, e-way bill prompt over ₹50k |
| Estimate / quotation | Yes (Estimates screen) | Estimate print option; no quotation entry |
| Jobs (furniture making) | Yes (Jobs tile for woodwork) | No |
| Party rate levels A/B/C | Customer discounts and special rates | Rate-A/B/C on the item, per-party special rates |
| Credit limit | Yes | Yes (indicate / strict / stop) |

## 5. Gaps worth building (priority order)

1. **Size-wise sheet billing.** When the unit is sq_ft and a size is entered (L × W in ft or mm, with 8×4, 8×3, 7×4 and 6×3 one tap away), the bill line shows `3 sheets × 8×4 = 96 sq ft × ₹100 = ₹9,600`. This should show the area on the line and the print, which Marg doesn't. Running feet for beading and edge tape works the same way, from length × count.
2. **Stock by sheet size.** Keep sheets per size (like Marg's Ply Detail), and show sheets and sq ft together in stock and in reorder.
3. **Timber cft calculator.** L (ft) × W (in) × T (in) / 144 per piece, × pieces, giving cft × rate. An optional Hoppus mode for round logs: (girth/4)² × L / 144.
4. **Ply attributes as variants:** thickness (4/6/9/12/16/18/19/25 mm), grade (MR / BWR / BWP / Marine), brand. That lets one item have a price per thickness, instead of one item for each.
5. **Fix catalogue HSNs.** The rates checked so far are 18% for all of these (Notification 9/2025-CT(R), unchanged to 31.03.2026); 2026 amendments not yet checked:
   - Veneer 4823 → **4408**.
   - Beading (patti) 4823 → **4409**.
   - Edge band tape 4823 → **3920 or 3921** (PVC).
   - Wood screw 8302 → **7318**.
   - Sofa foam 8302 → **3921 / 9404**.
   - Sofa fabric 8302 → **5407 / 5516**.
   - Wood polish, melamine, PU and varnish 3506 → **3208 / 3209 / 3405**.
   - Fevicol 3506 is correct.
   - Laminate 4823 is right only for paper-based decorative laminate; PVC/acrylic laminate is 3921.
6. **Show the carpenter commission on the bill preview to the owner only.** Keep it off the customer copy. Check whether TDS u/s 194H applies above ₹20,000 a year before adding any TDS feature.

## 6. Built after this check (branch `claude/ply-wood-sizes`)

| Gap | What the app does now |
|---|---|
| 1. Size-wise billing | A **📐 Size (L × W)** button on bill lines whose unit is sq ft, running ft, cft or metre. You enter pieces and the size; the line becomes the total (3 × 8×4 = 96 sq ft) at the per-unit rate. The 8×4, 7×4, 8×3, 7×3, 6×4 and 6×3 sizes are one tap. The line chip, the bill preview and the print all show "3 pcs × 8×4". The server checks the maths and refuses a line whose quantity doesn't match its size. **+ / −** on the line adds or removes one sheet. |
| 2. Stock by size | Each item in sq ft, running ft, cft or metre shows a **Pieces by size** card, e.g. 8×4: 7 pcs · 224 sq ft. Sales take sheets off and supplier bills (📐 on the row) add them; cancelling either reverses it. The owner can count a size on the shelf. |
| 3. Timber cft | The same button on a cft item has two modes. **Sawn** asks length (ft), width (in) and thickness (in): 6 × 12′×6″×2″ = 6 cft. **Round log (Hoppus)** asks length (ft) and girth (in): 12 ft at 48″ girth = (48/4)² × 12 / 144 = 12 cft. |
| 4. Variants | The size grid has a **Ply thickness** set (4 to 25 mm) and a **Ply grades** button (MR, BWR, BWP, Marine), so one tap makes an item per thickness × grade, each with its own price. Brand stays the existing brand field. |
| 5. HSN fixes | Fixed in the woodwork master list: veneer 4408 (sq ft), beading 4409 and edge band 3920 (running ft), wood screw 7318, sofa foam 3921, sofa fabric 5407 (metre, 5%), and polishes 3208. MDF is now 4411 and particle board 4410. |
| 6. Commission on preview | When a carpenter is picked on a bill, the owner sees "<name> earns ₹X on this bill (Y%) · only you see this". It's worked out as bill total × their %, the same as the commission report. It's never printed, and helpers don't see it. |

**Checked in the browser** with a test woodwork shop:
- 📐 on a ply line: 3 × 8×4 → 96 sq ft at ₹95 = ₹9,120. **+** made it 4 sheets (128 sq ft).
- The saved bill prints "96 sq ft · 3 pcs × 8×4".
- The item page showed 8×4 at −3 pcs, then 10 pcs · 320 sq ft after a count.

**Size count corrects total stock:** counting 8×4 at 8 when the books say 10 takes 2 × 32 = 64 sq ft off the item's stock. It shows in the stock history as "Count fix · Size count: 8×4".

**Also checked in the browser:**
- A supplier bill with 📐: 5 × 7×4 = 140 sq ft × ₹70 = ₹9,800. It added 5 pcs of 7×4.
- The round-log mode: 12 ft at 48″ girth came to 12 cft.
- The size screens in Hindi and Gujarati.

The commission line was not clicked through, because the test shop had no carpenter set up.

**Tests:** 848 backend tests (9 new) and 322 frontend tests (6 new) pass.

## 7. Later checks

- **Marg purchase by size, checked in Marg.**
  - The purchase entry asks "Rate in FEET/METER" and the ply size (L × W) on each line, the same as the sale.
  - It shows "available stocks" per size (8.00X 4.00", −3), and the rate column becomes P.RATE/F.
  - It labels stock "−3 SQF" even though that's 3 sheets.
  - Our supplier bill now matches it, and shows the sq ft as well.
- **GST 2026 for wood:** no 2026 change found.
  - Plywood (4412) is still 18% (Notification 9/2025-CT(R), from 22 Sep 2025). Sources: [Tally](https://tallysolutions.com/gst/plywood-hsn-code-gst-rate-classification-invoicing-guide-for-businesses/), [Accountune](https://accountune.com/hsn-code-plywood), [Tax2win](https://tax2win.in/guide/wood-products-and-wood-charcoal-gst-rate-hsn-code).
  - One source says rough timber (4403) went from 5% to 18% on 22 Sep 2025. Our master list already has sawn teak at 18% under 4407.
  - Check the CBIC notification before relying on this.

## 8. Not checked

- Marg metre-mode billing and carpet items.
- Marg's Control Room "Ply" setting (Masters → Marg Setups → Control Room → Batch). The PLY / CARPET business type had already turned ply-wise on.
- GST amendments from 2026 for Chapter 44.
