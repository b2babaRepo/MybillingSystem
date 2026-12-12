# Apna Kaarobar: hardware, sanitary, paint and building-material features (code audit, 8 Dec 2026)

Paths are relative to the repo root. B = backend/src/GroceryKhata.Api, F = frontend/src. This was a read-only audit using grep and partial file reads. Claims marked "(name only)" mean a file or endpoint exists but its logic was not read.

## Shop types, menus and items

### Takeaway
Hardware, building material and paint are their own trades, each with a category tree. Hardware and building material share one tree. Items support bags or cartons, weight, size and colour, barcodes, MRP and wholesale pricing. There is no Brand or Company field on Product. Size, amps and coil length are written inside the item name.

### Cited Findings
- Trade keys: `hardware` and `building_materials` both use the HARDWARE tree, and `paint` uses the PAINT tree — F/lib/tradeMenus.ts:515-517. Shared trees are de-duplicated in the menu — tradeMenus.ts:533.
- HARDWARE departments: fittings, locks, doors (about line 160), tools (hand, power, farm; :164-168), plumbing and sanitary with pipe kinds PVC, CPVC, UPVC, GI and taps (:169-172), and building material (cement, sariya and steel, bricks, sand, roofing sheets, wire and mesh; :173-180). Wood-hardware ("fittings, polish & labour") — :360.
- PAINT departments: interior emulsion with luxury, premium and economy kinds (keyword regexes for Royale, Apcolite, Tractor and others), distemper, exterior, enamel and wood finish, primer, putty and white cement — tradeMenus.ts:183-200.
- Home screen: an owner whose trade is a commission type sees a "Painters" tile — F/screens/HomeScreen.tsx:159.
- Master list: an earlier report says 337 paint rows and 319 hardware rows exist in B/Catalogue/MasterItems.cs — reports/Hardware and paint shop strategy.md:3.
- `BagSize` counts bags (bori) or cartons beside the base unit — B/Catalogue/Product.cs:28-34. `PurchaseUnit` (carton or strip) — :37. `WeightKg` per unit, used for lorry load and splitting freight — :40.
- `Mrp` — Product.cs:145. `WholesalePrice` and `WholesaleMinQty` — :148-153. `BagPrice` is the price of a sealed bag — :156-159.
- `Barcode` — Product.cs:180. `ExtraBarcodes[]` must be unique per shop — :184-186.
- `StyleName`, `Size` and `Colour` group variants, but each variant is its own product — Product.cs:168-177. A size x colour quantity grid on the sale bill was added in commit 00e413f.
- `TracksSerials`, `WarrantyMonths` and `FreeServices` — Product.cs:128-135. B/Catalogue/Serials.cs and F/screens/SerialsScreen.tsx exist (name only).
- `MaxStock`, the Marg-style maximum level — Product.cs:~121. `ReorderLevel` drives the low-stock filter — B/Catalogue/StockService.cs:33.
- Gap: Product.cs has no Brand or Company field (grep found none). The only "CompanyRef" is on CompanyClaim — B/Ledger/CompanyClaims.cs:36. Electrical and hardware size fields are missing, and the menu chips read the size from the name — reports/Hardware paint and water menu.md:87-89.

## Pricing

### Takeaway
The app has price groups (contractor and dealer as % off list), a per-customer discount %, party-wise item rates, wholesale price above a minimum quantity, bag price, batch rates A/B/C, dated sale offers, and brand-wide % repricing.

### Cited Findings
- `Customer.PriceGroup` is "contractor" or "dealer", and null means retail — B/Ledger/LedgerEntities.cs:46-47. `Customer.DiscountPercent` is the Marg-style party discount — :49-53.
- The bill prices itself. The customer's own % comes first, then the shop's `ContractorDiscountPercent` or `DealerDiscountPercent`. A helper may bill at the group price — B/Ledger/LedgerService.Bills.cs:30-36.
- `CustomerItemRate` is a per-customer, per-item rate — B/Ledger/Trades.cs:111-125. It is used on the bill (LedgerService.Bills.cs) and was added in commit 1d5808d.
- `Batch.RateA/RateB/RateC` — B/Catalogue/Batches.cs:38-40, 60.
- `SaleOffer` has kind, value, dates, and category or item scope — B/Ledger/SaleOffers.cs:42-109. B/Ledger/Promotions.cs also exists (name only). Buy-X-get-Y is missing — reports/Marg vs app clothes shop gaps.md (Schemes row).
- Brand or category % price change, and a company price list from CSV, live on the Today's rates screen — reports/Hardware and paint shop strategy.md:79-89, F/screens/RatesScreen.tsx. This needs checking: with no Brand field, "brand" probably means category or a name match.

## Paint-specific

### Takeaway
The app has painters with a commission %, painter tags on bills, a payout ledger, a tinted-tin line with shade code, shade history and "repeat last shade", a paint quotation from wall area, and a reward-points slip. Colourant stock deducted by shade recipe is not built.

### Cited Findings
- `Painter` (name, phone, CommissionPercent) — B/Ledger/Trades.cs:47-56. `PainterPayout` (amount, date, mode) — :59-74. `Bill.PainterId` — LedgerEntities.cs:293.
- `ShadeHistoryDto` holds the base tin, shade code and rate — Trades.cs:79-81. The endpoint is `GET /customers/{id}/shades` — :181. The tinted-tin line is on F/screens/TradeBill.tsx.
- The paint quotation calculates rooms, openings, coats and coverage, then picks the cheapest tin mix — F/screens/PaintQuote.tsx, listed in strategy.md:86.
- Commission is a % of the whole bill. Per-brand or per-litre commission was flagged as missing in strategy.md:34, and no newer code for it was seen.
- Still open: colourant stock by shade — strategy.md:91.

## Selling

### Takeaway
The app covers estimate, then challan in parts, then one invoice for many challans, with site and vehicle on each. It also has credit limits enforced on the server, cheques, reminders, sale orders, and e-way bill and e-invoice JSON exports. It does not connect to the GSP or IRP.

### Cited Findings
- Estimates (quotations), including for walk-ins — B/Ledger/Estimates.cs:65-69 (list, get, add, billed, cancel). F/screens/EstimatesScreen.tsx.
- `Challan` has `EstimateId`, so an estimate shows what has been delivered and what is left — Trades.cs:17-44. `ChallanRequest` carries Site, VehicleNumber and PlaceOfSupply — :83. Many challans become one invoice, and all must be for one customer — :89, 331-363. Challans are a Pro "Trade" feature — :152-154.
- `Bill.Site` and `Bill.VehicleNumber` — LedgerEntities.cs:264-268. `SiteTotal` gives bills, amount billed and open challans per site — Trades.cs:133.
- `CreditLimit`, and `CreditLimitMode` "staff" (default: helpers are stopped, the owner decides) — LedgerEntities.cs:26-32. Server check confirmed in strategy.md:81.
- Cheques with clear and bounce — B/Ledger/Cheques.cs:26-31. A post-dated cheque concept was not found (grep "Pdc" matched nothing).
- Reminders: `GET /reminders/today` — B/Ledger/Reminders.cs:72. Due-reminder marking — Reports.cs:219. `LastDueReminderOn` — LedgerEntities.cs:41.
- E-way bill JSON — B/Ledger/EwayBill.cs:26. E-way bill and e-invoice (IRP schema 1.1) JSON — B/Ledger/GstDocuments.cs:10-19, 74. The comments say no IRN or EWB number is fetched without a GSP account — EwayBill.cs:15, GstDocuments.cs:11.
- Sale orders — F/screens/SaleOrdersScreen.tsx (name only). Dispatch: B/Ledger/SaleDispatches.cs (name only). Handover proofs: B/Ledger/HandoverProofs.cs.
- Sale returns through credit notes and bill-less returns — B/Ledger/CreditNotes.cs and B/Ledger/SaleReturns.cs (per clothes gaps report). Free quantity on credit notes is uncommitted work in progress (git status).
- Gap carried forward: returns are not limited to items actually sent to that site — strategy.md:9. No later code for this was seen.

## Buying

### Takeaway
The app covers purchase orders (with import and register), goods receipts with godown, vehicle and short claims, landed charges, supplier returns with debit or credit notes, consignment (sale or return), company claims and brand schemes.

### Cited Findings
- Purchase orders: list, create, place, close, cancel, import and register — B/Ledger/PurchaseOrders.cs:133-140. F/screens/SupplierOrders.tsx.
- Goods receipts: add, cancel and short-claim — B/Ledger/GoodsReceipts.cs:92-95.
- Supplier purchase bill: `LandedChargeRequest` charges, `CostSplit` (by value, and possibly weight), GodownId and the Consignment flag — B/Ledger/Suppliers.cs:233. `LotLineDto` gives landed cost and margin — :277. Consignment settlement DTOs — :291-295. `OnConsignment` — :103.
- Supplier returns with credit note — B/Ledger/SupplierReturns.cs:75-77.
- Company claims — B/Ledger/CompanyClaims.cs:16, CompanyClaimFlow.cs, ClaimRules.cs, ClaimPrices.cs and CompanyBillReports.cs. Screens: F/screens/CompanyClaimsScreen.tsx.
- Brand scheme (rebate) tracker — B/Ledger/BrandSchemes.cs:58-60.
- Inbound e-way bill and goods tracking — B/Ledger/GoodsTracking.cs (name only).

## Stock and reports

### Takeaway
The app has godowns with transfers and counts, serial numbers, reorder and max levels, and a stock-health report (ageing, dead, slow and fast movers, ABC). It also has stock value in P&L and many owner reports. There is no hardware-specific "no sale in 90/180 days by brand" report, because there is no brand field.

### Cited Findings
- Godowns: list, save, stock, transfers (with cancel), batches, and physical counts — B/Catalogue/Godowns.cs:127-135. F/screens/GodownsScreen.tsx.
- Stock health covers value on shelf, days since last sale and last stock-in, fast/slow/dead, ABC, and ageing buckets 0-30/31-60/61-90/90+ — B/Catalogue/StockHealth.cs:1-33 (`GET /reports/stock-health`).
- Stock value at date (opening and closing) — B/Ledger/Reports.cs:119, 729.
- Report endpoints: dues, month, P&L, year (with CSVs), routes, staff, discounts, item margins, profit-by, bill speed — Reports.cs:215-239. The stock ledger is in B/Catalogue/StockLedger.cs.
- Still open per strategy.md:91: a dead-stock report for hardware (by brand), and e-way generation through the portal.

## Earlier reports: what they called missing and its status now
- Strategy report gaps (strategy.md:3, 48-63): price tiers, brand % repricing, two units on one bill, shade history, commission ledger, estimate to challan, paint quotation, brand schemes, e-way JSON and credit enforcement. All are marked built in its "Built since" table (strategy.md:73-89) and agree with the code above.
- Still missing: colourant by shade recipe, dead stock by brand, and portal e-way and IRN. Per-brand or per-litre painter commission and site-limited returns were not seen.
- Menu report (menu.md:44-55): it listed master rows still missing, such as PPR and HDPE pipe, PRVs, water tanks, pumps, RO, separate safety items, cool-roof paint and zinc chromate primer. Whether these are now in MasterItems was not checked. Size, amps and coil length as separate fields are still missing (menu.md:87).
- Clothes gaps report: the size x colour grid, alterations and consignment marked P0/P2 there are now built (commit 00e413f; consignment in commit 4c1479a). Staff sales commission (P1) was not re-checked.
