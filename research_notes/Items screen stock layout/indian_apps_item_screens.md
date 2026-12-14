# How Indian billing and inventory apps lay out their Items and stock screens

Research done 2026-12-13 with about 15 web searches and fetches. Most sources are vendor help pages, which describe features and settings but rarely the exact layout of the list. Screenshots and videos could not be viewed with the tools available. Any claim about layout that is not cited is listed under Gaps.

## 1. Layout: list and detail split view, and the phone version

### Takeaway
Of the cloud apps, only Zoho has documentation clear enough to describe its layout: a list with filters, and clicking an item opens its own detail page. Vyapar's guides say that clicking an item shows its detail with sales and purchase history. The Tally, BUSY and Marg desktop ERPs are not built around an item screen. They show stock through reports such as Stock Summary and Stock Status.

### Cited Findings
- Vyapar: clicking an item opens "Item Details", which shows a running history of that item's sales and purchases. The same view has an "Adjust Stock" option that needs a reason. — [Vyapar guide](https://vyaparapp.in/guides/how-to-manage-stock-inventory-in-vyapar)
- Vyapar: "if you click on any item then you are able to check sale price, purchase price, stock quantity, stock value and transactions made by that particular item" (as quoted in search results). — [Vyapar low stock / features pages](https://vyaparapp.in/use-cases/low-stock-alerts)
- Zoho Inventory: clicking an item name opens its details page. The top of that page has an edit (pencil) icon and an "Adjust Stock" button. A "More" button holds Mark Inactive/Active, Add to Group, Clone and Delete. — [Zoho item managing](https://www.zoho.com/inventory/help/items/item-managing.html)
- TallyPrime: stock at a glance comes from the Stock Summary report (Alt+G > Stock Summary). It shows closing quantity, rate and value by stock group or item. — [Tally Stock Summary](https://help.tallysolutions.com/tally-prime/inventory-reports/track-your-inventory-stock-summary-tally/)
- BUSY: stock is viewed through Display > Stock Status. — [BUSY FAQ stock status](https://busy.in/faqs/inventory-reports/stock-status/1/)

### Inferences
- Simple apps for small shops (Vyapar, myBillBook) put an item list first, with a detail view one tap away. The ERPs depend on reports. A friendly app should follow the Vyapar and myBillBook pattern.

### Gaps
- I could not confirm from documents whether Vyapar desktop and myBillBook web show the list and detail side by side. From memory, Vyapar desktop shows the item list on the left with the selected item's prices, stock and transactions on the right, but no source I fetched confirms this.
- No source describes how the phone layout differs from the desktop one for any of these apps.
- VedBill: no search results at all. I could not find the product or its documentation.
- Khatabook: no Khatabook inventory documentation turned up.

## 2. List columns, badges and colours

### Takeaway
myBillBook shows a Stock Value card at the top of the Items page and a stock value for each item. Zoho has a Low Stock filter. None of the sources describe colour badges for low, out-of-stock or negative stock.

### Cited Findings
- myBillBook: a "Stock Value" card sits at the top of the Items / Inventory dashboard. Its info icon explains how the value is calculated and links to "Change settings". The page shows both the stock value of each item and the total. — [myBillBook stock value with/without tax](https://knowledge.mybillbook.in/articles/0497559-how-to-choose-stock-value-with-or-without-tax-in)
- myBillBook marketing page lists these item fields: image, name, category, item code, description, stock quantity, stock value, selling price, purchase price, MRP and wholesale price. It also says you can filter by type and see the low-stock items in a category. — [myBillBook inventory software](https://mybillbook.in/inventory-management-software)
- Zoho Inventory: the filter tab at the top left of the Items module includes a "Low Stock" view. — [Zoho item managing](https://www.zoho.com/inventory/help/items/item-managing.html)
- Tally: by default, Stock Summary leaves out items whose closing balance is zero. — [Tally Stock Summary](https://help.tallysolutions.com/tally-prime/inventory-reports/track-your-inventory-stock-summary-tally/)

### Inferences
- A useful pattern is a summary card (total stock value, with a tooltip explaining the method) plus a filter chip for low stock.

### Gaps
- No source gives the exact column order or describes red or amber badges for any app.
- No source says how negative stock is displayed.

## 3. Detail panel contents

### Takeaway
Zoho has the richest detail page: an Overview plus Transactions, Batch, Serial, History and Adjustments sections, and stock shown as on hand, committed and available. Vyapar shows prices, quantity, value and a transactions list. myBillBook lets you choose whether stock value uses the purchase or sale price, with or without tax.

### Cited Findings
- Zoho item details has these sections: Overview (item, sales, purchase and stock info, plus price lists), Serial Numbers, Batch Details (quantity in and quantity available for each batch), Transactions (filter by type and status), History (actions with timestamps) and Adjustments. — [Zoho item details](https://www.zoho.com/inventory/help/items/item-details.html)
- Zoho shows Accounting Stock and Physical Stock. Each has Stock on Hand, Committed Stock and Available for Sale (on hand minus committed). A Stock Locations section shows each warehouse. — [Zoho item details](https://www.zoho.com/inventory/help/items/item-details.html); [Zoho stock tracking mode KB](https://www.zoho.com/inventory/kb/items/stock-tracking-mode.html)
- myBillBook: stock value is the chosen price times the current quantity. The choices are purchase or sale price, with or without tax, and the default is purchase price with tax. This setting also feeds the Stock Summary report, the Low Stock Summary report and P&L. — [myBillBook stock value article](https://knowledge.mybillbook.in/articles/0497559-how-to-choose-stock-value-with-or-without-tax-in); [myBillBook sales/purchase price](https://mybillbook.featurebase.app/en/help/articles/0031201-how-to-calculate-stock-value-using-sales-price-or-purchase)
- myBillBook: each item has a Low-Stock Quantity threshold, set in the Stock section of the item's edit form. — [myBillBook low stock alerts](https://knowledge.mybillbook.in/articles/6353775-how-to-enable-low-stock-alerts-in-mybillbook)
- Vyapar: each item has a Minimum Quantity, and items at or below it appear in a Low Stock Alert window or widget. — [Vyapar low stock guide](https://vyaparapp.in/guides/how-to-set-a-low-stock-alert-in-vyapar)
- Vyapar item settings cover categories, HSN/SAC, item-wise tax and discount, barcode, batch, MRP and expiry columns, and godown or location tracking. — [Vyapar features blog](https://vyaparapp.in/blog/vyapar-app-features/); [Vyapar guide](https://vyaparapp.in/guides/how-to-manage-stock-inventory-in-vyapar)

### Inferences
- A small shop's detail view needs at least: sale and purchase price, GST and HSN, current quantity (in both units), minimum level, stock value (stating which basis is used), category, and recent transactions.

### Gaps
- The exact on-screen order of fields in Vyapar's and myBillBook's detail views is unconfirmed.

## 4. Primary and secondary units

### Takeaway
All of the apps support a base unit plus an alternate unit with a conversion. The ERPs have known trouble displaying mixed-unit stock. Marg shows it as "9:5" (9 strips and 5 pieces), and users of BUSY and Marg often ask support why stock in one unit looks wrong.

### Cited Findings
- Vyapar: Settings > Item lets you set a base unit, a secondary unit and a conversion rate, with defaults that individual items can override. — [Vyapar features blog](https://vyaparapp.in/blog/vyapar-app-features/)
- Marg: stock for a multi-unit item can show as "9:5", meaning 9 strips and 5 pieces. A Control Room setting decides whether the item list shows mixed units or a single unit, and wrong-looking stock is usually caused by the "Qty*Conversion" display setting. — [Marg multi-unit](https://care.margcompusoft.com/margerp/inventory/2001/1/How-we-can-enable-multi); [Marg single-unit display](https://care.margcompusoft.com/margerp/sale/183542/1/if-stock-display-in-single-unit-while-billing-then-how-to-resolve-it-in-marg-software)
- BUSY: the Stock Status report has a choice of whether to show figures in the main or the alternate unit. If the alternate unit is chosen, the main-unit quantity may not appear. Unit mismatches are a common FAQ. — [BUSY stock status FAQs](https://busy.in/faqs/inventory-reports/stock-status/8/); [BUSY fix incorrect stock alt unit](https://busy.in/faqs/fix-incorrect-stock-report-when-configured-main-alternate-unit-inventory-item-answerid-34391/)
- TallyPrime: Stock Summary has a "Show Alternate Units" option that shows the quantity together with the alternate unit. Compound units (for example dozens of numbers) are a separate feature. — [Tally Stock Summary](https://help.tallysolutions.com/tally-prime/inventory-reports/track-your-inventory-stock-summary-tally/)

### Inferences
- Showing "27 PCS = 2 CTN 3 PCS" by default, with clear unit labels rather than Marg's bare "9:5", would avoid the confusion that BUSY and Marg users take to support.

### Gaps
- No source shows exactly how Vyapar or myBillBook display secondary-unit stock in the list. myBillBook does not document whether the low-stock threshold is in the primary or secondary unit.

## 5. Movement history and quick actions

### Takeaway
A transactions list for each item is standard (Vyapar, Zoho). So is an Adjust Stock action from the detail view. Delete is blocked or risky once an item has transactions.

### Cited Findings
- Vyapar: the item detail lists sales and purchases. "Adjust Stock" adds or reduces quantity and needs a reason. The Item Detail report shows sale, purchase, adjustment and closing quantity by date. — [Vyapar guide](https://vyaparapp.in/guides/how-to-manage-stock-inventory-in-vyapar); [Vyapar features blog](https://vyaparapp.in/blog/vyapar-app-features/)
- Zoho: Edit, Adjust Stock, Clone, Mark Inactive, Add to Group and Delete. Bulk delete only works on items with no transactions. Export, Validate HSN/SAC and Update GST Rates are in the list's top-right menu. — [Zoho item managing](https://www.zoho.com/inventory/help/items/item-managing.html)
- Zoho: the Transactions tab filters by type and status, and the History tab records each change with a timestamp. — [Zoho item details](https://www.zoho.com/inventory/help/items/item-details.html); [Zoho item transaction history](https://www.zoho.com/us/inventory/kb/items/item-transaction-history.md)

### Gaps
- No source describes a print-barcode quick action on the item screen for Vyapar or myBillBook.

## 6. Filters, search and summary totals

### Takeaway
The confirmed patterns are a low-stock filter (Zoho), a stock value total card (myBillBook), and a low-stock widget on the dashboard (Vyapar). Low-stock reports exist in Vyapar and myBillBook.

### Cited Findings
- Vyapar dashboard has a Low Stock Alert widget. A "Show Low Stock Dialogue" setting turns on a pop-up. Reports > Low Stock Summary shows the quantity and value of items below their minimum. — [Vyapar low stock guide](https://vyaparapp.in/guides/how-to-set-a-low-stock-alert-in-vyapar); [Vyapar features blog](https://vyaparapp.in/blog/vyapar-app-features/)
- myBillBook says it sends low-stock alerts on WhatsApp and in the dashboard (marketing claim). — [myBillBook inventory page](https://mybillbook.in/inventory-management-software)
- Swipe's store listing claims live stock, filters by expiry and batch, categories and low-stock alerts. — [Swipe on Microsoft Store](https://apps.microsoft.com/store/detail/swipe-billing-app/XPDF94GCVBDHSZ)

### Gaps
- Sort options and the behaviour of search are not documented for any app. I found no source for Dukaan.

## 7. Praise and complaints in reviews

### Takeaway
I found little direct evidence. Vyapar reviews mention that duplicate items are hard to delete and batch editing is limited. Its inventory tracking is rated about average on Capterra, from very few ratings. BUSY and Marg support FAQs suggest that alternate-unit display is a recurring cause of confusion.

### Cited Findings
- A G2 reviewer said it is "nearly impossible" to delete duplicate items in Vyapar without losing history. Another asked for more ways to edit batch details. — [G2 Vyapar reviews](https://www.g2.com/products/vyapar/reviews)
- Capterra rates Vyapar's Inventory Tracking 3.7, from only 3 reviewers. — [Capterra Vyapar](https://www.capterra.com/p/180579/Vyapar/reviews/)
- A ProfitBooks review says basic stock tracking works, but complex cases are weaker. — [ProfitBooks Vyapar review](https://profitbooks.net/vyapar-review/)
- BUSY and Marg have several support articles about stock showing wrongly with alternate units or not showing at all. — [BUSY FAQ](https://busy.in/faqs/fix-incorrect-stock-report-when-configured-main-alternate-unit-inventory-item-answerid-34391/); [Marg current stock not showing](https://care.margcompusoft.com/margerp/current-stock/168741/1/if-current-stock-does-not-show-then-how-to-resolve-it-in-marg-software)

### Inferences
- The two biggest friction points are merging or deleting duplicate items and making mixed-unit stock readable.

### Gaps
- I could not read Play Store reviews directly, and I found no myBillBook or Khatabook reviews about their item screens.
