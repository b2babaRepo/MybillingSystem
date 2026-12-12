# Screens retest: fashion and medical shops (13 Nov 2026)

Test shops (local, created via API sign-up): "QA Screens clothes 20026" (phone 9654278899) and "QA Screens medical 5450" (phone 9731057927, GSTIN 08ABCDE1234F1Z0 set via PUT /shop). Password is the test value from the brief. Items seeded via API: clothes Cotton shirt 799, Silk saree 2500; medical Paracetamol 500 strip 30, Cough syrup 110. Supplier "Surat Textiles QA" via API.

## Results

| # | Check | Result | What was on screen |
|---|---|---|---|
| 1a | Clothes sidebar | PASS | No "Bardana"; exactly one "Check goods in" (BUY group). |
| 1b | Medical sidebar | PASS | STOCK group lists "Stock by batch and expiry", "H1 register", "Refills due", "Expiry returns to distributors", "Month: GST and profit". (Medical still shows "Festival stock".) |
| 2a | Suggested items get English names | PASS | Suggested · 18 shows English first, Hindi under it ("Men jeans / पुरुष जींस"). Adding Men jeans + Kurti created "Men jeans 28..42" (8) and "Kurti XS..3XL" (7). |
| 2b | Bill search "jeans" | PASS | Typing "jeans" shows one tile "Men jeans · 8 sizes"; size picker opens. |
| 2c | Sizes need a price? | YES, still | Every size shows "No price · Out" (price 0, stock 0). Picking 32 adds a line with empty price; Save blocked with "Enter a price for every item before saving." Price can be typed on the bill line. Selling a size with 0 stock is allowed. |
| 3a | Split cash + UPI | PASS (record) / FAIL (message) | Bill 0001 Men jeans 32 ₹1,200, UPI ₹500, cash ₹700 auto. Print shows Paid (Cash) ₹700, Paid (UPI) ₹500. After-save message said "Paid ₹1,200 in cash" (N1). |
| 3b | Card bill | PASS (record) / FAIL (message) | Bill 0002 Cotton shirt ₹799 Card; Day book "Card"; after-save message "Paid ₹799 in cash". |
| 3c | Khata bill, named customer, price below list | PASS | Bill 0003 Silk saree typed 2300 -> "₹200 off (8%)", new customer "Ramesh QA", "All on khata" -> "On khata: ₹2,300". Customer page: Udhaar +₹2,300, Balance ₹2,300. |
| 3d | Day book agrees | PASS | 3 bills ₹4,299; Cash 700, UPI 500, Card 799, Khata 2,300; per-bill "Cash ₹700 + UPI ₹500", "Card", "Khata ₹2,300"; galla should be ₹700. |
| 3e | Cash book agrees | PARTIAL | Lines +700 Cash, +500 UPI, +799 Card. Header "Money received ₹1,200 (Cash 700, UPI 500)" leaves out the ₹799 card (N2). |
| 4 | Credit note, money back by UPI | PASS | Bill page -> "Goods returned (credit note)": qty, "Why returned", new select "Money given back by" (Cash/UPI/Card/Bank), restock tick. With UPI: CN/2026-27/0001 −₹1,200 on bill; cash book "Refund CN/2026-27/0001 · Kharcha · UPI −₹1,200"; header "Spent ₹0 cash, ₹1,200 UPI"; cash left unchanged ₹700. See N3, N4. |
| 5a | GST, shop without GSTIN | FAIL (partial) | No "GST TO PAY by" tile and no GSTR-1/3B countdowns (good). But "GST to pay (GSTR-3B working)" table, "Sales register (CSV)", Tally, Close the books still show, plus "Fix these first: 3 bills have no GSTIN" (N5). |
| 5b | GST, shop with GSTIN | PASS | "GST TO PAY ₹0 by 20 Dec", GSTR-1 "29 days left · 11 Dec", GSTR-3B "38 days left · 20 Dec", GST to pay table, Sales register (CSV), Purchase register. |
| 5c | Close the books | PASS | Current month: no button. Month set to Oct 2026 -> "Close October 2026" -> "October 2026 is closed ... Nothing dated in it can be added, changed or cancelled." with "Reopen October 2026" and "Closing log". No confirm step (N7). |
| 6 | Kharcha English headings | PASS | "Tea & snacks (chai)", "Transport (auto, bhada)", "Bags & packing (thaili)", "Salary", "Stock bought (maal)", "Electricity (bijli)", "Rent", "Taken home (ghar)". Only the meter tile reads "Bijli meter" (Hindi first). |
| 7a | First count asks opening cash | PASS | "Evening galla count" with "Cash at opening" input. Opening 1000, counted 1650 -> "Counted ₹1,650 · short ₹50 · QA Owner · 12:47 pm". |
| 7b | Second count shows history | PASS (UX issue) | "Count again" then save -> "All 2 counts today" expands to both entries. Count box comes back pre-filled with 1650 and the next empty box is an unlabeled note; my 1700 landed in the note ("₹1,650 (short ₹50) · 1700") (N6). |
| 8 | Hindi | MOSTLY PASS | Home, Bill, Day book, Cash book, Supplier page, GST in Hindi; sidebar Hindi except "GST". Left in English: date "Fri, 13 Nov" on cash book, "Refund CN/..." line title, "Chhath Puja", and item names (master-list items saved with English name only; Hindi name not used in Hindi mode). No broken text. |
| 9a | Bill screen at 375 px | PASS | scrollWidth 375 = viewport; no control outside width with a line on the bill (price, qty, pay modes, Save bill). |
| 9b | H1 register at 375 px | FAIL | scrollWidth 447 at 375 viewport; "Print" button right edge at 447 px, off screen (N8). Reset to desktop after. |

## New issues

**N1. After-save message gives wrong payment mode (Medium)**
Steps: Bill -> add item -> Split (UPI 500 of 1,200) or Card -> Save bill.
Expected: "Paid ₹700 cash + ₹500 UPI" / "Paid ₹799 by card".
Actual: "Paid ₹1,200 in cash" / "Paid ₹799 in cash". Stored bill, print and Day book are correct; message only, but misleading at the counter.

**N2. Cash book "Money received" header leaves out card (Low-Medium)**
Steps: make a card bill; open Cash book.
Expected: header includes Card ₹799 (or a Card chip) as the list does.
Actual: "Money received ₹1,200 · Cash ₹700 · UPI ₹500" while the list shows "+₹799 Card".

**N3. Credit-note refund is filed as Kharcha (Medium)**
Steps: credit note on a walk-in bill, money back by UPI; open Expenses and Cash book.
Expected: shown as a sales return / refund, not an expense.
Actual: Expenses lists "Refund CN/2026-27/0001 · UPI ₹1,200", "UPI out ₹1,200, Total ₹1,200"; Cash book tags it "Kharcha". Risk of double counting in kharcha/profit (sales already reduced by the CN), and "tap a line to strike it out" could strike a refund.

**N4. Credit note form gives no feedback when qty not taken (Low)**
First attempt clicked "Make credit note" with no visible result or error (qty value set via script focus was not taken). Normal typing worked. The qty box has no label/placeholder; show a message when qty is empty/0.

**N5. GST screen without GSTIN still shows GST-to-pay working (Medium)**
Steps: clothes shop, no GSTIN; open GST.
Expected: no GST-to-pay table (deadlines already hidden).
Actual: "GST to pay (GSTR-3B working)" table with ₹0s, Sales register, Tally files, and "Fix these first: 3 bills have no GSTIN ... Fix", nagging an unregistered shop about normal cash memos.

**N6. Second galla count: unlabeled boxes, old value pre-filled (Low)**
"Count again" keeps 1650 in the count box and the next field is an unlabeled note, so a new count can land in the note while the headline keeps the old figure. Label the boxes and clear the count.

**N7. Close month has no confirmation (Low)**
One tap on "Close October 2026" closes it. Reopen exists.

**N8. H1 register overflows on phone (Medium)**
Steps: medical shop, 375x812, Stock -> H1 register.
Expected: From, To and Print fit or wrap.
Actual: page scrolls sideways 72 px; Print is off screen.

**N9. Wrong icon for Leggings in Suggested (Cosmetic)** - egg icon instead of cart.

**N10. POST /api/v1/products with empty id returns 500 (Low, API)** - should be a 400 validation error.

Note: the browser tool's get_page_text returned stale Home text after hash navigation; page text was read with document.querySelector('main').innerText instead.
