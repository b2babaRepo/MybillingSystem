# Shop own category images: current app state (read from code, not a running app)

Sources are local files (paths relative to repo root, line numbers at time of reading, branch claude/email-at-signup).

## Where are category/menu tiles defined, and how are names and images stored and served?

### Takeaway
Built-in trees live in frontend code (kirana in categoryTree.ts, other trades in tradeMenus.ts). Platform admins layer changes on top through the `MenuNode` table: names in hi/en/gu, order, hidden flag, parent, words, icon, plus one picture per (trade, key). The pictures are stored as bytes in Postgres and served from a public, immutable-cached URL.

### Cited Findings
- The jewellery tile "चेन, हार, मंगलसूत्र · Chains, necklaces & mangalsutra" is a built-in node, key `gold-chain`, icon `ring`, matched by regex on item names. — [frontend/src/lib/tradeMenus.ts:313](frontend/src/lib/tradeMenus.ts). A separate jewellery "kinds" chip `necklace` ("हार, मंगलसूत्र") is at [tradeMenus.ts:125](frontend/src/lib/tradeMenus.ts).
- `baseTree(trade)` picks KIRANA or `TRADE_MENUS[trade].tree`, and `menuTradeOf` maps a trade to the trade that owns its tree. — [frontend/src/lib/menuConfig.ts:23-32](frontend/src/lib/menuConfig.ts)
- `MenuNode` entity has Trade, Key, Kind ("dept"/"cat"), ParentKey, NameHi/NameEn/NameGu, SortOrder, IsHidden, Words, Icon, PictureType, Picture (byte[]), PictureAt and UpdatedAt. The doc comment says "Platform-owned: one menu for every shop of the trade". — [backend/src/GroceryKhata.Api/Catalogue/MenuNodes.cs:9-54](backend/src/GroceryKhata.Api/Catalogue/MenuNodes.cs)
- Routes: public `GET /api/v1/menu/{trade}` and `GET /api/v1/menu-pictures/{trade}/{key}`. Admin group `/api/v1/platform/menu/{trade}/{key}` (PlatformAdmin and PlatformCatalogue policies, RecordsActivity): `PUT ""`, `DELETE ""` (reset), `PUT /picture` (request limit 5.6 MB), `DELETE /picture`. — [MenuNodes.cs:67-80](backend/src/GroceryKhata.Api/Catalogue/MenuNodes.cs)
- Admin picture upload: up to 4 MB in (`MaxUpload`), decoded by `Common.Photos.Decode`, then the server makes a 320 px WebP square at quality 80 (`PhotoResize.Square(..., PhotoResize.Thumb, 80)`). — [MenuNodes.cs:64-65, 124-149](backend/src/GroceryKhata.Api/Catalogue/MenuNodes.cs); [PhotoSources.cs:15-33](backend/src/GroceryKhata.Api/Catalogue/PhotoSources.cs) (pads to a white square, never enlarges)
- The picture is served with `Cache-Control: public, max-age=31536000, immutable`, and the URL is versioned with `?v=` from PictureAt. — [MenuNodes.cs:158-166](backend/src/GroceryKhata.Api/Catalogue/MenuNodes.cs); [menuConfig.ts:47-48](frontend/src/lib/menuConfig.ts)
- `applyMenu` merges the nodes into the base tree (names, icon, picture, extra words, hidden, new categories and departments). `useMenuTree`/`useTradeTrees` fetch with a 10 min staleTime. — [menuConfig.ts:57-123](frontend/src/lib/menuConfig.ts)
- `AisleTiles.tsx` draws the grids of tinted tiles ("the aisle's picture and a short name below") and shows only aisles the shop stocks. — [frontend/src/components/AisleTiles.tsx:15-17](frontend/src/components/AisleTiles.tsx)
- Jewellery master data contains, for example, "Gold mangalsutra,मंगलसूत्र,Gold chains and necklaces". — [backend/src/GroceryKhata.Api/Catalogue/Data/jewellery-master.csv:10](backend/src/GroceryKhata.Api/Catalogue/Data/jewellery-master.csv)

### Inferences
- Tile names are stored only as platform data (code plus MenuNode). No shop can rename or relabel them.

### Gaps
- I did not check the deploy/demo seed scripts (seed-jewellery.mjs and the others) for MenuNode rows. They seed shops and items through the API, and I found no menu-picture seeding in the grep.

## Can the platform admin set, replace or remove a category image or heading today? Can a shopkeeper? Is there a per-shop override?

### Takeaway
The platform admin can already set, replace and remove a picture for every department or category, and can hide, reset or delete nodes. A built-in heading cannot be deleted, only hidden or reset. Shopkeepers already have a per-shop override table, `ShopPicture`, but the UI only uses it for **departments** (rail headings) on the bill-screen menu. Category tiles never read it, and neither does the customer store.

### Cited Findings
- The admin UI is `PlatformMenuPanel` (Platform screen, section "menu"). — [frontend/src/screens/PlatformScreen.tsx:22, 317](frontend/src/screens/PlatformScreen.tsx)
- Admin picture upload: `PUT /v1/platform/menu/{trade}/{key}/picture`. The "Remove picture" link (DELETE) shows only when a picture exists. — [frontend/src/screens/PlatformMenu.tsx:156-172](frontend/src/screens/PlatformMenu.tsx)
- The admin has a "hide" checkbox. The reset/delete button sends `DELETE /v1/platform/menu/{trade}/{key}`. For a built-in node it is labelled `menuAdmin.resetBuiltIn` (back to the default); only an admin-made node gets `menuAdmin.delete`. — [PlatformMenu.tsx:200-204](frontend/src/screens/PlatformMenu.tsx); the backend reset deletes the row, picture and all ([MenuNodes.cs:117-122](backend/src/GroceryKhata.Api/Catalogue/MenuNodes.cs))
- `ShopPicture` (ITenantOwned): ShopId, Key (regex `^[a-z0-9][a-z0-9:_-]{0,39}$`, so it allows "cat:dal" style keys), ContentType, Data, UpdatedAt. The comment says "A shop's own picture for ... a department ... or a category tile ("cat:dal"). One per key." — [backend/src/GroceryKhata.Api/Catalogue/ShopPictures.cs:9-29](backend/src/GroceryKhata.Api/Catalogue/ShopPictures.cs)
- Routes: `GET /api/v1/shop/pictures` (ShopMember), `PUT /api/v1/shop/pictures/{key}` and `DELETE` (ShopOwner). Max 150 KB, already shrunk on the phone, with no server resize. Public `GET /api/v1/pictures/{shopId}/{key}` (shop must be active, immutable cache). — [ShopPictures.cs:33-97](backend/src/GroceryKhata.Api/Catalogue/ShopPictures.cs)
- Bill-screen `CategoryMenu`: the owner (role === 'owner') can set or remove a picture for the **selected department**. Department picture order is `ownPicture(d.key) ?? d.picture (platform) ?? tilePhoto(best-selling item)`. — [frontend/src/components/CategoryMenu.tsx:116-143, 166-188](frontend/src/components/CategoryMenu.tsx)
- Category tiles in the same component use only `entry.category.picture ?? tilePhoto(entry.items)`, which means the platform picture, then the photo of an item. They never call `ownPicture`. — [CategoryMenu.tsx:208, 238, 303](frontend/src/components/CategoryMenu.tsx)

### Inferences
- The backend half of "each shop has its own category image, default to the platform image" already exists in `ShopPicture`. The missing parts are the UI for category tiles, applying the fallback chain to categories, and the customer store.
- "No remove option on the heading": the shopkeeper has no control over a heading (name or visibility). Admins can hide or reset a heading but cannot delete a built-in one. The shop-side "remove" today removes only the shop's own department picture, which falls back to the platform image. That matches the requested "keep the new one or go back to the default" behaviour, but only for departments.

### Gaps
- No per-shop name override or per-shop hide exists for headings or tiles (none found in MenuNode or ShopPicture).

## What does the customer app show, and from which source?

### Takeaway
The customer store (`StoreApp`) reads only the platform tree and shows **item** photos on cards. I found no use of menu pictures or shop pictures there, so customers cannot see any per-shop difference in category images today.

### Cited Findings
- `Catalogue` calls `useMenuTree()` with no trade argument, so it uses the default `MENU_TRADE = 'kirana'`. — [frontend/src/screens/store/StoreApp.tsx:214-216](frontend/src/screens/store/StoreApp.tsx); [menuConfig.ts:23, 105](frontend/src/lib/menuConfig.ts)
- Store cards use `imageUrl(shopId, itemId, imageAt, 'thumb')` (item photos). Shop-own categories appear as `cat:` chips with name and count only. — [StoreApp.tsx:324-327, 363](frontend/src/screens/store/StoreApp.tsx)
- A grep for `/v1/pictures`, `ownPicture` and `.picture` in frontend/src/screens/store found no hits.

### Inferences
- A jewellery store probably does not show the jewellery tree (with `gold-chain`) in the store at all, since it calls `useMenuTree()` for kirana. That needs checking in a running app.

### Gaps
- Not verified in a running app or against seeded demo shops.

## Existing image upload infrastructure that could be reused

### Takeaway
There are three patterns: platform-side server resize (menu and master photos, 4 MB in, 320 px WebP out), shop-side phone-shrunk upload (item photos and ShopPicture, 150 KB cap), and public, versioned, immutable GET URLs. ShopPicture is the closest fit and can be reused directly.

### Cited Findings
- `Photos.Decode(dataUrl, maxBytes)` accepts WebP, JPEG or PNG data URLs. — [backend/src/GroceryKhata.Api/Common/Photos.cs:3-9](backend/src/GroceryKhata.Api/Common/Photos.cs)
- Master item images: `PUT/DELETE /api/v1/platform/master-items/{id}/image` (4 MB in, 5.6 MB request limit), public `GET /api/v1/master-images/{id}`. — [backend/src/GroceryKhata.Api/Catalogue/MasterPhotos.cs:34-46](backend/src/GroceryKhata.Api/Catalogue/MasterPhotos.cs)
- Shop item extra photos: `POST/DELETE /api/v1/products/{id}/photos` with MaxExtra 5, 150 KB full and 40 KB thumb, public `GET /api/v1/images/{shopId}/{productId}/{photoId}`. — [backend/src/GroceryKhata.Api/Catalogue/ProductPhotos.cs:33-47](backend/src/GroceryKhata.Api/Catalogue/ProductPhotos.cs)
- Phone-side compression: `shrinkPhoto(file, 512, 60_000)` and `(320, 20_000)` for item photos. CategoryMenu calls `shrinkPhoto(file)` with its defaults. — [frontend/src/lib/images.ts:25](frontend/src/lib/images.ts); [CategoryMenu.tsx:131](frontend/src/components/CategoryMenu.tsx)

### Inferences
- A shop category image is a `ShopPicture` row keyed by the category key. Because ShopPicture has no server resize, the phone's shrink is the only size control (150 KB cap).

### Gaps
- Key collisions: a department and a category could share a key string. The "cat:" prefix convention appears in the comment, but CategoryMenu passes raw department keys. A convention for category keys needs deciding.

## Does changing the menu go through the pending-approval (risky) flow?

### Takeaway
Yes for the platform node PUT and DELETE (24 h wait or super-admin approval). Picture PUT and DELETE are **not** in the risky list. Shop-side picture changes are ordinary shop-owner calls, outside the platform gate.

### Cited Findings
- `Risky` includes "PUT /menu/{trade}/{key}" and "DELETE /menu/{trade}/{key}", with `DelayHours = 24` and approval by PlatformSuper. — [backend/src/GroceryKhata.Api/Shops/PendingActions.cs:62-83](backend/src/GroceryKhata.Api/Shops/PendingActions.cs)
- The RecordsActivity filter calls `PendingActions.GateAsync` when the action is in Risky. — [backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs:69, 181-182](backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs)

### Inferences
- Admin picture changes take effect immediately and are logged as activity. Renaming, hiding and resetting wait for approval.

### Gaps
- None.

## Relevant decisions in earlier reports

### Takeaway
Both reports favour the model the user is asking for: platform default, private shop override, resolved at display time.

### Cited Findings
- "Master list photos for all shops": the master photo goes out by live link, and the shop can replace it with a **private override**. Resolution order is "the shop override, then the master photo, then the category placeholder". No per-shop copies, versioned immutable URLs, a history row per master change, and an opt-in "Share with other shops" tick into an admin queue. — [reports/Master list photos for all shops.md:3, 40-46](reports/Master%20list%20photos%20for%20all%20shops.md)
- "Category menu for all shop types": one shared `<CategoryMenu>` shell with a per-trade tree registry. Tiles run three per row with a photo or icon, name and count. Multi-trade shops get a trade switch. — [reports/Category menu for all shop types.md:3-11](reports/Category%20menu%20for%20all%20shop%20types.md)
- "Category menu for item ordering": the tile photo is "the shop's own best-selling item in that category, else the master photo at 320 px, else the SVG". Labels matter more than pictures. — [reports/Category menu for item ordering.md:50, 65](reports/Category%20menu%20for%20item%20ordering.md)

### Inferences
- Gap against the request, in summary: (1) the shopkeeper needs to upload and remove pictures for category tiles, not only departments; (2) every tile renderer (CategoryMenu tiles, AisleTiles, PickItemsScreen, StoreApp) needs the fallback chain shop → platform → item photo → icon; (3) the customer store needs the shop's trade tree and its ShopPictures, so customers see differences between shops; (4) a "remove heading" option is needed on the shop side. That could be a per-shop hide, which does not exist, or "remove my picture, go back to the default", which exists for departments only. The admin side would need a delete-or-replace choice for built-in headings, which today can only be hidden or reset.

### Gaps
- What the user means by "remove heading" (hide the department for one shop, or drop the shop's custom image) is ambiguous and needs clarifying.
