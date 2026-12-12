# BUSY Accounting: Item Master, Party Master and Inventory

Scope: BUSY (Busy Infotech, India), current desktop release (BUSY 21 line), as of Dec 2026. The sources are mostly busy.in FAQ and feature pages. Most FAQ pages carry no version number, and some still use older menu paths ("Administration > Configuration > Features and Options"). Newer feature pages use "Settings > Features/Options". Treat menu paths as varying by version.

## What fields does each master have and in what format?

### Takeaway
Most item-master fields only appear after you switch them on globally under Features/Options > Inventory. These include alternate unit, batch, serial, parameters, MRP-wise pricing and critical levels. Each one is then enabled per item. Account (party) master fields include GSTIN with online validation, Type of Dealer, opening balance as Dr/Cr, credit days and credit limit (the limit must be enabled first). Price category works as a pricing structure, not a free field.

### Cited Findings
**Item master**
- Alternate unit: enable it under Administration > Configuration > Features and Options > Inventory tab ("Alternate unit of item"), then enter the alternate unit and its conversion factor in the item master. A wrong conversion factor makes alternate-unit prices show as zero. — [BUSY FAQ](https://busy.in/faqs/configurations/master-configuration/161/); [BUSY FAQ](https://busy.in/faqs/configurations/master-configuration/174/)
- HSN/SAC: entered in the item master's HSN/SAC field, which has a "Validate" button next to it. You can add several descriptions per HSN via Miscellaneous Data Entry > Update HSN/SAC Description (HSN code + description + unit). — [BUSY FAQ](https://busy.in/faqs/configurations/master-configuration/38/); [BUSY FAQ](https://busy.in/faqs/configurations/master-configuration/25/)
- Pricing: the "Treat MRP as Sale Price" option (under the Inventory tab's item pricing mode) uses MRP as the sale price during voucher entry. — [BUSY FAQ](https://busy.in/faqs/features/inventory-other-features/31.md)
- Sale price can be calculated from the purchase price: tick the setting in configuration, then choose a calculation option when saving the item. — [BUSY FAQ](https://busy.in/faqs/features/inventory-other-features/9/)
- MRP-wise details: enabled per item in the item master, so that each MRP carries its own sale price. — [BUSY FAQ](https://busy.in/faqs/features/inventory-other-features/46.md)
- Self-valuation price: entered in the item master and used to value closing stock under the Self Evaluation method. — [BUSY FAQ](https://busy.in/faqs/features/inventory-other-features/44.md)
- If you do not maintain MRP, you can enable entering purchase and sale prices separately. — [BUSY FAQ](https://busy.in/faqs/currently-maintain-mrp-busy-what-need-enable-entering-purchase-sale-prices-separately-answerid-29915/)
- Batch: switched on per item, with Mfg date, Expiry date or Expiry days, opening quantity, and a batch numbering type (Manual/Automatic). — [BUSY Batch & Expiry](https://busy.in/accounting-software/batch-expiry-inventory.md)
- Parameterized details and BCN/Barcode Number: these are toggles on the item master once the feature is enabled. — [BUSY Product Variant](https://busy.in/accounting-software/product-variant-inventory.md)
- Serial numbers: when you save an item with serial numbers on, a "serial wise details" window asks for Manual or Automatic numbering. The Basic edition has no serial numbers. — [BUSY FAQ](https://busy.in/faqs/how-to-maintain-the-serial-number-feature-in-busy-answerid-63084.md); [BUSY FAQ](https://busy.in/faqs/features/inventory-parameter-batch-serial-number/58.md)
- Critical/reorder levels: set per item, optionally per godown (warehouse-wise). — [BUSY Stock ageing & reorder](https://busy.in/accounting-software/stock-ageing-reorder-management.md)

**Account / party master** (Administration > Masters > Account)
- GSTIN field with an online validation option. For a registered party, Type of Dealer must be "Registered". — [BUSY FAQ](https://busy.in/faqs/configurations/master-configuration/67/); [BUSY FAQ](https://busy.in/faqs/configurations/master-configuration/137/)
- Op. Bal field: negative figures are not allowed, so you pick Dr or Cr. Opening balance changes are only allowed at the start of the financial year. — [BUSY FAQ 15](https://busy.in/faqs/configurations/master-configuration/15/); [FAQ 169](https://busy.in/faqs/configurations/master-configuration/169/); [FAQ 162](https://busy.in/faqs/configurations/master-configuration/162.md)
- Credit days: a field at the top right of the account master. You can configure BUSY to block billing once credit days are exceeded. — [BUSY FAQ 44](https://busy.in/faqs/configurations/master-configuration/44/)
- Credit limit: enable it first under Features and Options > Accounts, then define it in the account master. — [BUSY FAQ 130](https://busy.in/faqs/configurations/master-configuration/130/)
- Price category: shown as a column in the account list via "select fields". Pricing can be either category-wise item prices assigned to parties, or a party-wise price structure. — [BUSY FAQ 36](https://busy.in/faqs/configurations/master-configuration/36/); [BUSY FAQ](https://busy.in/faqs/configurations/other-configurations/44/)

### Inferences
- The pattern is "global feature switch, then a per-master toggle, then a pop-up detail window during voucher entry". This is a good model for an app that wants trade-specific fields without cluttering the screen.

### Gaps
- I found no full official field list for the item master. Item group, main/alt unit fields, GST rate/tax category field, item-wise discount, price list columns and opening stock value format are all unconfirmed. From general knowledge, not sourced: BUSY uses a "Tax Category" master for GST rates, and the item master has Sale/Purchase/MRP/Min Sale price and Sale/Purch discount fields. Verify these before relying on them.
- I did not find sources for the party master's billing/shipping address fields or a state field. GST place of supply in BUSY is normally derived from state, but this is unconfirmed.

## How are stock transfer, batch, serial, expiry, and BOM done step by step?

### Takeaway
Each of these is a configuration switch followed by a detail window during voucher entry. Stock Transfer is its own voucher between Material Centres (godowns). Batch, expiry, serial and parameter details are captured in pop-up windows on purchase and sales lines. BOM drives production vouchers. Physical stock and unassembly were not documented in what I found.

### Cited Findings
- **Multi-godown:** enable "multi godown inventory" under Features and Options > Inventory, then create Material Centres in Masters. — [BUSY FAQ](https://busy.in/faqs/configurations/inventory-voucher-entry/29/)
- **Stock transfer:** Transactions > Stock Transfer > Add. Enter the date, the From and To material centres and the items, then save. Serial numbers stay attached during transfers, so each one can be traced. — [BUSY FAQ](https://busy.in/faqs/configurations/inventory-voucher-entry/29/); [BUSY FAQ 48](https://busy.in/faqs/features/inventory-parameter-batch-serial-number/48.md)
- **Batch/expiry setup:** Settings > Features/Options > Inventory > enable Batch Details. Choose the Mfg/Expiry date format and an expiry warning period, and set the action for expired batches. You can also turn on optional batch-wise MRP/sale price and duplicate-batch or negative-stock warnings. Drug licence number is under "Show More Features". — [BUSY Batch & Expiry](https://busy.in/accounting-software/batch-expiry-inventory.md)
- **Batch entry:** on a purchase, after qty/unit the "Item Batch Details" window opens (batch no., qty, mfg, expiry). On a sale, you select the batch, and batch barcode scanning is supported. Reports: Batch-wise Stock, Expiring Batches, and "Batch On Account" (unallocated batch quantities). — [same](https://busy.in/accounting-software/batch-expiry-inventory.md)
- **Serial:** "Display > Serial Number Wise Details > account serial number entries" lists vouchers missing serial numbers. A serial-wise closing stock report shows whether a serial is in stock or sold. — [BUSY FAQ 63084](https://busy.in/faqs/how-to-maintain-the-serial-number-feature-in-busy-answerid-63084.md)
- **Parameterized (size/colour):** enable Parameterized Details, which allows up to 5 parameters. Each parameter has a name, a type (Open = typed in, Predefined = dropdown) and a maximum character length (e.g. 10/20). Optional MRP, Sales Price and Barcode per variant. Turn on Parameterized + BCN in the item master. Purchase: type the values. Sale: pick from a dropdown. Reports: Advanced Inventory > Parameterized Stock and BCN Stock. — [BUSY Product Variant](https://busy.in/accounting-software/product-variant-inventory.md)
- **BOM/production:** multi-level BOMs and alternate BOMs per product. A Production Planning report compares BOM needs with godown stock. Production records material issue, actual consumption, loss/scrap/by-products, and batch mfg/expiry. Job work uses challans, matched receipts and job-work registers for the quarterly job-work return. "Production and stock journal entries" exist, but the page gives no mechanics. — [BUSY Manufacturing](https://busy.in/accounting-software/manufacturing.md)
- **Reorder:** item critical level is set per item or per godown, with a warn or restrict action. Item Critical Level and Reorder Level reports are under Reports > Inventory Summary. — [BUSY Stock ageing & reorder](https://busy.in/accounting-software/stock-ageing-reorder-management.md)

### Inferences
- Serial and batch numbers carry through transfers, so in BUSY's model the batch/serial identity belongs to the stock row, not to the godown.

### Gaps
- I found no source for the physical stock voucher (stock-take and adjustment), unassembly, or the exact BOM master screen (consumed and generated items, quantities). From general knowledge, not verified: BUSY has "Physical Stock", "Stock Journal", "Production" and "Unassemble" vouchers, plus a BOM master with raw material and finished goods rows.

## What restrictions apply on edit/delete?

### Takeaway
You cannot delete a master that any voucher uses. You must first remove it from those vouchers. Units cannot be changed once an item has vouchers. Deletion cannot be undone, depends on user rights, and audit trail blocks voucher deletion.

### Cited Findings
- You cannot delete an item or account used in any voucher. Remove it from all entries first, or delete the related data. — [BUSY FAQ 10](https://busy.in/faqs/data-specific/deletion-master-voucher/10/); [FAQ 3](https://busy.in/faqs/data-specific/deletion-master-voucher/3/)
- Delete path: Administration > Masters > Item > Modify > F8. BUSY advises taking a backup first, because a deleted master or voucher cannot be undone. — [BUSY FAQ 13](https://busy.in/faqs/data-specific/deletion-master-voucher/13/); [FAQ 9](https://busy.in/faqs/data-specific/deletion-master-voucher/9/)
- Sub-users without delete or modify rights cannot delete vouchers or modify item masters. — [BUSY FAQ 18](https://busy.in/faqs/data-specific/deletion-master-voucher/18/); [FAQ 174](https://busy.in/faqs/configurations/master-configuration/174/)
- With the Audit Trail feature on, vouchers cannot be deleted. — [BUSY FAQ 14](https://busy.in/faqs/data-specific/deletion-master-voucher/14/)
- An item's main or alternate unit cannot be changed once the item is used in vouchers. — [BUSY FAQ](https://busy.in/faqs/configurations/master-configuration/174/)
- Opening balance can only be edited at the start of the financial year. — [BUSY FAQ 162](https://busy.in/faqs/configurations/master-configuration/162.md)

### Inferences
- Copy for the app: block deleting a used master (offer "deactivate" instead), lock units after the first transaction, and gate edit/delete by role.

### Gaps
- Not confirmed: whether BUSY offers a "block/inactive master" flag, or whether merging masters is possible.
- I used the FAQ URLs listed in the search results. Individual FAQ numbers may not match each claim exactly, because several were cited from search summaries rather than fetched pages.
