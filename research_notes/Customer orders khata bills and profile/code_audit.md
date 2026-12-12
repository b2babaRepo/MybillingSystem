# Customer app: past orders, khata, bills, transaction history and profile (code audit)

Paths are relative to the repo root. F = frontend/src, B = backend/src/GroceryKhata.Api. Sources are code files with line numbers (read 2026-11-21, branch feature/phase1-walking-skeleton).

## Past orders

### Takeaway
The Orders tab lists only the 30 most recent orders. There are no filters, search or paging. Order detail is detailed: lines, changes the shop made, the total, UPI pay, cancel and add items. A delivered order does create a real shop bill (order.BillId). The customer cannot open or download that bill. The only exception is a khata order, which links to the khata page.

### Cited Findings
- The list is `GET /api/v1/me/orders`: orders where `PlacedByUserId == user`, newest first, `.Take(30)`. There is no paging, date range or status filter — [B/Planner/PlannerEndpoints.cs:22, 189-194](backend/src/GroceryKhata.Api/Planner/PlannerEndpoints.cs)
- The frontend gets it through `useMyOrders` → `cachedGet('/v1/me/orders')` (offline cached) — [F/lib/planner.ts:207-211](frontend/src/lib/planner.ts)
- MyOrdersScreen shows one card per order: shop name, source ("Online" for `source==='store'`, otherwise monthly/weekly list), item count, date, status chip, progress steps, the shop's changes, and the final amount. There is no search, filter, grouping or "load more" — [F/screens/planner/MyOrdersScreen.tsx:22-86](frontend/src/screens/planner/MyOrdersScreen.tsx)
- OrderDetail shows a status hero, a review of the shop's changes (OK / Leave out per line), UPI pay while the order is open, item lines with qty × unit price and amount, the delivery fee, the total ("estimate" until it is final), fulfilment/slot/address/payment/note, Call, WhatsApp, Open shop, Cancel (only while it can still change) and Add items — [MyOrdersScreen.tsx:231-303](frontend/src/screens/planner/MyOrdersScreen.tsx)
- The "bill" link appears only for `payment==='khata' && status==='delivered'` with a confirmed khata. It opens the khata page, not a bill — [MyOrdersScreen.tsx:286-291](frontend/src/screens/planner/MyOrdersScreen.tsx)
- On delivery the shop creates a ledger bill with the order id as the bill id. It covers the non-removed lines plus a delivery charge line, with paid = FinalAmount (or 0 for khata). It sets `order.BillId` and finds or creates a Customer by order phone — [B/Planner/OrderEndpoints.cs:223-256](backend/src/GroceryKhata.Api/Planner/OrderEndpoints.cs)
- `billId` is in the frontend Order type, but nothing in the customer screens uses it — [F/lib/planner.ts:154](frontend/src/lib/planner.ts) (grep of F/screens/planner found no billId use)
- Reorder is "Order again" on Home, for the last non-cancelled order only. A store order is refilled into that shop's cart. A list order is re-sent after a confirm. There is no reorder button on OrderDetail or the order list — [F/screens/planner/PlanHomeScreen.tsx:58-80, 147](frontend/src/screens/planner/PlanHomeScreen.tsx)
- On a khata page, KhataOrders lists app orders delivered on that khata, linking to each order — [MyOrdersScreen.tsx:305-322](frontend/src/screens/planner/MyOrdersScreen.tsx)
- The data export includes all of the user's orders without the 30 limit, as JSON only — [B/Planner/CustomerExtras.cs:216, 226](backend/src/GroceryKhata.Api/Planner/CustomerExtras.cs)

### Inferences
- History older than the 30th order cannot be seen in the app, although it is still in the DB and in the export.
- A bill already exists for every delivered order (cash, UPI or khata). A "View bill" feature mainly needs an authenticated customer endpoint that fetches the bill by order.BillId. That endpoint should check `PlacedByUserId`, scope to the shop as tenant like `OpenMineAsync`, and reuse `BillLinks.Public` redaction.

### Gaps
- I did not verify whether order lines keep GST rate/HSN, or whether the delivery bill gets a BillNo/GSTIN when the shop is GST-registered.

## Udhaar / khata

### Takeaway
The customer gets a full read-only copy of each shop's khata. It has the balance, every entry with running balance, removed entries with reasons, bill items, UPI refs, cheque status, and disputes with the shop's answers. The customer can confirm the khata with a 6-digit code from the shop, dispute entries item by item, claim a payment (amount + optional UTR) and pay by UPI. There is no statement period filter, PDF or share, and no reminders view.

### Cited Findings
- `GET /api/v1/me/khata` lists every active shop where the customer's verified phone is a customer. Name and balance are blanked until the khata is confirmed — [B/Ledger/KhataViewEndpoints.cs:227-236](backend/src/GroceryKhata.Api/Ledger/KhataViewEndpoints.cs)
- Verified-phone guard: only users with `PhoneVerifiedAt` match. A password-only account gets "unverified" — [KhataViewEndpoints.cs:194-199](backend/src/GroceryKhata.Api/Ledger/KhataViewEndpoints.cs)
- Confirm: the shop makes a 6-digit code (`POST customers/{id}/phone-code`). The code is valid for 24h and stops after 5 wrong tries. The confirm endpoint is rate limited — [KhataViewEndpoints.cs:47, 51-121](backend/src/GroceryKhata.Api/Ledger/KhataViewEndpoints.cs); UI ConfirmKhata — [F/screens/khata/KhataViews.tsx:253-279](frontend/src/screens/khata/KhataViews.tsx)
- Detail `GET /me/khata/{shop}/{customer}` requires a confirmed khata. It returns the statement with `GetStatementAsync(customerId, null)`, so there is no period. It also returns the claims and the shop's UPI ID, and the shop phone is null here — [KhataViewEndpoints.cs:239-260](backend/src/GroceryKhata.Api/Ledger/KhataViewEndpoints.cs)
- Private link view `/k/{slug}/{id}?t=` needs no account. The token expires after 90 days, and the shop can reset it. It includes the shop phone — [KhataViewEndpoints.cs:123-192](backend/src/GroceryKhata.Api/Ledger/KhataViewEndpoints.cs); [KhataViews.tsx:223-251](frontend/src/screens/khata/KhataViews.tsx)
- KhataBody shows: shop, customer name, Balance, a read-only notice, Call shop, claim statuses (waiting/notReceived), UPI pay for the balance, the "I paid" card, the open-dispute count and KhataHistory — [KhataViews.tsx:172-221](frontend/src/screens/khata/KhataViews.tsx)
- KhataHistory shows entries newest first. It has a "settled" divider where the balance came back to zero, struck-through reversed entries with "removed by" and the reason, expandable bill items (qty × price), payment mode and cheque status, the UPI ref, a late-entry flag, and dispute threads with the shop's answer. Raise dispute appears on non-reversal entries without an open dispute — [F/components/KhataHistory.tsx:14-150](frontend/src/components/KhataHistory.tsx)
- DisputeSheet lets the customer tick bill items as not_received, short (with qty received) or wrong. It shows the ₹ in question and takes an optional note. A non-bill entry needs a note of 3 or more characters — [KhataViews.tsx:44-139](frontend/src/screens/khata/KhataViews.tsx); endpoints — [B/Ledger/Disputes.cs:117-120](backend/src/GroceryKhata.Api/Ledger/Disputes.cs)
- "I paid" claim: amount + optional UTR (max 30 characters). The khata changes only when the shop confirms. There are at most 3 open claims, and the endpoint uses OpenMineAsync (confirmed guard) — [KhataViews.tsx:141-170](frontend/src/screens/khata/KhataViews.tsx); [B/Ledger/Receipts.cs:134, 140, 179, 192-195](backend/src/GroceryKhata.Api/Ledger/Receipts.cs)
- On the Account screen, a khata card lists the confirmed khatas with balance and a total "you owe" — [F/screens/planner/CustomerScreens.tsx:123-124, 159-172](frontend/src/screens/planner/CustomerScreens.tsx)
- Shops can send WhatsApp payment reminders and statements to customers. These are shop-side only — [B/Planner/WhatsAppShopMessages.cs:57-58](backend/src/GroceryKhata.Api/Planner/WhatsAppShopMessages.cs)

### Inferences
- `GetStatementAsync` takes a second (period) argument that the customer endpoints pass as null. A period filter could likely reuse it. I have not confirmed its signature.
- There is no download, print or share of the statement on the customer side. There is also no due date shown at khata level, although `BillDto.DueOn` exists — [B/Ledger/LedgerModels.cs:123-124](backend/src/GroceryKhata.Api/Ledger/LedgerModels.cs)

### Gaps
- I did not check whether the customer app shows any in-app reminder or "due soon" notice. Grep did not find one in the customer screens.

## Bills

### Takeaway
Counter bills reach the customer in two ways. One is inside khata entries, which show item lines when expanded. The other is a per-bill public link (`#/b/...`) that the shop sends. There is no "My bills" list across shops. Fully paid counter bills and cash/UPI order bills never show in the customer app.

### Cited Findings
- BillLinks: the shop member makes a link with an HMAC token signed from the bill id. The anonymous view is rate limited. It redacts the balance, prescription, CustomerId and PainterId, and shows only the customer name — [B/Ledger/BillLinks.cs:14-61](backend/src/GroceryKhata.Api/Ledger/BillLinks.cs); route — [F/App.tsx:160-167](frontend/src/App.tsx)
- The BillDto has the GST fields BillNo, Gstin, BuyerGstin, BillOfSupply, PlaceOfSupply, ShopAddress and BuyerAddress, plus payments, Print settings and DueOn. These fields reach the customer through the public link DTO — [B/Ledger/LedgerModels.cs:95-125](backend/src/GroceryKhata.Api/Ledger/LedgerModels.cs)
- In the khata view, an entry's `bill.items` shows name, qty, unit price and amount only. GST details are not shown there — [F/components/KhataHistory.tsx:139-150](frontend/src/components/KhataHistory.tsx)

### Inferences
- A "My bills" list needs a cross-shop query on bills where CustomerId belongs to the user's confirmed khatas, plus order bills by PlacedByUserId. It should keep the verified/confirmed guard.

### Gaps
- I did not verify that `GetStatementAsync` includes fully paid bills (OnKhata = 0) as entries. If it does not, those bills cannot be seen anywhere.

## Transaction history

### Takeaway
There is no combined payments/credits view across shops or orders. The data is split three ways: per-shop khata statements, the order list (30 orders, payment method only, no paid status), and payment claims inside each khata.

### Cited Findings
- The only cross-shop total is the Account "you owe" sum — [CustomerScreens.tsx:124](frontend/src/screens/planner/CustomerScreens.tsx)
- Orders show only the `payment` method label. There is no paid or unpaid state and no UTR — [MyOrdersScreen.tsx:284](frontend/src/screens/planner/MyOrdersScreen.tsx)

### Inferences
- A combined view would need a new `/me/transactions` endpoint. It would loop through the confirmed khatas (OpenMineAsync per shop), merge statement entries with order bills, and order them by date. It would also need paging and shop/date filters.

### Gaps
- None beyond the bills gap above.

## Profile

### Takeaway
The backend supports viewing and editing name, email, address, city, pincode and language, plus setting a password. The customer app's Account screen does not expose a profile edit screen; that screen exists only in the shop app's menu. The phone number cannot be changed. There is no profile photo. Notification settings are push and WhatsApp order alerts. Export and delete account exist.

### Cited Findings
- ProfileDto fields are FullName, Phone, PreferredLanguage, Email, Address, City, Pincode and HasPassword. ProfileUpdate excludes Phone ("The phone is the login"). Validation: name 2-120 characters, a valid email, a 6-digit pincode, address up to 300 characters, city up to 80 — [B/Identity/Profile.cs:7-15, 82-109](backend/src/GroceryKhata.Api/Identity/Profile.cs)
- Password change needs the current password, or a verified phone if there is no password. It revokes all refresh tokens — [Profile.cs:34-61](backend/src/GroceryKhata.Api/Identity/Profile.cs)
- The language endpoint accepts en/hi/gu/hn — [Profile.cs:66-75](backend/src/GroceryKhata.Api/Identity/Profile.cs)
- ProfileScreen (GET/PUT profile, password) is routed only in the shop app (App.tsx `/profile`, from the shop AccountMenu). PlannerApp has no `/profile` route — [F/App.tsx:121, 428, 562-563](frontend/src/App.tsx); [F/screens/planner/PlannerApp.tsx:79-142](frontend/src/screens/planner/PlannerApp.tsx)
- The customer Account screen shows an initial avatar, name and phone (read-only). It has tiles for Orders, Cart, Saved and Shops, the khata card, lists, AlertSettings (push + WhatsApp) and settings rows for Addresses, Language, Data saver, Privacy, Team and Switch to shop, plus Sign out — [CustomerScreens.tsx:118-198](frontend/src/screens/planner/CustomerScreens.tsx)
- Addresses support add, edit, delete and set default, with label/text/landmark/pincode — [CustomerScreens.tsx:202-255](frontend/src/screens/planner/CustomerScreens.tsx); [B/Identity/Addresses.cs:36-40](backend/src/GroceryKhata.Api/Identity/Addresses.cs)
- Order alerts: `GET/PUT /me/order-alerts` (whatsApp) and push subscribe/unsubscribe — [B/Planner/OrderUpdates.cs:67-76](backend/src/GroceryKhata.Api/Planner/OrderUpdates.cs); UI — [CustomerScreens.tsx:81-116](frontend/src/screens/planner/CustomerScreens.tsx)
- The export JSON contains the account, addresses, lists, carts, saved shops and items, and orders (shop phone stripped). It does not contain khata statements, bills, claims or disputes — [B/Planner/CustomerExtras.cs:204-230](backend/src/GroceryKhata.Api/Planner/CustomerExtras.cs)
- Delete account is blocked if the user has an active shop membership (409). Otherwise it deletes addresses, lists, carts, saved items/shops and push devices, anonymises usage events and revokes tokens. It sets name "Deleted account", frees the phone, clears email, address, password and PhoneVerifiedAt, and sets IsActive=false. Orders stay with the shops — [CustomerExtras.cs:232-265](backend/src/GroceryKhata.Api/Planner/CustomerExtras.cs); UI — [CustomerScreens.tsx:418-458](frontend/src/screens/planner/CustomerScreens.tsx)

### Inferences
- The quickest win is to reuse ProfileScreen, or a customer-styled version of it, from the customer Account screen.
- Changing the phone number would need a new SMS-verified flow. It would affect khata matching, which is by phone, and khata confirmation, which is per shop customer.
- The khata rows at shops keep the customer's phone after account deletion. Those belong to the shops.

### Gaps
- No profile photo field exists on User (none in ProfileDto). No notification settings for khata (for example, a push when the shop adds an entry) were found.

## Security/privacy guards and tests

### Takeaway
Khata access needs a verified phone plus a per-shop confirmation code. Link tokens expire or are HMAC-signed, and wrong tokens look exactly like "not found". Test files cover these areas.

### Cited Findings
- Guards: VerifiedPhoneAsync, OpenMineAsync (confirmed + active shop), code life/tries, the link token's 90-day life, and the bill link HMAC with fixed-time compare — [KhataViewEndpoints.cs:51-55, 123-221](backend/src/GroceryKhata.Api/Ledger/KhataViewEndpoints.cs); [BillLinks.cs:31-61](backend/src/GroceryKhata.Api/Ledger/BillLinks.cs)
- These test files mention these endpoints: BillLinkTests.cs, CustomerExtrasTests.cs, KhataViewTests.cs, OrderUpdatesTests.cs, PlannerTests.cs, SecurityFixTests.cs, PlatformTests.cs and PinSessionTests.cs — [backend/tests/GroceryKhata.Api.Tests/](backend/tests/GroceryKhata.Api.Tests)

### Gaps
- I did not read the individual test cases, so exact coverage per guard is unconfirmed.
