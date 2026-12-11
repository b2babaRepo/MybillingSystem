# ERP and B2B unit-of-measure models (weight vs pieces in procurement)

## Data model: base unit, purchase unit, conversion factor, packaging, rounding

### Takeaway
All three ERPs keep stock in a single base unit and convert any purchase or sales unit into it with a fixed factor. Packaging (case/bag of N) is either a second unit (Zoho, ERPNext) or a separate "packaging" record on the product (Odoo). Rounding is set per unit: a decimal precision, or a "whole number" flag.

### Cited Findings
- Odoo groups units into categories, each with one reference unit. Odoo can convert between units "only if both units belong to the same category", so kg and pieces cannot convert unless a custom category links them. — [Odoo 18 UoM docs](https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/inventory/product_management/configure/uom.html)
- In Odoo, each new unit has a Type (bigger or smaller than the reference unit) and a Ratio. The product's "Unit of Measure" is used for sales and stock, and a separate "Purchase UoM" is used for buying. In the docs' example, buying 2 Dozens shows as 24 Units on the receipt. — [Odoo 18 UoM docs](https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/inventory/product_management/configure/uom.html)
- Odoo Packagings are per-product records with a required "Contained quantity", plus Sales and Purchase checkboxes that control where each one appears. Scanning a packaging barcode at receipt adds the full contained quantity. Reservation can be set to full packagings only, or to allow partial packagings. — [Odoo 18 Packaging docs](https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/inventory/product_management/configure/packaging.html)
- Odoo rounding: the quantity Odoo computes "is always a multiple of" the unit's rounding precision. One Odoo commit changed purchase rounding from UP to HALF-UP because it caused problems at receipt in a different UoM. A second commit set Unit(s) rounding to 1.0 so that fractional purchases are rounded at reception. (These sources are older OCB commits and forum posts.) — [Odoo forum/commits via search](https://git.coopdevs.org/coopdevs/odoo/OCB/-/commit/5b83f7214f3412b303398580a5fe106af4c2f818); [Technaureus blog](https://technaureus.com/blog-detail/odoo-12-rounding-precision-in-uom)
- In Zoho Inventory, a "unit group" has one base unit and target units, each with a conversion rate (how many base units equal one target unit). Each item gets a default sales unit and a default purchase unit, both changeable on any transaction. Stock is tracked in the base unit. Each unit has a decimal precision, which cannot be reduced once the unit has been used. Unit conversion cannot be turned off once enabled, and it is plan-limited. — [Zoho Inventory unit conversion](https://www.zoho.com/inventory/help/settings/unit-conversion.html); [Zoho UoM settings](https://www.zoho.com/inventory/help/settings/uom.html)
- ERPNext: each UOM has a "Must be Whole Number" checkbox that blocks fractions. Conversion rates are stored in a separate UOM Conversion Factor document. — [ERPNext UOM](https://docs.frappe.io/erpnext/user/manual/en/uom)
- An ERPNext Item has a Default (stock) UOM, a Multiple UOMs table with conversion factors (example: 500 Nos = 1 Kg), a Default Purchase UOM, a Default Sales UOM, a Weight UOM, and a Weight Per Unit. — [ERPNext Item](https://docs.frappe.io/erpnext/user/manual/en/item)
- ERPNext posts to the stock ledger in the stock UOM "irrespective of the Purchase UoM selected". In the docs' example, 10 Boxes at a factor of 20 becomes 200 stock units. — [ERPNext purchasing in different unit](https://docs.frappe.io/erpnext/user/manual/en/purchasing-in-different-unit)

### Inferences
- A small-shop app can copy this pattern: base unit per item (pc or kg), optional purchase unit (case/bag) with an integer factor, a whole-number flag per unit, and an optional weight-per-piece field.
- Zoho's per-transaction override of the default unit is useful when a supplier sometimes sends loose items and sometimes sends cases.

### Gaps
- Odoo 18 docs pages I fetched did not state current rounding defaults. Odoo 19 restructured UoM (packagings merged into UoMs, per community reports), but I did not verify this.

## Purchase orders and goods receipts: case/bag ordering, base-unit receiving, weight variance

### Takeaway
ERPs let you order in cases and receive into stock in base units automatically. Weight variance on non-catch-weight items is handled by editing the received quantity, plus a price or quantity difference on the bill. None of the three has a native "ordered kg vs received kg" variance field without customisation.

### Cited Findings
- In Odoo, quantities on a PO in the purchase UoM are converted to the stock UoM on the receipt (2 Dozen becomes 24 Units). — [Odoo UoM docs](https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/inventory/product_management/configure/uom.html)
- One Odoo user bought raw material by weight but received it in cases. The suggested workaround was "Do your goods receipt in KG. We solve the conversion on the vendor bill". — [Odoo forum](https://www.odoo.com/forum/help-1/purchasing-and-receiving-in-packages-with-weight-conversions-259745)
- In ERPNext, weight-based amounts (qty × weight per unit × rate) need custom fields and scripts. Forum users report that totals and taxes still use Qty × Rate. — [Frappe forum](https://discuss.frappe.io/t/weight-based-pricing-calculation-in-erpnext-sales-order-qty-x-rate-x-weight-per-unit/162784); [Frappe forum](https://discuss.frappe.io/t/is-it-possible-to-calculate-sales-order-amount-using-total-weight-instead-of-qty-x-rate-in-erpnext/163880)

### Inferences
- For a kirana app, the simplest receipt design is: order in bags, then at receipt confirm the bag count and optionally enter the actual kg. Store both, and show any short or excess weight as a variance line.

### Gaps
- I did not find Zoho Inventory's documented behaviour for receiving a different quantity than was ordered by weight.

## Reports: totals by weight and pieces, order weight for transport, unit-wise summaries

### Takeaway
ERPNext carries weight per unit and a weight UOM on the item, so order weight can be derived. Mainstream docs say little about mixed-unit report totals. Summing across units is generally avoided, and reports total by stock UOM.

### Cited Findings
- ERPNext's Item fields "Weight Per Unit" and "Weight UOM" exist for shipping weight, separate from the purchase UOM. — [ERPNext Item](https://docs.frappe.io/erpnext/user/manual/en/item)
- In Dynamics 365, capacity calculations (truck/container limits, location loads) use the product's defined "physical handling weight", not the actual captured weight. Load-building workbench is not supported for catch-weight items. — [Microsoft Learn catch weight](https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/catch-weight-processing)
- Catch-weight guidance says the nominal weight is mainly for planning, for example estimating shelf and truck space. — [Cleverence catch weight guide](https://www.cleverence.com/inventory/guides/catch-weight/)
- Zoho docs state that stock on hand, rate and amount are computed in the base unit. The page does not describe reports showing other units. — [Zoho unit conversion](https://www.zoho.com/inventory/help/settings/unit-conversion.html)

### Inferences
- Recommend that reports show separate columns: pieces/cases count and total kg (nominal, plus actual when captured), grouped by unit. Never add kg to pieces. Order weight = Σ qty × weight-per-unit, used for transport planning.

### Gaps
- No official source found on ERPNext's PO-level total net weight field. The search did not confirm a native one, though older versions reportedly had "total_net_weight". I did not verify this.

## Catch weight: nominal vs actual weight, price per kg with per-bag count

### Takeaway
The standard model has two units: a count unit (bag/box) for stock and picking, and a weight unit (kg) for cost and invoice. A nominal weight converts between them, and min/max tolerances apply per unit. Actual weight is captured at receipt or picking, and the invoice is priced on actual weight.

### Cited Findings
- Dynamics 365 setup: a nominal weight conversion between the catch-weight unit (box) and the inventory unit (kg), min/max weight tolerances per unit, and a handling policy for when weight is captured (picking or packing). Gains and losses between inbound and outbound weight post to "Catch weight loss/profit" accounts. Example: 80.1 kg in, 79.8 kg out, with an automatic 0.3 kg adjustment. Order quantity must be kept in the catch-weight unit. — [Microsoft Learn](https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/catch-weight-processing)
- The same docs describe two options for capturing weight on 8 boxes: weigh all 8 together and spread the average, or capture a unique weight for each box using per-unit tags. — [Microsoft Learn](https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/catch-weight-processing)
- Vendor guides say quotes show an estimated weight (pieces × average weight) that is re-priced from captured actuals on delivery. Billing at nominal weight when units are heavier causes "giveaway". Many ERPs support only one UOM per SO/invoice line, which forces manual conversion. — [Cleverence](https://www.cleverence.com/inventory/guides/catch-weight/); [Bista Solutions](https://www.bistasolutions.com/resources/blogs/catch-weight-management-in-food-distribution/); [Advantive](https://www.advantive.com/?p=4746)
- Odoo has catch weight only as a third-party app module, not in core. — [Odoo Apps catchweight](https://apps.odoo.com/apps/modules/19.0/catchweight)

### Inferences
- For Indian staples (for example a 25 kg rice bag or a 15 L oil tin), most packed bags have legal net quantity, so catch weight matters mainly for loose produce or open sacks. A lightweight version would be enough: count bags, nominal kg per bag, optional actual kg, and price per kg or per bag.

### Gaps
- No Indian-market source found on how kirana wholesalers (mandi) invoice actual vs nominal sack weight.

## How B2B apps (Udaan, Jumbotail etc.) show MOQ, case sizes and weight

### Takeaway
Public evidence is thin. Udaan uses a seller-set MOQ per listing plus an MOV per seller order. Jumbotail focuses on staples but has no public UI documentation on case or weight display.

### Cited Findings
- Udaan buyer FAQ: each seller sets a Minimum Order Quantity that can vary by listing, and a Minimum Order Value applies per seller per order. Buyers can ask a seller to lower either. (This is from the search snippet. The fetched page body did not render the text.) — [Udaan buyer FAQ](https://udaan.com/pages/buyer-faq/md)
- Secondary sources say Udaan supports orders as low as INR 3,000. — [Inc42](https://inc42.com/features/how-high-can-udaan-fly-blueprint-revival/)
- Jumbotail mainly sells staples (rice, edible oil, sugar) plus FMCG through an Android app in Kannada, Malayalam, Hindi and English, and delivers with its own logistics. — [Deccan Herald](https://www.deccanherald.com/business/a-tech-solution-to-make-kiranas-smart-758539.html); [Business Standard](https://business-standard.com/article/companies/how-grocery-marketplace-jumbotail-is-preparing-kirana-stores-for-the-future-119062300798_1.html)
- General B2B buying advice says to check whether a price is per piece, per case or per kg, and to verify pack size. — [macmyths guide](https://macmyths.com/what-is-udaan-and-how-does-its-b2b-marketplace-work/) (low-authority source)

### Inferences
- A likely pattern, based on the MOQ/MOV model and staples focus, is listings priced per pack/case with a unit price shown, and ordering in multiples of the MOQ. This is not confirmed from screenshots.

### Gaps
- No official screenshots or docs found on how Udaan or Jumbotail display case size, per-piece price, or order weight. Checking in-app would be needed. Other kirana supply apps (ElasticRun, Jio Mart Partner, Superk) were not researched because of the time budget.
