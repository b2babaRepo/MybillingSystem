# Order in bags, stock in kilos, report both

Grocery Khata stores every item in **one stock unit and has no purchase unit**. A supplier order line is a bare number in that stock unit, with no unit field and no bag count. Bags show up later, at goods receipt and on the supplier bill, as a count kept beside the quantity, not as a conversion. No order or purchase report totals weight and pieces separately. In a few places quantities are even added across different units. The rest of the market has settled on one model. Tally, BUSY, Marg, myBillBook, Vyapar, Zoho Inventory, Odoo and ERPNext all keep stock in a single base unit and let you buy or sell in one alternate unit (bag, box, strip, carton) through a fixed conversion factor. The base unit locks once it has been used. Tally adds a per-line override for bags that are not exactly 50 kg. None of the apps documents an order or purchase report that shows "total kg + total pieces + total bags" side by side, and Tally leaves the quantity grand total blank when units are mixed. That report is a real gap Grocery Khata can fill. The build order is:

1. Put a unit and a bag/case count on order lines.
2. Add a "purchase unit plus factor" to products.
3. Make every order and purchase total group by unit.
4. Capture actual weight at receipt as a variance.
5. Fix the GST UQC mapping errors.

## Today the bag is a side count, not a unit

The code is specific. A product has one `Unit`, chosen from Piece, Kg, G, Litre, Ml, Packet, Bag, Tonne, Brass, Cft, Metre, Pair, Dozen, Box, Jar, SqFt and RunningFt. There is **no Carton, Strip, Bottle, Tablet, Set or Quintal** (`Catalogue/Product.cs`). Three fields act as weak multipliers:

- `PackSize`/`PackUnit` describes what one packet holds (for example 5 kg). It is only a description. As a result, "Atta 5 kg" and "Atta loose" are separate products with no conversion between them.
- `BagSize` records the nominal bag weight. Stock is still counted in the unit, and the bags are counted alongside it on each movement.
- `UnitsPerPack` is for medicines only (tablets per strip, valid range 2 to 1000), so that loose tablets can be sold.

The purchase order line (`Ledger/PurchaseOrders.cs`) holds only ProductId, Quantity, Rate, Received and short-close fields. **There is no unit and no bags field**, so a shopkeeper cannot write "order 20 bags" or "order 5 cartons of 24". The goods receipt (`Ledger/GoodsReceipts.cs`) and the supplier bill (`Ledger/Suppliers.cs`) do carry a `Bags` count, and that count feeds the bardana (empty-sack) ledger. The receipt screen also has some good pieces already:

- A bag check (`ProductScreen.tsx`, used in `SupplierOrders.tsx`) that compares quantity ÷ bags with BagSize and shows green, amber or red.
- Gross and tare weight fields from the weighbridge.

The stock statement (`Catalogue/StockLedger.cs`) carries a running bag balance next to quantity. The weight-and-count idea exists, but only from the moment goods arrive.

Units get mixed or lost in four places:

| Where | What happens |
|---|---|
| Receipt net-weight check (`SupplierOrders.tsx`) | Only lines whose unit is `kg` are added up. Gram and tonne lines are silently left out. |
| Bill charge split "by quantity" (`Suppliers.cs`) | Adds `Quantity + FreeQuantity` across all lines whatever the unit, so 10 kg of rice and 10 soaps get the same share of the freight. |
| Bardana total | Adds 25 kg and 50 kg bags together. Fine for counting sacks, but not a weight. |
| GST UQC map (`Ledger/GstReturns.cs`) | Sends Cft as CBM without converting the number, so 100 cft is reported as 100 CBM instead of about 2.83. Sends SqFt to OTH even though an SQF code exists. |

Per-item report rows such as top items and item margin do carry the unit. The GSTR-1 HSN table correctly groups by UQC, so the same HSN sold in kg and in pieces gives separate rows.

## Indian apps converge on base unit plus one alternate unit

Desktop accounting tools have the richest models.

**Tally Prime** offers three kinds of unit ([Tally Help](https://help.tallysolutions.com/units-of-measurement/)):

- **Simple units**, with up to 4 decimal places.
- **Compound units**, which link two units with a fixed factor (for example, a dozen of 12 Nos) and can chain mg > g > kg > quintal > tonne.
- **Alternate units** on a stock item, which cannot be changed once set.

Tally's own help uses a rice-bag example: a bag that is "50 kg" may really weigh 49 or 49.5 kg, so it recommends an alternate unit with variable conversion over a fixed compound unit ([Tally](https://help.tallysolutions.com/tally-prime/inventory/manage-stock-item-tally/)). On a voucher line you can override the factor by typing, for example, "10 Pkts of 1 Kg" ([Tally](https://help.tallysolutions.com/docs/te9rel61/Creating_Masters/Inventory_Info/Using_Alternate_Units_in_Invoice.htm)). Third-party paid add-ons are sold just to get around fixed conversions ([IndiaMART](https://m.indiamart.com/proddetail/override-fixed-unit-conversisons-tdl-in-tally-prime-2850209817112.html)), which shows how much shopkeepers need flexible bag weights.

**BUSY** has a main unit, an alternate unit with a conversion factor, and an optional third **packaging unit** with its own purchase and sale price. A purchase voucher can be entered in any of the three ([BUSY](https://busy.in/accounting-software/multiple-unit-inventory-management/)).

**Marg** is the reference for medicines. The strip is Unit-2 with a factor of 10. The rate is entered per strip, and stock displays as **"9:5" (9 strips and 5 tablets)** ([Marg Care](https://care.margcompusoft.com/margerp/conversion/168808/1/Conversion)). Distributors enter full packs on purchase, while retailers who sell loose can enter the small unit ([Marg Care](https://care.margcompusoft.com/margerp/purchase/172719/1/If-the-quantity-automatically-gets)).

The mobile apps are simpler:

- **myBillBook** allows one alternate unit ("1 Box = 10 Pieces"). It can print both units on the invoice, for example "Rice – 5 Kg (5,000 Grams)" ([myBillBook](https://knowledge.mybillbook.in/articles/4853400-how-to-show-alternate-units-on-invoices)). Its primary unit locks after first use, and fixing a wrong one means **deleting the item and all its data** ([myBillBook](https://knowledge.mybillbook.in/articles/5396207-how-to-add-or-edit-units-of-an-item-in)).
- **Vyapar** assigns a base unit and a secondary unit with a conversion rate ([Vyapar](https://vyaparapp.in/videos/how-to-add-inventory-units)). Its inventory guide does not say whether purchase orders accept the secondary unit ([Vyapar](https://vyaparapp.in/guides/how-to-manage-stock-inventory-in-vyapar)).
- **Khatabook**: no unit documentation was found. Its order behaviour is unverified.

Mobile-app purchase-order handling of units in general still needs hands-on testing.

## ERPs add purchase units, packagings and catch weight

The global ERPs use the same core design, with cleaner separation between units.

**Odoo** groups units into categories and converts only within a category, so kg and pieces cannot convert unless they are linked on purpose. A product has a sales/stock unit and a separate Purchase UoM, so ordering 2 Dozen arrives on the receipt as 24 Units ([Odoo 18](https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/inventory/product_management/configure/uom.html)). It also has **Packagings**: per-product "contains N" records that can be switched on for purchase or for sale. Scanning a packaging barcode adds the full contained quantity ([Odoo 18](https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/inventory/product_management/configure/packaging.html)).

**Zoho Inventory** uses unit groups with conversion rates and a default purchase and sales unit per item. Both can be changed on any transaction. Decimal precision is set per unit and cannot be reduced once used ([Zoho](https://www.zoho.com/inventory/help/settings/unit-conversion.html)).

**ERPNext** has three relevant features:

- A **"Must be Whole Number"** flag on each unit ([ERPNext](https://docs.frappe.io/erpnext/user/manual/en/uom)).
- Separate default purchase and sales units, plus **Weight Per Unit** and **Weight UOM** fields for shipping weight ([ERPNext](https://docs.frappe.io/erpnext/user/manual/en/item)).
- Stock posted in the stock unit whatever was bought: 10 Boxes × 20 = 200 ([ERPNext](https://docs.frappe.io/erpnext/user/manual/en/purchasing-in-different-unit)).

Pricing by weight on top of a count (qty × weight per unit × rate) still needs custom scripts ([Frappe forum](https://discuss.frappe.io/t/weight-based-pricing-calculation-in-erpnext-sales-order-qty-x-rate-x-weight-per-unit/162784)).

For goods sold by count but priced by actual weight ("catch weight"), Dynamics 365 is the reference model. It keeps two units: a count unit for handling, and kg for cost. A **nominal weight** links them, each unit has minimum and maximum tolerances, actual weight is captured at receipt or picking, and gains or losses post to a separate account ([Microsoft Learn](https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/catch-weight-processing)). Truck and capacity planning uses the nominal weight, not the actual ([Microsoft Learn](https://learn.microsoft.com/en-us/dynamics365/supply-chain/warehousing/catch-weight-processing)).

Indian B2B marketplaces publish little on this. **Udaan** has sellers set a minimum order quantity per listing and a minimum order value per order ([Udaan FAQ](https://udaan.com/pages/buyer-faq/md)). **Jumbotail** focuses on staples such as rice, oil and sugar, through a multilingual app ([Deccan Herald](https://www.deccanherald.com/business/a-tech-solution-to-make-kiranas-smart-758539.html)). Neither has public documentation of how it shows case size, price per piece or order weight. That would need to be checked in the apps themselves.

## Reports must never add kilos to pieces

Tally's Stock Summary can show alternate units through F12. When items have different units it **shows no quantity grand total at all**, only value ([Tally](https://help.tallysolutions.com/tally-prime/inventory-reports/track-your-inventory-stock-summary-tally/)). BUSY's own FAQ admits that wrong conversion factors produce wrong stock reports ([BUSY FAQ](https://busy.in/faqs/fix-incorrect-stock-report-when-configured-main-alternate-unit-inventory-item-answerid-34391/)). Zoho calculates stock and amounts in the base unit only ([Zoho](https://www.zoho.com/inventory/help/settings/unit-conversion.html)). None of the reviewed tools documents the report a kirana or wholesale buyer actually wants when booking a truck or checking a challan. That report has three parts:

- A total for each type of unit, for example **"1,250 kg + 340 pcs + 12 L"**.
- The bag and carton counts.
- An estimated load weight, built from a weight-per-piece figure for packed goods.

Indian rules make the unit itself matter, not just the totals:

- **GST filing.** GSTR-1 HSN summaries and e-way bills need a UQC on every line from GSTN's fixed list ([e-way bill docs](https://docs.ewaybillgst.gov.in/html/formdetails.html)). Useful codes include KGS, QTL, TON, BAG, CTN, PAC, PCS, BTL, TBS, PRS, SET and MTR.
- **Legal Metrology.** Pre-packed goods must state net quantity in standard units and show a price per unit. Loose goods must be weighed in metric units on verified scales ([Legal Metrology](https://consumeraffairs.nic.in/legal-metrology)).

These rule details come from the rule texts as previously known and were not re-checked online this pass. Exact rule numbers, and whether JAR is still a valid UQC, should be confirmed on the GST portal before they are relied on.

## Build in five steps, orders first

**Step 1: put units on orders.** Add a unit and a bags/cases count to `PurchaseOrderLine` and its request. Show the unit next to every quantity. Make the order screen and order PDF print one footer total per unit (kg, pcs, L) plus total bags and total cartons. Group the existing receipt net-weight check by weight, converting g, kg, quintal and tonne to kg, instead of only `kg` lines. This is small and fixes the most visible gap.

**Step 2: let products have a purchase unit.** Add one purchase unit per product with a whole-number factor: "Bag = 50 kg", "Carton = 24 pcs", "Strip = 10 tabs". Order, receipt and bill lines can then be entered in either unit, and stock always posts in the base unit. This is the myBillBook/Zoho pattern. Two details:

- **Keep the factor editable on each line, as Tally does**, because Indian bags vary.
- Add Carton, Strip, Bottle, Quintal and Set to the unit list, each with a whole-number flag (ERPNext's idea). Lock the base unit after first use, but offer a guided "change unit" migration, so nobody faces myBillBook's "delete the item" dead end.

**Step 3: rewrite purchase reports to group by unit.** Rework the order, receipt, purchase and supplier-bill reports so that quantities total by unit and are never added across units. Add bag and carton columns. Add an optional **weight per piece** field on packed items so a mixed order can show an estimated load weight for transport. Fix the cost split as well: replace "by quantity" with "by weight" (using the conversions) or "by bags", so freight is shared fairly.

**Step 4: capture real weight at receipt.** Record ordered bags × nominal kg alongside received bags and the actual kg from the weighbridge or scale, and store any short weight as a variance against the supplier. Allow **pricing per kg or per bag**. This is a lightweight version of catch weight. Most packed Indian staples carry a legal net weight, so it matters mainly for open sacks, mandi produce and loose goods.

**Step 5: fix GST and display details.** Correct the UQC map: convert Cft to CBM, map SqFt to SQF, and add QTL, CTN, BTL and SET. Show medicine stock Marg-style as "strips:loose". Print both units on bills, myBillBook-style.

## Conclusion

The competitive point is not unit conversion itself, since every rival has that, but **reporting that is honest about units**. Tally gives up on totals when units mix, and the mobile apps do not document purchase-order units at all. Grocery Khata's existing bag check, bardana ledger and weighbridge fields are already further along than most apps once goods reach the shop. The weak link is earlier, in the order. Most of the value comes from adding a unit and a bag count to the order line and totalling by unit. A full catch-weight or multi-packaging model would add complexity few kirana shops need. Before building step 2, test how Vyapar, myBillBook, Khatabook, Udaan and Jumbotail actually handle purchase-order units in their apps, because their public documentation does not cover it.
