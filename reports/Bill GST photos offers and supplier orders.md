# Show GST, Fix Photos, Build Supplier Orders

The owner is fully right on three points (offers, orders, suppliers) and half right on the other two (GST and photos). **Do not build a "GST or no GST" dropdown**: a GST-registered shop cannot drop tax from a taxable sale, so the app should show the tax live on the bill screen instead. **Product pictures already exist**, but the button sits in one hidden place, and clothes shops hit a real bug, so this is a small fix. **Planned offers are a good idea and should be built**, while the 5% and 10% buttons stay for counter bargaining. **Supplier orders do not exist at all**: nothing records what was ordered, and nothing matches goods against an order. The supplier list is only partly built. The most urgent finding is one the owner did not ask about: a registered shop that is not on Gold, or whose trial ends, silently prints plain bills with no tax and no GSTIN, and that must be fixed. Build in this order: GST display and photo fixes, then supplier basics, saved orders, planned offers, and last, matching goods. This report comes from reading the code and public sources. Nobody tested it with shopkeepers, and a CA must check the tax points before release.

## Point 1: Show GST while billing, but never offer "no GST"

**What the app does today.** The bill screen shows no tax for any shop, even a fully registered one. It shows only the discount total and the Total (`BillScreen.tsx:531-539`). Tax first appears on the saved bill's print view. A bill carries GST only when the shop has a GSTIN and its plan includes GST, and only Gold and the trial do (`LedgerService.cs:833-838`, `Subscriptions.cs:370-391`). The clothes demo shop was created with no GSTIN (`deploy/demo/seed-clothes.mjs:26`), so it can never show tax, even though its items have GST rates. Prices always include GST. The app has no "add GST on top" mode.

**Is the owner right?** Half right. GST not being visible during billing is a real gap, because Vyapar shows the tax calculation at the bottom of its sale window ([Vyapar](https://vyaparapp.in/guides/how-to-create-tax-gst-invoices-in-vyapar-app)). The dropdown is the wrong answer. A registered shop selling taxable goods must issue a tax invoice showing the tax ([Section 31](https://www.knowyourgst.com/gstlaw/the-central-goods-and-services-tax-act-2017/31-tax-invoice-31/), [Section 33](https://www.knowyourgst.com/gstlaw/cgst-act/33-amount-of-tax-to-be-indicated-in-tax-invoice-and-other-documents-33/)). A wrong invoice or a sale without one carries a penalty of **₹10,000 or the tax evaded, whichever is higher**, and anyone who helps can face up to ₹25,000 ([Section 122](https://knowyourgst.com/gstlaw/cgst-act/122-penalty-for-certain-offences-122)). I found no court ruling on a customer asking for a no-GST bill. This conclusion comes from the words of the law, and those words give no exception for it. GST depends on the shop's registration and the item, not on the customer's wish.

The idea probably comes from Vyapar, which has a GST switch and a "None" rate, aimed at shops below the GST limit or selling exempt goods ([Vyapar](https://vyaparapp.in/guides/how-to-create-a-non-gst-invoice-in-vyapar-app)). A non-tax document is correct in only three cases. An unregistered shop gives a plain bill, and it must not collect tax ([Section 32](https://www.knowyourgst.com/gstlaw/cgst-act/32-prohibition-of-unauthorised-collection-of-tax-32/)). A composition shop gives a bill of supply, and exempt goods also go on a bill of supply ([Section 31](https://www.knowyourgst.com/gstlaw/the-central-goods-and-services-tax-act-2017/31-tax-invoice-31/)). The app already handles the composition case.

**What to change.** Put a read-only label and one tax line above the Total, so the shopkeeper sees the type of bill without choosing it.

| Shop | Label on the bill screen | Tax line |
|---|---|---|
| GSTIN, regular | "Tax invoice · prices include GST" | "GST in this bill ₹X"; tap to see taxable value, CGST and SGST, or IGST |
| GSTIN, composition | "Bill of supply · no tax collected" | None |
| No GSTIN | "Plain bill · no GST" | None, plus a small "Registered for GST? Add your GSTIN" link |

The screen must use the same per-line sums as the server, so it matches the saved bill. The current helper `gstSummary` does not handle IGST and rounds differently (`gst.ts:21-32`), so it needs both fixed. If an item has no rate, show an amber row with a link to fix it. Give the demo clothes shop a test GSTIN, or add a second GST demo shop. Without that, the owner will still see nothing and repeat the complaint.

**The urgent bug.** A registered shop on Free, Basic or Silver cannot even see the GSTIN box (`SettingsScreen.tsx:78`). A Gold or trial shop that drops to Free loses tax and GSTIN on its next bills, with no warning (`LedgerService.cs:837`). That shop is then giving wrong documents because of a pricing rule. I recommend that every plan can enter a GSTIN and get correct tax on the bill, while GST export, Tally files and return help stay on Gold. If the plan rule stays, such a shop must at least get a clear blocking notice.

If the owner wants something for a customer who only asks "how much?", build a separate **Estimate**, printed "Estimate, not a tax invoice". It takes no bill number, moves no stock, makes no khata entry, and stays out of reports, with one tap to turn it into a real bill. Swipe and myBillBook keep estimates in a separate quotation area ([Swipe](https://community.getswipe.in/t/how-to-create-a-pro-forma-invoice-without-gst-in-web/4053), [myBillBook](https://knowledge.mybillbook.in/articles/0636435-how-to-create-a-quotation-in-mybillbook)). The counter bill screen has no estimate today.

**What must not be built, and why.** Do not build a "No GST" choice on a taxable sale at a registered shop, under any name. Do not build a hidden-tax print or a second "kachcha" copy of a real sale. Do not show tax lines from a shop with no GSTIN, because that is collecting tax without the right to. Do not allow editing a saved bill to remove tax; use cancellation and credit notes, which already exist. Do not let an estimate stand in for a bill when goods leave, because the tax invoice is still due. Tax added on top should wait: it would never suit packed goods, where MRP already includes GST ([Taxo](https://taxo.online/?p=437321)), and it touches totals, payments and credit notes.

## Point 2: The photo button exists, but owners cannot find it

**What the app does today.** A photo can be added on every plan, by owners and helpers. The only place to do it is the single item page (`ProductScreen.tsx:317-383`). On the live clothes demo, the Items page showed no photo button and the word "photo" appeared nowhere. Tapping the size chip "S · Blue" opened a page with Add photo near the top. Size limits, the server and the image licence do not block upload. I read this from the code and did not run a real upload, because no data was to be changed.

**Is the owner right?** Wrong on the fact, right on the experience. I cannot say which cause hit this owner, because the message names no screen or phone. The likely causes, in order, are these. The Add item form has no photo field. The Items list gives no hint, and on a clothes card the picture is not even tappable. The button opens the camera, and probably not the gallery, so a supplier's WhatsApp photo cannot be used; sources disagree on this, so test it on a low-end Android phone ([addpipe](https://blog.addpipe.com/html-file-input-accept-video-camera-option-is-missing-android-14-15/), [MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/capture)). Rivals put the picture in the add-item form, which is the main thing missing here ([Swipe](https://getswipe.in/blog/product-demo/how-to-add-an-image-to-a-product), [Vyapar](https://vyaparapp.in/guides/how-to-create-an-online-store-in-vyapar)).

There is also a **real bug for clothes**. Each size is its own item, so a photo sits on one size only. The bill tile looks only at the smallest size (`BillScreen.tsx:356`), while the Items list looks for the first size with a photo (`ItemsScreen.tsx:158`). A photo added to size M never shows on the bill tile, so to the owner it looks lost.

**What to change.** First, tell the owner the path today: Items, tap the item (for clothes, tap a size), Add photo. Ask which screen they tried. Then fix the bill tile bug. Give two plain buttons, "Take photo" and "From gallery". Make the empty list picture tappable, with a small camera mark. Add an optional photo box to Add item. Use wording for each trade, because clothes items now say "photo of the pack" and show a grocery barcode lookup. Give clear Hindi and English errors. None of this needs a database change.

After that, use **one photo per style**: a size with no photo borrows from the same colour, then the same style, then the master photo. No copies are stored and new sizes get the photo automatically. Keep the whole garment in the frame, because today's centre crop (`images.ts:32-33`) can cut a standing kurta. Later, add a "No photo" filter and show one card per style in the online store.

**What must not be built, and why.** Do not lock photos behind a paid plan, because the first photo makes the app feel like the shop's own. A count limit is safer; a starting idea is 100, 500, 2,000 and 5,000 photos from Free to Gold, but check real use first. Do not build several photos per item yet, even though Vyapar allows five, because owners still struggle with the first one. Skip AI background removal, photos on price tags and a crop tool for now. Never use AI to make pictures of branded packs. Before any production build, get the Six Labors key, free for firms under USD 1 million revenue ([Six Labors](https://sixlabors.com/pricing/)); it affects barcode and master photos and the build itself, not shop uploads.

## Point 3: Offers should be set before billing, with bargaining kept

**What the app does today.** The discount is two fixed buttons, 5% and 10%, plus a price box (`BillScreen.tsx:473-476`). The app stores only a lower price, with the regular price beside it. There is no offer name, no dates and no rule, and no report reads the discount data, so the owner cannot see how much was given away. Helpers are limited to 10% by default, and the server enforces this (`LedgerService.cs:349`, `:896-899`). The word "Offer" in the code means subscription coupons for shops, so the new feature needs another name, such as `SaleOffer`.

**Is the owner right?** Yes, with one change. A sale decided before billing is better than each helper picking a number, and it gives the shop a real selling point. Marg and Busy have dated schemes on desktop ([Marg](https://care.margcompusoft.com/margerp/rate-and-discount-master/175361/1/How-to-set-Date-wise), [Busy](https://busy.in/faqs/how-to-record-discounts-offers-schemes-etc-in-busy-answerid-63038/)). The help pages I read for Vyapar and myBillBook show item and bill discounts but no dated sale, though that does not prove they lack one ([Vyapar](https://vyaparapp.in/guides/how-to-add-discounts-in-vyapar), [myBillBook](https://knowledge.mybillbook.in/articles/2821989-how-to-add-item-discounts-to-invoices-in-mybillbook)). Shopify's automatic discounts do not work offline ([Shopify](https://help.shopify.com/en/manual/sell-in-person/shopify-pos/selling-offline/offline-features)), so offers that work offline on a cheap phone would stand out. The one change: keep the percentage buttons, because bargaining at the counter will not go away. Let each shop set up to three values, or turn them off, and hide any button above a helper's limit. Today a helper with a 3% limit still sees 5% and 10%, then gets an error.

**What to change.** The owner creates an offer with a name (quick picks: Today's sale, Week sale, Summer sale, Winter sale, Diwali sale, End of season), a percent or rupees off each piece, a start and end, and All, Category or Chosen items. Only the owner can create one. On the bill the price applies by itself, with a small tag such as "Summer sale −20% · ₹180 off" and a remove tap. A banner says "Summer sale on till Sunday". If two offers match a line, the one that saves the customer most wins, and they never add together.

Three server rules matter. A helper's lowest allowed price becomes the lower of the offer price and their own limit; otherwise a helper billing a 30% offer is refused. Offers are stored on the phone with their dates, so they start and stop with no signal. A bill made offline is a promise already given, so the server accepts it and flags anything odd for the owner instead of refusing it. Each bill line stores the offer and its name, so the print shows the sale, "You saved" is correct, and a new report shows money given away, profit and stock left per offer. Profit needs no change, because it already uses the actual price.

**The GST link.** The app already taxes the discounted price, which matches the rule that a discount shown on the invoice at sale time is left out of value ([TaxGuru](https://taxguru.in/?p=1058893)). For clothes, an offer can change the rate. Using the app's rule, 5% applies up to ₹2,625 and 18% above it. The figures below are my arithmetic, not a ruling.

| ₹3,000 tag | Customer pays | GST rate | Shop keeps before GST |
|---|---|---|---|
| No offer | ₹3,000 | 18% | ₹2,542 |
| 10% off | ₹2,700 | 18% | ₹2,288 |
| 12.5% off | ₹2,625 | 5% | ₹2,500 |

So a 12.5% offer costs the shop ₹42 where a 10% offer costs ₹254, and the customer saves more. The offer screen should warn about this, and also about items that would sell below cost. This is why the live GST line must come first: shopkeepers need to see the tax move.

**What must not be built, and why.** Leave out buy 2 get 1 for now. The government treats it as two supplies at one price, not a free gift ([Circular 92](https://gstcouncil.gov.in/sites/default/files/2024-06/circular-cgst-92.pdf)), so the tax across different items needs a CA's view, and a ₹0 line must never be printed. Leave out whole-bill and minimum-bill offers, because the app has no bill-level discount and spreading one can move a garment across the ₹2,500 line. Leave out coupons, customer groups and stacked offers. Do not let an offer be edited after it starts; allow only "stop now" or a new end time, because this keeps offline phones and old bills simple. Do not use false "was ₹X" prices. I did not research consumer law on this, so a real regular price and an honest end date are the safe default. Do not apply offers to appointments, trade challans or lines with no item in the first version, and keep Schedule H medicines and serial-tracked items out of "All items" by default.

## Point 4: Orders are unbuilt, and goods should match on the bill

**What the app does today.** Nothing records an order. "What to order" works out a suggested list and sends a plain WhatsApp text, but the list is not saved; the server has only a read call for it (`PharmacyAssist.cs:27`). The same items come back the next day until a bill raises stock, so double ordering is easy. Goods arrive only through a supplier bill, which adds stock, updates cost and adds to dues in one step (`Suppliers.cs:198-277`), or through a loose add-stock button with no supplier (`StockService.cs:235-239`). The bill photo reader is a strong part to build on.

**Is the owner right?** Yes. This is the largest real gap. All five tools checked have an order that turns into a bill ([Vyapar](https://vyaparapp.in/tools/free-online-purchase-order-generator), [myBillBook](https://mybillbook.in/s/free-purchase-order-generator/), [Marg](https://care.margcompusoft.com/margerp/purchase/56396/1/How-to-load-pending-challan), [Zoho](https://www.zoho.com/books/kb/purchase-order/single-multiple-bill-purchase-order.html), [Busy](https://busy.in/faqs/features/inventory-other-features/36.md)). Full three-way matching is a paid add-on even in Zoho ([Zoho](https://www.zoho.com/books/help/billpay-addon/bill-reconciliation.html)). I found no phone app that shows only the differences, so a photo-read bill matched to an order would be a real advantage.

**What to change.** An order is a promise on paper. It moves **no stock and no money**, as Busy also states ([Busy](https://busy.in/faqs/features/inventory-other-features/36.md)). Make three doors. The first is no order at all: goods and bill come, you photo or type, and you save. This stays as short as today, because many kirana orders are read out to a salesman ([Lapaas](https://voice.lapaas.com/ondc-digidukaan-kirana-b2b/)) and orders must never be required. The second is "save what I ordered": one tap in What to order saves the list and opens WhatsApp, and another records "told by phone". The third is "goods came": open the order, photo or type the bill, see only what differs, and save once.

Owners will not fill in orders for their own sake, so the reward must be visible: What to order stops nagging for items already ordered, and the bill arrives already filled in. An item on order shows "On order 20". An order running late asks "Still coming?" and stops counting after about a week, so an old order cannot hide a real shortage. Carton size must come with saved orders. If 2 cartons are ordered and 48 pieces come, the app would show a false over-supply, and items have no carton size today.

The matching screen has one row per item with Ordered, Came, Billed and Rate, and it shows only rows that differ, with "All 14 items match" on top. **One rule keeps it safe: always record the supplier's bill exactly as printed, and put any disagreement in a separate claim.** That keeps dues and GST equal to the supplier's paper.

| What happened | Stock | Dues | Order |
|---|---|---|---|
| 10 ordered, 8 came, 8 billed | +8 | For 8 | 2 pending: wait, or close short |
| 10 ordered, 8 came, 10 billed | +8 | As printed | Claim for 2 until a credit note comes |
| 2 of 10 came broken | +8 | As printed | Claim for 2 |
| Rate ₹105 against ₹100 ordered | As received | As printed | Owner accepts, or claims the extra |
| Goods now, bill next week | At receipt | When the bill comes | Shown in a "bill pending" list |

Stock goes up when goods are in the shop, because they sell the moment they are shelved. Dues go up only on the bill. Claims can reuse the medicine returns screen by making the batch optional and adding a reason, which also gives every trade a supplier return for the first time. A separate goods receipt comes last, for two uses: a helper counting a delivery with no rates shown, and goods that come before the bill.

**What must not be built, and why.** Do not make orders compulsory, because mandi and cash buying will simply skip them. Do not require a goods note for every delivery; Vyapar and myBillBook appear to have no separate goods note. Do not change a bill to match an order, because that breaks dues and GST. Do not auto-save a photo-read bill, because handwriting will be misread. Do not build approval steps, per-supplier tolerances or multiple godowns, which are for much larger firms. Do not claim a WhatsApp order was delivered: the app only opens WhatsApp, so say "Sent on WhatsApp" and no more. Never show rates to helpers on a receipt screen.

## Point 5: The supplier khata works, but the page is thin

**What the app does today.** A supplier has only a name and phone (`Suppliers.cs:12-19`). The app shows what is due, with ageing, and bills and payments work offline. The gaps are many. A saved bill cannot be opened to see its items. There is no statement, no opening balance, no GSTIN and no search, and the app can edit only the name. The bill date is always the moment of entry, because the request has no date field (`Suppliers.cs:113`). Payment is cash or UPI only. A credit note or cancelled bill reads as "paid". A hand-typed bill in a non-medical shop hides the GST, discount and free boxes (`SuppliersScreen.tsx:264-273`). A printed total with freight or round-off will not equal the khata. A repeated bill number is not caught. Returns exist only for medicine batches.

Suppliers is also hard to reach. On a phone it is in the account menu, and on Home only when something is due, so a new shop may never see it (`App.tsx:236-242`, `HomeScreen.tsx:27`). This may be part of why the owner thinks it is missing. "What to order" is not in the side menu at all.

**Is the owner right?** Yes. The balance works but the transaction view does not. The researcher's rough judgement is that this ask is about one third built.

**What to change.** Make one supplier page the home for everything: balance on top, buttons for Order, Bill and Pay, and tabs for All, Orders, Bills, Payments and Returns. Give every khata line a proper kind (Opening, Bill, Payment, Credit note, Bill cancelled, Adjustment); this comes first because labels, opening balance and statement all depend on it. Show a running balance, and let any bill open with its items. Copy what customers already have: statement print and share, import with opening balance, and the GSTIN check (`PrintScreen.tsx:90-95`, `PartyImport.cs:18-31`). Add GSTIN, address, payment days, an active flag, full edit and search. Add bill date and due date, Bank and Cheque payment with a reference, and freight and round-off so dues match the printed total. Warn on a repeated bill number. Show the GST boxes in every trade. Replace the long item drop-down with search. Keep Suppliers and What to order always on the owner's phone Home.

Bill date and supplier GSTIN matter more than they look. A registered shop needs them to claim back GST paid on buying (input credit), which depends on a proper invoice and goods received ([Section 16, third-party copy](https://www.knowyourgst.com/gstlaw/cgst-act/16-eligibility-and-conditions-for-taking-input-tax-credit-16/)). The GST export does not use purchases today, so a plain purchase register file for the CA should follow. Adding payment modes needs care, because the same list is used for customer bills and the cash book.

**What must not be built, and why.** Do not allow deleting a supplier who has transactions; use deactivate and keep the history. Do not use a fake bill for the opening balance, because it would pollute purchases and stock. Do not build tick-each-bill payment yet, since most small shops pay on account and oldest-first already works. Do not build payment reminders to suppliers; a "Pay this week ₹X" note to the owner is enough. Leave out GSTR-2B upload and match for now, because few owners will use it themselves and the CA can work from the export. Leave out the MSME 45-day rule, which is generally read as not covering pure traders ([ClearTax](https://cleartax.in/s/section-43bh-of-income-tax-act)). The app must never say credit "is allowed"; it should warn and say "check with your CA". Guessing old entries' kinds wrongly would mislabel history, so unclear old lines get a neutral label.

## Build order: small fixes first, then the buying chain

The order below is my judgement, joining the plans for all five points. No time estimates are given, because team capacity and the state of the uncommitted work are unknown. Each step has a reason to sit where it does: GST display comes before offers because offers change the tax, supplier basics come before orders because orders need a correct bill, and matching needs saved orders.

| Step | What to build | Point | Why here |
|---|---|---|---|
| 1 | Reply to the owner with the photo path, and ask which screen they tried | 2 | Costs nothing |
| 2 | GST label, live tax line, add-GSTIN link; GST demo shop | 1 | Display only, no data change |
| 3 | Photo fixes: bill tile bug, two buttons, tappable picture, photo in Add item, wording, errors | 2 | Small, no database change |
| 4 | Stop the silent loss of GST on lower plans | 1 | Legal risk; needs Decision 1 |
| 5 | One photo per style, whole garment in frame | 2 | Finishes the clothes problem |
| 6 | Supplier basics, and links on phone Home | 5 | Answers point 5; orders depend on it |
| 7 | Saved orders, pending quantity, carton size | 4 | Answers "how much was ordered" |
| 8 | Offers version 1, with shop-set buttons and offer report | 3 | Needs step 2; needs a proper plan of its own |
| 9 | Match on the bill, claims for all trades, purchase register | 4, 5 | Needs step 7 |
| 10 | Separate goods receipt for helpers and late bills | 4 | Try steps 6 to 9 with real shops first |
| Later | Estimate if not done earlier; buy 2 get 1 after CA advice; store photo grouping; GSTR-2B match; tax on top for wholesale | All | Only if shops ask |

Offers could swap with steps 6 and 7 if clothes shops are the priority, because end-of-season sales have run in January ([afaqs](https://www.afaqs.com/company-briefs/7013_pantaloons-announces-its-end-of-season-sale)). That is Decision 2.

## Decisions the owner must make

| # | Decision | My advice |
|---|---|---|
| 1 | Should GST billing leave the Gold plan? | Yes. Correct tax on every plan; keep GST export and Tally on Gold |
| 2 | After the small fixes, do supplier work or offers come first? | Suppliers, unless clothes shops are the main target right now |
| 3 | Accept that there will be no "no GST" choice? | Yes. It is the one point not to bend on |
| 4 | Do you want an Estimate now? | Build it only if shops really ask for one |
| 5 | Demo: test GSTIN on the clothes shop, or a second GST shop? | Either, but one demo must show GST |
| 6 | Keep the 5% and 10% buttons, set by each shop? | Yes, and fixed-price shops can hide them |
| 7 | Can helpers remove an offer from a line? | Yes, as designed; a customer may be excluded or the shopkeeper may disagree |
| 8 | Offline bills that break offer rules: accept and flag, or refuse? | Accept and flag; it only works if you read the flags |
| 9 | Are offers a paid feature? | Not researched; your business call |
| 10 | Which plans get orders and matching? | Khata and bills free; saved orders on Basic and above; photo matching on Silver and Gold; purchase register with GST export |
| 11 | Photo limits per plan | No feature lock; set counts after checking real use and server cost |
| 12 | Keep the supplier bill photo? | Yes, as proof in a dispute, but it changes storage and privacy from today |
| 13 | Which shops test first? | A few pharmacy, hardware and kirana owners, before step 10; ask clothes and paint shops about offers before going past version 1 |

**Questions to give a CA before release.** Heading for a bill with only exempt items at a regular shop, and combined taxable and exempt bills (Rule 46A). The ₹2,626 to ₹2,950 garment band, where the piece fails the 5% test yet its value at 18% falls under ₹2,500; the code charges 18%. Whether a rate change on a single bill should ever be allowed. Whether a discount spread over lines may move a piece across ₹2,500. Buy 2 get 1 across different rates. Whether a pair or set is one piece. The current text of Notification 9/2025 after its 2026 change. GST when a bill charges for goods that never came. Whether freight goes into item cost.

**What is not known.** The official CBIC pages could not be opened, so the law here comes from third-party copies and is not legal advice. Rival details come from help pages and marketing pages, not from using the apps, and a feature missing from a help page may still exist. There is no data on how many small shops would use photos, offers or orders, and no Hindi wording or phone testing was done. The demo shop's current plan was worked out from the code, not checked in the database.

## Conclusion

Three of the five complaints share one cause: the app does the work but does not show it. Tax is worked out but appears only after saving, photos work but the button is hidden, and supplier data exists but cannot be opened. So the cheapest wins are about showing things, and they should go first. The two big new builds, offers and orders, then succeed only if they save the shopkeeper effort at the counter, which is why offers apply themselves and orders fill in the bill.

One principle should guide every later request: the app may make things easier, but it must not change a legal paper. That is why there is no "no GST" button, why the supplier bill is recorded as printed, and why plan pricing must not decide whether a bill is a tax invoice. The plan rule already breaks this today, so that fix matters more than any new feature here.
