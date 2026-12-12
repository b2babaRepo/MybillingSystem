# Company claims build plan (Diversey and other principals)

Goal: a distributor who works for many companies (Diversey, company B, company C…) manages all their sales
claims and schemes in one app. Each company's claim uses only that company's items and bills, and each
company's money stays on that company's own account.

Background: [Diversey dealer sales portal.md](Diversey%20dealer%20sales%20portal.md).

**Status (4 Dec 2026): all 8 steps built and tested.** Not committed yet. See "What was built" at the end.

---

## Words used in this plan

| Word | Meaning |
|---|---|
| **Company** | A brand owner the shop buys from and claims from (Diversey). In the app this is an existing **Supplier**, marked "gives claims". |
| **DP** | Distributor price: what the shop pays the company per unit. |
| **List price (ECP)** | The company's price for end customers. |
| **Margin %** | What the company guarantees the distributor (Diversey: 8%). |
| **Claim** | Money the company owes the shop for one period (usually a month), worked out from bills. |

---

## What we reuse (already in the app)

| Piece | File | Used for |
|---|---|---|
| Supplier + supplier khata (`SupplierEntry`, credit notes) | `Ledger/Suppliers.cs` | The company and its account; the claim credit is posted here. |
| Supplier's item code, preferred supplier | `Ledger/SupplierItems.cs` | Company item code (e.g. HHTLEA1) and which company an item belongs to. |
| Brand schemes (purchase target → rebate %) | `Ledger/BrandSchemes.cs`, `components/BrandSchemes.tsx` | Kept as it is. Later it moves to the real item → company link instead of searching names. |
| Warranty claims on companies (raise → credit / reject, ageing 0–30/31–60/60+) | `Ledger/WarrantyClaims.cs`, `screens/ClaimsScreen.tsx` | The same pattern for settlement, ageing and "loss" on short payment. |
| Status steps with dates | `Ledger/Subsidies.cs` | The pattern for the approval steps. |
| Bill lines: item, qty, unit price, list price, cost, GST, HSN | `BillLine` in `Ledger/LedgerEntities.cs` | Source data for every claim line. No extra typing at billing. |
| CSV/Excel export | `Ledger/GstExport.cs`, `Ledger/MallFeed.cs` | The export in each company's portal format. |

Billing, stock, GST and the customer khata are **not changed**. Claims are read from bills after billing.

---

## Step 1 — Mark a supplier as a claim company *(small)*

- Add `Supplier.GivesClaims` (bool), `Supplier.ClaimSteps` (text list, e.g. `TM, ASM, RSM, Finance`;
  empty = just Raised → Received), and `Supplier.ClaimPeriod` (`month` / `quarter`).
- Supplier form: a "Gives claims / schemes" switch and an approval-steps box.
- **Done when:** the owner can mark Diversey as a claim company with its 4 approval steps.

## Step 2 — Claim prices per item per company *(small–medium)*

- Extend `SupplierItem` (already one row per item + supplier) with:
  `Dp`, `ListPrice` (ECP), `MarginPercent` (null = use the company default), `ClaimFrom` / `ClaimTo` dates.
- Add `Supplier.DefaultMarginPercent`.
- An item belongs to a claim company through its **preferred** `SupplierItem` row for that company.
  This also gives the company's item code for exports.
- Bulk entry: **import from Excel/CSV** (company item code, DP, list price, margin), because companies send
  price lists as sheets. Show a preview before saving.
- **Done when:** Diversey's price list can be loaded once, and each item shows its DP, list price and code.

## Step 3 — Claim rules (scheme types) per company *(medium)*

A new `ClaimRule` table, one or more per company, each with a date range:

| Type | Formula per bill line | Example |
|---|---|---|
| `price_difference` (Diversey) | `(DP − Rate × (1 − m)) × Qty`, only when Rate < list price | Hotel price support |
| `flat_percent_on_sales` | `Rate × Qty × p%` | 3% on all sales of the brand |
| `per_unit` | `Qty × ₹x` | ₹20 per case sold |
| `free_goods` | `floor(Qty / buy) × free` units, valued at DP | Buy 10 get 1 |
| *(existing)* purchase target | Stays in Brand Schemes | Buy ₹5 lakh in a quarter, get 2% |

- Optional filter on a rule: only some items, or only some customer types (e.g. hotels, hospitals).
- All amounts are worked out **before GST**, as the Diversey sheet does.
- **Done when:** Diversey has one `price_difference` rule at 8%, and the formula reproduces the portal's
  October numbers exactly (unit test with the 4 checked lines, e.g. DP 2575, Rate 1889.28, Qty 2.5 → 2092.16).

## Step 4 — Claim statement per company per period *(medium — the main piece)*

- A new `CompanyClaim` table: company, period from/to, number (`CL/2026-27/0001` per company), the company's
  ref no. (e.g. `JE/CLAIM/…/OCT/2026`), status, step dates, claimed amount, approved amount, received amount,
  credit note no., note.
- A `CompanyClaimLine` table with a **frozen copy** of each line at the time the claim is made: bill no./date,
  customer, item, company item code, rate, list price, difference, qty, DP, margin %, margin amount, claim amount.
  (Frozen, so a later price change doesn't rewrite a raised claim.)
- **Build statement:** pick a company and a month → the app gathers bill lines in that month (bills not
  cancelled, minus returned qty from credit notes) whose item belongs to that company, and applies its rules.
  **Lines of other companies are never included**, even on the same bill.
- Lines already in an earlier claim are skipped, so nothing is claimed twice.
- Screen shows the same columns as the Diversey portal grid, with totals.
- **Done when:** a mixed bill (Diversey + company B items) shows up split across the two companies'
  statements, and building October twice doesn't double the lines.

## Step 5 — Export for the company portal *(small)*

- Two exports per claim:
  1. **Secondary sales** (to copy into the portal's Distributor Sales): party, invoice no./date, company
     item code, qty, rate, discount, GST rate, HSN, line total, bill total.
  2. **Claim sheet**: the claim lines with the claim columns.
- CSV that opens in Excel, with the same safe quoting as `MallFeed.cs`.
- Later: a saved column layout per company, if other portals need a different order.
- **Done when:** the October export lines up column-for-column with the portal's claim item grid.

## Step 6 — Status, money and the company account *(medium)*

- Status: Draft → Raised → each company step (TM, ASM…) → Approved → **Received** / Part received / Rejected.
  Each step keeps its date and who marked it.
- **Received:** enter the amount and the credit note no. → post a **credit** on that company's `SupplierEntry`
  khata (lowers what the shop owes that company). The difference between approved and received is shown as a
  **short payment**, like the warranty claims "loss".
- Ageing of open claims by company (0–30 / 31–60 / 60+ days), as `ClaimsScreen` already does for warranty.
- **Done when:** marking the Diversey claim received lowers only Diversey's balance and shows any short payment.

## Step 7 — Bill-time help and the dashboard *(small–medium)*

- **On the bill:** when a line from a claim company is sold below its list price, show a small hint:
  "Claim ₹836.86/unit from Diversey · your margin after claim ₹151". Nothing is printed on the customer's bill.
- **Invoice match check:** on a claim, tick each bill as "entered in portal", with an optional portal amount.
  The app flags any mismatch (the portal's *invoice amount not matching* check, done before the company does it).
- **Claims dashboard (all companies):** per company, this month's claim, raised, approved, received, pending,
  oldest open claim, and profit after claims.
- **Done when:** the owner sees every company's pending claim money on one screen.

## Step 8 — Tests, languages, release

- Backend tests: formula (all 4 rule types), the split of a mixed bill, no double claim, credit notes reduce
  the claim, the received amount posts to the right supplier, and one shop can't see another shop's claims.
- Frontend: Hindi + English strings for the new screens.
- Show the feature only for shop types that buy from companies (distributor, wholesale, FMCG, hardware,
  electrical, paints). A small grocery shop doesn't see it.
- Demo seed: one Diversey-like company with 5 items and a month of bills, for sales demos.

---

## Order and size

| Step | Size | Needs |
|---|---|---|
| 1 Claim company on supplier | S | — |
| 2 Item prices per company + import | S–M | 1 |
| 3 Claim rules + formulas | M | 2 |
| 4 Claim statement | M (largest) | 3 |
| 5 Export | S | 4 |
| 6 Status, money, account | M | 4 |
| 7 Bill hint, match check, dashboard | S–M | 4, 6 |
| 8 Tests, languages, seed | S | all |

One database migration covers steps 1–4 and 6. Steps 1–5 already make a usable first release
("build the claim and export it"). Steps 6–7 make it a full money tracker.

## Open questions for the client

1. Which other companies, and which scheme type does each use (price difference, flat %, per unit, free goods,
   purchase target)?
2. Does any company need its own export column order or a portal other than eBizWiz?
3. Is a claim ever for a period other than a calendar month?
4. Does the company pay by credit note against purchases (posted on the company account) or by bank transfer?
5. Should staff see claim amounts on the bill, or only the owner?

---

## What was built (all steps done)

- **Where to find it:** Suppliers → open a company → Edit → tick *Gives claims or schemes on sales*. Then the
  company gets two tabs: *Claim prices* (DP, list price, code, rules) and *Claims* (make, send, track, download).
  *All company claims* on the Suppliers screen opens the dashboard for every company.
- **Who sees it:** only shops whose trade buys from companies: hardware, building material, paint, electrical,
  woodwork, medical, sales and service, farm machines, and "other". A grocery, food, clothes or service shop
  doesn't see the tick box (a company already set up keeps its claims whatever the trade). A grocery shop that
  also distributes can add "other" as an extra trade.
- **Bill hint:** only the owner sees what a line will earn back from its company.
- **Tests:** formula for all 4 scheme types, mixed bill split, no double claim, credit notes lowering the claim,
  money landing only on that company's account, no access from another shop, export columns, portal check and
  dashboard. Frontend: claim maths, claim periods, and which trades see the feature.
- **Languages:** every new text is in English, Hindi and Gujarati.
- **Demo:** `node deploy/demo/seed-claims.mjs <api url>` makes *Demo Hygiene Distributors* with a made-up
  Diversey-like company (5 items with DP and list price, price support scheme at 8% margin), another brand's
  items, 5 hotel and hospital buyers, about a month of bills, last month's claim sent, and this month's sales left
  to claim. The login goes into `deploy/demo/demo-logins.txt`.
