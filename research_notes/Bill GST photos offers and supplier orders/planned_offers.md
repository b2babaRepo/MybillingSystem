# Planned discounts and sale offers for Grocery Khata

Code citations are paths under `C:\Users\Ravi Mishra\source\repos\Grocery_app`, read on 8 Nov 2026 in the working tree of branch `feature/phase1-walking-skeleton`, which has uncommitted changes. Line numbers may move. Code findings cite file:line in place of a URL.

## How do discounts work today, and is there any offer concept?

### Takeaway
A discount today is only a lower unit price typed or tapped on a bill line. The server notes the regular price beside it, and there is no name, reason, date, rule or report. No shop-level offer or scheme exists for customers. The nearest things are salon memberships, which auto-apply a percent to services, and supplier-side free quantity on purchases.

### Cited Findings

**How it is entered**
- The chips are a hardcoded list: `[5, 10].map(...)`, and a tap sets the line price to regular price x (1 - pct/100) — `frontend/src/screens/BillScreen.tsx:473-476`. The same row has "undo" (`:482`), and the price box takes any other price (`:456`).
- "Regular price" is the product's `sellingPrice`, not MRP — `BillScreen.tsx:199`. Chips show only when that price is above 0 (`:470`). The running discount total is worked out by comparing line price with regular price (`:200-201`, shown at `:531-534`).
- `CartLine` holds only product, name, quantity, unit, unitPrice and salesperson. It has no discount field — `frontend/src/lib/data.ts:185-193`. `BillLineRequest` likewise sends only the net `UnitPrice` — `backend/src/GroceryKhata.Api/Ledger/LedgerModels.cs:35`.
- There is no bill-level discount. The total is the sum of line amounts — `LedgerService.cs:376`.

**How helpers are limited**
- `Shop.StaffMaxDiscountPercent` defaults to 10 — `Shops/Shop.cs:47`. The owner sets it, 0 to 100 — `Shops/ShopSettingsEndpoints.cs:60-62, 80`; `frontend/src/screens/SettingsScreen.tsx:82-83`.
- The bill screen warns (`BillScreen.tsx:198, 202, 487`) and the server enforces — `Ledger/LedgerService.cs:349`, using `DiscountProblem`, which measures against `SellingPrice` (`:896-899`).
- The same check runs on trade challans (`Ledger/Trades.cs:168, 175`) and on order packing when the price was changed (`Planner/OrderEndpoints.cs:78, 143`).
- `CreateBillAsync` defaults to `isOwner = true` (`LedgerService.cs:297`). The store-order bill call does not pass it (`OrderEndpoints.cs:227-237`), so order bills skip the limit.
- The chips ignore the limit. A helper in a shop with a 3% limit still sees 5% and 10% chips and then gets the over-limit error (`BillScreen.tsx:473-487`).
- Settings load through plain `api()`, not the offline cache — `frontend/src/lib/reports.ts:93-95`. If they have not loaded, the bill screen assumes 10 (`BillScreen.tsx:198`).

**How it is stored**
- `BillLine.ListPrice` is "the item's regular price when this line was sold below it", null otherwise — `Ledger/LedgerEntities.cs:228-229`.
- The server fills it from the product's *current* `SellingPrice` when the bill reaches it — `LedgerService.cs:364`. A bill queued offline is therefore compared with the price at sync time, not at sale time.
- If an owner runs a sale by lowering `SellingPrice`, `ListPrice` stays null. The bill shows no discount or "You saved", and the helper limit moves down with it.
- `UnitCost` is kept per line, so past profit stays fixed — `LedgerEntities.cs` (`UnitCost`); `LedgerService.cs:367`.

**How it is reported**
- `ListPrice` is used only in the entity, the bill DTOs (`LedgerService.cs:598, 852`) and the print screen. `Ledger/Reports.cs` never reads it, so no report shows discount given, by staff or by item (repo-wide grep).
- Profit already reflects discounts because it uses the line `Amount`, less GST, less `UnitCost` — `Ledger/Reports.cs` (`Cost`, `WithoutGst`, about lines 257-262), and item margin at `:351-380`.
- Print shows one "You saved" line at the foot, from `ListPrice` — `frontend/src/screens/PrintScreen.tsx:305-306`. Bill rows show only the net unit price (`:292-296`).
- The offline provisional receipt has no `listPrice`, so it shows no saving until sync — `frontend/src/lib/provisionalBill.ts`; `PrintScreen.tsx:204-208`.

**MRP and the online store**
- `Product.Mrp` is optional, "shown struck through" in the store — `Catalogue/Product.cs:99-100`. An MRP below the selling price is dropped as a slip (`Catalogue/StockService.cs:517-519`).
- Bills above MRP are refused — `LedgerService.cs:344-347`.
- The store sends `Price = SellingPrice` plus `Mrp` — `Planner/StoreEndpoints.cs:83-84`. It shows MRP struck through with "% off" — `frontend/src/screens/store/StoreApp.tsx:184-187`. Order lines take `SellingPrice` from the server, never from the request (`StoreEndpoints.cs:92, 196`).
- The store's "% off" is therefore a standing gap against MRP, not a time-limited sale.

**Things that look like offers**
- Salon membership: `DiscountPercent` on a plan, applied automatically to services on the appointment bill for that customer; a package takes priority — `Ledger/Prepaid.cs:30-31, 240-268`; `Ledger/Appointments.cs:302-305`. This is the only auto-applied, labelled discount in the app, and the label is put into the line name ("(20% member)").
- The purchase side has `FreeQuantity` and `DiscountPercent`, the distributor's scheme and trade discount — `Ledger/Suppliers.cs:58-59, 105-109`.
- `Offer` and `OfferCode` in `Billing/BillingEndpoints.cs:50-52, 502-531` are the platform's subscription coupons for shops, not shop-to-customer offers. Pick a name that avoids confusion, for example `SaleOffer`, because `db.Offers` is taken.
- Catalogue fields useful for targeting already exist: `Category` (`Product.cs:12`) and `StyleName`, `Size`, `Colour` (`:110-118`).

### Inferences
- The storage idea is sound: net price plus regular price beside it, with tax computed from the net. It needs a name (which offer), not a new discount engine.
- A helper billing a 30% owner-set offer would be refused today at `LedgerService.cs:349`. Offline this is worse: the customer has left, and the bill sits failed in the outbox. Any offer feature must change this check.
- Possible existing bug of the same shape, not tested: a helper closing an appointment passes `isOwner: false` (`Appointments.cs:307`). A 20% membership or a low package share could then trip the 10% limit, because the line price is below `SellingPrice`.

### Gaps
- Not run in the app; this is a code reading only. Trade bill screens (`TradeBill.tsx`) were checked only for the limit.
- I did not read how staff commission treats discounted lines beyond seeing that it uses billed sales (`Reports.cs:60-61`).

## What should an Offer be, and what is the smallest useful version?

### Takeaway
Smallest useful version: an owner-only offer with a name, percent or rupees off each piece, start and end, and All, Category or Chosen items. It applies automatically to matching lines, with a visible and removable label. Leave out minimum bill, whole-bill discount, buy 2 get 1, coupons and customer groups for now.

### Cited Findings
- Date-bound rules applied automatically are standard in Indian desktop software. Marg's date-wise scheme has From, To, Deal, Free, Rate, Disc% and auto-fills when the date and quantity match — [Marg Care](https://care.margcompusoft.com/margerp/rate-and-discount-master/175361/1/How-to-set-Date-wise). Busy's Scheme master has a validity period, item category and percent, and it "will automatically apply when generating invoices if the criteria are fulfilled" — [Busy](https://busy.in/faqs/how-to-record-discounts-offers-schemes-etc-in-busy-answerid-63038/).
- Shopify's staff can switch off automatic discounts for one transaction, and active automatic discounts override manual cart and line discounts — [Shopify Help](https://help.shopify.com/en/manual/sell-in-person/shopify-pos/discount-management/applying-discounts).
- Rule order can be a trap: in StoreHub, if the buy item and free item share a group, two meals make one meal free, and items in one promotion cannot be discounted by another — [StoreHub](https://care.storehub.com/en/articles/5726831-how-to-set-up-pos-promotions).
- Existing plan: bulk "mark down this season" for clothes, and a per-role discount ceiling — `reports/Clothing shop management plan.md:19, 39`.

### Inferences (recommended design)

| Decision | First version | Why |
|---|---|---|
| Name | Free text with quick picks: Today's sale, Week sale, Summer sale, Winter sale, Diwali sale, End of season | Matches the owner's words; the name prints on the bill |
| Value | Percent, or rupees off each piece | Cheap to build on existing `UnitPrice` |
| Buy 2 get 1 | Later | Needs a tax decision and cart logic (next section) |
| Time | Start and end with default times of shop open to 11:59 pm IST; "Today" and "7 days" shortcuts | Hours such as 5-7 pm are later |
| Items | All, one or more Categories, or Chosen items (picking a style picks all its sizes and colours) | Fields exist; size or colour filter is later, useful for clearing odd sizes |
| Minimum bill and whole-bill | Later | The app has no bill-level discount, so it must be spread across lines first |
| Overlap | One offer per line; the one that saves the customer most wins | Easy to explain, no stacking maths |
| Manual discount on top | No stacking as a rule; the helper floor is the lower of offer price and limit price | See staff limits below; owners can still type any price |
| Helpers | See offers and can remove them; cannot create or change them | `AppPolicies.ShopOwner` already exists (`Reports.cs:165`) |
| Changes after start | Only "stop now" or "change end time". Any other change means a new offer | Removes versioning and makes offline checks simple |
| Below-cost check | At creation, show "12 items would sell below cost" from `CostPrice` | Stops a costly mistake before it happens |
| Rounding | Round the offer price down to the whole rupee when the regular price is whole | Shops price in rupees: ₹899 less 30% is ₹629, not ₹629.30 |

**On the bill.** When an item is added, the phone finds the best live offer and sets the price. The line shows a small tag such as "Summer sale −20% · ₹180 off", with a "remove" tap that returns to the regular price. A banner on the bill screen says "Summer sale on till Sunday", so nobody has to remember it. Automatic is right because the owner wants the percentage decided before billing, and a removable tag covers the customer who is excluded or the shopkeeper who disagrees. Offer prices should be computed by one shared rule mirrored on phone and server, the way `garmentRate` mirrors `GarmentGst` (`frontend/src/lib/gst.ts`).

**Where it does not apply in version 1.** Appointment bills (membership logic stays; add "best of member or offer" later), trade challans, and lines without a product. Offer on serial-tracked or Schedule H items should be off by default for "All items", because medicine discounts have their own margin warning (`BillScreen.tsx:488-495`).

### Gaps
- No field data on how many small shops would use automatic offers versus plain chips. Ask a few clothes and paint shops before building more than version 1.

## How should offers work offline?

### Takeaway
Offers reach the phone like products do: a small cached list with start and end times. The phone decides, and a bill is a promise already made to the customer, so the server should accept it and flag anything odd instead of refusing it.

### Cited Findings
- Products use `cachedGet`, saved for offline use — `frontend/src/lib/data.ts:33-46, 77-84`. Every write goes to the outbox and carries its own ID — `frontend/src/lib/outbox.ts:8-13`.
- The server corrects a wrong phone clock with `X-Client-Time` and never accepts a future time — `LedgerService.cs:911-925`. Helpers cannot backdate past 7 days — `:903-909`.
- Shopify shows this is a real gap: "Discount codes and automatic discounts don't work when you're offline", while manual discounts still work — [Shopify Help, offline features](https://help.shopify.com/en/manual/sell-in-person/shopify-pos/selling-offline/offline-features). Automatic discounts are also limited to POS Pro locations and not available on Android devices, per the same help pages — [Shopify Help, discounts](https://help.shopify.com/en/manual/discounts/sales-channel-discounts).

### Inferences
- Offers should load with `cachedGet(shopId, 'offers', ...)`, including those starting in the next 30 days, so a scheduled sale begins on time with no signal. Item lists are small.
- Owner creation can be online-only in version 1, like settings today.
- Cases:
  - **Normal end while offline:** the phone has the end time and stops by itself.
  - **Bill made in time, synced later:** accept it. The check uses the bill's corrected `occurredAt`, not sync time.
  - **Owner stopped it early while a phone was offline:** accept and mark the line "after stop", count it in the offer report, and keep the customer's price. The receipt is already given.
  - **Phone clock wrong, or a line outside the window by a wide margin:** accept and flag for the owner. A helper-limit refusal here would only create a failed bill for goods already gone. A flag gives the owner the same control.
  - **Offer from another shop or an unknown ID:** treat as a plain discount, so the helper limit applies.
- Send the regular price from the phone on offer lines. `ListPrice` then records the sale-time price instead of the sync-time price (`LedgerService.cs:364`), bounded by a server check. This also fixes the queued-bill drift for ordinary discounts.
- Add `offerId` and regular price to the provisional receipt, so "You saved" prints offline too (`provisionalBill.ts`).
- A phone that has not synced for days may miss a new offer. Show "Offers last updated 3 days ago" on the bill screen when offline.

### Gaps
- Whether a flagged-but-accepted approach is enough against a dishonest helper depends on the owner reading the flag; there is no evidence either way.

## What is the effect on GST, the clothes rule and MRP?

### Takeaway
The app already taxes the net price, so a straight offer needs no new tax logic. Clothes will move from 18% to 5% automatically when a discount brings the piece down, which can even leave the shop with more money. Buy 2 get 1 is the only offer type that needs a CA's view.

### Cited Findings
- Under section 15(3)(a), a discount given before or at the time of supply and recorded in the invoice is excluded from value — [TaxGuru](https://taxguru.in/?p=1058893). Post-sale discounts have separate conditions under 15(3)(b) — [Tax Management India](https://www.taxmanagementindia.com/visitor/Detail_Case_Laws.asp?ID=417436).
- Circular 92/11/2019-GST says staggered "Buy more, save more" discounts shown on the invoice are excluded from value if they meet section 15(3) — [CBIC circular via GST Council](https://gstcouncil.gov.in/sites/default/files/2024-06/circular-cgst-92.pdf).
- The same circular says buy one get one is "not an individual supply of free goods but a case of two or more individual supplies where a single price is being charged for the entire supply". Tax depends on whether it is a composite or mixed supply under section 8, and ITC stays available — [CBIC circular via GST Council](https://gstcouncil.gov.in/sites/default/files/2024-06/circular-cgst-92.pdf).
- Secondary sources agree a time-of-sale invoice discount sets the apparel slab: a ₹3,000 tag with ₹600 off is ₹2,400 at 5% — [Taxo.online](https://taxo.online/latest-articles/understanding-the-₹2500-slab-under-gst-2-0/); [Accountune](https://accountune.com/gst-on-garments-above-2500). Forum replies say the ₹2,500 is before tax, though these are not official — [TaxTMI forum](https://www.taxtmi.com/forum/issue?id=120496).
- `GarmentGst.RateFor` runs on the net `UnitPrice` of each line: for HSN 61, 62 and 64 with a 5, 12 or 18 item rate, 5% if price/1.05 is at most ₹2,500, else 18% — `Ledger/GarmentGst.cs:17-25`, called at `LedgerService.cs:370`. The phone mirrors it (`frontend/src/lib/gst.ts`) and warns at 18% (`BillScreen.tsx:496-501`).
- Taxable value is backed out of the GST-inclusive amount — `frontend/src/lib/gst.ts` (`gstSummary`); bill tax is stored per line (`LedgerEntities.cs`).
- Notification 9/2025-CT(Rate) took effect 22 Sep 2025 — [Taxheal](https://www.taxheal.com/?p=104997). An entry says it was amended to align with the Finance Act 2026 from 1 May 2026 — [Simpliance](https://simpliance.in/India/FCC/govt_notification/Central/notification-regarding-amendment-of-notification-no-92025-central-tax-rate-to-align-them-with-changes-made-vide-finance-act-2026-9278). I could not confirm what that changed for apparel.
- A source says section 15(3)(b) was amended by the Finance Act 2026 — [TaxGuru](https://taxguru.in/goods-and-service-tax/gst-treatment-post-sale-discounts-circular-no-251-08-2025-gst.html). Point-of-sale discounts under 15(3)(a) are the case here, so this should not matter, but it was not verified.
- MRP: selling below it is allowed and MRP works as a ceiling — [5paisa Finschool](https://www.5paisa.com/finschool/why-does-india-have-maximum-retail-price/). Rule 18(2) of the 2011 Rules bars selling above it — [Petpooja glossary](https://blog.petpooja.com/glossary/maximum-retail-price/). Both are secondary sources, not the Rules text. The app's check is at `LedgerService.cs:344-347`.

### Inferences

**Worked figures for clothes (my arithmetic, using the code's rule):**

| Tag | Offer | Price paid | Rate | Value to shop before GST | GST |
|---|---|---|---|---|---|
| ₹3,000 | None | ₹3,000 | 18% | ₹2,542.37 | ₹457.63 |
| ₹3,000 | 10% | ₹2,700 | 18% | ₹2,288.14 | ₹411.86 |
| ₹3,000 | 12.5% | ₹2,625 | 5% | ₹2,500.00 | ₹125.00 |
| ₹3,000 | 15% | ₹2,550 | 5% | ₹2,428.57 | ₹121.43 |
| ₹2,999 | 20% | ₹2,399.20 (₹2,399 if rounded) | 5% | ₹2,284.95 | ₹114.25 |

- A cliff sits at ₹2,625. At ₹2,626 the shop keeps ₹2,225.42; at ₹2,625 it keeps ₹2,500. A 12.5% offer on a ₹3,000 piece leaves the shop only ₹42 worse off than no offer, while the customer saves ₹375. A 10% offer costs the shop ₹254. Offer creation should warn about this: "These 8 pieces would stay at 18%. 12.5% off brings them to 5%."
- Between ₹2,626 and ₹2,950 inclusive, the piece's value at 18% is under ₹2,500, yet at 5% it is over. The code's choice of 18% is the cautious reading. The earlier clothing report noted this loop. A CA should confirm it.
- A published sale for everyone is better evidence than a one-off cut landing a piece just under the line, which the clothing plan flagged as slab-gaming (`reports/Clothing shop management plan.md:60`). The offer label on the invoice helps here.
- Because the app uses the net price as the sale price, GST is on the price actually charged either way. Showing the regular price and the discount on the line makes the invoice also meet the "recorded in the invoice" wording. Today only a total prints, so line-level display is a low-cost improvement.
- Buy 2 get 1, same item: spread the price, as the circular's "single price" supports: 3 pieces at ₹999 become ₹666 each. Never print a ₹0 line. The bill screen refuses it anyway (`BillScreen.tsx:196`), and a free line would leave the paid piece on the wrong slab.
- Buy 2 get 1, different items or rates: the circular's section 8 route may mean a mixed supply at the highest rate, while the clothing plan proposed spreading by value (`reports/Clothing shop management plan.md:54`). These can give different tax. Limit version 2 to items of the same GST rate, and ask a CA.
- Spreading three ₹2,800 pieces gives about ₹1,866.67 each, so 5% instead of 18%. That follows the per-piece rule but is exactly the point to confirm with a CA.
- A bill-level "₹200 off above ₹2,000" spread across lines can also move a piece across the slab. The earlier report listed this as an open legal point (`reports/Clothing shop management plan.md:52`).
- Returns: the credit note uses the line's net price and rate, so straight offers are safe. Partly returning a buy 2 get 1 needs a rule, for example refund the spread price only.

### Gaps
- I did not read the official text of Notification 9/2025 or its 2026 amendment. Whether a pair or set is one piece stays open.
- Exact current wording of section 15 after the Finance Act 2026 not verified. Legal Metrology Rule 18(2) not read at source.
- Consumer law on "was ₹X, now ₹Y" claims and false urgency was not researched. A real regular price and honest end date are the safe default, and a lawyer should confirm.

## What is the effect on profit, staff limits, the printed bill, the store and reports?

### Takeaway
Profit needs no change because it is based on net line amounts. The helper check must honour offers. The bill, store and a new offer report all come from storing two more things on each line: which offer, and its name.

### Cited Findings
- Profit uses `Amount` less GST less `UnitCost` — `Ledger/Reports.cs` (about lines 257-262); item margin `:351-380`. Owner-only — `:227-230`.
- `DiscountProblem` is the single helper rule — `LedgerService.cs:896-899`.
- `StoreItemDto` carries `Price` and `Mrp` — `Planner/StoreEndpoints.cs:14-15`. Packing a store order keeps the order line price, and the helper check runs only if the price changes — `OrderEndpoints.cs:143`.
- The store order flow creates the bill with the default `isOwner = true`, so it is not blocked — `OrderEndpoints.cs:227-237`; `LedgerService.cs:297`.
- Staff sales already report by salesperson — `Reports.cs:60-61`.

### Inferences
- **Staff limit.** Helper floor = the lower of offer price and (regular price less helper limit). With a 30% offer and a 10% limit, the helper may bill at 30% off but not more. With a 5% offer and a 10% limit, the helper can still go to 10% off, same as today. Apply the same rule in `DiscountProblem`, `Trades.cs` and `OrderEndpoints.cs`.
- **Profit.** Add nothing to the formula. Add a warning at creation for below-cost items.
- **Printed bill.** Under the line: "Summer sale −20%, was ₹2,999". At the foot: "You saved ₹600", split by offer if more than one. On the provisional receipt too. Show the saved figure against regular price, not MRP. A separate "saved vs MRP" for kirana can come later as a setting. Discreet `PrintName` lines stay as they are.
- **Store.** Add `SalePrice`, `OfferName` and `OfferEndsAt` to `StoreItemDto`. Show the regular price or MRP struck through, whichever is higher, with a sale label and end date. `StoreEndpoints.cs:196` must take the offer price on the server when the order is placed, so the customer gets what was on screen even if packed after the sale ends. The order's bill then needs the offer ID so it is reported correctly. Store offers should be a per-offer switch ("also online"), default on.
- **Offer report (owner-only).** For each offer: bills, pieces, sales before GST, money given away (`ListPrice − UnitPrice` x quantity), profit, top items, stock left, and the same number of days before the offer for comparison. Exclude reversed bills, and take returns off. Also add a plain "discounts given" monthly total with by-staff split, since `ListPrice` already holds the data for old bills. Comparison with before is a guide, not proof, because festivals lift sales on their own.

### Gaps
- Commission on discounted sales was not checked in detail. It appears to follow billed sales, which is likely right.

## How do rival products handle schemes, and what do Indian shops run?

### Takeaway
Cheap phone apps (Vyapar, myBillBook) mainly offer per-item, default or party discounts and show no dated sale engine in their public help. Desktop tools (Marg, Busy) have real schemes but are heavy. A simple, offline, dated offer on a phone looks like a real gap, though absence from help pages is not proof.

### Cited Findings
- **Vyapar:** item-wise discount in % or amount, transaction-wise discount on the total, and a default party discount; GST is calculated on the discounted value. Date-bound schemes are not mentioned — [Vyapar guide](https://vyaparapp.in/guides/how-to-add-discounts-in-vyapar). Free quantity on sales and purchases exists — [Vyapar feature list](https://vyaparapp.in/blog/vyapar-app-complete-feature-list-all-about-your-favorite-billing-software/).
- **myBillBook:** item discount in % or amount, overall invoice discount — [myBillBook help](https://knowledge.mybillbook.in/articles/2821989-how-to-add-item-discounts-to-invoices-in-mybillbook). A default item-level discount pre-fills on sales — [myBillBook help](https://knowledge.mybillbook.in/articles/1254355-how-to-set-default-item-level-discount-in-mybillbook). I found no time-bound promotion feature.
- **Marg:** date-wise rate and scheme (see above), free quantity, and bill-value schemes — [Marg Care](https://care.margcompusoft.com/margerp/rate-and-discount-master/175361/1/How-to-set-Date-wise). In MargBooks, bill-value schemes can give a free item, discount or both with tiers, but they do not load automatically; the user clicks "Load Scheme" — [Marg Care](https://care.margcompusoft.com/marg-books/saless/186259/9/how-to-create-bill-value---free-discount-wise-scheme-in-margbooks).
- **Busy:** Scheme master with validity, category and percent, applied automatically — [Busy](https://busy.in/faqs/how-to-record-discounts-offers-schemes-etc-in-busy-answerid-63038/).
- **GoFrugal RetailEasy:** item and bill discounts in % or amount, with permission settings such as "Not Allow to Edit" and validation by salesman rights — [GoFrugal](https://community.gofrugal.com/portal/en/kb/articles/how-to-give-discounts-in-sales). Its promotions were not documented in what I could read.
- **Zoho Books:** price lists update item rates on a transaction, and can be used for seasonal pricing — [Zoho community](https://help.zoho.com/portal/en/community/topic/accounting-on-the-go-series-17?page=2). This is a chosen list, not an automatic dated offer, going by that post.
- **Shopify POS:** automatic percent, fixed or Buy X Get Y discounts are set in the admin with end date, products, minimums and combining rules — [Shopify blog](https://www.shopify.com/blog/shopify-pos-discount-tools). They need POS Pro, do not work offline, and are not on Android — [Shopify Help](https://help.shopify.com/en/manual/sell-in-person/shopify-pos/selling-offline/offline-features); [Shopify Help](https://help.shopify.com/en/manual/discounts/sales-channel-discounts).
- **Petpooja:** discount management is listed as a feature, but I found no usable public detail — [SourceForge listing](https://www.sourceforge.net/software/product/Petpooja).
- **What shops run.** Evidence is thin and mostly about chains. Max's end-of-season sale has offered up to 50% — [Media Infoline](https://www.mediainfoline.com/trend/everything-need-know-max-fashion-end-season-sale). Pantaloons has run its sale in January and to July — [afaqs](https://www.afaqs.com/company-briefs/7013_pantaloons-announces-its-end-of-season-sale); [Deccan Herald](https://www.deccanherald.com/india/karnataka/bengaluru/end-season-sale-fever-grips-676790.html). Reliance Trends has run Buy 2 Get 1 Free in Diwali offers, per a coupon site — [Zoutons](https://zoutons.com/news/reliance-trends-diwali-sale-offers). Online Diwali sales in 2026 advertised up to 80% off, and Diwali fell on 8 Nov 2026 — [DesiDime](https://www.desidime.com/news/diwali-sale-offers-india-2026).
- Year-end clearance can start early after mild winters, with discounts up to 70% — `reports/Clothing shop management plan.md:19`, citing [DFU Publications](https://dfupublications.com/index.php/news/apparel/apparel-retailers-launch-year-end-clearance-sales-two-weeks-ahead-of-schedule) and [Third Eyesight](https://www.thirdeyesight.in/tag/apparel-industry/).
- Busy lists festive and clearance schemes in its boutique edition — `reports/Clothing shop management plan.md:25`.

### Inferences
- Likely demand by trade, from general knowledge plus the above and not from a survey:
  - **Clothes:** flat % on a category, end of season twice a year, Diwali and wedding season, buy 2 get 1. These are the main users.
  - **Kirana:** few shop-made sales. Mostly passing on company "free pack" deals, and selling under MRP all the time. Item-level offers help for near-expiry stock.
  - **Paint and hardware:** company schemes and dealer rates more than public sales, with bargaining per customer. Chips matter more here than offers, and a customer-specific price is a later need.
- Automatic offers offline on a low-cost Android phone would be a selling point, since Shopify's own feature cannot do that.

### Gaps
- No reliable public source on what small Indian kirana, clothes or paint shops actually run. All chain data is from press or coupon sites. No paint-shop source was found.
- GoFrugal promotions, Petpooja offer rules and Zoho POS could not be confirmed from their own help pages.
- Vendor absence of a feature in public help is not proof. The apps may have it in product.

## What should be built first, later, and what happens to the 5% and 10% chips?

### Takeaway
Build dated, automatic, named offers on line prices first, keep chips as a shop-set shortcut for bargaining, and add buy 2 get 1 only after a CA check.

### Cited Findings
- Chip code — `BillScreen.tsx:473-476`. Settings already hold the helper limit — `Shops/Shop.cs:47`; `SettingsScreen.tsx:82-83`.
- The clothing plan asked for line and bill discounts with a ceiling per role — `reports/Clothing shop management plan.md:39`. The line discount and ceiling exist today, and the bill discount does not.

### Inferences

**The chips.** Keep them, but stop hardcoding them.
- Answer to the owner: the planned percentage comes from the offer, automatically. Chips are only for the counter's one-off bargaining, which will not go away.
- Add a shop setting, "Quick discount buttons": up to 3 percentages, default 5 and 10, and empty hides them. A fixed-price shop can turn them off.
- For helpers, hide any chip above their limit.
- When an offer is on a line, show the offer tag first, and chips only if the helper floor allows more.

**Version 1**
1. Offers screen (owner): list of Live, Coming and Ended, plus create with quick picks and a preview of items, below-cost warning and the clothes 18%/5% warning.
2. Cached offer list on the phone; auto-apply with a tag and remove; banner on the bill screen.
3. Server: offer ID on the bill line, helper floor rule, accept-and-flag rule.
4. Bill print: line label, "You saved", provisional receipt.
5. Offer report and a monthly "discounts given" total.
6. Shop-set chips.
7. Store: sale price and label.

**Later, in order**
1. Buy 2 get 1 (same item or same GST rate), price spread, after CA advice.
2. Minimum bill and whole-bill offers ("₹200 off above ₹2,000"), spread over lines, with tiers.
3. Size or colour filter, and "stock older than N days" for clearance.
4. Fixed-price and combo offers ("3 for ₹999").
5. Time-of-day and day-of-week offers.
6. Customer groups, khata customers, and best-of membership or offer for salons.
7. WhatsApp poster or message for the offer. This must respect the existing consent rules.
8. Near-expiry offers for kirana and medical; AI suggestions from slow stock.

**Data model in words**
- **SaleOffer** (one per shop sale; not named `Offer`, which is the platform coupon): shop, name, kind (percent or rupees; later buy-X-get-Y), value, start, end, stopped at, who to apply to (all, category, chosen), also-online switch, created by, created at. After start, only end time and stop can change.
- **SaleOfferTarget:** one row per chosen category or product.
- **BillLine, added:** offer ID, offer name as it was (kept so renaming or deleting never changes old bills), and a late flag. `ListPrice` stays as the regular price, now sent by the phone for accuracy. Manual extra is the gap between offer price and `UnitPrice`, so no column is needed.
- **Order line, added:** offer ID, so a store sale reaches the bill.
- **Shop, added:** quick discount percentages.
- **Bill request line, added:** offer ID and regular price.
- Reports need no new tables.

**Questions for a CA**
- Discount spread across lines moving a piece across the ₹2,500 line.
- The ₹2,626 to ₹2,950 zone.
- Buy 2 get 1 across different rates or slabs.
- Pair or set as one piece.
- Current text of Notification 9/2025 after the 2026 amendment.

### Gaps
- Effort was not estimated in days. Version 1 touches the bill screen, the print screen, the store and three server paths, so it needs a proper plan.
- Whether offers should be a paid-plan feature (`RequireFeature`) is a business choice, not researched here.
