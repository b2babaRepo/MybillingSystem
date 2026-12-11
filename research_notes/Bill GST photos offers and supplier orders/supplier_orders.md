# Supplier purchase orders, goods-received matching and full supplier management

Code citations are `file:line` in this repo, read on 8 November 2026 on branch `feature/phase1-walking-skeleton`, including uncommitted work. `Suppliers.cs`, `SupplierReturns.cs`, `InvoicePhotos.cs`, `PharmacyAssist.cs`, `Reports.cs` are in `backend/src/GroceryKhata.Api/Ledger/`. `Product.cs`, `Batches.cs`, `Serials.cs`, `StockService.cs`, `ProductEndpoints.cs` are in `backend/src/GroceryKhata.Api/Catalogue/`. Screens are in `frontend/src/screens/`. No code was changed.

## What can a shop do today, on which plan and role, and can it find the Suppliers link?

### Takeaway
The app has a working supplier khata and a good bill-entry path (photo reader, moving average cost, GST per line, batches, ageing), but there is no purchase order at all. The "What to order" list disappears when you leave the screen. The supplier page is a thin list: no bill detail, no statement, no opening balance, no GSTIN, no bill date, and returns exist only for medicine batches.

### Cited Findings

**Supplier record**
- A supplier holds only name and phone. There is no GSTIN, address, terms, active flag or notes — `Suppliers.cs:12-19`.
- Add and edit exist (`POST`, `PUT`) — `Suppliers.cs:127,131,167-182,287-304`. There is no delete or deactivate endpoint — `Suppliers.cs:125-133`.
- The screen edits only the name. The rename action resends the old phone, so a phone number can't be corrected from the app, though the API allows it — `SuppliersScreen.tsx:189-192`.
- The supplier list has no search box — `SuppliersScreen.tsx:66-80`. It is sorted so the oldest dues come first — `SuppliersScreen.tsx:49-50`.

**Supplier bills**
- A bill adds stock, moves cost to a moving average, adds the amount to the supplier's khata and can record money paid at once, all in one transaction — `Suppliers.cs:198-277`.
- The cost per unit is the value before GST divided by paid plus free units, so free goods lower the cost — `Suppliers.cs:239-245`. GST is left out of cost because it comes back as input credit — `Suppliers.cs:240`.
- The bill date is always the moment of entry. `PurchaseRequest` has no date field and `OccurredAt` is set to now — `Suppliers.cs:113,226,231`.
- The bill total is the sum of the lines only — `Suppliers.cs:207`. The photo reader is told to skip freight and round-off — `InvoicePhotos.cs:59-60`. So a printed total with freight or round-off won't equal what the khata records; the app only shows a warning when the difference is over ₹2 — `InvoicePhotos.cs:242-243`.
- A repeat of the same bill number is not checked. Only the app-made ID stops a double save — `Suppliers.cs:200`.
- A bill can't be edited, only cancelled — `Suppliers.cs:125-133`. Cancelling takes back stock and the amount owed, leaves money paid as a credit with the supplier, and leaves item cost at the average — `Suppliers.cs:306-348`.
- There is no endpoint to open a saved bill and see its items. The supplier detail returns khata entries only — `Suppliers.cs:184-196`.
- When a bill is typed by hand in a non-medical shop, the free quantity, discount and GST boxes are hidden. They show only for medical shops or photo-read rows — `SuppliersScreen.tsx:264-273`. So a hardware shop typing a bill can't record GST on it.
- Items are picked from a plain drop-down of every product, with no search or barcode — `SuppliersScreen.tsx:251-254`.
- Bills and payments work offline through the outbox — `SuppliersScreen.tsx:153-169`.

**Payments**
- Payment is cash or UPI only. The enum has just those two — `LedgerEntities.cs:129-133`; screen `SuppliersScreen.tsx:209-212`. There is no bank transfer, cheque, reference number or payment date — `Suppliers.cs:115,362`.
- The mode is stored on the kharcha line, not on the supplier entry — `Suppliers.cs:368-372`. So the supplier page can't show how a payment was made.
- A payment has no upper limit against what is due — `Suppliers.cs:357`. An advance therefore already works as a negative balance, but nothing labels it. Payments aren't set against particular bills, except money paid when the bill is saved — `Suppliers.cs:266-269`.

**Returns and credit notes**
- Supplier returns need a batch on every line — `SupplierReturns.cs:55,109,116-128`. The screen lists expiring batches only — `ReturnsScreen.tsx:22,51-55`. The link is on the medical card only — `MedicalScreen.tsx:30`, route `App.tsx:385`. A kirana, hardware or clothes shop has no way to return goods to a supplier.
- Stock leaves when the return is made, and dues drop only when the credit note arrives. The gap is recorded as a loss — `SupplierReturns.cs:11-15,157-200`. This open-until-credit pattern is reusable for short supply.
- Open returns don't appear on the supplier page. A settled credit note appears as an ordinary negative entry — `SupplierReturns.cs:188-195`. The screen labels every negative entry as "paid", including credit notes and cancelled bills — `SuppliersScreen.tsx:286`.
- Warranty claims link to a supplier, and a settled claim's credit does come off the supplier's khata — `WarrantyClaims.cs:23,170-178`. It also shows as "paid" on the supplier page, for the same reason as credit notes.

**Ageing and reports**
- Dues are split into 0-15, 16-30 and 30+ days, with payments clearing oldest bills first — `Suppliers.cs:139-165`; shown at `SuppliersScreen.tsx:58-64`; also a CSV at `Reports.cs:157,390-398`.
- Cancelled bills stay in the ageing walk, because it takes every positive entry — `Suppliers.cs:153`. The total is right, but the age split can be slightly wrong.
- Ageing runs from entry date, as there is no due date or payment term.
- The list loads every khata entry of every supplier into memory on each call — `Suppliers.cs:142`.

**Reorder ("What to order")**
- The suggestion lists items that are out, at reorder level, or with under two weeks of sales left. It suggests a month of sales less stock, and groups by the supplier the item last came from — `PharmacyAssist.cs:84-113`.
- It works for all trades through `/reorder`, and for medical through `/medical/reorder` — `App.tsx:379-382`.
- **It is not saved anywhere.** Edited quantities live in screen state only — `PharmacyAssistScreens.tsx:40`. "Send" is a plain WhatsApp link with no save — `PharmacyAssistScreens.tsx:47,59`. The backend has only a `GET` — `PharmacyAssist.cs:27`.
- The same items reappear the next day until a supplier bill raises stock, so double ordering is easy. The calculation knows nothing about pending goods — `PharmacyAssist.cs:95-99`.
- The message holds item and quantity only: no rate, no number, no date — `PharmacyAssistScreens.tsx:47`.
- An item never bought on a supplier bill falls in the "no supplier" group. A supplier with no phone can't be sent to — `PharmacyAssistScreens.tsx:59-60`. Products have no preferred supplier field.

**A second way in for stock**
- `POST /stock-movements` with kind `purchase` is open to all shop members — `ProductEndpoints.cs:309-311`. It is used from `ItemsScreen.tsx:361` and `ProductScreen.tsx:103`.
- It adds stock with no supplier, and sets cost to the latest price rather than the average — `StockService.cs:235-239`. This differs from the supplier bill path.

**Plan and role**
- All supplier and return endpoints are owner only, because they show costs — `Suppliers.cs:117-125`; `SupplierReturns.cs:71`. Reorder is owner only — `PharmacyAssist.cs:27`.
- None of them require a plan feature. Anything not listed in `Features` is in every plan, including Free — `Subscriptions.cs:64-78`.
- Only the bill photo is gated: `Features.BillPhoto` — `InvoicePhotos.cs:153-155`. That is in Silver (₹99 a month) and Gold, not Basic or Free — `Subscriptions.cs:389`. It also needs AI consent — `InvoicePhotos.cs:249-252`.

**Finding the link**
- Large screen: the side menu is hidden until the header button is clicked — `App.tsx:282,452`. Suppliers is in the "Shop" group, below Stock count, and for owners only — `App.tsx:254-257`. It takes two clicks. "What to order" isn't in the side menu at all — `App.tsx:245-258`.
- Phone: the side groups are hidden below the large-screen size — `App.tsx:472`. The five bottom tabs have no supplier link — `App.tsx:236-242`. The routes in are the account menu — `App.tsx:311` — and a Home "Needs you today" row, which appears only when something is due — `HomeScreen.tsx:27,36-37,81`.
- A new shop with no dues therefore sees no supplier link on Home. The comment says side pages are ones "a phone reaches from Home" (`App.tsx:244`), which isn't true for Suppliers in that case.
- "What to order" shows on Items only when items are low or out — `ItemsScreen.tsx:106-109` — and on the daily summary — `TodaySummary.tsx:21`.
- `/suppliers` has no owner check in the route, unlike `/reorder` — `App.tsx:379,403`. The server still refuses a helper — `Suppliers.cs:125`.

### Inferences
- The owner's first ask is entirely unbuilt: nothing records what was ordered. The second ask is about one third built: balance and ageing exist, the transaction view does not.
- The hidden GST boxes and the missing bill date matter more than they look. They stop non-medical purchases being a usable purchase register, whatever is added on top.
- Suppliers deserves a place on the phone Home for owners, shown always, with "What to order" beside it. A combined "Buying" or "Maal" card would do it.

### Gaps
- I read the code, not the running app, so link placement is from the code rather than live screens.
- I did not check how many live shops use suppliers or the photo reader, so usage is unknown.

## How should a purchase order work?

### Takeaway
A purchase order should be a promise on paper that moves no stock and no money. It should be born from "What to order" or from the supplier page, go out on WhatsApp in one tap or be marked "ordered by phone", and keep a pending quantity per item until goods arrive or the owner closes it. This is how Indian tools treat it too.

### Cited Findings
- BUSY states that sales and purchase orders don't affect accounting or inventory, and an order is later adjusted inside a purchase voucher — [BUSY FAQ](https://busy.in/faqs/features/inventory-other-features/36.md).
- Vyapar says purchase orders can be sent by WhatsApp, email or PDF, tracked as pending, approved or completed, and that for a partial delivery you mark quantities received and keep the order open. This is a vendor marketing page — [Vyapar](https://vyaparapp.in/tools/free-online-purchase-order-generator).
- Marg describes a purchase order as raised when stock is short or new stock is needed, with a party-wise pending view — [Marg Care](https://care.margcompusoft.com/margerp/purchase-order/178110/1/How-to-view-All-Party).
- Existing pattern for numbering: a per-shop `Number` from max plus one, protected by a unique index — `SupplierReturns.cs:121`; `AppDbContext.cs:665`.
- Existing pattern for safe retry: the app makes the ID and a resend saves once — `Suppliers.cs:112,200`; offline outbox `SuppliersScreen.tsx:153-169`.
- A WhatsApp helper already exists for prefilled messages — `PharmacyAssistScreens.tsx:59`. A prefilled link needs no WhatsApp quota in this code path, since it is a plain link and not a server send.

### Inferences
**Fields.** Order number (PO-0001 per shop), supplier, order date, expected date, note, how it was placed (WhatsApp, phone, salesman, in person). Each line: item, quantity, expected rate, optional expected free quantity, received so far, closed-short flag.

**Rate.** Prefill from the last rate the reorder call already returns — `PharmacyAssist.cs:12,112`. Keep it optional, because many phone orders carry no agreed price.

**Status.**

| Status | Meaning | Stored or worked out |
|---|---|---|
| Draft | Being built, not told to supplier | Stored |
| Sent | WhatsApp opened, or "ordered by phone" tapped | Stored |
| Part received | Some line received, some pending | Worked out from lines |
| Received | All lines fully received | Worked out from lines |
| Closed | Owner says the rest won't come | Stored |
| Cancelled | Nothing received, order dropped | Stored |

- "Sent" can mean only that the owner opened WhatsApp. A prefilled link gives no delivery proof, so it should be worded "Sent on WhatsApp" with no claim of delivery.
- After any receipt, an order can't be cancelled, only closed. Pending lines can still be changed.
- WhatsApp text in plain language, in the shop's language, with the shop name, order number, items and quantities, and rates only if the owner ticks that. Many suppliers will reply on the same chat.
- PDF: reuse the print-page approach (`PrintScreen.tsx`) and browser print or share. Lower value than text for a kirana, higher for hardware and clothing. It can follow later.
- Offline: the server gives the number, so an order saved offline has none until sync. Either send the WhatsApp text without a number or wait. I suggest sending without it, because the owner may be on a weak network in the wholesale market.
- Pending quantity should show on the item page ("On order 20") and in "What to order": Suggested = month of sales or reorder level, less stock, less on order. Items fully covered by pending goods move to a "Coming" group rather than vanish.
- An order past its expected date should show as late. Late orders must not silently hide a need forever: after about 7 days late, ask "Still coming?", then stop counting it. The number of days is a suggested default.
- Items the shop doesn't have yet: allow a free-text line, to be linked to an item at receipt.
- Cartons: suppliers sell by carton, shops sell by piece. There is no purchase unit on an item. `UnitsPerPack` is for medicine strips only and `PackSize` is for household packs — `Product.cs:20-24,90-91`. A line needs "1 carton = 24 pieces", either on the item or typed on the line. Without this, ordered and received won't match for kirana and FMCG goods.

### Gaps
- No source showed how many Indian small shops use the status step at all.
- Vyapar's page is marketing, and I could not confirm real behaviour on partial stock updates; the page does not say.

## How should goods receipt and matching work?

### Takeaway
The everyday case is that goods and the bill come together, so the bill should be the receipt: open the order, read or type the bill, see only the differences, and save once through the existing bill path. A separate goods receipt is needed for goods without a bill and for a helper counting without seeing rates, and that comes second. Stock should rise when goods are physically in the shop, and dues should rise only on the supplier's bill.

### Cited Findings
- Tally treats this as two lists: pending purchase orders, and "pending purchase bills" for receipt notes whose bills have not arrived — [Tally Pending Purchase Bills](https://help.tallysolutions.com/docs/te9rel55/Auditor_Edition/International_Audit/Pending_Purchase_Bills.htm), [Tally Purchase Order Summary](https://help.tallysolutions.com/docs/te9rel51/Auditor_Edition/International_Audit/Purchase_Order_Summary.htm).
- BUSY records goods that arrive before the invoice as a GRN, also called a Purchase Challan, and unbilled receipts can be tracked through stock reports; the challan can carry the purchase order reference — [BUSY FAQ](https://busy.in/faqs/how-do-i-download-the-latest-version-of-busy-answerid-63077/). The title of that page is about downloads, but the content is the GRN answer.
- Zoho's three-way match compares bill items with the purchase order and the purchase receive, and flags a missing link or a price mismatch. Flagged bills show warnings. The page mentions no price tolerance. It needs the paid BillPay add-on — [Zoho Books help](https://www.zoho.com/books/help/billpay-addon/bill-reconciliation.html).
- Zoho allows a partial receive to be converted to a bill — [Zoho ERP KB](https://www.zoho.com/en-in/erp/kb/purchases/purchase-receives/convert-partial-purchase-receive-to-bills.html); and a purchase order to show Partially Billed, with a second conversion for the rest — [Zoho Books KB](https://www.zoho.com/books/kb/purchase-order/purchase-order-partial-billed.html).
- Existing bill logic handles free goods, discount, GST and batches per line — `Suppliers.cs:51-71,236-264`.
- Batches: a line with a batch needs expiry and MRP, and goes into a batch with its cost — `Suppliers.cs:218-224,247-251`; `Batches.cs:155`. Batches are sent only by medical shops — `SuppliersScreen.tsx:178-179`.
- Photo reader: it returns name, batch, expiry, MRP, quantity, free, rate, discount and GST, drafts only, and flags problems such as no match or rate above MRP — `InvoicePhotos.cs:14-16,129-133,213-234`. It matches against all active products — `InvoicePhotos.cs:278`. It doesn't read the bill date or supplier GSTIN — schema `InvoicePhotos.cs:63-92`. The photo isn't kept — `InvoicePhotos.cs:26-29`. Limit is 60 lines — `InvoicePhotos.cs:111`.
- Serial numbers: `POST /serials/receive` adds serial rows for a product and is open to members, with no stock change and no link to a bill or supplier — `Serials.cs:58-60,97-109`.
- Clothes: each size and colour is its own item sharing a style name — `Product.cs:110-116`. So order lines can stay one item per line, but typing them singly would be slow.
- Sold bill lines keep their own unit cost, so later cost changes don't rewrite past profit — `PharmacyMonth.cs:50` (`x.Line.UnitCost`).
- Profit on goods is built from those lines. The P&L shows purchases, opening and closing stock beside it — `Reports.cs:27,484-486`. Closing stock comes from stock movements at the last purchase cost — `Reports.cs:495-512`.

### Inferences
**Stock at receipt or at bill.** Stock rises at receipt. Shops sell goods the moment they are shelved, and if the app shows zero the bill screen and online store (`Product.cs:76`) will be wrong. In the common same-time case both happen in one save, so the question only bites for late bills.

**Dues at the bill, never at receipt.** The supplier's bill is the legal amount and the source for input credit. Show "Goods received, bill pending ₹X" as a separate figure at expected rate, like Tally's list.

**Moving average with a late bill.**
- At receipt, add stock with a provisional cost: order rate, else last cost, and mark the movement provisional.
- At bill, if the rate differs, correct the average for what is still on hand: new cost = cost + (billed rate − provisional rate) × received units ÷ current stock, only when stock is above zero.
- Units already sold keep their old cost on their bill lines. Accept that small error rather than reopen history.
- If stock is zero, the correction is dropped and the difference is noted on the bill.
- Year-end check: goods received but unbilled at closing would sit in closing stock with no matching purchase. Anyone working out opening + purchases − closing will be out by that amount, so the P&L and CA export need the "received, bill pending" figure shown.

**Case table.**

| Case | What the shop sees | Stock | Dues | Order |
|---|---|---|---|---|
| Short, bill shows only what came | Ordered 10, came 8, billed 8 | +8 | 8 | 2 pending: "Wait" or "Close short" |
| Short, bill charges for all | Ordered 10, came 8, billed 10 | +8 | Bill as printed | Claim for 2 stays open until credit note |
| Extra supply, keep | Ordered 10, came 12, billed 12 | +12 | 12 | Line done, marked "2 extra" |
| Extra supply, send back | Came 12, keep 10 | +10 | As printed | Claim for 2 |
| Item not ordered | Line not on order | + as received | Billed | Marked "not on order" |
| Damaged | Came 10, 2 broken | +8 | As printed | Claim for 2; or take in stock and write off as Damage |
| Rate higher than order | Expected ₹100, billed ₹105 | + | As printed | Owner: accept, or claim ₹5 × quantity |
| Free goods | 10+1 on the bill | +11 | Paid units only | Existing free logic lowers cost, `Suppliers.cs:239-241` |
| Bill later | Goods now, bill next week | + at receipt, provisional cost | At bill | "Bill pending" list |
| One bill, two orders | Lines match two orders | + | One bill | Link at line level |
| Two bills, one order | Part deliveries | + each | Each | Stays part received |

- **Rule:** always record the bill as printed. Disagreements go in a separate claim, not into a changed bill. This keeps dues and GST equal to the supplier's document and the GST portal.
- **Claims reuse returns.** Make `SupplierReturn.BatchId` optional and add a reason (expiry, short, damaged, rate, extra). That also gives every shop type a supplier return, which they lack today. For a short supply, no stock needs to leave, because it never came in.
- **Matching screen.** One row per item with Ordered, Came, Billed and Rate. Show only the rows that differ, with "All 14 items match" at the top. For a phone screen, a three-column table with 2-word buttons is enough. "Came" defaults to billed quantity, so an honest delivery needs no typing.
- **Rate tolerance.** Ignore tiny differences. Round-offs will otherwise raise false alarms. A default of 1% or ₹1 a unit is my suggestion, not from a source.
- **Photo reader.** When an order is chosen, match read lines against that order's lines first, then all products. The set is far smaller, so wrong matches should fall. Extend the reader to return bill date and supplier GSTIN. Keep the photo with the bill, since it is the shop's proof in a dispute; this is a storage and privacy change from today's "photo isn't kept".
- **Auto-suggest order.** When a bill is read on a supplier with open orders, offer "Match with PO-0012?". Never force it.
- **Batches.** Batch, expiry and MRP are entered at receipt or from the photo, not on the order. Expected MRP isn't needed on an order.
- **Serial numbers.** Ask for serials at receipt for `TracksSerials` items and require the count to equal the received quantity. Link serial to bill and supplier, which also helps warranty claims. Today's separate screen can stay for old stock.
- **Clothes.** Add a style grid (sizes across, colours down) for orders and receipts, using the existing `StyleName`. Each cell stays an item line, so no model change is needed. It can follow the first version.
- **Helper role.** A helper at the counter usually takes delivery, but all supplier screens are owner only. A receipt screen showing item and quantity with no rates, open to members, is the reason to build a separate receipt in step 2. It also replaces the loose `stock-movements` purchase path.
- **Quick stock path.** Keep the Items "add stock" path for shops that don't use orders, but make the cost rule match the moving average (`StockService.cs:235-239`).

### Gaps
- I found no source on how Vyapar, myBillBook or Marg treat damaged goods or rate differences at receipt. Their help pages cover the happy path.
- I did not find official Zoho material on accounting entries for stock received but not billed.
- Exact GST treatment of a bill charged in full for short-delivered goods should be confirmed by a CA (see the GST section).

## What should the supplier page and supplier management include?

### Takeaway
One supplier page should be the single home for orders, goods, bills, payments, returns and credit notes, with a running balance, a tap into each record, and a statement to print or share. Most of this is plain additions on the existing append-only khata. The first need is an entry type so every line can be labelled and an opening balance can exist.

### Cited Findings
- `SupplierEntry` has amount, purchase link and note, with no kind — `Suppliers.cs:73-89`. So the screen can only tell plus from minus — `SuppliersScreen.tsx:284-290`.
- Customers already have what suppliers lack, and it can be copied: statement print and share — `PrintScreen.tsx:25-26,90-95`; import with opening balance, safe to repeat — `PartyImport.cs:18-31,94`; and an `Opening` entry kind — `PartyImport.cs:94`; GSTIN — `LedgerEntities.cs:54-56`; a GSTIN checker — `GstExport.cs:105-121`.
- There is no import for suppliers. The only party import is for customers — `PartyImport.cs:29`.
- Reminders cover customers only — `Reminders.cs:50`.
- myBillBook's Payment Out lets the user pick a supplier, set date, mode and note, and tick pending invoices the payment settles — [myBillBook help](https://knowledge.mybillbook.in/en/articles/5969819-how-to-record-payments-on-mybillbook-payment-in-and-payment).
- Vyapar offers Net 15 or Net 30 style terms on transactions, with the status moving from Unpaid to Overdue after the due date — [Vyapar due dates](https://vyaparapp.in/guides/how-to-add-due-dates-on-invoices-in-vyapar). Its reminder material is aimed at customers — [Vyapar reminders](https://vyaparapp.in/guides/how-to-send-payment-reminders-in-vyapar).
- An earlier pharmacy note says the app needs a supplier ledger with due dates, payments and credit notes set against bills — `research_notes/Medical shop pharmacy plan/stock_and_vendors.md:53`.
- Section 43B(h) and the MSMED 15 and 45 day limits are generally read as not covering pure traders, since a 2021 MSME memorandum limited traders' benefit to priority sector lending — [ClearTax](https://cleartax.in/s/section-43bh-of-income-tax-act), [Business Standard](https://business-standard.com/amp/finance/personal-finance/45-day-msme-payment-rule-impact-and-details-of-section-43b-h-explained-124032600333_1.html). These sources were read through a search summary and not opened in full.

### Inferences

| Need | Today | Proposal |
|---|---|---|
| Page layout | Forms first, entries last | Header with balance; buttons Order, Bill, Pay; tabs All, Orders, Bills, Payments, Returns |
| Running balance | Not shown | Work out per row, oldest to newest |
| Open a bill | Not possible | New bill detail with items, GST, photo, linked order, cancel |
| Line labels | Bill or Paid only | Opening, Bill, Payment, Credit note, Bill cancelled, Adjustment |
| Statement | None | Copy the customer statement; date range; print and WhatsApp |
| Opening balance | None, only a fake bill | Opening entry, may be negative for an advance; kept out of purchases and stock |
| GSTIN, address, state | None | Optional fields; state from the GSTIN's first two digits |
| Payment terms | None | Days on the supplier (default none); due date = bill date + days; overridable on the bill |
| Due-date reminders | None | Home row "Pay this week ₹X". A note to the owner, not a message to the supplier |
| Advance paid | Works by accident as minus | Label "Advance with supplier ₹X"; set off automatically by oldest bill first |
| Cheque or bank | Not possible | Add Bank and Cheque modes, plus reference number and date |
| Post-dated cheques | Not possible | Later step: a date and "cleared" flag |
| Edit supplier | Name only in the app | Full form including phone |
| Deactivate | None | Active flag; hide from pickers; keep history; refuse if balance isn't zero, or warn |
| Delete | None | Allow only with no transactions; otherwise deactivate |
| Search | None | Search by name, phone, GSTIN; filters Dues, Overdue, Inactive |
| Import | None | Copy `PartyImport` with name, phone, GSTIN, opening balance, and paste from Excel |
| Other trades' returns | Medical only | Moved onto the supplier page for all trades |
| Claims | Warranty credit reaches the khata but reads as "paid" | Own label, and the claim shown on the page |

- Adding payment modes touches the cash book and reports, because they group by mode (`Reports.cs:311`, `Received(PaymentMode...)`) and because `PaymentMode` is shared with customer bills. Adding values to a shared enum needs a check on every screen that lists modes.
- Bill-wise payment (ticking invoices) isn't needed for the first version. Oldest-first is what the app already does, and most small shops pay on account. It will matter for the 180-day GST check, where oldest-first is a fair default.
- The 45-day rule is unlikely to matter for kirana suppliers, who are mostly traders, but may matter for buying from small manufacturers. It isn't worth a feature now.
- The MSME point should stay out of the app's wording, since it depends on the supplier's registration.

### Gaps
- Vyapar's and myBillBook's supplier statement screens were not confirmed from help pages. Vyapar's material was mostly customer-side.
- I did not check whether Section 43B(h) matters for shops on presumptive tax; a CA should confirm before any wording is written.

## Why does GST matter here, and is the supplier GSTIN needed?

### Takeaway
Yes, the supplier GSTIN is needed for any registered non-composition shop that wants a usable purchase register, and it should stay optional for unregistered suppliers. The first version should capture the bill number, bill date, GSTIN and tax correctly. An actual GSTR-2B upload and match can come later, and until then the CA does it from an export.

### Cited Findings
- Section 16(2) requires a tax invoice, receipt of the goods, tax actually paid to the Government, and a filed return — [Section 16 reproduction](https://www.knowyourgst.com/gstlaw/cgst-act/16-eligibility-and-conditions-for-taking-input-tax-credit-16/) (third-party copy, may not show the latest amendments; it omits clauses (aa) and (ba)).
- Where goods on one invoice come in lots, credit can be taken only on receipt of the last lot — same source.
- If the supplier isn't paid within 180 days of the invoice date, the credit is added back with interest — same source. Commentary says it can be taken again after payment — search summary citing [BUSY section 16(4) guide](https://busy.in/gst/gst-section-16-4-itc-time-limit-2026/) and [TaxGuru](https://taxguru.in/?p=1064130).
- Invoices missing from GSTR-2B are treated as not claimable under section 16(2)(aa) — [Mynd glossary](https://www.myndsolution.com/glossary/gstr-2b-auto-drafted-itc-statement/), secondary.
- Time limit: commentary gives 30 November after the financial year, or the annual return if earlier — [BUSY](https://busy.in/gst/gst-section-16-4-itc-time-limit-2026/). The third-party act copy above still says the September return, so it looks out of date. This conflict needs the official text.
- The Invoice Management System was described as mandatory from 1 April 2026. Accept moves an invoice into GSTR-2B, Reject keeps it out, Pending defers it, and no action counts as accepted when GSTR-2B is generated on the 14th — [TaxGuru, CA Keshav Kumar, 30 June 2026](https://taxguru.in/?p=1054807). One guide suggests Pending when goods haven't arrived — [TaxGuru](https://taxguru.in/?p=1060769) (via search summary).
- The app has GST per purchase line, but only as one amount with no CGST, SGST or IGST split — `Suppliers.cs:64-70`. Input GST is summed only in the medical month view, and is zero for composition shops — `PharmacyMonth.cs:45-47`.
- The GST export file doesn't use purchases. A search of `GstExport.cs` found "purchase" nowhere; it covers sales.
- An earlier note marks ITC for suppliers as a gap: "Purchase kharcha is a total" — `research_notes/Shopkeeper GST and ITR workflow/workflow.md:152`.

### Inferences
- 2B rows are identified by supplier GSTIN, invoice number and invoice date. The app has only the number, and it stores entry date rather than bill date. So bill date and GSTIN are the two fields that matter. The tax split can be worked out by comparing the supplier's state with the shop's state.
- Purchase register export (first step): date, supplier, GSTIN, bill number, taxable, tax by rate, total, as CSV for the CA, under the existing `Features.GstExport` key. Credit notes from suppliers go in too.
- GSTR-2B matching (later): upload the portal's file, match on GSTIN, bill number and amount, and show three lists: in both, in books only, in 2B only. It helps the owner chase a supplier who hasn't filed. Few small shop owners will do this themselves, so aim it at CAs.
- Matching ties in neatly. A bill with goods still pending, or an open short-supply claim, should be flagged in the register as "check before claiming credit". This is where the three-way match gives GST value. The app should warn and not decide.
- 180-day warning: a simple flag on unpaid bills from bill date, in the ageing, for registered shops.
- Composition shops and unregistered shops need none of this, and the screens should hide it.

### Gaps
- I didn't get the official CBIC text or GSTN advisories, so the section wording here is secondary. A CA should check it before the app shows any claim about credit.
- Treatment of a bill charged in full for goods short-delivered (partial credit before the supplier's credit note) was not established.

## How do Vyapar, myBillBook, Marg, Zoho Books and Busy do it, and what is the smallest flow small shops will use?

### Takeaway
All five have a purchase order that converts to a bill. Only the heavier ones (Marg, Busy, Zoho) have a separate goods note, and true three-way matching is a paid add-on even in Zoho. The mobile-first apps stop at "convert to bill". No matching-by-exception on a phone was found, so a photo-read bill matched to an order would be a real point of difference.

### Cited Findings

| App | Order | Separate goods note | Convert to bill | Partial | Matching |
|---|---|---|---|---|---|
| Vyapar | Yes; WhatsApp, email, PDF | Not found | "One-click" — [Vyapar](https://vyaparapp.in/tools/free-online-purchase-order-generator) | Mark quantities, keep order open (same page) | Not found |
| myBillBook | Yes | Not found | One click, details carried over — [myBillBook](https://mybillbook.in/s/free-purchase-order-generator/) | Not stated | Not found |
| Marg | Yes; pending party summary — [Marg](https://care.margcompusoft.com/margerp/purchase-order/178110/1/How-to-view-All-Party) | Purchase challan — [Marg Books](https://care.margcompusoft.com/marg-book/challans/170911/9/How-to-convert-Purchase-Challan) | Bill entry offers pending orders and challans — [Marg](https://care.margcompusoft.com/margerp/purchase/56396/1/How-to-load-pending-challan) | Pending reports — [Marg Books](https://care.margcompusoft.com/marg-book/inventory-master/184127/9/how-to-view-pending-purchase-order-report-in-marg-books) | Not found; has supervisor approval — [Marg](https://care.margcompusoft.com/margerp/inventory/2734/1/How-to-use-Approval-option) |
| Zoho Books | Yes | Purchase receive | Yes — [Zoho](https://www.zoho.com/books/kb/purchase-order/single-multiple-bill-purchase-order.html) | Partially Billed — [Zoho](https://www.zoho.com/books/kb/purchase-order/purchase-order-partial-billed.html) | 2-way and 3-way, BillPay add-on only — [Zoho](https://www.zoho.com/books/help/billpay-addon/bill-reconciliation.html) |
| Busy | Yes, no stock or accounts effect — [BUSY](https://busy.in/faqs/features/inventory-other-features/36.md) | GRN or purchase challan — [BUSY](https://busy.in/faqs/how-do-i-download-the-latest-version-of-busy-answerid-63077/) | F11 in the purchase voucher (same FAQ 36) | Reported via search summary; pending lists | Not found |

- myBillBook's page is unclear about when stock changes: it says on conversion to a purchase invoice, and elsewhere when goods arrive — [myBillBook](https://mybillbook.in/s/free-purchase-order-generator/).
- Third-party sites disagree on Zoho. One says three-way matching is built in; another says native is two-way only — [aaxonix](https://aaxonix.com/resources/zoho-books-purchase-order-india/), [aaxonix glossary](https://aaxonix.com/resources/glossary/purchase-order-zoho-books/). Zoho's own page ties it to the add-on, and that is what I rely on.
- Most kirana buying is still by hand: the shopkeeper reads items out to a salesman on a fixed route — [Lapaas on DigiDukaan](https://voice.lapaas.com/ondc-digidukaan-kirana-b2b/), [Bizom](https://bizom.com/blog/the-quiet-revolution-happening-right-now-in-fmcg-retail-supply/) (secondary, and Bizom is a vendor).
- Earlier work found myBillBook's scan of supplier bills is mobile only with review before save, and that reorder must fit the existing weekly or monthly buying rhythm — `research_notes/Buy and sell workflow review/shopkeeper_competitors.md:39,46`.
- The earlier review's reporting list asked for low stock grouped by supplier with an "order on WhatsApp" button — `reports/Buy and sell workflow review.md:46`. That is built, without saving.

### Inferences
**Smallest flow.** Three doors, one bill screen:
1. **No order (the most common case).** Goods and bill arrive. Photo or type, save. This must stay as short as today. Orders must never be required.
2. **Save what I ordered.** In "What to order", one button saves the list as an order and opens WhatsApp. A second says "Told by phone". It takes one tap beyond today, and it is the only new habit asked of the owner. If the salesman comes to the shop, the same list works as his order sheet.
3. **Goods came.** On the supplier page, or from a Home row "2 orders coming", tap the order, then photo or type the bill, see differences only, and save.

- Owners won't fill in orders for their own sake. The reward has to be visible: reorder stops nagging for items already ordered, and the bill arrives pre-filled so no retyping is needed. That second point saves more time than the matching itself for shops without the photo reader.
- A separate goods note used for every delivery won't be used by small shops, and Vyapar and myBillBook seem to have reached the same view. Treat it as optional for those who need it.
- Mandi and cash buying will bypass all this. Plain bill entry and the kharcha cover it.
- Pharmacy and hardware shops, who hold larger stock on credit and get part deliveries, are the likeliest heavy users, so test with them first.

### Gaps
- Marg and Busy details came mostly from search summaries of their help pages rather than full pages. The Marg process page was too long to read through, and the first part held nothing on reorder or conversion.
- Vyapar and myBillBook information is from marketing pages. I found no independent data on how many of their users use purchase orders.
- No independent figure exists in my sources for the share of kiranas ordering by WhatsApp or app. WhatsApp ordering claims come from vendors.
- Price of Marg, Busy and Zoho add-ons was not checked.

## What should be built first, and what are the risks?

### Takeaway
Do it in four steps: fix the supplier basics, then add saved orders with pending quantity, then match a bill against an order, then add separate receipts for helpers and late bills. Keep the rule that the bill is recorded as printed and claims stay separate. The first two steps answer most of what the owner asked.

### Cited Findings
- All facts behind this plan are cited in the sections above. The reuse points are the supplier bill transaction (`Suppliers.cs:198-277`), the reorder query (`PharmacyAssist.cs:84-113`), the return and credit note pattern (`SupplierReturns.cs:11-15`), the photo draft (`InvoicePhotos.cs:213-244`), the customer statement (`PrintScreen.tsx:90-95`) and party import (`PartyImport.cs:18-31`).
- New shop tables must be added to the tenant-owned list — `AppDbContext.cs:21`.

### Inferences

**Step 0: supplier basics (answers the owner's second ask)**
- Entry kinds and correct labels; opening balance; running balance; bill detail page; statement print and share.
- GSTIN, address, payment term days, active flag; full edit; search; supplier import.
- Bill date on the bill and on the payment; due date; bank and cheque modes with a reference.
- Show GST, discount and free boxes for hand-typed bills in every trade.
- Item search in the bill form in place of the plain drop-down.
- Fix ageing to skip cancelled bills. Add freight and round-off so dues equal the printed total. Warn on a repeated bill number.
- Always-visible Suppliers and What to order on the phone Home for owners; add What to order to the side menu.

**Step 1: saved orders (answers "how much and how many was ordered")**
- Order from "What to order" or from the supplier page; WhatsApp text; "ordered by phone".
- Order list per supplier and across suppliers, statuses, expected date, cancel, close short.
- Pending quantity on the item and netted in "What to order". Carton size on the line.

**Step 2: match on the bill (answers "match when goods are received")**
- "Goods came" opens the bill form pre-filled from the order. Multiple part deliveries; order worked out as part received or received.
- Differences view; photo reader matches against order lines; bill date and GSTIN read from the photo; photo kept.
- Claims for short, damaged, extra and rate, through a generalised supplier return for every trade, posting credit to the khata as warranty claims already do.
- Purchase register CSV for the CA.

**Step 3: separate goods receipt**
- Receipt with quantity only, open to helpers; challan number; stock in at provisional cost; "Goods received, bill pending" list and value; cost correction at bill; serial capture at receipt; size grid.

**Step 4: later**
- GSTR-2B upload and match; 180-day warning and flag on incomplete invoices; PDF of the order; bill-wise payment; post-dated cheques; supplier-wise rate list and preferred supplier; a supplier link to view or confirm an order.

**Plan placement (a decision for the owner).** Keep the supplier khata and bills free, since dues are a reason to stay. Saved orders fit Basic and above. Photo matching stays under the existing BillPhoto feature, so Silver and Gold. Purchase register goes under GstExport. A helper receipt depends on staff, which Basic includes.

**Data model in words**
- **Supplier** gains GSTIN, address, state, payment term days, lead time days, active flag and notes.
- **Supplier entry** gains kind, payment mode and reference. Old rows are filled in from their sign, purchase link and note.
- **Item** gains optional units per carton and preferred supplier. On-order quantity is worked out, not stored on the item.
- **Purchase order:** shop, number, supplier, status, order date, expected date, placed-by method, sent time, closed or cancelled time, note, created by.
- **Purchase order line:** order, item (or free text until linked), quantity, carton size used, expected rate, expected free, closed-short flag.
- **Purchase (bill)** gains bill date, due date, extra charges, photo, and whether it matched.
- **Purchase line** gains a link to the order line and the received quantity (default equal to billed). Linking per line lets one bill cover two orders.
- **Supplier claim:** the existing return with batch made optional and a reason added.
- **Goods receipt and its lines (step 3):** supplier, number, date, challan number, received by, linked bill when it comes; each line has order line, item, received, free, damaged, provisional cost, batch details and serials.
- Received per order line = the sum of linked purchase lines (plus unbilled receipt lines in step 3). Working it out avoids two counters drifting apart.

**Risks**
- **Owners don't keep orders up.** Stale orders hide real shortages. Mitigation: "Still coming?" prompt and stop counting after a time; close old orders in one tap.
- **Double counting of stock.** A delivery entered on the Items screen and then again as a bill. Mitigation: when the quick path is used for an item with a pending order, ask if it's that order.
- **Too many warnings.** Round-offs and pack differences raise false mismatches. Mitigation: tolerance and show only real differences.
- **Carton mismatch.** Ordering 2 cartons and receiving 48 pieces looks like a large over-supply. It must be solved at step 1, not later.
- **Photo matching mistakes** on handwriting. The app already drafts only. Keep the owner's check, and never auto-save.
- **Offline.** Two phones can receive against one order offline, giving over-receipt. Accept and show as extra, rather than block.
- **Provisional cost** drifts in step 3 when many bills come late. Show unbilled goods openly, and keep profit figures labelled as estimates, as they are now.
- **Cost privacy.** A helper receipt must never show rates, including in the order view.
- **Shared payment enum.** Adding modes can break cash book and bill screens if not checked everywhere.
- **Migration.** Old supplier entries have no kind. A wrong guess mislabels history, so unknown rows should show a neutral label.
- **Legal wording.** The app should say "check with your CA" and never state that credit is allowed.
- **Scope creep.** Approval flows, tolerances per supplier and multi-godown receiving belong to Marg and Zoho users, not to this shop.

### Gaps
- No user interviews or usage data back the choice of first version. Try it with a few pharmacy, hardware and kirana owners before step 3.
- I gave no time estimates, because team capacity and the state of uncommitted work are unknown.
- Whether freight on a supplier bill should be spread into item cost or kept as an expense is an accounting choice to settle with a CA.
