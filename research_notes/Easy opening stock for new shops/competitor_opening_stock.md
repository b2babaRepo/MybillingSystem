# Competitor opening-stock and stock-count flows

## How do Indian billing/inventory apps let a new shop enter opening stock?

### Takeaway
Indian apps enter opening stock in two main ways. One is a quantity field on the add-item form. The other is a bulk Excel upload that sends many items at once, where stock is an optional column. Mid-year corrections go through an "adjust stock" or "physical stock" entry. None of the sources found document scanning barcodes to build opening stock.

### Cited Findings
- **Vyapar, import path:** Go to Utility/Items, then Import Items, then upload Excel. You map Excel columns to Vyapar fields, check any "Error" rows, preview, and confirm only the valid items. — [Vyapar Excel inventory page](https://vyaparapp.in/free/inventory-management-software/excel)
- **Vyapar, batches by Excel:** Batch-tracked items can be imported through Excel. You repeat the same item name to add several MRP, size and stock quantity rows. — [Vyapar video](https://vyaparapp.in/videos/how-to-import-batches-through-excel); [Vyapar batches guide](https://vyaparapp.in/guides/how-to-add-item-batches-serial-numbers-in-vyapar)
- **Vyapar, quantity and rate per item:** Vyapar's guidance says to set the quantity and purchase rate you currently hold for each item. It warns that getting this right once at the start is far easier than reconciling later. — [itforsme how-to (third party)](https://www.itforsme.in/how-to/use-vyapar-for-inventory-management); [Vyapar glossary: opening stock](https://vyaparapp.in/glossaries/inventory/what-is-opening-stock)
- **Vyapar, stock adjustment and automatic updates:** The item details screen has "Adjust Stock" for damaged or lost goods. Stock goes down automatically on a sale invoice and up on a purchase bill. — [Vyapar stock guide](https://vyaparapp.in/guides/how-to-manage-stock-inventory-in-vyapar); [Vyapar automatic stock update](https://vyaparapp.in/use-cases/automatic-stock-update)
- **Vyapar, units:** An item can have a base unit, a secondary unit and a conversion rate, for example 1 box = 12 bottles. — [Vyapar units video](https://vyaparapp.in/videos/how-to-add-inventory-units)
- **myBillBook, bulk upload:** Go to Items, tap the Bulk Upload icon and choose an .xlsx file. A sample template is offered. Required columns are Item Name, Sales Price and Purchase Price. Optional columns are HSN, GST and stock quantity, in any order. The limit is 5,000 items per file. A matching item name updates the existing item. Serialised or batched items need manual setup afterwards. — [myBillBook KB](https://knowledge.mybillbook.in/articles/0441947-how-to-add-items-in-bulk-using-mybillbook)
- **Tally Prime, opening balance in the item master:** The opening balance in the stock-item master can only be entered as of the books-beginning date. For a later date, use a Physical Stock voucher (Alt+G, Create Voucher, Ctrl+F7) and enter the counted quantity per godown. Book stock is then adjusted to match. — [Tally stock items FAQ](https://help.tallysolutions.com/tally-prime/inventory/stock-items-faq/); [Tally: update physical stock](https://help.tallysolutions.com/?p=193740)
- **Marg ERP, opening stock:** Opening stock is entered under Masters > Opening Balances > Stock Openings. Another route is Stock Receive with the "Stock Feeding (Opening)" ledger. For a physical-versus-system mismatch, you enter the physical quantity and Marg works out and posts the difference. — [Marg Care: feeding opening stock](https://care.margcompusoft.com/margerp/opening-balances/102/1/How-we-can-feed-opening); [Marg Care: physical stock](https://care.margcompusoft.com/Question.aspx/99/1/phy)
- **Zoho Inventory/Books, opening stock in imports:** The import file carries "Opening Stock" and "Opening Stock Value (Rate per Unit)" columns. For a bulk update, export the items, edit the file and re-import it with Overwrite. — [Zoho Books KB](https://www.zoho.com/us/books/kb/items/enter-opening-stock-of-item.md); [Zoho Inventory bulk import FAQ](https://www.zoho.com/inventory/kb/general-overview/bulk-import.html)
- **Zoho, known issue:** A community user reports that initial stock fields were not filled in on import, although they appear when an item is created by hand. — [Zoho community](https://help.zoho.com/portal/ar/community/topic/not-able-to-import-item-with-track-inventory)
- **Khatabook and OkCredit:** Both offer only light stock tracking: low-stock alerts, and stock updated automatically from sales and purchases. No detailed opening-stock flow is documented. — [OkCredit llms.txt](https://okcredit.in/llms.txt); [Khatabook App Store listing](https://apps.apple.com/us/app/id6633420817)

### Inferences
- The common Indian pattern is a form field or an Excel template, followed by a per-item adjust or count voucher. That is accountant-style rather than shopkeeper-style.
- Excel import assumes the shop has a PC and spreadsheet skills, which many kirana owners do not.

### Gaps
- No primary documentation was found for Busy, GoFrugal, Swipe or Dukaan opening-stock screens. They were not researched in depth before the usage limit.
- It is not confirmed whether Vyapar's Adjust Stock screen accepts quantities in the secondary unit.
- It is not confirmed whether the Vyapar and myBillBook templates label the stock column "opening stock".

## How do global POS systems make stock counting easy?

### Takeaway
Global POS systems treat counting as a session. You scan or type counts, which can be split by category or across several devices. The system shows expected versus counted, and a review-and-approve step applies the differences. They separate partial (cycle) counts from full counts, because a full count sets uncounted items to zero.

### Cited Findings
- **Square for Retail, plans and count types:** Counting is available on the Plus plan only. It offers full counts and cycle counts, and Square recommends counting each variation at least every 90 days. Items can be scanned with a barcode scanner or the iPhone/iPad camera. — [Square help 7401](https://squareup.com/help/gb/en/article/7401-inventory-counting-with-square-for-retail)
- **Square, full counts:** A full count can be filtered by category and can use several devices. On approval, uncounted variations are set to 0, so Square recommends cycle counts to avoid this. Review happens in the app or the Dashboard. — [Square help 8249](https://squareup.com/help/ca/en/article/8249-conduct-full-inventory-counts-with-square-for-retail); [Square help 8250](https://squareup.com/help/us/en/article/8250-review-and-approve-a-full-inventory-count)
- **Square, stock conversion ("sell by"):** Square links a case or pack to its units, so stock can be received by the case and sold by the unit. — [Square help 7237](https://squareup.com/help/gb/en/article/7237-stock-conversion-sell-by)
- **Lightspeed Retail, three count methods:** (1) Scan with a barcode scanner, where each re-scan adds one. (2) Use a printed count list, then key in the counts. (3) Import a CSV/XLSX file with ID and Count columns. After that, Reconcile Inventory applies the differences. — [Lightspeed Retail help](https://retail-support.lightspeedhq.com/hc/articles/229129948)
- **Lightspeed, partial counts:** A partial count covers one brand, type or supplier. The "Missed" list can be filtered by category, tag or brand. — [Lightspeed X-Series partial counts](https://x-series-support.lightspeedhq.com/hc/articles/360000308015-Partial-Inventory-Counts) (the page returned 403 when fetched; content taken from the search snippet)
- **Lightspeed, scanning and cycle counts:** Lightspeed supports simultaneous counts on several devices, a quick-scan mode and the free Lightspeed Scanner app. Its blog recommends cycle counting by section without closing the store. — [Lightspeed blog: reconciliation](https://www.lightspeedhq.com/blog/inventory-reconciliation/); [Lightspeed blog: cycle counting](https://www.lightspeedhq.com/blog/cycle-counting/)
- **Loyverse:** Loyverse's Advanced Inventory supports full or partial stocktakes with a barcode scanner or by hand. Counts reconcile expected and actual stock for all or selected items. — [Loyverse Advanced Inventory](https://loyverse.com/advanced-inventory)
- **Odoo, Physical Inventory:** Under Inventory > Operations > Physical Inventory you type a Counted Quantity. The difference from On Hand shows immediately. You then click Apply on one line or Apply All with a reason, and the move is logged in the adjustment history. — [Odoo docs](https://www.odoo.com/documentation/15.0/applications/inventory_and_mrp/inventory/management/inventory_adjustments/count_products.html); [Odoo 17 count products](https://www.odoo.com/documentation/17.0/th/applications/inventory_and_mrp/inventory/warehouses_storage/inventory_management/count_products.html)
- **Shopify, stocktakes:** Shopify's Stocky stocktakes take counts by hand or by barcode scanner, then adjust levels. Third-party apps add cycle counts that do not zero uncounted items, multi-user counting, one-click rollback (Tallyo), and holding changes for review (Webin). — [Shopify help: Stocky stocktakes](https://help.shopify.com/en/manual/products/inventory/stocky/stocktakes); [Stock Take app](https://apps.shopify.com/stock-take); [Tallyo](https://apps.shopify.com/stocktake-cycle-count)

### Inferences
- Features that make counting easy:
  - category or section filtering
  - scanning where each scan adds one
  - multi-device counting
  - expected versus counted shown live
  - a "missed items" list
  - review before apply
  - partial counts that never zero uncounted items
- A new kirana could use the same count-session flow for its first opening stock. It would count one category at a time, save partial progress, and start every item's expected quantity at 0.

### Gaps
- Loyverse's step-by-step category filter was not confirmed.
- No vendor documentation was found that shows counting in "cases + loose units" during a count, as opposed to item setup.

## Do apps offer guided stock setup, sample data or skip-and-come-back?

### Takeaway
The sources reviewed showed no clear evidence of a guided "set up your stock" checklist in any of these products.

### Cited Findings
- Re-importing with Overwrite (Zoho), and myBillBook updating items whose names match, are the nearest thing to "come back later and fill stock". — [Zoho FAQ](https://www.zoho.com/inventory/kb/general-overview/bulk-import.html); [myBillBook KB](https://knowledge.mybillbook.in/articles/0441947-how-to-add-items-in-bulk-using-mybillbook)

### Inferences
- A guided, skippable stock-setup checklist looks like an open opportunity. This is unverified.

### Gaps
- Onboarding checklists and sample data were not researched directly, because the research was limited by time and usage. No sources were found.

## What pain points do reviews show about opening stock?

### Takeaway
Little direct review evidence exists. What there is points to duplicate items being hard to fix, a learning curve, and data errors on import.

### Cited Findings
- A Vyapar reviewer on G2 says deleting duplicate inventory items is nearly impossible without erasing historical data. — [G2 Vyapar reviews](https://www.g2.com/products/vyapar/reviews)
- A Capterra reviewer says new users need time to understand Vyapar's features. — [Capterra Vyapar](https://www.capterra.com/p/180579/Vyapar/reviews/)
- Zoho users report opening-stock fields not being filled in on import. — [Zoho community](https://help.zoho.com/portal/ar/community/topic/not-able-to-import-item-with-track-inventory)
- Square counts are behind the paid Plus plan, so stock counting is a paid feature there. — [Square help 7401](https://squareup.com/help/gb/en/article/7401-inventory-counting-with-square-for-retail)

### Inferences
- Duplicate-safe imports, where a matching name updates the existing item as myBillBook does, plus easy undo or rollback, address the real complaints.

### Gaps
- No Play Store, Reddit or YouTube evidence was gathered. No review measured how long opening-stock entry takes for a kirana with thousands of items.
