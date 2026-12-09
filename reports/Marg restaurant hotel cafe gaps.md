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
- **Hotel.** A "HOTEL & RESORTS" business type exists. It was not set up in this session (the trial allows 7 days). The research report covers how room billing works.

## Gaps, ranked

| # | Gap | Marg | Apna Kaarobar before | Now |
|---|---|---|---|---|
| 1 | **Running tables with KOTs.** The bill can carry only what went on a KOT. | Yes: table grid, KOT, transfer, pending, "only from pending KOT" | Table bookings only. No running table, no KOT. | **Built**: Running tables screen |
| 2 | **Struck-off dishes need a reason; owner sees the leaks.** | Clear-KOT remark exists but is optional | – | **Built**: a reason is required for every strike-off. The owner's day report lists each one with who did it and when, plus cancelled orders, KOT reprints and tables still open. |
| 3 | **Room GST below ₹1,000** | (hotel not tried) | **Wrong**: ≤₹1,000 a night was treated as exempt. That exemption ended on 18 Jul 2022. | **Fixed**: 5% up to ₹7,500 a night, 18% above |
| 4 | **FSSAI number on every food bill** | "Food Lic. No." on the company | Only in the pharmacy profile; never printed on a bill | **Built**: a 14-digit FSSAI number in Settings → Bill print look, printed on every bill format |
| 5 | **Move or join tables** | KOT Transfer (move only) | – | **Built**: move to a free table; join two tables (guests are added, KOTs move, the joined order is closed as "Joined with T5" and kept out of the leak list) |
| 6 | **Waiter, guests and order type on each order** | Waiter master; Home Delivery Yes/No | – | **Built**: waiter, guests, and an order type of dine-in, parcel, delivery, Swiggy, Zomato or other app. The day report splits sales by order type and by waiter. |
| 7 | **Printed KOT slip for the kitchen** | Print on save | – | **Built**: an 80 mm slip with the KOT number, table, guests, waiter, dishes and kitchen notes; reprints are counted |
| 8 | **Swiggy/Zomato GST under section 9(5)** | Not seen | – | **Partly**: app orders are tagged and shown apart, with a note on screen. The bill still carries the menu's GST. Billing these orders without GST and reporting them in GSTR-1 Table 14(b) is left for later. |
| 9 | **Recipe stock (dish takes raw materials off stock)** | Not in this edition | Only paint tints use recipes | Not built. Next big gap. |
| 10 | **Voluntary service charge** | Not seen | – | Not built. It must stay optional and removable on the bill (Delhi HC, March 2025). |
| 11 | **Specified-premises flag (restaurant at 18% with ITC)** | Not seen | – | Not built. Needed only by hotels whose rooms went above ₹7,500 a night last year. |
| 12 | **Separate KOT per kitchen station (bar, tandoor)** | Not seen | – | Not built |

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

**Tests:** 3 new backend tests in `TableOrderTests.cs`. The room GST test was updated to expect ₹900 → 5%.

**Browser check.** Three test shops were made on localhost:
- **Test Spice Garden (restaurant).** T1 and T5 were opened; KOT 5 was sent and its slip printed; a naan was struck off with a reason; T1 was joined into T5; the table was billed by UPI. The bill was ₹1,510, with dishes merged and the struck-off items left out, counter T5, and FSSAI printed. The day report showed ₹1,910 in sales, ₹150 struck off with both reasons, and the split by order type and waiter.
- **Test Brew Cafe (restaurant type).** C1 and a parcel order were running.
- **Test Shanti Lodge.** Rooms at ₹900, ₹1,800 and ₹8,500.

## Next to build

1. **Swiggy/Zomato under section 9(5).** Settle these orders without GST, list them apart for GSTR-1 Table 14(b) and GSTR-3B 3.1.1(ii), and match the payout (commission 16–30%).
2. **Recipe stock for dishes.** A dish takes its raw materials off stock when billed. Show the gap between expected and actual stock at day end.
3. **A voluntary service charge,** off by default and removable on the bill.
4. **Kitchen stations:** one KOT per station (bar, tandoor, kitchen).
5. **The specified-premises setting** for hotels with a restaurant.
