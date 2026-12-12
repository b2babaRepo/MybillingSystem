# Weight and pieces in supplier orders: current app and Indian rules

Note: code facts were read directly from the repo (paths relative to backend/src/GroceryKhata.Api or frontend/src). Legal facts are from the rule texts as known (no live web fetch was done this pass); the URLs are the official homes of those texts and should be checked before quoting exact rule numbers.

## What exactly can be stored and entered today?

### Takeaway
Each product has exactly one stock unit (`Unit`), and every quantity in orders, receipts, supplier bills, arrivals and stock movements is a bare decimal in that unit. Bags are the only second measure: an optional `BagSize` per product and an optional `Bags` count beside the quantity on receipts, bills, arrivals, transfers and stock movements.

### Cited Findings
- `Unit` enum (Catalogue/Product.cs:159-182): Piece, Kg, G, Litre, Ml, Packet, Bag, Tonne, Brass, Cft, Metre, Pair, Dozen, Box, Jar, SqFt, RunningFt. No Carton/Case, Strip, Bottle, Tablet, Set, Quintal. — Catalogue/Product.cs
- `PackSize` + `PackUnit` (Product.cs:24-36): what one pack of a packed option holds (e.g. 5 kg); descriptive only, stock still counted in `Unit` (usually Packet). Master list maps kg/g/L/ml items to Packet when sized (Catalogue/MasterItems.cs:416). — Product.cs, MasterItems.cs
- `BagSize` (Product.cs:29-34): "Bought and sold in bags ... Stock stays in the unit; the bags are counted beside it on every movement". Validated 0-100,000 (Catalogue/StockService.cs:133, 202). — Product.cs
- `UnitsPerPack` (Product.cs:100-101): medicines, tablets per strip; stock in strips, loose sale is a fraction. Valid 2-1000 (StockService.cs:127). — Product.cs
- StyleName/Size/Colour exist on product requests (Catalogue/ProductEndpoints.cs:38) for clothes variants; each size is its own product with its own Unit (no size-run/set unit).
- `StockMovement.Quantity` signed decimal in product unit, plus `Bags` (nullable, signed) (Product.cs:192-209). — Product.cs
- `PurchaseOrderLine` (Ledger/PurchaseOrders.cs:67-87): ProductId, Quantity, Rate, Received, ShortClosed, ShortReason. NO unit field and NO bags field. Request `OrderLineRequest(ProductId, Quantity, Rate)` (line 89). — PurchaseOrders.cs
- Goods receipt line `ReceiptLineRequest(ProductId, Quantity, Bags, Damaged)` (Ledger/GoodsReceipts.cs:57); bags validated 0-100,000, 3 decimals (line 141); stock movement written with Quantity and Bags (line 177); arrival rows carry Bags (line 195; Ledger/Arrivals.cs:39); total bags go to Bardana (empty sack) ledger (GoodsReceipts.cs:207, Ledger/Bardana.cs:275).
- Supplier bill `PurchaseLine` (Ledger/Suppliers.cs:69-105): Quantity, FreeQuantity, UnitCost, DiscountPercent, Bags ("paid and free together"). Bill charges can be split by value, Quantity or Bags (Suppliers.cs:185-190, 383-401, 695-700).
- Receipt screen has transport fields (vehicle, bilty, transporter, gross, tare) and compares net weight against the sum of kg lines (frontend/src/screens/SupplierOrders.tsx:271, 334-337).
- Bag check (frontend/src/screens/ProductScreen.tsx:442-450, used in SupplierOrders.tsx:43-50): avg = quantity / bags, compared with BagSize; green within 0.5%, red if short with total shortfall = (size - avg) x bags, amber if over. Shown only on receipt rows (`withBags`), only for products with bagSize.
- Stock statement (Catalogue/StockLedger.cs:40-48, 184-279): item ledger has Bags per line plus running BagBalance, OpeningBags, ClosingBags; summary has BagSize and ClosingBags per item. Stock list also returns Bags (StockService.cs:53-57).
- Goods-in check screen shows pending "qty unit" per line (frontend/src/screens/GoodsInScreen.tsx:13, 207); each barcode scan = +1 unit (line 65).

### Inferences
- An order cannot be placed in bags/cartons and stocked in kg/pieces: the order line has only Quantity in the stock unit. Bags appear only at receipt/bill time, and then only as a side count, not a conversion. A "carton of 24" has no field at all (BagSize is the only multiplier, and UnitsPerPack is medicine-only for loose sale).
- PackSize is per product, so "Atta 5 kg" and "Atta loose kg" are separate products; there is no conversion between them.

### Gaps
- Did not read OrdersPlacedScreen.tsx in full; did not confirm whether the order form shows the unit label next to quantity.

## Where do units get mixed or lost?

### Takeaway
Quantities are summed across products without unit regard in several places; the HSN report groups by UQC correctly, but some units map to a wrong or catch-all UQC.

### Cited Findings
- Receipt-level check sums only lines whose product unit is 'kg' (SupplierOrders.tsx:271); g, tonne, quintal-as-bag lines are ignored, so net weight vs lines can mislead.
- Bill charge split `CostSplit.Quantity` adds `Quantity + FreeQuantity` across all lines regardless of unit (Suppliers.cs:383-386, 699): 10 kg rice and 10 pieces soap get equal weight in the split.
- Bardana total adds bags across all products (GoodsReceipts.cs:207) - fine for sacks, but mixes 25 kg and 50 kg bags.
- Reports keep unit beside per-item totals: TopItem and ItemMargin group by product and carry Unit (Ledger/Reports.cs:349, 480), so per-item totals are safe.
- GSTR-1 HSN table groups by (B2B/B2C, HSN, rate, UQC) and sums quantity within the group (Ledger/GstReturns.cs:44-50); so kg and pcs of the same HSN produce separate rows (correct per GSTN practice).
- UQC map (GstReturns.cs:22-39): Kg KGS, G GMS, Tonne TON, Litre LTR, Ml MLT, Metre MTR, Dozen DOZ, Box BOX, Bag BAG, Packet PAC, Pair PRS, Jar JAR, Piece PCS, Cft CBM, everything else (Brass, SqFt, RunningFt) OTH.
- Cft is mapped to CBM (cubic metres) without converting the number (GstReturns.cs:37): 100 cft would be reported as 100 CBM (should be about 2.83 CBM). SqFt has a matching UQC (SQF) and RunningFt could use FTS? - no; but SQF exists, so SqFt -> OTH loses information.
- Strip medicines (UnitsPerPack) are stocked in Piece/strip and map to PCS; there is no STRIP UQC, so this is acceptable.

### Inferences
- No order, receipt or purchase report found that totals weight and pieces separately (e.g. "total 1,250 kg + 340 pcs + 40 bags"). OrderLineDto (PurchaseOrders.cs:93) has no unit, so any frontend total across lines would mix units.
- E-way bill / invoice export would need UQC per line; the existing Uqc() function can be reused but needs fixing for Cft and SqFt.

### Gaps
- Did not exhaustively check every purchase/order report endpoint (purchase register CSV, Tally export) for cross-unit sums.

## Which UQC codes apply to common kirana, clothes and medical units?

### Takeaway
GSTN's UQC master is a fixed list; GSTR-1 Table 12 (HSN summary) and e-way bills need one of these codes per line.

### Cited Findings (official list - GSTN UQC master / e-way bill "Unit" master: https://docs.ewaybillgst.gov.in/html/formdetails.html and https://tutorial.gst.gov.in/userguide/returns/ ; also CBIC)
- Weight: KGS kilograms, GMS grammes, QTL quintal, TON tonnes, MTS metric ton.
- Volume: LTR litre, MLT millilitre, KLR kilolitre, CBM cubic metres, CCM cubic centimetres.
- Count: PCS pieces, NOS numbers, UNT units, PRS pairs, DOZ dozens, GRS gross, SET sets, TBS tablets, BOX box, BTL bottles, BAG bags, BDL bundles, BKL buckles, BUN bunches, CAN cans, CTN cartons, PAC packs, ROL rolls, TUB tubes, THD thousands, TGM ten gross.
- Length/area: MTR metres, CMS centimetres, YDS yards, SQF square feet, SQM square metres, SQY square yards; OTH others.
- Mapping suggestions: kirana loose -> KGS/GMS/LTR/MLT; sacks -> BAG; quintal -> QTL; cartons/cases -> CTN; packets -> PAC; bottles -> BTL; clothes -> PCS (garments), MTR (fabric), PRS (socks/shoes), SET (suits); medicines -> PCS/NOS for strips, BTL for syrups, TBS if counting tablets, TUB for ointments.
- JAR used by the app (GstReturns.cs:35) - check it is on the current GSTN list; not confirmed.

### Gaps
- Could not fetch the live GSTN UQC list this pass; JAR's presence and the exact newest list should be verified on the GST portal.

## What Legal Metrology requires about weight/count on packs and bills

### Takeaway
Pre-packed goods must declare net quantity in standard (SI) units of weight, volume, length, area or number; loose goods must be weighed on verified instruments in metric units. Retailers re-packing loose goods become "packers" under the rules.

### Cited Findings (Legal Metrology Act 2009 and Legal Metrology (Packaged Commodities) Rules 2011 - https://consumeraffairs.nic.in/legal-metrology ; https://legalmetrology.gov.in)
- Rule 6 (declarations on package): name/address of manufacturer/packer/importer, common name of commodity, net quantity in standard unit of weight or measure (or number), month and year of manufacture/pack, retail sale price (MRP inclusive of all taxes), consumer care details; per-unit sale price (e.g. per kg / per litre / per unit) added by 2021-22 amendments.
- Net quantity: by weight (g/kg) for solids, by volume (ml/L) for liquids, by number for counted goods; where by number, unit count is stated (e.g. "10 N" / "10 U"). Weight/volume plus number can both be stated.
- Standard pack sizes schedule (Second Schedule) for items like atta, rice, edible oil was removed for most commodities by 2022 amendment (packers may use any size but must show unit sale price).
- Permissible errors (Third/Fourth Schedule) set allowed shortfall from declared net quantity per pack size.
- Weighing instruments used in trade must be verified and stamped (Legal Metrology Act 2009, s. 24-33; General Rules 2011); quantities on bills for loose goods must be in metric units (non-standard units like "seer" or "maund" not allowed in transactions - Act s. 10-11).
- Retail exemption: goods weighed/measured in front of the buyer (loose sale) are not "pre-packaged commodities"; packets made by a shop in advance for sale are, and need the declarations.

### Inferences
- For the app: invoices should show quantity with a metric unit, and items packed in-shop (e.g. 1 kg sugar packets) need a label with net quantity, packing date, MRP and unit price; the app currently stores PackSize/PackUnit which could drive such a label.
- Bag weights on supplier challans (50 kg bori) are trade-to-trade; the bag check helps detect short weight against declared bag size but has no legal tolerance table.

### Gaps
- Exact current amendment numbers and dates (2017, 2022, 2024 amendments; per-unit price rule) were not re-verified online this pass.
- E-way bill line fields: from the e-way bill schema, each item needs HSN, product name, quantity, UQC (unit) and taxable value; quantity/unit are mandatory per line - not re-verified online (https://docs.ewaybillgst.gov.in).
