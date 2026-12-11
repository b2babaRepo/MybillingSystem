# Shop-own category images: UX and technical patterns

## Override-with-fallback UI ("default" vs "own image"), labels, remove confirmation

### Takeaway
Mature settings UIs share three elements: a visible marker when a value is overridden, a reset/clear action that appears only when an override exists, and a label naming what it reverts to. Removing an override is reversible, since the default always exists, so undo is better than a modal confirmation.

### Cited Findings
- Google Ad Manager shows a grey icon when a setting matches its parent and an orange one when it differs. "Clear override" appears only on overridden settings. — [Google Ad Manager](https://support.google.com/admanager/answer/9697602)
- Cloudera Manager has a per-property reset icon, which becomes Undo after the default is restored. — [Cloudera](https://docs.cloudera.com/cloudera-manager/7.13.1/configuring-clusters/topics/cm-resetting-configuration-properties-to-the-default-value.html)
- Oracle ATG marks inherited and overridden values with distinct icons and offers an "Inherit" action to revert. — [Oracle ATG](https://docs.oracle.com/cd/E23507_01/Platform.20073/ATGBCCGuide/html/s0206editingderivedproperties01.html)
- KDE recommends the reset control say "Revert to default setting" and ideally name the default. — [KDE D27540](https://phabricator.kde.org/D27540)
- In Blender, an override indicator looked like a reset button and misled users, so keep the status badge and the action visually distinct. — [Blender issue 95064](https://projects.blender.org/blender/blender/issues/95064)
- NN/g says to reserve confirmation dialogs for serious, irreversible consequences, warns that overuse makes users ignore them, and says undo is a better design. — [NN/g](https://www.nngroup.com/articles/confirmation-dialog/)
- Use specific button labels (e.g. "Delete API Key") rather than a generic "Confirm". — [Smashing Magazine](https://www.smashingmagazine.com/2024/09/how-manage-dangerous-actions-user-interfaces)
- Google Drive skips the confirmation step because deletion is recoverable, and shows an undo toast instead. — [LogRocket](https://blog.logrocket.com/ux-design/double-check-user-actions-confirmation-dialog)

### Inferences
- Tile states: "Default photo" (grey badge) vs "Your photo" (coloured badge, e.g. a green tick). A pencil/camera button opens a bottom sheet with Take photo, Choose from gallery, and, only when the tile uses the shop's own photo, "Use default photo".
- "Use default photo" should apply immediately and show a toast with Undo (keep the old image key for about 10 s, or soft-delete it). It should not ask "Are you sure?". Preview the default inside the sheet so the shopkeeper sees what they will get.
- Bilingual label example: "Default photo lagaayein / डिफ़ॉल्ट फोटो लगाएँ". Pair it with a reset icon, not a trash icon, because nothing is lost.

### Gaps
- I found no formal design-system (Material/NN/g) guideline specifically on inherit-vs-override; the evidence is product documentation and forum threads.

## Mobile upload on low-end Android: camera/gallery, crop, compression, slow networks

### Takeaway
Use a plain `<input type="file" accept="image/*">`, which already offers camera and gallery on Android. Add a square crop with a touch library, then resize and compress on the device (about 512 px, WebP) in a Web Worker before uploading.

### Cited Findings
- `accept="image/*"` already offers a camera option on mobile. Adding `capture` pushes the browser straight to the camera. — [web.dev](https://web.dev/articles/media-capturing-images.md.txt)
- `capture` takes `user` or `environment` and has limited browser support. — [MDN capture](https://developer.mozilla.org/en-US/docs/Web/HTML/Attributes/capture)
- browser-image-compression handles jpeg/png/webp/bmp. `maxWidthOrHeight` caps the longer edge and keeps the aspect ratio. `useWebWorker` defaults to true, with a main-thread fallback. — [npm](https://npmjs.com/package/browser-image-compression)
- The worker loads its library from a jsDelivr CDN URL by default (`libURL`), which a strict CSP must allow, or you self-host the file. WebP output depends on canvas/OffscreenCanvas support for WebP. — [npm](https://npmjs.com/package/browser-image-compression)
- react-easy-crop supports touch drag, zoom and rotate. `aspect={1}` gives a square crop (the default is 4/3). It needs a `position: relative` parent. — [react-easy-crop README](https://cdn.jsdelivr.net/npm/react-easy-crop@5.5.7/README.md)

### Inferences
- Don't set `capture`, because it would remove the gallery option. Offer two big buttons instead (camera icon "Photo khichein", gallery icon "Gallery se chunein"), with one input carrying `capture="environment"` and one without.
- Pipeline: pick → crop square → render to a 512×512 canvas → WebP at about 0.8 quality, falling back to JPEG if WebP encoding fails → expect roughly 30–60 KB. Show a determinate progress bar (XHR `upload.onprogress`). Keep the cropped Blob in memory or IndexedDB and offer "Try again" on failure. Show the local preview optimistically.
- Re-encoding through a canvas also drops EXIF, including GPS. The server should still strip and re-encode.

### Gaps
- I didn't fetch web.dev's compression article or measure real file sizes. The 512 px / 0.8 figures are a reasoned recommendation, not a sourced benchmark.

## Storage, caching and data model

### Takeaway
Store a platform default row plus an optional per-shop override row (null means use the default). Serve images under content-versioned, tenant-scoped keys with `Cache-Control: public, max-age=31536000, immutable`, so a replaced image gets a new URL and needs no CDN purge.

### Cited Findings
- Cache busting works by changing the URL or cache key, e.g. adding a content hash or version. — [Transloadit](https://transloadit.com/glossary/cache-busting/); [imgix fingerprinting](https://docs.imgix.com/getting-started/best-practices/fingerprinting-images)
- Use `public, max-age=31536000, immutable` for hashed or versioned names, and never for generic filenames that change. — [quickimagetools](https://quickimagetools.netlify.app/blog/cdn-caching-for-images); [CSS Wizardry / Cloudinary case study](https://csswizardry.com/case-studies/cloudinary/)
- A CDN purge does not clear copies browsers already hold, which is another reason to version URLs. — [Cloudinary invalidation docs](https://cloudinary.com/documentation/invalidate_cached_media_assets_on_the_cdn)

### Inferences
- Model: `Category(id, default_image_key)` and `ShopCategoryImage(shop_id, category_id, image_key, uploaded_at, status)` with a unique constraint on (shop_id, category_id). Effective image = `COALESCE(override.image_key, category.default_image_key)`. Removing the override deletes the row (or soft-deletes it for undo). Return `isCustom` to the client so it can show the badge.
- Key format: `shops/{shopId}/categories/{categoryId}/{sha256-prefix}.webp`. Never accept client-supplied paths. Delete the old blob asynchronously after replacement.
- Customer side: the shop catalogue API resolves the effective URL per shop server-side, so customers automatically see each shop's own image, falling back to the default. The API JSON should be served `no-cache` or short-lived, and the images immutable.

### Gaps
- No Shopify-specific engineering source was fetched.

## Moderation and abuse on a multi-tenant platform

### Takeaway
Category images are public-facing, so screen them automatically at upload (SafeSearch, Rekognition, or self-hosted NudeNet). Strip metadata server-side, keep an audit record, and give admins a way to revert any shop's image to the default.

### Cited Findings
- AWS Rekognition moderation returns tiered labels, including nudity levels. — [AWS](https://docs.aws.amazon.com/rekognition/latest/dg/moderation-api.html)
- Google Cloud Vision SafeSearch classifies inappropriate content. — [Google Cloud blog](https://cloud.google.com/blog/products/ai-machine-learning/filtering-inappropriate-content-with-the-cloud-vision-api)
- Cloudinary can run Rekognition moderation at upload (`moderation: aws_rek`). — [Cloudinary](https://cloudinary.com/blog/how_to_automate_image_moderation_with_amazon_rekognition)
- Phone photos carry GPS and device-serial metadata. Moderation vendors use only pixels, so strip metadata yourself. — [DEV](https://dev.to/filtrateapi/your-marketplace-users-are-uploading-their-home-address-in-every-photo-youre-storing-all-of-it-3e74); [Sightengine FAQ](https://sightengine.com/faq/use-image-metadata-to-moderate-images)
- Store raw moderation responses for appeals and audit. — [DEV](https://dev.to/aiengine/content-moderation-api-screen-user-uploads-beyond-nudity-964)
- NudeNet is open source and keeps images on your own server. — [DEV](https://dev.to/aiengine/nsfw-detection-api-vs-nudenet-for-content-moderation-3n82)

### Inferences
- Server side: validate magic bytes (not just MIME type), cap the size (e.g. 2 MB), decode and re-encode (e.g. ImageSharp/libvips), which also strips EXIF and defuses polyglot files, and rate-limit per shop. Store `status` (pending/approved/rejected). While pending, show the image to the shop owner only and customers the default. Add an admin "Revert to default" action that is audit-logged.

### Gaps
- I found no sources on per-tenant moderation thresholds, or on India-specific regulatory duties (IT Rules) for SaaS hosts. These need separate research.

## Accessibility and low-literacy cues

### Takeaway
Pair icons with text in the shopkeeper's language, use large touch targets, show state with colour plus an icon plus a word, and prefer undo over warnings. My searches found little direct research specific to Indian low-literacy users.

### Cited Findings
- Avoid ambiguous icons: an indicator mistaken for an action confuses users. — [Blender issue 95064](https://projects.blender.org/blender/blender/issues/95064)
- Show which settings differ from the default, in colour and with a visible state. — [Google Ad Manager](https://support.google.com/admanager/answer/9697602)

### Inferences
- Icons: camera = take photo, image/gallery = choose, pencil = edit (the tile's entry point), circular arrow = use default. Avoid trash, which implies loss. Always pair an icon with a short label (Hindi/Gujarati plus English). Use at least 48 dp targets (Material's standard; not fetched here). Give the tile edit button an `aria-label`. Avoid conveying status by colour alone.

### Gaps
- I didn't fetch Material Design touch-target guidance or NN/g research on low-literacy or emerging-market users. The 48 dp figure comes from general knowledge and should be verified.
