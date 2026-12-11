# Marg pharmacy, checked by hand against our app

Checked on 7 Dec 2026 in the Marg ERP AI+ trial, company "oWN BUSINES SYSTEM" (set up as a pharmacy), item Paracip 500 (pack of 10). Nothing was saved in Marg: each bill was left with "Exit without save". Our side was checked in the app's test shop and in its code.

## Marg's data for Paracip 500

| Batch | Stock | MRP | Sale rate | Expiry | Flag |
|---|---|---|---|---|---|
| PC01 | 5 strips + 5 tablets | ₹35 | ₹32 | 3/27 | NE (near expiry) |
| PC02 | 3 strips + 4 tablets | ₹38 | ₹34 | 12/28 | NR |

Total 89 tablets. GST 12%, packing "10's".

## Side by side

| What | Marg | Our app | Gap |
|---|---|---|---|
| Patient and doctor on the bill | Patient (F2) and doctor (F1) with reg. no. in the header of every retail bill; optional | Asked only when the bill has a Schedule H, H1 or X item (doctor, reg. no., patient, address, date) | Small: ours asks only when the law needs it |
| Strip and tablet entry | Two columns, STRI and TAB | One qty box; "2+4" means 2 strips and 4 tablets | None in function; Marg's two columns are clearer for staff |
| Stock shown as strips:tablets | "8:9 STR" in stock lists | Shown as a decimal of strips (8.9) | Small: show "8:9" style in our stock lists |
| Batch on sale | Batch list sorted by expiry, but the cursor starts on the newer batch (PC02) | Takes the batch expiring first by itself; F8 list to choose another | Ours is safer |
| Near-expiry warning | Pop-up "Near expiry, expires Mar 2027" the moment the batch is picked; NE/NR flag in lists | Days left shown in red under 90 days in the batch list; no pop-up | **Gap**: add a near-expiry warning when a near-expiry batch goes on the bill |
| GST split on the bill | MRP includes GST: 4 tablets ₹14.00 = ₹12.50 + CGST ₹0.75 + SGST ₹0.75, shown live | Same maths; split shown on the printed bill | None |
| Item details while picking | Purchase rate, cost, margin %, MRP, rate, tax, scheme, company, salt, HSN, rack, supplier, last bill no. and date, days in stock | Salt, HSN, rack under the item; margin not shown on the counter | **Gap**: margin and last purchase (supplier, bill, rate) when picking |
| Past purchase rates | F6 lists every purchase of the item: supplier, bill, date, qty, MRP, rate | Not found | **Gap**: past purchase rates for an item |
| Line margin at the counter | Status bar shows the margin % of the line | Not shown | **Gap** (owner-only view) |
| Switch bill type | SALE, PURC, SR, PR keys on the bill toolbar | Sale, Purchase, Sale return, Purchase return tabs (Alt+Shift+1..4) | None |
| Expiry and breakage return from customer | "BRK/EXP return entry" with patient, doctor, batch, remark per line | Sale return with reason; expired and damaged kept apart | Small: Marg has a remark on each line, ours has one reason for the note |
| Reorder | By company (manufacturer), with dump days, expiry cut-off, GP %, and a sales multiplier | Reorder by min, max and days of cover; by supplier | Small: add company filter and a sales multiplier |
| Hold, prescription, loyalty | HOLD, PRES (pending prescriptions), EARN (points) on the bill toolbar | Park bill, refills list, points | None |

## What to build, in order

1. Near-expiry warning when a batch with under 90 days goes on the bill (and refuse an expired one, as now).
2. On picking an item: last purchase (supplier, bill, date, rate) and margin %, for the owner.
3. Past purchase rates list for an item (Marg's F6).
4. Stock shown as strips:tablets ("8:9") in stock lists and the batch list.
5. Reorder: filter by company and a "sales × N" multiplier.

Not checked in Marg (it stopped taking clicks, or the screen needs data entry that would be saved): purchase entry, Schedule H prompts on a Schedule H item, reports menus.
