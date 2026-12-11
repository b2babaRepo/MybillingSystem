# Unit choice on a fast POS billing screen (bag/case vs loose)

## How do POS systems present unit/pack choices?

### Takeaway
There are three main patterns. (1) Each unit is a separate "variation" with its own price and barcode (Square). (2) Tapping the item opens a popup with packaging buttons, a quantity stepper and an "Add single unit" escape (Odoo add-on). (3) A unit/second-unit column or button on the bill line (Marg, Odoo multi-UoM add-ons, Vyapar's base/secondary unit). Stock is always kept in one base unit and converted.

### Cited Findings
- Square for Retail "Sell by units": one item is sold by case of 12, bundle of 6 or single. Each unit "will be selectable as variations during checkout", each can have its own SKU/GTIN barcode, and all units draw from one stock count via a conversion (12 candles = 1 case). Purchase orders and counts use only the first unit. — [Square Community](https://community.squareup.com/t5/Product-Updates/Sell-by-units-and-stock-conversion-for-retail/ba-p/350755)
- Square: new items default to unit type "per item"; a weight unit is assigned per variation. — [Square Help: Sell items by weight](https://squareup.com/help/us/en/article/6694-sell-items-by-weight)
- Odoo core packaging: a packaging (for example "6-pack") is defined per product with a contained quantity. It appears as an option on sales and purchase order lines, and scanning a packaging barcode adds that many units. — [Odoo 18 docs: Packaging](https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/inventory/product_management/configure/packaging.html)
- Odoo 18 "POS Product Packaging" add-on: tapping a product opens a popup with packaging buttons showing name and unit count (the selected one highlighted), a +/- package quantity, a live summary (packages, total units, total price), Confirm/Cancel, and a red "Add Single Unit" button. The order line shows total units (for example 36 units) with a sub-line "3 x Box". — [Odoo Apps: pos_product_packaging](https://apps.odoo.com/apps/modules/18.0/pos_product_packaging)
- Odoo multi-UoM POS add-ons put a UoM button on each order line to switch unit. A community workaround defines a "Box of 12" UoM so POS can sell 1 Unit or 1 Box. — [Odoo Apps: oe_pos_multi_uom](https://apps.odoo.com/apps/modules/18.0/oe_pos_multi_uom); [Odoo forum](https://odoo.com/forum/help-1/selling-individual-products-and-by-the-box-283979)
- Marg ERP "Multi Unit Billing": sell a strip or a loose tablet. A Decimal setting controls whether loose quantities are allowed, a Conversion value is set, and the rate of the larger unit is entered. The billing window has a 2nd-unit (Box/Strip) column where the cursor stops, which can be hidden. There is also an option to print the quantity in both units on the bill. — [Marg Care: multi unit](https://care.margcompusoft.com/margerp/inventory/2001/1/How-we-can-enable-multi); [Marg: cursor on 2nd unit](https://care.margcompusoft.com/margerp/batch/181759/1/if-cursor-does-not-wait-on-2nd-unit-box-strp-while-creating-purchase-bill-then-how-to-resolve-it-in-marg-software); [Marg: print qty of both units](https://care.margcompusoft.com/margerp/gui-format/181709/1/how-to-print-qty-of-both-unit-in-bill-format-of-chemist-setup-in-marg-software); [Marg: unit-wise rate window](https://care.margcompusoft.com/margerp/inventory/53275/1/how-to-enable-unit-wise-rate-window-while-billing-in-marg-software)
- Vyapar: items have a base unit plus an optional secondary unit with a conversion rate (unit converter). — [Vyapar video: add inventory units](https://vyaparapp.in/videos/how-to-add-inventory-units)
- QuickBooks and Sage use the same model: buy by case, stock and sell by each, with a fixed relationship (24 bottles per case). — [QuickBooks](https://quickbooks.intuit.com/learn-support/en-us/help-article/product-preferences/use-single-multiple-units-measure-items/L5eHnWuOR_US_en_US); [Sage 50](https://communityhub.sage.com/ca/sage_50/b/sage_50_ca_supporthub_blog/posts/inventory-unit-of-measure-by-joseph-kho)
- Lightspeed (ShopKeep) "unit priced items" have a set price per unit of measurement. — [Lightspeed support](https://shopkeep-support.lightspeedhq.com/hc/en-us/articles/47480041379995-Unit-Priced-Items)

### Inferences
- For a kirana counter, the Odoo-popup pattern fits "tap item, pick Bag or Loose" best. The Marg column pattern fits keyboard-heavy laptop billing. Square's separate-barcode-per-unit approach suits scanning.
- Showing both the pack count and the base quantity on the line ("3 x Box / 36 units") is an established display.

### Gaps
- I couldn't load Shopify POS, Zoho POS or Petpooja Retail docs on per-line unit switching. Vyapar's on-invoice display of the secondary unit wasn't documented in what I found. Tally's compound-unit syntax page didn't render.
- The Lightspeed X/R-Series multi-UoM (case vs single) docs weren't found.

## Patterns for weighed goods

### Takeaway
Every system I found stores a price per kg (or lb). The cashier taps the item and types the weight on a keypad, or a connected scale fills it in, and line total = price/kg × weight. Label-printing scales print a barcode that encodes the item and price.

### Cited Findings
- Loyverse: "Sold by" = Weight with a price per kg/lb. At the register, tap the item and enter the weight (for example 2.8), and the system computes price × weight. — [Loyverse Help](https://help.loyverse.com/help/how-sell-items-weight)
- Square: enter the weight manually, use a connected scale, or use a label-printing scale (weigh, print a barcode label, scan it). With a scale connected, manual weight entry is blocked. Units are g/lb/oz in the US and kg in AU. Tare support conflicts between regions (the US article mentions a Tare button; the AU article says tare isn't supported). — [Square US](https://squareup.com/help/us/en/article/6694-sell-items-by-weight); [Square AU](https://squareup.com/help/au/en/article/6694)
- LS Central requires a scale item's sales unit to be the weight unit and raises an error otherwise, with a defined quantity precision. — [LS Central](https://help.lscentral.lsretail.com/Content/Localization/NA/Scale-Item-Quantity-Precision.htm)

### Inferences
- Quick chips (500 g / 1 kg / 5 kg) aren't documented in these vendors' docs, but they are a natural shortcut on top of keypad entry.

### Gaps
- I found no vendor documentation of weight quick-chips or of a mixed "2 bags + 5 kg" entry on a single line. Odoo's packaging popup supports packages only, plus a separate single-unit add. Mixed quantity may need two lines or a compound field (as Tally-style compound units suggest, but that is unverified).

## Evidence on unit errors and making the unit obvious

### Takeaway
I found little hard data on cashier unit mistakes. Vendor and ERP sources do show that a wrong unit flows straight into the bill value, and that unit/price-unit mismatches are a known bug class. Printing both units on the bill (Marg) and the pack sub-line (Odoo add-on) are the mitigations I found.

### Cited Findings
- SAP: an item with two units (bottle, box) at different retail prices is valued at the price registered at the cash point, so a wrong unit at the till gives a wrong sale value. — [SAP Help](https://help.sap.com/doc/saphelp_470/4.7/en-US/12/086128470311d1894a0000e8323352/content.htm)
- Dynamics AX hotfix: price multiplied instead of divided by the price unit (a unit-conversion bug). — [Microsoft](https://support.microsoft.com/en-US/servicing/dynamics/ax/hotfix/2017/02/price-of-an-item-is-incorrect-in-retail-pos-if-the-price-unit-field-in-the-trade-agreement-is-specif)
- Oracle: lines ordered by Case/Each but priced by Pound caused invoicing problems. — [Oracle community](https://community.oracle.com/CustomerConnect/discussion/893730/send-different-item-to-ar-based-on-uom-code-of-the-order-line)
- Manual keying when an item won't scan creates room for error. — [KORONA POS](https://koronapos.com/blog/scanner-accuracy-laws/)
- Baymard: 86% of sites don't show a price per unit for products sold in different quantities. Showing both the pack price and the per-unit price helps comparison. — [Baymard: price per unit](https://baymard.com/blog/price-per-unit)

### Inferences
- A line like "2 बोरी (100 kg) @ ₹X/बोरी" follows Marg's dual-unit printing and Baymard's unit-price guidance. The unit should always appear next to the quantity, never only in a column header.

### Gaps
- I found no published study quantifying wrong-unit billing rates at counters.

## Accessibility and speed

### Takeaway
Quantity controls work best as +/- buttons together with a typable field, updating on both after a short delay. Defaults come from the item setup (Square's first unit, Square's default "per item"). I found no vendor documentation of remembering the last unit per customer.

### Cited Findings
- Baymard: buttons, or buttons plus a text field, fix most quantity-selector issues. Auto-update with about a 200–300 ms delay so two-digit typing works. Don't rely on "minus" to remove an item, because users try it. — [Baymard: auto-update quantity](https://baymard.com/blog/auto-update-users-quantity-changes); [Baymard guideline 2151](https://baymard.com/guidelines/2151-cart-quantity-selector-design)
- Baymard grocery add-to-cart research covers inline quantity steppers on product cards. — [Baymard: grocery add-to-cart](https://baymard.com/blog/grocery-add-to-cart-buttons)
- Marg's billing grid moves the cursor through a 2nd-unit field, a keyboard-first flow that can be switched off when not needed. — [Marg Care](https://care.margcompusoft.com/margerp/batch/181759/1/if-cursor-does-not-wait-on-2nd-unit-box-strp-while-creating-purchase-bill-then-how-to-resolve-it-in-marg-software)

### Inferences
- Recommended: the item's default unit (configurable) is preselected. Bag/Loose chips are at least 44–48 px. On laptop, the Tab order is qty → unit, or a single-key toggle. Remembering the last unit per item is a reasonable extension.

### Gaps
- I didn't find sources for keyboard shortcuts in Vyapar or Petpooja unit switching, or for per-customer unit memory. Tap-target size guidance (Apple 44 pt, Material 48 dp) wasn't fetched in this session.
