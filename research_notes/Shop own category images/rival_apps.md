# How rival shop and catalogue apps handle per-store category images

Note: this was a short research pass (about 12 tool calls). Official help pages for Dukaan, Instamojo, Bikayi, Meesho, Zepto, Blinkit and Swiggy storefronts, and for Indian jewellery ERP apps (Omunim, Marg, Ornate), did **not** turn up in search. Those are listed as gaps, not guessed.

## Q1. Do major platforms let each store set its own category image, and how?

### Takeaway
Store-builder platforms (Shopify, WooCommerce) let each store upload its own image for each category or collection. When a store leaves it empty, they fall back to a product photo or a global placeholder. Messaging-led catalogues (WhatsApp, Meta) mostly take the cover from a product image instead of a separately uploaded category image.

### Cited Findings
- **Shopify, change an image (desktop):** Products > Collections > open the collection > image menu > "Change image" > Done > Save. — [Shopify Help](https://help.shopify.com/en/manual/products/collections/collection-layout)
- **Shopify, remove an image (mobile app):** tap the image > menu > Remove > confirm. "Add a poster image" then adds a new one. — [Shopify Help](https://help.shopify.com/en/manual/products/collections/collection-layout)
- **Shopify, empty image:** if the collection image is left blank, Shopify uses a featured product image from that collection. This comes from a third-party guide, not Shopify's own docs. — [Meetanshi](https://meetanshi.com/blog/shopify-image-sizes-guide/)
- **Shopify limits (third-party guides, which disagree):** maximum 4472x4472 px and 20 MB according to some, 5000x5000 px (20 MP) according to others. — [Cloudinary](https://cloudinary.com/guides/ecosystems/shopify-image-sizes); [Printify](https://printify.com/blog/shopify-image-size/)
- **WooCommerce, adding an image:** the category image is an optional "Upload/Add Image" when you add a category under Products > Categories. The docs say some themes, such as Storefront's homepage, show category images. A category's name can be edited, and the default "Uncategorized" category can be renamed. The slug is generated from the name if left blank. — [WooCommerce docs](https://woocommerce.com/document/managing-product-taxonomies/)
- **WooCommerce, global placeholder:** set under WooCommerce > Settings > Products (version 3.5 and later). It can also be overridden in code with the `woocommerce_placeholder_img_src` filter. — [WooCommerce docs](https://woocommerce.com/document/change-the-placeholder-image/)
- **WooCommerce, auto-fill plugins:** plugins fill empty category thumbnails with a product photo from that category, either random or latest. — [Auto Category Thumbnails](https://de-ch.wordpress.org/plugins/woocommerce-auto-category-thumbnails/); [GazChap plugin](https://wordpress.org/plugins/gazchaps-woocommerce-auto-category-product-thumbnails/)
- **WooCommerce, removing an image:** clearing a parent category's thumbnail removes it from the shop page. Hiding images altogether takes theme code or CSS. — [Kriesi support](https://kriesi.at/support/?p=27558); [Business Bloomer](https://www.businessbloomer.com/woocommerce-hide-category-images-shop/)
- **WhatsApp Business Platform catalog messages:** these show a product thumbnail chosen by the business. "If no image is specified, the product image of the first item" is used. — [Meta developers](https://developers.facebook.com/documentation/business-messaging/whatsapp/catalogs/catalog-messages/)
- **Catalog template cover:** the cover image is picked from the product images. — [Alibaba Cloud ChatApp guide](https://www.alibabacloud.com/help/en/chatapp/use-cases/product-catalog-template-best-practices)
- **Other small-business apps (comparable pattern):** Swipe (India) uses Products & Services > Categories > Edit > upload image > Update. — [Swipe community](https://community.getswipe.in/t/how-to-add-an-image-for-a-category/396). Zobaze POS also documents adding a picture to a category. — [Zobaze help](https://zobaze.crunch.help/en/inventory-management/how-to-add-picture-to-a-category)

### Inferences
- The common chain of fallbacks is: store-uploaded image, then the first or featured product image in that category, then the platform's global placeholder.
- "Remove" usually means going back to that fallback. None of the docs found offers an explicit "Reset to default" button.

### Gaps
- No official help page found for Dukaan, Instamojo/Mojo, Bikayi, Meesho, Swiggy/Zepto/Blinkit seller storefronts, or the WhatsApp Business app's collections cover image. The 2022 WABetaInfo report covers a profile cover photo, not collection images. — [WABetaInfo](https://wabetainfo.com/whatsapp-is-working-on-cover-photos/)
- Quick-commerce apps (Blinkit, Zepto) appear to use platform-wide category tiles, but no source confirmed this.

## Q2. How do jewellery apps in India show and edit category tiles?

### Takeaway
Consumer jewellery apps group their catalogues by type (chains, mangalsutra, bangles, rings) and by metal or stone, using tiles the brand designs itself. No source showed how a shop owner edits these tiles in Indian jewellery ERP apps.

### Cited Findings
- **Jewel Casa (B2B):** categories include bangles, chains, earrings, kada, mangalsutra and rings. — [App Store](https://apps.apple.com/us/app/jewel-casa/id6450138317)
- **BlueStone:** organised by metal and stone, with 190+ mangalsutra designs (company claim). — [App Store](https://apps.apple.com/app/id1107631430)
- **CaratLane:** mangalsutras sit under diamond jewellery and chains under 22KT gold. — [App Store](https://apps.apple.com/app/id990574630)
- **Melorra:** filters by material, style and occasion. — [App Store](https://apps.apple.com/app/id1069319843)
- **Single-category chain-shop apps:** Mangaldeep Chains and G P Chains. — [Mangaldeep](https://apps.apple.com/us/app/-/id1533249979); [G P Chains](https://apps.apple.com/in/app/g-p-chains/id6443917983)

### Inferences
- For a jewellery shop, a sensible default category set is Chains, Necklaces, Mangalsutra, Bangles/Kada, Earrings, Rings. The shop's own photo matters more here than in grocery, because designs are its selling point.

### Gaps
- No documentation found for the Omunim, Marg Jewellery, Ornate or GoldSmith apps' catalogue or category image editing.

## Q3. Is there a "reset to default" pattern, and how are per-store name edits handled?

### Takeaway
Category names and images are owned by the store (on Shopify and WooCommerce every category belongs to one store), so there is no platform-wide label to override. "Reset" happens implicitly by removing the image, which brings back the fallback.

### Cited Findings
- **Shopify:** remove the image, after which the product-image fallback applies. — [Shopify Help](https://help.shopify.com/en/manual/products/collections/collection-layout); [Meetanshi](https://meetanshi.com/blog/shopify-image-sizes-guide/)
- **WooCommerce:** the name is editable per store, the slug is derived from it, and a store with no image gets the global placeholder. — [WooCommerce taxonomies](https://woocommerce.com/document/managing-product-taxonomies/); [placeholder doc](https://woocommerce.com/document/change-the-placeholder-image/)

### Inferences
- For a multi-tenant app with platform default categories, a clean model is a per-shop override row (custom name and/or image) on top of the default. "Reset to default" deletes that override row. Customers would then see each shop's override where one exists and the platform default elsewhere.

### Gaps
- No rival documentation describes a platform-default-plus-store-override model explicitly.

## Q4. What image guidance do platforms give (size, aspect ratio, compression, moderation)?

### Takeaway
Square 1:1 at roughly 1000–1500 px, compressed to a few hundred KB, is the consensus. Moderation rules, from Google, ban text overlays, borders and promotional graphics.

### Cited Findings
- **Shopify collection images:** commonly 1024x1024 px at 1:1, with a target of about 400 KB (third-party guidance). — [Meetanshi](https://meetanshi.com/blog/shopify-image-sizes-guide/); [Omnisend](https://www.omnisend.com/blog/shopify-image-sizes/)
- **Google Merchant Center, size:** minimum 500x500 px for all categories (enforced from 31 Jan 2027, with warnings from July 2026); recommended 1500x1500 px or larger; maximum 64 MP and 16 MB. — [Google Merchant: image_link](https://support.google.com/merchants/answer/6324350?hl=en)
- **Google Merchant Center, content rules:** promotional text, marketing callouts, graphics and borders cause disapproval. The product should fill 75–90% of the frame. Google can also auto-fix minor overlay issues. — [Google Merchant: image_link](https://support.google.com/merchants/answer/6324350?hl=en); [Image best practices](https://support.google.com/merchants/answer/18353357)

### Inferences
- A practical spec for a category tile: center-crop to 1:1 on upload, resize to about 512–1024 px, re-encode as WebP or JPEG under about 200–400 KB, and accept JPG, PNG and WebP. A report or remove option, or an admin review, is the lightweight moderation route.

### Gaps
- No Indian platform (Dukaan, Meesho, Instamojo) published category image specs that could be found.
