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

  So in this edition a hotel bills a room as an ordinary item.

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
| 11 | **Specified-premises flag (restaurant at 18% with ITC)** | Not seen | – | Not built. Needed only by hotels whose rooms went above ₹7,500 a night last year. |
| 12 | **Separate KOT per kitchen station (bar, tandoor)** | Not seen | – | **Built**: when a KOT has dishes from several menu categories, it prints one slip per category (Tandoor, Bar…), each on its own page with "For: Tandoor" on top |
| 13 | **Second strike-off on a line lost the first reason** | – | – | **Fixed**: the reasons are kept together, joined with "; " |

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

## Next to build

1. **Swiggy/Zomato payout matching:** commission (16–30%) and TCS taken by the app, against what reached the bank.
2. **Kitchen stock count at day end:** expected stock (from recipes) against counted stock, to show wastage and theft.
3. **The specified-premises setting** for hotels with a restaurant.
4. **Service charge on the bill:** count it apart in the day report and leave it out of the item quantity total. Today the bill's quantity total counts it as "1 pc".
