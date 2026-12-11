# Product pictures in Grocery Khata

Checked 8 November 2026 against the working tree on `feature/phase1-walking-skeleton`. Code is cited as `path:line`. No code or data was changed.

Live check: http://127.0.0.1:8088 in the built-in browser at 375x812. That browser was already signed in as the clothes demo shop, Demo Fashion House, so no sign-in was needed. I only opened Items and one size's item page. I did not tap Add photo or save anything.

## How can a shop add a picture today?

### Takeaway
The feature exists and works on every plan and for owners and helpers, but only from one place: the single item page (`#/p/{id}`). It stores one photo per item row, so for clothes it means one photo per size, not per style. Size limits, nginx, the 1 MB API limit and ImageSharp do not block it.

### Cited Findings

**Where and who**
- The only shop-side upload control is `PhotoCard` on the item page, placed just under the item header — `frontend/src/screens/ProductScreen.tsx:51`, `:317-383`.
- Other ways to get a photo:
  - Barcode lookup from Open Food Facts, with a credit line — `frontend/src/screens/ProductScreen.tsx:372-378`, `backend/src/GroceryKhata.Api/Catalogue/PhotoSources.cs:98-131`.
  - The platform team's master photo, which shows until the shop adds its own — `backend/src/GroceryKhata.Api/Catalogue/MasterPhotos.cs:9-12`, `backend/src/GroceryKhata.Api/Catalogue/ProductImages.cs:109-116`.
- Roles: upload and delete need only `ShopMember`, so helpers can do both — `backend/src/GroceryKhata.Api/Catalogue/ProductImages.cs:46-48`, `backend/src/GroceryKhata.Api/Identity/AuthSetup.cs:61-64`. The item route has no owner check — `frontend/src/App.tsx:415-416`.
- Plans: the image endpoints carry no `RequireFeature`, so Free can upload — `backend/src/GroceryKhata.Api/Catalogue/ProductImages.cs:46-48`. There is also no per-plan photo limit: the plan fields are customers, staff, owners and WhatsApp — `backend/src/GroceryKhata.Api/Billing/Subscriptions.cs:371-389`.
- The online store itself does need the Store feature, which Free lacks — `backend/src/GroceryKhata.Api/Planner/StoreEndpoints.cs:74`, `backend/src/GroceryKhata.Api/Billing/Subscriptions.cs:371`.

**File limits and resizing**
- The phone resizes first. `itemPhotos` makes a 512 px copy (target 60 KB) and a 320 px copy (target 20 KB) — `frontend/src/lib/images.ts:12-15`.
- It writes WebP, or JPEG where WebP is not available, stepping quality 0.8 to 0.4 — `frontend/src/lib/images.ts:38-44`.
- Server limits: WebP, JPEG or PNG only, 150 KB for the full photo and 40 KB for the thumbnail — `backend/src/GroceryKhata.Api/Common/Photos.cs:6`, `backend/src/GroceryKhata.Api/Catalogue/ProductImages.cs:38`, `:41`.
- Worst case body is about 253 KB ((150 KB + 40 KB) x 4/3 for base64, my arithmetic). That is well inside:
  - the API's 1,048,576-byte limit — `backend/src/GroceryKhata.Api/Common/Hardening.cs:22`
  - production nginx at 1m — `deploy/nginx-grocery-khata.conf:14`
  - demo nginx at 3m — `deploy/demo/nginx.conf:12`
- The 3m production block covers only AI order draft and transcribe — `deploy/nginx-grocery-khata.conf:17-18`. Item photos do not need it.
- The original camera file never leaves the phone, so its size does not matter to the server. It does matter on the phone: `shrinkPhoto` decodes the full file, and `itemPhotos` does this twice in a row — `frontend/src/lib/images.ts:14`, `:23`.
- The phone crop is a centre square — `frontend/src/lib/images.ts:32-33`. The server path pads to a square on white so "the whole pack stays in view" — `backend/src/GroceryKhata.Api/Catalogue/PhotoSources.cs:24-27`.

**Offline**
- Viewing: photos are cached by the service worker, capped at 400 entries and 30 days — `frontend/vite.config.ts:47-56`. The cache pattern covers `/api/v1/images/` only, so direct `/api/v1/master-images/` URLs (the Suggested list, `frontend/src/screens/ItemsScreen.tsx:118`) are not cached offline.
- Uploading: not offline. `upload` calls `api()` directly, not the outbox — `frontend/src/screens/ProductScreen.tsx:339`. Offline it fails with the fixed English text "No connection" — `frontend/src/lib/api.ts:5-8`, shown raw at `frontend/src/screens/ProductScreen.tsx:333`, `:379`.
- An item added offline and still pending shows the same button, because `PhotoCard` has no `pending` check. Its server row may not exist yet, and `PutAsync` then returns 404 — `backend/src/GroceryKhata.Api/Catalogue/ProductImages.cs:65-69`.

**Style items, variants, list and tiles**
- `ProductImage` is keyed on one product: "one photo per item" — `backend/src/GroceryKhata.Api/Catalogue/ProductImages.cs:15-16`. Each size or colour is its own `Product` sharing `StyleName` — `backend/src/GroceryKhata.Api/Catalogue/Product.cs:110-114`. There is no style-level photo.
- Items list, style card: uses the first size that has a photo, so one photo on any size shows on the card — `frontend/src/screens/ItemsScreen.tsx:158`.
- Bill tile, style card: uses `entry.items[0]` only, which is the smallest size after sorting — `frontend/src/screens/BillScreen.tsx:356`, `frontend/src/lib/styles.ts:29-31`, `:51`. **A photo added to M, L or XL does not show on the bill tile. This is a real bug.**
- Bill size picker: text only, no photos — `frontend/src/screens/BillScreen.tsx:392-400`.
- Online store: no style grouping. Each size is a separate card with its own photo, because the store DTO has no style field — `backend/src/GroceryKhata.Api/Planner/StoreEndpoints.cs:81-86`, `frontend/src/screens/store/StoreApp.tsx:175-180`. One photo on a Kurta leaves its other sizes showing a drawn picture.
- Ordinary items work on the Items list (with tap to zoom) and bill tiles — `frontend/src/screens/ItemsScreen.tsx:179-190`, `frontend/src/screens/BillScreen.tsx:367`.
- Price tags and printed bills show no item photo — `frontend/src/screens/TagsScreen.tsx:24`, `:55-59`, `frontend/src/screens/PrintScreen.tsx:275` (the only photo there is a prescription).
- The text "Your photo shows on bills" therefore means bill tiles, not the printed bill — `frontend/src/i18n/enMore.ts:170`.

**ImageSharp and the Debug demo**
- Shop uploads do not use ImageSharp. `PutAsync` only base64-decodes — `backend/src/GroceryKhata.Api/Catalogue/ProductImages.cs:58-74`.
- ImageSharp is used for barcode photos, master photos, and making a thumbnail for older photos — `PhotoSources.cs:119`, `MasterPhotos.cs:58`, `ProductImages.cs:123`.
- The demo is built in Debug because there is no Six Labors key — `deploy/demo/Dockerfile.api:4-5`. In ImageSharp 3.2.0 the licence check has `ContinueOnError` on for Debug configurations only — NuGet package `build/SixLabors.ImageSharp.targets:35-43`. No `sixlabors.lic` is in the repo; it is git-ignored — `.gitignore:26-27`.
- So the licence affects the production Release build, not phone uploads. A key is required to build, and firms under USD 1 million revenue can apply for a free Community licence — [Six Labors pricing](https://sixlabors.com/pricing/).

### Inferences
- The storage cost is small: about 80 KB per photo at target sizes, 190 KB at the server's maximum.
- Without any cap, a shop can store as many photos as it has items. That is a cost risk, not a bug today.

### Gaps
- I did not run a real upload, because the task forbade changing data. Upload success is from the code, not a live run.
- Real-world size of a clothes photo is unmeasured. Earlier estimates cover pack shots on white — `research_notes/Product image grid for mobile/image_size_and_memory.md:33`. Fabric texture will likely compress worse and hit lower quality steps.

## Why might the owner not see or use it?

### Takeaway
Nothing is hidden by plan, role or shop setting. The likely problem is that the button is in only one place, and not where owners look. The two strongest causes are that Add item has no photo field and that the Items list gives no hint. For clothes shops, a photo also seems to vanish, because it attaches to one size. I cannot say which cause hit this owner: the message names no shop, phone or screen.

### Cited Findings

**Seen live in the clothes demo (375 px wide)**
- Items page: 32 items, no images, no file input, and the word "photo" appears nowhere on the page.
- The visible rows are all style cards, including master items such as "Free size" ones.
- Each card has a cart emoji, the name, Tags, + Stock in, and size chips.
- The title row is so tight that "Cotton Kurta" is cut to "Cotto…", and there is no room for a third button.
- Tapping the chip "S · Blue" opens "Cotton Kurta Blue S". The Add photo button is there, 264 px from the top of an 812 px screen, so it is visible without scrolling.
- The input is `accept="image/*" capture="environment"`.
- The text beside it says "Add a photo of the pack", and a barcode box for Open Food Facts sits under it. Both are grocery wording on a clothes item.

**Causes, most likely first**
1. **Add item has no photo field.** The sheet stops at name, price, stock and GST, then stays open for the next item, so the owner never lands on the item page — `frontend/src/screens/ItemsScreen.tsx:273-346`, comment at `:312`.
2. **The Items list gives no hint.** The placeholder tile is a plain `aria-hidden` span — `frontend/src/screens/ItemsScreen.tsx:160`, `:189`. On a style card the picture and the name are not tappable at all; only the size chips open anything — `:157-175`. An owner has no reason to tap "S · Blue" to add a picture of the kurta.
3. **Camera only, so likely no gallery.** Android Chrome was designed to treat `capture` as a hint to go "directly" to the camera app — [W3C list, Chrome team, 2012](https://lists.w3.org/Archives/Public/public-device-apis/2012May/0134.html). A vendor doc says the same, and that leaving out `capture` gives a gallery and camera chooser — [starti.app](https://docs.starti.app/reference/camera). A test report found `capture` opens the camera with "no option to select an existing file" — [addpipe, July 2025](https://blog.addpipe.com/html-file-input-accept-video-camera-option-is-missing-android-14-15/) (tested on video).
   - The specification is softer: it only says a picker optimised for capture SHOULD be used — [W3C HTML Media Capture](https://www.w3.org/TR/html-media-capture/). MDN says the system may offer an existing file or a new capture — [MDN](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Attributes/capture).
   - The code comment claims gallery works, which conflicts with the attribute — `frontend/src/screens/ProductScreen.tsx:314-315`, `:357`. Photos from suppliers on WhatsApp would be unreachable.
4. **The photo looks lost on clothes.** It goes on one size only. The bill tile shows only the smallest size's photo, and the store shows it on one card — see the section above. An owner who added it to M would see nothing on the bill.
5. **Upload errors are raw and in English.** This covers offline ("No connection"), a pending item, and a file `createImageBitmap` cannot read. There is no retry, and no Hindi text for these — `frontend/src/screens/ProductScreen.tsx:332-334`, `frontend/src/lib/api.ts:5-8`.

**Ruled out**
- Plan, role and shop type: no gate exists (see above).
- nginx and the API body limit: the phone sends about 250 KB at most.
- ImageSharp licence and the Debug build: not on the upload path.
- Content Security Policy: `img-src` allows self, data and blob — `deploy/nginx-grocery-khata.conf:13`.

**Side risk**
- Image GETs skip the app's rate limit — `backend/src/GroceryKhata.Api/Catalogue/ProductImages.cs:52` — but still pass nginx at 20 requests per second with burst 40 — `deploy/demo/nginx.conf:2`, `:15`.
- A long photo grid on a cold cache could get rejected requests. `ItemCard` would then show the drawn picture — `frontend/src/components/ItemCard.tsx:59`. I did not test this.

### Inferences
- Causes 1 and 2 apply to every shop type. Causes 3 and 4 hit clothes shops hardest.
- The fix should add entry points rather than rebuild storage. The storage works.

### Gaps
- I do not know the owner's shop, phone or browser. Ask which screen they tried and whether a button appeared.
- I did not test `capture` on a real Android or iPhone. The browser pane cannot show the native picker. The sources are old, vendor-written or video-focused, and they disagree, so test on one low-end Android phone before relying on cause 3.

## What is the best design for small shops, and what do rivals do?

### Takeaway
Offer two plain buttons, Camera and Gallery, at the moment of adding an item and on the list thumbnail. Keep one photo per style, with an optional different photo per colour. Keep the whole garment in frame instead of cropping. Show photos on bill tiles and the store, and leave them off price tags. Rivals put the image field in the add-item form, which is the main thing missing here.

### Cited Findings

**Rivals**

| App | Where the photo is added | Limit | Other |
|---|---|---|---|
| Vyapar | In the item form, on add or edit | Up to 5 images per item | Plan limit is stated for product count, not images — [Vyapar guide](https://vyaparapp.in/guides/how-to-create-an-online-store-in-vyapar), [Vyapar video](https://vyaparapp.in/videos/how-to-manage-inventory) |
| myBillBook | Product image is listed among inventory item fields, per a search summary of its [inventory page](https://mybillbook.in/inventory-management-software) | None published that I found | "Show Item Image on Invoice" toggle; PDF and preview show it; items with no image get a placeholder — [myBillBook help](https://knowledge.mybillbook.in/articles/8125842-how-to-display-item-images-on-invoices-and-other-vouchers). Store is on all plans, with some advanced customisation possibly premium — [store help](https://knowledge.mybillbook.in/articles/0552184-how-to-set-up-an-online-store-in-mybillbook-billing) |
| Swipe | In the add-product form; Android offers Camera or Gallery | None stated | [Swipe guide](https://getswipe.in/blog/product-demo/how-to-add-an-image-to-a-product) |
| Dukaan | Per-variant image via a camera button beside the variant | Conflicting: 8, 10 or 24 | Numbers come from search summaries only; the pages returned 403 or 404 to me: [advance catalogue](https://help.mydukaan.io/en/articles/6160886-how-to-use-advance-catalogue), [bulk upload](https://help.mydukaan.io/article/5005-how-to-upload-my-products-in-bulk) |
| Khatabook | No item photo feature found; only bill photos attached to transactions | n/a | [Khatabook blog](https://khatabook.com/blog/khatabook-app-features/) |

- Shopify allows one image per variant, which supports a simple colour-level model — [Shopify help](https://help.shopify.com/manual/products/add-product-variants) (seen as a search summary).

**Repo context**
- Earlier work chose 320 and 512 px WebP and warns against going larger for cards — `research_notes/Product image grid for mobile/image_size_and_memory.md:6-14`.
- Branded packs should use the shop's own or supplied photo, never AI — `research_notes/Master list photos for all shops/own_and_ai_photos.md:79`.
- Clothing research advises hiding product images for discreet items on customer screens — `research_notes/Clothing shop management plan/catalogue_sizes.md:95`.
- Budget: the first-load check counts the entry script, preloads and the `en`/`hi` language file, but not lazy screens — `frontend/scripts/check-budget.mjs:1-3`, `:13-15`.
  - `ProductScreen`, `ItemsScreen` and `BillScreen` are lazy — `frontend/src/App.tsx:19-20`, `:29`, `:39`.
  - `enMore`/`hiMore` load separately — `frontend/src/i18n.ts:14-15`. They do not match the budget's `^(en|hi)-` filter (read from the script; I did not run a build).
  - So this work costs about 0 KB if new strings go in `enMore`/`hiMore`, not `en.ts`/`hi.ts`, and no shared code is added to `HomeScreen` or `App.tsx`.

### Inferences (my design judgement)
- **Camera and gallery:** two inputs side by side, "Take photo" (with `capture`) and "From gallery" (without). This works whichever way a phone treats `capture`, and it is the two-input option addpipe lists. No new dependency.
- **One photo per style:** the default. Sizes of one garment look the same, and a shop will not shoot 4 to 10 sizes.
- **Photo per colour:** optional, and it falls out of the same rule: own photo, else same style and colour, else same style, else master photo.
- **Fit, not crop:** pad to a white square, as the server does. A centre crop cuts a standing kurta or saree. A drag-to-crop screen can wait, and if built it belongs in a lazy chunk.
- **Bill screen:** keep tiles, and add a small photo to the size picker only if colours differ.
- **Online store:** group a style into one card with a size picker. This is a larger change and should follow the photo fix.
- **Price tags:** no photo. Tags are small, the job is price and barcode, and thermal print would be poor.
- **Printed bill:** optional later toggle for A4, like myBillBook. Not for thermal.
- **More than one photo per item:** Vyapar's 5 suits store selling, but owners here still struggle to add the first. Defer it.

### Gaps
- No reliable published limit for myBillBook. Dukaan's limit is unresolved. Khatabook is absence of evidence, not proof it has no such feature.
- Vyapar's mobile button labels and its plan rules for images were not stated.
- I found no data on how many small Indian shops actually add photos.

## Recommended changes, in priority order

### Takeaway
Fix the entry points and the style bug first. All of it is small except store grouping, and none of it touches first load. Reply to the owner now with where the button is.

### Cited Findings
Facts behind each change are cited in the sections above. The ordering, plan caps and effort sizes below are my judgement.

### Inferences

**Now: tell the owner.** Items → tap the item (for clothes, tap a size chip) → Add photo. Ask which screen they tried and whether they wanted a gallery photo.

**P0: make it findable and correct (small, no schema change)**
1. **Fix the bill tile bug.** Use the same "first size with a photo" logic as the Items list — change `frontend/src/screens/BillScreen.tsx:356` to match `frontend/src/screens/ItemsScreen.tsx:158`.
2. **Add Camera and Gallery buttons** in `PhotoCard` — `frontend/src/screens/ProductScreen.tsx:355-359`. Correct the comment at `:314`.
3. **Make the list thumbnail the button.** With no photo, the 52 px tile shows a small camera badge and opens the Camera/Gallery choice, on style cards and plain rows — `frontend/src/screens/ItemsScreen.tsx:158-160`, `:188-190`. This needs no new space in the crowded title row. Tiles with a photo keep tap-to-zoom.
4. **Add a photo step to Add item.** Put an optional photo box at the top of the sheet, uploaded right after save, keeping the sheet open for the next item — `frontend/src/screens/ItemsScreen.tsx:288-308`. If offline, say that the photo needs a connection and can be added later.
5. **Use wording by trade.** For clothes say "Add a photo of this item", and hide the barcode lookup for non-packaged trades — `frontend/src/i18n/enMore.ts:171`, `frontend/src/screens/ProductScreen.tsx:372-378`. Change "bills" to "billing screen" at `enMore.ts:170`. Update `hiMore.ts` to match.
6. **Give friendly Hindi and English errors** for offline, pending and unreadable files. Disable the button on a pending item with a short reason.

**P1: one photo per style**

7. **Resolve photos by fallback when reading, with no copies and no migration.** Order: own photo → same style and colour → same style → master photo.
   - Apply it in `GetAsync` — `backend/src/GroceryKhata.Api/Catalogue/ProductImages.cs:108-116`.
   - Apply it in the `ImageAt` values on the product DTO — `backend/src/GroceryKhata.Api/Catalogue/StockService.cs:512` — and the store DTO — `backend/src/GroceryKhata.Api/Planner/StoreEndpoints.cs:84`.
   - New sizes then inherit the photo automatically, and storage stays at one copy.
   - Check two cases: the photo-holding size being turned off, and Remove on a size that only inherits (show "from this style", as the "Representative image" case does at `ProductScreen.tsx:360`).
8. **Add a style-level control:** the card thumbnail from step 3 uploads to the first size, with text saying it covers all sizes. Offer "Only for Blue" when a style has more than one colour.
9. **Keep the whole garment:** add a pad mode to `shrinkPhoto` and use it in `itemPhotos` — `frontend/src/lib/images.ts:22-36`. Decode once for both sizes to save memory on low-end phones — `:14`.

**P2: bulk and store**

10. **"No photo · N" filter chip** on Items, then a walk-through: shoot, next item, shoot. Count styles, not sizes.
11. **Group styles in the online store** into one card with a size picker, and hide photos for items with a discreet bill name.
12. **Offline queue** for photos in IndexedDB, only if owners ask. The outbox is built for small records, and a photo is about 80 KB per item.
13. **Cache `/api/v1/master-images/`** in the service worker, or route these through `/api/v1/images/`.

**Storage limits per plan (proposal)**

Do not gate the feature by plan, because the first photo is what makes the app feel like theirs. Cap the count, and count one photo per style, not per size. Add the check in `PutAsync`, with a plain message at the cap.

| Plan | Photos | Storage at about 80 KB each | At the 190 KB maximum |
|---|---|---|---|
| Free | 100 | 8 MB | 19 MB |
| Basic | 500 | 40 MB | 95 MB |
| Silver | 2,000 | 160 MB | 380 MB |
| Gold | 5,000 | 400 MB | 950 MB |

Master photos and barcode photos: master photos are stored once and should not count. Barcode photos are stored per item, so count them. Trial shops get Gold, so a shop dropping to Free keeps existing photos but cannot add more. Set the numbers in the plan table so super admins can change them. Check real server disk and backup cost before fixing them.

**Production note:** get the Six Labors Community key before any Release build. It affects barcode and master photos and the build itself, not shop uploads.

**Not recommended now:** multiple photos per item, AI background removal, photos on price tags, or a crop library. Each adds cost or weight before the basic path is easy.

### Gaps
- Effort in days is not estimated.
- Plan caps have no usage data behind them. Query current `ProductImages` counts per shop in production first.
- The other nine `capture="environment"` inputs (bills, expenses, suppliers and others) may have the same gallery problem, for example `frontend/src/screens/SuppliersScreen.tsx:227`. That is outside this question but worth a check.
