# Marg ERP 9+ for clothes and fashion retail (India)

Method note: margcompusoft.com product pages failed to load (TLS certificate error), so they are cited from search snippets only. Marg Care (care.margcompusoft.com) articles load, but most steps are in screenshots, so only the first menu steps could be read. No YouTube tutorial titles were found. Treat anything not cited to Marg Care as a marketing claim.

## Size/colour/design variant matrix

### Takeaway
Marg handles garments through a "Garment Setup" that uses the batch/size popup to capture size, colour and design per item. Marg's blog describes a style, size and colour matrix on one billing screen. A true grid-entry screen is not confirmed.

### Cited Findings
- A Marg Care article covers setting items by colour, size and design while making a purchase bill in Garment Setup. It works by enabling the batch/size popup and fixing size, colour and design in the item master. Path starts at Masters > Marg Setups > Control Room. — [Marg Care: set item according to colour/size/design](https://care.margcompusoft.com/margerp/purchase/2618/1/How-to-set-item-according)
- "Size-wise" setup is turned on from Master > Marg Setup > Control Room. — [Marg Care: enable Size-wise](https://care.margcompusoft.com/margerp/size/45865/1/How-to-enable-Size-wise)
- Batch, Size, MRP and Ref columns can be switched on or off in the inventory master. — [Marg Care: enable/disable Batch, Size, MRP, Ref](https://care.margcompusoft.com/margerp/inventory-master/3318/1/How-to-enable-disable-Batch,Size,MRP,Ref-on)
- There is a "Size Stock" (size-wise stock) report article. — [Marg Care: size stock](https://care.margcompusoft.com/margerp/size-stock/43630/1/-How-to-get-Size)
- Marg's blog says billing should "support style, size, and colour matrices on a single screen" and that stock is tracked by size, colour, style, batch/design and brand/category. This is marketing copy. — [Marg blog: garment billing guide](https://margcompusoft.com/m/the-complete-guide-to-garment-billing-software-features-benefits-business-growth-strategies/)
- SaaSCounter lists "Size & Color Management" for Marg ERP 9+ for Garment. — [SaaSCounter](https://www.saascounter.com/products/marg-erp-garment)

### Inferences
- Marg's variant model appears to reuse its pharma-style batch: size, colour and design ride on the batch/size popup rather than separate variant SKUs.

### Gaps
- Exact field names and whether a size by colour grid (rows × columns quantity entry) exists in purchase or sale. The help pages keep this in screenshots I could not read.

## Barcode labels per piece and label printing

### Takeaway
Marg supports batch- and size-wise barcodes, with label formats set through Self Format > Barcode (PRN).

### Cited Findings
- Batch/size-wise barcode: Masters >> Marg Setups >> Control Room > Search in All > "Barcode" > set "Item working style" = R > Esc twice > Yes. — [Marg Care: generate batch/size barcode](https://care.margcompusoft.com/margerp/inventory/110307/1/How-we-can-generate-batch-size)
- The same help site lists "Printing > Barcode" and "Self Format > Barcode(PRN)" topics, which suggests PRN template label printing. Their contents were not read. — same source
- Marg's blog mentions barcode tagging for garment stock. — [Marg blog](https://margcompusoft.com/m/the-complete-guide-to-garment-billing-software-features-benefits-business-growth-strategies/)

### Gaps
- Unconfirmed whether Marg gives one unique barcode per piece (serial) or one per batch/size. The evidence points to batch/size level.

## MRP and price by size

### Takeaway
Size-wise MRP exists and can be printed on the bill format in Garment Setup.

### Cited Findings
- "How to print size-wise MRP in bill format in garment setup": Masters > Marg Setups > Self Format, where the size sequence is entered. — [Marg Care: size-wise MRP](https://care.margcompusoft.com/margerp/gui-format/183444/1/how-to-print-size-wise-mrp-in-bill-format-in-garment-setup-of-marg-software)
- MRP is a column that can be enabled next to Batch and Size in the item master. — [Marg Care](https://care.margcompusoft.com/margerp/inventory-master/3318/1/How-to-enable-disable-Batch,Size,MRP,Ref-on)

### Gaps
- Whether sale rate (not only MRP) varies by size.

## Garment GST 5% vs 18% by price threshold

### Takeaway
From 22 Sept 2025 (56th GST Council, GST 2.0), apparel and clothing accessories up to ₹2,500 per piece are taxed at 5%, and those above ₹2,500 at 18%. Before that, the split was 5% up to ₹1,000 and 12% above. I found no Marg documentation of automatic price-based slab switching.

### Cited Findings
- The 5% threshold rose from ₹1,000 to ₹2,500 per piece, and the rate above ₹2,500 rose from 12% to 18%, effective 22 Sept 2025. — [PIB factsheet](https://pib.gov.in/FactsheetDetails.aspx?Id=150293); [CAclubindia](https://www.caclubindia.com/articles/gst-on-clothes-with-latest-tax-rates-amp-hsn-code-w-e-f-22-sep-25-55551.asp)
- HSN 61 (knitted) and HSN 62 (not knitted) both follow the 5%/18% split. — [BUSY GST rates: garments](https://busy.in/gst-rates/garments/)

### Gaps
- The CBIC notification text was not retrieved. It is likely Notification 9/2025-CT(Rate), but that is unverified.
- Whether Marg switches tax by sale value per piece automatically. Not found, so unconfirmed.

## Schemes, discounts, season sale

### Takeaway
Marg lists item-selected schemes and group-wise discounts. No season or end-of-season sale feature was found.

### Cited Findings
- "Schemes & Offers: You can run the scheme on selected items and run group wise discounts." The Garment edition lists "Discount & Scheme Management". — [SaaSCounter](https://www.saascounter.com/products/marg-erp-garment); [Slashdot](https://slashdot.org/software/p/Marg-ERP-9/)

### Gaps
- Date-bound season sales, buy-X-get-Y and flat-percent-on-brand promotions are unconfirmed.

## Exchange and return at counter

### Takeaway
Marg has Sale Return (credit note) against a bill number, with a mandatory reason, plus a "Replacement Issue" flow. No garment-specific exchange voucher was found.

### Cited Findings
- Transactions > Sale Return > Credit Note: pick from the sold batch or enter items manually, give the bill number, and a reason is mandatory. — [Marg Care: sale return](https://care.margcompusoft.com/Question.aspx/28701/1/sale-return)
- Transactions >> Sale Return >> Modify Cr. Note changes party, quantity and date. — [Marg Care: modify sale return](https://care.margcompusoft.com/margerp/sale-return/35048/1/How-to-modify-sale-return)
- Replacement: first make a credit note for the replaced items, then a replacement issue entry. — [Marg Care: replacement issue](https://care.margcompusoft.com/margerp/replacement-issue/33897/1/replacement%20issue)

### Gaps
- Printed exchange or credit vouchers redeemable at a later sale are unconfirmed.

## Alteration and tailoring job tracking

### Takeaway
No evidence found. Unconfirmed.

### Cited Findings
- None found in searches of Marg Care or product pages. — searches above

### Gaps
- Alteration job cards, delivery dates and tailor assignment are all not found.

## Consignment / sale-or-return from suppliers

### Takeaway
No garment-specific evidence found. Unconfirmed.

### Gaps
- Marg has general purchase return and challan modules, but supplier consignment for garments was not verified.

## Salesperson commission

### Takeaway
Marg supports M.R. (salesman) commission set in the ledger, with item-wise incentive reports under sale analysis. This is general Marg, not garment-specific.

### Cited Findings
- "How to set M.R. Commission" articles cover commission on bills, sale returns and debit notes. — [Marg Care: M.R. commission](https://care.margcompusoft.com/margerp/sale/3930/1/How-to-set-M.R-commission); [Marg Care: inventory M.R. commission](https://care.margcompusoft.com/margerp/inventory/41449/1/How-to-set-M.R-Commission)
- An item-wise sale analysis setting exists. — [Marg Care: sale analysis](https://care.margcompusoft.com/margerp/sale-analysis/95/1/How-we-can-set-item)

### Gaps
- Slab-based or target-based commission is unconfirmed.

## Stock ageing

### Takeaway
No Marg garment-specific stock ageing report was found. Unconfirmed.

### Gaps
- Batch-date-based ageing likely exists in general Marg inventory reports, but this is unverified.

## Loyalty points

### Takeaway
Marg's retail and cloth-shop POS pages list loyalty points that are redeemable on the next purchase.

### Cited Findings
- The cloth shop POS page lists "Allot Loyalty Points to Customers". — [Marg: POS software for cloth shop](https://margcompusoft.com/pos-software-for-cloth-shop.html) (search snippet only)
- The retail page lists loyalty reward points redeemable on the next purchase. — [Marg retail software](https://margcompusoft.com/retail/retail_software.html)

### Gaps
- Earn and burn rules and point value configuration are not found.

## Garment-specific reports

### Takeaway
Marg confirms a size-wise stock report. Colour-wise, brand-wise and slow-mover reports are claimed only in marketing copy.

### Cited Findings
- Size Stock report. — [Marg Care: size stock](https://care.margcompusoft.com/margerp/size-stock/43630/1/-How-to-get-Size)
- The blog claims tracking by size, colour, style, brand/category, low-stock alerts and a focus on fast movers. — [Marg blog](https://margcompusoft.com/m/the-complete-guide-to-garment-billing-software-features-benefits-business-growth-strategies/)

### Gaps
- Exact names of colour-wise and brand-wise sale reports and slow-moving or non-moving reports are unconfirmed.
