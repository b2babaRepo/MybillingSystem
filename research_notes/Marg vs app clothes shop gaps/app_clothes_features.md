# What Apna Kaarobar offers a clothes and fashion shop (code inventory)

Method: read-only code reading of backend/src/GroceryKhata.Api and frontend/src, deploy/demo/seed-clothes.mjs, and reports/Clothing shop management plan.md. Paths below are relative to the repo root C:/Users/Ravi Mishra/source/repos/Grocery_app. The hands-on browser test was NOT done in this pass, so no screen was checked live. Everything here comes from the code. The side-session notes folder (local_ccd4c9cc-...) was empty.

## Variants, barcodes, MRP, GST

### Takeaway
Variants are flat: each size/colour is its own Product with its own stock, price and barcode. They are grouped only by a shared StyleName. There is no style master and no grid entity. GST 5%/18% by piece price is automatic on bills.

### Cited Findings
- Product has StyleName, Size and Colour fields. The comment says "Each stays its own item with its own stock and price; the style only groups them on screen" — backend/src/GroceryKhata.Api/Catalogue/Product.cs:168-177
- Size, Colour and StyleName are set when an item is created or updated — Catalogue/StockService.cs:158, 265-266; request fields at Catalogue/ProductEndpoints.cs:30-31, 109-110, 194
- The master list gives clothes items a style and size (IsWearSize when the trade is Clothes) — Catalogue/MasterItems.cs:389, 463
- The frontend groups items into styles and sorts sizes (XXS..5XL, numeric, kids' ages) — frontend/src/lib/styles.ts:3-30 (StyleEntry, compareSizes, sortVariants)
- Barcode: one per Product, so one per variant — Catalogue/Product.cs:179. EAN-13 / Code 128 SVG bars plus label sheet layouts — frontend/src/lib/labels.ts:5-58 (LabelSheet, LABEL_SHEETS, pages); the tag screen is frontend/src/screens/TagsScreen.tsx
- MRP: kept per batch (ProductBatch.Mrp), and a line can't be priced above its batch's MRP — Catalogue/Batches.cs:26, 119, 150-158, 252-255. Batches are pharmacy-style (batch no, expiry). Clothes items seeded without batches have the item's price only.
- Price by size: each size is a separate product, so each size can have its own price. There is no rule like "XXL +₹100".
- GarmentGst: HSN 61/62/64 with an item rate of 5/12/18 gets 5% if unitPrice/1.05 ≤ ₹2,500, otherwise 18% — backend/src/GroceryKhata.Api/Ledger/GarmentGst.cs:10-26
- It is applied per bill line when the bill is saved, unless a tax snapshot exists — Ledger/LedgerService.Bills.cs:176-177
- Starter clothes items are seeded at 5% with the comment "5% when sold at up to ₹2,500 a piece, 18% above" — Catalogue/StarterItems.cs:267-275

### Inferences
- The test uses line.UnitPrice, the price including GST, before any bill-level discount. So a ₹1,500 piece gets 5%. A ₹3,000 piece gets 18% (3000/1.05 = 2,857). The plan report says the test should use the value after the discount shown on the invoice. If a bill-level discount exists, it may not be counted here. This needs checking.
- The saree in the seed (HSN 5007, chapter 50) falls outside the 61/62/64 test, so it stays at 5% even at ₹3,200. Fabric and saree HSNs (50-55) are not covered.
- There is no bulk "create size × colour grid" API on the backend. The seed loops and POSTs one product per size (deploy/demo/seed-clothes.mjs, styles loop). Whether the UI has a grid creator was not confirmed.

### Gaps
- No live check of the create-item screen, the label print preview or the bill GST display.

## Offers, returns/exchange, commission, loyalty, ageing, jobs, consignment

### Takeaway
Most retail pieces exist, often built for other trades and reused: planned sale offers, credit notes, no-bill returns, exchange slips, a salesperson on each bill line with a staff sales report, loyalty points, and stock ageing buckets. Missing: alteration tickets for clothes, consignment / sale-or-return from suppliers, and a commission % for salespeople (only salon stylists have one).

### Cited Findings
- Season sale / schemes: SaleOffer ("Summer sale, 20% off kurtas, 1 to 15 May"). It has a kind, a value, start and end dates, and a scope (category or items). The bill applies it automatically and the line keeps OfferId/OfferName. It has per-offer stats (bills, qty, sales, saved) — Ledger/SaleOffers.cs:42-108; Ledger/LedgerEntities.cs:340-343; UI frontend/src/screens/OffersScreen.tsx. BrandSchemes.cs also exists (company schemes).
- Credit note against a bill (CN/FY/nnnn) lowers the sale and its tax. It has a Restock flag and a refund mode — Ledger/CreditNotes.cs:11-110
- Sale return without a bill (a return note, not a GST credit note), with reason codes — Ledger/SaleReturns.cs:11-80
- Exchange slip: a credit note for goods taken back, which any counter can use to pay for new goods. Status open/used/expired/cancelled, with a balance, ValidTill and a code — Ledger/ExchangeSlips.cs:9-88; UI screens/ExchangeSlipsScreen.tsx
- Salesperson: BillLine.SalespersonId ("for staff sales and commission"). It defaults to the user who made the bill — Ledger/LedgerEntities.cs:349-350; Ledger/LedgerService.Bills.cs:172. Seller-wise reports — Ledger/Reports.cs:442, 474
- A commission % exists only for salon stylists (StylistRate percent, earnings, payout to kharcha) — Ledger/StylistPay.cs:10-61. Agent commission (Agents/AgentPerformance.cs) is for platform field agents, not shop staff.
- Loyalty points are earned and spent per bill, with a ledger of entries — Ledger/Loyalty.cs:22-49
- Stock ageing: value in 0–30/31–60/61–90/90+ day buckets, dead/slow/fast movers, ABC rank — Catalogue/StockHealth.cs:8-25; UI screens/StockHealthScreen.tsx
- Size report screen (sales by style/size per month) — frontend/src/screens/SizeReportScreen.tsx:1-20 (uses groupStyles, variantLabel)
- Jobs (made-to-order work with an advance, cost entries and delivery on a bill) were built for furniture — Ledger/Jobs.cs:11-17. There is no tailoring/alteration-specific entity. grep for "alteration" found nothing.
- Consignment: grep for consign / sale-or-return found nothing. SupplierReturns is for expired stock going back to a distributor and waiting for its credit note — Ledger/SupplierReturns.cs:11-62
- PrintName on a line (discreet name on the bill, e.g. "Innerwear") — Ledger/LedgerEntities.cs:345-346

### Inferences
- Exchange is a two-step flow (credit note/slip, then a new bill paid with the slip), not a single net screen. Jobs could be adapted for alterations.

### Gaps
- No UI walkthrough. A size-ratio purchase entry was not found in the code (none seen in the grep).

## Clothes trade setup and earlier plans

### Takeaway
The demo clothes shop (type "clothes") has 4 styles in sizes, all at GST 5% with an HSN code, plus a GSTIN. The earlier plan report already listed 10 features, with the variant matrix as the critical path.

### Cited Findings
- deploy/demo/seed-clothes.mjs: signs up with type 'clothes' and creates Cotton Kurta Blue S/M/L/XL ₹899 (HSN 6211), Formal Shirt 38/40/42 ₹1,199, Slim Jeans 30–36 ₹1,499 (6203) and Silk Saree Free ₹3,200 (5007). Each size is a product with styleName, size, colour, gstRate 5, a category such as "Men · Bottoms", and reorderLevel 2. It also adds 3 customers and 4 bills.
- The plan lists: variant matrix, clothes master list, per-piece GST, barcode scan plus labels, discount ceilings per role, one-screen exchange, salesperson commission, discreet bill name, size-ratio purchase plus ageing, season tags / markdown / consignment / alteration — reports/Clothing shop management plan.md:29-44
- Other reports mention clothes or garments, e.g. reports/Bill GST photos offers and supplier orders.md and reports/Category menu for all shop types.md

### Inferences
- Since the plan was written, these have been built: per-piece GST, PrintName, salesperson per line, offers, exchange slips, labels, ageing and the size report. Still open: a true variant matrix with bulk create, size-ratio purchase, consignment, alterations, and salesperson commission %.

### Gaps
- The browser walkthrough (item with sizes, purchase, bills for ₹1,500 and ₹3,000, return, label preview, reports) was not done.
