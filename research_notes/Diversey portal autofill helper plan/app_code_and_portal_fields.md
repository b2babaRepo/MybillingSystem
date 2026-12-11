# Diversey portal auto-fill helper: what our code already has, and what is missing

Scope: a read-only look at the Grocery Khata repo (`C:\Users\Ravi Mishra\source\repos\Grocery_app`) and two of its notes, `reports/Diversey dealer sales portal.md` and `reports/Company claims build plan.md`. No website was opened, and no file other than this one was written.

All sources below are repo files, cited as `path:line`. "Portal report" means `reports/Diversey dealer sales portal.md`. API paths are relative to `backend/src/GroceryKhata.Api/` unless they start with `frontend/`, `reports/`, `deploy/` or `backend/tests/`.

---

## (a) Portal fields per invoice, and where each value comes from in our data

### Takeaway
Most of the Distributor Sales header fields and every core item-line field (item code, qty, rate, HSN, GST %, batch) already exist on `Bill`, `BillLine`, `Customer`, `SupplierItem` or `SaleDispatch`. Three things have no source at all:
- the portal **Party**, which must be an existing, approved record in the portal's own party master;
- the **Trn UOM and its conversion factor**;
- the portal-only header fields: Sales Type, Sales Person, Terms & Conditions, Currency, PO date and LR date.

The current `company-sales.csv` is close to the needed feed, with two problems: its "Master Rate" includes GST while its "Rate" does not, and its "Invoice Amount" is the whole bill, not just this company's lines.

### Cited Findings

**What the portal asks for (Distributor Sales, portal report section 3.4)**

Header fields (portal report lines 75-83):
- Unique Trn No and Trn No: the portal makes these.
- Trn Date, **Party** (the end customer) and Party Contact.
- **Sales Type**: Fresh, Against Order Received, or Against Unbilled Challans.
- Terms & Conditions, Sales Person, a "From Regional Office" tick, and Currency.
- Dispatch Mode, Dispatch Through, and LR No and Date.
- Customer P.O. No and Date. "whatsapp" is accepted as a PO.
- **Distributor Invoice No, Amount and Date.**
- Remarks, Trn Total, Surcharge Total, and GST on Surcharge Total.
- Buttons: Items, Post Tax Charges, Payment Terms, Check List and **Upload Doc** (attach a copy of the invoice).

Item-line fields (portal report lines 85-96):
- Item and Item Code.
- Item Master UOM, the chosen Trn UOM, and the UOM Conversion Factor.
- Trn UOM Master Rate, Discount %, Discount Amt, Trn UOM Order Rate, Trn UOM Qty and Trn UOM Item Total.
- Surcharge %, Surcharge Amount, and GST on Surcharge.
- The same values in the base UOM: Master Rate, Discount %, Discount Amt, Distributor Sales Rate, Quantity and Item Total.
- **TaxSet**, for example "S & C GST 18% HSN 34029051".
- "Add Batch" for each line.

How the form behaves:
- Mandatory lookups (green fields) work by typing the first letters and pressing TAB (portal report lines 41-43).
- Parties go through a two-step approval: first by the TM, then by the CS team (portal report lines 166-169).
- An automatic check flags "Distributor Invoice Amount Not Matching With DERP Invoice Amount" (portal report lines 98-100).

**Where each value comes from in our app**

Header fields:

| Portal field | Our source | Status |
|---|---|---|
| Trn Date / Distributor Invoice Date | `Bill.OccurredAt` (`Ledger/LedgerEntities.cs:241`), converted to an India date with `IndiaTime.DayOf`, as in `Ledger/CompanyClaims.cs:512` | Have |
| Distributor Invoice No | `Bill.BillNo`, built by `Bill.No(prefix, year, number)` (`Ledger/LedgerEntities.cs:221-224`). Examples: "2026-27/0457", "MB/2026-27/0457" | Have |
| Distributor Invoice Amount | `Bill.Total` (`Ledger/LedgerEntities.cs:203`) is the whole bill. The total of this company's lines (GST included, goods taken back removed) is already worked out in `CompanyClaimInsights.BillsAsync` (`Ledger/CompanyClaimInsights.cs:109-110`) | Have; need to decide which figure the portal expects (see Gaps) |
| Party | `Bill.CustomerId` → `Customer.Name` (`Ledger/LedgerEntities.cs:10`). The portal needs its **own** party master entry; we store no portal party name or code | **Missing mapping** |
| Party Contact | `Customer.Phone` (`Ledger/LedgerEntities.cs:19`) | Have, but optional on our side |
| Party GSTIN (for matching the party) | `Bill.BuyerGstin` (`Ledger/LedgerEntities.cs:292-293`) and `Customer.Gstin` (`Ledger/LedgerEntities.cs:75-76`) | Have |
| Party address / state | `Customer.Address` (`:82-83`), `Customer.State` (`:38`), `Bill.PlaceOfSupply` (`:301-303`) | Have. We have no separate city or pincode on `Customer` |
| Sales Type (Fresh / Against Order / Against Challan) | Can be inferred: `Challan.InvoiceId` (`Ledger/Trades.cs` Challan class, around line 38) links a challan to its bill; `SaleOrder.BillIds` JSON (`Ledger/SaleOrders.cs:38`) links an order to its bills | Derivable; nothing stores it |
| Customer PO No | `Bill.Fields`, a JSON list of {label, value} pairs (`Ledger/LedgerEntities.cs:226-227`; `Ledger/BillFields.cs:6-55`). The shop's own labels live in `Shop.BillFields` (`Shops/Shop.cs:50`). The label is free text such as "PO no.", so the helper would have to match labels | Partial: no fixed key |
| Customer PO Date | Nothing | **Missing** |
| Dispatch Mode | `SaleDispatch.Mode` holds Pickup, OwnDelivery or Transport (`Ledger/SaleDispatches.cs:9-14, 51`). The portal's values are Courier, Road, Air or Sea, so a mapping is needed | Partial |
| Dispatch Through | `SaleDispatch.Transporter` (`Ledger/SaleDispatches.cs:55`) | Have, when a dispatch was recorded |
| LR No | `SaleDispatch.LrNo` (`Ledger/SaleDispatches.cs:57`); the vehicle is in `VehicleNo` (`:59`) and `Bill.VehicleNumber` (`Ledger/LedgerEntities.cs:251`) | Have |
| LR Date | No field. `SaleDispatch.DispatchedAt` (`:73`) is the closest substitute | Missing; a substitute exists |
| Sales Person | `BillLine.SalespersonId` (`Ledger/LedgerEntities.cs:341`) is per line, not per bill, and points to our user, not to the portal's sales-person list | Missing mapping |
| Terms & Conditions, Currency, From Regional Office | Nothing (always INR) | Fixed defaults per company, to be configured |
| Remarks | Could carry our bill number, or `Bill.DiscountReason` (`:266`) | Optional |
| Upload Doc (invoice copy) | Bills can be shared publicly through `/api/v1/bill/{slug}/{id}` (`Ledger/BillLinks.cs:27`). No server-side bill PDF endpoint was found | Gap: the helper needs a PDF or image file to upload |

Item-line fields:

| Portal field | Our source | Status |
|---|---|---|
| Item Code | `SupplierItem.SupplierCode` (`Ledger/SupplierItems.cs:24`). Only rows that have claim prices (`Dp` or `ListPrice` set) count (`Ledger/CompanyClaims.cs:481`) | Have |
| Item name | `BillLine.Name` (`Ledger/LedgerEntities.cs:321`) | Have |
| Quantity | `BillLine.Quantity` (`:323`), minus quantities on credit notes (`Ledger/CompanyClaims.cs:495-499`) | Have |
| UOM (ours) | `BillLine.Unit`, the `Unit` enum: Piece, Kg, Litre, Box and so on (`Catalogue/Product.cs:204-229`). The CSV writes it in lower case (`Ledger/CompanyClaims.cs:513`) | Have |
| Item Master UOM / Trn UOM / Conversion Factor | Nothing ties our unit to the portal's UOM. `SupplierItem.CaseQty`, the units in one case (`Ledger/SupplierItems.cs:26-27`), and `Product.PackSize`/`PackUnit`/`PurchaseUnit` (`Catalogue/Product.cs:27-42`) are possible inputs. The portal example "TASKI R2 2×5 L" with qty 2.5 (portal report lines 121, 142) suggests the portal's base UOM is a case | **Missing mapping** |
| Master Rate | The CSV uses `ListPrice ?? UnitPrice` (`Ledger/CompanyClaims.cs:508`). `BillLine.UnitPrice` **includes GST** (`Ledger/LedgerEntities.cs:359`). The company's ECP before GST is `SupplierItem.ListPrice` (`Ledger/SupplierItems.cs:35-36`) | Inconsistent (see Inferences) |
| Discount % / Discount Amt | CSV columns built from the GST-inclusive list price minus the unit price (`Ledger/CompanyClaims.cs:509, 515`) | Inconsistent |
| Order Rate / Distributor Sales Rate | Price before GST = `(TaxableValue ?? Amount) / Quantity` (`Ledger/CompanyClaims.cs:516`; the same formula is used for claims at `:266`) | Have |
| Item Total | Before GST: `BillLine.TaxableValue` (`Ledger/LedgerEntities.cs:360`). After GST: `BillLine.Amount` (`:343`) | Have |
| TaxSet (GST % + HSN, S&C or IGST) | `BillLine.GstRate` and `HsnCode` (`:346-348`); `Cgst`/`Sgst`/`Igst` (`:362-366`) show whether the line was intra-state or inter-state | Have the inputs; the label text still has to be built |
| Batch | `BillLine.Batch` (`:357`) | Have |
| Surcharge %, amount and GST | Nothing | Not used by us; leave blank or 0 |

**The export we already have**
- `GET /api/v1/suppliers/{id}/company-sales.csv?from&to` requires `ShopOwner` (`Ledger/CompanyClaims.cs:202`). It is built at `:468-521`.
- Columns (`:504`): Party, Party Phone, Party GSTIN, Invoice No, Invoice Date, Invoice Amount, Item Code, Item Name, HSN, GST %, Unit, Qty, Returned Qty, Master Rate, Discount %, Discount Amt, Rate, Taxable Value, GST Amount, Item Total.
- It leaves out cancelled bills and other companies' lines (`:486`). Bills with no customer are labelled "Walk-in" (`:511`).
- Dates are dd-MM-yyyy (`:424`). The file is UTF-8 with a byte-order mark (`:430-431`).
- The date range is checked by `PeriodProblem`: at most 100 days, and not starting in the future (`:191, 209-212`).
- The frontend downloads it from `frontend/src/components/CompanyClaims.tsx:138`.

### Inferences
- The helper should get **structured JSON** (one object per invoice, with header and lines), not the CSV. The CSV mixes rates with and without GST, has no bill or line IDs to report status against, and repeats header data on every line.
- **Master Rate** for the portal should be `SupplierItem.ListPrice` (ECP before GST), or it should be left for the portal to fill from its own item master. Discount should then be worked out against the price before GST. The current CSV takes `BillLine.ListPrice`/`UnitPrice`, which include GST, so its Master Rate and Discount columns do not match its Rate column, which excludes GST.
- **Invoice Amount**: the portal's Trn Total covers only the company's items, so a mixed bill typed with `Bill.Total` will always trip the "Invoice Amount Not Matching" check. The helper should probably send the company-only total (the formula at `CompanyClaimInsights.cs:109-110`). This needs to be confirmed against what Diversey expects.
- Walk-in bills (`CustomerId == null`) cannot be reported, because the portal requires a party. The helper must list them as "needs a party" and skip them.
- Our quantities can be fractional (the portal's 2.5 is a fraction of a case). Converting needs a factor for each company item: portal qty = our qty ÷ factor, and portal rate = our rate × factor.

### Gaps
- The exact behaviour of the portal fields could not be checked, because the portal was not opened (as instructed). Unknown: which header fields are mandatory beyond Party, Date and Invoice No/Amount; whether Master Rate is filled automatically from the portal's item master; whether Trn Total includes GST (the report shows ₹20,685.90 but does not say).
- The control IDs and lookup behaviour of the portal's ASP.NET WebForms pages are not recorded in any note.
- The "Upload Doc" file format (PDF or image) and size limit are unknown. We have no server-generated invoice PDF to hand the helper.

---

## (b) Backend endpoints, entities and auth we can reuse

### Takeaway
Billing data, company item codes, claim lines and a per-claim "entered in portal" tick all exist. Every claim endpoint requires the **ShopOwner** policy, and shop isolation is enforced twice: by a token claim with an EF query filter, and by Postgres row-level security. Our only long-lived, non-user credential is the **mall feed key** (`gkm_…`, stored as a hash, scoped to one shop, read-only). That is the closest model for a helper token. No API key, device pairing or scoped-token system exists for ordinary shop APIs.

### Cited Findings

**Claims and their endpoints**
- `CompanyClaims.MapCompanyClaims` (`Ledger/CompanyClaims.cs:193-204`), all under `/api/v1/suppliers/{id}/claims` with `ShopOwner`:
  - list, preview, make, get and delete a claim;
  - `claim-sheet.csv`;
  - `company-sales.csv`.
- `GatherAsync` (`:220-296`) is the shared query for "this company's lines in a period". It leaves out cancelled bills, takes off credit-note quantities, applies the claim-price dates and rules, and skips lines already claimed.
- `CompanyClaimLine` (`:102-152`) is a frozen copy of each line: `BillId`, `BillLineNo`, `BillNo`, `BillDate`, `Customer` (name only), `Code`, `Rate`, `Quantity`, `Dp`, `ListPrice`, and so on. A unique index stops the same bill line being claimed twice under one rule (`Persistence/AppDbContext.Ledger.cs:131-132`).
- The claim status flow is in `Ledger/CompanyClaimFlow.cs:41-47`: raise, step, approve, receive, reject, and `GET /api/v1/company-claims/open`.

**The existing portal check (`CompanyClaimBill`)**
- `CompanyClaimBill` (`Ledger/CompanyClaimInsights.cs:13-25`) stores `ClaimId`, `BillId`, `EnteredOn` and `PortalAmount`.
- It has a unique index on (ShopId, ClaimId, BillId) (`Persistence/AppDbContext.Ledger.cs:95-102`), and its table is `company_claim_bills` with row-level security on (`Persistence/Migrations/20261204095723_ClaimBillChecks.cs:50`).
- `GET .../claims/{claimId}/bills` and `PUT .../claims/{claimId}/bills/{billId}` (`Ledger/CompanyClaimInsights.cs:60-61, 89-156`) show each bill's company total and flag a mismatch when the portal amount is more than ₹1 off (`MatchTolerance`, `:53`).
- The frontend for it is `frontend/src/components/ClaimPortalCheck.tsx:21, 27`.

**Other claim endpoints**
- Claim prices: `/api/v1/suppliers/{id}/claim-prices` (GET, PUT `/{productId}`, POST `/import`) (`Ledger/ClaimPrices.cs:41-44`).
- Claim rules: `/api/v1/suppliers/{id}/claim-rules` (`Ledger/ClaimRules.cs:123-127`).
- Bill hints: `/api/v1/company-claims/hints`. Dashboard: `/api/v1/company-claims/dashboard` (`Ledger/CompanyClaimInsights.cs:58-59`).
- All of these are registered in `Program.cs:142-146`.

**Entities**
- `Supplier`: `GivesClaims`, `ClaimSteps`, `ClaimPeriod` ("month" or "quarter") and `DefaultMarginPercent` (`Ledger/Suppliers.cs:35-44`); `Gstin` (`:21`).
- `SupplierItem` (`Ledger/SupplierItems.cs:14-48`) has one row per (supplier, product), holding `SupplierCode`, `CaseQty`, `MinQty`, `Dp`, `ListPrice`, `MarginPercent`, `ClaimFrom` and `ClaimTo`.
- `Bill` (`Ledger/LedgerEntities.cs:196-307`) and `BillLine` (`:309-367`). `Customer` (`:6-84`).
- `Product`: `Unit`, `GstRate`, `HsnCode`, `PackSize` and `CaseQty`-like fields (`Catalogue/Product.cs:5-80`).
- `SaleDispatch` (`Ledger/SaleDispatches.cs:43-78`). `Challan` with `InvoiceId` (`Ledger/Trades.cs:17+`). `SaleOrder.BillIds` (`Ledger/SaleOrders.cs:16-38`).
- `Shop.State` (`Shops/Shop.cs:133`), `Shop.Gstin` (`:172`) and `Shop.BillFields` (`:50`). These are needed to decide between S&C GST and IGST.

**Bill reading endpoints**
- `GET /api/v1/bills/{id}` (`Ledger/LedgerEndpoints.cs:33-34`) returns `BillView`. Its lines are `BillLineDto` (`Ledger/LedgerModels.cs:105-106`): name, qty, unit, unit price, amount, GST rate, HSN, taxable value, CGST/SGST/IGST, batch and list price. It has **no** `LineNo` and **no** supplier code.
- `GET /api/v1/bills/list` and `/bills/find` (`Ledger/BillFinder.cs:27-28`) need `ShopMember` and return at most 2000 rows.

**Auth and shop isolation**
- Access tokens are JWT (HS256) with the claims `sub`, `shop_id`, `mid`, `role`, `pin`, `platform_admin` and `sid` (`Identity/Tokens.cs:11-28`). They last 30 minutes by default (`Identity/Tokens.cs:105`). Refresh tokens last 90 days (`:114`).
- `RefreshToken` (`Identity/IdentityEntities.cs:136-162`) is stored as a hash, rotated on every use, and reuse of an old one revokes all of the user's tokens. It is tied to an optional `MembershipId` and has a `PinOnly` flag. It has **no device name, no scope and no label**.
- Policies (`Identity/AuthSetup.cs:53-71`):
  - The fallback and default policy refuses PIN-only sessions.
  - `ShopMember` needs the `shop_id` and `mid` claims.
  - `ShopOwner` needs role=owner, or role=accountant on read-only methods only (GET).
- `TenantMiddleware` (`Identity/TenantMiddleware.cs:11-79`):
  - takes the shop **only from the token's `shop_id` claim**;
  - checks on every request, through `ShopAccessChecker`, that the user, membership and shop are all still active (`:89-101`);
  - applies the owner's staff limits (`StaffLimits.Blocks`, `:59`);
  - reads an `X-Change-Reason` header for the audit log (`:57-58`).
- Shop isolation:
  - an EF query filter on `ShopId` for every `ITenantOwned` entity (`Persistence/AppDbContext.cs:421-431`);
  - Postgres row-level security with the policy `shop_isolation`, using `current_setting('app.shop_id')` (`Persistence/MigrationExtensions.cs:6-20`);
  - `app.shop_id` and `app.user_id` are set when each connection opens (`Persistence/Interceptors/Interceptors.cs:88-94`);
  - the company-claim migrations already turn row-level security on (`Persistence/Migrations/20261204083302_CompanyClaims.cs:105`, `20261204092150_ClaimStatus.cs:95`).

**The mall feed key: the existing pattern for a non-user credential**
- `MallFeed` (`Ledger/MallFeed.cs:12-40`) is deliberately kept **outside** row-level security, because the key itself says which shop it belongs to.
- The key is `"gkm_" + 24 random bytes in hex` (`:153`). Only `KeyPrefix` and the SHA-256 `KeyHash` are stored (`:126, 154`). It can be revoked (`RevokedAt`) and records `LastUsedAt`. A shop can have at most 5 active keys (`:148`).
- `OpenAsync` (`:180-204`) reads the key from the `X-…` key header or `Authorization: Bearer gkm_…`, checks the hash and that the shop is active, then calls `tenant.SetShop(feed.ShopId)`.
- The endpoints are `AllowAnonymous` and rate-limited (`:118-120`). The owner manages keys under `/api/v1/mall-feeds` (`:108-116`).

**Other device-like records**
- `Terminal` (`Shops/Terminals.cs:13-34`) is a registered till: a code (T01…), a name, active or off, and `LastBillAt`. The owner registers it (`:46-53`). It carries **no credential**.
- `PushDevice` (`Ledger/StockAlerts.cs:12-24`) stores web-push endpoints for each user.

**Audit**
- `AuditEntry` (`Persistence/Audit.cs:18-37`) records who changed what on records that are edited in place: table, record, action, changes as JSON, and the reason. It is written by `AuditInterceptor` (`:42`).

**Tests and demo data**
- `backend/tests/GroceryKhata.Api.Tests/CompanyClaimsTests.cs` exists.
- The demo seed is `deploy/demo/seed-claims.mjs` (company claims build plan, lines 174-177).

### Inferences
- The helper's read API can reuse `CompanyClaims.GatherAsync`-style queries: same filters, same credit-note handling. It should **not** add the claim rules, though. The portal wants **every** sale of the company's items, not only the lines that earn a claim. `company-sales.csv` already does this correctly: it filters only on items with claim prices, not on rules.
- The best pattern for the helper credential is `MallFeed`: a random prefixed key, stored as a hash, scoped to one shop, revocable, with last-used tracking, and a tenant set from the key. It would need a narrower scope (one company, the read-invoices and mark-reported routes only) and pairing on top.
- Using an owner's refresh token on the helper PC would give it full owner rights for 90 days, with rotation that breaks if two clients share the token. That is not suitable.

### Gaps
- There is no bill PDF or print endpoint on the server (none found by search). If the helper must use "Upload Doc", a PDF has to be produced either on the server or by the helper from the public bill link.
- I did not confirm whether `ReadOnlyAccess` (`Identity/ReadOnlyAccess.cs`) or `StaffLimits` could limit a staff membership to only the helper routes. `StaffLimits` is a block-list, not an allow-list (`Identity/TenantMiddleware.cs:55-59`).

---

## (c) and (d) Gaps to add, with proposed files and names

### Takeaway
Five additions are needed:
1. a per-bill, per-company "reported" record that does not depend on claims;
2. a customer-to-portal-party map;
3. a company-item UOM map;
4. a paired, scoped helper credential;
5. helper run logs with links to screenshots.

Each one fits the existing patterns: `ITenantOwned` entities, `EnableShopIsolation` in the migration, owner-policy endpoints, and the `MallFeed` key model.

### Cited Findings (what exists that each gap touches)

1. **Reported status.** Today's `CompanyClaimBill` is tied to a **claim** (`ClaimId`, `Ledger/CompanyClaimInsights.cs:17`). Its mark endpoint returns NotFound unless the bill is already a line of that claim (`:126-130`). But in the portal, sales are entered **before** the monthly claim; the claim grid is filled from those Distributor Sales (portal report line 114). So reporting cannot wait for a claim to exist.
2. **Party map.** `Customer` has `Name`, `Phone`, `Gstin`, `Address` and `State`, but no portal code (`Ledger/LedgerEntities.cs:6-84`). The claim lines copy only the customer's name (`Ledger/CompanyClaims.cs:252, 287`).
3. **UOM map.** `SupplierItem` has `SupplierCode` and `CaseQty` but no portal UOM or conversion factor (`Ledger/SupplierItems.cs:24-27`).
4. **Helper credential.** No API-key or device-token table exists for shop APIs. `MallFeed` (`Ledger/MallFeed.cs`) is the only keyed access, and `Terminal` (`Shops/Terminals.cs`) is the only registered device.
5. **Run logs.** Nothing exists. Pictures are stored as `byte[]` in Postgres elsewhere: `ProductImage.Data` (`Catalogue/ProductImages.cs:13-27`), checked by `Common/Photos.cs:9-21`. There is no blob store.

### Inferences: proposed additions (names follow repo conventions)

**1. Per-bill, per-company reported status: new entity `CompanyBillReport` (ITenantOwned)**
- File: `Ledger/CompanyBillReports.cs`. Table: `company_bill_reports`.
- Columns:
  - `ShopId`, `SupplierId`, `BillId`;
  - `Status`: pending, filled (stopped before Submit), reported, failed, or skipped;
  - `PortalTrnNo` (for example "SA261"), `PortalAmount`, `CompanyTotal` (as sent);
  - `ReportedOn`, `ReportedByUserId`, `RunId?`, `Note`.
- Unique index on (ShopId, SupplierId, BillId).
- Make the existing `CompanyClaimBill` read from it, or replace it: `ClaimBillsDto.Entered`/`PortalAmount` would come from `CompanyBillReport` where SupplierId = the claim's company.
- Endpoints (`ShopOwner` and the helper scope):
  - `GET /api/v1/suppliers/{id}/portal-sales?from&to&status=pending` returns JSON invoices (header plus lines with `LineNo`, code, portal UOM and factor, rates before GST, tax-set label, company total);
  - `PUT /api/v1/suppliers/{id}/portal-sales/{billId}` records status, portal Trn No and amount.
- A bill edited or cancelled after it was reported should be flagged. Bills keep `CancelledAt` (`Ledger/LedgerEntities.cs:284`); credit notes reduce quantities.

**2. Customer-to-portal-party map: `CompanyParty`**
- File: `Ledger/CompanyParties.cs`. Table: `company_parties`.
- Columns: `ShopId`, `SupplierId`, `CustomerId`, `PortalPartyName` (the text the helper types before TAB), `PortalPartyCode?`, `PortalContact?`, `Approved` (whether the portal's two-step approval is done), `LastUsedAt`.
- Unique index on (ShopId, SupplierId, CustomerId).
- It is per company because each principal's portal has its own party master.
- Fill it from a party list exported from the portal (its "Distributor Party" report, portal report line 199), matched on GSTIN or name. A bill whose customer has no mapping is returned as "needs party".

**3. UOM map: extend `SupplierItem` (no new table)**
- New columns: `PortalUom` (string, for example "CASE" or "CAN"), `PortalFactor` (decimal: our units in one portal unit), and an optional `PortalItemName`.
- Migration: `Persistence/Migrations/<ts>_PortalItemUom.cs`.
- Edit them in the existing claim-prices screen (`frontend/src/components/ClaimPrices.tsx`, which uses `Ledger/ClaimPrices.cs`) and its CSV import (`Ledger/ClaimPrices.cs:44`).
- Rule: portal qty = `BillLine.Quantity` ÷ `PortalFactor`; portal rate = rate before GST × `PortalFactor`.

**4. Helper device pairing and scoped token: `HelperDevice`, modelled on `MallFeed`**
- File: `Shops/HelperDevices.cs` (or `Ledger/PortalHelper.cs`). Table: `helper_devices`.
- Keep it outside row-level security, as `MallFeed` is, so the key can be looked up before a shop is chosen.
- Columns:
  - `ShopId`, `Name` (for example "Office PC");
  - `SupplierIds` (the companies it may read), `Scopes` (for example `portal-sales:read`, `portal-sales:report`);
  - `KeyPrefix`, `KeyHash` (SHA-256 via `Secrets.Sha256Hex`, as at `Ledger/MallFeed.cs:126`);
  - `PairCodeHash`, `PairCodeExpiresAt`, `PairedAt`, `RevokedAt`, `LastUsedAt`, `LastIp`, `CreatedByUserId`.
- Pairing flow:
  1. The owner calls `POST /api/v1/helper-devices` (`ShopOwner`) and gets a short code valid for 10 minutes.
  2. The helper calls `POST /api/helper/v1/pair {code}` (anonymous, under `AuthRateLimit`) and receives a key such as `gkh_…`, shown once.
  3. The helper then sends `Authorization: Bearer gkh_…` to `/api/helper/v1/...`.
  4. Server-side, an `OpenAsync`-style check (like `Ledger/MallFeed.cs:180-204`) runs `tenant.SetShop(device.ShopId)` and enforces the scopes and the supplier list.
- `TenantContext` also needs a user for `app.user_id` and audit. Use `CreatedByUserId`, or a "helper" marker.
- Revoke: `POST /api/v1/helper-devices/{id}/revoke`.
- Do **not** reuse refresh tokens: they are owner-wide, last 90 days, and are rotated on every use (`Identity/IdentityEntities.cs:132-162`, `Identity/Tokens.cs:114`).

**5. Run logs and screenshot references: `PortalRun` and `PortalRunItem`**
- File: `Ledger/PortalRuns.cs`. Tables: `portal_runs` and `portal_run_items` (ITenantOwned, with `EnableShopIsolation`).
- `PortalRun`: `SupplierId`, `DeviceId`, `From`/`To`, `StartedAt`/`EndedAt`, `HelperVersion`, `Status`, `Counts`.
- `PortalRunItem`: `RunId`, `BillId`, `Step` (header, lines, total-check, stopped-before-submit), `Result`, `Message`, `PortalTrnNo`, `PortalTotal`, `ScreenshotRef`.
- `ScreenshotRef`: either a path on the helper PC only (for privacy, since portal screens show customer data), or a `byte[]` thumbnail capped in size, as `ProductImage.ThumbData` does (`Catalogue/ProductImages.cs:27`).
- Endpoints: `POST /api/helper/v1/runs`, `POST /api/helper/v1/runs/{id}/items`, and `GET /api/v1/suppliers/{id}/portal-runs` (`ShopOwner`).

**6. Smaller additions**
- **Tax-set label.** Build "S & C GST {rate}% HSN {hsn}" or "IGST {rate}% HSN {hsn}". Use IGST when `BillLine.Igst` > 0; it is set when `Bill.PlaceOfSupply` differs from `Shop.State`.
- **Sales Type.** Derive it: a `Challan` with `InvoiceId = bill.Id` means Against Unbilled Challans; `SaleOrder.BillIds` containing the bill means Against Order Received; anything else is Fresh.
- **Customer PO.** Either a per-company setting naming which `Shop.BillFields` label holds the PO number, or fixed `CustomerPoNo`/`CustomerPoDate` fields on `Bill`.
- **Per-company portal defaults on `Supplier`.** Add `PortalUrl`, `PortalKind` ("ebizwiz"), and default Sales Person, Terms & Conditions, Dispatch Mode mapping and Remarks template. These can be JSON in one column, `PortalSettings`.
- **Fix `company-sales.csv`.** Master Rate and Discount should come from `SupplierItem.ListPrice` (before GST) (`Ledger/CompanyClaims.cs:508-509`). Add a "Company Invoice Total" column beside the whole-bill `Invoice Amount`.
- **Tests and UI.** Extend `backend/tests/GroceryKhata.Api.Tests/CompanyClaimsTests.cs`. Add owner screens beside `frontend/src/components/CompanyClaims.tsx` and `ClaimPortalCheck.tsx`, with strings in `frontend/src/i18n/enMore.ts`, `hiMore.ts` and `guMore.ts`.

### Gaps
- Whether to keep screenshots on the server at all is a product and privacy decision. They would contain third-party customer data from the portal.
- The portal's UOM codes and conversion factors for each Diversey item are not recorded anywhere in the repo. They must be read from the portal's item master or its "UOM Conversion" master (portal report line 173).
- How the helper reads back the portal's Trn No and Trn Total after filling (before Submit) depends on the portal's DOM, which is not documented.
