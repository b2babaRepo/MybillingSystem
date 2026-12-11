# Selling by bag on the bill: code audit of the bag (बोरी) feature

All sources are files in the repository (paths relative to repo root, with line numbers, as read on 2026-11-28 including uncommitted working-tree changes).

## Product fields: what each means and where they are defined

### Takeaway
`BagSize` is "how many of the item's own unit fit in one bag", not kg. Stock is kept only in the item's unit; sealed bags are a side count summed from stock movements. Nothing on the product stores a price per bag.

### Cited Findings
- `PackSize`: what one packed option holds (5 with PackUnit kg = a 5 kg bag). Source: [Product.cs:24-27](backend/src/GroceryKhata.Api/Catalogue/Product.cs)
- `BagSize`: "Bought and sold in bags (bori, katta) of about this much of the item's unit (50 for a 50 kg bag). Stock stays in the unit; the bags are counted beside it". Null means not kept in bags. Source: [Product.cs:30-34](backend/src/GroceryKhata.Api/Catalogue/Product.cs)
- `PurchaseUnit`: what BagSize counts when buying (carton of 24, strip of 10). Null means a bag. Source: [Product.cs:36-37](backend/src/GroceryKhata.Api/Catalogue/Product.cs)
- `WeightKg`: kg in one unit, used for non-weight units (Product.cs:40, used by `Kg()` at 227-236).
- `WholesalePrice` / `WholesaleMinQty`: price **per Unit** once a bill line takes at least the min qty (Product.cs:119-124). The front-end mirror is in [types.ts:65-74, 94-96, 113-114](frontend/src/lib/types.ts).
- `bags` on the product DTO is the number of sealed bags on hand. It is computed in StockService.cs:76-83 as the sum of `StockMovement.Bags` (Product.cs:263-264). It goes through `SealedBags()` (StockService.cs:554-555), which caps the count at floor(stock/size) **only when PurchaseUnit is set** (cartons, strips). For grain bags (PurchaseUnit null) the count is used as-is, because "bags of grain are only about their size".
- `CartLine.bags`: "Whole bags sold on this line" ([types.ts:259-260](frontend/src/lib/types.ts); [data.ts:210](frontend/src/lib/data.ts), "quantity is their weight").
- Item form: label `bag.sizeLabel` = "बोरी/बैग का वज़न" (hiMore.ts:1072). A select (bag, carton, box, strip, bottle, packet, jar, set, dozen, quintal) is followed by a number input and then the **item's unit name** ([ProductScreen.tsx:385-393](frontend/src/screens/ProductScreen.tsx)). The hint reads "स्टॉक {{unit}} में रहता है…". The "एक {unit} का वज़न … kg" field (WeightKg) appears only for non-weight units (ProductScreen.tsx:394-400).
- Server-side rules: on create, `PurchaseUnit` is nulled only when it equals the item unit (StockService.cs:160-161). On update it is also nulled when it is `Bag` (StockService.cs:244).

### Inferences
- The screenshot setup (unit = पैकेट, "बोरी 50 पैकेट", "एक पैकेट का वज़न 0.5 kg") means one bori holds 50 packets of 0.5 kg, so 25 kg. That is internally consistent, but the label says "वज़न" (weight) while the number is a count of packets. A shopkeeper who thinks "50 kg bori" types 50 and gets 50 packets, or 25 kg. This is confusing. For loose grain the natural setup is unit = kg with bag size 50.
- The create and update rules disagree. A new item saved with "बोरी" in the select keeps PurchaseUnit = Bag. The bill then treats it as a "pack" (carton-style), which changes wording and line behaviour (see the bill section). The same item after one edit gets PurchaseUnit = null.

### Gaps
- I did not see the actual saved record behind the screenshot, so I cannot tell whether its PurchaseUnit is Bag or null.

## Bill screen: what bag selling exists, and why the shopkeeper can't find it

### Takeaway
A "पूरी बोरी बेचें" control does exist. It is a small text link that renders **only inside a cart line that is already on the bill**, only for items with bagSize. It asks for a number of bags and sets quantity = n × bagSize. It never applies a bag price: the line stays at the per-unit price.

### Cited Findings
- The control lives in the per-line render ([BillScreen.tsx:1002-1026](frontend/src/screens/BillScreen.tsx)):
  - `if (!item?.bagSize) return null` (line 1004).
  - `pack = item.purchaseUnit ?? null` (1007). The button text is `bag.wholeBags` ("पूरी बोरी बेचें") or, when a pack is set, `hwp5.wholePacks` ("पूरे {{pack}} बेचें") (1023; hiMore.ts:687, 1075).
  - `sellWhole()` opens a prompt (`bag.wholeAsk` = "{{size}} {{unit}} की कितनी बोरियाँ?"), then sets `quantity: n * bagSize, bags: n` (1010-1017). For packs, if the line is not freshly tapped (qty ≠ 1), it adds a separate line named "Item (n carton)" (1016-1017).
  - A badge "🛍️ n बोरी" shows when `l.bags` is set (1022).
  - It is styled `btn.link`, `text-xs` (1023), so it looks like a small hyperlink under the line, among other hints (wholesale, margin, price hints, loose, scale).
- The line container at 915-917 is not hidden at any breakpoint, so the control is not limited to xl screens. It is, however, only reachable after the item has been added.
- `sellWhole` does not call `fitPrice` or change `unitPrice` (1012-1018). Line total = n × bagSize × per-unit price (line 1050).
- `setQuantity()` (507-514) clears `bags: null` on any typed or ± quantity change ("A typed weight is no longer whole bags"). Tapping + or − (1039-1041), or weighing on the scale, silently turns a bag line back into loose.
- `add()` (466-490) merges a repeat tap onto the same line, adding +1 unit (or pendingQty) and keeping `bags` stale. For example, a 1-bag line of 50 becomes qty 51 with bags still 1. It never consults bagSize.
- Wholesale: `fitPrice` ([wholesale.ts](frontend/src/lib/wholesale.ts)) switches per-unit price at WholesaleMinQty. This is called from add/setQuantity but not from sellWhole. So a bag sold via sellWhole keeps the regular price even when n × bagSize ≥ WholesaleMinQty. Because sellWhole leaves unitPrice unchanged, the wholesale hint at 975-985 would show "from ₹X at N" instead of applied.
- "Loose" button (998-1001) is for `unitsPerPack` (medicine strips → tablets), not bags.
- Opening a bag (`bag.open`, "बोरी खोलें") exists only on the item page `BagCard` ([ProductScreen.tsx:637-667](frontend/src/screens/ProductScreen.tsx)), not on the bill.
- Save sends `bags: l.bags ?? null` (BillScreen.tsx:625). The held-bill/estimate payloads at 152 and 177 omit `bags`.

### Inferences
- Likely reasons the shopkeeper can't find it: (1) it is invisible until the item is on the bill; (2) it is a tiny link among many line hints; (3) the item card, the grid and the category menu offer only "+ / जोड़ें" with no bag choice; (4) even when used, the price is not a bag price, so it does not look like "selling a bori"; (5) with unit पैकेट and bag 50 the prompt reads "50 पैकेट की कितनी बोरियाँ?", which does not match "50 kg"; (6) if PurchaseUnit = Bag (created item), the label becomes "पूरे बोरी बेचें" via the hwp5 path, with separate-line behaviour.

### Gaps
- I did not run the app, so the exact on-screen placement and its visibility on a phone are inferred from the markup.

## Backend bill save: stock, bags, price

### Takeaway
The server trusts the client's quantity and unitPrice. `Bags` is stored on the line and subtracted from the sealed-bag count. There is no per-bag pricing and no check that quantity ≈ bags × bagSize.

### Cited Findings
- `Bags = line.Bags is > 0 and <= 100_000 && product?.BagSize != null ? line.Bags : null` ([LedgerService.Bills.cs:143](backend/src/GroceryKhata.Api/Ledger/LedgerService.Bills.cs)). Amount = quantity × unitPrice (144).
- The staff discount check allows a price ≥ WholesalePrice when quantity ≥ WholesaleMinQty (118-123), per unit.
- One Sale movement per product: Quantity = −sum qty, Bags = −sum bags (378-396). Cancel/void reverses both (554-559).
- Loose sales (no bags) reduce weight only. The sealed count drops only with a manual `open-bag` (StockService.cs:520-545, a movement with Quantity 0, Bags −n). For grain bags, `SealedBags` is not capped by stock (554-555). Selling loose without opening a bag therefore leaves the sealed count overstated (e.g. 10 sealed bags shown with 30 kg left).

### Inferences
- "Sell 1 bori at bag price" today works only if the counter hand-types a per-unit price (bag price ÷ 50). A non-owner may then trip the discount limit.

### Gaps
- None material.

## Purchases and goods-in, stock screens

### Takeaway
Bags are carried well on the buying side and in stock reports. The bill is the weak spot.

### Cited Findings
- Goods-in, supplier bills and orders carry `bags` with weight. The item page receive form has a "बोरी" field that pre-fills quantity = bags × bagSize and a `BagCheck` average-per-bag warning (ProductScreen.tsx:190-193). Tests: [LedgerFixTests.cs:1462-1501](backend/tests/GroceryKhata.Api.Tests/LedgerFixTests.cs) (40 bags = 1,985 kg received, 2 bags sold on a bill, 1 opened, closing bags 47) and 569-600 (order lines with bags/cartons).
- `bag.ratePerBag` / `perQuintal` i18n strings exist (enMore.ts:1073) for supplier-side rate basis. The bill has no equivalent.
- Stock statement shows closing bags under the closing qty (StockStatementScreen.tsx:105). The item ledger shows ± bags per line and the bag balance (ItemLedger.tsx:58, 82-83). BagCard shows "n बंद बोरियाँ · x kg खुला" (ProductScreen.tsx:657-661).
- ItemsScreen bulk stock sends `bags: null` (ItemsScreen.tsx:462).

### Gaps
- I did not trace every supplier screen (SupplierOrders.tsx, 23 hits) line by line.

## Category menu

### Takeaway
The new menu bypasses bag options entirely.

### Cited Findings
- `onAdd: (p: Product) => void`. Card buttons call `onAdd(p)` for "जोड़ें" and "+" ([CategoryMenu.tsx:47, 316-342](frontend/src/components/CategoryMenu.tsx)), with no quantity, unit, or bag choice. The menu is embedded on the bill (BillScreen.tsx:770-772). The old quick grid is now permanently `hidden` (779).

### Inferences
- The primary add path gives 1 unit (1 packet / 1 kg). Bag selling then requires finding the line link afterwards.

## Tests covering bags

### Cited Findings
- Backend: LedgerFixTests.cs:569-600 and 1462-1501; Bardana, Trade and TestingFixes tests touch bags (TradeTests are cement "bags" as unit, not BagSize).
- Frontend: no test references `bags`/`bagSize` in BillScreen behaviour (grep found only gst.test.ts:1 incidental). There is no test for sellWhole, its price, or bags being cleared on ±.

## Concrete gaps blocking "sell 1 bori at bag price" and "sell 2.5 kg loose from an opened bori"

1. No bag price on the product (no `BagPrice` field). The wholesale price is per unit with a min qty and is not tied to bagSize (Product.cs:119-124).
2. `sellWhole` does not touch the price, not even fitPrice to wholesale (BillScreen.tsx:1010-1018).
3. The bag choice is hidden until after adding, as a small link (1023). There is no bag option on the search result, category menu card (CategoryMenu.tsx:340-342), or barcode add.
4. ± / typing / scale clears `bags` silently (BillScreen.tsx:510-513), and a repeat tap adds +1 unit to a bag line, leaving `bags` stale (484-488).
5. Bag size counts the item's unit, not kg. With unit पैकेट the prompt and math are in packets ("50 पैकेट"), and the label "वज़न" misleads (ProductScreen.tsx:387-391; hiMore.ts:1072).
6. PurchaseUnit = Bag is kept on create but nulled on update (StockService.cs:161 vs 244). Items created with "बोरी" take the carton/pack path on the bill (BillScreen.tsx:1007, 1016-1017).
7. Loose from a bori: there is no "open bag" on the bill, and loose sales don't reduce the sealed count. Uncapped `SealedBags` for grain (StockService.cs:554-555) overstates sealed bags until someone opens a bag on the item page.
8. Loose kg from a packet-unit item: a 2.5 kg sale means typing 5 packets. No kg entry is offered for a packet-unit item even though WeightKg is known (Product.cs:227-236 is used only for reporting).
9. Held bills/estimates drop `bags` (BillScreen.tsx:152, 177).
10. No frontend tests for bag lines. The backend test only covers a client that already sends quantity 100, bags 2 at a per-kg price (LedgerFixTests.cs:1483).
