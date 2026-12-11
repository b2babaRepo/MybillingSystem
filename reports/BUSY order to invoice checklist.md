# Order to invoice: checklist to match BUSY

Each check below has three parts:

- the BUSY screen, taken from their webinar (youtube.com/watch?v=OPJFUYTlKJ0), with the minute so you can watch it yourself
- what must happen in our app, using the same numbers BUSY uses
- a status: ✅ already works, 🟡 partly, ❌ to build

Approve or change this list before anything is built. When a check is built, I'll add a screenshot of our app next to BUSY's, and an automated test with the same numbers.

**Done differently from BUSY on purpose:**

- BUSY presses **F1** to pull in pending documents. Our app works on phones, so it shows a **"Pick from pending" list with tick boxes**. The result is the same.
- BUSY uses words like "Material In", "Material Out" and "GRN". Our app uses plain words: "Goods came back", "Send back to supplier", "Goods received".

---

## Setup: one place for every sales document

BUSY lists Invoice, Return, Quotation, Order and Delivery Challan together under **Sales**. Purchase, Return, Quotation, Order and GRN sit together under **Purchase**.

![BUSY sales menu and quotation](busy-order-to-invoice/01-quotation.jpg)

- [x] **S1** ✅ The Bill area has one row of tabs: **Bill · Estimate · Order · Challan · Return**. Today estimates and challans live on separate screens, and challans only appear in Trade shops.

**Ours:** one row of tabs on the bill area: Sale · Estimate · Order · Challan · Purchase · Sale return (Alt+Shift+1 to 6). Challan shows only in trade shops and opens the list of challans still to bill.

![](busy-order-to-invoice/ours-s1-bill-tabs.jpg)

---

## Case 1: Estimate (5:31 to 9:20)

![Estimate list with Pending, Partly and Cleared tabs](busy-order-to-invoice/02-quotation-list.png)
![Picking several pending quotations into one invoice](busy-order-to-invoice/03-pick-quotations.png)

- [ ] **1a** ✅ Make an estimate for Mahendra Singh Computers: monitor, keyboard, mouse, 512 GB SSD, RAM. No stock moves and nothing goes on the khata.
- [x] **1b** ✅ Each item can carry a longer description, for example "2 GB RAM, 512 GB SSD", which prints under the item name.
- [x] **1c** ✅ The print heading can be chosen (**Estimate / Quotation / Proforma invoice**), with the shop's own terms printed at the bottom.
- [x] **1d** ✅ The estimate list has tabs **All · Pending · Partly · Cleared**, with a pending amount on each row (as in the screenshot: ₹29,731 shown as Partial with ₹250 pending).
- [x] **1e** ✅ When making a bill, **Pick from pending** lists that customer's open estimates. Tick 2 of them, and both sets of items come onto one bill.
- [x] **1f** ✅ If an item is billed for less than the estimate (say 1 mouse out of 2), the estimate shows **Partly**, with 1 mouse left.

**Ours, Case 1** (BUSY's items, on the local test shop):

| Details under items + heading chosen as Quotation | Estimate #1 Partly billed, ₹250 still to bill (one mouse) |
|---|---|
| ![](busy-order-to-invoice/ours-01-quotation-details.jpg) | ![](busy-order-to-invoice/ours-02-estimate-partly.jpg) |
| **Pick from pending estimates: two ticked, quantity editable** | **Both estimates' items on one bill, details shown** |
| ![](busy-order-to-invoice/ours-03-pick-estimates.jpg) | ![](busy-order-to-invoice/ours-03b-on-bill.jpg) |

Note on 1d: we show the status chip and filter (Open / Partly billed / Billed / Cancelled) and a "Still to bill" column, rather than four separate tabs. Test: `EstimatePartTests` (BUSY's ₹250 pending case, two estimates on one bill, bill cancel reopens).

## Case 2: Order booking (9:24 to 13:15)

![Order made by picking a pending quotation](busy-order-to-invoice/04-order-from-quotation.png)

- [x] **2a** ✅ Make a **customer order** for Furniture Point: modular wardrobe and study table, with a **delivery date** ("in 10 days") and terms.
- [x] **2b** ✅ The order can be made by picking a pending estimate, so its items come in without being typed again.
- [x] **2c** ✅ The order moves no stock and puts nothing on the khata. It shows in an "Orders to deliver" list until it is billed.
- [x] **2d** ✅ The bill is made by picking the pending order, and the order becomes **Cleared**.

**Ours, Case 2** (Furniture Point, wardrobes and study tables, on the local test shop):

| Order with "wanted by" date, nothing out of stock or on khata | Bill screen: pick the pending order |
|---|---|
| ![](busy-order-to-invoice/ours-04-order.jpg) | ![](busy-order-to-invoice/ours-04b-pick-order.jpg) |
| **3b: send the order on a challan** | **After the challan: Part delivered, ₹6,000 to go** |
| ![](busy-order-to-invoice/ours-05-challan-from-order.jpg) | ![](busy-order-to-invoice/ours-05b-order-part.jpg) |

2b: on the bill screen, pick pending estimates, set the date, and tap "Save as order": the estimates show as billed. Cancelling the order opens them again. 4c: a challan for more than the order still has to go is refused, so a second challan can't repeat the first one. Test: `OrderBookingTests`.

## Case 3: Delivery challan and partial billing (13:21 to 17:06)

![Challan made by picking a pending order](busy-order-to-invoice/05-challan-from-order.png)
![Challan list showing a Partly billed challan](busy-order-to-invoice/06-challan-partly.png)

- [ ] **3a** ✅ Make a challan for Ahuja Builders: 100 bags of cement, 2,000 bricks. Stock goes out and nothing goes on the khata.
- [x] **3b** ✅ The challan can be made by picking a pending order (or estimate). Today it can follow an estimate, but there are no orders to pick from.
- [ ] **3c** ✅ Several challans of the same customer can be billed on one invoice.
- [x] **3d** ✅ **Partial billing**: billing 80 bags and 1,500 bricks leaves the challan **Partly**, with 20 bags and 500 bricks still to bill.
- [x] **3e** ✅ The challan list has tabs **All · Pending · Partly · Cleared**.

**Our app (built 11 Dec 2026)**, with the same numbers: the challan is partly billed, with ₹13,500 still to bill (20 bags and 500 bricks), as on BUSY's screen. Ticking it shows what is left, and you can type less.

![Our challan list: Partly billed, ₹13,500 still to bill](busy-order-to-invoice/ours-06-challan-partly.jpg)
![Our bill-in-part box](busy-order-to-invoice/ours-06b-bill-part.jpg)

Test: `ChallanPartialTests` bills 80 of 100 bags and 1,500 of 2,000 bricks, then checks the challan shows partly billed with 20 and 500 left. ✅ passes.

## Case 4: Challan reversal (17:10 to 19:22)

![Challan reversal bringing back only the pending 20 bags and 500 bricks](busy-order-to-invoice/07-challan-reversal.png)

- [x] **4a** ✅ On a Partly challan, a **"Goods came back"** button lists only what is still pending (20 bags, 500 bricks), never what was already billed.
- [x] **4b** ✅ Saving it puts that stock back on the shelf and changes nothing on the khata. The challan becomes **Cleared**.
**Our app**: **"Goods came back"** lists only what is left (20 bags, 500 bricks), as on BUSY's screen. After saving, the challan moves to Cleared, the stock comes back and the khata stays the same.

![Our Goods came back box](busy-order-to-invoice/ours-07-goods-came-back.jpg)
![Our challan cleared](busy-order-to-invoice/ours-07b-cleared.jpg)

Test: the same test brings back the rest, checks that stock went from −100/−2,000 to −80/−1,500 with the khata unchanged, that nothing more can come back, and that cancelling the bill reopens 80 bags and 1,500 bricks. ✅ passes.

- [x] **4c** ✅ Two challans for the same order can't be made by mistake. BUSY blocks this, and we warn.

## Case 5: Goods back from the customer first, credit note later (19:26 to 22:32)

![Sale return challan for defective electrical goods](busy-order-to-invoice/08-sale-return-challan.png)
![Credit note made by picking three pending return challans](busy-order-to-invoice/09-credit-note-from-challans.png)

- [x] **5a** ✅ Bhagwati Electric Store sends back 80 LED panel lights, 56 switches, 50 ceiling lights and 500 m of wire. Today a return gives the money back at once. With this change, the shop can **record the goods first**: they come into stock, and the khata doesn't change yet.
- [x] **5b** ✅ Later, **one credit note** is made by picking 2 or 3 of those pending returns, and only then does the khata go down.

**Ours, Case 5** (Returns → customer return, on the local test shop): tick "Goods first, credit later" and the return takes the goods in without touching the khata. Later, three of Bhagwati Electric Store's returns are picked into one credit note of ₹77,020; only then does the khata come down.

![](busy-order-to-invoice/ours-09-credit-note-from-returns.jpg)

## Case 6: Rates asked from suppliers (22:38 to 25:15)

![Purchase quotation from Rupesh Auto Parts](busy-order-to-invoice/10-purchase-quotation.png)

- [x] **6a** ✅ Record the rates Rupesh Auto Parts quoted for oil filter, brake pads and engine oil, and compare them with other suppliers' rates for the same items. *Suggested: build this last, as small shops rarely need it.*

**Ours:** Buy → Rates from suppliers. Rupesh Auto Parts and Sharma Motors quote oil filter, brake pads and engine oil; each item lists both, the cheapest still-valid rate marked, beside what it costs now. Nothing is ordered or owed. Test: `SupplierQuoteTests`.

![](busy-order-to-invoice/ours-10-supplier-rates.jpg)

## Case 7: Purchase order (25:20 to 27:01)

![Purchase made directly or from an order](busy-order-to-invoice/11-purchase-direct.png)

- [ ] **7a** ✅ Purchase order to Rupesh Auto Parts: 30 oil filters and 40 litres of engine oil. It moves no stock and no money.
- [ ] **7b** ✅ The supplier bill is matched against the order. What hasn't come stays "to come", and the order can be closed short.

## Case 8: Goods received now, bill later (27:07 to 29:45)

![GRN for cotton fabric, hangers, buttons and thread](busy-order-to-invoice/12-grn.png)

- [ ] **8a** ✅ Record the goods that came: 20 than of cotton fabric, 100 hangers, 80 buttons. Stock goes up, and nothing is owed to the supplier yet.
- [ ] **8b** ✅ The supplier bill is made by picking those receipts, and can count damaged pieces (for example, 980 good out of 1,000).
- [ ] **8c** 🟡 A receipt billed only in part shows **Partly**.

## Case 9: Send back to supplier first, debit note later (29:49 to 31:30)

![Purchase return challan for defective cotton fabric](busy-order-to-invoice/13-purchase-return-challan.png)

- [x] **9a** ✅ 3 than of cotton fabric go back to Arihant Fabric Store as defective. Stock goes out at once. Today this works only for expired medicines; it should work for any trade.
- [x] **9b** ✅ The supplier's credit note (our debit note) is matched later, so what we owe comes down only then. This already works for expiry returns.

**Ours, Case 9:** this already worked for any item, not only medicines. The supplier's page sends goods back (stock out at once), and the supplier's credit note is matched later, when what we owe comes down. Test: `ReturnLaterTests` (3 than of cotton fabric to Arihant Fabric Store), which also covers Case 5.

## Reports (31:34 to 33:20)

![Quotation-wise statement with ordered, cleared and pending quantities](busy-order-to-invoice/14-pending-report.png)

- [x] **R1** ✅ One **"Pending" report** shows open estimates, orders, challans, purchase orders and goods receipts, with filters for party, item and dates.
- [x] **R2** ✅ For each document it shows quantity asked, quantity done and quantity pending (as in the screenshot).
- [x] **R3** ✅ A **"Close the rest"** button (BUSY's F4) removes a leftover the customer no longer wants, so it stops showing as pending.

**Ours** (Reports → Pending report, on the local test shop): Estimate #1, Intex Mouse, asked 2, done 1, pending 1, ₹250, the same as BUSY. Filters for kind, party, item and dates, and a download for Excel. "Close the rest" works on estimates, orders and purchase orders. Challans have no close button (the goods are already out: bill them or mark them came back), and nor do goods waiting for their bill. Test: `PendingReportTests`.

![](busy-order-to-invoice/ours-14-pending-report.jpg)

---

## Suggested build order

1. Case 3 (3d, 3e) and Case 4: partial challan billing and challan reversal
2. Case 1 (1b to 1f): estimate descriptions, print heading, Pending / Partly / Cleared, pick several into one bill
3. Case 2, plus 3b: customer orders
4. Reports R1 to R3
5. Cases 5 and 9: returns in two steps, for any trade
6. Case 6 and S1
