# Grocery Khata audit: shop inventory, profit and supplier money

Scope: code read on branch `feature/phase1-walking-skeleton`, 2026-11-02. Nothing was run; findings come from source and tests. Paths are repo-relative. API prefix below: `B/` = `backend/src/GroceryKhata.Api/`; `F/` = `frontend/src/`. "Cited Findings" were verified in code. "Inferences" are my reasoning from them, including all design proposals.

## How are stock movements, purchases, adjustments, stocktake, reorder and supplier dues handled?

### Takeaway
Stock quantity tracking is solid: an append-only movement log with an atomic cached count, covering opening, purchase, sale, adjustment and stocktake. But "purchase" is one quantity on one product at a time, with no supplier, bill, amount owed or link to money. Supplier dues do not exist.

### Cited Findings
**Stock quantity**
- `Product` holds `CostPrice` (nullable), `Stock`, `Reserved`, `ReorderLevel`; stock is a cache of movements and may go negative, because a sale is never blocked — [B/Catalogue/Product.cs:48-64](backend/src/GroceryKhata.Api/Catalogue/Product.cs)
- `StockMovement` is append-only and signed, with Kind, Reason, BillId, CostPrice, Note, OccurredAt, CreatedByUserId — [Product.cs:87-115](backend/src/GroceryKhata.Api/Catalogue/Product.cs)
- Kinds: Opening, Purchase, Sale, Adjustment. Reasons: Damage, Wastage, CountCorrection, Return, Other — [Product.cs:117-139](backend/src/GroceryKhata.Api/Catalogue/Product.cs)
- All service writes go through `RecordAsync`, which saves the movement and updates stock atomically — [B/Catalogue/StockService.cs:343-363](backend/src/GroceryKhata.Api/Catalogue/StockService.cs). Sales, cancellations and challans write movements directly with bulk `UPDATE` — [B/Ledger/LedgerService.cs:369-399, 466-484](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs); [B/Ledger/Trades.cs:166-185](backend/src/GroceryKhata.Api/Ledger/Trades.cs)
- Test asserts stock always equals the movement sum — [backend/tests/GroceryKhata.Api.Tests/StockTests.cs:12](backend/tests/GroceryKhata.Api.Tests/StockTests.cs)

**Purchases**
- `POST /stock-movements` accepts purchase (positive) or adjustment (signed, reason required), idempotent on app ID — [StockService.cs:145-186](backend/src/GroceryKhata.Api/Catalogue/StockService.cs); [B/Catalogue/ProductEndpoints.cs:211-218](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs)
- A purchase with a cost overwrites `Product.CostPrice` with the latest price, "for profit estimates" — [StockService.cs:203-207](backend/src/GroceryKhata.Api/Catalogue/StockService.cs)
- UI: "Goods in" sheet on the single item page: quantity, optional cost per unit, note; works offline — [F/screens/ProductScreen.tsx:48, 88-140](frontend/src/screens/ProductScreen.tsx); [F/lib/data.ts:235-251](frontend/src/lib/data.ts)
- `OccurredAt` is always "now": a purchase can't be backdated — [StockService.cs:356](backend/src/GroceryKhata.Api/Catalogue/StockService.cs)
- Opening stock is recorded with null cost, even when the product has one — [StockService.cs:102, 335](backend/src/GroceryKhata.Api/Catalogue/StockService.cs)

**Paying for stock is a separate, unlinked entry**
- `ExpenseCategory.Purchase` ("maal kharid") is a kharcha heading, stored as one amount and note — [B/Ledger/Expenses.cs:19-20, 32-52](backend/src/GroceryKhata.Api/Ledger/Expenses.cs)
- Expense mode is only Cash or UPI, so every expense is treated as already paid — [Expenses.cs:188-191](backend/src/GroceryKhata.Api/Ledger/Expenses.cs)
- The bill photo reader turns a wholesaler's bill into ONE line, using the amount "paid or payable", and never stores the photo — [B/Ledger/BillPhotos.cs:17-19, 25-30](backend/src/GroceryKhata.Api/Ledger/BillPhotos.cs)

**Adjustments and stocktake**
- The "Reduce" sheet always sends negative quantity, including for reason "return" — [ProductScreen.tsx:16, 101](frontend/src/screens/ProductScreen.tsx). The `Adjustment` enum comment says it covers "a customer return" — [Product.cs:128](backend/src/GroceryKhata.Api/Catalogue/Product.cs)
- Stocktake posts one `CountCorrection` adjustment per differing item, idempotent through a derived ID; up to 2000 counts — [StockService.cs:224-263](backend/src/GroceryKhata.Api/Catalogue/StockService.cs). Test at [StockTests.cs:81](backend/tests/GroceryKhata.Api.Tests/StockTests.cs). Reached from Items — [F/screens/ItemsScreen.tsx:59](frontend/src/screens/ItemsScreen.tsx)
- Stocktakes are not a stored document (no session, date or total variance); only the movements with note "Stocktake" remain — [StockService.cs:256-257](backend/src/GroceryKhata.Api/Catalogue/StockService.cs)

**Reorder**
- Low means `Stock <= 0` or `Stock <= ReorderLevel`, ignoring `Reserved` — [StockService.cs:33, 464](backend/src/GroceryKhata.Api/Catalogue/StockService.cs)
- Shown as a Home banner and an Items filter chip — [F/screens/HomeScreen.tsx:21, 92-97](frontend/src/screens/HomeScreen.tsx); [ItemsScreen.tsx:39](frontend/src/screens/ItemsScreen.tsx)
- Neither file contains a suggested quantity or purchase order. `ReorderLevel` defaults to null for items added from the common list — [ProductEndpoints.cs:178-179](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs)

**Supplier dues**
- A search of backend source for supplier/vendor found only one enum comment ("Bought from a supplier") and the photo prompt's "wholesaler's" — [Product.cs:122](backend/src/GroceryKhata.Api/Catalogue/Product.cs); [BillPhotos.cs:25](backend/src/GroceryKhata.Api/Ledger/BillPhotos.cs). There is no supplier entity, table or endpoint. In the frontend the only mention found is a comment — [F/lib/data.ts:235](frontend/src/lib/data.ts)

### Inferences
- **Likely UI bug:** a customer return entered via "Reduce" lowers stock when the goods came back. It is correct only if the label means "returned to supplier". Either way, no money moves.
- Goods bought on credit can't be recorded honestly. The shopkeeper either writes an expense (cash book shows money that left, so the drawer count is off) or writes nothing (the debt is invisible).
- A delivery of 30 items needs 30 trips into 30 item pages, which is probably why cost prices stay empty.
- Reorder is a usable alert but not a buying list.

### Gaps
- Real-shop usage is unknown: no production data was examined, so how many shops enter cost prices or goods-in is not known.
- The UI label wording for "return" in `stock.reasons` was not checked in Hindi or English.

## How is profit calculated today, and is it correct? Are expenses, returns, wastage and cancelled bills included?

### Takeaway
Profit is `line amount − quantity × today's Product.CostPrice`, so it is a current-cost estimate and not cost at sale. Past months change whenever a cost changes. Cancelled bills and kharcha are handled correctly. Returns and stock losses are not counted, GST stays inside the figure, and uncosted lines distort "profit after kharcha".

### Cited Findings
**Formula**
- Costs are read from the live `Product` row at report time; profit sums `l.Amount − LineAmount(l.Quantity, cost)` over lines whose product has a cost — [B/Ledger/Reports.cs:186-188, 198-200](backend/src/GroceryKhata.Api/Ledger/Reports.cs)
- Bill lines snapshot price, GST rate and HSN but not cost — [LedgerService.cs:267-278](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs). A search for `CostPrice` finds nothing in `LedgerEntities.cs` or `LedgerService.cs`
- The `CostPrice` on sale movements is never set: the field is documented as for purchases — [Product.cs:107-108](backend/src/GroceryKhata.Api/Catalogue/Product.cs); [LedgerService.cs:375-383](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs)
- Cost can change through a purchase or a plain edit — [StockService.cs:130, 206](backend/src/GroceryKhata.Api/Catalogue/StockService.cs). Product edits are audited, per the rate-history comment — [ProductEndpoints.cs:122-123](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs)
- `ProfitCoverage` = costed sales ÷ all sales; test: ₹20 profit at 0.69 coverage, loose item excluded — [Reports.cs:39-42, 225](backend/src/GroceryKhata.Api/Ledger/Reports.cs); [ReportsTests.cs:58-69](backend/tests/GroceryKhata.Api.Tests/ReportsTests.cs)
- `NetProfit = EstimatedProfit − Expenses` — [Reports.cs:60-61](backend/src/GroceryKhata.Api/Ledger/Reports.cs)

**What is included**
| Item | Treatment | Evidence |
|---|---|---|
| Cancelled bills | Excluded from sales and profit. Correct, but see cash note below | [Reports.cs:180](backend/src/GroceryKhata.Api/Ledger/Reports.cs) |
| Kharcha | Deducted; struck lines, Purchase and Home excluded. Correct in concept | [Reports.cs:218-226](backend/src/GroceryKhata.Api/Ledger/Reports.cs) |
| Stock purchases | Shown as a note, not a cost. Correct for a goods-at-cost P&L | [F/screens/ReportsScreen.tsx:79-81](frontend/src/screens/ReportsScreen.tsx) |
| Owner drawings | Excluded. Correct | [Expenses.cs:23](backend/src/GroceryKhata.Api/Ledger/Expenses.cs) |
| Returns | NOT deducted. A refund writes a ledger `Return` and a stock adjustment, while the bill line stays whole | [B/Ledger/Disputes.cs:335-352, 370-374](backend/src/GroceryKhata.Api/Ledger/Disputes.cs); [Reports.cs:179-200](backend/src/GroceryKhata.Api/Ledger/Reports.cs) |
| Wastage, damage, count shortfall | NOT included: the report never reads `StockMovements` | [Reports.cs:176-227](backend/src/GroceryKhata.Api/Ledger/Reports.cs) |
| GST | Line amounts include GST; profit doesn't remove it. The year report does | [Product.cs:42](backend/src/GroceryKhata.Api/Catalogue/Product.cs); [Reports.cs:200, 281-284](backend/src/GroceryKhata.Api/Ledger/Reports.cs) |
| Challans not yet invoiced | Stock leaves at challan, sales and profit appear only on invoice | [Trades.cs:165-176, 195-220](backend/src/GroceryKhata.Api/Ledger/Trades.cs) |
| Discounts | None exist; bill total is the sum of lines | [LedgerService.cs:282](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs) |

- Items added from the common list always get a null cost — [ProductEndpoints.cs:178](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs). Demo seed also passes null — [B/Persistence/DemoSeeder.cs:262](backend/src/GroceryKhata.Api/Persistence/DemoSeeder.cs)
- Only a partial return blocks whole-bill cancel — [LedgerService.cs:436-439](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs)
- The sole creator of a `Return` entry is dispute resolution — [Disputes.cs:341](backend/src/GroceryKhata.Api/Ledger/Disputes.cs). A dispute refund changes khata, with no cash path
- Cash book filters bills with `CancelledAt == null` by the bill's own date and skips ledger rows tied to a bill — [B/Ledger/CashBook.cs:66-67, 82](backend/src/GroceryKhata.Api/Ledger/CashBook.cs). `CashCount` stores `Expected` and `Difference` at count time — [B/Ledger/CashCounts.cs:85-87](backend/src/GroceryKhata.Api/Ledger/CashCounts.cs)

### Inferences
- **Not correct as a historical figure.** Worked example: 100 kg sold in October at ₹44 with cost ₹40 gives ₹400. A November purchase at ₹43 rewrites October to ₹100. The more volatile the staple, the worse this gets. Old reports never stay stable.
- **Coverage trap:** at 30% coverage, profit counts 30% of margin while kharcha is deducted in full, so "Profit after kharcha" reads falsely low or negative. The screen shows the coverage note beside the top figure only, and the net line has no warning — [ReportsScreen.tsx:70-77](frontend/src/screens/ReportsScreen.tsx). Since common-list onboarding sets no cost, coverage starts at 0 for those items, and a ₹0 profit may display.
- A returned item overstates profit by its margin, while its stock is back on the shelf.
- For GST shops, profit is overstated by output GST unless cost prices are also entered GST-inclusive. The app doesn't say which basis cost uses. Whether input credit applies is for the GST workstream.
- Unit mismatch risk: cost is per selling `Unit`; a shop entering a 50 kg bag's price against a per-kg item gets nonsense, with no check.
- **Likely cash bug:** cancelling yesterday's paid bill today silently lowers yesterday's cash book, while today shows no money out. A saved count's `Difference` then disagrees with the recomputed one (`saved.Counted − expected`, [CashCounts.cs:114](backend/src/GroceryKhata.Api/Ledger/CashCounts.cs)). Not reproduced by running.

### Gaps
- Tests cover profit with one static cost only. I found no test of cost changing after sale, or of returns or wastage in the report (ReportsTests grep, not a full read of every test).

## Is there a stock value, a real profit and loss, or supplier payables?

### Takeaway
No to all three. The app has the raw ingredients for a stock value and a near-P&L, but no supplier payables data at all. The closest thing to a P&L is one card on the month report.

### Cited Findings
- `MonthReport` fields: sales, bills, cash, UPI, udhaar, collected, outstanding, estimated profit, coverage, top items, days, expenses, stock purchases, taken home. No stock value, COGS, returns, loss or payables — [Reports.cs:43-62](backend/src/GroceryKhata.Api/Ledger/Reports.cs)
- The year report is turnover, GST and receipts only: no cost or profit — [Reports.cs:15, 264-292](backend/src/GroceryKhata.Api/Ledger/Reports.cs)
- `month.csv` has only date, sales, received; estimated profit isn't exported — [Reports.cs:301-309](backend/src/GroceryKhata.Api/Ledger/Reports.cs)
- `StockPurchases` comes only from kharcha lines; purchase stock movements with cost aren't valued anywhere — [Reports.cs:226](backend/src/GroceryKhata.Api/Ledger/Reports.cs)
- Customer receivables are fully built: balances, FIFO ageing, CSV — [Reports.cs:64-113, 133-161](backend/src/GroceryKhata.Api/Ledger/Reports.cs)

### Inferences
- Stock value today could be computed as `SUM(stock × CostPrice)` with no schema change, with a count of uncosted items. It would be current-cost, approximate, and should skip negative stock.
- Two "stock bought" numbers can disagree: goods-in value (unreported) and Purchase kharcha (reported). A P&L needs one source.
- The customer khata pattern (signed entries, cached balance, reversals, ageing) can be copied for suppliers.

### Gaps
- Whether a CA needs a formal closing-stock valuation method is outside this audit.

## Which screens show these to the shopkeeper, and which plan gates them?

### Takeaway
Capture (stock, kharcha, cash book, cash count) is open on every plan. Analysis (month and year reports) needs Basic or above. Trials get everything. Staff are hidden from Reports only in the UI: the month report API accepts any shop member.

### Cited Findings
| Screen / route | Shows | API | Role | Plan |
|---|---|---|---|---|
| Home | Today's sales, low-stock banner, links | products, today | member | All |
| `/items`, ItemsScreen | List, low filter, links to stocktake/import | `/products` | member | All (no `RequireFeature`) |
| `/stocktake` | Count entry | `/stocktakes` | member | All |
| Item page (ProductScreen) | Goods in, reduce, cost, reorder, history | `/stock-movements`, `/products/{id}/movements` | member | All |
| `/cashbook` | Day's money in and out | `/cash-book` | member | All |
| `/expenses`, `/expenses/month` | Kharcha day and month | `/expenses*` | member | All; photo needs Bill photo (Silver, Gold) |
| `/dues` | Customer dues | `/reports/dues` | member | All |
| `/reports` | Month report, estimated profit, year | `/reports/month`, `/reports/year` | month: member; year and CSVs: owner | `reports`: Basic and up |

Evidence:
- Routes — [F/App.tsx:246-270](frontend/src/App.tsx)
- Endpoints without a feature gate — [ProductEndpoints.cs:93, 209](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs); [Expenses.cs:91](backend/src/GroceryKhata.Api/Ledger/Expenses.cs); [CashBook.cs:43](backend/src/GroceryKhata.Api/Ledger/CashBook.cs)
- Report gates — [Reports.cs:120-129](backend/src/GroceryKhata.Api/Ledger/Reports.cs); photo gate — [BillPhotos.cs:141-143](backend/src/GroceryKhata.Api/Ledger/BillPhotos.cs)
- "Anything not here is in every plan"; feature keys — [B/Billing/Subscriptions.cs:64-77](backend/src/GroceryKhata.Api/Billing/Subscriptions.cs)
- Plans: Free (no features, 100 customers); Basic ₹59/mo (reports, store, WhatsApp, staff); Silver ₹99/mo (adds bill photo); Gold, code `pro`, ₹199/mo (all) — [Subscriptions.cs:359-380](backend/src/GroceryKhata.Api/Billing/Subscriptions.cs). Trial acts as `pro` — [Subscriptions.cs:355](backend/src/GroceryKhata.Api/Billing/Subscriptions.cs). These are defaults; super admins can change them.
- Refused calls return 402 with the cheapest plan — [B/Billing/BillingEndpoints.cs:567-592](backend/src/GroceryKhata.Api/Billing/BillingEndpoints.cs)
- Home comment says owner screens are refused by the server too, but `/reports/month` allows `ShopMember` — [HomeScreen.tsx:60-65](frontend/src/screens/HomeScreen.tsx); [Reports.cs:123](backend/src/GroceryKhata.Api/Ledger/Reports.cs)
- `ProductDto` returns `CostPrice` to all members, and helpers can see and edit it on the item page, as `PUT /products/{id}` has no owner policy — [ProductEndpoints.cs:28-34, 93, 114](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs)

### Inferences
- A helper can read margins and monthly profit through the API, and can change a cost, which rewrites past profit. That matters more once profit is presented as real.
- The Free plan keeps stock data complete. That favours keeping data capture free and gating the analysis.

### Gaps
- Home's Reports link is not plan-gated in the UI, so a Free owner presumably sees the 402 message on the screen; this path was not run. How paid-only upsell is shown wasn't reviewed.

## What data model and screens give a simple P&L, purchase entry and supplier ledger?

### Takeaway
Everything here is proposal, not existing code. Make three small changes in order: (1) snapshot cost and fix the profit sums, (2) add multi-line purchase entry with suppliers, (3) add the P&L and stock value views. Step 1 needs one or two columns and no new screen, and it should ship first.

### Cited Findings
Existing patterns to reuse:
- Client-made IDs and idempotent writes, with an offline queue — [F/lib/data.ts:249-251, 271](frontend/src/lib/data.ts)
- Append-only customer ledger with reversals, atomic balance — [LedgerService.cs:343-365, 451-490](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs)
- Tenant keys on stock movements — [B/Persistence/AppDbContext.cs:444-452](backend/src/GroceryKhata.Api/Persistence/AppDbContext.cs)
- Strike-through correction for kharcha — [Expenses.cs:28-31](backend/src/GroceryKhata.Api/Ledger/Expenses.cs)
- Cash book lists kharcha as money out automatically — [CashBook.cs:85-89](backend/src/GroceryKhata.Api/Ledger/CashBook.cs)
- Backdating rules for bills — [LedgerService.cs:297](backend/src/GroceryKhata.Api/Ledger/LedgerService.cs)

### Inferences (proposed design)
**Step 1: make profit correct (no new screens)**
- `BillLine.UnitCost decimal?`: copy `product.CostPrice` when a bill is created.
- Challans: copy cost into the JSON line at challan time, then pass it through the invoice, as `taxSnapshot` already does for GST.
- Report: use `UnitCost`, falling back to current cost for old lines. Show those as "estimated".
- `StockMovement.CostPrice`: also fill on adjustments, so losses keep their value. Update the field comment.
- Deduct returns: join settled `DisputeItem`s to bill lines by month of refund (both sale and cost).
- Report ex-GST sales and profit for bills with a GSTIN, once the cost basis is decided.
- Show the coverage warning next to net profit. Hide or caveat net profit below a threshold, such as 80%.
- Restrict cost edit and `/reports/month` to the owner; hide `costPrice` from staff DTOs.
- Fix the "return" reason direction in ProductScreen, and decide how cancelled-bill cash shows on the day it is refunded.

Costing method: keep **last purchase cost, snapshotted**. It is the smallest change, matches how shopkeepers think, and needs no lots. Weighted average is more accurate in rising prices, but needs another product field and handling of negative stock. FIFO lots aren't justified here.

**Step 2: purchases and suppliers (new tables)**
| Table | Key fields |
|---|---|
| `suppliers` | ShopId, Name, Phone, Gstin?, Balance (cached, positive = we owe), IsActive |
| `purchases` | Id (client), ShopId, SupplierId?, SupplierBillNo?, OccurredAt, Total, PaidAmount, PaymentMode?, CancelledAt, CancelReason, CreatedByUserId |
| `purchase_lines` | PurchaseId, ProductId?, Name, Quantity, Unit, UnitCost, Amount, GstRate? |
| `supplier_entries` | SupplierId, Kind (Purchase, Payment, Return, Reversal), Amount signed, PaymentMode?, PurchaseId?, ReversesEntryId?, Note, OccurredAt |
| `stock_movements` (add) | PurchaseId? |
| `expenses` (add) | SupplierEntryId? |

Key flows:
- **Save purchase** in one transaction: purchase row, lines, Purchase movements with cost, cost update, supplier entry, balance update.
- **Pay supplier** (at purchase or later): supplier entry plus a linked `Expense` of category Purchase. The cash book, drawer count and "stock bought" figure then work with no code change.
- **Direct Purchase kharcha lines** still work for petty mandi buying, with no supplier. Add a nudge to "Add as a purchase" when the category is Purchase, to avoid double entry.
- **Bill photo:** later, extend the reader to line items, reviewed before saving.
- **Purchase return, supplier credit note:** a reverse entry with negative movements; defer unless shops ask.

**Step 3: P&L view (derived, nothing stored)**
```
Sales (less returns, without GST)         A
Cost of goods sold (UnitCost × qty)       B
Gross profit                              A − B
Stock lost (damage, wastage, count)       C  (Adjustment movements with those reasons, bill-linked excluded)
Running kharcha                           D  (excludes Purchase, Home)
Net profit                                A − B − C − D
Costed share of sales                     x%
Not costs: goods bought, taken home
```
- Count corrections can be positive, so C is net of gains.
- Cancellation adjustments have `BillId` and no reason, so they fall outside C.
- Stock value: `SUM(stock × CostPrice)` for stock > 0, plus "n items without cost".
- Supplier payables: `SUM(suppliers.Balance)`.

**Screens (mirror khata)**
- `/purchases/new`: supplier picker (optional), item rows with quantity and cost prefilled from last cost, total, paid now, cash or UPI. Works offline.
- `/purchases`: list with cancel.
- `/suppliers`, `/suppliers/:id`: balance, entries, "Pay", WhatsApp-free statement.
- Reports: P&L card replaces the profit card; add to `month.csv`.
- Items header: stock value, owner only.
- Items: "Buy list" from low stock, later.
- Home: "Supplier dues" row, owner only.

**Plan gating (a product decision for the owner to confirm)**
- Keep purchase entry and supplier ledger on all plans, so the data is complete and the free khata story holds; helpers may enter purchases.
- P&L and stock value go under `reports` (Basic up), owner only. Adding a new feature key isn't needed. Note Basic is ₹59/mo, so if P&L is a premium hook, a new key gated at Silver is the alternative.

**Rough sizing:** step 1 is small, step 2 is the largest and copies khata, step 3 is small after 1. No estimate was validated against the team's velocity.

### Gaps
- GST input credit on purchases and how `GstRate` on purchase lines feeds filings belongs to the GST workstream and wasn't designed here.
- Backfill: old lines can't recover true cost at sale, as no history other than purchase movements with cost exists. A best-effort backfill from the latest purchase movement before each bill is possible, but its value is unproven.
- No shopkeeper validation of the screens or wording; demand for supplier ledgers vs. simple profit is not evidenced from this code audit.
