# BUSY Inventory Summary reports: Monthly Summary, Unmoved Items, Item Critical Level, Stock Ageing FIFO Basis

Note: BUSY's public documentation for these reports is thin. The main primary sources are the BUSY FAQ pages and one BUSY feature page. Anything below that is not cited is an inference or a gap.

## Where the reports sit (common context)

### Takeaway
All four reports are entries in BUSY's Inventory Summary menu. Older and desktop versions put that menu at Display > Inventory Summary, and newer versions at Reports > Inventory Summary.

### Cited Findings
- Inventory Summary is a list of submenu reports that includes "Monthly Summary" (option 3), "Unmoved item" (option 8), "Item Critical Level" (option 10) and "Stock Aging FIFO basis" (option 11) — [BUSY FAQ](https://busy.in/faqs/inventory-reports/inventory-summary/1/)
- The newer menu path is Reports > Inventory Summary > Stock Ageing (FIFO Basis) / Item Critical Level — [BUSY Stock Ageing & Reorder Management](https://busy.in/accounting-software/stock-ageing-reorder-management/)

### Inferences
- The menu path differs by version (Display menu vs Reports menu), so it is the same report family under a new menu label.

### Gaps
- I found no official per-report column reference or manual PDF.

## Monthly Summary

### Takeaway
BUSY confirms that Monthly Summary exists, but I found no public documentation of its columns or options.

### Cited Findings
- "Monthly Summary" is listed under Inventory Summary — [BUSY FAQ](https://busy.in/faqs/inventory-reports/inventory-summary/1/)

### Inferences
- The name and the menu placement next to stock status suggest a per-item (or per-group) month-by-month table of opening, inward, outward and closing quantities, possibly with values. This is NOT verified.

### Gaps
- Columns, value or quantity options, and filters (item/group, material centre) are undocumented publicly. They need checking in the product or a YouTube demo.

## Unmoved Items

### Takeaway
Unmoved Items lists items with no transactions in a user-entered date range. You can run it for all items, an item group, or selected items, and choose whether to include zero-stock items.

### Cited Findings
- Steps: Display > Inventory Summary > Unmoved Items. Choose all items, a group of items, or selected items. Enter the date range, and set "show zero stock items" to Y to include items that have no stock — [BUSY FAQ p.3](https://busy.in/faqs/inventory-reports/inventory-summary/3/)
- Suggested use: check for unused items before deleting them — [BUSY FAQ p.3](https://busy.in/faqs/inventory-reports/inventory-summary/3/)

### Inferences
- "Unmoved" is defined by the date range (no vouchers between the From and To dates), not by a "days" threshold.

### Gaps
- I could not confirm whether the report shows the last movement date, stock value, or a material-centre filter.

## Item Critical Level

### Takeaway
You set Minimum, Reorder and Maximum levels per item in the item master by enabling Critical Level. The levels can also be set per warehouse, and "days" can also be defined. The report classifies items against these levels to show shortage and excess. Separately, warning configuration can warn about or block sales that take stock below the critical level.

### Cited Findings
- Setup: Administration > Masters > Item > Modify. Set Critical Level = Yes and enter Minimum Level (Qty), Reorder Level (Qty) and Maximum Level (Qty). Days can also be defined — [BUSY FAQ](https://busy.in/faqs/inventory-reports/inventory-summary/1/)
- In the newer UI, the item master has a More section where you enable Critical Level. Critical levels can be configured warehouse-wise — [BUSY feature page](https://busy.in/accounting-software/stock-ageing-reorder-management/)
- The report classifies items by reorder, minimum and maximum level, showing shortages and excess stock. Choose an item group for brand-wise viewing — [BUSY FAQ](https://busy.in/faqs/inventory-reports/inventory-summary/1/)
- Settings > Warning Configuration offers No Action, Warning Only, or Don't Allow when stock reaches or falls below the critical level, applied in a Sales Invoice — [BUSY feature page](https://busy.in/accounting-software/stock-ageing-reorder-management/)
- There is also a separate Reorder Level report with Advanced Filters — [BUSY feature page](https://busy.in/accounting-software/stock-ageing-reorder-management/)
- Reorder level and min/max quantities are set in the item master under "Critical Level" — [BUSY FAQ p.8](https://busy.in/faqs/inventory-reports/inventory-summary/8.md)

### Inferences
- The "days" fields likely express levels as days of consumption, but BUSY does not define this publicly.
- A suggested order quantity (for example, Maximum minus current stock) is plausible, but not confirmed.

### Gaps
- Exact columns, how the "days" levels are calculated, and whether the report suggests order quantities are undocumented.

## Stock Ageing (FIFO Basis)

### Takeaway
This report shows how long current stock has been held, assuming the oldest stock is used first (FIFO). It can be shown item-wise or group-wise, filtered by item, group, warehouse and item category, run as of a chosen date, and optionally show values.

### Cited Findings
- Path: Reports > Inventory Summary > Stock Ageing (FIFO Basis), which opens "Stock Ageing Analysis". Advanced Filters set item-wise or group-wise display. Filters: all items, group or item; all warehouses, a warehouse group or one warehouse; item category. "Show Value of Items?" adds values. A Date Filter sets the as-of date. Column Selection and a summary view are available — [BUSY feature page](https://busy.in/accounting-software/stock-ageing-reorder-management/)
- Purpose: spot old and slow-moving inventory — [BUSY feature page](https://busy.in/accounting-software/stock-ageing-reorder-management/)

### Inferences
- With FIFO, the closing stock is matched to the most recent inward entries. The remaining quantity on each inward entry is then bucketed by its age as of the report date.

### Gaps
- I found no source for the default ageing slabs or how to configure them. TallyPrime's defaults (<45, 45–90, 90–180, >180 days) are a different product and should not be assumed for BUSY — [Tally help](https://help.tallysolutions.com/docs/te9rel65/Reports/Display_Inventory_Reports/H.htm)
