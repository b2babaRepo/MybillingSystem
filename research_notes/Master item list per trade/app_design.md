# Master item list per shop trade (Grocery Khata)

Sources are repo files (paths relative to repo root `C:/Users/Ravi Mishra/source/repos/Grocery_app`). Code read on 2026-11-02, branch feature/phase1-walking-skeleton. No web sources were needed or used.

## What item lists exist today, and how are they linked to products?

### Takeaway
There are four separate, overlapping item lists: a grocery-only DB table `catalogue_items` (71 rows, seeded from C# code), a frontend `STARTER_CATALOGUE` (53 kirana rows, a copy of the first 53), a backend `StarterItems` per trade (9 trades, with GST/HSN, not linked to the catalogue), and emoji/aisle maps hard-coded by catalogue id in the frontend. Only the grocery table is linked to products, via `Product.CatalogueItemId` plus name matching.

### Cited Findings
Common catalogue (database)
- `CatalogueItem` entity: Id (fixed int), Name (Hindi), NameEn, Unit, Category, TypicalPrice, Aisle. No trade, GST, HSN, pack sizes, image or active flag — [CommonCatalogue.cs:9-27](backend/src/GroceryKhata.Api/Catalogue/CommonCatalogue.cs)
- 16 aisles in 4 grocery sections (atta-rice ... household), hard-coded in `Aisles.All` — [CommonCatalogue.cs:36-59](backend/src/GroceryKhata.Api/Catalogue/CommonCatalogue.cs)
- 71 grocery rows built in code; ids are row positions, "only ever add rows at the end, never reorder or remove" — [CommonCatalogue.cs:90-131](backend/src/GroceryKhata.Api/Catalogue/CommonCatalogue.cs)
- Aisle is derived from id ranges by `AisleOf` — [CommonCatalogue.cs:134-157](backend/src/GroceryKhata.Api/Catalogue/CommonCatalogue.cs)
- Table `catalogue_items`, "Shared by everyone, owned by no shop: no tenant key, no row-level security. Rows come from code", seeded with `HasData(CommonCatalogue.Items)` — [AppDbContext.cs:237-248](backend/src/GroceryKhata.Api/Persistence/AppDbContext.cs); first added in migration [20261027115323_CommonCatalogue.cs](backend/src/GroceryKhata.Api/Persistence/Migrations/20261027115323_CommonCatalogue.cs)
- FKs: `shopping_list_items.CatalogueItemId` and `products.CatalogueItemId`, both `OnDelete SetNull`; index on (ShopId, CatalogueItemId) — [AppDbContext.cs:234, 349-350](backend/src/GroceryKhata.Api/Persistence/AppDbContext.cs); `Product.CatalogueItemId` int? — [Product.cs:18](backend/src/GroceryKhata.Api/Catalogue/Product.cs); list item — [PlannerEntities.cs:33](backend/src/GroceryKhata.Api/Planner/PlannerEntities.cs)
- Linking is mostly by name: `CommonCatalogue.Match(name)` matches Hindi/English name exactly or as a prefix followed by brand ("आटा (Aashirvaad)"), longest wins — [CommonCatalogue.cs:73-88](backend/src/GroceryKhata.Api/Catalogue/CommonCatalogue.cs). Product create/rename re-matches — [StockService.cs:126, 411](backend/src/GroceryKhata.Api/Catalogue/StockService.cs); reads fill missing ids by match — [StockService.cs:49](backend/src/GroceryKhata.Api/Catalogue/StockService.cs), [StoreEndpoints.cs:61](backend/src/GroceryKhata.Api/Planner/StoreEndpoints.cs), [OrderLines.cs:21-23](backend/src/GroceryKhata.Api/Planner/OrderLines.cs)
- Many server paths read the in-memory static list, not the table: validation [PlannerModels.cs:26](backend/src/GroceryKhata.Api/Planner/PlannerModels.cs), AI order reader prompt [ClaudeOrderReader.cs:95](backend/src/GroceryKhata.Api/Planner/ClaudeOrderReader.cs), [OrderReading.cs:97](backend/src/GroceryKhata.Api/Planner/OrderReading.cs), [OrderDrafts.cs:189](backend/src/GroceryKhata.Api/Planner/OrderDrafts.cs), from-catalogue [ProductEndpoints.cs:161,179](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs), demo seeding [DemoSeeder.cs:90-91,200](backend/src/GroceryKhata.Api/Persistence/DemoSeeder.cs)

Endpoints
- `GET /api/v1/catalogue` (auth; reads the table), `GET /api/v1/catalogue/aisles` (anonymous, static), `GET /shops/{id}/prices`, `GET /shops/{id}/options` (shop's options per catalogue item, incl. PackSize/PackUnit/ImageAt) — [CatalogueEndpoints.cs:20-76](backend/src/GroceryKhata.Api/Catalogue/CatalogueEndpoints.cs)
- `POST /products/from-catalogue` (pick items + own price; named row adds another option/brand/pack), `POST /products/{id}/default` (usual option), `POST /products/starter?type=` (trade starter list), `POST /products/import` (CSV rows) — [ProductEndpoints.cs:131-210](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs); `FromCatalogueRow` — [ProductEndpoints.cs:84-85](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs)

Trade starter lists (backend)
- `StarterItems.For(ShopType)` covers BuildingMaterials, Paint, WaterSupply, Beauty, Sweets, Toys, Clothes, Hardware, Electrical; Kirana and Other return empty — [StarterItems.cs:12-24](backend/src/GroceryKhata.Api/Catalogue/StarterItems.cs)
- Rows are `ImportRow`s with English name, category, unit, GST rate, HSN; price 0; no Hindi name, no CatalogueItemId — [StarterItems.cs:26-27](backend/src/GroceryKhata.Api/Catalogue/StarterItems.cs)
- A `Kirana` array (10 rows with HSN) exists but is not referenced by `For` — [StarterItems.cs:48-60](backend/src/GroceryKhata.Api/Catalogue/StarterItems.cs)
- Pack size is baked into names ("Interior emulsion 1 L/4 L/10 L/20 L", "Cement OPC 53 (50 kg)") — [StarterItems.cs:31, 161-170](backend/src/GroceryKhata.Api/Catalogue/StarterItems.cs)
- Starter endpoint honours main type or one of `Shop.ExtraTypes` — [ProductEndpoints.cs:135-138](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs), [Shop.cs:76](backend/src/GroceryKhata.Api/Shops/Shop.cs); ShopType enum (11 values) — [Shop.cs:92-109](backend/src/GroceryKhata.Api/Shops/Shop.cs)

Frontend lists and screens
- `STARTER_CATALOGUE`: 53 kirana rows (Hindi name, unit, category) duplicating catalogue rows 1-53, posted to `/products/import`, so no CatalogueItemId is sent (linked later by name match) — [catalogue.ts:17-39](frontend/src/lib/catalogue.ts), [ImportScreen.tsx:70-76](frontend/src/screens/ImportScreen.tsx)
- Import screen: kirana sees STARTER_CATALOGUE; other STARTER_TYPES see the server trade list; CSV/paste columns name, unit, price, cost, category, stock, reorder (no GST/HSN column) — [ImportScreen.tsx:13-109](frontend/src/screens/ImportScreen.tsx), [catalogue.ts:84-107](frontend/src/lib/catalogue.ts), [reports.ts:68](frontend/src/lib/reports.ts)
- `/items/common` route → CommonListScreen: aisle tiles, tap item, enter price/stock, "add N" posts from-catalogue; OptionsSheet adds brand/pack options (unit, pack size, pack unit) and sets the usual one — [App.tsx:179,281](frontend/src/App.tsx), [CommonListScreen.tsx:23-223](frontend/src/screens/CommonListScreen.tsx); entry from Items — [ItemsScreen.tsx:47](frontend/src/screens/ItemsScreen.tsx)
- Picker has no search, no category filter beyond aisle, no choose-all, and no trade filter (always grocery) — [CommonListScreen.tsx:35-89](frontend/src/screens/CommonListScreen.tsx)
- Images: emoji per catalogue id in a positional array and a copy of the server's id-range aisle logic; shop photo (`Product.ImageAt`) replaces the emoji — [itemArt.ts:1-80](frontend/src/lib/itemArt.ts), [Product.cs:35](backend/src/GroceryKhata.Api/Catalogue/Product.cs)
- Catalogue cached offline for households via `cachedGet(..., '/v1/catalogue')`, staleTime 1 h — [planner.ts:208](frontend/src/lib/planner.ts); RatesScreen also calls starter — [RatesScreen.tsx:43](frontend/src/screens/RatesScreen.tsx)
- Admin Open Shop (`POST /platform/shops`) creates shop with Type but seeds no items — [PlatformEndpoints.cs:123, 143-212](backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs)

### Inferences
- The catalogue is grocery-only in practice; non-grocery shop products never get a CatalogueItemId, so households cannot send lists to them matched.
- Ids-as-row-positions plus duplicated id ranges in itemArt.ts make the current list hard to grow; a DB-managed list must keep ids 1-71 stable.

### Gaps
- Did not read field-agent registration (ShopRegistrations) or self-signup screens in detail; grep found no item seeding there, but not verified line by line.
- Did not count StockService.ImportAsync handling of GstRate/HsnCode beyond ImportRow signature.

## Smallest design: schema, picker, admin, migration

### Takeaway
Evolve `catalogue_items` in place (keep int ids 1-71) into the master table: add trade links, GST, HSN, pack sizes, image key and active flag; move rows out of code into admin-managed data; make every list (STARTER_CATALOGUE, StarterItems, itemArt) read from it.

### Cited Findings
- Existing columns to keep: Id, Name, NameEn, Unit, Category, TypicalPrice, Aisle — [CommonCatalogue.cs:9-27](backend/src/GroceryKhata.Api/Catalogue/CommonCatalogue.cs)
- GST/HSN already exist on products and ImportRow (`GstRate`, `HsnCode`) — [ProductEndpoints.cs:69](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs), [StarterItems.cs:26-27](backend/src/GroceryKhata.Api/Catalogue/StarterItems.cs)
- Pack options already modelled per product (PackSize, PackUnit, IsDefaultOption) — [CatalogueEndpoints.cs:13-15](backend/src/GroceryKhata.Api/Catalogue/CatalogueEndpoints.cs)
- Admin policy `PlatformOpenShop` exists for platform routes — [PlatformEndpoints.cs:123](backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs), [Tokens.cs:50](backend/src/GroceryKhata.Api/Identity/Tokens.cs)

### Inferences (proposed design)
Schema (one migration)
- `catalogue_items` add: `GstRate decimal?`, `HsnCode varchar(8)?`, `PackSizes jsonb` (e.g. `[{"size":5,"unit":"kg"}]`), `ImageKey varchar?` (emoji or asset path), `IsActive bool default true`, `SortOrder int`, `UpdatedAt timestamptz`. Switch Id to identity starting at 1000 for new rows; keep 1-71.
- New `catalogue_item_trades(CatalogueItemId, Trade varchar, Category varchar, IsStarter bool)` PK (item, trade): one item in several trades (bulb in kirana and electrical; PVC pipe in hardware and electrical) with a per-trade category; `IsStarter` replaces StarterItems' "usual items".
- Optional `catalogue_categories(Trade, Code, Name, NameEn, Section, SortOrder)` replacing hard-coded `Aisles` (kirana rows = current 16 aisles).
- Never hard-delete: set IsActive=false (FKs are SetNull, so deletes would silently unlink products).

Endpoints
- `GET /api/v1/catalogue?trade=&category=&q=&since=` returns active items with trade categories; ETag/`since` for delta sync. `GET /catalogue/categories?trade=`.
- `POST /products/from-catalogue` extended: accept price 0 (starter behaviour) and a `trade`; set GstRate/HsnCode/PackSize from master. `POST /products/starter` becomes "from-catalogue where IsStarter for trade" so products get CatalogueItemId.
- Admin: `GET/POST/PUT /platform/catalogue`, `POST /platform/catalogue/import` (CSV: id?, name_hi, name_en, unit, trades, category, gst, hsn, pack_sizes, image, active; upsert by id or NameEn; dry-run preview), behind a new `PlatformCatalogue` policy or existing PlatformOpenShop.

Picker flow (one shared `ItemPicker` component)
- Inputs: trade(s), preselected = IsStarter items. UI: search (Hindi+English), category chips, "choose all in category"/"choose all", optional price; adds via from-catalogue.
- Used in: self signup (after shop type), admin Open Shop (send `itemIds` in CreateShopRequest, seed after SaveChanges), field-agent registration (store chosen ids on the registration, seed at approval), and Items → `/items/common` (replace aisle-only grid; filter by shop.Type + ExtraTypes).

Migration of existing lists
1. Seed migration: copy 71 CommonCatalogue rows (trade kirana, category = aisle) keeping ids; insert StarterItems rows for 9 trades as new ids with GST/HSN, IsStarter=true; merge the unused Kirana array's HSN into matching rows (Atta, Rice, Toor dal, Sugar, Salt, Mustard oil, Tea, Biscuits, Soap, Detergent).
2. Backfill: for existing products with null CatalogueItemId, match by name against new trade rows (exact NameEn match since starter products used those names).
3. Replace `CommonCatalogue.Items` static uses with a cached `ICatalogue` service (IMemoryCache, invalidated on admin edit) — validation, Match, AI reader, drafts, DemoSeeder.
4. Remove `HasData` (else EF tries to revert admin edits on later migrations), STARTER_CATALOGUE, StarterItems, and positional emoji array (move emoji to ImageKey).

Risks
- Offline/list size: households cache the whole catalogue; with ~10 trades x 50-300 items it may reach a few thousand rows. Fetch per trade, gzip, delta by `since`, keep IndexedDB cache; billing does not need the master (works on products).
- Name-match `Match` scans all names; across trades it may mis-link ("Shampoo" in beauty vs kirana). Scope Match to the shop's trades.
- Static-list callers are synchronous; moving to DB needs async/cached access and test fixture updates (PlannerTests, TradeTests, ShopTypeTests use ids/counts).
- GST rates in StarterItems are flagged in code as "A CA should check" — [StarterItems.cs:47,122](backend/src/GroceryKhata.Api/Catalogue/StarterItems.cs); admin-edited GST becomes a default only, shop keeps override.
- AI order reader prompt lists all catalogue items — growing list raises prompt size; filter by shop trade.

### Gaps
- Real item counts per trade wanted by the business are unknown; size estimates above are guesses.
- Whether households should see non-grocery trades in their list planner is a product decision not answered in code.
