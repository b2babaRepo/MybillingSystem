# Markets and shop discovery: code inventory and smallest design

All paths are relative to the repo root; `API/` means `backend/src/GroceryKhata.Api/`. Line numbers come from the uncommitted working tree on 2026-11-01. Citations are `file:line`. Nothing was run; no database was queried, so real data is unknown.

## Where do market, area, GPS, photos and shop type exist?

### Takeaway
Market is free text in three places under two names. GPS, the shop-front photo and the address are captured only on agent registrations, and approval copies none of them to `Shop`, so discovery has nothing to work with for any shop today.

### Cited Findings
**Shop (the tenant)**
- `Area` string?, max 120, documented as the market households search by; `Address` string?, max 200 — `API/Shops/Shop.cs:32-35`, `API/Persistence/AppDbContext.cs:131-132`
- `Type` enum: Kirana, BuildingMaterials, Paint, Hardware, Other — `API/Shops/Shop.cs:50,66-74`
- No latitude, longitude, photo or public contact field on Shop — `API/Shops/Shop.cs:6-63`
- `Shop` is "Not tenant-owned itself"; no RLS on it was found in the migrations grep — `API/Shops/Shop.cs:5`

**ShopRegistration (agent visit)**
- Required `Address` (5-300), `Market` (2-120), `Latitude`, `Longitude` (India bounds 6-38, 68-98), optional `AccuracyMetres`, `Type` — `API/Agents/ShopRegistrations.cs:27-38,256-258`; `API/Persistence/AppDbContext.cs:453-454`
- `RegistrationPhoto` holds bytes in the database; kinds front, inside, owner; 150 KB each; front required — `API/Agents/ShopRegistrations.cs:80-90,159-160,282-293`
- Registration photos are served only to `PlatformShopReview` — `API/Agents/ShopRegistrations.cs:176`
- **Approval drops data:** `new Shop { Name, Slug, Area = r.Market, Type, Gstin, ApprovedAt }` sets no Address, no GPS, no photo — `API/Agents/ShopRegistrations.cs:393`
- Duplicate check already computes haversine in C# with a 30 m threshold — `API/Agents/ShopRegistrations.cs:470,488,501-507`

**Field agents**
- `FieldAgent.Market` required string, 2-120, also `AppDbContext.cs:537-538`; set in apply/add/`PUT /platform/agents/{id}/market` — `API/Agents/FieldAgents.cs:30,86,155,328-334,343,353`
- Leaderboard groups agents by case-insensitive string match on Market — `API/Agents/AgentPerformance.cs:188`
- The agent's market prefills the registration form — `frontend/src/screens/AgentShops.tsx:73,140`; geolocation capture at `:100`

**Other shop-creating or editing paths (all free text Area)**
- Self sign-up: `API/Identity/AuthModels.cs:7`, `API/Identity/AuthService.cs:49`, `frontend/src/screens/AuthScreen.tsx:89` (type picker `:92-94`)
- Platform open shop: `API/Shops/PlatformEndpoints.cs:92,162-168`, `frontend/src/screens/PlatformScreen.tsx:289,304,355-356`
- Owner settings: `API/Shops/ShopSettingsEndpoints.cs:9,12,44,66-67`, `frontend/src/screens/SettingsScreen.tsx:23,64`
- Platform list search on Area — `API/Shops/PlatformEndpoints.cs:325`

**Image pattern to copy**
- `ProductImage`: phone shrinks to WebP, bytes in the database, 150 KB cap, data-URL PUT, anonymous GET with `?v=` cache busting and rate limiting disabled — `API/Catalogue/ProductImages.cs:8-13,32-34,44,48-67`

### Inferences
- Backfill of Address, GPS and front photo from approved registrations is possible through `ShopRegistration.ShopId` (`ShopRegistrations.cs:73`). Shops from sign-up or the platform have none.
- The `owner` and `inside` photos were collected for review, under the owner's consent for a registration. Publish only `front`, and treat even that as needing an owner's OK (see risks).

### Gaps
- Row counts and how messy real Market/Area values are: production database not inspected.

## How do households find a shop now?

### Takeaway
One signed-in endpoint does an unranked substring match on name and area, capped at 50, and returns name, area and address. The approval gate depends on a config flag and is applied twice; both copies must stay in step.

### Cited Findings
- `GET /api/v1/shops?search=` requires authorization but has no rate limit policy — `API/Planner/PlannerEndpoints.cs:26`
- Filter: `IsActive && (!hold || ApprovedAt != null)`, ILike on Name or Area, order by Area then Name, Take 50 — `API/Planner/PlannerEndpoints.cs:106-120`
- Same gate on placing an order — `API/Planner/PlannerEndpoints.cs:174-175`
- `HoldNewShops` is an option on `PlatformOptions` — `API/Shops/PlatformEndpoints.cs:478`
- DTO `ShopDirectoryDto(Id, Name, Area, Address)`: no phone — `API/Planner/PlannerModels.cs:40`
- Only UI is the search box on the send-list screen — `frontend/src/screens/planner/SendScreen.tsx:12-14,41-44,62`; `frontend/src/lib/planner.ts:280-286`
- No category filter, no location, no phone search. Empty search lists the first 50 shops — `PlannerEndpoints.cs:111-117`
- Phone search exists only for platform admins, through Memberships to Users, from 4 digits — `API/Shops/PlatformEndpoints.cs:323-326`
- The public store already returns the owner's phone to anonymous callers, for WhatsApp, by slug, rate limited per IP — `API/Planner/StoreEndpoints.cs:9-10,41,62,206-210`

### Inferences
- With `HoldNewShops` false, unapproved shops are searchable. New discovery must extract one shared `Listed` predicate rather than add a third copy. Nearby search in particular should consider always requiring `ApprovedAt != null`; that is a product decision.
- A shop's only "contact number" is its owner's personal login. That shapes the enumeration risk below.

### Gaps
- Default value of `HoldNewShops` in production config was not checked.

## What migration turns free-text market values into a table? Should a shop's market be optional?

### Takeaway
Add a platform-owned `markets` table with nullable `market_id` on shops, registrations and agents, keep the old strings for one release, and match only exact normalized values. Keep market optional on shops; require it for agents and agent registrations.

### Design
```
markets: id uuid pk, name varchar(120), name_hi varchar(120) null, city varchar(80), state_code char(2) null,
         latitude/longitude double null (centre), is_active bool default true, merged_into_id uuid null,
         created_at; unique index on (lower(name), lower(city))
shops: + market_id uuid null fk (ON DELETE SET NULL), latitude, longitude double null, location_source smallint null,
         public_phone varchar(16) null, listed_phone_consent_at timestamptz null, image_at timestamptz null
shop_images: shop_id pk, content_type, data bytea, updated_at   (same shape as product_images)
shop_registrations: + market_id uuid null        field_agents: + market_id uuid null
user_addresses: id, user_id fk, label, line varchar(300), pincode, latitude/longitude null, is_default, created_at, updated_at
```

Migration steps:
1. Create the table and nullable columns.
2. `INSERT INTO markets` from `DISTINCT` values across `shops.area`, `shop_registrations.market`, `field_agents.market`, normalized with `lower(trim(regexp_replace(x,'\s+',' ','g')))`. Pick the most common spelling as the display name. City is unknown, so leave a placeholder needing review, or make `city` nullable at first (recommended).
3. Set `market_id` where the normalized value matches.
4. Backfill shop Address, GPS and `location_source=agent` from approved registrations, only where Shop's are null. `Address` must be truncated or widened: registration allows 300, Shop allows 200 (`AppDbContext.cs:132`). Widen to 300.
5. Admin panel offers merge: repoint rows, set `merged_into_id`, deactivate. No fuzzy matching in the migration; "Lalpur market" and "Lalpur Mkt, Ranchi" stay separate until a person merges them.
6. Later release: stop writing the strings. Keep `Shop.Area` meanwhile as the fallback label, since printed bills or the store may use it. Keep `FieldAgent.Market` until `AgentPerformance.cs:188` compares on `market_id`, or the leaderboard splits.

API and admin:
- `GET /api/v1/markets?q=` signed in, active only. Sign-up needs an anonymous variant (`AuthRateLimit`) or a free-text "other" box.
- `/api/v1/platform/markets` CRUD and merge with `RecordsActivity()`, on the pattern of `FieldAgents.cs:148`. `PlatformAgents` policy is the nearest fit, or a new `PlatformMarkets` for super and agent_manager.
- `MarketsPanel` in `frontend/src/screens/PlatformScreen.tsx:117-119` beside the role-gated panels; strings in `frontend/src/i18n/admin.ts`.
- Replace text inputs with one `MarketPicker` (search, plus "not listed: type it") at `AuthScreen.tsx:89`, `PlatformScreen.tsx:355`, `SettingsScreen.tsx:64`, `AgentShops.tsx:140`, `AgentScreen.tsx:68-69`, `PlatformAgents.tsx:93,114`. An unknown typed value stays in `Area`, with `market_id` null, for admins to map.

Shop form: on add (agent form already has GPS and photos) add a "use my location" button plus draggable pin to sign-up, platform and settings. The photo reuses the product image path, at `PUT /api/v1/shop/image` (owner) and public `GET /api/v1/shop-images/{shopId}?v=`.

### Inferences
- Optional for shops, because self sign-up must stay short, many shops are not in a named bazaar, and a required list would block sign-ups in cities not yet seeded. Nearby search covers those shops through GPS.
- `markets` is global reference data, like the catalogue: no `shop_id`, no RLS.
- Shop deletion (`API/Shops/ShopDataEndpoints.cs:62-84`) lists tables explicitly, so `shop_images` must be added there and to the export at `:41`.

### Gaps
- Whether Area is used on bills was not traced.

## How should nearby search run on PostgreSQL 17, and with RLS?

### Takeaway
Use plain double columns and a bounding-box plus haversine query. No PostGIS. Add earthdistance only if the shop count reaches the tens of thousands. RLS does not interfere, because `shops` is not RLS-protected.

### Cited Findings
- Dev runs `postgres:17-alpine`; production installs `postgresql-17` from PGDG — `docker-compose.yml:6`, `deploy/setup-server.sh:30-34`
- No Postgres extensions in use: grep for `HasPostgresExtension`, `postgis`, `pg_trgm`, `UseNetTopology` found nothing in `API/`
- earthdistance needs `cube`, supports an indexable `earth_box` that must be followed by an exact `earth_distance` check, assumes a spherical Earth, and the docs point to PostGIS for accuracy — [PostgreSQL 17 earthdistance](https://www.postgresql.org/docs/17/earthdistance.html)
- RLS: tenant tables use `app.shop_id`, orders also allow `app.user_id` — `Migrations/20261027055131_Initial.cs:348-360`, `Migrations/20261027080030_HouseholdPlanner.cs:186-196`
- Connection-level values are set by `ShopSessionInterceptor`; the app login must not be a superuser — `Initial.cs:348-350`

### Design
```sql
-- index: (latitude, longitude) WHERE latitude IS NOT NULL
SELECT ... FROM shops
WHERE is_active AND <listed> AND latitude BETWEEN @lat-@d AND @lat+@d
  AND longitude BETWEEN @lng-@e AND @lng+@e   -- @d = km/111, @e = @d/cos(lat)
ORDER BY <haversine> LIMIT 30
```
- Simplest in EF: filter by box in SQL, materialize, then reuse `ShopRegistrations.Metres` for sort and exact radius. Move `Metres` to `Common/`.
- Radius server-capped (default 3 km, max 10 km). Coordinates checked against the India bounds at `ShopRegistrations.cs:258`.
- Extend one endpoint: `GET /api/v1/shops?search=&type=&marketId=&lat=&lng=&radiusKm=`. Extend DTO with `Type`, `MarketName`, `ImageAt`, `DistanceMetres`; round distance to 100 m.
- Do not join `product_images`, `orders` or tenant tables here: with `app.shop_id` unset, RLS returns nothing.

### Inferences
- A box query over a btree index handles thousands of shops comfortably; a kirana SaaS at this stage has far fewer. This is reasoning, not a benchmark; `loadtest/` could confirm it.
- PostGIS would add an OS package, a schema dependency for `pg_dump` restores, Npgsql NetTopologySuite mapping and tests, to answer one query. No polygons or routing are needed. The Alpine dev image would also need swapping to a PostGIS image.
- Shops without GPS should still appear under name and market search; never hide them.

### Gaps
- No load measurement. Whether `earthdistance` is `trusted` on PG 17 was not confirmed by the docs page; check `pg_available_extensions` if it is ever adopted.

## Risks: phone enumeration and customer addresses

### Takeaway
Do not search against user or owner phones. Search only an opt-in `public_phone`, on exact full-number match, returning at most one shop, with per-user limits. Addresses stay user-owned and reach a shop only as a copy on an order.

### Cited Findings
- `users.phone` is unique and is the login — `Initial.cs:343-346`; `ShopRegistrations.cs:42`
- `/shops` has no rate limit (`PlannerEndpoints.cs:26`); existing limiters are per IP only — `API/Identity/AuthSetup.cs:95-108`
- Household orders take no address: `PlaceOrderRequest` has none (`API/Planner/PlannerModels.cs:45-53`). Only the public store collects one, as free text on the order — `API/Planner/StoreEndpoints.cs:94-99,145`; `Order.Address` at `API/Planner/PlannerEntities.cs:80`, max 300 (`AppDbContext.cs:175`)
- `orders` are visible to the shop and to the placer — `HouseholdPlanner.cs:186-196`
- Privacy policy draft says "We don't collect location tracking" and lists shop data as name, area, UPI, staff names and phones — `docs/privacy-policy.md:5-7`
- Earlier repo research advises leaving out shop photos unless there is a stated purpose and asking for geolocation only for flagged shops — `reports/Shop subscriptions and AI admin agent.md:13`. Discovery is now that stated purpose, but it needs saying in the notice.
- DPDP duties expected from about May 2027, per earlier repo notes, not re-verified here — `reports/Team kharcha and app growth.md:41`
- OSM's public tile server: visible attribution required, no SLA, no offline or prefetch, commercial use at most risk of withdrawal, blocking without notice for heavy use — [OSM tile policy](https://operations.osmfoundation.org/policies/tiles/)

### Phone enumeration design
- Full 10-digit normalized match via `PhoneNumber.Normalize`, no partial matching, no `Contains`.
- Match only `shops.public_phone`, an explicit owner setting. Default it from nothing. A shop may enter a landline or a counter phone.
- Never echo the number back; return the shop card only. Same response shape for "no shop" as for an empty search.
- New per-user limiter, partitioned on `user.UserId()`, roughly 10 phone lookups an hour and a separate 60/min for general search. Exact numbers are a starting guess. Log to audit, and watch for sweeps.
- Store still exposes the owner's phone by slug (`StoreEndpoints.cs:62`). Consider switching it to `public_phone ?? owner` with notice to owners.

### Address and location design
- `user_addresses` is keyed by `user_id`. Add RLS `user_id = app.user_id`, as a new pattern, plus a query filter. Not a `shop_id` table. Check `app.user_id` is set on all signed-in requests before relying on it.
- Add optional `addressId` to `PlaceOrderRequest`; snapshot the text into `Order.Address` so a later edit does not change history. Send no coordinates to shops unless delivery needs them.
- Search location is used for the request only: no storing, no logging query strings at nginx or app level, since `lat`/`lng` are in the URL. Consider rounding client coordinates to 3 decimals (about 110 m), or POST.
- Allow search by saved address or pincode without browser location permission.
- Limit to 5 addresses. Delete with the account, and add to any data export. Update the privacy policy and the household notice.
- Shop-owner GPS for home-run shops can reveal a home: allow the owner to hide the exact pin (show market only) and to delete the photo. Review new pins; agent GPS is more trustworthy than a self-set pin, hence `location_source`.
- Rank by distance only, never by plan, to avoid paid-placement claims unless disclosed.

### Map UI
- Default to no map library: "Use my location" plus a pin adjust is the only map need. The repo's reports mention a first-load budget, so lazy-load Leaflet on that screen only. Show results as a list with distance and an external "Open in Maps" link.
- Do not rely on public OSM tiles in production given the policy; use a provider with a commercial plan, or skip the map in v1 and use GPS capture with accuracy display, as agents do at `AgentShops.tsx:100`.

### Build order
1. Markets table, migration, admin panel, picker.
2. Copy GPS, address and front photo on approval (fixes `ShopRegistrations.cs:393`); shop image endpoints.
3. Search filters, shared `Listed` predicate, nearby.
4. Saved addresses and `addressId` on orders.
5. Phone lookup, only after the owner opt-in and limiter exist.

Tests to extend: `PlannerTests.cs`, `ShopRegistrationTests.cs`, `ShopIsolationTests.cs`, `PlatformTests.cs`, `FieldAgentTests.cs`, all in `backend/tests/GroceryKhata.Api.Tests/`.

### Gaps
- Does a household profile address exist? The privacy policy says households give an address, but no `Address` on the identity entities was found (grep of `Identity/IdentityEntities.cs` returned none).
- Whether account deletion for household users exists: no endpoint found in the files searched, which matters for `user_addresses`.
- Legal review of publishing shop photos and owner phones has not been done.
