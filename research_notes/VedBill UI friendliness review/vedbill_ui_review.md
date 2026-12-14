# VedBill UI friendliness review (screen by screen, from 31 screenshots)

Scope: UI and ease of use only, judged for a non-technical kirana shopkeeper. Accounting correctness was covered in the earlier hands-on log and is only mentioned here where it shows up as a UI problem (for example, a screen that looks reassuring when the data is wrong). Every finding below comes from looking at the screenshot named in its link. Background facts come from the hands-on log (`HL` = `../VedBill review and comparison/vedbill_hands_on_log.md`). Pixel sizes are estimates measured on the ~1920 px wide screenshots, not taken from the app's CSS. The only phone number recorded here is the public support line shown in the header, 7975031741.

Screen links: `S01` … `S31` = `vedbill_screens/NN_*.jpg` in this folder.

---

## Key question A: what is each screen for, and what is good and bad about it?

### Takeaway
VedBill looks modern and tidy. It uses the same frame everywhere: a dark sidebar, white cards with tinted icon chips, a mint-green primary colour, and a summary strip at the top. The list-and-detail screens (Items, Parties, Expenses) and the item detail cards are the strongest. The weak spots are accounting/GST jargon (DR/CR, B2B, IGST, "Layer 2", "UNUSED"), red and green used for data type rather than for "good" or "bad", raw system labels leaking through (`PURCHASE_INV`, `PMT-18cf2d7d`, "Description Placeholder"), very dense config screens (barcode, GSTR-1), and screens that look reassuring when the data is wrong (the dashboard's expiry card, the all-green GSTR error chips).

### Cited Findings

**Shared frame (every main screen).**
- The left sidebar is dark navy, about 280 px wide, with 14 items and white icon + label (about 18 px text). The active item is a dark-green pill with green text. Expanded menus indent their sub-items, and the sidebar scrolls when long, so Settings is pinned at the bottom. — [S01](vedbill_screens/01_dashboard.jpg), [S11](vedbill_screens/11_reports_center.jpg), [S18](vedbill_screens/18_barcode_generator.jpg)
- The top bar holds:
  - a company switcher with "Local" and "Admin" badges;
  - a centred "SUPPORT 7975031741" pill with a WhatsApp icon;
  - a large teal "FREE DEMO" pill;
  - filled-green "+ New Sale" and outlined-green "+ New Purchase" buttons;
  - an avatar.
  The marketing elements (support pill, FREE DEMO) take the middle of the bar on every screen. — [S01](vedbill_screens/01_dashboard.jpg)
- The company switcher says "YOUR COMPANY ..." (truncated) on some screens and "Test Kirana Mart" on others in the same session. While editing the profile that is named Test Kirana Mart, the switcher still says "YOUR COMPANY ...". — [S21](vedbill_screens/21_add_item_form.jpg), [S30](vedbill_screens/30_company_profile.jpg) vs [S02](vedbill_screens/02_items_list_detail_butter.jpg)
- "Ved Ai" carries a green "NEW" badge in the sidebar on some screens. — [S24](vedbill_screens/24_add_party.jpg)

**S01 Dashboard: the home overview.**
- Good:
  - Four equal KPI cards across the top: Sales, Purchases, **You Will Get**, **You Will Pay**. Each has a small grey title, a big bold amount (about 28 px), and a small grey count line. "You Will Get" and "You Will Pay" are plain language, not "Receivable/Payable". — [S01](vedbill_screens/01_dashboard.jpg)
  - Each card has a small icon top-right (bill, cart, down arrow, up arrow). — [S01](vedbill_screens/01_dashboard.jpg)
- Bad:
  - The count lines read "1 Sales", "1 Purchases", "1 You Will Get", "1 You Will Pay", which is ungrammatical and meaningless. — [S01](vedbill_screens/01_dashboard.jpg)
  - The "Sales & Purchases Overview" chart takes about 60% of the screen. With one day of data it shows a single spike on 01–31 Dec. Its Line/Area/Bar switch is noise for a shopkeeper. — [S01](vedbill_screens/01_dashboard.jpg)
  - The right column (Inventory Value "Without tax", Inventory Alerts "0 items critical", Expiry Management "No items expiring soon") is cut off at the bottom and scrolls on its own. — [S01](vedbill_screens/01_dashboard.jpg)
  - **The Expiry card says "No items expiring soon" while the Expiry report shows a batch EXPIRED 41 days ago with ₹6,750 at risk.** — [S01](vedbill_screens/01_dashboard.jpg) vs [S13](vedbill_screens/13_expiry_report.jpg); also [HL §1](../VedBill%20review%20and%20comparison/vedbill_hands_on_log.md)
  - Empty cards earlier read "None Sales" and "None Purchases". — [HL §1](../VedBill%20review%20and%20comparison/vedbill_hands_on_log.md)

**S02 / S03 Items, list and detail ("Inventory Management").** The full card analysis is under Key question B.
- Page header: the title "Inventory Management" (about 28 px bold) with a grey note "(Manage products, services, and stock levels.)". Below it are tabs Inventory / Category / Unit, a centred summary pill (green dot "INVENTORY VALUE ₹9,450.00", red dot "LOW STOCK: 0 Items"), and on the right "Import/Export ▾" and a filled-green "+ Add Item". — [S02](vedbill_screens/02_items_list_detail_butter.jpg)
- Left list (about 525 px):
  - a search box "Search items by name or code…";
  - filter pills All (filled green), Products, Services, Low Stock (grey);
  - a 3-column table ITEM NAME / PRI QTY / SEC QTY with sort arrows. Each row shows the name (about 18 px) with a small "Product" outline tag, the primary qty in bold black plus a small grey unit, and the secondary qty in red. — [S02](vedbill_screens/02_items_list_detail_butter.jpg)
- Bad in the list:
  - SEC QTY shows **"0 CTN" in red** for butter. For salt, which has no secondary unit, it shows **"0 PCS" in red**, repeating the primary unit. The red suggests a problem that does not exist. — [S02](vedbill_screens/02_items_list_detail_butter.jpg), [S03](vedbill_screens/03_item_detail_salt.jpg)
  - "PRI QTY / SEC QTY" are abbreviations a shopkeeper must decode. — [S02](vedbill_screens/02_items_list_detail_butter.jpg)
  - The list does not show sale price or low-stock state. Only the selected row gets a green left bar and green name. — [S03](vedbill_screens/03_item_detail_salt.jpg)
- Right detail header:
  - a box icon in a grey rounded square, the name (about 22 px), a green "Active" pill, and "Item Code: 8901262010016" underneath;
  - actions: a trash icon (bare, no label), outlined "Adjust Stock", outlined "Edit Item";
  - tabs "Item Details | Transactions". — [S02](vedbill_screens/02_items_list_detail_butter.jpg)
- About 130 px of white space below the "Additional Information" card, and the left list is mostly empty. That is fine with 2 items. — [S02](vedbill_screens/02_items_list_detail_butter.jpg)

**S04 Item → Transactions tab: the stock movement history for one item.**
- Good:
  - Rows show DATE, TYPE chip ("PURCHASE INV", "SALE INV", "OPENING STOCK"), INV NO., QTY (green "+100 PCS", red "−60 PCS", green "+50 PCS"), STATUS pill (red "UNPAID", amber "PARTIAL"), AMOUNT, and a "⋮" menu. The signed and coloured quantities read instantly. — [S04](vedbill_screens/04_item_transactions.jpg)
  - A "⤓ Report" button appears under Edit Item, but only on this tab. — [S04](vedbill_screens/04_item_transactions.jpg)
- Bad:
  - **No running stock-balance column**, so the shopkeeper cannot see "stock after this entry". — [S04](vedbill_screens/04_item_transactions.jpg)
  - Every column header carries a sort icon and a funnel filter icon, which is heavy for 3 rows. — [S04](vedbill_screens/04_item_transactions.jpg)
  - Missing values are shown three different ways: "—" for the purchase's blank bill number, "-" for opening stock, and a "• —" pill for the opening-stock status. — [S04](vedbill_screens/04_item_transactions.jpg)
  - "INV" is an abbreviation; the payment status of a bill (UNPAID/PARTIAL) is shown on a stock screen, which mixes two concerns. — [S04](vedbill_screens/04_item_transactions.jpg)

**S05 Adjust Stock dialog: quick correction of stock.**
- Good:
  - The title names the item ("Adjust Stock: Tata Salt 1kg").
  - A big two-option segmented control: **Add Stock** (filled green) / **Reduce Stock** (grey).
  - The field label changes with the choice and unit: "Quantity to Add (in PCS)", with placeholder "e.g., 10".
  - The purchase price is pre-filled (30) and the date defaults to today.
  - The reason box has a helpful example placeholder ("e.g., Found extra stock during audit").
  - Cancel is outlined and "Save Adjustment" is filled green. — [S05](vedbill_screens/05_adjust_stock.jpg)
- Bad:
  - **It does not show the current stock or the result** ("90 now → 100 after").
  - There are no preset reasons (damaged, expired, theft, counted).
  - The reason box is free text only. — [S05](vedbill_screens/05_adjust_stock.jpg)

**S06 Parties → Party Details: one customer or supplier.**
- Good:
  - The same two-pane layout as Items. The left list shows name, a "Customer" tag, a truncated address, and the balance on the right with a coloured word under it ("₹1,444.00 / Payable" in red, "₹2,962.00 / Receivable" in green). Filter pills All / Receivable / Payable.
  - A top summary pill: "RECEIVABLE ₹2,962.00 · PAYABLE ₹1,444.00". — [S06](vedbill_screens/06_party_detail.jpg)
  - The detail shows two cards that mirror the item page. "Contact Information" has a green phone chip, the phone number in big green type, a "Regular" tax-treatment chip, email, and billing address. "Credit Limit & Balance" has a red card chip. — [S06](vedbill_screens/06_party_detail.jpg)
- Bad:
  - The balance card's hero is "₹2,962.00 **DR**" in green and "Opening Balance ₹5,000.00 **CR**" in red. **DR/CR is accountant jargon**, and the colour meaning is not explained. — [S06](vedbill_screens/06_party_detail.jpg)
  - "Credit Limit: Limit Not Set" and "Loyalty Points ⭐ ₹0.00, Exp: —" (the "Exp" text is about 10 px). — [S06](vedbill_screens/06_party_detail.jpg)
  - Three icon-only chips (WhatsApp, a bell, "✦ Card") sit in the card header. Their purpose is not labelled. — [S06](vedbill_screens/06_party_detail.jpg)
  - The empty email shows a label with nothing under it. The item page used "—" for empty values, so the two pages are inconsistent. — [S06](vedbill_screens/06_party_detail.jpg)
  - The party avatar is a desktop-monitor icon. — [S06](vedbill_screens/06_party_detail.jpg)
  - The subtitle "Regular: <GSTIN>" is jargon. — [S06](vedbill_screens/06_party_detail.jpg)
  - Both parties are tagged "Customer", including a wholesaler the shop buys from. — [S06](vedbill_screens/06_party_detail.jpg); [HL §3](../VedBill%20review%20and%20comparison/vedbill_hands_on_log.md)

**S07 Party → Transactions: the khata (account) view for one party.**
- Good:
  - Columns DATE / TYPE / INVOICE NO. / TOTAL AMOUNT / STATUS / BALANCE / ACTION.
  - Bill-level balance in red when something is still due. — [S07](vedbill_screens/07_party_transactions.jpg)
- Bad:
  - **Raw system labels leak through:** the type chips "PURCHASE_INV" and "SALE_INV" have underscores, while the item tab (S04) says "PURCHASE INV". — [S07](vedbill_screens/07_party_transactions.jpg) vs [S04](vedbill_screens/04_item_transactions.jpg)
  - The payment reference is a hash ("PMT-18cf2d7d"). — [S07](vedbill_screens/07_party_transactions.jpg)
  - The payment status is "UNUSED" (green), which means unallocated money. A shopkeeper would not understand it. — [S07](vedbill_screens/07_party_transactions.jpg)
  - **There is no running party balance**, which is the core of a khata. — [S07](vedbill_screens/07_party_transactions.jpg)

**S08 Sale Invoices list.**
- Good:
  - A summary strip: TOTAL SALES ₹2,502.00, TOTAL RECEIVED ₹1,000.00, TOTAL BALANCE ₹1,502.00 in red.
  - "Download Report", a "This Month" dropdown, and two date pickers.
  - Right-aligned tabs All / Cash / Credit / Due.
  - Rows show bill no, party, "12-12-2026 | 22:53", a blue "CREDIT" chip, BAL. DUE in red, AMOUNT, an orange "PARTIAL" pill, an eye icon, and "⋮". — [S08](vedbill_screens/08_sale_invoice_list.jpg)
- Bad:
  - **Two add buttons:** "+ Sale Invoice" in the header and a green "+" circle in the table header.
  - Funnel icons on every column.
  - "TXN" is an abbreviation. — [S08](vedbill_screens/08_sale_invoice_list.jpg)
  - The single row leaves about 500 px of empty white table. There is no empty-state hint for periods without bills (not shown). — [S08](vedbill_screens/08_sale_invoice_list.jpg)
  - Pagination ("Rows per page 50", "Previous / Page 1 of 1 / Next") is good. — [S08](vedbill_screens/08_sale_invoice_list.jpg)

**S09 POS: the fast counter billing screen.**
- Good:
  - Full screen with no sidebar. "VEDBILL POS" badge, a tab "POS 1 ×" with a "+" for parallel bills, a Classic/Modern view switch, "⚡ Shortcuts F11", and a settings cog. — [S09](vedbill_screens/09_pos.jpg)
  - **Keyboard hints are everywhere, as small grey key-cap chips:**
    - "Search products or scan barcode…" with **F1**;
    - "Cash Sale" customer with **Alt+C**;
    - bottom action bar: Qty **[F2]**, Disc **[F3]**, Price **[F10]**, Del **[F4]**, Unit **[F6]** (disabled when empty);
    - "SAVE **CTRL+S**" (big green) and "DRAWER **ALT+O**" (orange);
    - "+ ADD SPLIT [ALT+N]". — [S09](vedbill_screens/09_pos.jpg)
  - Right panel: "CART SUMMARY" card with NET PAYABLE ₹0.00 (about 24 px bold), ITEMS: 0, QTY: 0, Sub Total, Discount (edit pencil), Total Tax, and GRAND TOTAL in green (about 22 px). Then "PAYMENT DETAILS" with a RECEIVED tile, a Cash dropdown, an amount box, and BAL / CHANGE. — [S09](vedbill_screens/09_pos.jpg)
- Bad:
  - **There is no empty-state guidance** in the big white item area (about 1400×700 px), such as "Scan a barcode or press F1 to search".
  - The F-key order is not logical (F2, F3, F10, F4, F6).
  - NET PAYABLE and GRAND TOTAL show the same number twice.
  - The "Incl. Tax" note under PRICE/UNIT is about 10 px.
  - The orange DRAWER button competes with SAVE. — [S09](vedbill_screens/09_pos.jpg)

**S10 Expenses.**
- Good:
  - Tabs CATEGORY / ITEMS, plus a faded "Export" and a green "+ Add Expense".
  - A 3-cell summary strip: TOTAL SPENDING (₹ chip), TOTAL PAID (green tick chip), UNPAID / DUE (red clock chip, red amount).
  - The two-pane layout again: a category list (Office Rent, Electricity Bill, Travel Expense, Tea & Snacks, Repair & Maint., Other) with totals, and filters All / Direct / Indirect.
  - On the right: a red house icon chip, "Office Rent", an ACTIVE pill, Edit, and a date range.
  - **A good empty state:** a clipboard icon in a mint circle, "No Transactions Found", and a one-line reason ("There are no expenses recorded for this category in the selected date range."). — [S10](vedbill_screens/10_expenses.jpg)
- Bad:
  - Every category row carries a redundant grey "EXPENSE" tag.
  - "Direct / Indirect" is accounting jargon.
  - The two date boxes have no calendar icons, and the dates are FY dates (01-04-2026 to 31-03-2027). — [S10](vedbill_screens/10_expenses.jpg)

**S11 Reports Center: the index of 54 reports.**
- Good:
  - A header card ("Reports Center — Instant access to all business insights") with a "Search reports…" box.
  - Report groups in white cards (SALES REPORTS, PURCHASE REPORTS, INVENTORY REPORTS…), each with a coloured icon chip and a count badge ("10 Reports", "7 Reports", "9 Reports").
  - Each report is an outlined button with a line icon, 4 per row. — [S11](vedbill_screens/11_reports_center.jpg)
- Bad:
  - **54 reports and no description of what question each one answers.**
  - No "most used" or favourites.
  - Inconsistent names ("Invoice Purchase report" in lower case, "Item-wise Purchase" with no "Report", "Salesman-wise Sales").
  - The sidebar repeats a subset (All Reports, Receivable Bills, Payable Bills, Party-Wise P&L, Party Ledger). — [S11](vedbill_screens/11_reports_center.jpg); count from [HL §9](../VedBill%20review%20and%20comparison/vedbill_hands_on_log.md)

**S12 Stock Summary report.**
- Good:
  - A breadcrumb-style chip row: "← Reports Center | INVENTORY REPORTS | Stock Summary (highlighted) | Item Wise Profit & Loss | Batch-wise Stock | Expiry Report | Stock Aging Analysis | Low Stock Report | C…". Moving to a sibling report is one click. — [S12](vedbill_screens/12_stock_summary.jpg)
  - Column headers are colour-coded by meaning: Inwards in blue (+), Outwards in red (−), Closing Qty in green. — [S12](vedbill_screens/12_stock_summary.jpg)
  - A bold GRAND TOTAL row. — [S12](vedbill_screens/12_stock_summary.jpg)
- Bad:
  - The chip row overflows (the last chip is cut to "C").
  - There are 8 filter controls (search, All Warehouses, All Categories, This Month, two dates, Columns, Export, Reset).
  - The summary strip shows TOTAL STOCK VALUE ₹9,450.00, "TOTAL ITEMS IN STOCK 117.00 Units" (adds PCS of different items), LOW STOCK ALERTS "0 Items" in red, and UNIQUE CATEGORIES 0. — [S12](vedbill_screens/12_stock_summary.jpg)
  - "N/A" for category, and ".00" decimals on piece counts ("24.00 PCS"). — [S12](vedbill_screens/12_stock_summary.jpg)

**S13 Expiry report ("Stock Expiry & Expiration Risk"): the best-designed report.**
- Good:
  - A red clock icon in the title and a one-line explanation under it.
  - **Five bucket tiles in traffic-light colours:**
    - ALL BATCHES 1, a dark navy tile;
    - EXPIRED 1, pink tile, red dot, "Loss: ₹6,750.00";
    - "<= 30 DAYS 0" and "31-60 DAYS 0" in amber/cream with "Value: ₹0.00";
    - "> 60 DAYS SAFE 0", mint, "Healthy Shelf Life". — [S13](vedbill_screens/13_expiry_report.jpg)
  - The row shows a red "41d ago" pill and a red-outlined "EXPIRED" chip, and the total row is in red. The money at risk is stated plainly ("AT-RISK VALUATION ₹6,750.00"). — [S13](vedbill_screens/13_expiry_report.jpg)
  - A "Hide Zero Stock" checkbox. — [S13](vedbill_screens/13_expiry_report.jpg)
- Bad:
  - **MFG DATE 20 Dec 2026 sits after EXPIRY DATE 01 Nov 2026 with no flag.** — [S13](vedbill_screens/13_expiry_report.jpg)
  - MODEL and SIZE columns ("-") are irrelevant for grocery.
  - The tiles don't look clickable.
  - The tile labels use symbols ("<= 30 DAYS"). — [S13](vedbill_screens/13_expiry_report.jpg)

**S14 GSTR-1: the GST return data.**
- Good:
  - Filters (All Types, "0% as Exempted", "Exclude Live E-Invoices (IRN)", "Turnover: Turnover Not Set", This Month, dates, Export).
  - A totals strip (TOTAL TAXABLE ₹800.00, TOTAL IGST ₹327.15 in purple, CGST and SGST −₹34.375 in blue, TOTAL INV VAL ₹1,058.00).
  - A "GSTR Errors:" row of pill chips (Business ✓, Tax ✓, Item ✓, Party ✓, Invoice ✓). — [S14](vedbill_screens/14_gstr1.jpg)
  - Table: GSTIN, Party, a "B2B" chip, Inv No. (credit note marked with an orange "[CN]"), Inv Date, Inv Value, Rate, Taxable Val, IGST, CGST, SGST, POS. Negative rows are in red. — [S14](vedbill_screens/14_gstr1.jpg)
- Bad:
  - **Amounts are shown to 3 decimals (−₹34.375).**
  - Purple and blue are used as decoration, not meaning.
  - Very jargon-heavy.
  - **The error chips are all green ticks** although the hands-on test entered an invalid GSTIN. That is false reassurance. — [S14](vedbill_screens/14_gstr1.jpg); [HL §9](../VedBill%20review%20and%20comparison/vedbill_hands_on_log.md)

**S15 Profit & Loss.**
- Good:
  - Plain row names with the direction built in: "Sale Plus", "Credit Note Minus", "Purchase Minus", "Debit Note Plus", "Direct Expenses Minus", "Tax Payable Minus". Plus rows are green, minus rows red, in a monospace font.
  - A "View: ● vedbill ○ Accounting" radio switches to a formal layout.
  - Print / Export XLSX / Export PDF at the top right. — [S15](vedbill_screens/15_profit_loss.jpg)
- Bad:
  - **The Filters card takes about 230 px** (Start Date, End Date, Search, a green "Apply Filters" button). The other reports filter instantly with no Apply button, so this one is inconsistent. — [S15](vedbill_screens/15_profit_loss.jpg) vs [S12](vedbill_screens/12_stock_summary.jpg)
  - **The bottom line (profit or loss) is not visible on first load.** You have to scroll past 6+ rows. There is no headline "You made a loss of ₹250 this month". — [S15](vedbill_screens/15_profit_loss.jpg)

**S16 Receivable Bills: who owes me, bill by bill.**
- Good:
  - The chip-row navigation again (Receivable Bills, Payable Bills, Party-Wise Profit & Loss, Bills Ageing Analysis, All Parties).
  - A summary strip: TOTAL RECEIVABLES ₹1,502.00, OVERDUE AMOUNT (red label) ₹0.00, UPCOMING DUES (blue label) ₹1,502.00, PENDING BILLS 1.
  - Rows: RECEIVED in green, BALANCE DUE in red, a blue "Upcoming" pill, and a "⋮" menu. — [S16](vedbill_screens/16_receivable_bills.jpg)
- Bad:
  - DUE DATE and OVERDUE BY show "-" because the party has no credit days. The screen does not say why.
  - A "+ Record Bill" button inside a report is unexpected. — [S16](vedbill_screens/16_receivable_bills.jpg)

**S17 Ved AI: a chat assistant.**
- Good:
  - A robot icon, the title "Ved AI", and a one-sentence description.
  - "SUGGESTED QUESTIONS" as 9 pastel cards (mint, amber, pink, lavender), each with an icon, an English title, and a Hinglish example ("Aaj ki total sale kitni hai?", "Low stock products kaun se hain?").
  - The input placeholder invites Hinglish, and there is a mic button. This is very approachable language. — [S17](vedbill_screens/17_ved_ai.jpg)
- Bad:
  - The footer reads "Phase 1 Read-Only" and "Setup Ved AI Key" with an orange dot. **The shopkeeper must supply their own AI key**, which is a technical blocker. — [S17](vedbill_screens/17_ved_ai.jpg); [HL §10](../VedBill%20review%20and%20comparison/vedbill_hands_on_log.md)
  - Some suggested questions are settings changes ("Stop negative stock sale on kardo"), yet the assistant is read-only, which is contradictory. — [S17](vedbill_screens/17_ved_ai.jpg)

**S18 Barcode Generator.**
- Good:
  - A live label preview (shop name, barcode, number) on a dotted grid. — [S18](vedbill_screens/18_barcode_generator.jpg)
  - An empty-state queue: "No barcodes generated yet. Create your first barcode above." with a "+ Create First Row" button. — [S18](vedbill_screens/18_barcode_generator.jpg)
  - A footer status bar ("CONFIGURATION Standard PDF/HTML • 1 Level (50 x 25mm)", "1 page required, STATUS: EMPTY"), plus Preview / Print / Download PDF, all disabled until there is data. — [S18](vedbill_screens/18_barcode_generator.jpg)
- Bad:
  - **This is the densest screen.** The top bar has 4 config dropdowns (PRINTER TYPE, LAYOUT PROFILE, SIZE, DESIGN), an ALIGN slider, a cog, and "⚡ Design Studio".
  - The form has 16 inputs with tiny green uppercase labels (about 10 px): ITEM NAME*, ITEM CODE* ("Assign Code"), NO OF LABELS*, HEADER, ITEM, LINE 1, SALE PRICE, MRP, WHOLESALE PRICE, BATCH NO, MFG DATE, EXPIRY DATE, HSN CODE, MODEL NO, SIZE, DESCRIPTION, FORMAT ("Code 128 (Standard)").
  - The queue table has 15 tiny green column headers, and **"ITEM NAME" appears twice**. — [S18](vedbill_screens/18_barcode_generator.jpg)

**S19 Recycle Bin.**
- Good:
  - A clear explainer card, "Recover Deleted Records", with one sentence that also warns that restoring recalculates stock and ledgers.
  - Tabs with counts: Transactions (0), Items (0), Parties (0). A search box.
  - An empty state with a check-circle: "Recycle Bin is empty / No deleted records matching filters found".
  - A footer: "Selected 0 record(s) out of 0 shown", Clear Selection, "Restore Selected (0)" (green outline), "Delete Permanently (0)" (red fill). The destructive action is coloured and counted.
  - "Empty Recycle Bin" is faded red at the top right. — [S19](vedbill_screens/19_recycle_bin.jpg)
- Bad: little. "Delete Permanently" in solid red sits right next to Restore. — [S19](vedbill_screens/19_recycle_bin.jpg)

**S20 Backup & Restore.**
- Good:
  - The title "Data Backup & Restore" with a plain subtitle, and a status pill "● Status: Saved on this Computer".
  - Three cards:
    - Save Backup, with a full-width green "Save Backup File";
    - Google Drive Backup, with an AUTO toggle and "Connect Google Drive";
    - Restore Data, a **dashed-border drop-zone card** with "Choose Backup File" and a "Supports .VBB & backup files" chip.
  - A settings list below: "Backup Reminder on Close" (green "Active" pill and toggle) and "Undo Last Update" (amber "Instant" pill, orange outline button). — [S20](vedbill_screens/20_backup.jpg)
- Bad:
  - The footer badge reads "Automatic data protection active | Data Stored Safely on Your Computer" while Drive is not connected. This could lull a user into thinking there is an off-machine backup.
  - "Undo Last Update" is ambiguous (an app update, or my last edit?). — [S20](vedbill_screens/20_backup.jpg)

**S21 Add Item form (Pricing tab).**
- Good:
  - A large modal with the subtitle "Create Product Or Service".
  - A dashed "ADD PHOTO" box and an Item/Service pill toggle.
  - Name* with a green focus ring and autofocus.
  - Unit dropdown, HSN, a barcode field with a scan/generate icon button, Description, Category with a ⊕ add button.
  - Pricing / Stock segmented tabs.
  - Four price cards (SALE PRICE, PURCHASE PRICE, MRP, FLAT WHOLESALE PRICE). Each has a ₹ prefix and an Excl/Incl dropdown. **Helper text sits inside the cards:** "Setting purchase price helps in calculating margins." and "Setting a wholesale price allows quick billing for bulk sales." MRP has a "CALC SALE PRICE" toggle.
  - Tax Rate, Multi Price (DISABLED), and Custom Fields (DISABLED) cards.
  - Footer: "Save & Add New" outlined and "Save ✓" filled green. — [S21](vedbill_screens/21_add_item_form.jpg)
- Bad:
  - **Placeholders are copy-paste or developer text:** "Eg Wireless Mouse" (not grocery), "Hsn Sac", "Scan Enter", and literally "**Description Placeholder**". — [S21](vedbill_screens/21_add_item_form.jpg)
  - The Tax Rate default is "None". — [S21](vedbill_screens/21_add_item_form.jpg)
  - **No live margin or "below cost" or "above MRP" warning**, even though there are four price boxes. The hands-on test saved sale ₹28 < purchase ₹30 with MRP ₹25 silently. — [S21](vedbill_screens/21_add_item_form.jpg); [HL §2](../VedBill%20review%20and%20comparison/vedbill_hands_on_log.md)
  - Disc % and Disc ₹ boxes under the Sale Price add clutter for most items. — [S21](vedbill_screens/21_add_item_form.jpg)

**S22 Add Item → Stock tab.**
- Good:
  - "INVENTORY STOCK DETAILS" with an orange box chip.
  - On the left: Primary Opening Qty and Sec Opening Qty, greyed out with "(From Batches)" because batches are on, each with a unit (PIECES / CARTONS); Opening Purchase Price ₹250; As of Date.
  - On the right: Storage Location (placeholder "Eg Rack"), Low Stock Alert, and toggles for Batch Tracking and Serial No. Tracking.
  - A success toast at the top right: "✓ Batch Tracking enabled for this item". — [S22](vedbill_screens/22_item_stock_tab.jpg)
- Bad:
  - **The Low Stock Alert shows a grey "10" placeholder that looks like a value.** Butter's detail later shows Minimum Stock Level "—" (S02), so the user probably believed 10 was set. — [S22](vedbill_screens/22_item_stock_tab.jpg) vs [S02](vedbill_screens/02_items_list_detail_butter.jpg)
  - The Batch Tracking caption is "Batch Tracking Detail", which explains nothing. Serial No. Tracking has a real caption ("Enable to track unique serial numbers or IMEI numbers for this item."). — [S22](vedbill_screens/22_item_stock_tab.jpg)
  - The Stock tab content is cut off and needs scrolling inside the modal. — [S22](vedbill_screens/22_item_stock_tab.jpg)

**S23 Add Opening Stock Batches: a grid on top of the item modal.**
- Good:
  - The title names the item ("for Amul Butter 500g") with the subtitle "Enter details for existing inventory batches." and a batch search box.
  - A spreadsheet-like grid: BATCH NO*, MODEL NO, SIZE, MFG DATE, EXPIRY DATE, MRP, SALE PRICE, PURCH. PRICE, WHOLESALE PRICE, PRI. QTY* (green header), SEC. QTY (orange header), … with a horizontal scrollbar.
  - "+ Add Another Batch" and "Generate Barcodes for All".
  - Footer: "Total Primary Qty: 24", **Cancel with an "Esc" key-cap and "Confirm & Save" with a "Ctrl+S" key-cap.** — [S23](vedbill_screens/23_opening_batches.jpg)
- Bad:
  - **No date validation:** MFG 20-12-2026 with EXPIRY 01-11-2026 was accepted.
  - This is a modal on top of a modal, and the grid needs horizontal scrolling.
  - "PURCH." and "PRI./SEC." are abbreviations.
  - Model and Size are irrelevant columns for grocery. — [S23](vedbill_screens/23_opening_batches.jpg); [HL §2](../VedBill%20review%20and%20comparison/vedbill_hands_on_log.md)

**S24 / S25 / S31 Add Party form.**
- Good:
  - A person-plus icon chip and the subtitle "Create a new customer or vendor entry."
  - Party Name* is autofocused with a green ring. Phone has a +91 picker.
  - Segmented tabs "GST & Address | Credit Limit & Balance".
  - GENERAL INFORMATION (amber "i" chip): Country, GST with a dark "VERIFY" button, Email, **GST Type*** (default "Unregistered"), Group (Optional), and a dashed "+ Add Group".
  - BILLING ADDRESS (blue pin chip) with example placeholders ("e.g. Flat 402, Block A, Sunshine Apts").
  - **"Save Party" stays faded until the name is filled.** — [S24](vedbill_screens/24_add_party.jpg)
- Credit tab (good):
  - CREDIT DETAILS (red wallet chip): Opening Balance, **Balance Type radio "To Pay / To Receive"** (plain words), Credit Limit "No Limit" dropdown, As of Date.
  - ADDITIONAL OPTIONS (purple cog chip): Payment Reminders and Loyalty Points toggles with one-line captions, and Additional Fields with "+ Add Field". — [S25](vedbill_screens/25_party_credit_tab.jpg)
- Validation (good):
  - "Phone number must be between 8 and 15 digits" appears **twice**: inline in red under the field, and as a red toast with a ✕ icon at the top right (the toast covers the header buttons). — [S31](vedbill_screens/31_validation_toast.jpg)
- Bad:
  - **There is no Customer / Supplier choice**, although the subtitle says "customer or vendor".
  - "To Pay" is pre-selected, so a mistake flips the balance's sign. — [S25](vedbill_screens/25_party_credit_tab.jpg)
  - The GST placeholder looks like a real GSTIN.
  - "GST Type*" is required, which is jargon for a walk-in customer.
  - The form scrolls inside the modal. — [S24](vedbill_screens/24_add_party.jpg)
  - The phone rule says "8 and 15 digits" rather than "10-digit mobile". — [S31](vedbill_screens/31_validation_toast.jpg)

**S26 New Sale Invoice: the full GST bill.**
- Good:
  - It opens as a separate full-window screen with browser-like tabs ("Sale Invoice 1 ●", "+ New Ctrl+T"), so several bills can be open at once.
  - A Credit/Cash segmented switch and a cog.
  - PARTY DETAILS (name chip with ✕, +91 phone, address box, shipping with "Copy").
  - INV. DETAILS in a mint box (Invoice Number, Invoice Date). — [S28](vedbill_screens/28_item_search_in_bill.jpg)
  - Item grid: SR, ITEM, HSN, QTY, UNIT, PRICE/UNIT (Exclusive ▾), DISCOUNT (Disc %, Disc Amt), TAX (%, Tax Amt), AMOUNT, and trash. A TOTAL row, and a dashed "+ Add New Item Row". — [S26](vedbill_screens/26_sale_invoice_form.jpg)
  - The Grand Total is a **green banner** (Round Off AUTO −0.15, GRAND TOTAL ₹2,502.00). There is a PAYMENT MODE card (Cash ▾, amount, "+ Payment Type | + Bank") and BALANCE DUE in red. — [S26](vedbill_screens/26_sale_invoice_form.jpg)
  - The bottom bar has Cancel **Esc**, "View Profit", "Link Payment", "✦ AI Auto-Fill", and "Save Sale Invoice (**Ctrl+P**)". — [S26](vedbill_screens/26_sale_invoice_form.jpg)
- Bad:
  - **Row 1 turns pink and the price "28" turns dark red with no explanation** (it means below cost).
  - **The TOTAL qty "62" adds salt and butter together.**
  - The salt UNIT shows "None".
  - Tax is shown as "IGST@18%" with no explanation.
  - 11 columns in one row.
  - Typing a quantity added digits to the default "1" ("60" became "601"). — [S26](vedbill_screens/26_sale_invoice_form.jpg); [HL §5](../VedBill%20review%20and%20comparison/vedbill_hands_on_log.md)

**S27 View Profit popup (from the bill).**
- Good:
  - "Invoice #1" with a cost table (Item, Primary Qty, Secondary Qty, Purchase Price, Total Cost). Indented "↳ Layer 2" rows show the cost lots used (FIFO).
  - Five tiles: SALE AMOUNT, TOTAL COST, TAX PAYABLE, TDS RECEIVABLE, and **NET PROFIT −₹125.15 in a pink tile with red text**.
  - It answers "am I losing money on this bill?" **before saving**, which is a strong idea for a shopkeeper. — [S27](vedbill_screens/27_view_profit.jpg)
- Bad:
  - "Layer 2" and "TDS RECEIVABLE" are jargon.
  - The monospace numbers look like code.
  - It does not say *which* line causes the loss. — [S27](vedbill_screens/27_view_profit.jpg)

**S28 Item search inside the bill.**
- Good: one dropdown row packs:
  - the name;
  - a grey barcode chip "#8901058000011";
  - a "PRODUCT" tag;
  - **icon chips:** a green tag "₹28.00" (sale), a blue bag "₹30.00" (purchase), a grey box "50 / 0" (stock primary/secondary), and an amber pin "Rack A1" (location).
  - "+ Add new item" at the bottom.
  This is very information-rich for a counter. — [S28](vedbill_screens/28_item_search_in_bill.jpg)
- Bad:
  - **The chips have no text labels.** Sale and purchase prices are told apart only by icon and colour.
  - The purchase price is visible on a screen the customer may see (a setting can hide it, per [HL §4](../VedBill%20review%20and%20comparison/vedbill_hands_on_log.md)).
  - "50 / 0" is cryptic. — [S28](vedbill_screens/28_item_search_in_bill.jpg)

**S29 Payment Out dialog.**
- Good:
  - The subtitle "Record money paid to vendor".
  - PARTY NAME search, and right under it **"Current Balance: ₹7,038.00" in red**, which is context exactly where it is needed.
  - RECEIPT DETAILS (receipt no, date, time), PAYMENT MODE, a large PAID AMOUNT field (about 26 px), NOTES ("Add Note / Reference No…"), a dashed "Attach" button, a "Send SMS" toggle, and Cancel / Save Payment.
  - The page behind has TOTAL PAID / ONLINE PAID tiles and All / Cash / Cheque / Online tabs. — [S29](vedbill_screens/29_payment_out.jpg)
- Bad:
  - The receipt-number box is so narrow its placeholder is cut to "Recei".
  - There is no "pay against which bill" list.
  - There was no warning when paying more than the balance (₹10,000 against ₹7,038 in testing).
  - "Send SMS" was on by default in testing. — [S29](vedbill_screens/29_payment_out.jpg); [HL §8](../VedBill%20review%20and%20comparison/vedbill_hands_on_log.md)

**S30 Edit Company Profile.**
- Good:
  - A two-column modal. On the left: COMPANY LOGO (a dark circle with initials "TE" and a camera badge), SIGNATURE box, LETTERHEAD dashed upload ("Max 2000x200px") with "- Hide".
  - On the right: Business Name*, Phone*, GST Number with VERIFY, and a "Non-GST Firm" checkbox with a helpful note ("GST will not be applicable to invoices for this firm"). Address fields, PIN Code (6-digit) in the label, GST State Code dropdown, Country*. "+ Add Custom Field". — [S30](vedbill_screens/30_company_profile.jpg)
- Bad:
  - **"Delete Company" is a red text link in the same footer as Cancel / Update Details**, only one click away.
  - The signature box is pre-filled with "VedbillDemoSign".
  - The initials "TE" come from "Test" rather than "TK" (the header shows "TK").
  - The state is not filled from the GSTIN. — [S30](vedbill_screens/30_company_profile.jpg); [HL §4](../VedBill%20review%20and%20comparison/vedbill_hands_on_log.md)

### Inferences
- VedBill's ease of use is high where a screen answers one question with a big number plus plain words: You Will Get/Pay, Expiry buckets, View Profit, Adjust Stock. It drops sharply where the app exposes its accounting model: DR/CR, UNUSED, B2B/IGST, Layer 2, Direct/Indirect, PRI/SEC.
- Red and green are used for *kinds of data*: qty in red, sale price in green, inwards blue, outwards red, DR green, CR red. They are not used for *good versus bad*. So the colours a shopkeeper learns on one screen mean something else on another. This is the most important design flaw to avoid copying.
- Several reassurance surfaces disagree with the underlying data: the dashboard expiry card, the GSTR error ticks, and "Automatic data protection active". A trust signal that is wrong is worse than none.

### Gaps
- None of the screenshots shows the POS with items in the cart, the printed invoice, the settings screens, the purchase bill form, or the Modern POS view. So this review cannot judge them visually (the log describes some of them in text).
- Font sizes and colours are estimated from JPG screenshots. No CSS values or contrast ratios were measured.
- No hands-on timing (for example, seconds to bill 5 items) was recorded, so speed claims are qualitative.

---

## Key question B: why does the item "Stock Status" card (S02/S03) work, and what is weak about it?

### Takeaway
The card works because it is a small, fixed, labelled summary with **one hero number** (current quantity, about 30 px bold), three supporting facts in a 2×2 grid, a coloured icon chip that makes its category clear at a glance, and a sibling "Pricing & Tax" card built the same way, so the two read as a matched pair. Its weaknesses are that the colour does not carry meaning (red for a healthy 90 pcs), empty values look like data ("—", italic "Not set"), and it leaves out the things a shopkeeper most needs from stock: whether it is low, expiry/batch warnings, and secondary-unit stock.

### Cited Findings

**Layout.**
- The detail pane uses a 2-column card grid. "Pricing & Tax" (left) and "Stock Status" (right) are equal width (about 505 px each) and equal height (about 315 px), with about 20 px gutters. "Additional Information" (Category, HSN Code, Unit) spans the full width below. — [S02](vedbill_screens/02_items_list_detail_butter.jpg)
- Each card has 1 px grey borders, about 8 px corner radius, and about 20 px inner padding. A faint quarter-circle tint sits in the top-right corner: mint on Pricing, pink on Stock. That quietly colour-codes the card. — [S02](vedbill_screens/02_items_list_detail_butter.jpg)
- Card header:
  - a **36 px rounded-square icon chip** with a pale tinted background and a line icon (a green price-tag on Pricing, a red box/cube on Stock);
  - the bold title (about 16 px) "Stock Status";
  - a hairline divider under the header. — [S02](vedbill_screens/02_items_list_detail_butter.jpg)
- The body is a 2-column label/value grid: CURRENT QUANTITY (hero, full row) / MINIMUM STOCK LEVEL + STOCK VALUE / STORAGE LOCATION. — [S03](vedbill_screens/03_item_detail_salt.jpg)

**Hierarchy and type.**
- Labels are **small uppercase** (about 12 px), dark grey, medium weight. Values are about 16 px semibold black. The single hero value is about 30 px bold. That gives 3 clear type levels and nothing else. — [S02](vedbill_screens/02_items_list_detail_butter.jpg)
- The hero is **"27"** with a small "PCS" unit (about 15 px, dark grey) set on the same baseline. Number first, unit muted, which is good for scanning. — [S02](vedbill_screens/02_items_list_detail_butter.jpg)
- The Pricing card mirrors this. Its hero is SALE PRICE **"₹275.00"** (about 22 px bold green). TAX RATE is a grey pill chip "GST@5%". PURCHASE PRICE ₹250.00 and MRP ₹290.00 are plain 16 px values. — [S02](vedbill_screens/02_items_list_detail_butter.jpg)

**What is shown.**
- Current quantity, minimum stock level, stock value (₹6,750.00 = 27 × ₹250 purchase price; ₹2,700.00 = 90 × ₹30), and storage location ("Rack A1"). That is four facts and no table, no chart, no history. History lives in a separate "Transactions" tab. — [S02](vedbill_screens/02_items_list_detail_butter.jpg), [S03](vedbill_screens/03_item_detail_salt.jpg), [S04](vedbill_screens/04_item_transactions.jpg)
- The action that changes the card ("Adjust Stock") is in the item header, next to "Edit Item". — [S03](vedbill_screens/03_item_detail_salt.jpg)

**Weaknesses.**
- **The quantity is always red**, healthy or not. It is red for 27 pcs with no minimum set, and red for 90 pcs against a minimum of 10. The header's red dot already means "LOW STOCK", so red here falsely signals danger. — [S02](vedbill_screens/02_items_list_detail_butter.jpg), [S03](vedbill_screens/03_item_detail_salt.jpg)
- In the list beside it, **secondary qty "0 CTN" and "0 PCS" are also red**. The salt has no secondary unit at all, yet shows "0 PCS". — [S02](vedbill_screens/02_items_list_detail_butter.jpg), [S03](vedbill_screens/03_item_detail_salt.jpg)
- **Empty values are shown three ways:**
  - an em-dash "—" for minimum stock level, which looks like a real value;
  - italic "*Not set*" for storage location;
  - "—" for Category in Additional Information.
  None of them invites the user to set the value (no "Set minimum →" link). — [S02](vedbill_screens/02_items_list_detail_butter.jpg)
- **No relation between qty and minimum.** There is no bar, no "9× above minimum", and no "Low" or "OK" badge. The user must compare 90 with 10 in their head. — [S03](vedbill_screens/03_item_detail_salt.jpg)
- **No batch or expiry signal.** Butter's only batch expired 41 days earlier (S13), yet its Stock Status card shows nothing. — [S02](vedbill_screens/02_items_list_detail_butter.jpg) vs [S13](vedbill_screens/13_expiry_report.jpg)
- **Secondary-unit stock** (cartons) is not in the card, though it is in the list. — [S02](vedbill_screens/02_items_list_detail_butter.jpg)
- **The basis of "Stock Value" is not labelled** (at purchase price, not sale price or MRP). — [S02](vedbill_screens/02_items_list_detail_butter.jpg)
- **The sibling Pricing card shows salt's sale ₹28.00 in confident green** above purchase ₹30.00 and MRP ₹25.00, with no "below cost" or "above MRP" warning. The tax chip GST@18% on HSN 2501 (salt) has no flag either. — [S03](vedbill_screens/03_item_detail_salt.jpg); [HL §2](../VedBill%20review%20and%20comparison/vedbill_hands_on_log.md)
- No "last purchased / last sold" date and no sales speed ("about 12 days of stock left"). — [S03](vedbill_screens/03_item_detail_salt.jpg)

### Inferences
- What to copy:
  - the paired-card structure (Price card + Stock card, same anatomy);
  - the 36 px tinted icon chip plus a bold title;
  - uppercase micro-labels with bigger values;
  - one hero number per card with a muted unit;
  - the 2×2 fact grid;
  - the restraint of four facts per card.
- What to improve:
  - colour the hero by state (green when OK, amber near minimum, red at or below minimum, grey at zero);
  - add a thin qty-against-minimum bar or a "Low / OK" pill;
  - replace "—" with a muted "Not set · Set" link;
  - show secondary units as "27 PCS (2 CTN 3 PCS)" rather than a separate red 0;
  - add an expiry line ("1 batch expired") in red only when relevant;
  - label stock value "at cost";
  - add below-cost and above-MRP warnings in the price card.
- The whole card is readable from about 1 m. The hero, at about 30 px, is the only thing needed for the "how many do I have?" glance. That is probably why it felt good to the user.

### Gaps
- The card was not seen in a low-stock or zero-stock state, so it is unknown whether VedBill changes colour or adds a badge then. The header's "LOW STOCK" counter suggests it tracks the state but does not show it in the card.
- How the card looks on a narrow window or a phone is unknown (VedBill is desktop only).

---

## Key question C: which patterns recur across VedBill, and which are worth copying?

### Takeaway
Nine patterns repeat and make VedBill feel coherent. Copy the list+detail pane, the paired icon-chip cards, the summary strip, the key-cap hotkey hints, the explained empty states, the chip-row report navigation, and the bucket tiles. Do not copy the always-red/always-green data colours, the funnel-on-every-column tables, the abbreviations, or the in-header marketing.

### Cited Findings
1. **Two-pane list + detail.** A search box, filter pills (All filled green, others grey), a compact list with a selected-row green left bar, and a detail pane with an icon, name, status pill, actions, and tabs (Details | Transactions). It is used for Items, Parties, and Expenses. — [S02](vedbill_screens/02_items_list_detail_butter.jpg), [S06](vedbill_screens/06_party_detail.jpg), [S10](vedbill_screens/10_expenses.jpg)
2. **Cards with tinted icon chips.** A rounded-square pastel chip, a line icon, and a bold title. The colour differs per card type (green price, red stock, green phone, red credit, amber info, blue address, purple options). — [S02](vedbill_screens/02_items_list_detail_butter.jpg), [S06](vedbill_screens/06_party_detail.jpg), [S24](vedbill_screens/24_add_party.jpg), [S25](vedbill_screens/25_party_credit_tab.jpg), [S20](vedbill_screens/20_backup.jpg)
3. **Summary strip above lists and reports.** 2–5 label:value cells divided by thin lines, sometimes with coloured dots or icon chips. — [S02](vedbill_screens/02_items_list_detail_butter.jpg), [S06](vedbill_screens/06_party_detail.jpg), [S08](vedbill_screens/08_sale_invoice_list.jpg), [S10](vedbill_screens/10_expenses.jpg), [S12](vedbill_screens/12_stock_summary.jpg), [S16](vedbill_screens/16_receivable_bills.jpg)
4. **Mint-green primary buttons with a "+" icon.** The primary action is filled green and the secondary is outlined green or grey. This is applied consistently (Add Item, Add New Party, Add Expense, Sale Invoice, Save). — [S02](vedbill_screens/02_items_list_detail_butter.jpg), [S06](vedbill_screens/06_party_detail.jpg), [S10](vedbill_screens/10_expenses.jpg), [S21](vedbill_screens/21_add_item_form.jpg)
5. **Key-cap hotkey hints shown on buttons.** F1, Alt+C, F2/F3/F10/F4/F6, Ctrl+S, Alt+O, Alt+N on the POS; Esc, Ctrl+T, Ctrl+P on the bill; Esc and Ctrl+S on the batch grid. — [S09](vedbill_screens/09_pos.jpg), [S26](vedbill_screens/26_sale_invoice_form.jpg), [S23](vedbill_screens/23_opening_batches.jpg)
6. **Explained empty states.** An icon in a soft circle, a bold title, a one-line reason, and sometimes a call-to-action button. — [S10](vedbill_screens/10_expenses.jpg), [S18](vedbill_screens/18_barcode_generator.jpg), [S19](vedbill_screens/19_recycle_bin.jpg)
7. **Chip-row report navigation.** "← Reports Center | GROUP LABEL | sibling reports…", with the current report highlighted. — [S12](vedbill_screens/12_stock_summary.jpg), [S13](vedbill_screens/13_expiry_report.jpg), [S14](vedbill_screens/14_gstr1.jpg), [S15](vedbill_screens/15_profit_loss.jpg), [S16](vedbill_screens/16_receivable_bills.jpg)
8. **Status pills.** Small uppercase text on a tinted background with a dot: UNPAID red, PARTIAL amber, PAID/UNUSED green, Upcoming blue, ACTIVE green, EXPIRED red. — [S04](vedbill_screens/04_item_transactions.jpg), [S07](vedbill_screens/07_party_transactions.jpg), [S08](vedbill_screens/08_sale_invoice_list.jpg), [S13](vedbill_screens/13_expiry_report.jpg), [S16](vedbill_screens/16_receivable_bills.jpg)
9. **Segmented two-option switches** for mode choices: Add/Reduce Stock, Credit/Cash, Pricing/Stock, GST & Address / Credit Limit, Item/Service, To Pay / To Receive. — [S05](vedbill_screens/05_adjust_stock.jpg), [S26](vedbill_screens/26_sale_invoice_form.jpg), [S21](vedbill_screens/21_add_item_form.jpg), [S24](vedbill_screens/24_add_party.jpg), [S25](vedbill_screens/25_party_credit_tab.jpg)

Patterns that do harm:
- **Fixed data colours:** current qty always red, sale price always green, Outwards red, CR red. — [S03](vedbill_screens/03_item_detail_salt.jpg), [S12](vedbill_screens/12_stock_summary.jpg), [S06](vedbill_screens/06_party_detail.jpg)
- **A sort icon and a funnel on every table header.** — [S04](vedbill_screens/04_item_transactions.jpg), [S07](vedbill_screens/07_party_transactions.jpg), [S08](vedbill_screens/08_sale_invoice_list.jpg)
- **Abbreviations and raw labels:** PRI/SEC QTY, TXN, INV, PURCH., `PURCHASE_INV`, DR/CR. — [S02](vedbill_screens/02_items_list_detail_butter.jpg), [S07](vedbill_screens/07_party_transactions.jpg), [S08](vedbill_screens/08_sale_invoice_list.jpg), [S23](vedbill_screens/23_opening_batches.jpg)
- **Modal on modal and scroll-inside-modal forms.** — [S22](vedbill_screens/22_item_stock_tab.jpg), [S23](vedbill_screens/23_opening_batches.jpg), [S24](vedbill_screens/24_add_party.jpg)
- **Duplicate feedback:** an inline error plus a toast; two add buttons. — [S31](vedbill_screens/31_validation_toast.jpg), [S08](vedbill_screens/08_sale_invoice_list.jpg)
- **The marketing pill ("FREE DEMO") and the support number in the centre of the work header** on every screen. — [S01](vedbill_screens/01_dashboard.jpg)

### Inferences
- Worth copying, in priority order:
  1. key-cap hotkey hints on the actual buttons;
  2. the paired icon-chip cards with one hero number;
  3. the summary strip with plain labels ("You Will Get / You Will Pay");
  4. expiry bucket tiles that state "Loss: ₹";
  5. "Current Balance" shown under the party picker in payment forms;
  6. the bill's "View Profit" check before saving;
  7. the item-search row that shows price, stock and rack;
  8. empty states that explain themselves;
  9. the Recycle Bin with counted, colour-coded bulk actions;
  10. multi-tab bills (Ctrl+T).
- The overall visual style (white cards, about 8 px radius, 1 px borders, mint primary, navy sidebar) is generic modern SaaS. It is not a differentiator. Our app can match it without copying it.

### Gaps
- The consistency of keyboard flow (the Enter-key order) could not be checked from still images. The log says it is configurable per screen ([HL §4](../VedBill%20review%20and%20comparison/vedbill_hands_on_log.md)).

---

## Key question D: rating each screen (1–5) for a non-technical kirana shopkeeper

### Takeaway
The everyday screens score 4. Setup forms and the bill score 3 because of jargon, placeholders and unexplained colours. The accounting and GST reports and the barcode tool score 2. Average about 3.3 / 5.

### Cited Findings

| # | Screen | Score | One-line why |
|---|---|---|---|
| 01 | Dashboard | 3 | Plain "You Will Get / Pay" cards, but a giant near-empty chart, "1 You Will Get" wording, and an expiry card that misses an expired batch. — [S01](vedbill_screens/01_dashboard.jpg) |
| 02 | Items list + detail (butter) | 4 | Clear two-pane layout and calm cards. Red qty, red "0 CTN" and "—" placeholders mislead. — [S02](vedbill_screens/02_items_list_detail_butter.jpg) |
| 03 | Item detail (salt) | 4 | Same strengths. Rack A1 and min level shown, but sale below cost and above MRP sit in confident green. — [S03](vedbill_screens/03_item_detail_salt.jpg) |
| 04 | Item transactions | 3 | Signed green/red qty is readable. No running stock, and filter icons everywhere. — [S04](vedbill_screens/04_item_transactions.jpg) |
| 05 | Adjust stock | 4 | Big Add/Reduce switch and a friendly example reason. Doesn't show current or new stock. — [S05](vedbill_screens/05_adjust_stock.jpg) |
| 06 | Party detail | 3 | Good matched cards. DR/CR, unlabelled icon chips and "Regular: GSTIN" confuse. — [S06](vedbill_screens/06_party_detail.jpg) |
| 07 | Party transactions | 2 | `PURCHASE_INV`, "UNUSED", a hash payment id, and no running balance: not a khata a shopkeeper recognises. — [S07](vedbill_screens/07_party_transactions.jpg) |
| 08 | Sale invoice list | 4 | Totals strip and Cash/Credit/Due tabs are clear. Two add buttons and a "TXN" header. — [S08](vedbill_screens/08_sale_invoice_list.jpg) |
| 09 | POS | 4 | Hotkeys on every button and a clear cart and change panel. Empty cart gives no hint, and the key order is odd. — [S09](vedbill_screens/09_pos.jpg) |
| 10 | Expenses | 4 | Familiar categories and an explained empty state. "Direct/Indirect" is jargon. — [S10](vedbill_screens/10_expenses.jpg) |
| 11 | Reports Center | 3 | Well grouped and searchable, but 54 reports with no description of each. — [S11](vedbill_screens/11_reports_center.jpg) |
| 12 | Stock summary | 3 | Colour-coded In/Out/Closing helps. "117.00 Units", N/A, and 8 filters. — [S12](vedbill_screens/12_stock_summary.jpg) |
| 13 | Expiry report | 4 | Traffic-light bucket tiles with "Loss: ₹" are excellent. Mfg-after-expiry not flagged, and grocery-irrelevant columns. — [S13](vedbill_screens/13_expiry_report.jpg) |
| 14 | GSTR-1 | 2 | CA-grade jargon, 3-decimal rupees, and falsely all-green error ticks. — [S14](vedbill_screens/14_gstr1.jpg) |
| 15 | Profit & Loss | 2 | "Sale Plus / Purchase Minus" is plain, but the filters eat the screen and the profit line is below the fold. — [S15](vedbill_screens/15_profit_loss.jpg) |
| 16 | Receivable bills | 4 | Clear who-owes-what with Overdue/Upcoming split. Empty due dates unexplained. — [S16](vedbill_screens/16_receivable_bills.jpg) |
| 17 | Ved AI | 3 | Hinglish examples are very friendly. Needs the user's own AI key, and is read-only despite "kardo" suggestions. — [S17](vedbill_screens/17_ved_ai.jpg) |
| 18 | Barcode generator | 2 | 16 tiny-label fields and 5 config dropdowns. Live preview is the only easy part. — [S18](vedbill_screens/18_barcode_generator.jpg) |
| 19 | Recycle bin | 4 | Plain explainer, counts, and a clearly red permanent-delete button. — [S19](vedbill_screens/19_recycle_bin.jpg) |
| 20 | Backup | 4 | Three plain cards and a reminder toggle. The "protection active" badge may overclaim. — [S20](vedbill_screens/20_backup.jpg) |
| 21 | Add item (pricing) | 3 | Helpful in-card tips, but "Description Placeholder" / "Wireless Mouse" placeholders, no margin warning, and tax default None. — [S21](vedbill_screens/21_add_item_form.jpg) |
| 22 | Add item (stock) | 3 | Rack and low-stock fields are good. The placeholder "10" looks like a set value, and the batch caption is empty. — [S22](vedbill_screens/22_item_stock_tab.jpg) |
| 23 | Opening batches grid | 3 | Spreadsheet speed with Esc/Ctrl+S hints. A modal-on-modal, horizontal scroll, and no date checks. — [S23](vedbill_screens/23_opening_batches.jpg) |
| 24 | Add party | 3 | Autofocus and a disabled Save until valid. No customer/supplier choice, and GST Type* is required. — [S24](vedbill_screens/24_add_party.jpg) |
| 25 | Party credit tab | 4 | "To Pay / To Receive" in plain words and captioned toggles. "To Pay" default is risky. — [S25](vedbill_screens/25_party_credit_tab.jpg) |
| 26 | Sale invoice form | 3 | Tabs, round-off and a green total banner are good. Unexplained pink row, mixed-unit total qty, 11 columns. — [S26](vedbill_screens/26_sale_invoice_form.jpg) |
| 27 | View profit | 4 | Loss shown before saving is gold. "Layer 2" and "TDS" jargon. — [S27](vedbill_screens/27_view_profit.jpg) |
| 28 | Item search in bill | 4 | Price, cost, stock and rack in one row. The chips have no labels. — [S28](vedbill_screens/28_item_search_in_bill.jpg) |
| 29 | Payment out | 3 | Current balance shown right under the party is great. Truncated receipt box, no bill allocation, no overpay warning. — [S29](vedbill_screens/29_payment_out.jpg) |
| 30 | Company profile | 3 | Clean two-column form with a Non-GST note. "Delete Company" sits beside Cancel, and the signature is pre-filled. — [S30](vedbill_screens/30_company_profile.jpg) |
| 31 | Validation toast | 4 | Clear inline message near the field. A duplicate toast covers the header, and the rule ("8–15 digits") isn't Indian-mobile specific. — [S31](vedbill_screens/31_validation_toast.jpg) |

### Inferences
- Simple mean of the 31 scores ≈ 3.3. Screens a shopkeeper uses daily (02, 03, 05, 08, 09, 16, 28) mostly score 4. Screens for an accountant (07, 14, 15) and setup-heavy tools (18) score 2.
- Comparison hooks for Apna Kaarobar:
  - match or beat the 4-rated daily screens;
  - make the party ledger a true khata with a running balance (VedBill's weakest everyday screen);
  - put the P&L result at the top in one sentence;
  - use state-based colour for stock.

### Gaps
- The scores are one reviewer's judgement from still images. No shopkeepers were tested.
- Screens not captured (printed invoice, settings, purchase bill, POS in use) are not rated.
