# Weight and pieces in supplier orders: how Indian billing apps handle units

Research date: 2026-11-13. Tool budget was limited (about 15 calls). Many vendor help pages are thin or render poorly, so the Gaps sections are substantial. Unless a source date is given, assume the material is current vendor documentation of unknown date.

## 1. How each app defines units (primary/secondary, conversion, compound, alternate, free qty)

### Takeaway
All six apps follow the same basic model. Each item has one base (primary) unit, plus one alternate unit with a fixed conversion factor. Tally and BUSY go further: Tally has compound units, and BUSY adds a third "packaging" unit. Marg calls the feature "multi-unit" (Unit-1/Unit-2). In every app the base unit locks once transactions exist.

### Cited Findings
- **Tally Prime, simple units:** a simple unit has a symbol, a formal name and up to 4 decimal places; results beyond 4 decimals are rounded. — [Tally Help: Units of Measurement](https://help.tallysolutions.com/units-of-measurement/)
- **Tally Prime, compound units:** a compound unit links two simple units with a fixed factor (Tally's example: Doz of 12 Nos). Units can be chained across levels (mg > g > kg > quintal > tonne). A compound unit can be altered only if no transactions use it. — [Tally Help: Units of Measurement](https://help.tallysolutions.com/units-of-measurement/); [Tally: Creating Compound Units](https://help.tallysolutions.com/article/te9rel53/Creating_Masters/Inventory_Info/Creating_Compound_Units_of_Measure.htm)
- **Tally Prime, alternate units:** set on the stock item (F12 "Use Alternate Units") with a conversion factor between the base and alternate unit. Once set, the alternate unit cannot be altered. — [Tally Help: Units of Measurement](https://help.tallysolutions.com/units-of-measurement/)
- **Tally Prime, bag example:** Tally's help uses rice bags. A bag is nominally 50 kg but may actually weigh 49 or 49.5 kg, so Tally recommends an alternate unit (variable conversion) over a compound unit (fixed conversion). — [Tally: Manage stock item](https://help.tallysolutions.com/tally-prime/inventory/manage-stock-item-tally/) (summarised from search result; worth re-checking on the page)
- **BUSY:** turn on Alternate Units under Settings > Features/Options > Inventory. The item master then takes a main unit, an Alt. Unit, a Con. Factor and a Con. Type, and opening stock can be entered in the alternate unit (Alt. Op. Qty). An optional Packaging Unit adds a third unit with its own sale and purchase price. — [BUSY: Multiple Unit Inventory Management](https://busy.in/accounting-software/multiple-unit-inventory-management/)
- **BUSY:** the alternate unit cannot be changed once the item has been used in a voucher. An alternate unit showing zero prices usually means the factor was entered wrongly. — [BUSY FAQs, inventory features](https://busy.in/faqs/features/inventory-other-features/26/) (search snippet)
- **myBillBook:** tap "+ Alternate Unit" on the item and set a conversion ratio (example: 1 Box = 10 Pieces). The primary unit locks once the item appears in an invoice or stock adjustment; to change it you must delete and recreate the item, which removes its data. The article names use cases including bags of cement and grocery sold by weight. — [myBillBook: Add or Edit Units](https://knowledge.mybillbook.in/articles/5396207-how-to-add-or-edit-units-of-an-item-in)
- **Vyapar:** the path is Items > Bulk Actions > Assign Units, where you pick a base unit and an optional secondary unit with a conversion rate. The secondary unit is needed only for the "unit converter". — [Vyapar: How to Add Inventory Units (video page)](https://vyaparapp.in/videos/how-to-add-inventory-units)
- **Marg ERP:** multi-unit billing ("Sale/Purchase of a single item in more than one Unit") is enabled via Masters > Marg Setups > Control Room. The help example is a strip of 10 tablets. — [Marg Care: enable multi-unit](https://care.margcompusoft.com/margerp/inventory/2001/1/How-we-can-enable-multi)
- **Marg ERP:** the larger unit (the strip) is Unit-2, and the conversion (10) is entered in Item Master. Stock then shows as strips and loose units, e.g. "9:5" meaning 9 strips and 5 tablets. The same setup exists in Marg Books. — [Marg Care: Conversion](https://care.margcompusoft.com/margerp/conversion/168808/1/Conversion); [Marg Books multi-unit](https://care.margcompusoft.com/marg-book/controlsetup/177679/9/how-to-configure-multi-unit-setup-in-marg-books) (both from search summaries)
- **Marg ERP, mandi trade:** Item Master has a "loose" field that can be turned off for mandi trade (Control Room). — [Marg Care: disable loose field](https://care.margcompusoft.com/margerp/inventory-master/95527/1/How-to-disable-loose-field)
- **Marg ERP:** changing the conversion on an item already in use triggers an alert about rates based on conversion. — [Marg Care: conversion alert](https://care.margcompusoft.com/margerp/inventory-master/132491/1/When-change-or-feed-conversion)
- **Khatabook:** I found no Khatabook help page on units or secondary units. The search results pointed to myBillBook instead (a competitor, and the page is myBillBook's own marketing). — [myBillBook vs Khatabook page](https://freetrial.mybillbook.in/billing-alternative-khatabook.html)

### Inferences
- Allowing exactly one alternate unit with a fixed factor is the norm in mobile apps (Vyapar, myBillBook). Desktop ERPs (Tally, BUSY) add more units or variable conversion.
- Locking the base unit after first use is universal. A new app should choose the base unit carefully, e.g. kg for loose items and the piece for packed items.

### Gaps
- Free quantity (scheme qty): I found no sourced details for any app in this pass. Marg and BUSY are known to have a "Free Qty" column in purchase entry, but this is unverified here.
- Khatabook's unit model is unverified.

## 2. Ordering in bags/cartons, stocking in kg/pieces, and the rate basis

### Takeaway
In Tally, BUSY and Marg, the person entering a voucher can type the quantity in either unit, and stock converts to the base unit. Tally also lets you override the conversion on each line ("10 Pkts of 1 Kg"), which suits bags that are not exactly 50 kg. For Vyapar and myBillBook I found no official documentation of purchase-order behaviour with units.

### Cited Findings
- **Tally:** in a voucher, you choose an item with an alternate unit and enter Quantity and Rate. The conversion can be overridden on the line by typing e.g. "10 Pkts of 1 Kg" in the Quantity field. — [Tally: Using Alternate Units in Invoice](https://help.tallysolutions.com/docs/te9rel61/Creating_Masters/Inventory_Info/Using_Alternate_Units_in_Invoice.htm)
- **Tally:** a Purchase Order Summary report exists. — [Tally: Purchase Order Summary](https://help.tallysolutions.com/article/te9rel61/Reports/Display_Inventory_Reports/Purchase_Order_Summary.htm) (not fetched)
- **BUSY:** in a Purchase Voucher the quantity can be entered in the main or the alternate unit, or the packaging unit (e.g. "PACKET") can be picked in the Unit field. BUSY converts with the configured factor. The packaging unit carries its own purchase price. — [BUSY: Multiple Unit Inventory](https://busy.in/accounting-software/multiple-unit-inventory-management/)
- **Marg:** the rate must be entered for the larger unit (the strip), and loose units are priced from it. — [Marg Care: Conversion](https://care.margcompusoft.com/margerp/conversion/168808/1/Conversion) (search summary)
- **Marg:** distributors enter full packs in purchase, while retailers who sell loose can enter the small unit. — [Marg Care: purchase qty](https://care.margcompusoft.com/margerp/purchase/172719/1/If-the-quantity-automatically-gets) (search summary)
- **Vyapar:** saving a purchase bill raises stock automatically. Its inventory guide does not mention secondary units. — [Vyapar: manage stock/inventory guide](https://vyaparapp.in/guides/how-to-manage-stock-inventory-in-vyapar)
- **myBillBook:** "Show Alternate Unit on Invoice" (Settings > Invoice Settings) prints the converted unit on the line, e.g. "Rice – 5 Kg (5,000 Grams)". — [myBillBook: Show Alternate Units on Invoices](https://knowledge.mybillbook.in/articles/4853400-how-to-show-alternate-units-on-invoices)

### Inferences
- The rate basis (per bag vs per kg) is mostly tied to whichever unit is picked on the line, with the price converted by the factor. Marg anchors the rate on the bigger unit, and BUSY gives the packaging unit a separate price.
- Tally's per-line override of the conversion is the only documented handling of variable-weight bags that I found.

### Gaps
- Whether Vyapar's or myBillBook's purchase orders accept the secondary unit and convert the rate: not documented in the sources I found. Needs in-app testing.
- Khatabook purchase orders with units: unverified.

## 3. Reports that total quantity by unit, and how mixed units are shown

### Takeaway
Tally's Stock Summary can show alternate-unit quantities through F12 "Show Alternate Units". It does not print a quantity grand total when items have mixed units, and shows only value. Marg shows stock as "strips:loose". BUSY's Stock Status shows quantities in the configured units. I found no app documenting a report of "total kg vs total pieces across items".

### Cited Findings
- **Tally:** in Stock Summary, F12 "Show Alternate Units" shows quantities alongside the alternate unit. This works only for items that have alternate units. — [Tally: Stock Summary](https://help.tallysolutions.com/tally-prime/inventory-reports/track-your-inventory-stock-summary-tally/)
- **Tally:** when items have different units, the quantity is not shown under Grand Total in Stock Summary. — [Tally: Stock Summary FAQ](https://help.tallysolutions.com/tally-prime/inventory-reports/stock-summary-faq-tally/) (search summary)
- **Marg:** stock is displayed in mixed form, e.g. 9:5 (strips:tablets). — [Marg Care: Conversion](https://care.margcompusoft.com/margerp/conversion/168808/1/Conversion)
- **BUSY:** Reports > Stock Status shows available stock in the configured units. — [BUSY: Multiple Unit Inventory](https://busy.in/accounting-software/multiple-unit-inventory-management/)
- **BUSY:** an FAQ deals with incorrect stock reports for items with main and alternate units. Its fixes are to check the conversion factor, check conversions in vouchers, reconcile physical stock, and export to Excel to cross-check. — [BUSY FAQ 34391](https://busy.in/faqs/fix-incorrect-stock-report-when-configured-main-alternate-unit-inventory-item-answerid-34391/)

### Inferences
- An opening for a new app: a purchase or order report that sums quantity per unit type, e.g. "Total: 1,250 kg + 340 pcs + 12 L". Tally explicitly leaves quantity grand totals blank for mixed units, and the others show per-item figures only.

### Gaps
- Vyapar, myBillBook and Khatabook item-wise purchase report columns (whether they show the secondary unit): not found.
- Unit-wise summaries in Tally purchase/PO registers: not fetched.

## 4. Weighing scales, loose kirana items, and medicine strips

### Takeaway
Marg has the most mature handling of strips and loose tablets. In this pass I found no first-party evidence that Vyapar, myBillBook or Khatabook integrate with weighing scales. Scale-linked billing shows up in dedicated POS products (GoFrugal) and in scale vendors' own apps.

### Cited Findings
- **Marg:** strip/tablet multi-unit selling with stock shown as strips:loose (see Section 1). — [Marg Care](https://care.margcompusoft.com/margerp/inventory/2001/1/How-we-can-enable-multi)
- **GoFrugal (not one of the six apps):** offers barcode-plus-weight billing in one POS. — [GoFrugal weight-based billing](https://www.gofrugal.com/billing-software/barcode-weight-based-billing-pos.html)
- **myBillBook:** markets fruit and vegetable billing with real-time stock tracking of perishables (no scale integration is stated). — [myBillBook F&V](https://mybillbook.in/s/fruits-and-vegetables-billing-software/)
- **Vyapar:** has a vegetable shop billing page (not fetched). — [Vyapar vegetable shop](https://vyaparapp.in/free/billing-software-for-retail-shop/vegetable-shop)
- **Scale vendors:** some sell Bluetooth scales bundled with their own billing apps. — [iScale India](https://iscaleindia.com/products/iscale-i-22-bluetoothcapacity-200kg-x-20g-accuracy-portable-mobile-digital-weighing-scale-with-front-back-double-red-display-detachable-handle-stainless-steel-pan16x16-for-all)

### Gaps
- Scale integration in Vyapar desktop, Marg or BUSY: unverified (Marg is believed to support weighing-scale barcodes, but no source was found).

## 5. Known complaints and limitations

### Takeaway
The documented pain points are units that cannot be changed after first use, conversion errors corrupting stock reports, blank quantity totals for mixed units, and thin documentation in the mobile apps.

### Cited Findings
- **myBillBook:** fixing a wrong primary unit requires deleting the item and all its data. — [myBillBook](https://knowledge.mybillbook.in/articles/5396207-how-to-add-or-edit-units-of-an-item-in)
- **Tally:** alternate units cannot be altered once set, and the 4-decimal cap causes rounding. — [Tally Help](https://help.tallysolutions.com/units-of-measurement/)
- **Tally:** third-party paid add-ons (TDL) are sold to override fixed unit conversions, which suggests users need this. — [IndiaMART listing](https://m.indiamart.com/proddetail/override-fixed-unit-conversisons-tdl-in-tally-prime-2850209817112.html)
- **BUSY:** wrong stock reports come from wrong factors, and the alternate unit cannot be changed after use. — [BUSY FAQ](https://busy.in/faqs/fix-incorrect-stock-report-when-configured-main-alternate-unit-inventory-item-answerid-34391/)
- **Marg:** an alert appears when the conversion of an item in use is changed. — [Marg Care](https://care.margcompusoft.com/margerp/inventory-master/132491/1/When-change-or-feed-conversion)

### Gaps
- No user reviews (Play Store, Reddit) were collected in this pass.
