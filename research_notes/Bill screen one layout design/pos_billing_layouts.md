# POS billing screen layouts with a category browser beside the cart

## Indian billing apps: how is the billing screen laid out?

### Takeaway
Indian vendors publish almost nothing about billing-screen geometry. What is documented points to keyboard/scan-first desktop billing (Vyapar, GoFrugal, Zoho) rather than tile browsing. Zoho POS mobile is the exception: it offers a Grid/List item view grouped by category.

### Cited Findings
- Vyapar's POS interface is a separate mode "designed specifically for the Desktop application". You open it from the Sale tab with Alt+D. Billing relies on barcode scanning (with "Barcode Scan" and "Direct Barcode Scan" settings), weighing-scale quantity capture, a "list of items" and an optional low-stock alert. The guide does not describe a category rail or tiles. — [Vyapar guide](https://vyaparapp.in/guides/how-to-do-pos-billing-with-vyapar)
- Vyapar marketing pages say the app is "optimized for touchscreen devices" and runs on tablet and phone, but they give no layout details. — [Vyapar food truck POS](https://vyaparapp.in/pos-software/food-truck), [Vyapar bar POS](https://vyaparapp.in/pos-software/bar)
- In the Zoho POS mobile app you build a bill by picking items from a Grid/List view, with items grouped into categories. You tap a cart line to change quantity, price or discount. "Hold Cart" is under More, and Recall sits at the top right. Desktop POS search is at the top (F10), and the cart has +/- buttons. Merchants can choose the screen contents and the "item grid size". — [Zoho sell using apps](https://www.zoho.com/en-in/pos/resources/help/sell-using-apps.html), [Zoho process sale](https://www.zoho.com/en-ae/pos/resources/help/process-sale-pos.html), [Zoho sales management](https://www.zoho.com/en-us/pos/features/sales-management.html)
- GoFrugal stresses that "new staff see only the most relevant features on screen". It also cites barcode scanning, product images and auto-discounts. — [GoFrugal error-free billing](https://www.gofrugal.com/retail/billing-software/features-of-error-free-billing.html)
- Petpooja claims you can take an order, print the KOT and print the bill in three clicks, and shows a "Keyboard / touchscreen view". It does not describe the panel arrangement. — [Petpooja billing](https://www.petpooja.com/billing)

### Inferences
- Indian kirana counters are scan- and search-first. A category browser is a secondary path for loose or unbarcoded items, so the search box and the scan entry should stay visible on every layout.

### Gaps
- I found no text sources for Marg ERP, Khatabook, myBillBook POS, Dukaan, Swipe or BharatPe that describe a category rail, tile sizes or cart placement. YouTube and app-store screenshots were not checked, so this needs hands-on trials or a video review.

## Global POS apps: category navigation, cart placement, consistency across devices

### Takeaway
The global leaders use a configurable tile grid, with categories or folders as tiles that drill into items, next to a persistent cart on tablet and desktop. On phones they switch to a list or favourites view, and the cart becomes a separate view. Odoo documents a three-part register: product selector, cart and numpad.

### Cited Findings
- **Square:** The checkout screen has an item grid made of pages, which you can rename. Tile types are item, variation (adds straight to the cart), category (opens a list of that category's items), custom amount and shortcut (clear cart, discount, customer and so on). Tiles for stock-tracked items show the stock count. You press and hold, or tap Edit, to rearrange tiles. — [Square help 7751](https://squareup.com/help/us/en/article/7751)
- The grid layout syncs to all devices at a location. On Android tablets you choose image or text tiles under Settings > Item Appearance. An older community thread reports 25 items per page, up to 7 pages, and no scrolling; this is unverified for current versions. — [Square item grid](https://squareup.com/help/article/8334-set-up-item-grid), [Square community](https://community.squareup.com/t5/Questions-How-To/How-many-item-grid-pages-can-you-have/m-p/33007)
- **Shopify POS:** The home screen is a "smart grid" of configurable tiles arranged in pages, in yellow, green, blue or orange. You edit it in the admin or in the app, and app edits apply per location. Tiles can react to what is in the cart. — [Shopify smart grid](https://help.shopify.com/en/manual/sell-in-person/getting-started/smart-grid), [Shopify home-screen tile target](https://shopify.dev/docs/api/pos-ui-extensions/latest/targets/home-screen)
- **Lightspeed Retail X-Series:** The sell screen shows Quick Keys arranged in layouts, with one layout set as current. Folders group keys, but only one level deep (no sub-folders). On iPad you need to swipe once there are more than about 25 keys or folders. Support advises keeping layouts concise, because "a scrolling page can slow the sell screen". — [Lightspeed quick keys](https://x-series-support.lightspeedhq.com/hc/articles/212186378), [Lightspeed folder within folder](https://x-series-support.lightspeedhq.com/hc/en-us/articles/25533880888859-Is-it-possible-to-have-a-folder-within-a-Quick-Keys-folder)
- **Loyverse:** On tablets the default page is an alphabetical grid of all items that cannot be edited, plus custom pages where you drag in items, categories and discounts; layouts sync across tablets. Phones have no custom pages and use a Favorites list instead. You filter by category with an "All items" dropdown and there is a search bar. Tapping an item adds it to the ticket. You tap a ticket line to change quantity and swipe it left to remove it. — [Loyverse arrange sale screen](https://help.loyverse.com/help/how-arrange-sale-screen-loyverse), [Loyverse favourites on smartphones](https://help.loyverse.com/help/favorites-on-smartphones)
- **Loyverse grid vs list:** Tablets default to the grid and phones to the list (a single column with full name and price). The phone grid uses 3 columns. Custom pages always show as a grid. You switch under Settings > General > Home screen item layout. — [Loyverse layouts](https://help.loyverse.com/help/home-sale-screen-layouts)
- **Odoo POS (v19 docs):** The register has three sections: the product selector, the cart and a numpad (Qty, %, Price). The header holds a search bar, a barcode/webcam scan icon, an Orders button, a "+" button for a new parallel order, an employee avatar and a hamburger menu. It runs in a browser on any device. You can restrict which categories appear on the register. — [Odoo POS use](https://www.odoo.com/documentation/19.0/applications/sales/point_of_sale/use.html), [Odoo POS products](https://www.odoo.com/documentation/19.0/applications/sales/point_of_sale/products.html)
- A third-party Odoo module changes the screen to show categories first and items only after you pick a category. This suggests the stock Odoo screen shows the category bar and product grid together. — [cap_pos_screen module](https://apps.odoo.com/apps/modules/17.0/cap_pos_screen)

### Inferences
- The shared pattern is a persistent cart panel beside the grid on wide screens. On phones the item picker becomes a list or favourites, and the cart moves to a separate view. Loyverse's tablet/phone split is the best-documented example of this.
- Categories are usually tiles or folders that drill into items (Square, Lightspeed) or a filter dropdown (Loyverse), rather than an always-visible left rail. Lightspeed's one-level folders and its warning about long scrolling pages argue for a shallow hierarchy.
- None of these apps gives the category view its own page title. It stays inside the checkout screen.

### Gaps
- None of the official docs I read state pixel tile sizes, column counts (other than Loyverse's 3 on phone) or cart width. I did not fetch Toast docs or Odoo's mobile cart-button behaviour (the Odoo page was cut off at 100k characters).

## Evidence on what works for speed at the counter

### Takeaway
Vendors agree on these speed features: one-tap tiles that add an item without a details screen, stock shown on the tile, a choice between image and text tiles, a search box in the header, barcode scanning, a numpad or stepper for quantity, and short tile pages.

### Cited Findings
- Square variation tiles skip the item-details screen and add the item to the cart in one tap. Stock counts appear on tiles. — [Square help 7751](https://squareup.com/help/us/en/article/7751)
- Loyverse says the grid helps staff recognise items visually, while the list suits long names and quick price checks. — [Loyverse layouts](https://help.loyverse.com/help/home-sale-screen-layouts)
- Lightspeed warns that large numbers of keys produce a scrolling page that slows the sell screen. — [Lightspeed quick keys](https://x-series-support.lightspeedhq.com/hc/articles/212186378)
- Odoo uses a numpad for Qty, %, and Price edits on the selected line, plus header search and webcam barcode scanning. — [Odoo POS use](https://www.odoo.com/documentation/19.0/applications/sales/point_of_sale/use.html)
- Zoho uses F10 to jump to search and +/- on cart lines. — [Zoho process sale](https://www.zoho.com/en-ae/pos/resources/help/process-sale-pos.html)

### Inferences
- For a kirana screen, use tap-to-add on the tile and edit quantity in the cart line with a stepper or numpad. Show name, price and stock on the card, with an optional photo. Keep search and scan pinned at the top.

### Gaps
- I found no independent UX study or measured timing data comparing tile sizes or column counts.

## How apps keep one consistent layout across sizes

### Takeaway
Consistency is achieved by syncing the same grid configuration across devices (Square per location, Loyverse across tablets, Shopify per location) and by switching only the presentation on phones, from grid to list or favourites. They do not redesign the flow for phones.

### Cited Findings
- The Square grid syncs to all devices at a location. — [Square item grid](https://squareup.com/help/article/8334-set-up-item-grid)
- Loyverse layouts sync to tablets only. Phones use favourites and a list by default. — [Loyverse arrange sale screen](https://help.loyverse.com/help/how-arrange-sale-screen-loyverse)
- Odoo is a single browser-based app that runs on any device. — [Odoo POS](https://www.odoo.com/documentation/19.0/applications/sales/point_of_sale.html)

### Inferences
- A practical rule from this evidence is one component tree. From tablet width upward, show the department/category navigation, item grid and cart side by side. At phone width, keep the same navigation and grid but collapse the cart into a bottom bar or sheet showing the total.

### Gaps
- Breakpoint values used by these vendors are not published. The phone cart presentation (bottom sheet versus separate screen) is not stated in the docs I read.
