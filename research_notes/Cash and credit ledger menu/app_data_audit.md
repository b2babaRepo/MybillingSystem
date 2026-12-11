# Grocery Khata: cash ledger, credit ledger and Vyapar-menu coverage (code audit)

All paths are relative to the repo root C:/Users/Ravi Mishra/source/repos/Grocery_app. B = backend/src/GroceryKhata.Api, F = frontend/src. Facts come from reading code only (branch feature/phase1-walking-skeleton, uncommitted working tree); nothing was run.

## Cash ledger: how is cash in hand worked out?

### Takeaway
Cash is computed per day, not stored as a running account. The cash book derives one day's cash/UPI lines from bills, khata payments, reversals, expenses, technician trip cash and cancelled bills; a separate daily galla count stores opening + counted cash, with opening chained from the previous count. There is no running cash-in-hand balance over a date range and no "cash adjustment" (add/remove cash) entry type.

### Cited Findings
- `GET /api/v1/cash-book?date=` returns `CashBookDto(Date, Cash, Upi, Total, SalesTotal, UdhaarGiven, Lines, SpentCash, SpentUpi)` with `NetCash = Cash - SpentCash`; the doc comment says closing drawer = Cash plus opening — [B/Ledger/CashBook.cs](B/Ledger/CashBook.cs) lines 40-52
- `CashBookSource` enum: Bill, KhataPayment, Reversal, Expense, Technician, BillCancelled. Lines are derived, not a table — [B/Ledger/CashBook.cs](B/Ledger/CashBook.cs) lines 12-28
- Technician cash: the trip advance is negative on the day given, and what is handed back comes in at settlement (from Trips) — [B/Ledger/CashBook.cs](B/Ledger/CashBook.cs) lines 104-110; trips API `/api/v1/trips` — [B/Ledger/Trips.cs](B/Ledger/Trips.cs)
- `CashCount` entity (stored) with `Opening` and counted amount; `GET/POST /api/v1/cash-count`; request `CashCountRequest(Date, Opening?, Counted, Note)`. Opening = the typed value, else this day's saved count, else the last earlier count's counted amount, else 0. DTO shows Opening, CashIn, CashOut, Expected — [B/Ledger/CashCounts.cs](B/Ledger/CashCounts.cs) lines 15-116
- Bank deposit of galla cash is recorded as an expense with `ExpenseCategory.Deposit` (keywords "deposit", "jama"), which the bank book shows as a contra `BankBookSource.Deposit` ("out of the cash book, into this one") — [B/Ledger/Expenses.cs](B/Ledger/Expenses.cs) lines 12-46, 306; [B/Ledger/BankBook.cs](B/Ledger/BankBook.cs) lines 10-30
- Owner drawings: `ExpenseCategory.Home` ("lowers the cash box, never the shop's profit"); `Loan`, `Advance`, `Equipment`, `Tax` are also expense categories — [B/Ledger/Expenses.cs](B/Ledger/Expenses.cs) lines 12-46
- Per-customer daily cash limit: `GET /api/v1/customers/{id}/cash-today` — [B/Ledger/CashLimits.cs](B/Ledger/CashLimits.cs)
- Frontend: `/cashbook` → [F/screens/CashBookScreen.tsx](F/screens/CashBookScreen.tsx), which calls `/v1/cash-book?date=` (one day) and `/v1/cash-count` (the galla count panel on the same screen) — lines 25, 114-133
- Day report `GET /api/v1/reports/day` → `/reports/day` [F/screens/DayReportScreen.tsx](F/screens/DayReportScreen.tsx); backend [B/Ledger/DayReport.cs](B/Ledger/DayReport.cs)

### Inferences
- A running cash-in-hand balance is only implied through the chain of daily counts (each count's opening = the previous counted amount). No endpoint returns a cash balance timeline; the bank book does (`BankBookLine` carries `Balance`).
- A manual "cash added / cash removed" adjustment does not exist as its own type. Cash out can only be faked through an expense (Home/Other/Deposit); there is no cash-in adjustment apart from the typed Opening on a count.

### Gaps
- Not verified whether DayReport.cs computes anything beyond the cash book (the file was not read in depth).

## Credit ledger: customer khata and supplier ledger

### Takeaway
Customer khata is an append-only `LedgerEntry` table (Credit, Payment, Reversal, Return, Opening) with modes Cash/Upi/Bank/Card/Cheque, plus statements, reminders, disputes, receipts and public khata links. Suppliers have a separate append-only `SupplierEntry` ledger (Opening, Bill, Payment, CreditNote, BillCancelled, Other). Customers and suppliers are separate lists; there is no combined party list with receivable and payable.

### Cited Findings
- `Customer`, `LedgerEntry`, `LedgerEntryKind {Credit, Payment, Reversal, Return, Opening}`, `PaymentMode {Cash, Upi, Bank, Card, Cheque}`, `ChequeStatus {Pending, Cleared, Bounced}`, `Bill`, `BillLine` — [B/Ledger/LedgerEntities.cs](B/Ledger/LedgerEntities.cs) lines 6-242
- Statement `GET /customers/{id}/statement?month=` and reversal `POST /ledger-entries/{id}/reverse` — [B/Ledger/LedgerEndpoints.cs](B/Ledger/LedgerEndpoints.cs) lines 19, 36; print `/print/statement/{id}/{yyyy-mm}` — [F/screens/PrintScreen.tsx](F/screens/PrintScreen.tsx), [F/App.tsx](F/App.tsx) line 246
- Reminders: `GET /reminders/today`, `PUT /customers/{id}/reminder-consent` — [B/Ledger/Reminders.cs](B/Ledger/Reminders.cs); `POST /customers/{id}/reminded` — [B/Ledger/Reports.cs](B/Ledger/Reports.cs) line 181; screen `/reminders` [F/screens/RemindersScreen.tsx](F/screens/RemindersScreen.tsx)
- Disputes: raised by link or by the customer's app, `GET /api/v1/disputes`, resolve whole or per item — [B/Ledger/Disputes.cs](B/Ledger/Disputes.cs) lines 117-125; `/disputes` [F/screens/DisputesScreen.tsx](F/screens/DisputesScreen.tsx)
- Receipts (payment evidence / Payment-In inbox): `/api/v1/receipts` list, note, import, allocate, link, dismiss; customer "I paid" claims via khata link — [B/Ledger/Receipts.cs](B/Ledger/Receipts.cs) lines 125-134; `/receipts` [F/screens/ReceiptsScreen.tsx](F/screens/ReceiptsScreen.tsx)
- Dues: `/reports/dues`, `dues.csv`, `supplier-dues.csv` — [B/Ledger/Reports.cs](B/Ledger/Reports.cs) lines 177-184; `/dues` [F/screens/DuesScreen.tsx](F/screens/DuesScreen.tsx)
- Customer khata list `/khata` [F/screens/CustomersScreen.tsx](F/screens/CustomersScreen.tsx) (inferred from routing), customer page `/c/{id}` [F/screens/CustomerScreen.tsx](F/screens/CustomerScreen.tsx); party import `/khata/import` ([B/Ledger/PartyImport.cs](B/Ledger/PartyImport.cs), [F/screens/CustomerImportScreen.tsx](F/screens/CustomerImportScreen.tsx)); credit limit `PUT /customers/{id}/credit-limit` — [B/Ledger/Trades.cs](B/Ledger/Trades.cs) line 100
- Cheques: `GET /api/v1/cheques`, `POST /{id}/clear`, `POST /{id}/bounce` (bounce puts the amount back on the khata) — [B/Ledger/Cheques.cs](B/Ledger/Cheques.cs); `/cheques` [F/screens/ChequesScreen.tsx](F/screens/ChequesScreen.tsx)
- Supplier: `Supplier`, `Purchase`, `PurchaseLine`, `SupplierEntry`, `SupplierEntryKind {Other, Opening, Bill, Payment, CreditNote, BillCancelled}`; "append-only: + a bill, − a payment" — [B/Ledger/Suppliers.cs](B/Ledger/Suppliers.cs) lines 12-105
- Supplier API `/api/v1/suppliers`: list, add, get, `/{id}/pay` (Payment-Out with mode/reference/date), `/{id}/opening`, `/purchases` (+get, cancel), PUT edit — [B/Ledger/Suppliers.cs](B/Ledger/Suppliers.cs) lines 177-186; bill photo read `/suppliers/purchases/photo` (line 153)
- Supplier returns: `POST /api/v1/suppliers/returns`, `/{id}/credit-note` — [B/Ledger/SupplierReturns.cs](B/Ledger/SupplierReturns.cs) lines 73-76
- `/suppliers` → [F/screens/SuppliersScreen.tsx](F/screens/SuppliersScreen.tsx) ("add a supplier's bill ... or pay them"), with [F/screens/SupplierOrders.tsx](F/screens/SupplierOrders.tsx) and [F/screens/ReturnsScreen.tsx](F/screens/ReturnsScreen.tsx) (both reference supplier orders/returns/goods-receipts APIs)

### Inferences
- There is no unified "Parties" entity or screen. Receivable lives on Customer (`/khata`, `/dues`) and payable on Supplier (`/suppliers`, `supplier-dues.csv`).

### Gaps
- Whether the khata list shows advance (negative) balances distinctly was not checked.

## Vyapar menu mapping

### Takeaway
Most Vyapar items exist in some form; the clear gaps are a combined Parties list, Sale Order (outside the online-store orders), a named Payment-Out screen, cash adjustments and loan accounts.

### Cited Findings (route → key files)
- **Parties**: Partial. Customers `/khata`, `/c/{id}`; suppliers `/suppliers`. No combined list — [F/App.tsx](F/App.tsx) lines 453, 483
- **Items**: Yes. `/items`, `/p/{id}`, `/items/pick`, `/items/common`, `/stocktake`, `/import` — [F/screens/ItemsScreen.tsx](F/screens/ItemsScreen.tsx), [B/Catalogue/ProductEndpoints.cs](B/Catalogue/ProductEndpoints.cs)
- **Business Dashboard**: Yes. Home `/` with `GET /api/v1/dashboard/today` — [B/Ledger/DashboardEndpoints.cs](B/Ledger/DashboardEndpoints.cs) line 34, [F/screens/HomeScreen.tsx](F/screens/HomeScreen.tsx)
- **Reports**: Yes. `/reports`, `/reports/day`, `/reports/week`, `/reports/customers`, `/reports/items`, `/reports/staff`, `/reports/sizes`, `/pnl`, `/gst`; APIs month/year/pnl/range/csv — [B/Ledger/Reports.cs](B/Ledger/Reports.cs) lines 176-198, [B/Ledger/SalesInsights.cs](B/Ledger/SalesInsights.cs) (inferred, `/api/v1/reports/range`), [B/Ledger/GstExport.cs](B/Ledger/GstExport.cs) — [F/App.tsx](F/App.tsx) lines 365-399
- **Sale Invoice / Mobile POS**: Yes. `/bill` [F/screens/BillScreen.tsx](F/screens/BillScreen.tsx); `Bill`/`BillLine` entities; public bill link `/b/...` ([B/Ledger/BillLinks.cs](B/Ledger/BillLinks.cs))
- **Payment-In**: Yes, not under that name: khata payment on the customer page plus `/receipts` inbox — [B/Ledger/Receipts.cs](B/Ledger/Receipts.cs)
- **Sale Return / Credit Note**: Yes. `GET/POST /api/v1/bills/{billId}/credit-notes` (owner), created from the bill print page; `LedgerEntryKind.Return` — [B/Ledger/CreditNotes.cs](B/Ledger/CreditNotes.cs) lines 88-90, [F/screens/PrintScreen.tsx](F/screens/PrintScreen.tsx) lines 150-166. No standalone credit-note list route.
- **Estimate/Quotation**: Yes. `/api/v1/estimates` (list, get, add, billed, cancel); `/estimates`, `/print/estimate/{id}` — [B/Ledger/Estimates.cs](B/Ledger/Estimates.cs) lines 62-67, [F/screens/EstimatesScreen.tsx](F/screens/EstimatesScreen.tsx)
- **Sale Order**: No as a shop-side document. Closest: online/WhatsApp customer `Order` (Planner) at `/inbox`, `/o/{id}` — [B/Planner/PlannerEntities.cs](B/Planner/PlannerEntities.cs) line 61, [F/screens/InboxScreen.tsx](F/screens/InboxScreen.tsx)
- **Delivery Challan**: Partial (trade feature only). `GET/POST /api/v1/challans`, `POST /challans/invoice` — [B/Ledger/Trades.cs](B/Ledger/Trades.cs) lines 96-98; UI inside the customer page [F/screens/CustomerTrade.tsx](F/screens/CustomerTrade.tsx). No `/challans` route. (Workshop has separate karigar challans — [B/Ledger/Workshop.cs](B/Ledger/Workshop.cs) inferred.)
- **Purchase Bills**: Yes. `POST /api/v1/suppliers/purchases` (+ photo read, cancel), GST purchase register `/suppliers/register` — [B/Ledger/Suppliers.cs](B/Ledger/Suppliers.cs), [B/Ledger/PurchaseOrders.cs](B/Ledger/PurchaseOrders.cs) line 95; inside `/suppliers`
- **Goods receipts** (GRN): `/api/v1/goods-receipts` list/add/cancel — [B/Ledger/GoodsReceipts.cs](B/Ledger/GoodsReceipts.cs) lines 58-61; UI in supplier screens (no own route)
- **Payment-Out**: Partial. `POST /api/v1/suppliers/{id}/pay` from the supplier page; no named screen/list
- **Purchase Return / Debit Note**: Yes (supplier side). `/api/v1/suppliers/returns` + credit note; pharmacy `/medical/returns` — [B/Ledger/SupplierReturns.cs](B/Ledger/SupplierReturns.cs), [F/screens/ReturnsScreen.tsx](F/screens/ReturnsScreen.tsx). Called credit note, not debit note.
- **Purchase Order**: Yes in backend, partial in UI. `PurchaseOrder` entity, `GET/POST /api/v1/suppliers/orders`, close, cancel — [B/Ledger/PurchaseOrders.cs](B/Ledger/PurchaseOrders.cs) lines 13-93; UI in [F/screens/SupplierOrders.tsx](F/screens/SupplierOrders.tsx), `/reorder`, `/medical/reorder`
- **Expense**: Yes. `/api/v1/expenses` (page, month, add, read text, photo, strike) — [B/Ledger/Expenses.cs](B/Ledger/Expenses.cs) lines 110-127; `/expenses`, `/expenses/month`, `/print/kharcha/{yyyy-mm}`
- **Cash & Bank**: Cash in hand `/cashbook` (daily, with galla count). Bank `/bankbook` (owner) with multiple accounts, opening per account, running balance — [B/Ledger/BankBook.cs](B/Ledger/BankBook.cs) lines 32-86, [F/screens/BankBookScreen.tsx](F/screens/BankBookScreen.tsx). Cheques `/cheques`. Cash adjustment: none. Loan accounts: none (only a `Loan` expense category).
- **My Online Store**: Yes. Public `/s/{slug}` with `/api/v1/store/{slug}` — [B/Planner/StoreEndpoints.cs](B/Planner/StoreEndpoints.cs) line 52; owner `/store` [F/screens/MyStoreScreen.tsx](F/screens/MyStoreScreen.tsx)
- **Sync & Share**: Partial. `/sync` [F/screens/SyncScreen.tsx](F/screens/SyncScreen.tsx) (offline outbox status); share via khata links `/k/...`, bill links, staff `/settings/staff`, team `/team`. No multi-device "sync & share" with accountant role was found.
- **Settings**: Yes. `/settings` [F/screens/SettingsScreen.tsx](F/screens/SettingsScreen.tsx), [B/Shops/ShopSettingsEndpoints.cs](B/Shops/ShopSettingsEndpoints.cs)

### Current sidebar ([F/App.tsx](F/App.tsx) lines 248-270)
- Bottom/side tabs: Home `/`, Khata `/khata`, Bill `/bill`, Orders `/inbox` (badge), Items `/items`
- Group "side.money": Dues `/dues`, Receipts `/receipts`, Cash book `/cashbook`, Expenses `/expenses`, Reports `/reports`, then owner only: P&L `/pnl`, GST `/gst`
- Group "side.shop": Stocktake `/stocktake`, Estimates `/estimates`, then owner only: Suppliers `/suppliers`, Reorder `/reorder`, Offers `/offers`, Settings `/settings`
- Header account menu (lines 346-352): Settings, Suppliers, Profile, My plan, Team, Household lists, Sync status
- Not in the sidebar though routed: `/bankbook`, `/cheques`, `/reports/day`, `/disputes`, `/reminders`, `/store`, `/sync`

### Inferences
- Bank book and cheques exist but can only be reached from other screens (likely Cash book/Reports links; not verified).

### Gaps
- No data at all for: combined Parties; shop-side Sale Order; cash adjustment (add/remove cash); loan accounts; a Payment-Out list; a credit-note register; a debit-note named document.
- Exact i18n labels for `side.*` keys not read (in F/i18n).
