# Shopping lists on customer Home: code audit

Sources are repo files (paths relative to repo root, with line numbers). Read-only audit, 2026-11-21.

## What the lists do end to end

### Takeaway
Each customer has exactly two server-side lists (Monthly, Weekly) of free-text or catalogue-linked items. A list can be sent to any shop as an order (OrderSource.List), or poured into a shop's online-store cart ("Fill cart"). AI text/voice/photo and WhatsApp drafts land in a list. Edits and sends go through the offline outbox.

### Cited Findings
- Home renders the "Monthly shopping" and "Weekly shopping" cards in a 2-column grid under the "My lists" heading. Below them is an "AI order" (mic) button to /ai. — [PlanHomeScreen.tsx:152-161](frontend/src/screens/planner/PlanHomeScreen.tsx)
- ListCard shows up to 4 item photos or emoji, the item count, and a rough estimate. When the list is empty it shows "Empty for now" / "Start the list ›" (home2.empty / home2.start). Tapping it opens /list/{kind}. — [PlanHomeScreen.tsx:186-205](frontend/src/screens/planner/PlanHomeScreen.tsx)
- The estimate counts only items with a catalogueItemId whose unit matches. It uses the catalogue's typicalPrice, so items typed by hand count as 0. — [PlanHomeScreen.tsx:14-21](frontend/src/screens/planner/PlanHomeScreen.tsx)
- Backend entities: `ShoppingList { UserId, Kind, Items }`; `enum ListKind { Monthly, Weekly }`. Item IDs come from the phone, so offline edits sync. — [PlannerEntities.cs:10-24](backend/src/GroceryKhata.Api/Planner/PlannerEntities.cs)
- API: GET /me/lists, PUT and DELETE /me/lists/{kind}/items/{id}, GET and POST /me/orders, plus approving lines. GET always returns one entry per ListKind enum value, even with no rows. — [PlannerEndpoints.cs:19-24, 30-39](backend/src/GroceryKhata.Api/Planner/PlannerEndpoints.cs)
- Placing a list order sets ListKind from the request and records the usage event OrderPlaced with detail "list". — [PlannerEndpoints.cs:270, 281](backend/src/GroceryKhata.Api/Planner/PlannerEndpoints.cs)
- `OrderSource { List, Store }`: List is "a household planner list sent to the shop", Store is a guest cart from /s/{slug}. The DB default is List. — [PlannerEntities.cs:200-207](backend/src/GroceryKhata.Api/Planner/PlannerEntities.cs); [AppDbContext.cs:558](backend/src/GroceryKhata.Api/Persistence/AppDbContext.cs)
- Store orders are saved with `ListKind = ListKind.Weekly` as a filler value (Source = Store). — [StoreEndpoints.cs:221-226](backend/src/GroceryKhata.Api/Planner/StoreEndpoints.cs)
- Frontend: `ListKind = 'monthly' | 'weekly'`. useLists, saveItem, addItem and removeItem all enqueue into the household outbox (key "home:<userId>"). sendList builds an optimistic Order and enqueues kind 'order'. mergeLists overlays pending outbox ops on server lists and hardcodes `['monthly','weekly']`. — [planner.ts:13, 159, 176-205, 305-330, 350-390](frontend/src/lib/planner.ts); [outbox.ts:30](frontend/src/lib/outbox.ts)
- SendScreen: shows per-shop options and prices (useShopOptions), a count of in-stock list items for comparing shops, and fulfilment, slot, payment and note. Then sendList → /orders. — [SendScreen.tsx:40-58](frontend/src/screens/planner/SendScreen.tsx)
- ListScreen: has a monthly/weekly tab switcher. "Fill cart" puts the list items the shop sells into that shop's store cart and navigates to /s/{slug}/cart. "Send" goes to /send/{kind}. — [ListScreen.tsx:52-63, 127-132, 257-259](frontend/src/screens/planner/ListScreen.tsx)
- AiOrderScreen: free text, voice (under 30 s) or a photo of a paper list goes to POST /v1/me/orders/draft. The user checks the lines, picks Monthly or Weekly (default monthly), then saveItem adds them to that list with an aiConfidence and a "said" note, and the app navigates to /list/{kind}. WhatsApp drafts open in the same flow. — [AiOrderScreen.tsx:35-57, 72, 113, 123, 140-152, 204](frontend/src/screens/planner/AiOrderScreen.tsx)
- WhatsApp messages are read like in-app orders and land as a draft ("From WhatsApp") for the customer to check, which then lands in a list via AiOrderScreen. — [WhatsAppOrders.cs:80, 181, 227](backend/src/GroceryKhata.Api/Planner/WhatsAppOrders.cs)
- "Order again" on Home takes the latest non-cancelled order, whether its source is list or store. It re-sends the same lines through `sendList` with `kind: last.listKind`. — [PlanHomeScreen.tsx:51-73, 125-134](frontend/src/screens/planner/PlanHomeScreen.tsx)
- Offline outbox merge is covered by a test using monthly/weekly ops. — [offline.test.ts:106-117](frontend/src/lib/offline.test.ts)

### Inferences
- "Order again" on a store order re-sends it as a List-source order with listKind 'weekly'. That happens because it uses sendList and the store order carries the Weekly filler. As a result, list-order usage counts include store repeats. It does not depend on the Home list cards.
- Hiding the Home cards breaks nothing technically. The lists, routes, Account rows, AI flow, WhatsApp drafts and Order again all work on their own.

### Gaps
- I did not read the whole fillCart body or the SendScreen shop picker, so how unmatched items are handled when the cart is filled is not verified.

## Catalogue: is it grocery-only?

### Takeaway
Yes. The common catalogue that lists are built from is a fixed set of about 70 kirana and household items, with grocery aisles and no trade field.

### Cited Findings
- `CatalogueItem { Id, Name, NameEn, Unit, Category, TypicalPrice, Aisle }` has no shop-type field. Every shop and household shares it. — [CommonCatalogue.cs:3-27](backend/src/GroceryKhata.Api/Catalogue/CommonCatalogue.cs)
- There are four aisle sections: "रोज़ का राशन" (staples), "दूध और नाश्ता" (milk and breakfast), "स्नैक्स और पेय" (snacks and drinks), and "घर, सफ़ाई और पूजा" (home, cleaning and puja). — [CommonCatalogue.cs:33-40](backend/src/GroceryKhata.Api/Catalogue/CommonCatalogue.cs)
- The seed rows include atta, rice, the dals, oils, ghee, masalas, tea, milk, curd, paneer, bread, biscuits, Maggi, eggs, soaps, detergent, toothpaste, shampoo, agarbatti, onion, potato, tomato, cold drink, hair oil, bulb and broom. — [CommonCatalogue.cs:96-129](backend/src/GroceryKhata.Api/Catalogue/CommonCatalogue.cs)
- The i18n hints are grocery-specific. Monthly: "Staples: atta, rice, dal, oil, masala". Weekly: "Milk, vegetables, bread". The same hints exist in hi, gu and hn. — [en.ts:132-137](frontend/src/i18n/en.ts); [hi.ts:134-139](frontend/src/i18n/hi.ts)

### Inferences
- For clothes, jewellery, medical, salon or banquet shops, the list catalogue offers nothing relevant. Items would be typed by hand, with no estimate and no catalogue match at the shop.

### Gaps
- The exact row count was not tallied. It is roughly 70 by visual count.

## Are list kinds hardcoded? Is anything trade-aware?

### Takeaway
They are hardcoded everywhere: the backend enum, the frontend type, mergeLists, the route regexes, the AI picker, ListScreen tabs and Account rows. Nothing in the list feature reads shop type.

### Cited Findings
- Hardcoded spots: [PlannerEntities.cs:19-23](backend/src/GroceryKhata.Api/Planner/PlannerEntities.cs), [planner.ts:13,177](frontend/src/lib/planner.ts), [PlannerApp.tsx:64-65](frontend/src/screens/planner/PlannerApp.tsx) (`/^\/list\/(monthly|weekly)$/`, `/^\/send\/(monthly|weekly)$/`), [AiOrderScreen.tsx:72,204](frontend/src/screens/planner/AiOrderScreen.tsx), [ListScreen.tsx:127](frontend/src/screens/planner/ListScreen.tsx), [CustomerScreens.tsx:178-179](frontend/src/screens/planner/CustomerScreens.tsx), [InboxScreen.tsx:87](frontend/src/screens/InboxScreen.tsx) (shop inbox badge colour by listKind), [MyOrdersScreen.tsx:47](frontend/src/screens/planner/MyOrdersScreen.tsx) (`plan.${listKind}List` label).
- The ShopType enum includes Kirana, BuildingMaterials, Paint, Hardware, Other, WaterSupply, Beauty, Sweets, Toys, Clothes, Electrical, Woodwork, Banquet, Restaurant, Lodge, Medical and more. — [Shop.cs:149-175](backend/src/GroceryKhata.Api/Shops/Shop.cs)
- Shop search can filter by type, including a shop's ExtraTypes. — [PlannerEndpoints.cs:130-135](backend/src/GroceryKhata.Api/Planner/PlannerEndpoints.cs)
- Home's "Connect shop" and the nearby shops without a slug navigate to `/list/monthly` for any trade. — [PlanHomeScreen.tsx:169-172](frontend/src/screens/planner/PlanHomeScreen.tsx)

### Inferences
- If list cards become conditional, the shop-pick fallbacks to /list/monthly (PlanHomeScreen 169, 172) need a decision too.

### Gaps
- None material.

## What could replace lists on Home for non-grocery shops

### Takeaway
Most replacements already exist on the store page (usual items, offers, new arrivals, hearts) and on Home (Order again, My shops). None is surfaced on Home across shops yet.

### Cited Findings
- Home already has a khata-due card, an "Order again" card (works for store orders too), a "My shops" saved-shops rail, an AI order button and nearby shops. — [PlanHomeScreen.tsx:115-181](frontend/src/screens/planner/PlanHomeScreen.tsx)
- The store page has rails for "Your usual items" (what this customer ordered at this shop before, most often first, in stock, top 12), "Today's offers" (regularPrice > price) and "New arrivals". — [StoreApp.tsx:193, 267-271, 333-334](frontend/src/screens/store/StoreApp.tsx); [StoreApp.tsx:52](frontend/src/screens/store/StoreApp.tsx)
- Saved items (hearts) per shop and product: useSavedItems and useHeart. — [StoreApp.tsx:27, 191-192, 243-244, 367](frontend/src/screens/store/StoreApp.tsx)
- Saved shops: a heart on the store header. — [StoreApp.tsx:147, 161](frontend/src/screens/store/StoreApp.tsx)

### Inferences
- The usual-items and hearts data are per shop. A cross-shop Home rail would need either a new aggregate endpoint or client-side fan-out (not verified whether one exists).

### Gaps
- I did not check whether a /saved screen already lists hearts across shops. The route /saved exists in [PlannerApp.tsx:85](frontend/src/screens/planner/PlannerApp.tsx).

## Data that could decide when to show list cards

### Takeaway
All three candidate signals are already on the client: saved shops' type, list item counts, and order history with source and listKind.

### Cited Findings
- `SavedShopDto(..., Shops.ShopType Type, ...)` gives the saved-shops API the type. On the frontend, `SavedShop.type: string`. — [CustomerAccount.cs:41](backend/src/GroceryKhata.Api/Planner/CustomerAccount.cs); [customer.ts:10](frontend/src/lib/customer.ts)
- The shop directory/search DTO includes Type (default Kirana). ShopEntry has an optional `type`. The store DTO has an optional `Type`. — [PlannerModels.cs:41](backend/src/GroceryKhata.Api/Planner/PlannerModels.cs); [planner.ts:61-72](frontend/src/lib/planner.ts); [StoreEndpoints.cs:11](backend/src/GroceryKhata.Api/Planner/StoreEndpoints.cs)
- Home already loads `useLists` (items per kind), `useMyOrders` (orders with `source` and `listKind`) and `useSavedShops`. — [PlanHomeScreen.tsx:47-52, 74](frontend/src/screens/planner/PlanHomeScreen.tsx)
- Platform usage counts StoreOrders and ListOrders over a window. — [UsageEvents.cs:42, 88, 102](backend/src/GroceryKhata.Api/Planner/UsageEvents.cs)

### Inferences
- A rule such as "show when any list has items, OR a past order has source 'list', OR a saved shop is Kirana (or another grocery-like type)" needs no new API.
- The ListOrders metric is inflated by Order-again repeats of store orders, as noted above.

### Gaps
- Which shop types count as "grocery-like" (Sweets? WaterSupply?) is a product decision. The code has no such grouping.

## Where else lists are reachable

### Takeaway
Hiding the Home cards leaves lists reachable from Account, the AI flow, deep routes and shop-pick fallbacks.

### Cited Findings
- Account has "Monthly shopping" and "Weekly shopping" rows. — [CustomerScreens.tsx:178-179](frontend/src/screens/planner/CustomerScreens.tsx)
- Routes: /list/(monthly|weekly), /send/(monthly|weekly) and /ai, all under the Home tab highlight. Back from /send goes to /list/{kind}. — [PlannerApp.tsx:64-85, 124](frontend/src/screens/planner/PlannerApp.tsx)
- The AI flow always ends in a list. — [AiOrderScreen.tsx:152](frontend/src/screens/planner/AiOrderScreen.tsx)
- My Orders and the shop Inbox label orders by list kind. — [MyOrdersScreen.tsx:47](frontend/src/screens/planner/MyOrdersScreen.tsx); [InboxScreen.tsx:87](frontend/src/screens/InboxScreen.tsx)

### Inferences
- If the cards are hidden, the AI button and WhatsApp drafts still push items into a list the user can no longer see from Home. Account is the only remaining entry point.

### Gaps
- None.

## Tests covering lists

### Takeaway
There are backend integration tests for the list → order → khata flow and catalogue matching, plus a frontend outbox-merge test. I found no UI tests for the Home cards.

### Cited Findings
- PlannerTests: `A_household_plans_a_monthly_list_sends_it_and_the_shop_packs_and_delivers_onto_khata`, `Items_picked_from_the_common_catalogue_arrive_with_each_shops_own_price`, `Households_pick_an_option_or_leave_it_to_the_shop_and_changed_lines_wait_for_their_ok`, `Every_common_item_sits_in_an_aisle...`, `Orders_stay_between_the_household_and_the_shop...`, plus RLS, connect-shop and language tests. — [PlannerTests.cs:15-316](backend/tests/GroceryKhata.Api.Tests/PlannerTests.cs)
- Frontend: offline.test.ts covers mergeLists with monthly/weekly ops. — [offline.test.ts:106-117](frontend/src/lib/offline.test.ts)

### Inferences
- A Home-only UI change (hide or make conditional) would not break any existing test.

### Gaps
- I did not search for Playwright or e2e suites outside frontend/src.
