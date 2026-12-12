# What Grocery Khata already supports for a cash-machine / gold-tester / POS / safe dealer

All paths are relative to `C:/Users/Ravi Mishra/source/repos/Grocery_app/`. Backend = `backend/src/GroceryKhata.Api/` (abbreviated `api/`). Evidence came from reading code comments, endpoint maps and greps, not from running the app. Where I could not open the full logic, the status is marked "(unverified depth)".

## 1. Have / partial / missing table against the spec

### Takeaway
Most of the spec already exists because the app has a **SalesService** shop type (plus Electrical and AgriEquipment). It already has serial-tracked stock that blocks billing without a serial, warranty from the sale date, service jobs with parts taken from stock, AMC with visits and renewals, warranty claims, split payments, khata ageing, reminders, an audit log, staff limits and GST returns. The main gaps are on the **outward logistics and compliance** side: sales-side e-way bill/LR/delivery status, e-invoice (IRN), proforma, recipient OTP/signature, technician bags as stock locations, an approval workflow for counter staff, and reports split by machines/parts/service/AMC.

### Cited Findings
| Spec item | Status | Evidence |
|---|---|---|
| B2B invoice with customer GSTIN/company | Have | Customer GSTIN/address/bill-details endpoints `/customers/{id}/gstin`, `/address`, `/bill-details` — [api/Ledger/Trades.cs](backend/src/GroceryKhata.Api/Ledger/Trades.cs) |
| B2C invoice | Have | Core bill flow — [api/Ledger/LedgerService.Bills.cs](backend/src/GroceryKhata.Api/Ledger/LedgerService.Bills.cs) |
| Quotation | Have | `Estimate` (quotation): moves no stock, loaded into a bill when accepted, tracks what went on challans — [api/Ledger/Estimates.cs](backend/src/GroceryKhata.Api/Ledger/Estimates.cs) |
| Proforma invoice | Missing | No "proforma" anywhere in the backend (grep). The estimate is the closest thing. |
| Delivery challan | Have | Challan moves stock but makes no sale; several challans become one invoice; keeps the place-of-supply state — [api/Ledger/Trades.cs](backend/src/GroceryKhata.Api/Ledger/Trades.cs) (`/challans`, `/challans/invoice`) |
| CGST/SGST vs IGST by place of supply, HSN | Have | PlaceOfSupply in [api/Ledger/LedgerEntities.cs](backend/src/GroceryKhata.Api/Ledger/LedgerEntities.cs), [LedgerService.Bills.cs](backend/src/GroceryKhata.Api/Ledger/LedgerService.Bills.cs), [GstExport.cs](backend/src/GroceryKhata.Api/Ledger/GstExport.cs). HSN/UQC rows in [GstReturns.cs](backend/src/GroceryKhata.Api/Ledger/GstReturns.cs) |
| E-way bill flag over ₹50,000 (sales) | Missing | The e-way number (12-digit check), LR, vehicle and freight exist only on **inbound** supplier shipments — [api/Ledger/GoodsTracking.cs](backend/src/GroceryKhata.Api/Ledger/GoodsTracking.cs) L53, L252. No threshold check on sales bills (grep for 50000/eway in billing found nothing). |
| E-invoice (IRN/QR) | Missing | Only a turnover alert at ₹5 crore (`("einvoice", 50_000_000m)`) — [api/Ledger/Reports.cs](backend/src/GroceryKhata.Api/Ledger/Reports.cs) L664–667. No IRN generation. |
| Split payments cash/UPI/bank/card | Have | Bill payment parts stored as JSON; reports split money by real mode — [api/Ledger/BillPayments.cs](backend/src/GroceryKhata.Api/Ledger/BillPayments.cs) |
| Partial payment + khata | Have | Unpaid part goes to udhaar/khata; FIFO ageing — [api/Ledger/Reports.cs](backend/src/GroceryKhata.Api/Ledger/Reports.cs) L157–160 |
| Payment reminders | Have | Consent log, hold reasons, "who to remind today", WhatsApp sent by hand for now — [api/Ledger/Reminders.cs](backend/src/GroceryKhata.Api/Ledger/Reminders.cs) |
| Audit trail: user + time | Partial | `AuditEntry` records user, table, record, update/delete and old/new JSON for products, customers, orders, supplier bills, shop settings, staff, godowns. Khata and stock movements are append-only and carry who and when — [api/Persistence/Audit.cs](backend/src/GroceryKhata.Api/Persistence/Audit.cs) L12–32. **No reason field** on the audit entry. |
| Reason on cancellation | Have | Bill cancel is owner-only and needs a 3–200 char reason; number stays used — [LedgerService.Bills.cs](backend/src/GroceryKhata.Api/Ledger/LedgerService.Bills.cs) L525–533. Optional passcode for undoing money — [api/Shops/BillPasscode.cs](backend/src/GroceryKhata.Api/Shops/BillPasscode.cs) |
| Reason on invoice edits / discounts / stock edits | Partial/Missing | Bills are not edited in place (cancel and credit notes instead); no reason was found for discounts or stock adjustments (unverified depth). |
| Serial stock purchase to sale; block billing without a serial | Have | `ProductSerial` received at inward (`/receive`), sold per bill line, restored on cancel; bill save fails `Serials.CheckAsync` when a serialised line has no valid serial — [api/Catalogue/Serials.cs](backend/src/GroceryKhata.Api/Catalogue/Serials.cs); [LedgerService.Bills.cs](backend/src/GroceryKhata.Api/Ledger/LedgerService.Bills.cs) L218–221, L488, L601 |
| SKU spare parts + low-stock alerts | Have | Normal quantity items; "order today" list and 8 am Web Push — [api/Ledger/StockAlerts.cs](backend/src/GroceryKhata.Api/Ledger/StockAlerts.cs); [api/Catalogue/StockHealth.cs](backend/src/GroceryKhata.Api/Catalogue/StockHealth.cs) |
| Multi-location / godown | Partial | Godowns with transfers. Stock is one number per shop; godown share is derived and **bills sell only from the shelf** — [api/Catalogue/Godowns.cs](backend/src/GroceryKhata.Api/Catalogue/Godowns.cs) |
| Technician bags (van stock) | Missing | "Bags" in Godowns.cs is a sack count, not a technician location. A technician could be modelled as a godown (workaround). Technician trips with cash/advances exist — [api/Ledger/Trips.cs](backend/src/GroceryKhata.Api/Ledger/Trips.cs), [LedgerEntities.cs](backend/src/GroceryKhata.Api/Ledger/LedgerEntities.cs) L133 |
| Delivery: pickup / own delivery, recipient, OTP/signature | Partial | Serial "delivery" handover with checklist (`/{id}/delivery`, DeliveryCheckKeys) — [Serials.cs](backend/src/GroceryKhata.Api/Catalogue/Serials.cs). No recipient name, OTP or signature capture for sales was found. |
| Transport LR, vehicle, freight paid/to-pay, e-way no | Partial | All fields (`LrNo`, `VehicleNo`, `EwayBillNo`, `EwayValidUntil`, `Freight`, `FreightPaidBy`, LR photo) exist, but **only on purchase-order shipments** — [GoodsTracking.cs](backend/src/GroceryKhata.Api/Ledger/GoodsTracking.cs) L95–101. They could be reused for sales dispatch. |
| Status Packed / In transit / Delivered | Missing (sales) | Inbound orders have stages (placed/sent/confirmed/dispatched) — [GoodsTracking.cs](backend/src/GroceryKhata.Api/Ledger/GoodsTracking.cs). There is no outbound dispatch status. |
| Warranty auto-start from invoice + serial | Have | "Warranty runs from the sale date"; `WarrantyUntil` on the unit; company registration flag (`/{id}/registered`); free-service counter — [Serials.cs](backend/src/GroceryKhata.Api/Catalogue/Serials.cs) |
| Lookup by serial | Have | `/lookup` with exact match, then near matches (last digits, O/0 and I/L/1) — [Serials.cs](backend/src/GroceryKhata.Api/Catalogue/Serials.cs) |
| Lookup by phone | Partial | Jobs carry `CustomerPhone` — [api/Ledger/Jobs.cs](backend/src/GroceryKhata.Api/Ledger/Jobs.cs) L134. A dedicated phone-to-warranty search was not confirmed (unverified depth). |
| AMC with PM visits + renewal alerts | Partial | Fee bill, N visits spaced evenly, each visit is a job with parts from stock, renewal list — [api/Ledger/Amcs.cs](backend/src/GroceryKhata.Api/Ledger/Amcs.cs). **No comprehensive vs non-comprehensive type** (parts covered or not). |
| Service tickets, technician, parts from stock | Have | Job cards with serial, complaint, InWarranty, material/labour/other, status, deliver — [Jobs.cs](backend/src/GroceryKhata.Api/Ledger/Jobs.cs). AI job card from a technician's note, plus "money slipping" flags — [api/Ledger/ServiceAssistant.cs](backend/src/GroceryKhata.Api/Ledger/ServiceAssistant.cs). Technician assignment is via staff/sellers (unverified depth). |
| Free service invoice under warranty/AMC | Have | A job closes without a bill when price ≤ 0 and it is InWarranty, AMC or a free service — [Jobs.cs](backend/src/GroceryKhata.Api/Ledger/Jobs.cs) L465. Warranty claim on the company, aged — [api/Ledger/WarrantyClaims.cs](backend/src/GroceryKhata.Api/Ledger/WarrantyClaims.cs) |
| Roles: owner / counter staff / technician | Partial | Owner plus helpers with PIN and per-helper limits (`udhaar`, `reports`, `purchases`, `items`, `expenses`, `cancel`), supervisor flag — [api/Identity/StaffLimits.cs](backend/src/GroceryKhata.Api/Identity/StaffLimits.cs), [api/Shops/StaffEndpoints.cs](backend/src/GroceryKhata.Api/Shops/StaffEndpoints.cs), [api/Shops/Supervisor.cs](backend/src/GroceryKhata.Api/Shops/Supervisor.cs). **No technician role and no staff "request approval" flow**: PendingActions is for platform admins only — [api/Shops/PendingActions.cs](backend/src/GroceryKhata.Api/Shops/PendingActions.cs) |
| Sales/profit split machines/parts/service/AMC | Missing as a ready split | Per-job profit exists (Jobs.cs); general sales reports in [Reports.cs](backend/src/GroceryKhata.Api/Ledger/Reports.cs), [SalesInsights.cs](backend/src/GroceryKhata.Api/Ledger/SalesInsights.cs). A category split could be built from these (inference). |
| Serial lifecycle report | Partial | Serial entity tracks receive, sale, registration, delivery, free services and jobs; no separate report screen was found. |
| Receivables aging | Have | Three buckets per customer — [Reports.cs](backend/src/GroceryKhata.Api/Ledger/Reports.cs) L38, L157 |
| Low stock | Have | See StockAlerts.cs above |
| GSTR-1 / GSTR-3B; GSTR-2 | Have / Partial | GSTR-1 HSN table, 3B/CMP-08 — [GstReturns.cs](backend/src/GroceryKhata.Api/Ledger/GstReturns.cs); export in [GstExport.cs](backend/src/GroceryKhata.Api/Ledger/GstExport.cs). Purchase-side input credit is counted in 3B; no GSTR-2A/2B reconciliation file was found. |
| Keyboard / barcode billing | Have | Camera/scanner sheet and unknown-barcode flow — `frontend/src/components/ScanSheet.tsx`, `UnknownBarcode.tsx`, `api/Catalogue/Barcodes.cs`. Keyboard handling in `CustomerFinder.tsx`, `DataTable.tsx` (depth unverified). |
| A4 GST invoice with serials/warranty/LR/UPI QR | Partial | `frontend/src/components/PrintPage.tsx`, print settings in `api/Shops/PrintLook.cs`; serial is on the bill (Serials.cs). A UPI link appears in `frontend/src/lib/posters.ts`, `reports.ts`, `CustomerDisplay.tsx`. LR on the invoice is missing because sales have no LR. |
| 3-inch thermal | Have | ESC/POS and Bluetooth printer — `frontend/src/lib/escpos.ts`, `btPrinter.ts`, `paper.test.ts` |

### Inferences
- About 65–70% of the spec maps onto existing SalesService code. The dealer could plausibly be onboarded as a `SalesService` shop with a new trade preset, not a new product.
- The cheapest large wins are reusing the shipment fields (LR/vehicle/e-way/freight) on sales bills or challans, adding an e-way prompt when a bill is over ₹50,000 (inter- or intra-state rules vary by state), adding a `Reason` to AuditEntry and to discounts/stock adjustments, an AMC "type" flag, and a technician location for van stock.

### Gaps
- I did not run the app, so I could not confirm the UI coverage of phone-based warranty lookup, technician assignment on jobs, or what the A4 template prints.
- GSTR-2B reconciliation might exist under another name in PurchaseUploads/BillPhotos; not confirmed.

## 2. Existing shop types and what the three reports decided

### Takeaway
The shop types include `SalesService`, `Electrical`, `AgriEquipment` and `Jewellery`, among 19 types. The serial, warranty, AMC, claim and trip features were built for the sales-and-service and agri-dealer reports. Jewellery adds gold-specific pieces that are relevant to gold testers only as customers.

### Cited Findings
- Shop types in code: Kirana, Clothes, Medical, WaterSupply, Beauty, Woodwork, Toys, Sweets, SalesService, Restaurant, Paint, Lodge, Hardware, Electrical, Dairy, Banquet, AgriEquipment, Jewellery, BuildingMaterials — [api/Shops/ShopTypes.cs](backend/src/GroceryKhata.Api/Shops/ShopTypes.cs) and grep of `ShopType.*`
- "Electrical sales and service shop.md" decided on a "Sales & service" type built around the serial number: capture at inward, print with the warranty start on the bill, reuse for jobs, company warranty claims and AMC. Build order: serial buy/sell, then job with parts from stock, then warranty claim with ageing, then technician trip with advances; AMC and AI next. It also asked for whole-unit vs loose-spares stock, and "defective awaiting return" / "replacement received" states. Its market gap: Vyapar/myBillBook/Tally lack job cards/AMC, while FSM tools lack khata — [reports/Electrical sales and service shop.md](reports/Electrical%20sales%20and%20service%20shop.md). Built pieces match: Serials.cs, Jobs.cs (serial/InWarranty), WarrantyClaims.cs (with dispatch docket), Trips.cs, Amcs.cs, ServiceAssistant.cs (price-list photo AI, job note AI, flags).
- "Serial search and enquiry patterns.md" recommended putting serial search in a real form (Enter / scanner submits), normalised matching with partial and look-alike fallbacks, and a shop-level enquiry bar (Call/WhatsApp/Enquiry) — [reports/Serial search and enquiry patterns.md](reports/Serial%20search%20and%20enquiry%20patterns.md). Built: near-match lookup in Serials.cs.
- "Agriculture equipment dealer workshop.md" called for serialised stock, per-line GST rate (5% implements vs 18% labour after 22 Sep 2025), split/finance payments, a subsidy receivable, workshop job cards and an enquiry catalogue — [reports/Agriculture equipment dealer workshop.md](reports/Agriculture%20equipment%20dealer%20workshop.md). Built: Subsidies.cs, Serials pre-delivery handover checklist and free-service counter, Workshop.cs.
- The furniture/woodwork Jobs module is the base that service jobs reuse — [Jobs.cs](backend/src/GroceryKhata.Api/Ledger/Jobs.cs) header.

### Inferences
- A cash-machine dealer fits the electrical "Sales & service" model almost exactly: serialised machines, loose spares, service visits, AMC, company claims.

### Gaps
- I read only the opening ~3,500 characters of each report, so later "status / built" sections may list more.

## 3. Tech stack

### Takeaway
The stack is ASP.NET Core on .NET 10 (minimal APIs, EF Core with Npgsql/PostgreSQL), and a React 19 + TypeScript + Vite PWA frontend. The spec's "choose a stack" is already answered by the existing app.

### Cited Findings
- `<TargetFramework>net10.0</TargetFramework>`, `Npgsql.EntityFrameworkCore.PostgreSQL 10.0.3` — [api/GroceryKhata.Api.csproj](backend/src/GroceryKhata.Api/GroceryKhata.Api.csproj)
- react ^19.3.1, typescript ~6.0.3, vite ^8.3.4 — [frontend/package.json](frontend/package.json)
- Multi-tenant (`ITenantOwned`, TenantContext), audit interceptor, Web Push, Claude-based photo/AI readers, Razorpay — `api/Common/TenantContext.cs`, `api/Persistence/Audit.cs`, `api/Ledger/StockAlerts.cs`, `api/Ledger/InvoicePhotos.cs`, `api/Billing/RazorpayCheckout.cs`
- Docker demo deployment (untracked) — `deploy/demo/docker-compose.yml`

### Inferences
- Building on this stack keeps the existing GST, khata and serial work. A separate stack would mean rebuilding it.

### Gaps
- None material.
