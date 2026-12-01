# Catalogue, master lists, category menus and online store (live main 63c716d)

Paths relative to repo root of the read-only checkout (livemain). B = backend/src/GroceryKhata.Api, F = frontend/src.

## Master item seeding and master-list maintenance

### Takeaway
Seeding is idempotent by name, but the start-up "re-group" step silently reverts any admin category change to a category that is not one of the CSV's groups, and the shipped CSVs still carry pre-GST-2.0 12% / 28% rates that the app then offers to shops as "corrections".

### Cited Findings
- CONFIRMED (important) — Start-up re-grouping undoes admin category edits. B/Catalogue/MasterItems.cs:269-277: every existing row whose Category is not in the set of CSV categories (`groups`) is moved to the CSV's category for its name (or a StarterGroups mapping) on every start. Scenario: admin moves "Dettol liquid" (medical) into a new category "Antiseptics" via PUT /platform/master-items/{id}; next deploy/restart, SeedListsAsync puts it back in "First aid & wound care". The comment "one an admin has put in a current group is left" only protects categories already in the CSV. Fix: run the migration once (flag/migration table) or only move rows whose category is in a known list of *old* categories (like StarterGroups keys), never arbitrary unknown ones.
- CONFIRMED (important, data) — Obsolete GST slabs in CSVs. Python scan of B/Catalogue/Data/*.csv: 12% in toys (46 rows, e.g. "Soft toy,…,9503"), lodge 15, sweets 10, dairy 9, beauty 3, banquet 2; 28% in sales-service 7 (e.g. "Bike tyre,…,8714"). The 12%/28% slabs were removed by the Sept-2025 GST rationalisation (5/18/40); Check() at MasterItems.cs:711 itself tells admins "Choose a GST rate: 0, 5, 18 or 40%" yet still accepts 12/28. Because CompareAsync (464-488) offers master GST as a "change" to shops, shops are nudged to wrong rates. Fix: correct CSV rates (or blank them for CA review) and drop 12/28 from Check for new entries.
- CONFIRMED (quality) — No duplicates, short rows, bad HSN, over-long categories or bad pack sizes in any CSV (scan of 17 files, ~4,500 rows). Units used (runningft, sqft, jar, cft…) all exist in enum Unit (B/Catalogue/Product.cs:193).
- CONFIRMED (nit) — Admin rename can create duplicates: ChangeAsync (MasterItems.cs:744-760) has no same-trade name uniqueness check unlike AddAsync (734). Two rows with one name then make seeding/update matching pick `g.First()` (205) arbitrarily.
- CONFIRMED (quality) — Admin bulk import wipes fields not in the paste: ImportAsync → Apply (717-723) sets NameHi, GstRate, HsnCode, PackSizes from the line even when those columns are empty; re-importing a 3-column list clears GST/HSN/pack sizes on existing items. Fix: on update, only overwrite non-empty columns.
- PLAUSIBLE — "New" flag heuristic (260-265): added rows are marked CreatedAt (shown as new for 30 days, line 458) only if ≥50% of the CSV already existed. A CSV that grows from N to >2N rows in one release shows none as new; a first fill on a tiny list that overlaps starter items could mark all as new. Start-up cost: every boot reads 17 CSVs and loads each trade's master rows (~4.5k) — acceptable but repeated forever; a version stamp would skip it.

## From-master picking and update check

### Takeaway
Picking is restricted to the shop's trades and links MasterItemId; update matching prefers MasterItemId and falls back to name only for unlinked items.

### Cited Findings
- CONFIRMED (ok) — AddToShopAsync (359-392) filters items to `trades.Contains(i.Trade)` and IsActive; pack sizes produce one item per size with Packet unit for weight/volume (452); clothes sizes become styles (450).
- PLAUSIBLE — Name fallback in CompareAsync/LinkByNameAsync (474-475, 553) uses a case-insensitive name dictionary built with TryAdd (522-535): when two trades of a multi-trade shop have an item with the same name (e.g. "Engine oil" in hardware and sales-service), the unlinked product links to whichever master was enumerated first, and may then be offered that trade's GST/HSN as a "correction".
- PLAUSIBLE — ScheduleOf (505-519) marks every item in "Heart…" categories as Schedule H, including the "Heart & BP" group that StarterGroups maps old "Diabetes & BP" (incl. devices?) into; the H1 molecule check is substring (e.g. any name containing "ofloxacin"). Owner can change it, so low impact.

## Category menu on bill screen, supplier orders, store

### Takeaway
The menu now shows every tile of every trade (empty ones too) and unpriced items, but the unpriced-item flow re-asks the price on every "+" tap for staff, admin-hidden categories hide only the tile not the items, and trade menus depend on shop settings being loaded.

### Cited Findings
- CONFIRMED (important) — Unpriced item asks price again on every tap. F/screens/BillScreen.tsx addFromMenu (added in 378e330): price prompt runs whenever `p.sellingPrice <= 0`; the "+" stepper in CategoryMenu Card calls the same onAdd. For a non-owner (no save) or offline/failed save, the product stays at 0, so adding a 2nd unit re-prompts each time; for owners it re-prompts until the products refetch lands. Fix: if the item is already in the cart, reuse that line's unitPrice (or increment the existing line) instead of prompting.
- CONFIRMED (quality) — Admin "hide category" doesn't hide items: applyMenu (F/lib/menuConfig.ts:62) drops the hidden category; categoryOf/categoryByMaster (F/lib/categoryTree.ts:142-165) then place its items via another category's words or in OTHER → "More items". Same online: StoreEndpoints returns all priced active items regardless (B/Planner/StoreEndpoints.cs:89-90). If "hidden" is meant to hide from customers, it does not.
- CONFIRMED (quality) — Category moved to a hidden or removed department vanishes with no fallback: menuConfig.ts:86 `deptOf.get(p.dept)?.categories.push` silently drops it; its items fall to "More items".
- CONFIRMED (nit) — Dead fallback / stale doc: buildTradeMenus (categoryTree.ts ~218-254) says "Trades with no items are left out" but since 90c9f04 every department is pushed, so `out.every(x => x.menu.length === 0)` is never true and the "All items" rail never appears; unplaced items always go under "More items" after all empty tiles of the main trade.
- PLAUSIBLE — Multi-trade menu needs shop settings: CategoryMenu.tsx:69-73 derives trades from useShopSettings; when settings aren't loaded (first paint, offline without cache) `trades` is [] and a clothes/medical shop gets the kirana tree via buildMenu, whose <50% rule collapses to one "All items" tile. Fix: fall back to session/persisted shop type.
- PLAUSIBLE — Admin words are substring, not whole-word: wordsRule (menuConfig.ts:38-41) builds /a|b/i, and custom categories are tested first for every trade (categoryTree.ts:145, 156). A kirana custom category with word "oil" captures "Engine oil"/"Toilet cleaner" from other trades — the exact problem 3af4e40 fixed for item pictures. Fix: reuse the `words()` whole-word builder from itemArt.ts.
- CONFIRMED (ok) — Item picture whole-word rule (3af4e40, F/lib/itemArt.ts `words`): lookarounds on [a-z] with plural (s|es) is correct for "teak"/"toilet"/"price"; compounds like "Teabags" no longer match (minor loss); Hindi alternatives remain substring-matched.

## Admin-managed trades and menus (PRs #21, #25)

### Takeaway
Authorization is in place (PlatformApprover for trades), but changing a shop's trades has no side effects on its items or plan and the owner request endpoint accepts anything.

### Cited Findings
- CONFIRMED — PUT /platform/shops/{id}/trades requires PlatformApprover and validates enum values (B/Shops/PlatformEndpoints.cs TradesAsync, commit 3905eec); owner endpoints POST/DELETE /shops/trades-request require ShopOwner. ShopSettingsUpdate now ignores Type/ExtraTypes.
- PLAUSIBLE — Changing main trade/removing an extra trade leaves existing products, master links and the trade-specific plan (PR #20 plan-by-trade) untouched; items of a removed trade drop to "More items" and update checks stop matching them (CompareAsync only loads masters of current trades). No new trade list is added (AddTradeListAsync runs only at admin shop creation).
- CONFIRMED (ok) — menuTradeOf shares building_materials with hardware (menuConfig.ts:29-33); every ShopType in TRADE_MENUS has a tree (tradeMenus.ts:445-465).

## Online store visibility and anonymous data

### Takeaway
Only active, priced items are shown, but the anonymous store endpoint discloses exact stock counts and full jewellery piece details.

### Cited Findings
- CONFIRMED — StoreEndpoints.GetStoreAsync (B/Planner/StoreEndpoints.cs:89-95) filters IsActive && SellingPrice>0; unpriced/hidden items aren't orderable; PlaceAsync re-reads prices server-side (210, 228).
- CONFIRMED (privacy/quality) — `Available = Stock - Reserved` (line 92) is returned anonymously, exposing exact stock levels to competitors (uncounted shows sentinel 9999, line 28). Fix: return in-stock/low/out buckets or cap (e.g. min(available, 20)).
- CONFIRMED (privacy) — Jewellery pieces online include HUID, gross/net weight and tag number (StorePieceDto line 14, built 129-137) for up to 500 pieces; HUID exposure is probably unnecessary for browsing.
- CONFIRMED (perf nit) — With running offers, the endpoint loads all priced products a second time (line 107) just for offer evaluation.
