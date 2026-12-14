# Marg restaurant, hotel and cafe: what Apna Kaarobar was missing

Marg ERP 9+ (AI+ Silver, trial) was used hands-on on 9 Dec 2026. A company called TEST SPICE GARDEN RESTAURANT was set up with the "RESTAURANT [TABLE WISE]" business type. In it a menu item was added, a KOT was sent to table T01, the table was moved to T02, the KOT went through Kitchen Pendings, and bill conversion was tried. The research behind the tax points is in [Restaurant hotel cafe operations India](Restaurant%20hotel%20cafe%20operations%20India.md).

## What Marg does for a restaurant

- **Setup.** The business type "RESTAURANT [TABLE WISE]" asks for a table label and a count. Twelve tables (T01–T12) are made as **ledger accounts**, listed next to Cash and Credit Card. The company form has a "Food Lic. No." field for the FSSAI number.
- **Home screen.** The home screen is a table grid. Each tile shows `KOTs | running amount | table`, for example `1 | 560 | T01`, and turns red while the table is open. The buttons below it are **Bill Conversion, KOT Transfer, KOT Pending and KOT Modify**.
- **KOT entry.** The KOT entry screen has these fields:
  - Table and KOT number (CA000001).
  - A Waiter field, chosen from a master list.
  - Type LOCAL.
  - Items, found with `+name`.

  Saving runs through these steps:
  1. Choose the save button.
  2. Answer "Home Delivery? No/Yes".
  3. Enter a discount.
  4. Choose **SAVE / EXIT / CONVERT BILL**.
  5. Answer the print-copies prompt.

  A KOT is stored as a sale *challan*.
- **KOT Transfer.** Transfer moves everything from one table to another. It shows `560/1` (amount and KOT count) on both sides and asks for a Yes/No before moving.
- **Bill rule.** The sale bill for a table refuses free item entry with **"Not Allowed. Only from Pending KOT!"** A bill can carry only dishes that went to the kitchen on a KOT. This is the core anti-leak rule.
- **Kitchen Pendings.** This screen lists the open KOTs: KOT, date, table, user, waiter, value and time, with Pending / Clear / Open KOT on each. **Clear** opens a remark box, but the remark is optional: an empty remark is accepted. F9 opens an audit view.
- **Item master.**
  - Tax is shown as separate SGST/CGST/IGST.
  - Prices exclude tax: ₹280 + 5% shows as F.Rate ₹294.
  - The item's tax is checked against the HSN/SAC master (a "TAX ERROR" popup), but the item still saves.
  - Negative stock can be allowed per item.
  - The Item Type list (Normal / Costly / storage temperature) has **no recipe or BOM**, so dishes don't take raw materials off stock.
- **Hotel.** A company TEST SHANTI LODGE was created with the "HOTEL & RESORTS" business type. It adds nothing for rooms:
  - The home screen has no room grid, unlike the restaurant's table grid.
  - Masters has no room master. "Floor wise Store Room" is for storing stock, not guest rooms.
  - Transactions has no booking, check-in or check-out.
  - The sale bill is the plain item bill (product, qty, M.R.P.), with no stay dates, room number or guest ID.

  So in this edition a hotel bills a room as an ordinary item. A second pass through every menu of the same company (10 Dec) found only two hotel touches: a "Room Number" field that can be shown on the sale bill (to put restaurant food on a room), and a "GST Advance Statement" under GST reports for tax on advances. Neither knows about stays, guests, housekeeping or the police register.

## Gaps, ranked

| # | Gap | Marg | Apna Kaarobar before | Now |
|---|---|---|---|---|
| 1 | **Running tables with KOTs.** The bill can carry only what went on a KOT. | Yes: table grid, KOT, transfer, pending, "only from pending KOT" | Table bookings only. No running table, no KOT. | **Built**: Running tables screen |
| 2 | **Struck-off dishes need a reason; owner sees the leaks.** | Clear-KOT remark exists but is optional | – | **Built**: a reason is required for every strike-off. The owner's day report lists each one with who did it and when, plus cancelled orders, KOT reprints and tables still open. |
| 3 | **Room GST below ₹1,000** | No room billing at all (rooms are plain items) | **Wrong**: ≤₹1,000 a night was treated as exempt. That exemption ended on 18 Jul 2022. | **Fixed**: 5% up to ₹7,500 a night, 18% above |
| 4 | **FSSAI number on every food bill** | "Food Lic. No." on the company | Only in the pharmacy profile; never printed on a bill | **Built**: a 14-digit FSSAI number in Settings → Bill print look, printed on every bill format |
| 5 | **Move or join tables** | KOT Transfer (move only) | – | **Built**: move to a free table; join two tables (guests are added, KOTs move, the joined order is closed as "Joined with T5" and kept out of the leak list) |
| 6 | **Waiter, guests and order type on each order** | Waiter master; Home Delivery Yes/No | – | **Built**: waiter, guests, and an order type of dine-in, parcel, delivery, Swiggy, Zomato or other app. The day report splits sales by order type and by waiter. |
| 7 | **Printed KOT slip for the kitchen** | Print on save | – | **Built**: an 80 mm slip with the KOT number, table, guests, waiter, dishes and kitchen notes; reprints are counted |
| 8 | **Swiggy/Zomato GST under section 9(5)** | Not seen | – | **Built**: an app order's bill carries no GST (lines keep HSN/SAC 996331) and prints "GST on this order is paid by Swiggy under section 9(5)". The app's GSTIN is optional and remembered per app. The GST month screen lists app sales by app, and the GSTR-1 file puts them in Table 14(b) (`supeco.paytx`), out of B2CS. |
| 9 | **Recipe stock (dish takes raw materials off stock)** | Not in this edition | Only paint tints use recipes | **Built**: a Recipes tab (owner only) on Running tables lists each dish's raw materials per plate. The list shows the food cost per plate and as a % of the price. Billing a dish takes its materials off stock, and cancelling the bill puts them back. Recipes are one level deep. |
| 10 | **Voluntary service charge** | Not seen | – | **Built**: off by default. The owner ticks it while settling a table: 0–20%, with the last rate remembered. It prints as "Service charge 10% (voluntary)" and is taxed at the food's rate. It is never allowed on an app order. |
| 11 | **Specified-premises flag (restaurant at 18% with ITC)** | Not seen | – | **Built**: Rooms → Restaurant GST. By default it is worked out from last financial year's rooms (any night above ₹7,500 makes this year 18%); the owner can declare 18% or 5%. At 18% every food line, and any service charge, is billed at 18%, and app orders are no longer treated as section 9(5). |
| 12 | **Separate KOT per kitchen station (bar, tandoor)** | Not seen | – | **Built**: when a KOT has dishes from several menu categories, it prints one slip per category (Tandoor, Bar…), each on its own page with "For: Tandoor" on top |
| 13 | **Second strike-off on a line lost the first reason** | – | – | **Fixed**: the reasons are kept together, joined with "; " |
| 14 | **Room service put on the guest's room** | "Room Number" on the sale bill | Extras on a stay were free text with no GST | **Built**: a "Room service" order type and a "Put on a room" choice when settling, listing the guests who are checked in. Each dish goes on the stay with its quantity, GST rate and HSN. At checkout the dishes are billed as items, so they leave stock and carry their own GST. No service charge or app orders on a room. |
| 15 | **GST on room advances** | GST Advance Statement | Advances went on the khata with no tax view | **Built**: Rooms → GST on room advances. It lists this month's advances for rooms not billed by month end, with the GST worked back from the amount at the room's rate (₹1,050 at 5% = ₹1,000 + ₹50), for GSTR-1 table 11A. |
| 16 | **Room GST by each night's price** | – | One rate from the stay's average night | **Built**: when season rates put some nights above ₹7,500 and some at or below, the room is billed on two lines, one at 5% and one at 18%. Example: ₹7,000 + ₹9,000 + ₹7,000 bills ₹14,000 at 5% and ₹9,000 at 18%, where the average (₹7,667) used to put all three nights at 18%. |
| 17 | **Housekeeping: dirty, clean, out of order** | – | – | **Built**: every room shows Clean, To clean or Out of order (with the reason). Checkout marks the room To clean. An out-of-order room can't be booked from today or checked into. Bookings for later dates are still allowed. |
| 18 | **Every occupant with ID, and the police register** | – | Only the main guest's ID | **Built**: check-in takes everyone else in the room (up to the guest count), with name, ID type and the last 4 characters of the ID. Rooms → Guest register (police) lists every person checked in between two dates, with check-in and check-out times. |
| 19 | **Move a guest to another room** | – | – | **Built**: "Move room" on a stay. A booking moves whole. A guest who is in moves from today, and the old room is marked to clean. The rate is kept, or the nights left are charged at the new room's prices. A clash or an out-of-order room is refused, and the stay notes "Moved from room 101 on 10 Dec." |
| 20 | **Night audit** | – | – | **Built**: Rooms → Night audit for any night. It shows rooms sold out of the rooms that can be sold, occupancy, room revenue, average rate (ADR), revenue per available room, guests in, arrivals, departures, no-shows, and each room's state. A guest who checked out early counts by when they really left. |
| 21 | **Form C for foreign guests** | – | Only a 24-hour reminder | **Built**: a "Copy Form C details" button on a foreign guest's stay. It copies what the app knows, with blanks for passport, visa and travel details (not kept here), to paste into indianfrro.gov.in. |
| 22 | **Swiggy/Zomato payout matching** | – | – | **Built**: Running tables → App payouts. Each payout entered (app, order dates, amount in bank, contract commission %, UTR) is checked against those orders' sales less the commission, 18% GST on it and 0.1% TDS (194-O). A short payment shows in red. App orders not yet covered by a payout show as money still to come. |
| 23 | **Kitchen stock count** | – | – | **Built**: Running tables → Kitchen count lists each recipe raw material with the books' stock and what today's dishes used. The cook enters what is really left, and the gap shows at cost as wastage or theft. It is saved as a stocktake. |
| 24 | **Service charge kept apart** | – | Counted as "1 pc" in the bill's quantity total | **Built**: the day report shows the service charge (and room service put on rooms) apart from food sales; the printed bill leaves it out of the quantity total. |
| 25 | **Payout file import** | – | – | **Built**: App payouts → Import payout file. The payout statement CSV from the Swiggy or Zomato partner app is read by its column names: per-order files (order date, net payout, UTR) and per-payout files (period, amount credited). Rows are grouped by UTR and shown before saving. A payout already noted is skipped, and a payout with no app orders on its dates is flagged. |
| 26 | **Room move history** | – | – | **Built**: each move is kept (`stay_moves`), so the night audit for a past night shows the room the guest slept in then. |
| 27 | **Form C from a passport photo** | – | – | **Built**: "Read passport photo" on a foreign guest's stay. Claude reads the passport (and an Indian visa in the photo) into Form C's fields, and they fill the Form C text to copy. Nothing is stored: not the photo, not the details. It needs the user's AI consent and photo reading switched on. |

Already in Apna Kaarobar and better than Marg for lodges: the room board, double-booking guard, season rates, iCal sync with OTAs, guest ID, the Form C flag for foreign guests, advances, OTA commission booked as an expense, and one checkout bill with SAC 996311.

## Built and tested

The backend lives in the new file `Ledger/TableOrders.cs`. Its endpoints are under `/api/v1/table-orders`:

| Endpoint | What it does |
|---|---|
| `GET` | Lists open orders |
| `POST` | Opens an order |
| `/day` | The owner's day report |
| `/{id}/kot` | Sends a KOT |
| `/{id}/kots/{kotId}/reprint` | Reprints a KOT |
| `/{id}/lines/{lineId}/void` | Strikes a dish off |
| `/{id}/move` | Moves or joins a table |
| `/{id}/settle` | Makes the bill |
| `/{id}/cancel` | Cancels the order |

The rules:
- A dine-in table can have only one open order.
- Helpers always get the menu price.
- Only the owner can cancel an order that has food on it, and must give a reason.
- The bill is built only from live KOT lines and carries the table as its counter.

The migrations are `TableOrdersAndKots` (with row-level security) and `PrintFssaiNo`.

The frontend has a new screen `RunningTablesScreen.tsx` at `#/running-tables`, with a Home tile for restaurant shops ("Running tables and KOT"). The FSSAI field is in the bill print look settings and prints on simple, bill-book and Tally formats. Text is in English, Hindi and Gujarati.

**Hotel round (10 Dec):** the migration `HotelRooms` adds:
- room housekeeping state and note;
- the stay's check-out time;
- the dish, quantity, GST and HSN on stay extras, and the restaurant order each came from;
- the table `stay_guests`, with row-level security;
- the shop's `restaurant_premises` setting.

New endpoints:
- `POST /rooms/{id}/housekeeping`;
- `GET /stays/register` and `GET /stays/advances`;
- `GET/PUT /table-orders/premises`;
- `stayId` on `/table-orders/{id}/settle`.

The final round added:
- the migration `AppPayouts` (the table `app_payouts`, with row-level security);
- the endpoints `POST /stays/{id}/move`, `GET /stays/night-audit`, `GET/POST /table-orders/app-payouts` (and `/{id}/remove`) and `GET /dish-recipes/kitchen-count`;
- `serviceCharge` and `roomService` on the day report.

`HotelTests.cs` now has 8 tests: three more cover the room move with the night audit (an early leaver is not counted), payout matching, and the kitchen count with service charge in the day report. Earlier, `HotelTests.cs` had 5 tests. They cover room service on the room with the register, out of order and clean, the 5%/18% night split, GST on an advance, and food at 18% in specified premises. The hotel, table and shop-day tests passed: 73/73. Frontend: tsc clean, vitest 316/316, no new lint warnings.

**Tests:** 6 backend tests in `TableOrderTests.cs`. They cover the table flow, joins, strike-offs, app orders under 9(5) with Table 14(b), recipe stock out and back on cancel, and the service-charge limits. The room GST test was updated to expect ₹900 → 5%. The full backend suite passed: 805/805, before the recipe and service-charge work. Frontend: tsc clean, vitest 316/316, no new lint warnings.

The second round added the migrations `BillEcoOperator` (`eco_operator` and `eco_gstin` on bills) and `DishRecipes` (the table `dish_recipe_lines`, with row-level security), and the endpoint `GET/PUT /api/v1/dish-recipes`.

**Browser check.** Three test shops were made on localhost:
- **Test Spice Garden (restaurant).** T1 and T5 were opened; KOT 5 was sent and its slip printed; a naan was struck off with a reason; T1 was joined into T5; the table was billed by UPI. The bill was ₹1,510, with dishes merged and the struck-off items left out, counter T5, and FSSAI printed. The day report showed ₹1,910 in sales, ₹150 struck off with both reasons, and the split by order type and waiter.
- **Test Brew Cafe (restaurant type).** C1 and a parcel order were running.
- **Test Shanti Lodge.** Rooms at ₹900, ₹1,800 and ₹8,500. Room 102 was booked for 2 nights. The guest was checked in with a made-up ID (only "ending 0001" is kept), ₹150 of laundry was added, and the guest checked out on a ₹3,750 UPI bill.
- **Second round, Test Spice Garden:**
  - A Swiggy order for Paneer Butter Masala was billed at ₹280 with no GST and the 9(5) line printed.
  - A recipe was saved for Paneer Butter Masala: 0.12 kg paneer and 0.025 kg butter, cost ₹56.20 (20% of the price).
  - T7 was billed for 2 plates with a 10% service charge: ₹560 + ₹56 = ₹616. Stock then showed paneer 5 → 4.76 kg and butter 2 → 1.95 kg.
- **Hotel round, Test Shanti Lodge:**
  - Room 201 was marked out of order ("AC repair") from the board.
  - Room 102 was booked for 2 guests and checked in with a second occupant (Voter ID …4567).
  - A room-service order for Masala Chai, ₹60, was put on room 102; the stay showed "Room service: Masala Chai" and a total of ₹1,860.
  - Checkout billed ₹1,860, and room 102 turned to "To clean".
  - The guest register listed both people with check-in and check-out times.
- **Final round:**
  - Test Shanti Lodge: a foreign guest in room 101 copied the Form C details, then moved to 102 with the new rate (₹3,600, "Moved from room 101 on 10 Dec.").
  - The night audit then showed 1 of 2 sellable rooms sold (50%), with 201 out of order. Before the fix it showed 3 of 2 sold (150%), because guests who checked out early were still counted; the fix was made and checked here.
  - Test Spice Garden: a Swiggy payout of ₹500 for 2 orders (₹680) at 20% showed ₹518.84 due and ₹18.84 short.
  - A kitchen count of 4.6 kg paneer against 4.76 kg on the books showed ₹57.60 short and was saved.
  - The 9 Dec day report showed the ₹56 service charge apart from ₹2,750 of sales.

**Last round:** the migration `StayMoves` (the table `stay_moves`, with row-level security), and the endpoints `POST /table-orders/app-payouts/csv` and `POST /stays/{id}/passport-photo`. Five more tests in `HotelTests.cs` (13 in all) cover the past night after a move, reading both statement styles, preview then save once, the passport parse bounds, and the passport endpoint's foreigner and consent checks. In the browser, a test Swiggy statement with 2 order rows imported as one ₹1,280.50 payout under its UTR. Its dates had no orders, which showed the new "No app orders billed on these dates" flag, and it was then removed. Reading a passport needs the AI key, which is off on localhost, so the live read wasn't tried.

## Next to build

Nothing left from the Marg comparison. Possible later work: a channel manager link for OTA rates (beyond iCal), and banquet halls with packages.
