# Fashion and medical shop UI walkthrough (hands-on, localhost)

Test run 13 Nov 2026 against http://localhost:5173 (API http://localhost:5274), built-in browser, desktop width 1024px and phone 375x812.
Shops created through POST /api/v1/auth/sign-up (password secret123):
- "QA UI clothes 2941", type clothes, phone 9000646894
- "QA UI medical 2941", type medical, phone 9016722204

Both shops were empty (no items, bills or suppliers). Every screen in the sidebar was opened. The billing, ordering, goods-in, supplier-bill and Hindi checks were NOT done because the tool-call budget ran out (see Gaps). "Source" below means a page I saw myself in the browser.

## Do the menus and home screen differ correctly between a clothes shop and a medical shop, and does every menu item open a working screen?

### Takeaway
All 39 sidebar items open a screen with no console errors in both shops. But the sidebar is the same for clothes and medical shops, and it still shows grocery-only items (Bardana). The medical screens appear only as a card on Home.

### Cited Findings
- **[Medium] Sidebar does not change with the trade.** Steps: sign in to the clothes shop, then the medical shop, and compare the sidebar. Expected: menus suited to each trade (for example size/colour for clothes; batch, expiry, H1 for medical). Actual: identical lists under SELL / CUSTOMERS / BUY / MONEY / STOCK / REPORTS / MORE in both shops. — [Source: http://localhost:5173/#/ in both shops]
- **[Medium] "Bardana (empty bags)" is shown to clothes and medical shops.** This is a grocery/grain term (#/bardana: "Empty bags in and out ... to the bardana dealer"). Expected: hidden for these trades. — [Source](http://localhost:5173/#/bardana)
- **[Low] "Check goods in" is listed twice** (under BUY and under STOCK); both open #/goods-in. — [Source](http://localhost:5173/#/goods-in)
- **[Medium] Medical screens cannot be reached from the sidebar.** Home shows a "Medical shop" card with links to Stock by batch and expiry (#/medical/stock), Refills due (#/medical/refills), Expiry returns to distributors (#/medical/returns), H1 register (#/medical/h1) and Licence, pharmacist and medicines (#/medical/setup). None of these is in the sidebar. All five opened and worked. — [Source](http://localhost:5173/#/)
- **[Low] Clothes shop Home has no trade-specific card.** The medical shop has one; the clothes shop has nothing similar (sizes, colours, alterations). — [Source](http://localhost:5173/#/)
- **[Low] Festival card is misleading on an empty shop.** Both shops show "Chhath Puja in 2 days · Stock looks ready" and "Stock is fine: nothing to order today" with zero items. Expected: a prompt to add stock. — [Source](http://localhost:5173/#/festivals)
- **[Low] Shop settings: the "Type of shop" list puts "Kirana / grocery" first.** In the clothes shop the visible text listed Kirana first. I did not check which option was actually selected (open item). — [Source](http://localhost:5173/#/settings)
- **[Low] The Settings screen shows a Medical option?** Not checked. The listed types were Kirana, Water supply, Beauty parlour, Sweets, Toys, Clothes, Cement, Paint, Hardware, Electrical, Wood work, Banquet hall... (the text was cut off there). — [Source](http://localhost:5173/#/settings)
- Suggested items: 18 for clothes and 20 for medical on the Items screen, so the starter lists do differ by trade (I did not open them). — [Source](http://localhost:5173/#/items)
- No console errors were logged after visiting every screen in the clothes shop. — read_console_messages, onlyErrors

### Inferences
- The sidebar is probably one fixed list. A trade filter is likely applied only to the Home cards. I did not open the source to confirm this; search frontend/src for the nav definition and "bardana".

### Gaps
- I did not check whether the clothes shop's settings show "Clothes" as the selected type.

## Billing screen: items, discount, split payment, card, khata customer, save; print preview; day book / cash book / khata update

### Takeaway
Not tested end to end. Only the empty bill screen was seen.

### Cited Findings
- The empty bill screen shows a search, a "?" button, "📷 Scan", "+ Loose item" and "Tap items to add them." It fits at 375px with no sideways scroll. — [Source](http://localhost:5173/#/bill)
- **[Low] An empty shop gets no next step from the bill screen.** With no items it only says "Tap items to add them". There is no link to Items, Suggested or Add item. — [Source](http://localhost:5173/#/bill)
- The empty Day book, Cash book (evening galla count: opening + cash in − kharcha = should be in box), Cash ledger and Bank book all show ₹0 and agree with each other. — [Source](http://localhost:5173/#/reports/day), [Source](http://localhost:5173/#/cashbook)

### Gaps
- Split payment, card, khata customer, discount, the print preview, and whether the day book, cash book and khata update right away were not tested. Next run: add items from Suggested, then make one bill with cash + UPI and one khata bill.

## Buying screens agree after order, receipt and supplier bill?

### Takeaway
Every buying screen opens and shows a clear empty state. The flow from order to goods-in to bill was not run, so whether the screens agree is untested.

### Cited Findings
- Empty states seen: Suppliers ("You owe suppliers ₹0", import from file, add supplier), Orders placed (Open/Late/Closed/All tabs), Goods to come, Check goods in, Godowns (+ Add godown), Landed cost by bill, Received by supplier (CSV, scorecard), Promised stock, What to order, Stock statement (columns, CSV), Stock health (age buckets), Festival stock. — [Source](http://localhost:5173/#/suppliers), [Source](http://localhost:5173/#/orders-placed), [Source](http://localhost:5173/#/lots), [Source](http://localhost:5173/#/stock-health)
- **[Low] Two different names for the same idea.** The sidebar says "Promised stock" but the screen is #/holds, with "+ Keep aside". The route is #/lots but the label is "Landed cost by bill". Users only see the labels, so this mostly matters to support staff and developers. — [Source](http://localhost:5173/#/holds)

### Gaps
- Whether the screens agree after place order, receive and supplier bill: not tested.

## Money and reports totals match?

### Takeaway
With zero data all totals agree (₹0). One concern: the GST screen shows filing deadlines to a shop that is not GST-registered.

### Cited Findings
- **[Medium] The GST screen shows to an unregistered shop.** Steps: on a new shop (no GSTIN set), open GST. Expected: a "register for GST / composition / not registered" state. Actual: "GST TO PAY ₹0 by 20 Dec", "GSTR-1 (sales) 29 days left · 11 Dec", "GSTR-3B and payment 38 days left · 20 Dec". — [Source](http://localhost:5173/#/gst)
- Profit & loss shows Sales with GST, GST, Cost of goods, Returns/loss, Running expenses and Net profit, with FY 2026-27, 2025-26 and 2024-25 to choose from. All are ₹0. — [Source](http://localhost:5173/#/pnl)
- **[Low] Kharcha (Expenses) mixes Hindi and English** in the English UI: "Aaj ka panna (today)", "Chai-nashta", "Auto / bhada", "Thaili / packing", "Maal (stock)", "Bijli", "Ghar (home)". This may be on purpose, but it is not consistent with the other screens, which use plain English. — [Source](http://localhost:5173/#/expenses)
- Discounts screen: "Cut by hand ₹0 / Offers ₹0", with a by-cashier table. — [Source](http://localhost:5173/#/discounts)

### Gaps
- GSTIN registration, the sales register, close the books, and checking totals against each other with real bills: not tested.

## Medical specific

### Takeaway
All five medical screens work. The H1 register is too wide at 375px. The batch/expiry entry, MRP and Schedule H1 prompt were not tested.

### Cited Findings
- **[Medium] The H1 register is too wide on a phone.** Steps: set the window to 375px, then Home → Medical shop card → H1 register. Expected: no sideways scroll. Actual: document scrollWidth is 452px against a 375px window (sideways scroll). It is the only one of the 14 screens checked at 375px that overflowed. — [Source](http://localhost:5173/#/medical/h1)
- Medical setup asks for Form 20 and Form 21 licence numbers, issue date, pharmacist, Pharmacy Council reg. no., GSTIN and FSSAI, then "2 · Medicines". — [Source](http://localhost:5173/#/medical/setup)
- Stock by batch says bills sell the batch that expires first and never an expired one. It has 30/90/180-day filters. — [Source](http://localhost:5173/#/medical/stock)
- Expiry returns: choose a distributor, then a "Waiting for credit notes" list. — [Source](http://localhost:5173/#/medical/returns)
- The H1 register, refills and expiry screens are missing from the sidebar (see question 1).

### Gaps
- Batch and expiry on a supplier bill, MRP, the Schedule H/H1 prompt at billing, and an H1 register entry: not tested.

## Hindi language

### Takeaway
Not tested.

### Gaps
- Switching the language and checking for untranslated text: not done.

## Phone-width layout summary (375px, medical shop)
- No sideways scroll on Home, Items, Bill, GST, P&L, Cash book, Stock statement, Suppliers, Expenses, Expiry returns, Stock by batch, Refills or Medical setup. The H1 register overflows (452px).
- At 1024px some screens are 1009px wide (Settings, Money received, Cash book, Expenses, P&L, GST), which is just the scrollbar showing. Not a problem.

## Navigation / deep links
- Sidebar items are `<button>` elements, not links, but each one changes the hash route (#/...). Users cannot middle-click or long-press to open a screen in a new tab. **[Low]**
