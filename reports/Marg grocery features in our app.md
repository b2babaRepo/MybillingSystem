# What Marg's grocery mode does that our kirana billing doesn't yet

I set up Marg ERP AI+ (Silver trial) as a **SUPERMARKET / GROCERY** company and keyed in a full day for a test shop, "Shree Ram Kirana Store", Lajpat Nagar, Delhi:

- two items: Tata Salt 1 kg (barcode, box of 25, volume discount) and loose sugar by the kg
- a credit customer with a strict ₹1,000 limit
- a supplier, filled in from its GSTIN
- one purchase with free goods, a discount and freight
- three sales: a walk-in by mobile number, a split cash-plus-credit bill, and a credit bill that should have been refused
- the Gross Profit, Daily Analysis (MIS), Re-Order, loyalty-points and bill-value-scheme screens

**The short answer: our app already beats Marg on the things a kirana counter trips over, and is behind on purchase-time pricing and some offer types.** Marg got three things wrong on this test that we get right:

- It charged **IGST to a Delhi supplier of a Delhi shop**, because Type defaulted to CENTRAL.
- It **saved a ₹750 credit bill that took a "Follow Strictly" customer to ₹1,450 against a ₹1,000 limit**.
- Its Daily Analysis then **counted that credit as cash**.

On the counter itself, Marg:

- turned "1.5" kg of sugar into **1 kg + 5 free**
- did not recognise a credit customer's mobile at the walk-in prompt
- has no change-to-return calculator

Marg's real strengths are around the purchase and the shelf:

- **an MRP-and-margin window on every purchase row**, which can change the selling rates on the spot
- MRP-wise stock lots for ordinary grocery
- schemes that give a **free item on bill value**
- birthday and anniversary on the walk-in card
- credit limits by **bills and days** as well as rupees
- a supplier-bill total re-check
- barcode capture while receiving goods
- a one-page owner audit that lists every discount, rate and credit-limit breach of the day

Four waves of mostly additive work close those gaps, and none of them changes how a bill is priced or taxed today.

## Re-checked on 8 December 2026

I checked the gap table again against the code on `claude/jewellery-billing`, and re-opened Shree Ram Kirana Store's purchase GT-501 in Marg (view only, nothing changed). Marg still shows what the report says:

- **Row grid:** Qty, Free, P.Rate, Dis1%, Dis2% and Amount, holding 50 + 2 free Tata Salt at ₹24 less 2%, and 100 kg sugar at ₹40.
- **Tax type:** CENTRAL, with IGST ₹200 on a Delhi supplier.
- **Totals:** MRP value ₹6,200; Land Cost ₹100 in Bill Levies; bill value ₹5,376.

The rest of the Marg findings below are from the full walk-through on 6 December.

**Built since the first pass, so now off the "missing" list:**

- **Second discount (Dis2) on purchase:** `Discount2Percent`, which compounds the way Marg does.
- **Sale rate (Rate A, B and C) from the purchase row:** it updates the item's selling price, never above MRP.
- **Credit-limit mode per customer:** warn, staff-only or block (`Customer.CreditLimitMode`). The limit is still in rupees only.
- **Reorder rounding:** to the supplier's case size and minimum order (`PharmacyAssist.PackRound`).
- **Max stock:** `Product.MaxStock` exists alongside the reorder level.
- **Free quantity on sale lines** (10 + 1).
- **Party-wise item rates.**
- **Supplier cash discount.**
- **Bill counter:** now prices offers, price groups and wholesale like the Bill screen, and has a Disc % column.

**Found on this pass:**

- **The purchase row hides MRP, scheme, Dis2 and sale rate unless the shop is a medical shop.** The server accepts all four for any item, but a grocery shop never sees the boxes.
- **A grocery item's MRP from a purchase is thrown away.** `Suppliers.cs` only follows MRP when the line has a batch, so a new MRP on a salt carton never reaches the item.
- **The "printed total" check only runs on bills read from a photo.** A typed supplier bill is never checked against the printed total.

**Still missing, in build order:**

- **Wave 1:** built (8 December 2026): margin strip, printed-total check, barcode capture, and the supplier scheme passed on as a counter offer. See "Wave 1 as built" below.
- **Wave 2:** built (8 December 2026). See "Wave 2 as built" below.
- **Wave 3:** built (8 December 2026). See "Wave 3 as built" below.
- **Wave 4:** built (8 December 2026). See "Wave 4 as built" below. Reorder rounding to case size was already in.

## Marg's grocery workflow: retail sale, full purchase grid, owner audit

**Company and masters.** The business type is fixed when the company is created. Supermarket/Grocery with "Secondary (Batch/MRP/Size/Serial)" working style turns on MRP-wise stock without batches or expiry.

The **item master** is one long keyboard form. It has:

- barcode, with a Generate/Create option that made "ZS5214" for loose sugar
- unit, and a **Decimal** yes/no for loose sale
- a **fast-search code** (TSALT found the salt at once)
- rack and colour tag
- local/central tax type with SGST/CGST/IGST
- MRP, P.Rate, cost and **Rate-A/B/C**
- box conversion and default sale qty
- min/max/reorder qty plus reorder days
- discount rules: no discount / no scheme / both / applicable
- **volume discount** by quantity in two slabs
- item discounts 1 and 2, special discount, **max discount %**, **min margin %**, and a free scheme with valid-from date

GST validation only allows 0/5/12/18/28 and flags SGST+CGST≠IGST and HSN mismatches. It only warns, and saves anyway. Enter skips the SGST and State fields, which left the walk-in card on "00-Other State".

The **ledger** has credit limits in rupees, bills and days, each with Only Indicate, Follow Strictly or Stop Billing. It also holds credit days, interest, collection days by weekday and the price level (A–G). A separate **walk-in Customer Master** keys on mobile. It holds name, address, pin, date of birth, anniversary, phones, first/last name and a remark, and once filled the next bill fills itself in.

**Purchase** is a grid with Product, Qty, **Free**, P.Rate, Dis1%, Dis2% and Amount, with the supplier's bill number and date. For each row Marg:

- asks the MRP
- offers to remember a changed discount as a **"Product Special"** for that supplier
- opens an **MRP Detail Window**. It turns 50+2 free into "Pur.Deal 25+1, 4%" and shows cost with and without the deal (22.615 / 23.52), the sales margin, and Rate-A/B/C against MRP, old vs new. Rates can be edited right there.
- opens a **"Scan/Paste your BARCODES"** box to capture the pack's barcode

Before saving, Marg:

- shows a scheme review where **"+" passes the supplier's free-goods scheme on to sales**
- offers a "Want's to check" box with Tax Summary, Check Rates and Multi Checking
- asks you to **re-type the supplier's bill value** as a typo check
- opens **Bill Levies** with Cash Paid, Claim Amount and **Land Cost**. The ₹100 freight went into item cost: salt's cost moved from 22.615 to 23.036 on the next sale.

**Sale** in grocery mode is one retail screen; "Bill", "Sale" and the main-screen Sale button all open it. Mobile [F1] comes first, then Name, Address, Remark and an item grid of MRP, Qty, Free, Rate, Tax and Amount. Footer counters show **BOX and PCS**, there is a **QRID** (UPI QR) button, and a **Sales History** panel shows the customer's past items to copy.

A barcode scan is **scan-and-go**: qty 1, and the cursor drops to the next row. Each item opens an **MRP lot picker** with stock, Rate-A, MRP, cost, margin %, last supplier, bill number and days in stock. The volume discount applied on its own as "Sch. 7.407%".

At save, the **Mode of Payment** panel splits the bill across Cash, Card, MargPay and any ledger. **Credit to a customer is done by adding their ledger as a "payment mode."** "Actual Cash" only accepts 0 up to the cash part, so it records a short collection, not change.

**Reports.**

- **Todays Gross Profit:** sales ₹1,121, cost ₹1,033.33, profit ₹87.67 (8.48%), with a bill-wise drill-down. It has filters for operator, terminal, app vs counter orders, cash/credit and gross-loss items.
- **Re-Order** runs four ways: Marg formula from current or last-year sales plus days, last year, manual or shortage. It can deduct pending orders, round to boxes and convert into the supplier's scheme. It also handles dump, expiry and near-expiry returns.
- **Daily Analysis (MIS)** is a 3-page owner audit. It covers bill counts, cash vs credit, discount mismatch, extra scheme given, rate mismatch, cancelled bills, returns, pending challans, short stock to minimum level, overloaded stock, purchase rate mismatch and "wrong calculation", parties over primary/credit limit, cheques, bank and cash, expenses, and gross profit by salesman, area and route. It correctly listed Ramesh as over his limit (1,450 / 1,000, 3/3 bills), a day after the counter let the bill through.

**Rate & Discount Master.**

- Price lists and company/party specials.
- Max company or item discount and max qty per bill.
- Qty-wise rate.
- **Bill-value discount and "Item Free on Bill Value"**: 8 slabs, before/after tax, valid time window, plus "any company item free on bill value".
- Sales boosters: focused, push-sale and clearance items.
- **Point Settings**: points by value or by item/qty, retail/wholesale, on amount+tax, keyed by mobile or ledger, 6 bill-value slabs, cash value per point.
- Bundles (set of items), restricted items, and credit-limit management.

Marg's weak points:

- **Purchase type:** Type defaults to CENTRAL, so a local purchase was taxed as IGST.
- **Loose quantities:** "." in the sale qty cell is the qty.free separator, so 1.5 kg became 1 + 5 free.
- **Customer records:** walk-in and credit customers sit in two lists that don't know each other.
- **Credit control:** credit entered as a payment mode skips the limit check, and the Daily Analysis then reported it as cash.
- **Screen and labels:** keyboard-only fields that ignore the mouse, cryptic labels, and ads over a third of the screen.

## Where we stand against each Marg screen

Branch `claude/jewellery-billing`. Backend paths are relative to `backend/src/GroceryKhata.Api/`.

| Area | What we have | What is missing |
|---|---|---|
| Item master | `Catalogue/Product.cs`: Mrp, SellingPrice, WholesalePrice + WholesaleMinQty, CostPrice, GstRate, HsnCode, Rack, Unit with decimal stock, PackSize/BagSize/BagPrice, ReorderLevel, Barcode + ExtraBarcodes; `Catalogue/MasterItems.cs` + `Data/kirana-master.csv` preload (Marg has only "General Item") | Max discount % and min margin % per item; min/max stock; box/case conversion for ordering; item-level "no discount / no scheme" switch |
| Finding an item | `frontend/src/lib/counterSearch.ts`: short code first, then prefix, word, contains, category and typo-proof letters, Hindi + English; `lib/barcode.ts` EAN check digit and **weighing-scale label** reading (weight or price embedded) | Nothing important. Marg has no scale-label support |
| Loose quantity | Decimal quantities on any unit; selling by bag (`BagSize`, `BagPrice`) | None. Marg's "." quirk is our advantage |
| MRP-wise stock (non-pharma) | `Catalogue/Batches.cs` keeps lots with MRP, but only for batch-tracked medicines (`FollowMrpAsync`) | **Grocery MRP lots**: when the new stock comes at a higher MRP, old and new stock sit side by side and the old MRP sells first. Today a new MRP overwrites the product's single `Mrp` |
| Purchase entry | `Ledger/Suppliers.cs`: supplier bill no/date, FreeQuantity, DiscountPercent, GST, landed charges spread by value or **by weight** (`CostSplit`), `LandedUnitCost`, `LotsScreen.tsx` lot margin at today's prices, POs, goods receipts, GSTR-2B match | **Per-row margin window while entering** (cost with free + freight, margin at retail/wholesale/MRP, edit the selling price there); second discount (Dis2); "remember this discount for this supplier"; **re-type supplier bill total** check; **capture barcode on the purchase row**; pass the supplier's free scheme on as a sale offer |
| Place of supply | IGST vs CGST+SGST worked out from the GSTIN state on every bill (`TaxLines()` in `Ledger/LedgerService.Bills.cs`; `GstExport.cs`) | None. Marg's CENTRAL default charged IGST on a Delhi→Delhi purchase |
| Customers | One customer list with phone lookup (`components/CustomerFinder`), khata balance, `CreditDays`, `PriceGroup` (contractor/dealer) | **Birthday and anniversary** on the customer, with a greeting or offer reminder; walk-in "first visit" card fields (address, pin) are optional anyway |
| Credit limit | `Customer.CreditLimit` in rupees; a helper's bill past the limit is refused, the owner is warned (`LedgerService.Bills.cs` ~line 511) | Limits by **number of open bills** and **days overdue**, and a per-customer mode (warn / strict / stop) |
| Offers and schemes | `Ledger/Promotions.cs` + `lib/promotions.ts`: percent, rupees off, buy-get, qty slab, combo, bill percent/amount with MinBill, **days of week and time window** (happy hours), no stacking; `SaleOffers.cs`; `BrandSchemes.cs` dealer targets | **Free item on bill value** (bill ≥ ₹500 → 1 kg sugar free); "any item of a brand free on bill value"; max qty per bill on an offer item |
| Loyalty | `Ledger/Loyalty.cs`: 1 point per `LoyaltyEarnPer` rupees, `LoyaltyPointValue` to redeem, reversible on cancel | Bill-value point slabs; extra points on chosen items |
| Payment | `Ledger/BillPayments.cs` split by mode, khata on the same bill, `CashChange` change calculator, UPI QR, gift vouchers, held bills, cashier shifts with blind count, ₹2 lakh cash-limit warning | None. Marg can't calculate change |
| Reorder | Reorder screen: 30-day average daily sale × supplier delivery days (`Ledger/PharmacyAssist.cs`), grouped by supplier at last rate, saved as PO | Round the order up to full boxes/cases; "last year same period" basis for festival stock |
| Profit | `ItemMarginScreen.tsx` item-wise margin for the month, `ProfitLossScreen.tsx` | **Today's gross profit, bill by bill**, with a gross-loss filter |
| Owner's daily audit | `DayReportScreen.tsx` money by mode and khata; `DataChecks.cs` books checks; below-cost warning on the bill screen | One page of the day's **exceptions**: discounts above the item's max, sales below cost, rates changed at the counter, cancelled/edited bills, customers taken past their limit, items under minimum, purchases with a rate jump |

## The planned workflow: purchase sets the price, the counter never stops

**1. Receive goods with the price decided on the row.** The supplier bill grid stays as it is, and each row gets a small **margin strip** under it. It shows landed cost per unit (rate − discounts, free units shared in, freight share), margin at the selling price, at the wholesale price and against MRP, and last time's numbers. If the cost rose, the strip offers "new selling price ₹__" with the old margin kept. A box on the row takes a scan to attach a barcode the item didn't have. A new MRP that differs from the shelf's starts a new MRP lot, not an overwrite. The supplier's "50+2" can be ticked to become a buy-get offer at the counter. On save, the owner re-types the printed total, and a mismatch is shown before anything posts.

**2. Sell old MRP first.** For a grocery item with two MRP lots, the counter sells the older lot first, the same way our FEFO picks medicine batches. The lot's MRP prints on the bill. A tap shows both lots if the customer brings the old pack.

**3. Credit that actually follows the rule.** Each customer gets a limit in rupees, open bills and days, and a mode: warn, strict or stop. Strict refuses a helper, and asks the owner for a reason that is logged. Stop refuses everyone.

**4. Offers a supermarket runs.** Add "free item on bill value" slabs with a time window. A free line is added at ₹0 with its cost counted as promotion expense. If the bill drops under the slab, the free line comes off.

**5. Close the day on exceptions.** Day Report gains an "Exceptions" section:

- discount above max
- sold below cost
- rate changed
- bills cancelled or edited
- limits crossed
- short stock
- purchase rate jumps over 5%

It also gets a "Today's profit" card that drills down bill by bill.

```
┌ Supplier bill  GUPTA TRADERS  GT-501  06-12-2026          Local (CGST+SGST) ┐
│ Item            Qty   Free  Rate   Disc%  GST   Amount                       │
│ Tata Salt 1kg    50     2   24.00   2      0%   1,176.00                     │
│  └ cost 23.04 (free + ₹100 freight) · sell 27 → 14.7% · MRP 28 · last 22.62  │
│    [ keep 27 ]  [ set 27.50 ]   barcode: 8904043901015 ✓   ☐ give 25+1 free  │
│ Sugar loose kg  100     0   40.00   0      5%   4,200.00   MRP 48 (new lot)  │
├──────────────────────────────────────────────────────────────────────────────┤
│ Freight ₹100 (by weight) · Paid ₹1,000 · Printed total [ 5,376.00 ] ✓ match  │
└──────────────────────────────────────────────────────────────────────────────┘
```

## Build in four waves

**Wave 1: purchase pricing.** It touches `Ledger/Suppliers.cs` and the supplier bill screen.

- Margin strip on each purchase row: the landed-cost and margin maths already in `LotsScreen`, worked per row before save.
- Update the selling or wholesale price from the row.
- Second discount.
- Printed-total check.
- Barcode capture on the row (`Catalogue/Barcodes.cs` normalisation).
- Tick to turn a supplier's free-goods scheme into a buy-get `SaleOffer`.

**Wave 2: grocery MRP lots.** It touches `Catalogue/Batches.cs` and `StockService.cs`.

- Let non-medicine items keep lots keyed by MRP only, with no batch number or expiry.
- Allocate oldest lot first.
- Print the lot's MRP.
- Add a migration flag on `Product` so only items that ever had two MRPs use it.

*Wave 1 as built (8 December 2026).*

- **Supplier scheme → counter offer** (Marg's "+" on the scheme review).
  - A supplier bill row with a scheme like "10+1" shows a tick: "Pass on to customers: buy 10 get 1 free, as a sale offer for 30 days".
  - Ticked, the bill's save also makes a buy-get offer on the item, named like "Lux Soap 10+1", from the bill's day for 30 days. The owner stops or changes it on Sale offers.
  - It is made on the server with the bill, so a bill queued while offline still brings its offer.
  - A second carton on the same scheme doesn't make a second offer while the first is running.
  - A late fix to wave 4: an item scanned at the counter that is also the bill offer's free item becomes the free piece, so the customer isn't charged for it and handed another.
- **Tests:** a `GroceryPurchaseTests` case on the server and `promoteCart` cases in the app.

*Wave 2 as built (8 December 2026).* No migration was needed.

- A lot is a `ProductBatch` named "MRP 27" with no expiry date.
- Lots start only when a purchase brings a different MRP while old packs are still in stock. Those old packs become the first lot, at their old MRP and cost.
- An item with one MRP on the shelf works as before: the new MRP simply replaces the old one.
- The counter sells the oldest lot first. It refuses a rate above the old lot's MRP ("the packs at MRP ₹25 sell first").
- The bill line names the lots it took ("MRP 25; MRP 27"). The Batch column opens the lot picker, so the cashier can choose the newer lot when the customer brings that pack.
- The selling price stays at the lowest MRP on the shelf. When that lot sells out, the price moves up to the next lot's MRP. The item's MRP shows the highest one.
- Sale returns and supplier returns of lot items need no batch: a sale return goes back on the newest lot, and a supplier return comes off the oldest first.
- Tests: `GroceryPurchaseTests` (lots form, oldest first, price moves up, returns).

**Wave 3: credit and customer.** It touches `Ledger/LedgerEntities.cs`, `LedgerService.Bills.cs` and `CustomerScreen.tsx`.

- Credit limits by bills and days with warn/strict/stop, plus a logged owner override.
- Birthday and anniversary on `Customer`, with a morning list and an optional WhatsApp greeting under the existing reminder consent (`Ledger/Reminders.cs`).

*Wave 3 as built (8 December 2026).* It adds one migration, `CustomerCreditRulesAndOccasions`, with four empty columns on `customers`.

- **Credit rules.** Each customer can have a most-unpaid-bills count and an oldest-udhaar age in days, on top of the rupee limit. Unpaid bills and their age come from the khata, with the oldest udhaar paid first.
- **The existing mode applies to all three limits.** "Stop helpers" refuses a helper. "Stop every bill" refuses everyone. "Only warn" lets the bill through.
- **The owner's bill past a limit is logged.** It goes in the audit log as `credit_override`, with the bill, the rule broken and the owner's reason (`creditReason` on the bill, optional).
- **The customer's Details tab has a "Credit stops at" card.** A kirana sets its rupee limit there too, because it never saw the trade panel that held it.
- **Birthday and anniversary.** A card on the customer's Details tab, which anyone at the counter can fill in.
- **The owner's home screen lists this week's birthdays and anniversaries, today first.** A "Send wishes" WhatsApp link appears only for customers who agreed to messages, and the shopkeeper sends it themselves.
- **The owner is asked why.** Before saving a credit bill that breaks a rule, the Bill and Counter screens ask the owner for a reason, naming the rule. The reason goes in the log. Cancel stops the save. Offline, the bill still saves without a reason.
- **Tests:** `CustomerCreditRulesTests` covers the bill count with the helper refused and the owner logged, the days limit and paying it off, and the week's occasions.

**Wave 4: offers and the owner's day.** It touches `Ledger/Promotions.cs` + `lib/promotions.ts` (same cases file) and `DayReport.cs`.

- Free-item-on-bill-value slabs.
- Item max-discount % and min-margin % on `Product`, enforced for helpers.
- The Exceptions section and bill-wise Today's profit.
- Reorder rounding to case size.
- Loyalty bill-value slabs last.

*Wave 4 as built (8 December 2026).* It adds one migration, `ItemLimitsAndLoyaltySlabs`, with three empty columns.

- **Free item on bill value.**
  - A new offer kind, "Free item on bill value". Example: a ₹500 bill gets 1 kg sugar free.
  - Several such offers make slabs, and the highest one the bill reaches is given.
  - The app adds the free item as a ₹0 line and lists it under "Offers on this bill". If the bill drops under the amount, the line comes off.
  - The server refuses the free line if the rest of the bill is under the amount, or if it asks for more than the offer gives. A helper may give it.
  - It runs outside the shared promotion engine, so `shared/promotions.cases.json` is unchanged.
- **Item max discount % and min margin %.**
  - Both are set on the item screen.
  - An item's own max discount replaces the shop's helper limit for that item; 0% means no discount at all.
  - Min margin stops a helper's price from going under cost ÷ (1 − margin%). The regular selling price is never refused.
  - The owner's own bills are not stopped. The owner's discounts past the limit show in the day's exceptions.
- **The owner's close of the day.** The day report gains, for the owner only:
  - A "Today's profit" card: sales before GST less the buying cost of what was sold, with a bill-by-bill list on tap.
  - A "To look at" list of:
    - discounts past the limit
    - sales under cost (the free item is not counted)
    - price changes
    - buying cost jumps over 5%
    - bills cancelled
    - credit given past a customer's limit
    - stock gone below zero
- **Loyalty slabs.** In Settings, under points, up to 5 slabs such as "from ₹1,000 2× points, from ₹5,000 3×".
- **Tests:** `GroceryOffersAndDayTests` on the server (4) and a `promoteCart` free-item test in the app.

*Purchase counter, new customer by mobile and offer extras, as built (9 December 2026).* One migration, `OfferLimitsAndNoOffers`, adds two columns (`sale_offers.max_qty`, `products.no_offers`).

- **Purchase counter** (`#/purchase`, the Purchase bill tab). It has the sale counter's layout and keys for a supplier's bill:
  - The supplier is found in the bill header by name, phone or GSTIN. The form takes their bill number and date, plus a "rates include GST" tick.
  - Rows go in by keyboard: Enter picks the item, then moves along the row. Alt+N goes to the next item and F12 saves.
  - The last rate paid, the GST and the MRP fill in by themselves.
  - Each row can set a new sale price. A note counts how many prices will change.
  - A bill number already entered for that supplier turns red and asks before saving.
  - The printed-total check works as on the supplier page. With no network, the bill waits in the outbox.
- **New customer by mobile at the counter.** A 10-digit number nobody has offers "+ New customer". Enter, the name, and Enter again add the customer to this bill, offline too.
- **Offer extras:**
  - **Most per bill.** Percent, rupees-off and buy-get offers can limit the pieces one bill gets ("only 2 per customer"). The rest bill at the regular price. The server refuses a line past the limit.
  - **A brand free on bill value.** A free-item offer can name several items; the brand picker adds all of a brand's items. The one the customer brings goes free, else the first listed.
  - **No offers on an item.** A tick on the item keeps it out of shop-wide and category offers and the bill discount. An offer naming the item still works.
- Both engines share the new cases in `shared/promotions.cases.json`. There is a server test in `GroceryOffersAndDayTests` and app tests for the brand free item and the bill discount.

*The last three gaps, as built (9 December 2026).* One migration, `ItemBonusPoints`, adds `products.bonus_points`.

- **Extra points on chosen items.** When the shop gives loyalty points, an item can carry extra points per piece (0–1000, on the item's limits). A bill earns them for each whole piece sold at a price, on top of the usual points. They are not multiplied by the big-bill slabs. Test: `GroceryOffersAndDayTests`.
- **Reorder on the same weeks last year.** A tick on the reorder screen, "On the same weeks last year (festivals)", looks at what each item sold in the coming days a year ago. Where that is faster than this month's pace, it orders on last year's rate and shows "last year N" under the sold column. Items this month's pace would skip, such as Diwali stock, now come up. Test: `SalesRateTests`.
- **Loss bills only.** Today's bill-by-bill profit on the day book has an "Only bills at a loss (N)" tick, shown when any bill sold under cost.

*Purchase counter: the supplier's own deal and a barcode on the row (9 December 2026).*

- **This supplier's discount and scheme come back.** Picking an item fills in the discount and the free scheme (50 + 2 becomes "25+1") from this supplier's last bill for it. Another supplier's discount no longer carries over. The free quantity works itself out from the scheme when the quantity is typed. Test: `purchaseRow.test.ts`.
- **Barcode on the purchase row.** An item with no barcode shows a scan box under it on the purchase grid. The barcode is saved with the bill, and the item scans at the counter from the next sale.
