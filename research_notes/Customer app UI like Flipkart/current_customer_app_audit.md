# Current customer app audit (Grocery Khata, branch feature/phase1-walking-skeleton, 2026-11-21)

Source: read-only code audit of this repository. Citations are `file:line` relative to the repo root. Paths: FE = `frontend/src/`, BE = `backend/src/GroceryKhata.Api/`. Note: `frontend/src/screens/store/StoreApp.tsx` had uncommitted edits at audit time; line numbers refer to the working copy.

## 1. How a customer enters the app, and the navigation (tabs/menu) and what each screen shows

### Takeaway
There are two separate customer surfaces: (a) the signed-in "household" PlannerApp, used by anyone with no shop membership, which has 3 bottom tabs (Lists, Orders, My khata) plus hidden routes; and (b) each shop's public store at `#/s/{slug}`, which works without signing in and has no tabs at all. They look and behave differently.

### Cited Findings
**Routing / sign-in**
- `/s/...` is checked before the session check, so the store is open to guests and signed-in users alike — FE `App.tsx:141-148`.
- Other public customer links that need no account: `/b/` bill link (`App.tsx:157-164`), `/pay/` or `/p/{shop}/{amount}` UPI pay page (`App.tsx:165-173`), `/k/` private khata link (`App.tsx:174-181`), `/bill/plan/` (`App.tsx:190-197`).
- With no session the user sees AuthScreen — `App.tsx:198`. Sign-in defaults to an SMS OTP; password/PIN is the alternative (`screens/AuthScreen.tsx:19-21`). OTP sign-in for a new number asks for a name (`AuthScreen.tsx:54-64`). Sign-up asks "home" or "shop" (`AuthScreen.tsx:15`, `86-101`); home sign-up calls `/v1/auth/register` (`AuthScreen.tsx:38`). Backend: BE `Identity/AuthEndpoints.cs:17-23`, `Identity/Otp.cs:141-142`.
- With no shop membership, or a shopkeeper who switched to "household", PlannerApp renders — `App.tsx:227-233`. A shopkeeper gets there from "My household lists" in the shop menu (`App.tsx:428`); in the planner, "I run a shop" goes back (`PlannerApp.tsx:83`).
- A platform admin with no shop goes to platform control, not the planner — `App.tsx:215-222`.

**PlannerApp shell** (FE `screens/planner/PlannerApp.tsx`)
- Header: hamburger (desktop only), title is always `plan.title` ("Home shopping", `i18n/en.ts:130`) on every screen; a greeting on Home only; a sync badge (Synced / N waiting / Offline); and an AccountMenu avatar — `PlannerApp.tsx:57-86`.
- A back button shows on non-tab routes. It goes to `/list/{kind}` from Send, to `/khata` from khata detail, and to `/` from everything else (`PlannerApp.tsx:62-66`).
- Bottom tabs (3): Lists `/` (`plan.lists`), Orders `/orders`, My khata `/khata` — `PlannerApp.tsx:110-126`. On desktop (`lg`) the nav is hidden until the hamburger is opened (`PlannerApp.tsx:110` `${menuOpen ? '' : 'lg:hidden'}`).
- Routes: `/` PlanHome, `/list/monthly|weekly` ListScreen, `/send/monthly|weekly` SendScreen, `/orders` MyOrders, `/ai` AiOrder, `/khata`, `/khata/{shopId}/{customerId}` — `PlannerApp.tsx:48-51`, `90-104`. `/team` (Team kharcha) and `/agent` are top-level app routes reached from the account menu (`App.tsx:200-214`, `PlannerApp.tsx:82`).
- The outbox syncs every 30 s and when the device comes back online (`PlannerApp.tsx:30-40`). Sign-out warns when there are unsynced changes (`PlannerApp.tsx:42-46`).

**Screens**
- PlanHome (`PlanHomeScreen.tsx:92-143`): location button ("Set location" / "Near you"), an "Order again" card for the last non-store, non-cancelled order (`:60-79`, `:102-111`), two list cards (Monthly/Weekly) with item thumbnails and an estimated cost (`:112-116`, `:146-166`), an AI "write/say/snap" entry (`:117-121`), the ConnectShop box, and up to 5 shops (nearby within 5 km when located) with an "Order ›" button (`:124-141`). Tapping a shop sets the chosen shop and opens the **Monthly** list (`:129`, `:132`).
- ListScreen (`ListScreen.tsx`): a chosen-shop panel with Change/Pick/Clear and a "Browse all items at {shop}" link to the shop's store (`:80-109`, `:90-94`); a Monthly/Weekly toggle (`:110-122`); free-text add with catalogue suggestions plus quantity and unit (`:124-154`); aisle tiles that drill into a 2-column ItemCard grid (`:159-188`); the list grouped as "here / out of stock / not sold here" once a shop is chosen (`:190-232`); and a sticky footer with the estimate and "Send ›" or "Choose shop ›" (`:234-244`).
- SendScreen (`SendScreen.tsx`): shop search with name, type filter and Near me (`:61-97`); the shop's coverage ("x / y items there") and estimate (`:98-107`); per-item brand/pack options and substitution preference (`:110-156`); delivery or pickup, saved address select/add/remove, free-text "when" slot, payment Cash/UPI/On khata, and a note (`:158-206`); a sticky Send button (`:208-212`).
- MyOrders (`MyOrdersScreen.tsx`): one card per order with the shop, list kind, item count, date, a status pill, a 3-step bar (placed → packed → delivered), approval prompts for changed lines, a "shop changed" summary and the final amount (`:25-110`).
- AiOrder (`AiOrderScreen.tsx`): a consent gate (`:85-107`), lists waiting from WhatsApp (`:221-232`), text plus voice plus photo input (`:233-263`), and a confidence-coloured check of each line, then "Add to Monthly/Weekly list" (`:157-216`). It never sends an order directly (`:56-62`).
- My khata (`screens/khata/KhataViews.tsx:276-314`): see section 6.

**Store** (FE `screens/store/StoreApp.tsx`)
- Routes: `/s/{slug}` Catalogue, `/s/{slug}/o/{orderId}?t={token}` OrderStatus (`:94-100`).
- Header: a "Home" pill (goes to `/`), the shop name with area and address, and a one-tap language cycle button (`:107-125`).
- Catalogue: chips for the customer's last 3 orders at this shop (`:177-186`); a sticky search box and aisle/category chips with counts (`:188-199`); a 2–5 column photo card grid with price, MRP or offer strike-through and Add or −/+ controls (`:203-243`); a full-screen PhotoGallery when a photo is tapped (`:245-246`); a sticky "N items · ₹total → Checkout" bar (`:248-255`).
- Checkout is a bottom sheet (`:269-350`); OrderStatus is a page (`:354-419`). Details in sections 3 and 4.

### Inferences
- The customer's "home" is a list planner. Shops and products are not the centre of it, and the product-rich store is only reachable through a link, a QR code or ListScreen's "Browse all items" button.

### Gaps
- No UI was run. Visual behaviour comes from reading the code only.

## 2. Choosing a shop, browsing, search, product detail

### Takeaway
Shop discovery is exact-match connect (shop ID, owner mobile, or QR), a 5 km nearby list, or a name/area search on SendScreen. Only one "chosen shop" is remembered at a time. Browsing is per shop. There is no cross-shop product search and no product detail page; tapping a photo opens a gallery only.

### Cited Findings
- ConnectShop accepts the shop ID (GKS-000042), the owner's mobile, or a scanned store-link QR. Matching is exact on the server (`components/ConnectShop.tsx:8-36`; BE `Planner/PlannerEndpoints.cs:111-119`, `153-175`).
- Name/area/city/village/market search (ILIKE), a shop-type filter, and near-me within 5 km returning the nearest 50 — BE `PlannerEndpoints.cs:121-147`. The location is rounded to about 100 m on the client (`lib/planner.ts:296-297`).
- Chosen shop is stored in `localStorage` key `chosenShop:{userId}` (`PlanHomeScreen.tsx:25-38`). A `sessionStorage` `chosenShop` hand-off exists (`PlanHomeScreen.tsx:40-51`), but `rememberShop` is never called anywhere. Only `takeRememberedShop` is used, in `SendScreen.tsx:23`, so this is dead code.
- Planner browsing works on the common catalogue: AisleTiles (`components/AisleTiles.tsx:18-23`). With a shop chosen, it shows only what that shop sells, in-stock first (`ListScreen.tsx:42-43`). Search is a substring match on Hindi/English names, capped at 8 results (`lib/planner.ts:287-292`).
- Store browsing: chips by aisle, then the shop's own categories, then "Other" (`StoreApp.tsx:154-165`). Search is a client-side substring match on name/category (`StoreApp.tsx:166-169`). Out-of-stock items sort last (`:169`).
- "Product detail" is ItemCard (auto-sliding photos, `components/ItemCard.tsx:91-93`) plus the full-screen PhotoGallery (`components/PhotoGallery.tsx:4-8`). The gallery footer has a photo credit and "Report photo" (`StoreApp.tsx:421-436`). There is no description, pack-size picker, related items or reviews.
- Store payload per item: price, regularPrice/offerName, available, mrp, packSize/packUnit, image fields, extraPhotos — BE `Planner/StoreEndpoints.cs:13-16`. Available = shelf stock minus other online orders' reservations (`StoreEndpoints.cs:12`).

### Inferences
- "Saved shops" don't exist. The only memory is one chosen shop, plus the implicit list of khata shops.

### Gaps
- I did not check whether the shop list shows open/closed status, ratings or delivery radius. Nothing in `ShopEntry` (`lib/planner.ts:61-72`) carries them.

## 3. Cart, checkout, fulfilment and payment

### Takeaway
There are two unrelated "carts". (1) The planner's Monthly and Weekly lists, which are stored on the server with an offline outbox, are shop-independent and are sent as an order. (2) The store cart, which is stored per shop in localStorage. Checkout differs between the two: payment choice exists only in the planner flow, and no online payment happens anywhere.

### Cited Findings
**Store cart / checkout**
- Cart is `localStorage` `store.{slug}.cart` (a productId→qty map) — `StoreApp.tsx:130`, `142-145`. Quantity steps per unit (kg 0.5, g 100, …), capped at the available quantity (`StoreApp.tsx:59`, `146-152`).
- Carts are per shop and there is no screen listing all carts. Each one is only visible by opening that shop's `/s/{slug}` (`StoreApp.tsx:130`). The saved-details key `store.customer` (name, phone, address) is shared by every shop and is **not per user** (`StoreApp.tsx:279`, `291`).
- Checkout sheet: line summary; name and phone (prefilled from the session, otherwise from the last guest entry); Delivery or Pickup (default delivery); an address textarea for delivery; a free-text "when"; a note; and the text "loose items weighed, shop confirms final amount" (`StoreApp.tsx:276-347`). It has **no payment selector**. The server hard-codes `Payment = OrderPayment.Cash` (BE `StoreEndpoints.cs:202`) and defaults to Pickup if fulfilment is missing (`StoreEndpoints.cs:134-135`).
- A signed-in user's **saved addresses** (`/v1/addresses`) are not used in store checkout, only in SendScreen (`SendScreen.tsx:25-36`).
- The server validates name and phone (`StoreEndpoints.cs` ~124-131), re-checks stock and reserves it atomically (`StoreEndpoints.cs` ~176-183, ~230-235), stores `PlacedByUserId` when signed in (`StoreEndpoints.cs:195`), and returns a one-time status token (`StoreEndpoints.cs:36-37`, `204`). After a successful order the cart is cleared and `{id, token}` goes into `store.{slug}.orders` (max 10) (`StoreApp.tsx:259-263`).

**Planner list / send**
- Lists come from `/v1/me/lists` merged with pending outbox ops (IndexedDB, key `home:{userId}`) — `lib/planner.ts:150`, `166-196`. Edits are queued offline (`lib/planner.ts:305-334`). BE `PlannerEndpoints.cs:18-21`.
- Send: shop, delivery or pickup, saved address, "when" free text, payment `cash | upi | khata`, note, and per-line `{productId, preference}` choices (`SendScreen.tsx:49-54`, `194-201`; `lib/planner.ts:336-405`). It is queued through the outbox, so it works offline and shows as "Sending" (`lib/planner.ts:346-349`, `MyOrdersScreen.tsx:53-54`).
- Picking UPI records a preference only; there is no UPI intent or payment link in the flow (`SendScreen.tsx:194-201`). The only UPI pay page is the separate `/pay/` dues page (`App.tsx:165-173`; BE `StoreEndpoints.cs:56`, `64-69`).
- `ListItem.checked` exists (`lib/planner.ts:23`) and the server clears ticks on send (`lib/planner.ts:182-184`), but ListScreen has no tick UI even though its doc comment says "tick" (`ListScreen.tsx:18-21`).

### Inferences
- A customer who adds items in the store and then taps Home loses the connection to their planner list. Store cart items never go into the Monthly/Weekly list, and list items never go into a store cart.

### Gaps
- Delivery fee, minimum order, coupons and slot pickers do not exist in either flow. No code was found for them.

## 4. Order tracking, history, reorder, and shop changes/approvals

### Takeaway
Tracking is a 3-step bar (placed/packed/delivered, or cancelled), updated by polling. Signed-in customers see orders from both flows in one Orders tab. Guests have only per-shop secret links. Approval of shop substitutions works only in the planner Orders tab. Reorder exists only for planner orders. Customers cannot cancel.

### Cited Findings
- `/v1/me/orders` returns the last 30 orders where `PlacedByUserId = user`, from both list and store sources — BE `PlannerEndpoints.cs:189-196`. The client polls every 15 s while any order is placed or packed (`lib/planner.ts:198-206`).
- Store orders are saved with `ListKind = Weekly` (BE `StoreEndpoints.cs:198`). MyOrders prints `plan.{listKind}List` for every order (`MyOrdersScreen.tsx:49`), so **store orders are labelled "Weekly list"**.
- MyOrders cards cannot be tapped. They don't show every line, only changed or removed lines and the final amount (`MyOrdersScreen.tsx:41`, `90-107`), and they have no link to the store status page, no WhatsApp/call shop button and no address/slot/payment display.
- Approvals: when an order is `packed` and a line has `approval === 'pending'`, the card shows "asked for X → Y, ₹old → ₹new" with OK or Leave out (`MyOrdersScreen.tsx:29`, `69-88`). This calls `/v1/me/orders/{id}/lines/{lineId}/approve` (`lib/planner.ts:283-285`; BE `PlannerEndpoints.cs:24`, `303+`).
- Store OrderStatus page (guest link): status headline, 3-step bar, "keep this page" text, every line (struck through if removed, packed qty, shop note), an estimate or final amount, a "WhatsApp the shop" deep link, and "← {shop}" (`StoreApp.tsx:354-419`). It polls every 30 s (`StoreApp.tsx:359`). It has **no approve/decline UI**.
- Guest history: only the last 3 order chips on that shop's catalogue (`StoreApp.tsx:177-186`), kept in `store.{slug}.orders` on that device.
- Reorder: "Order again" re-sends the last **planner** order's list kind with the current list contents (not the old order's lines) to the same shop, fulfilment, payment and address. It skips `source === 'store'` orders (`PlanHomeScreen.tsx:60-79`).
- Cancel: only the shop can cancel (`/api/v1/orders/{id}/cancel` requires ShopMember, BE `Planner/OrderEndpoints.cs:19-25`). There is no customer cancel endpoint in `PlannerEndpoints.cs:18-26`.
- Delivery turns the order into a bill, so anything unpaid goes onto the customer's khata (BE `OrderEndpoints.cs:12-13`).

### Inferences
- "Order again" can send something different from what was ordered before, because it uses the current list rather than the old order's lines.

### Gaps
- There are no out-for-delivery, ETA or rider states. `OrderStatus` is only `placed | packed | delivered | cancelled` (`lib/planner.ts:16`).

## 5. Profile, language, addresses, sign-out

### Takeaway
There is no customer profile screen. The AccountMenu bottom sheet holds the name and phone, My khata, Team kharcha, "I run a shop", a language cycle button and Sign out. A ProfileScreen and `/v1/profile` API exist but are routed only inside the shop app. Addresses can be managed only inside SendScreen.

### Cited Findings
- AccountMenu: avatar initial; sheet with name, phone and role; injected actions; "Switch shop" / "Platform" when relevant; a language row that cycles English → हिंदी → ગુજરાતી; a red Sign out; and an unsynced warning (`components/AccountMenu.tsx:15-79`). Planner actions: My khata, Team kharcha, I run a shop (`PlannerApp.tsx:80-84`).
- ProfileScreen (`screens/ProfileScreen.tsx:11-44`) is routed at `/profile` only inside the Shop app (`App.tsx:559-560`), not in PlannerApp. The API supports name, preferred language, email, address, city, pincode and password (BE `Identity/Profile.cs:7-22`).
- Language: three languages (`i18n.ts:4-11`). The choice is saved only in `localStorage` `grocery-khata.lang` (`i18n.ts:66-73`, `84-93`) and is not written to the profile's `PreferredLanguage`. You change it from AccountMenu (`AccountMenu.tsx:63-71`), the store header button (`StoreApp.tsx:120-122`) or the khata link header (`KhataViews.tsx:232-234`). The language is sent once at sign-up/OTP (`AuthScreen.tsx:35-38`, `57-58`).
- Aisle names choose `a.name` (Hindi) only when the language is `hi`, otherwise English, so **Gujarati users see English aisle names** (`StoreApp.tsx:162`, `ListScreen.tsx:163`).
- Addresses: `/v1/addresses` list/add/delete (BE `Identity/Addresses.cs:33-35`). The UI is a select plus a collapsible "Add address" plus "Remove" inside SendScreen only (`SendScreen.tsx:164-189`). There is no edit and no default-address choice; the first address is used implicitly (`SendScreen.tsx:28`).

### Inferences
- A customer who changes language on one device does not get it on another, and server messages can't use it.

### Gaps
- None material.

## 6. Khata / credit view

### Takeaway
A full khata view already exists for customers: a list of shops where their phone has a khata, a confirm-with-code step, and a per-shop statement with "I have paid" claims and item-level disputes.

### Cited Findings
- Khata list `/v1/me/khata`: shop, area, balance ("you owe" or "settled"). Unconfirmed khatas need a 6-digit code from the shop (`KhataViews.tsx:247-302`; BE `Ledger/KhataViewEndpoints.cs:45-47`).
- Detail: shop and customer name, big balance, a read-only notice, a call-shop button, payment claims with status, an "I have paid" card (amount + UTR; the khata changes only when the shop confirms), open-dispute count, history, and a dispute sheet (not received / short / wrong per bill item) (`KhataViews.tsx:138-215`, `41-136`).
- The same view works through the public private link `#/k/{shop}/{customer}?t=` (`KhataViews.tsx:217-245`; BE `KhataViewEndpoints.cs:33-41`).
- There is no "pay now" UPI button in the khata detail. The UPI pay page is a separate `/pay/` route (`App.tsx:165-173`).

### Inferences
- Khata is a strength competitors lack, but it sits apart from orders: orders paid "on khata" don't link to the khata entry they create.

### Gaps
- I did not verify whether KhataHistory entries link back to the originating order.

## 7. Notifications for customers

### Takeaway
Customers get no push, SMS or WhatsApp notification when an order is packed, changed, waiting for approval or delivered. They find out by polling while the app is open. WhatsApp is used inbound (a customer sends a list) and for messages the shop sends by hand (bill, reminder, statement).

### Cited Findings
- Web Push exists only for shop owners' "order today" stock alerts (BE `Ledger/StockAlerts.cs:30`, `193-204`; FE `components/OrderToday.tsx:13-25`, shown only to `isOwner` on the shop HomeScreen `screens/HomeScreen.tsx:95`).
- `lib/orderAlerts.ts:6-8` is a shop-side new-order notification that works while the shop app is open; its comment says closed-app alerts are "a later step".
- `OrderSignals` wakes only **shop** apps waiting for new orders (BE `Planner/OrderSignals.cs:5-26`).
- Inbound WhatsApp: messages to the platform number are read into drafts (BE `Planner/WhatsAppOrders.cs:144-170`; `Planner/OrderDrafts.cs:90-93`). They appear in AiOrderScreen as "From WhatsApp" (`AiOrderScreen.tsx:221-232`).
- Outbound WhatsApp templates are shop-triggered only: `bill`, `reminder` (payment), `statement` (BE `Planner/WhatsAppShopMessages.cs:84-92`, `106`).
- The store status page offers a customer→shop `wa.me` link (`StoreApp.tsx:409-414`).

### Inferences
- The approval flow (shop substitution priced differently → customer OK) has no alert. A customer who isn't looking at the Orders tab won't know the shop is waiting.

### Gaps
- None found beyond the above. A search for `PushManager`, `webpush` and `VAPID` found only the shop-side uses.

## 8. Planner orders vs store orders (the two ordering flows)

### Takeaway
The two flows share the `Order` table and status steps but differ in almost every customer-facing detail.

### Cited Findings
| Aspect | Planner list → Send | Store cart → Checkout |
|---|---|---|
| Entry | Lists tab, must be signed in (`App.tsx:198`, `227-233`) | `#/s/{slug}`, guest OK (`App.tsx:141-148`) |
| Items | Common catalogue or free text, shop matches later (BE `PlannerEndpoints.cs` ~258-260) | Shop's own products, photos, live price/stock (`StoreApp.tsx:22-39`) |
| Brand/substitution | Per-line option and preference (`SendScreen.tsx:110-156`) | None |
| Stock | Not reserved | Reserved at checkout (BE `StoreEndpoints.cs` ~230-235) |
| Customer details | From account (BE `PlannerEndpoints.cs` ~268-269) | Typed name/phone, saved in shared `store.customer` (`StoreApp.tsx:279`) |
| Address | Saved addresses (`SendScreen.tsx:25-36`) | Textarea (`StoreApp.tsx:334-337`) |
| Payment | Cash/UPI/Khata choice (`SendScreen.tsx:194-201`) | Always cash (BE `StoreEndpoints.cs:202`) |
| Offline | Outbox, "Sending" (`lib/planner.ts:346-404`) | Online only (`StoreApp.tsx:79-92`) |
| Tracking | Orders tab, 15 s poll, approvals (`MyOrdersScreen.tsx`) | Secret link page, 30 s poll, no approvals (`StoreApp.tsx:354-419`); also in Orders tab if signed in |
| Reorder | "Order again" (`PlanHomeScreen.tsx:60-79`) | None |
| Label in Orders tab | Monthly/Weekly list | Shows as "Weekly list" (BE `StoreEndpoints.cs:198`) |

### Inferences
- A redesign should merge these into one cart per shop, fed by both "my lists" and "browse the shop".

### Gaps
- None.

## 9. Concrete UX problems seen in the code

### Takeaway
The main problems are two ordering flows, no persistent navigation inside the store, a fixed generic header title, desktop nav hidden by default, mislabelled store orders, Orders cards that can't be tapped, no profile or addresses screen, and no customer notifications.

### Cited Findings
1. **Two parallel ordering flows** with different carts, checkout fields and payment options (section 8). ListScreen links into the store (`ListScreen.tsx:90-94`), but the store cart never comes back to the list.
2. **The store has no bottom nav and no account menu**: only a "Home" pill and a language button (`StoreApp.tsx:107-125`). A signed-in customer can't reach Orders or Khata from a store page without going Home first.
3. **The planner header title is always "Home shopping"** on every screen. Screen titles such as "Orders" or "My khata" are never shown (`PlannerApp.tsx:69`).
4. **Back logic is hard-coded**: from `/ai` or `/list/...` it always returns to `/`, ignoring where the user came from (`PlannerApp.tsx:63`).
5. **Tapping a shop on Home always opens the Monthly list**, even when the customer wants to browse the shop's products (`PlanHomeScreen.tsx:129`, `132`).
6. **On desktop the nav is hidden** until the hamburger is opened (`PlannerApp.tsx:110`).
7. **Store orders are labelled "Weekly list"** in Orders (BE `StoreEndpoints.cs:198` + `MyOrdersScreen.tsx:49`).
8. **Order cards are not tappable** and show no full line list, address, slot or payment, and no contact-shop button (`MyOrdersScreen.tsx:44-108`). The store status page has these but no approvals, and the Orders tab has approvals but no lines.
9. **Customers can't cancel** an order (BE `OrderEndpoints.cs:19-25`).
10. **"Order again" uses the current list, not the past order**, and ignores store orders (`PlanHomeScreen.tsx:60-79`).
11. **No customer profile screen**. ProfileScreen exists only in the shop app (`App.tsx:559-560`). Addresses can't be reached outside SendScreen (`SendScreen.tsx:164-189`).
12. **Language is local only** (`i18n.ts:84-93`). Gujarati shows English aisle names (`StoreApp.tsx:162`, `ListScreen.tsx:163`). Language is a cycle button rather than a picker (`AccountMenu.tsx:63-71`, `StoreApp.tsx:120-122`).
13. **Store checkout ignores saved addresses** and keeps the guest's details in one device-wide key `store.customer`, shared across accounts on the same phone (`StoreApp.tsx:279`, `291`).
14. **No view of all carts**. Carts are scattered across `store.{slug}.cart` keys (`StoreApp.tsx:130`).
15. **Guest history is only 3 chips per shop** and is lost when browser storage is cleared (`StoreApp.tsx:177-186`, `261`).
16. **There is no "saved/favourite shops" list**, only one `chosenShop:{userId}` (`PlanHomeScreen.tsx:25-38`). Shop pickers are duplicated in three places with different behaviour: PlanHome (5 nearby + ConnectShop), ListScreen (ConnectShop + list of 50), and SendScreen (search + type + near).
17. **Dead or unused code**: `rememberShop` is never called (`PlanHomeScreen.tsx:41-43`), `useShopPrices` is unused (`lib/planner.ts:225-232`), and `ListItem.checked` has no UI.
18. **No pending-approval alert or badge** anywhere (no Orders tab badge in `PlannerApp.tsx:111-125`, no push; section 7).
19. **Payment "UPI" in SendScreen has no pay action**, and store checkout has no payment choice (`SendScreen.tsx:194-201`; BE `StoreEndpoints.cs:202`).
20. **Status steps are coarse** (3 steps, no "out for delivery"), and the free-text "when" field takes the place of real delivery slots (`StoreApp.tsx:338-339`, `SendScreen.tsx:190-193`).

### Inferences
- None beyond those stated.

### Gaps
- Not checked in a browser. Some issues, such as the desktop nav, should be confirmed visually.

## 10. Gap list vs a modern shopping app (Flipkart/Blinkit-style)

### Takeaway
What exists: OTP sign-in, a list-based home, per-shop photo catalogue with search and chips, a per-shop cart, guest checkout, a simple status tracker, a unified order list for signed-in users, a planner-only reorder, a full khata view, saved addresses (inside Send only), 3 languages and AI list capture. What's missing: a product-first home, global search, product detail pages, a unified cart, online payment, notifications, a profile, saved shops, and cancel/help flows.

### Cited Findings
| Capability | Today | Status |
|---|---|---|
| Home | List cards + order-again + nearby 5 shops (`PlanHomeScreen.tsx:92-143`) | Partial: no banners/offers/categories/products |
| Search | Catalogue name search (8 results, `lib/planner.ts:288-292`); per-store filter (`StoreApp.tsx:166-169`); shop search (`PlannerEndpoints.cs:121-147`) | Partial: no cross-shop product search, no suggestions or history |
| Browse | Aisle tiles (`AisleTiles.tsx`), store chips (`StoreApp.tsx:160-165`) | Exists (per shop) |
| Product detail | Card + photo gallery only (`PhotoGallery.tsx`) | Missing |
| Cart | Per-shop localStorage cart; planner lists separate | Partial: no unified or all-carts view |
| Checkout | Two forms (`StoreApp.tsx:269-350`, `SendScreen.tsx`) | Exists but inconsistent |
| Payments | Choice only in planner; store always cash; no in-flow UPI | Missing (online) |
| Order tracking | 3-step bar, polling | Basic |
| Order history | Orders tab (30 latest), guest 3 chips | Partial |
| Reorder | Planner only, uses current list | Partial |
| Cancel / help | None (shop-only cancel) | Missing |
| Profile | AccountMenu sheet; no profile screen | Missing |
| Language | 3 languages, local-only cycle | Partial |
| Notifications | None for customers | Missing |
| Khata/credit view | Full (`KhataViews.tsx`) | Exists (strength) |
| Saved shops | One chosen shop | Missing |
| Addresses | Inside SendScreen only; not in store | Partial |
| Offers | Offer/MRP strike-through on store cards (`StoreApp.tsx:213-224`) | Partial: no coupons or offer page |
| AI/voice/WhatsApp list | `AiOrderScreen.tsx`, `WhatsAppOrders.cs` | Exists (differentiator) |

### Inferences
- The redesign can keep the strong pieces (khata, AI capture, offline planner, approvals). The main structural change is one shop-centric cart and checkout plus a persistent customer shell (Home / Search / Orders / Khata / Account) that also wraps `/s/{slug}` for signed-in users.

### Gaps
- No product analytics were available to rank which gaps matter most to users.
