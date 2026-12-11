# Sales reports in Grocery Khata: code audit (Nov 2026, working tree)

Paths are relative to the repo root. B = backend/src/GroceryKhata.Api, F = frontend/src.

## What the month report contains; is there a week/range/daily digest?

### Takeaway
The only sales-volume report is a calendar-month report (`/reports/month`) with month totals, a per-day sales bar list, and Top 10 items ranked by rupees. There is no week view, no date-range picker, no 7-day report, and the home "digest" is about dues, not sales.

### Cited Findings
- `MonthReport` record: Month, Sales, Bills, Cash, Upi, UdhaarGiven, KhataCollected, Outstanding, EstimatedProfit, ProfitCoverage, TopItems, Days, plus Expenses, StockPurchases, TakenHome, Returns, StockLoss, StockValue, SupplierDue, Statement — [B/Ledger/Reports.cs:70-94](B/Ledger/Reports.cs)
- `TopItem(Name, Quantity, Unit, Amount)` — [Reports.cs:56](B/Ledger/Reports.cs)
- Top items: bill lines of non-cancelled bills in the month grouped by ProductId (or lower-cased name) + Unit, ordered by Amount (rupees) descending, `Take(10)` — [Reports.cs:321-323](B/Ledger/Reports.cs)
- Days: one `DailyTotals(Date, Sales, Received)` per calendar day of the month — [Reports.cs:54, 311-319](B/Ledger/Reports.cs)
- Endpoint `/reports/month?month=YYYY-MM` is ShopMember + Features.Reports; helpers get profit/expense/statement fields zeroed — [Reports.cs:178, 250-255](B/Ledger/Reports.cs)
- Frontend: month picker with prev/next arrows only (`shiftMonth`), day bars, Top items list, owner buttons to Item margin, Sizes, Staff sales, P&L, GST; month CSV owner-only — [F/screens/ReportsScreen.tsx:11-20, 50-52, 104-131, 157-164](F/screens/ReportsScreen.tsx)
- Year report (`/reports/year`, `year.csv`): per-month Bills, Sales, GST, Turnover, Cash, Digital; no items — [Reports.cs:16-19, 192-193](B/Ledger/Reports.cs)
- Dashboard today (`/dashboard/today`): Sales, Bills, Cash, Upi, Udhaar, Outstanding, CustomersOwing, TopDues, Collected; no items — [B/Ledger/DashboardEndpoints.cs:11-21, 30](B/Ledger/DashboardEndpoints.cs)
- `/digest` (owner): `DigestDto(OldDueCustomers, OldDueAmount, SupplierDue)` shown on home as "Digest" — [Reports.cs:36, 183-187](B/Ledger/Reports.cs); [F/screens/HomeScreen.tsx:24-38](F/screens/HomeScreen.tsx)
- Only "week" logic in the backend is in the admin subscription briefing (`bills7` per shop, for platform admins, not shop owners) — [B/Billing/SubscriptionWatch.cs:50-52, 117](B/Billing/SubscriptionWatch.cs)

### Inferences
- A weekly report would be new: the Days list gives daily rupees within one month but no items per week, and weeks crossing month boundaries cannot be seen.
- "Month's best-selling products" partly exists (Top 10 by rupees), but no by-quantity ranking and no full list.

### Gaps
- Did not confirm whether any WhatsApp job sends a sales summary; grep for daily-summary/digest jobs found only dues/balance checks and subscription watch (B/Ledger/BalanceChecks.cs, B/Billing/SubscriptionWatch.cs), not read in full.

## Item-level reports: who ranks best sellers, by what period and measure?

### Takeaway
Four item rankings exist, each with a different period and measure; none is a plain "best sellers by quantity" screen with a chosen period.

### Cited Findings
- Item margin (`/reports/items?month=`, owner + Reports): every item sold in the month with Quantity, Sales (ex-GST), Cost, Profit, Margin%; sorted by Profit desc then Sales — [Reports.cs:59, 64, 196, 389-420](B/Ledger/Reports.cs); screen F/screens/ItemMarginScreen.tsx
- Size report screen reuses `/reports/items` quantities per style; marks the best-selling size and sizes "sitting" (stock but zero sold this month) — [F/screens/SizeReportScreen.tsx:21-30, 43-61](F/screens/SizeReportScreen.tsx)
- Popular order for bill tiles: `/v1/products?sort=popular` orders by COUNT of Sale stock movements in last 30 days (number of sales, not quantity or rupees); used only to order tiles — [B/Catalogue/StockService.cs:17, 36-43](B/Catalogue/StockService.cs); [F/lib/data.ts:68-75](F/lib/data.ts); [F/screens/BillScreen.tsx:39](F/screens/BillScreen.tsx)
- Reorder (`/reorder`, owner): per product `SoldLast30Days` quantity vs Stock and ReorderLevel; suggests a month's cover, grouped by supplier — [B/Ledger/PharmacyAssist.cs:11-15, 28, 88-116](B/Ledger/PharmacyAssist.cs); owner menu link [F/App.tsx:260, 391](F/App.tsx)
- Staff sales (`/reports/staff`): per salesperson (line's SalespersonId else bill creator) Bills, Lines, Sales, Commission — [Reports.cs:62, 195, 355-387](B/Ledger/Reports.cs)

### Inferences
- Slow-moving/dead stock: only the size report's "sitting" flag (for sized styles); no general "not sold in N days" list was found.

### Gaps
- Low-stock list (`products?low=true`) exists but is stock-based, not sales-based; not audited further.

## Customer-level buying patterns

### Takeaway
There is no report of what each customer buys, top customers by spend, last visit, or lapsed customers. Customers can only be sorted by dues. The one pattern feature is pharmacy refills.

### Cited Findings
- Customers list sorts: `due`, `old` (owing), `az` only — [F/screens/CustomersScreen.tsx:16-23](F/screens/CustomersScreen.tsx)
- Customer statement (`/customers/{id}/statement?month=`) lists ledger entries; bills expand to show their items, but there is no item summary — [B/Ledger/LedgerEndpoints.cs:19](B/Ledger/LedgerEndpoints.cs); [F/components/KhataHistory.tsx:11, 67-80](F/components/KhataHistory.tsx)
- Refills (`/refills`, ShopMember): per customer+product, with 3 or more buying days, works out the usual gap and lists who is due — [B/Ledger/PharmacyAssist.cs:8-9, 27, 34-59](B/Ledger/PharmacyAssist.cs)

### Inferences
- The refill logic already does customer x product frequency; it could be generalised to "usual items" and "stopped coming".

### Gaps
- Online store orders and household lists not audited for buyer analytics.

## CSV downloads

### Takeaway
CSVs cover dues, supplier dues, P&L, year, and month; none lists items or customers' purchases.

### Cited Findings
- `dues.csv` (owner): Name, Phone, owes, ageing buckets, oldest, last payment, last reminded — [Reports.cs:181, 436-445](B/Ledger/Reports.cs)
- `supplier-dues.csv` — [Reports.cs:182, 424-432](B/Ledger/Reports.cs)
- `pnl.csv` (Line, Amount) — [Reports.cs:191, 450-468](B/Ledger/Reports.cs)
- `year.csv` (Month, Bills, Sales, GST, Turnover, No-rate, Cash, Digital) — [Reports.cs:193, 569-576](B/Ledger/Reports.cs)
- `month.csv`: Date, Sales, Received per day, then Statement lines; no Top items — [Reports.cs:194, ~647-656](B/Ledger/Reports.cs)

## Data available to build the missing reports

### Takeaway
Bill lines carry enough to build weekly, best-seller, and per-customer reports with plain queries; walk-in bills are the main gap.

### Cited Findings
- `BillLine`: ProductId (nullable), Name, Quantity, Unit, UnitPrice, ListPrice, OfferId, OfferName, SalespersonId, Amount, GstRate, UnitCost, TaxableValue — [B/Ledger/LedgerEntities.cs:211-250](B/Ledger/LedgerEntities.cs)
- `Bill`: CustomerId (nullable), Total, PaidAmount, PaymentMode, OccurredAt, CancelledAt — [LedgerEntities.cs:139-170](B/Ledger/LedgerEntities.cs)
- Stock movements of kind Sale per product exist (used for popular order) — [StockService.cs:40](B/Catalogue/StockService.cs)

### Inferences
- Walk-in bills have CustomerId null, so customer patterns cover only khata/named customers.
- Lines without ProductId (typed names) are grouped by lower-cased name, so spelling variants split.
- Existing reports load all month bills into memory (`Include(b => b.Lines)`), fine for one month; longer ranges should aggregate in SQL.

## Who can see what; plan gating

### Takeaway
All sales reports need Features.Reports (Basic, Silver, Gold plans; not Free). Only the month report is visible to helpers, without profit.

### Cited Findings
- `Features.Reports = "reports"` — [B/Billing/Subscriptions.cs:67, 77](B/Billing/Subscriptions.cs)
- Free plan has no feature keys; Basic and Silver include Reports; Gold has all — [Subscriptions.cs:~370-388](B/Billing/Subscriptions.cs)
- Owner-only: items, staff, pnl, year, month.csv, bill-speed, dues.csv, digest, reorder — [Reports.cs:181-196](B/Ledger/Reports.cs); [PharmacyAssist.cs:28](B/Ledger/PharmacyAssist.cs)
- Not gated by Reports: dashboard today, popular order, refills, reorder — [DashboardEndpoints.cs:30](B/Ledger/DashboardEndpoints.cs); [PharmacyAssist.cs:27-28](B/Ledger/PharmacyAssist.cs)

### Gaps
- Earlier reports/*.md research on rivals was not re-read for this audit.
