# Grocery Khata already beats half of BUSY's books

Of BUSY's eight Inventory Books and Inventory Summary reports, Grocery Khata **already matches or beats three** (Stock Ledger, Unmoved Items, Item Critical Level). It **partly covers three** (the Standard registers, Stock Ageing, and Monthly Summary through the period statement). It **lacks two outright**: a Bill Sundry (charges) Ledger and BUSY's user-designed Columnar registers. BUSY's reports are generic, voucher-centred grids that users bend into shape with "custom columns", and those columns are locked to the Standard and Enterprise editions. Ours are opinionated, shop-centred views with value, ABC rank, days of cover and sales-driven reorder built in. Our weaknesses are mostly plumbing. No report filters by godown. Registers come only by month, at bill level, and only as CSV. The ageing report is not true FIFO. Nothing shows month-by-month movement for an item, and nothing lists freight and packing charges across bills. Each of these is a small build on top of the movement and bill-line queries we already run, so the gap can close in a few focused changes without copying BUSY's column designer. One caveat applies throughout: BUSY publishes almost no column-level documentation, so parts of its side below are marked as inference.

## BUSY's menu (user's screenshot)

- **Inventory Books**
  - Stock Ledger
  - Inventory Registers Standard (submenu)
  - Inventory Registers Columnar (submenu)
  - Bill Sundry Ledger
- **Inventory Summary**
  - Monthly Summary
  - Unmoved Items
  - Item Critical Level
  - Stock Ageing FIFO Basis

Screenshot image: save it as busy-inventory/19-inventory-books-menu.png to show it here.

![](busy-inventory/19-inventory-books-menu.png)

Related frame from the BUSY inventory webinar (Inventory Summary menu):

![](busy-inventory/13-inventory-summary-menu.png)

## Four Inventory Books reports trace every unit and rupee

**Stock Ledger** is BUSY's item-by-item movement report for a date range. It runs "Item Wise" or "Merge Items", for one material centre (godown) or all of them, and can show main and alternate units side by side. A custom column (Inventory Voucher Body > Price) adds each voucher's rate ([BUSY FAQ](https://busy.in/faqs/inventory-reports/inventory-books/2/), [BUSY FAQ](https://busy.in/faqs/inventory-reports/inventory-books/1/)). Values follow the valuation method set in configuration. Items flagged "Do not maintain stock balance" are left out, and wrong balances are fixed by running Housekeeping > Update Master Balance ([BUSY FAQ](https://busy.in/faqs/inventory-reports/inventory-books/4/)). Sibling reports include an Item Material Centre Ledger ([BUSY FAQ](https://busy.in/faqs/inventory-reports/stock-status/7/)) and a Parameterized Stock Ledger, which gives In and Out per batch or parameter ([BUSY FAQ](https://busy.in/faqs/inventory-reports/inventory-books/6/)). Shops use the Stock Ledger to answer "where did these units go?" and to check a counted balance against the books. BUSY publishes no column list. The usual Date, Voucher, Party, In, Out, running Balance layout, and drill-down to the voucher, are inferred.

**Inventory Registers Standard** holds the per-voucher-type registers, such as the Sale Register and Purchase Register. You filter them by party or party group and a date range, and a **"Show Value of Items"** switch expands each bill into item lines with quantity, rate and value ([BUSY FAQ](https://busy.in/faqs/inventory-reports/inventory-books/1/), [BUSY FAQ](https://busy.in/faqs/inventory-reports/inventory-books/4/)). They exist because BUSY's accounting registers lack quantity and rate. To add more fields, such as mobile, GR/RR number, item cost or discount, you build saved "Custom Column" formats, and that needs the **Standard or Enterprise edition** ([BUSY FAQ index](https://busy.in/faqs/inventory-reports/inventory-books)). **Inventory Registers Columnar** is the second route: a one-row-per-voucher grid designed in Administration > Configuration > Columnar Reports, which Basic-edition users can also use ([BUSY FAQ](https://busy.in/faqs/inventory-reports/inventory-books/4/)). No public source lists every register under each submenu. The Stock Transfer, Material Issue/Receipt and Stock Journal registers are presumed, not confirmed.

**Bill Sundry Ledger** lists every voucher on which one chosen bill sundry was charged. Bill sundries are bill-level additions or deductions such as freight, packing, service charge or discount ([BUSY FAQ](https://busy.in/faqs/accounting-reports/account-books/73/)). Bill-level discounts are audited here. Item-level discounts go to a separate Item Wise Discount Report ([BUSY FAQ](https://busy.in/faqs/inventory-reports/inventory-books/6/)). The common complaint is freight that does not appear, which traces back to a missing account in the sundry's Sale accounting settings ([BUSY FAQ](https://busy.in/faqs/posted-a-bill-sundry-of-freight-in-a-sale-voucher-in-busy-but-the-freight-and-forwarding-amount-is-not-showing-up-answerid-25874/)). The FAQ volume shows the recurring pain across all four books: default registers miss quantity, rate, HSN and GST columns, and getting them costs either an edition upgrade or a configuration session.

## Inventory Summary turns movements into stock decisions

The four summary reports sit under Display > Inventory Summary in older builds and Reports > Inventory Summary in newer ones ([BUSY FAQ](https://busy.in/faqs/inventory-reports/inventory-summary/1/), [BUSY feature page](https://busy.in/accounting-software/stock-ageing-reorder-management/)). **Monthly Summary** is confirmed only as a menu entry. Its month-by-month opening, inward, outward and closing layout is inferred from the name, not documented. **Unmoved Items** lists items with no transactions between two dates you enter. You can run it for all items, a group, or selected items, with a switch to include zero-stock items. BUSY suggests running it before deleting unused items ([BUSY FAQ](https://busy.in/faqs/inventory-reports/inventory-summary/3/)). "Unmoved" is defined by the date range, not by a days threshold, and BUSY does not say whether the report shows the last movement date or the value.

**Item Critical Level** depends on master data. With Critical Level = Yes on an item, you enter **Minimum, Reorder and Maximum** quantities (with an optional "days" figure), and you can set them per warehouse. The report then sorts items into shortage and excess and can be filtered by item group for a brand-wise view ([BUSY FAQ](https://busy.in/faqs/inventory-reports/inventory-summary/1/)). A Warning Configuration can warn about or block a sale that takes stock below the critical level ([BUSY feature page](https://busy.in/accounting-software/stock-ageing-reorder-management/)). **Stock Ageing (FIFO Basis)** shows how old current stock is, assuming the oldest units leave first. It can be item-wise or group-wise and filtered by item, group, warehouse and item category. It runs as of a chosen date, and "Show Value of Items?" adds values ([BUSY feature page](https://busy.in/accounting-software/stock-ageing-reorder-management/)). BUSY's default ageing slabs are not documented, and Tally's 45/90/180-day defaults should not be assumed for BUSY ([Tally help](https://help.tallysolutions.com/docs/te9rel65/Reports/Display_Inventory_Reports/H.htm)). Our earlier hands-on test also found that BUSY's ageing and unmoved reports add kilograms and pieces into one total and show no value ([earlier review](BUSY%20hands%20on%20gap%20analysis.md)).

## Our reports are smarter but blind to godowns and charges

The table compares each report with Grocery Khata's equivalent, based on a code read of branch claude/jewellery-billing on 2026-12-11.

| BUSY report | Grocery Khata today | Verdict |
|---|---|---|
| Stock Ledger | Item ledger: opening, in, out, running balance, user, linked bill, bags; date range up to 400 days; CSV ([StockLedger.cs](../backend/src/GroceryKhata.Api/Catalogue/StockLedger.cs), [ItemLedger.tsx](../frontend/src/components/ItemLedger.tsx)) | Better, except **no godown filter** and no running value |
| Registers Standard | Sales register CSV and purchase register, both **monthly and bill-level only** ([GstExport.cs](../backend/src/GroceryKhata.Api/Ledger/GstExport.cs), [PurchaseOrders.cs](../backend/src/GroceryKhata.Api/Ledger/PurchaseOrders.cs)); transfers listed on screen without a date filter or CSV ([Godowns.cs](../backend/src/GroceryKhata.Api/Catalogue/Godowns.cs)) | Partial |
| Registers Columnar | None, deliberately ([earlier review](BUSY%20hands%20on%20gap%20analysis.md)) | Do not copy the designer |
| Bill Sundry Ledger | Charges are stored (sale BillChargeKind lines, purchase PurchaseCharge) but **no report lists them** ([LedgerModels.cs](../backend/src/GroceryKhata.Api/Ledger/LedgerModels.cs), [Suppliers.cs](../backend/src/GroceryKhata.Api/Ledger/Suppliers.cs)) | Missing |
| Monthly Summary | Period stock statement (opening, purchased, sold, lost, closing, value) but **no month rows** ([StockStatementScreen.tsx](../frontend/src/screens/StockStatementScreen.tsx)) | Missing |
| Unmoved Items | Stock Health: days since sale and since stock-in, dead/slow/fast, value stuck, ABC; fixed 90-day window ([StockHealth.cs](../backend/src/GroceryKhata.Api/Catalogue/StockHealth.cs)) | Better, but no chosen date range |
| Item Critical Level | ReorderLevel and MaxStock (max worked out from sales if blank), Order Today list with push alerts ([Product.cs](../backend/src/GroceryKhata.Api/Catalogue/Product.cs), [StockAlerts.cs](../backend/src/GroceryKhata.Api/Ledger/StockAlerts.cs)) | Mostly better; no minimum level, no per-godown levels, no shortage/excess table |
| Stock Ageing FIFO | Value bucketed 0–30/31–60/61–90/90+ days by **last stock-in date** ([StockHealth.cs](../backend/src/GroceryKhata.Api/Catalogue/StockHealth.cs)) | Partial; not FIFO, no as-of date |

The pattern is clear. Where BUSY gives a neutral list, we give a judgement. Stock Health ranks items A/B/C, works out turnover and days of cover, and puts a rupee figure on dead stock. Reorder levels come from sales by default instead of sitting as static numbers in the item master. The stock ledger records who made each movement and links to the printed bill, which BUSY's FAQs never mention. Where BUSY gives a choice, we often hard-code. There is no godown filter on the ledger, statement or health screen. The 90-day window is fixed. Registers come only by month. The one place our model is weaker than it looks is ageing: an item restocked yesterday counts entirely as 0–30 days, even if most of its units are a year old. That is exactly the stock FIFO ageing exists to surface.

## Build the cheap, query-only reports first

Nearly every gap reuses data we already store, so none of it needs new entry screens. **The charges ledger** groups bill lines that have no product by charge kind and adds PurchaseCharges, for any date range, with drill-down to the bill. It answers "how much freight did we pass on, and how much did we pay?", which BUSY users get only after fixing sundry account settings. **The godown filter** adds a `godown` parameter to the item ledger, stock statement and Stock Health. That matches BUSY's Item Material Centre Ledger and closes the most visible gap for multi-godown shops. **The item month table** groups the existing movement query by month: twelve rows of opening, in, out, closing and value, per item or per category. **Date-range, item-wise registers** let the sales and purchase registers accept from/to dates (not just a month) and add a "show items" toggle, the same as BUSY's "Show Value of Items", with quantity, rate, HSN and GST on by default, so nobody needs a custom column. Adding a stock-transfer register CSV to the same screen covers BUSY's Standard submenu. A columnar designer is not worth building. A good default set of columns plus the CSV column picker we already have on the stock statement covers what BUSY users fight custom columns to get.

Two improvements are worth more thought. **True FIFO ageing** should walk the inward movements newest-first until it covers the closing stock, then put the remaining quantity and value into age buckets as of a chosen date, filtered by godown. We have both the movements and the cost per line, so this is a query, not a schema change. **Critical level parity** adds an optional minimum level and per-godown levels, and a shortage/excess table (below minimum, at reorder, above maximum, with suggested order = max minus stock minus on order). Our Order Today list already covers most of the need, so this is lower priority. An optional sale-time warning below minimum would match BUSY's Warning Configuration. "Unmoved since" should become a chosen date on Stock Health, keeping the 90-day default.

## Conclusion

BUSY's reports are built for accountants who will configure them. Ours are built for shopkeepers who will not. The right move is not to copy BUSY's flexibility but to remove its friction: give the useful defaults (item lines, HSN, GST, value, godown) without any setup, and keep the judgement layer (ABC, dead value, sales-driven reorder) that BUSY lacks. The two areas where BUSY is genuinely more rigorous, FIFO ageing and godown-wise views, are both cheap for us to match because the movement data already exists.

### Prioritised build list

1. **Godown filter** on the item ledger, stock statement and Stock Health (small; biggest parity gap).
2. **Charges ledger** for sale and purchase freight, packing, hamali and the like, by date range with bill drill-down (small).
3. **Item month table**: per-item or per-category month rows of opening, in, out, closing and value (small).
4. **Registers by date range with item lines**: sales, purchase and stock transfer, with a print layout as well as CSV (medium).
5. **True FIFO stock ageing** as of a chosen date, by value and quantity, per godown (medium).
6. **Unmoved since a chosen date** on Stock Health (small).
7. **Critical level extras**: minimum level, per-godown levels, shortage/excess table, optional sale warning (medium; lower priority).
8. Do not build a columnar register designer.
