# BUSY Inventory Books: Stock Ledger, Inventory Registers (Standard / Columnar), Bill Sundry Ledger

Source note: almost all public material is BUSY's own FAQ pages (busy.in/faqs). There is no public full manual page with a column-by-column layout. Anything not backed by a cited source is labelled as inference.

## What does BUSY's Stock Ledger show and what options does it offer?

### Takeaway
The Stock Ledger (Display > Inventory Books > Stock Ledger) is a per-item, transaction-by-transaction movement report over a date range. It can be run Item Wise or Merge Items, for a chosen material centre (godown) or all of them, and in main and/or alternate units. You can add custom columns such as voucher Price. The material-centre version (Item Material Centre Ledger) and the Parameterized Stock Ledger (In/Out per batch or parameter) are sibling reports.

### Cited Findings
- Path: Display > Inventory Books > Stock Ledger. You choose the "Item Wise" or "Merge Items" option. — [busy.in FAQ inventory-books/1](https://busy.in/faqs/inventory-reports/inventory-books/1/), [FAQ inventory-books/2](https://busy.in/faqs/inventory-reports/inventory-books/2/)
- Options: Item Wise, a material centre or "all material centres", the item, the date range, and an option to show both units (main and alternate quantity), so you can check each voucher's quantities. — [FAQ inventory-books/2](https://busy.in/faqs/inventory-reports/inventory-books/2/)
- A custom column with category "Inventory Voucher (Body)" and field "Price" shows the purchase/sale price of each transaction in the stock ledger. — [FAQ inventory-books/2](https://busy.in/faqs/inventory-reports/inventory-books/2/)
- Inventory Books also contains an "Item Material Centre Ledger". — [FAQ stock-status/7](https://busy.in/faqs/inventory-reports/stock-status/7/)
- Parameterized Stock Ledger: Display > Param-wise Reports > Parameterized Closing Stock (Detailed), then pick a parameter and open the Parameterized Stock Ledger, which shows "In" and "Out" details per parameter. — [FAQ inventory-books/6](https://busy.in/faqs/inventory-reports/inventory-books/6/)
- Stock values in inventory reports follow the stock valuation method set in Administration > Configuration > Features/Options > Inventory. — [FAQ inventory-books/4](https://busy.in/faqs/inventory-reports/inventory-books/4/)
- Items marked "Do not maintain stock balance" are left out of stock reports. Wrong balances are fixed with Housekeeping > Update Master Balance. — [FAQ inventory-books/2](https://busy.in/faqs/inventory-reports/inventory-books/2/), [FAQ inventory-books/4](https://busy.in/faqs/inventory-reports/inventory-books/4/)

### Inferences
- The layout is probably the classic one: Date, Voucher type and number, Party, Inward qty, Outward qty, running Balance qty, plus value columns, starting from an Opening row and ending in Closing totals. "Merge Items" probably combines several selected items into one running ledger. This is standard ERP stock-ledger design and is not confirmed by a BUSY page.
- Drill-down from a row to the voucher is BUSY's usual behaviour in reports (Enter on a row), but no source confirms it for this report.

### Gaps
- No official list of the Stock Ledger's columns, or of whether value and running-balance columns are on by default.
- No confirmed filter for item group, party or voucher type inside the Stock Ledger.

## What are the Inventory Registers (Standard and Columnar), and how is the columnar layout configured?

### Takeaway
Inventory Registers Standard (Display > Inventory Books > Inventory Registers Standard) holds the per-voucher-type registers: Sale Register, Purchase Register and others. They are filtered by party or party group and date range, with a "Show value of items" switch that adds item lines with quantity, rate and value. You extend them with saved "Custom Column" formats. The Columnar variant is a user-designed, one-row-per-voucher register built in Administration > Configuration > Columnar Reports.

### Cited Findings
- Path and filters: Display > Inventory Books > Inventory Registers Standard > Sale/Purchase Register. You choose all parties or a party group, then the date range. — [FAQ inventory-books/1](https://busy.in/faqs/inventory-reports/inventory-books/1/)
- Switching on "Show Value of Items" shows the item prices and lines (item details, purchase dates with items). — [FAQ inventory-books/4](https://busy.in/faqs/inventory-reports/inventory-books/4/), [FAQ inventory-books/6](https://busy.in/faqs/inventory-reports/inventory-books/6/)
- The register gives bill no., date, party and quantity, for example in litres. — [FAQ inventory-books/4](https://busy.in/faqs/inventory-reports/inventory-books/4/)
- The accounting sales/purchase registers lack Quantity and Rate. Use the Inventory Registers Standard for item-level detail, or add the fields by custom column. Custom columns need the Standard or Enterprise edition and the user right to add columns. — [FAQ inventory-books (index)](https://busy.in/faqs/inventory-reports/inventory-books)
- To build a Custom Column: Custom Column (top right of the report) > format name > add a column (heading, position, data type, width, decimals, totals, alignment) > category (Item Master, Inventory Voucher Header/Body, Party) and field (for example party mobile, GR/RR no., ITEM_COST_AMOUNT, item sale price, discount amount) > save > reopen with that format. Sub-detail rows are also possible. — [FAQ index](https://busy.in/faqs/inventory-reports/inventory-books), [FAQ inventory-books/2](https://busy.in/faqs/inventory-reports/inventory-books/2/)
- A custom column shows only if its field matches the report's data. Otherwise SQL is needed. — [FAQ inventory-books/13](https://busy.in/faqs/inventory-reports/inventory-books/13.md)
- Columnar configuration: Administration > Configuration > Columnar Reports > create the report with a format name > configure body components > save. The FAQ presents this as the second way to customise sales report columns, and says Basic-edition users can add columns through the Columnar option. — [FAQ inventory-books/4](https://busy.in/faqs/inventory-reports/inventory-books/4/), [FAQ inventory-books/1](https://busy.in/faqs/inventory-reports/inventory-books/1/)
- BUSY lists "Inventory register (Columnar)" and "Bill Sundry ledger" as separate inventory reports. — [FAQ inventory-books/13](https://busy.in/faqs/inventory-reports/inventory-books/13/) (as quoted in search results)

### Inferences
- "Standard" is a fixed-layout register (voucher rows that can expand to item lines). "Columnar" is a one-line-per-voucher grid whose columns the user picks, such as taxable value, each GST head and each bill sundry, in the style of Tally's columnar registers.
- The sub-reports probably follow BUSY's inventory voucher types: Sales, Purchase, Sales Return, Purchase Return, Stock Transfer, Material Issued/Received to/from party, Production/Unassemble, Stock Journal, and Sale/Purchase Challan and Order. None of this is confirmed by a public BUSY page.

### Gaps
- No public source gives the full list of registers under Standard or Columnar. A search for "stock transfer register" or "stock journal register" found nothing; only the Stock Transfer voucher itself is documented ([FAQ 41960](https://busy.in/faqs/workflow-for-material-transactions-in-busy-answerid-41960/)).

## What is the Bill Sundry Ledger and what does it report?

### Takeaway
Display > Inventory Books > Bill Sundry Ledger lists, for one chosen bill sundry, every voucher it was charged on. Bill sundries are bill-level additions or deductions such as freight, discount, service or packing charges. People use it to audit bill-level freight, discount and service charges. Missing amounts usually trace to the sundry's accounting settings.

### Cited Findings
- Path: Display > Inventory Books > Bill Sundry Ledger. Select the bill sundry, for example freight, discount or service charge, to see its entries. — [FAQ account-books/73](https://busy.in/faqs/accounting-reports/account-books/73/), [FAQ inventory-books/13](https://busy.in/faqs/inventory-reports/inventory-books/13.md)
- Bill-level discounts are seen in the Bill Sundry Ledger. Item-level discounts are in Display > Inventory Summary > Item Wise Discount Report. — [FAQ inventory-books/6](https://busy.in/faqs/inventory-reports/inventory-books/6/)
- If freight posted as a bill sundry does not show, check that the bill sundry master has an account set in its Sale accounting settings. — [FAQ answerid 25874](https://busy.in/faqs/posted-a-bill-sundry-of-freight-in-a-sale-voucher-in-busy-but-the-freight-and-forwarding-amount-is-not-showing-up-answerid-25874/)
- Mismatches are fixed by correcting voucher and bill-sundry tagging, then running Housekeeping > Update Master Balance. — [FAQ account-books/42](https://busy.in/faqs/accounting-reports/account-books/42/) (as summarised in search results)

### Inferences
- The likely columns are Date, Voucher type/no., Party and sundry amount, with totals over the date range.

### Gaps
- No public column list, and no confirmation of filters by voucher type or party.

## Known strengths and user complaints

### Takeaway
Strengths: flexible custom-column formats, a columnar designer, parameter, alternate-unit and material-centre views. Recurring complaints, judging by how often the FAQs come up: default registers lack quantity, rate, HSN and GST columns. Custom columns are locked to higher editions. Stock or sundry totals go wrong until masters and tagging are fixed and "Update Master Balance" is run.

### Cited Findings
- Many FAQs ask how to add missing columns (HSN, GST rate, quantity, rate, sale price, mobile, GR/RR). — [FAQ index](https://busy.in/faqs/inventory-reports/inventory-books), [FAQ inventory-books/2](https://busy.in/faqs/inventory-reports/inventory-books/2/)
- Custom columns need the Standard/Enterprise edition. — [FAQ index](https://busy.in/faqs/inventory-reports/inventory-books)
- Stock reports show wrong quantities because of the "Do not maintain stock balance" flag or an opening stock not carried forward. — [FAQ inventory-books/2](https://busy.in/faqs/inventory-reports/inventory-books/2/)

### Inferences
- For a simpler app: give a stock ledger with running balance and voucher drill-down, a register with item lines on/off, and a bill-charges ledger (freight, discount) by default. This avoids the "add a custom column" friction.

### Gaps
- No independent review (G2, forums) found that comments specifically on these reports.
