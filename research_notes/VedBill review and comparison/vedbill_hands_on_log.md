# VedBill hands-on test log (2026-12-12)

VedBill v4.6.2, installed on the test laptop that day. Free plan, "Single PC (Local)" company, logged in as owner/Admin.

**How it was driven.** The computer-use tool broke after the laptop locked at 22:31 (blank screenshots, clicks not delivered). With the user's approval, VedBill was restarted with Chromium's remote-debugging port (9471, local only). It was then driven by real mouse clicks and typing sent through the DevTools protocol, with a screenshot after each step. Some form fields were filled by setting their values through the page's own input events. Everything below was seen on screen or read from the live page text. All data is made up (test company "Test Kirana Mart", Lucknow UP, GSTIN 09AAACT1234Q1Z2 with a valid check digit; parties and items invented).

## 1. Dashboard (empty company)
- Cards: Sales, Purchases, You Will Get, You Will Pay, a Sales & Purchases chart (Line/Area/Bar, This Month), Inventory Value (with a without-tax toggle), Inventory Alerts, Expiry Management (This Week), Other Expenses (last 30 days).
- Header: a company switcher (Local/Admin badge), a support phone number, a "FREE DEMO" button, and New Sale / New Purchase.
- **Odd:** on 12 Dec, the chart's hover marker sat on "11 Dec", which looks like a UTC date. Empty cards say "None Sales" and "None Purchases" (grammar).
- After the test entries: Sales ₹2,502 (1), You Will Pay ₹3,498. Gupta's opening ₹5,000 payable less the ₹1,502 sale balance is netted correctly. Inventory Alerts showed 1 item critical. **Expiry Management said "No items expiring soon" while a batch had expired 41 days earlier.** The Expiry *report* does flag it.

## 2. Items
Form fields:
- Photo; Item/Service switch; name*; unit (popup with primary unit, optional secondary unit and conversion rate); HSN; barcode, with a generate button.
- Description; category (+ add).
- Pricing tab: sale price (Excl/Incl, Disc %, Disc ₹), purchase price (Excl/Incl), MRP (MRP Disc %/₹, plus a "Calc sale price" toggle from MRP), flat wholesale price.
- Tax rate list: None, IGST@0/0.25/3/5/12/18/28/40%, GST@0/0.25/3/5/12/18/28/40%, Exempt.
- Multi Price toggle; Custom Fields toggle.
- Stock tab: primary and secondary opening qty, opening purchase price (copied from the purchase price), as-of date, storage location (rack), low-stock alert, Batch Tracking and Serial No. Tracking toggles.

Tests:
- **Empty save:** no toast was caught. Nothing was saved and the name field is marked *.
- **"Tata Salt 1kg", HSN 2501 (salt, nil-rated) at GST@18%: saved with no warning.** There is no HSN-against-rate check.
- **Sale ₹28, purchase ₹30, MRP ₹25: saved with no warning** (selling below cost, and above MRP, which is illegal for packaged goods). On the bill the price later shows in red (below cost), but the item master never warns.
- Unit left blank: saved. The invoice later printed "PCS" for it.
- Opening qty 50 at ₹30 → stock value ₹1,500, correct. Rack "Rack A1" and low-stock 10 saved.
- **Duplicate name blocked:** "An item with the name "Tata Salt 1kg" already exists." **Duplicate barcode blocked:** "An item with the code "8901058000011" already exists." Good.
- Unit popup: the default unit list is PCS, KG, GM, LTR, ML, BTL, BOX, BAG, DZN, CTN (+ add new). The conversion is worded "1 PIECES = [x] CARTONS", but the example says "1 BOX = 12 PIECES"; the direction is confusing. **A conversion rate of 0 was accepted** ("Unit settings saved").
- "Amul Butter 500g": PCS/CTN, HSN 0405, GST@5%, sale ₹275, purchase ₹250, MRP ₹290.
- Batch tracking: the toggle shows a toast "Batch Tracking enabled for this item". "Add Opening Batches" opens a grid with batch no*, model no, size, mfg date, expiry date, MRP, sale, purchase, wholesale, primary qty*, secondary qty and barcode, plus "Generate Barcodes for All", Esc and Ctrl+S. The opening qty then comes "(From Batches)".
- **Batch with mfg 20-12-2026 and expiry 01-11-2026 (expiry before manufacture, and already expired): accepted without warning.**
- The item detail page shows pricing, stock status, min level, stock value, storage location, HSN, an Adjust Stock button and a Transactions tab.

## 3. Customers & Vendors (Parties)
Form fields:
- Name*; phone (+91 country picker).
- Tab "GST & Address": country, GST with a VERIFY button (opens the GST portal search), email, GST Type* (None / Regular / Composition / Unregistered / Consumer), group (+ add group), billing address (building, street, city, PIN, GST state dropdown), shipping address.
- Tab "Credit Limit & Balance": opening balance, To Pay / To Receive, credit limit (No Limit / set), as-of date, Payment Reminders toggle, Loyalty Points toggle, 4 custom fields.
- There is no customer/vendor type. Every party is listed as "Customer".

Tests:
- Phone "12345" → "Phone number must be between 8 and 15 digits" (inline and toast). This accepts 8–9 digit numbers, which are not valid Indian mobiles.
- PIN "2260" → "PIN Code must be exactly 6 digits numeric". Good.
- **GSTIN 09ABCDE1234F1Z5 (wrong check digit) was accepted.** Party created and stored as "Unregistered: 09ABCDE1234F1Z5". GST Type stays "Unregistered" even when a GSTIN is typed, and the state is not filled from the GSTIN's first two digits (it stayed blank).
- A valid GSTIN 27PQRST5678K1Z2 also did not auto-set the GST type or state. Set to Regular by hand.
- The opening balance of ₹5,000 To Pay saved. The list shows ₹5,000.00 "Payable".
- **A party with ₹0 balance shows a red "Payable" label.**
- The party detail page has WhatsApp, reminder-bell and "Card" buttons, loyalty points, and a Transactions tab.

## 4. Company profile and Settings
- Edit Company: business name*, phone*, GST number + VERIFY, Non-GST Firm checkbox, address, city, PIN, GST state code, country*, logo, signature (pre-filled "VedbillDemoSign"), letterhead upload, custom fields, Delete Company. **The state is not taken from the GSTIN; it was picked by hand.**
- General settings:
  - passcode protection; app lock on startup
  - multi-currency; multi-firm; category hierarchy
  - delivery challan; fixed assets
  - "Stop Negative Stock Sale" (off by default)
  - default units; serial tracking
  - round off (nearest, precision, show on invoice); default discount
  - hide purchase price; show previous balance; update last sale price; keep sale price blank
  - amount-change behaviour; quantity and amount decimal places (0–6); interface zoom
  - change phone (OTP); data folder (AppData\Roaming\vedbill, can be changed)
  - **Gemini AI Auto-Fill: the user brings their own Gemini API key.**
- Users & Access:
  - "Local Only" or "Enable Online Sync"
  - staff with roles (Biller, Salesman, Accountant…), roles & powers, connected devices, activity history
  - the owner is listed with the login phone
- Invoice Settings:
  - rename the transaction types
  - WhatsApp via Automatic WhatsApp (Server), Personal WhatsApp (web link), or Scan QR Code (desktop app, the default)
  - auto-send invoices; a WhatsApp invoice theme ("Classic Tally"); the bill message template with tags
- POS Settings:
  - default printer; 80 mm; POS price mode Tax Inclusive (MRP)
  - logo, QR and font size; discount display; receipt theme
  - auto cut, cash drawer, ESC/POS raw mode; raster mode for Tamil/Gujarati/Arabic
  - header and company fields; item column visibility (HSN, MRP, batch, expiry, mfg, size, model, serial); print preview; UPI QR
- Taxes & GST:
  - enable GST; default GST rate; default inclusive/exclusive
  - HSN; additional cess; reverse charge
  - **"Enable Place of Supply" (off by default)**; composite scheme
  - TCS/TDS rate management
- **Enter Key Flow:** a per-screen editor for which field the Enter key moves to. The invoice flow is Party → … → Item → HSN → Qty → Price → Discount → Save (Ctrl+P). Clever.
- Items Settings: party-wise item rate (remembers a price per customer); prefix/suffix numbering; custom fields per section.
- Invoice Customize: billing/shipping address, whole-number amounts, amount in words, font sizes, transport details (e-way bill and PO fields), payment info (bank, cheque), totals, "You Saved", an HSN summary style (detailed/compact/hidden), purchase margin columns.

## 5. Sale invoice
- Opens in its own tabbed window ("Sale Invoice 1", "+ New Ctrl+T"). Credit/Cash switch. Party search shows address, phone, GSTIN and current balance; "+ Add new party" is available.
- Invoice number auto 1; date.
- **No Place of Supply field** by default. It is decided from the party's GSTIN; the printed invoice showed "STATE OF SUPPLY: Maharashtra".
- Item search shows sale price, purchase price, stock (pri/sec) and rack location.
- Bill to Gupta Wholesale (GSTIN 27…, Maharashtra) from the UP company: **the tax switched itself to IGST@18% and IGST@5%.** Correct.
- Qty typing appended to the default "1" (typing "60" gave 601): a usability trap when the field is not auto-selected.
- **Tata Salt qty 60 with only 50 in stock: allowed** (negative stock is allowed by default). The row turned red, apparently for price below cost.
- Butter 2 × ₹275, 10% discount → ₹495 + 5% = ₹519.75. Salt 60 × ₹28 = ₹1,680 + 18% = ₹1,982.40. Total ₹2,502.15, auto round-off −₹0.15 → **₹2,502.00. Correct.**
- **The total qty cell shows "62"**, adding salt and butter units together.
- **"View Profit" popup (clever):** per-line FIFO cost layers. Tata Salt 50 @ ₹30 plus "Layer 2" 10 @ ₹30 for the oversold part; butter 2 @ ₹250. Sale ₹2,502, cost ₹2,300, tax payable ₹327.15, TDS receivable ₹0, **net profit −₹125.15** (correct).
- Received ₹1,000 cash; balance due ₹1,502.
- Pressing Escape on the bill opens "Discard Changes" with Cancel / **Draft** / Close. Saving drafts is useful.
- Saving (Ctrl+P / button) opened an in-app viewer (zoom, "Advance Edit") with the tax invoice. **No OS print dialog**, so no print-to-PDF hang.
- The printed invoice has: company block with GSTIN and state code; bill-to with GSTIN and state code; HSN, qty, unit, price, disc %, disc amount, tax %, tax amount, amount; amount in words; sub-total; round-off; grand total; received; balance; **"You saved: ₹85.00"** (MRP minus price plus discount); an HSN summary table with IGST; T&C; signatory. Two copies are rendered (original plus a duplicate).

## 6. Sale return / credit note
- The list has totals, paid/unpaid/partial filters, This Month, and a Download Report button.
- Form: party, Credit Note No 1, **"Invoice No" as a free-text box**, date, item grid, payment.
- Test: party Sharma Kirana (never billed), Invoice No "1" (actually Gupta's invoice, where only 2 butter were sold at 10% off), return **5** butter.
- **Saved without any check.** Credit note #1 for ₹1,444 (5 × ₹275 + CGST/SGST 2.5% each) against invoice 1, with the full price and the discount ignored. Stock rose by 5. The printed CGST/SGST halves were ₹34.38 + ₹34.38 against a total of ₹68.75.

## 7. Purchase bill
- The same tabbed window. Bill No is free text. **Saved with Bill No blank** (the supplier's invoice number is not required, though ITC matching needs it).
- 100 × Tata Salt @ ₹30 + IGST 18% = **₹3,540, correct.** Stock rose by 100.

## 8. Payment out
- Form: party search (shows the current balance, Gupta ₹7,038 payable, correct); receipt no; date and time; payment mode; paid amount; notes; attach; **"Send SMS" on by default** (switched off for the test).
- **Paid ₹10,000 against ₹7,038 due: saved with no warning** ("Payment sent successfully!"). The status shows "Unused": the payment is not set against bills automatically, and there is no bill-wise allocation on the form.
- **Cash was allowed to go negative** (−₹9,000 in the balance sheet).

## 9. Reports (Reports Center: 54 reports)
- Sales (10), Purchase (7), Inventory (9), GST (5: GSTR-1, GSTR-2, GSTR-3B, HSN/SAC Summary, ITC), Receivable & Payable (5), Accounting (11), Expense (3), Order & Delivery (4).

**Stock Summary.**
- Butter: opening 24 + in 5 − out 2 = 27. Salt: 50 + 100 − 60 = 90. Value ₹9,450 at purchase price. Correct.
- **The warehouse filter lists demo godowns "Main Godown (BLR)", "Store - MG Road", "Warehouse - Peenya"** that this company never created.
- "TOTAL ITEMS IN STOCK 117.00 Units" mixes units.

**Expiry Report.** Correctly shows batch B-2611 EXPIRED, 41 days ago, 27 at risk, ₹6,750 loss. Mfg-after-expiry is not flagged.

**GSTR-1.**
- Filters: B2B / B2C / exports, exclude e-invoices, turnover slab (4- or 6-digit HSN).
- Rows: Gupta B2B inv 1 at 18% (taxable ₹1,680, IGST ₹302.40) and 5% (₹495, ₹24.75), POS 27. **The credit note to Sharma is listed as B2B with the invalid GSTIN 09ABCDE1234F1Z5**, though the party is "Unregistered". CGST/SGST are shown to three decimals (−₹34.375).
- **The "GSTR Errors" strip showed all green ticks** (Business, Tax, Item, Party, Invoice) despite the invalid GSTIN.

**GSTR-3B.** Outward taxable ₹2,175, IGST ₹327.15; eligible ITC ₹540; ITC used ₹327.15; carry forward ₹212.85. **The ₹1,375 credit note is not deducted in 3B, though GSTR-1 includes it.**

**Profit & Loss.** Sale ₹2,502, credit note ₹1,444, purchase ₹3,540, tax lines, opening stock ₹7,500, closing stock ₹9,450 → **gross/net loss ₹250. Arithmetically correct** (net sales ex-tax ₹800 − COGS ₹1,050). Opening stock is a debit, not profit (unlike BUSY).

**Balance Sheet.** **Does not balance:** Total Equities & Liabilities −₹11,452.00 against Total Assets ₹1,048.00.
- It has a "Difference in Opening Balance" line of −₹5,000.
- Gupta appears as a creditor (−₹1,460) and as a debtor (₹1,502) at the same time.
- Cash is −₹9,000.

**Trial Balance.** Debit ₹22,485.75 against credit ₹22,486.15: **off by ₹0.40.**

**Party-wise P&L.** Total sale ₹744.60, profit −₹305.40. **This disagrees with the P&L (₹800 net sales, −₹250).** The credit-note party shows −₹1,375.25.

**Day Book (opened from the "Cash/Bank Book" link, which goes to the wrong report).**
- Money in ₹2,502 for the sale, though only ₹1,000 was received.
- The unpaid purchase of ₹3,540 and the ₹1,444 credit note are counted as money out.
- Closing balance −₹12,482; the actual cash position is −₹9,000.

**Stock Aging.** FIFO valuation ₹9,525, which differs from the Stock Summary's ₹9,450 (the summary says "Stock Summary Match").

## 10. Other screens
- **Expenses:** categories (Office Rent, Electricity Bill, Travel, Tea & Snacks, Repair & Maint., Other); Direct/Indirect; paid/unpaid; date range defaults to the FY (01-04-2026 to 31-03-2027).
- **Ved AI:** Hinglish suggested questions ("Aaj ki total sale kitni hai?", "Stop negative stock sale on kardo"). "Phase 1 Read-Only". Needs the user's own key ("Setup Ved AI Key").
- **POS:**
  - columns: item code, name, qty, unit, price (incl. tax), discount, tax, total
  - hotkeys: F2 qty, F3 disc, F10 price, F4 delete, F6 unit; split payment Alt+N; save Ctrl+S; cash drawer Alt+O
  - cart summary with change due
- **Sidebar menus:**
  - Sales: invoices, quotation, proforma, sale order, return/CN
  - Purchase: bill, order, return/DN
  - Fund Flow: payment in/out
  - Reports: All Reports, receivable bills, payable bills, party-wise P&L, party ledger
  - Account Book: bank account, cash payments
  - Extra Tools: barcode generator, import item/parties, update items in bulk, bulk stock adjustment, export item/parties, bulk delete, recycle bin, merge utility
  - also Backup and Referral
- Not exercised by hand: POS sale, expense entry, backup/restore, recycle bin, merge, barcode designer, import, quotation/order/challan conversion. The static review covers what they do.
