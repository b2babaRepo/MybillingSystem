# Desktop billing apps in India: how the fast, keyboard-first counter screen works (Marg, Busy, Tally Prime, GoFrugal, Logic ERP, RetailGraph)

Note: this is a short pass of about 12 tool calls. Many keystroke details below come from vendor help pages. Items marked [UNVERIFIED] come from general knowledge of these products and were not confirmed in a source during this pass.

## Q1: Step by step from "new bill" to "print", with keys

### Takeaway
Marg and Busy are voucher-style screens. Each opens with a header (party, date, bill no.), then an item grid. Enter moves to the next field, F-keys or Ctrl-keys handle actions, and a single key saves. Tally's POS is a variant of the F8 Sales voucher with a multi-mode payment panel. GoFrugal and Logic ERP use button and icon POS screens built for scanning and touch, with some F-keys you can remap.

### Cited Findings
- **Marg ERP 9+:** pressing F2 on the billing screen opens a fresh sale bill without leaving it — [Marg Care](https://care.margcompusoft.com/margerp/billing/44648/1/How-to-create-New-Sale)
- Marg: F6 raises or lowers the rates of items already in the bill by a percentage. F7 moves to the accounting/voucher window. Ctrl+J switches to Sale Return. Ctrl+F2 changes the batch working style (FIFO/Manual/Self) before item selection. Ctrl+W saves the entry — [Marg Care search summary](https://care.margcompusoft.com/margerp/ctrl+j/45662/1/How-to-switch-sale-return(wholesale)); [blog list](https://computer-ability.blogspot.com/2022/07/shortcut-key-for-marg-erp.html) (older blogs, so key assignments may differ by version)
- Marg: F5 on a blog list prints a temporary MRP and batch that differ from the master — [sewadiary blog](https://sewadiary.blogspot.com/2020/07/keyboard-shortcuts-in-marg-erp.html)
- Marg billing flow on the official help page: fill party name, bill date, bill no., enter the item and quantity, press Ctrl+W, then answer Yes to "Save Changes" — [Marg Care](https://care.margcompusoft.com/margerp/inventory/3660/1/How-to-search-item-with)
- Marg: a setting can make F2 ask for a volume discount while billing — [Marg Care](https://care.margcompusoft.com/margerp/inventory/181716/1/how-to-enable-ask-volume-discount-on-f2-key-while-billing-in-marg-software)
- **Busy:** Ctrl+F8 opens Add Sales from anywhere. F6 changes the voucher type. F11 picks items from pending orders or challans. F5 opens the list of records. F7 repeats the last value. F9 deletes the grid row. Ctrl+F2 adds a new item master inline. F2 saves. Alt+P prints — [Busy shortcut keys](https://busy.in/shortcut-keys-busy-software.md); [Busy FAQ](https://busy.in/faqs/configurations/shortcut-favourites/18/)
- **Tally Prime POS:** Gateway > Vouchers > F8 Sales. Ctrl+P switches to multi-mode payment (Rel 6.6 doc). Select godown and sales ledger, scan the barcode or choose the item from the list (rate comes from Standard Rates or the Price List), select GST ledgers, allocate amounts to payment modes, then press Enter or Ctrl+A to save — [Tally help Rel 6.6](https://help.tallysolutions.com/docs/te9rel66/Advanced_Features/Advanced_Inventory_Features/POS_Invoice_MultiMode_Pymt.htm); [TallyPrime POS TOC](https://help.tallysolutions.com/tally-prime/sales-process/point-of-sale-tally/)
- **GoFrugal RetailEasy 7:** function keys can be changed per page, and the vendor presents this as a way to speed up billing — [GoFrugal KB](https://community.gofrugal.com/portal/en/kb/gofrugalretaileasy/sales/sales-bill/functional-keys/articles/how-to-modify-function-keys-in-retaileasy7)
- **Logic ERP POS:** a touch-oriented screen with buttons for View Item, View History, Discount Coupons, View Hold, Hold, View Total, Scan, Enter Return and End Return — [Logic ERP KB](https://kb.logicerp.com/logic-erp-in-action-a-feature-overview/retail/point-of-sale/advanced-and-fully-configurable-pos-system)

### Inferences
- The shared pattern is: header, then item grid driven by Enter, then a footer with discount and payment, then one-key save and print. Save keys differ: Ctrl+W/Ctrl+A in Marg and Tally, F2 in Busy.
- [UNVERIFIED] In Marg and Busy, Enter on a blank item row usually ends item entry and moves the cursor to the footer (discount, round-off, received amount).

### Gaps
- No full keystroke-by-keystroke Marg or Busy retail flow came from an official source in this pass. YouTube transcripts were not checked.
- No RetailGraph material was found at all.

## Q2: How item search works and what the picker shows

### Takeaway
Barcode scanners act as keyboard input into the item field. Busy reads the barcode through the item Alias. Marg has configurable search controls ("Search in All", barcode, batch working style). A batch picker pops up for batch-wise items. Columns showing stock, MRP and rate are common, but this pass did not confirm them from a source.

### Cited Findings
- Busy: you store the barcode in the item's Alias field and enable "Pick Item Name from Barcode" on the voucher series. Scanning then fills the item. An unknown barcode shows "Invalid Item", and choosing Yes opens the Item List — [Busy POS page](https://busy.in/accounting-software/pos-billing-software/)
- Marg: with Control Room "Search in All" enabled, pressing + in the item field opens the item list. Barcode and batch search use the Barcode control, with item working style "S" — [Marg Care](https://care.margcompusoft.com/margerp/inventory/179436/1/How-to-search-Item-by); [Marg Care](https://care.margcompusoft.com/margerp/inventory/3660/1/How-to-search-item-with)
- Marg: the batch window can be limited to batches with stock, and the multi-batch popup can be turned off. A company-selection window before the item list is optional. Discontinued items are hidden from billing — [Marg Care batch](https://care.margcompusoft.com/margerp/batch/161435/1/How-to-disable-Multi-Batch); [company window](https://care.margcompusoft.com/margerp/inventory/139384/1/how-to-enable-company-selection-window-while-billing-in-marg-software); [item not shown](https://care.margcompusoft.com/margerp/inventory-master/1794/1/Item-not-show-at-the)
- Tally: add items by scanning a barcode or choosing from the list — [Tally help](https://help.tallysolutions.com/docs/te9rel66/Advanced_Features/Advanced_Inventory_Features/POS_Invoice_MultiMode_Pymt.htm)
- Logic ERP: add items by barcode, by typing the item code, or from the item list. Customers can be searched by name or mobile — [Logic ERP KB](https://kb.logicerp.com/logic-erp-in-action-a-feature-overview/retail/point-of-sale/advanced-and-fully-configurable-pos-system)

### Inferences
- [UNVERIFIED] Tally's item list filters as you type, matching the start of words. Marg's item list typically shows stock, MRP, rate and company columns.

### Gaps
- Not confirmed: prefix versus contains matching, fuzzy or Hindi search, HSN, category or brand filters, and size/colour pickers. None of these were confirmed for any product.

## Q3: Hold/resume, multiple open bills, split payment, change, returns

### Takeaway
GoFrugal and Logic ERP have explicit Hold and Recall controls with a list of held bills. Tally has a documented multi-mode payment panel with a cash-tendered and balance field. No hold key for Busy or Marg was found. Marg (Ctrl+J) and Logic ERP handle returns inside the sale screen.

### Cited Findings
- **GoFrugal RetailEasy On Cloud:**
  - Hold and recall are icons on the sales bill, and recall picks the bill from a list.
  - Holding a bill reserves stock immediately.
  - A bill held online cannot be recalled offline, and the reverse also applies.
  - Held bills cannot be cleared in bulk.
  - A session cannot close while held bills exist.
  - A bill recalled later keeps its held date but takes the latest bill number.
  - Source: [GoFrugal KB](https://community.gofrugal.com/portal/en/kb/articles/how-to-1-11-2025-1)
- GoFrugal GoBill (Windows express counter) has Hold Bill and Recall Bill buttons, and the recall list lets you select or delete a bill — [GoFrugal KB](https://community.gofrugal.com/portal/en/kb/articles/what-is-the-hold-recall-and-delivery-bill-in-gobill-windows)
- GoFrugal ServQuick puts Hold under the More menu and recall under "Recall Held Sale". Clearing the cart or refreshing the browser deletes held sales — [GoFrugal KB](https://community.gofrugal.com/portal/en/kb/articles/how-to-hold-a-sales-bill-and-recall-it-in-servquick-7-1-2022)
- Tally multi-mode payment covers gift voucher, card (card number required), cheque (bank and number) and cash (cash tendered and balance shown). The button is disabled if the voucher class fixes payment types — [Tally help](https://help.tallysolutions.com/docs/te9rel66/Advanced_Features/Advanced_Inventory_Features/POS_Invoice_MultiMode_Pymt.htm)
- Logic ERP has Hold and View Hold. Returns use Scan or Enter Return with a return type, then End Return, and replacement items are scanned on the same flow. The page names single payment-mode selection only, with no split documented — [Logic ERP KB](https://kb.logicerp.com/logic-erp-in-action-a-feature-overview/retail/point-of-sale/advanced-and-fully-configurable-pos-system)
- Marg: Ctrl+J switches to the Sale Return window — [Marg Care](https://care.margcompusoft.com/margerp/ctrl+j/45662/1/How-to-switch-sale-return(wholesale))
- Busy POS pages mention cash, card and UPI, but give no split-payment keys — [Busy POS](https://busy.in/accounting-software/pos-billing-software/)

### Inferences
- A held bill that reserves stock (GoFrugal) is a design choice worth noting: it prevents overselling but leaves stock locked while the bill waits.

### Gaps
- No documented hold key was found for Marg, Busy or Tally.
- No documented free qty/scheme entry or unit switching on the counter screen was confirmed.

## Q4: What reviewers praise and complain about; speed claims

### Takeaway
No independent bills-per-minute benchmarks exist in the sources found. Tally is described as keyboard-fast but with a learning curve and as accounting-first. Marg is credited with fast billing but seen as a heavy ERP. Busy and Logic ERP speed claims are vendor marketing.

### Cited Findings
- TallyPrime is called keyboard-heavy with a learning curve, and too much for a shop that mainly bills at the counter — [myBillBook](https://mybillbook.in/blog/tally-prime-vs-marg-erp/); [Coherent MI](https://www.coherentmarketinsights.com/blog/information-and-communication-technology/best-billing-software-in-india-2026-an-honest-comparison-3940)
- A Capterra reviewer says Tally's shortcut keys save time — [Capterra](https://www.capterra.com/compare/71449-127762/Busy-Accounting-Software-vs-Tally-ERP-9)
- A Marg Capterra reviewer cites very fast billing speed, but the review count is small. G2 lists 6 Marg reviews against 295 for Tally — [Capterra Marg](https://www.capterra.com/p/151832/Erp-Software-9/reviews/?page=2); [G2](https://www.g2.com/compare/marg-erp-vs-tallyprime)
- Busy describes itself as "fast desktop billing + POS + barcode ready" (vendor claim) — [Busy vs Marg](https://busy.in/busy-vs-marg/)
- Logic ERP claims you can "complete billing within seconds", with one-click discounts and weighing-scale support (vendor claim) — [Logic ERP blog](https://www.logicerp.com/blog/?p=9074); [Logic ERP grocery](https://www.logicerp.com/retail-pos-software/grocery-pos-software)

### Gaps
- No measured bills-per-minute or keystroke counts were found for any product.
- RetailGraph: no sources found.
- Hindi or fuzzy search praise or complaints were not found.
