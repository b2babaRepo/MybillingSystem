# How well Grocery Khata fits a beauty parlour / salon today

All sources are files in the repo, given as repo-relative paths (root: C:/Users/Ravi Mishra/source/repos/Grocery_app). Backend root: backend/src/GroceryKhata.Api.

## How sign-up chooses a shop type, and what the 'beauty' type gets today

### Takeaway
`Beauty` is already a first-class `ShopType`, chosen from the same dropdown as every other trade at sign-up. Today it only changes the starter item list (9 items) and the label. It has no salon-specific screen, Home link or bill panel.

### Cited Findings
- `ShopType` enum includes `Beauty` with the doc comment "Salon and beauty parlour: services and products". The enum comment says the type "only changes defaults (units, starter items, bill buttons)". — [backend/src/GroceryKhata.Api/Shops/Shop.cs lines 91-117]
- A shop has one main `Type` plus `ExtraTypes` (string[]), so a shop can be, for example, kirana plus beauty. — [Shops/Shop.cs lines 49-50, 75-76]; frontend `shopTypes()` merges the two — [frontend/src/lib/reports.ts line 74]
- `SignUpRequest` takes an optional `Type`; `AuthService` sets `Type = request.Type ?? ShopType.Kirana`. — [Identity/AuthModels.cs line 7]; [Identity/AuthService.cs line 50]
- The frontend sign-up form (AuthScreen) has one `<select>` built from `SHOP_TYPES`, defaulting to 'kirana'. There is no separate path or landing page per trade. — [frontend/src/screens/AuthScreen.tsx lines 13, 93-95]
- `SHOP_TYPES` and `STARTER_TYPES` both include 'beauty'. — [frontend/src/lib/reports.ts lines 65-68]
- The agent-assisted sign-up screen has a shorter, hard-coded list (`kirana, building_materials, paint, hardware, other`) that leaves out beauty, so agents cannot register a salon. — [frontend/src/screens/AgentShops.tsx line 15]
- Beauty starter items: Haircut, Hair colour, Threading, Facial, Manicure, Pedicure, Bridal makeup (all category "Services", `Unit.Piece`, GST 5%, SAC 999721/999722/999729), and Shampoo and Face cream ("Products", Piece, GST null, HSN 3305/3304). — [Catalogue/StarterItems.cs lines 76-87]
- Starter items feed the master item list and the "pick items" import. — [Catalogue/MasterItems.cs line 156]; [Catalogue/ProductEndpoints.cs line 138]
- i18n labels: en "Beauty parlour / salon", hi "ब्यूटी पार्लर / सैलून". — [frontend/src/i18n/en.ts line 530]; [frontend/src/i18n/hi.ts line 532]
- HomeScreen adds trade links only for lodge (/rooms), restaurant (/tables), banquet (/bookings), woodwork (/jobs), `COMMISSION_TYPES` (/painters) and `isTrade` (/rates). Nothing is keyed on 'beauty'. — [frontend/src/screens/HomeScreen.tsx lines 98-128]
- Tests already sign up a "beauty" trade shop. — [backend/tests/GroceryKhata.Api.Tests/ShopDayTests.cs lines 18, 135]

### Inferences
- In practice, a salon today is a generic billing and khata shop with a service price list.

### Gaps
- I did not read the i18n line 463/465 long entries in full. They mention beauty, probably in a sign-up or help sentence.

## Which existing modules a salon could reuse

### Takeaway
Billing, khata, UPI, WhatsApp reminders, expenses, staff PINs and the online store work as they are. Table bookings, hall bookings, painter commission and jobs are good code patterns, but none fits a salon without changes.

### Cited Findings
- Staff/helpers: shops add members with `ShopRole.Staff` and a 4-6 digit PIN. Sign-in accepts a PIN in place of the password. — [Shops/StaffEndpoints.cs lines 11-64]; [Shops/ShopPeople.cs line 24]; [Identity/Pins.cs line 6]; [Identity/AuthService.cs line 100]. Frontend: StaffScreen.tsx and TeamScreen.tsx — [frontend/src/screens/]
- UPI ID and WhatsApp reminder template are stored on the shop, with {name},{amount},{shop},{upi} filled in. — [Shops/Shop.cs lines 37-44]
- Expenses/kharcha: Ledger/Expenses.cs, ExpensesScreen.tsx, KharchaRow on Home. — [Ledger/Expenses.cs]; [frontend/src/screens/HomeScreen.tsx line 78]
- Online store at /s/{slug}. — [Shops/Shop.cs line 29]; [frontend/src/App.tsx line 70]
- Table bookings: `TableBooking` has Date, `TimeOnly Time`, People, CustomerId/Name/Phone, Occasion, a free-text `Table`, Note, Status and Deposit. There is no duration and no staff link. A day list is ordered by time. — [Ledger/TableBookings.cs lines 13-46, 100-103]
- Hall bookings: `Booking` uses a coarse `BookingSlot` (Morning, Evening, FullDay) with an `Overlaps` clash check, a deposit, a hold status, and it creates a Job for the order. — [Ledger/Bookings.cs lines 37, 71-76, 141, 199-206]
- Painter commission: a `Painter` entity (Name, Phone, `CommissionPercent` 0-50) and `Bill.PainterId`, which applies to the whole bill. A monthly report computes the bill total times the percent. — [Ledger/Trades.cs lines 41-49, 297, 314-328]; [Ledger/LedgerEntities.cs lines 139-140]; [Ledger/LedgerService.cs lines 311-335]
- `COMMISSION_TYPES` = paint, electrical, woodwork only. — [frontend/src/lib/reports.ts line 71]
- Jobs: `Job` (Number, Customer, Title, Status, Price, EstimatedCost, DueOn, Note, BillId, DeliveredAt) with `JobEntry` kinds Material/Labour/Other/Advance, which can link to a ProductId/Quantity and an Expense. — [Ledger/Jobs.cs lines 16-90]
- Bill lines snapshot `GstRate`/`HsnCode` per line, and sales write `StockMovement` rows per product. — [Ledger/LedgerService.cs lines 277, 381-384]

### Inferences
- Bridal packages map well onto Jobs: an advance, a due date, a final bill, and material entries for products used.
- Stylist commission could follow the Painter pattern, but it has to be per line or per service, not per bill (see the next section).
- Appointments could be cloned from TableBooking by adding a staff member (MembershipId), a duration or end time, and a clash check modelled on Bookings.Overlaps.

### Gaps
- I did not check whether a staff PIN login is scoped per user in the audit trail on bills (CreatedByUserId exists on Challan; not checked on Bill).

## What is missing for salons

### Takeaway
There are no appointments by stylist and time, no service duration, no per-service stylist commission, no product consumption per service, no memberships or prepaid packages, no service history or notes view, and no salon-specific sign-up or landing page.

### Cited Findings
- `Unit` enum has no "service", "session" or "minute" unit (Piece, Kg, G, Litre, Ml, Packet, Bag, Tonne, Brass, Cft, Metre, Pair, Dozen, Box, Jar, SqFt, RunningFt). — [Catalogue/Product.cs lines 70-94]
- Product has `Stock` and stock movements, but I found no `IsService` or "don't track stock" flag in Product.cs. — [Catalogue/Product.cs lines 55-59, 100-150]
- Commission is attached at bill level (`Bill.PainterId`), not per line. Two stylists on one bill cannot each be credited. — [Ledger/LedgerEntities.cs line 140]
- Booking entities have no staff/resource link and no duration (TableBooking: Time only; Booking: 3 coarse slots). — [Ledger/TableBookings.cs]; [Ledger/Bookings.cs lines 71-76]
- Sign-up is a single generic form. AgentShops omits beauty. — [frontend/src/screens/AuthScreen.tsx]; [frontend/src/screens/AgentShops.tsx line 15]
- No code mentions membership, package, prepaid or wallet in the beauty context. A repo grep for beauty/salon/parlour hits only the files listed above.

### Inferences
- Minimum salon build: (1) an Appointment entity (date, start time, duration, stylist membership id, services, customer, status, deposit) with a per-stylist clash check; (2) `Duration` on service products; (3) `StaffId` per bill line plus a commission percent per staff member or per service; (4) a recipe or consumption list per service that writes StockMovements (or reuse JobEntry Material); (5) a prepaid package or membership balance, possibly modelled as customer advance credit in the khata; (6) a customer history view filtered to service lines, plus notes (for example hair colour shade); (7) a Home link and screen gated on `types.includes('beauty')`, a beauty sign-up landing or preset type, and beauty added to AgentShops.
- Customer birthday or anniversary reminders could reuse the PartyOccasion idea from TableBookings.

### Gaps
- I did not verify whether the khata already supports customer advance or credit balances that could hold prepaid packages.

## Risks

### Takeaway
The main risks are services modelled as stocked "piece" items, the GST defaults, and the agent sign-up list leaving out beauty.

### Cited Findings
- Services use `Unit.Piece`, and sales write StockMovement rows per product, so service "stock" may go negative or show as low stock (HomeScreen counts `isLow`). — [Catalogue/StarterItems.cs lines 78-84]; [Ledger/LedgerService.cs line 381]; [frontend/src/screens/HomeScreen.tsx line 45]
- Services default to GST 5% (SAC 9997xx), and products are left null for the shop to set. Rates are snapshotted per line, so a wrong default stays on old bills. Composition shops issue bills of supply. — [Catalogue/StarterItems.cs lines 76-87]; [Ledger/LedgerService.cs lines 277, 336-341]; [Shops/Shop.cs line 73]
- The starter-items file notes that "A CA should check" rates. — [Catalogue/StarterItems.cs line 51]

### Inferences
- The 5% rate on salon services assumes the post-22-Sep-2025 rate without ITC. A CA should confirm it. Products such as shampoo are probably 18%, and leaving them null risks bills with no tax.
- Bill-level commission would under- or over-pay when several stylists serve one customer.

### Gaps
- I did not confirm how low-stock alerts treat items whose stock was never set (they start at 0).
