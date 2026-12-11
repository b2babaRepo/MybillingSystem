# Multi trade shop types: app audit (Grocery Khata codebase)

Sources are repo files (paths relative to repo root `C:/Users/Ravi Mishra/source/repos/Grocery_app`). Read-only audit, 2026-11-02, branch feature/phase1-walking-skeleton.

## Where is ShopType used, what must change to add types, and how is it stored?

### Takeaway
ShopType is a single C# enum (Kirana, BuildingMaterials, Paint, Hardware, Other) stored as **text** (varchar(20)) in Postgres and sent as snake_case strings over JSON, so adding enum members needs no data migration for existing rows. But the frontend hard-codes the list in 3 places plus a shared constant, and trade behaviour is keyed by `===` checks scattered across 4 screens.

### Cited Findings
Backend
- Enum definition, 5 members; doc says type "only changes defaults (units, starter items, bill buttons)" — [backend/src/GroceryKhata.Api/Shops/Shop.cs:88-97](backend/src/GroceryKhata.Api/Shops/Shop.cs)
- `Shop.Type` single property, default Kirana — [Shop.cs:49-50](backend/src/GroceryKhata.Api/Shops/Shop.cs)
- All enums stored as strings, max length 20: `configurationBuilder.Properties<Enum>().HaveConversion<string>().HaveMaxLength(20)` — [Persistence/AppDbContext.cs:137-140](backend/src/GroceryKhata.Api/Persistence/AppDbContext.cs); DB default Kirana — [AppDbContext.cs:213](backend/src/GroceryKhata.Api/Persistence/AppDbContext.cs); migration column `type` is `character varying(20)` — [Persistence/Migrations/20261029165447_ShopTypesAndGst.cs:14-16](backend/src/GroceryKhata.Api/Persistence/Migrations/20261029165447_ShopTypesAndGst.cs)
- JSON: `JsonStringEnumConverter(JsonNamingPolicy.SnakeCaseLower)` globally — [Program.cs:21](backend/src/GroceryKhata.Api/Program.cs) (also DemoSeeder.cs:21, ShopDataEndpoints.cs:23, PlatformActivity.cs:109)
- Settings DTO/update carry `ShopType Type` — [Shops/ShopSettingsEndpoints.cs:9,12](backend/src/GroceryKhata.Api/Shops/ShopSettingsEndpoints.cs)
- Signup: `SignUpRequest(... ShopType? Type ...)` — [Identity/AuthModels.cs:7](backend/src/GroceryKhata.Api/Identity/AuthModels.cs); applied `request.Type ?? ShopType.Kirana` — [Identity/AuthService.cs:50](backend/src/GroceryKhata.Api/Identity/AuthService.cs)
- Admin create shop: request field and default — [Shops/PlatformEndpoints.cs:94,195](backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs)
- Agent registration entity + DTOs — [Agents/ShopRegistrations.cs:27,143,150](backend/src/GroceryKhata.Api/Agents/ShopRegistrations.cs)
- Shop directory DTO and search filter (`Enum.TryParse(type.Replace("_",""))`, then `s.Type == wanted`, single-value equality) — [Planner/PlannerModels.cs:40](backend/src/GroceryKhata.Api/Planner/PlannerModels.cs); [Planner/PlannerEndpoints.cs:119-123](backend/src/GroceryKhata.Api/Planner/PlannerEndpoints.cs)
- Starter items switch — [Catalogue/StarterItems.cs:12-17](backend/src/GroceryKhata.Api/Catalogue/StarterItems.cs); `/products/starter` reads the shop's one type — [Catalogue/ProductEndpoints.cs:131-143](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs)
- Tests: [backend/tests/GroceryKhata.Api.Tests/ShopTypeTests.cs:11-17](backend/tests/GroceryKhata.Api.Tests/ShopTypeTests.cs), [TradeTests.cs:142](backend/tests/GroceryKhata.Api.Tests/TradeTests.cs)

Frontend
- Type union and `SHOP_TYPES` constant — [frontend/src/lib/reports.ts:58,64-65](frontend/src/lib/reports.ts)
- Hard-coded literal lists (do NOT use SHOP_TYPES): signup [screens/AuthScreen.tsx:92-94](frontend/src/screens/AuthScreen.tsx); planner shop search [screens/planner/SendScreen.tsx:65-67](frontend/src/screens/planner/SendScreen.tsx)
- Uses SHOP_TYPES: agent form [screens/AgentShops.tsx:137-138](frontend/src/screens/AgentShops.tsx); admin form [screens/PlatformScreen.tsx:503-505](frontend/src/screens/PlatformScreen.tsx); settings [screens/SettingsScreen.tsx:59-61](frontend/src/screens/SettingsScreen.tsx); label display [screens/PlatformAgents.tsx:206](frontend/src/screens/PlatformAgents.tsx)
- i18n block `shopType.{label,kirana,building_materials,paint,hardware,other}` — [frontend/src/i18n/en.ts:511-518](frontend/src/i18n/en.ts); [frontend/src/i18n/hi.ts:513](frontend/src/i18n/hi.ts)
- Bill screen: transport/loading charge buttons only when `building_materials` — [screens/BillScreen.tsx:107](frontend/src/screens/BillScreen.tsx); TradeBillPanel for any `!== 'kirana'` — [BillScreen.tsx:192-194](frontend/src/screens/BillScreen.tsx)
- TradeBillPanel: `building = building_materials || hardware` (site, vehicle, e-way reminder >₹50,000, challan); `paint` (painter, tinting line) — [screens/TradeBill.tsx:20-51](frontend/src/screens/TradeBill.tsx)
- Home: Painters link if `paint`; Today's rates link if `!== 'kirana'` — [screens/HomeScreen.tsx:96-106](frontend/src/screens/HomeScreen.tsx)
- Import placeholder text per type (`Partial<Record<ShopType,string>>`) — [screens/ImportScreen.tsx:13-18,96](frontend/src/screens/ImportScreen.tsx)
- Units are a fixed enum: Piece, Kg, G, Litre, Ml, Packet, Bag, Tonne, Brass, Cft, Metre — [Catalogue/Product.cs:70-85](backend/src/GroceryKhata.Api/Catalogue/Product.cs); mirrored in [frontend/src/lib/types.ts:7](frontend/src/lib/types.ts). Units are not keyed on type; any shop can use any unit.

### Inferences
- Checklist to add a type: enum member (name ≤20 chars as snake_case string, e.g. `building_materials` is 18; `water_supply` fine), reports.ts union + SHOP_TYPES, en/hi i18n keys, replace literal lists in AuthScreen and SendScreen with SHOP_TYPES, StarterItems case, ImportScreen placeholder, and decide each trade's behaviour flags. No DB migration needed (text column) unless defaults change.
- Danger: `!== 'kirana'` checks mean every new type (sweets, toys, clothes, beauty, water) automatically gets the Rates link and the TradeBillPanel; adding "grocery" as a separate type from kirana would wrongly get them too. Recommend treating "grocery" as a label/alias of Kirana (en already says "Kirana / grocery") rather than a new member.
- Reordering enum members is safe (stored as names), renaming is not.
- Smallest robust refactor: replace scattered `===` checks with one capability map (`tradeFeatures(type) → {rates, siteDelivery, transportCharges, painters, challan}`) in reports.ts, and a matching backend helper if the server ever needs it.

### Gaps
- Did not read hi.ts strings or every test; did not check ShopDataEndpoints export/import of type in detail.

## Should a shop have one type or several? What breaks with several?

### Takeaway
Today it is strictly one type per shop. Multi-type is feasible with a "primary type + extra types" design; the only hard breaks are the single-value equality search filter, the starter endpoint and the scattered UI checks.

### Cited Findings
- Single scalar `Shop.Type` — [Shop.cs:50](backend/src/GroceryKhata.Api/Shops/Shop.cs)
- Directory search matches `s.Type == wanted` — [PlannerEndpoints.cs:120-123](backend/src/GroceryKhata.Api/Planner/PlannerEndpoints.cs)
- Starter loads `StarterItems.For(type)` for the one type — [ProductEndpoints.cs:134-135](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs)
- Every UI decision reads `useShopSettings(shopId).data?.type` (one value) — [BillScreen.tsx:35](frontend/src/screens/BillScreen.tsx), [HomeScreen.tsx:39](frontend/src/screens/HomeScreen.tsx)
- Directory DTO returns one Type — [PlannerModels.cs:40](backend/src/GroceryKhata.Api/Planner/PlannerModels.cs)

### Inferences
- Smallest design: keep `Type` as the primary (labels, defaults, existing clients keep working) and add `ExtraTypes` as a Postgres `text[]` (or a comma string) on Shop, settings DTO, signup, agent registration and admin create. Expose `Types = [Type, ..ExtraTypes]`.
- Changes: search filter → `s.Type == wanted || s.ExtraTypes.Contains(wanted)`; starter endpoint takes an optional `type` param (or loops all types, relying on import's skip-existing behaviour); UI capability = union of features over all types (`types.some(t => features[t].rates)`); multi-select in signup/settings/agent/admin forms; directory shows primary label plus "+N".
- Breaks to watch: BillScreen shows TradeBillPanel/transport buttons on every bill once any trade type is present (acceptable but noisy for a kirana+paint shop); per-line rather than per-shop behaviour would need product category to drive it. Reports/exports that group by type would need to choose primary.
- A many-to-many join table is overkill at this stage; array column keeps it one migration.

### Gaps
- Not checked whether Npgsql array conversion conflicts with the global `Properties<Enum>().HaveConversion<string>()` convention (an enum array may need an explicit converter or storing strings).

## Feature gaps per trade

### Takeaway
The data model is goods-with-stock only. Service lines, variants, deposits, appointments and recurring orders have no support; search found no such entities.

### Cited Findings
- Product always has Stock, Unit, SellingPrice; no service flag; "may go negative... a sale is never blocked" — [Product.cs:37-61](backend/src/GroceryKhata.Api/Catalogue/Product.cs)
- Variant-like support exists only as pack options (`PackSize`, `PackUnit`, `IsDefaultOption`) linked by CatalogueItemId — [Product.cs:14-32](backend/src/GroceryKhata.Api/Catalogue/Product.cs); no size/colour attribute.
- Repo grep for Deposit/Appointment/Variant/Colour/Recurring in backend found only agent "CashToDeposit" and SaaS Subscription billing, not shop features — (grep over backend/src/GroceryKhata.Api, excluding Migrations)
- Existing trade extras: transport/loading charges, site, vehicle, challan, painters/tinting, rates screen — [TradeBill.tsx:13-29](frontend/src/screens/TradeBill.tsx), [BillScreen.tsx:107](frontend/src/screens/BillScreen.tsx)

### Inferences (per trade)
- Beauty (salon/parlour): needs service lines that do not touch stock (quick win: a `TracksStock=false` flag on Product so sales skip StockMovement and low-stock), staff-wise commission (could reuse Painters pattern), appointments (new, skip for v1).
- Water supply (20 L cans, tankers): recurring daily delivery and can/jar deposit (returnable empties). Deposit can be a khata line of a "Deposit" product with refund via credit note (credit notes exist per commit 6e37e02) as a stopgap; proper recurring orders are a new feature. Unit `Piece` works; tanker by litre works.
- Clothes, toys: size/colour variants. Stopgap: separate products named "Shirt M blue"; proper fix is a variant group (reuse CatalogueItemId/pack-option grouping idea with an attribute label).
- Sweets: Kg/G units exist; mostly fine with kirana behaviour; perishable/expiry not tracked.
- Building materials, paints: already supported (starter lists, rates, challan, painters).
- Grocery: same as Kirana; also has the CommonCatalogue (16 `new(` entries in CommonCatalogue.cs, kirana-oriented) — [Catalogue/CommonCatalogue.cs:61-63](backend/src/GroceryKhata.Api/Catalogue/CommonCatalogue.cs).
- New units likely wanted: pair/set (clothes), dozen, box; water "can". Adding a Unit member is the same text-enum change plus frontend union.

### Gaps
- Did not inspect orders/delivery code for any repeat-order capability; did not verify credit-note flow suits deposits.

## How StarterItems work, and what new lists need

### Takeaway
StarterItems is a static switch returning ImportRow arrays (name, category, unit, price 0, GST %, HSN) fed through the normal import; only BuildingMaterials (14 items) and Paint (10) have lists.

### Cited Findings
- `For(ShopType)` switch, `_ => []` for others — [StarterItems.cs:12-17](backend/src/GroceryKhata.Api/Catalogue/StarterItems.cs)
- Row helper: price 0, GstRate, HsnCode — [StarterItems.cs:19-20](backend/src/GroceryKhata.Api/Catalogue/StarterItems.cs); class doc notes GST rates "in force from 22 Sep 2025" and bricks left unset — [StarterItems.cs:5-9](backend/src/GroceryKhata.Api/Catalogue/StarterItems.cs)
- Endpoint POST /api/v1/products/starter (owner only) imports via `StockService.ImportAsync`; returns (0,0) when empty — [ProductEndpoints.cs:131-143](backend/src/GroceryKhata.Api/Catalogue/ProductEndpoints.cs)
- Called from Import screen and Rates screen — [frontend/src/screens/ImportScreen.tsx:50](frontend/src/screens/ImportScreen.tsx), [frontend/src/screens/RatesScreen.tsx:43](frontend/src/screens/RatesScreen.tsx)

### Inferences
- Each new trade needs an `ImportRow[]` with name, category, Unit, GST rate and HSN, plus a switch arm. GST/HSN per item must be verified against current rates (not researched here). For multi-type, add a `type` query param so a shop can load each trade's list.
- Price 0 relies on the Rates screen, which is linked only for `!== 'kirana'`; keep that consistent if grocery-like types get starters.

### Gaps
- Current GST rates/HSN for water, cosmetics/salon services, sweets, toys and apparel not researched in this audit.
