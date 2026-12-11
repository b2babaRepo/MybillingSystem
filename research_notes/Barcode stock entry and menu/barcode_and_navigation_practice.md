# Barcode stock entry and navigation practice in retail/billing apps

## Barcode in stock workflows (scan-to-find-or-create, lookup databases, receiving, stocktake, multiple codes, labels)

### Takeaway
Leading POS apps let you scan an unknown code to start creating the item (Square "Auto create"), and treat each scan as +1 when receiving stock or doing a stocktake (Shopify Stocky and its add-on apps). Indian apps such as Vyapar and myBillBook focus mostly on generating and printing their own labels and scanning at billing. They document little about scan-driven stocktakes or multiple barcodes per item. Public Indian product lookup is weak: Open Food Facts has about 20k Indian food products and is volunteer-run, and GS1 India DataKart offers an API to business customers, with no public pricing.

### Cited Findings
- Square for Retail can create an item automatically when you scan a GTIN with a scanner or the iOS camera (More > Items > Create Item > Auto create), and it warns you if the barcode is already in your library — [Square help 7992](https://squareup.com/help/us/en/article/7992-automate-item-creation-with-square-for-retail)
- Square: you can bulk-receive stock by scanning (More > Add Stock > Receive Stock), and stock counts go through Adjust Stock > Count. Advanced inventory is not available on the Free plan — [Square help 6110](https://squareup.com/help/article/6110)
- A 2021 Square community thread said counting by scanner was not yet offered then, so the feature arrived later — [Square Seller Community](https://www.sellercommunity.com/t5/Feature-Requests/Can-I-receive-inventory-by-scanning-the-codes-on-a-case/m-p/49918)
- Shopify Stocky stocktake: name it, choose the barcode type and a location, then scan each product. When receiving transfers you can scan each product or type the quantity — [Shopify Stocky stocktakes](https://help.shopify.com/en/manual/products/inventory/stocky/stocktakes); [Shopify receiving transfers](https://help.shopify.com/cs/manual/sell-in-person/shopify-pos/inventory-management/stocky/pos-inventory-management/receiving-transfers)
- Shopify ecosystem apps describe "each scan adds +1" with an option to type the quantity. The POS Quick Count extension is capped at 1,000 variants per session (vendor claim) — [Prediko Quick Count](https://www.prediko.io/blog/how-to-use-the-shopify-pos-quick-count-extension); [Pasilobus receiving](https://help.pasilobus.com/en/articles/14041118-receiving)
- The Stockroom app moves the matched line to the top of the list on each scan while receiving against a PO — [MyWorks Stockroom](https://support.myworks.software/en/articles/15859208-use-stockroom-on-shopify-pos)
- Vyapar supports the phone camera, a Bluetooth handheld scanner and a USB scanner on desktop. It markets "barcode-based purchase entries" and assigning a batch and expiry date when scanning on receipt. The barcode is generated from the item code — [Vyapar barcode inventory](https://vyaparapp.in/free/inventory-management-software/barcode); [Vyapar glossary](https://vyaparapp.in/glossary/barcode); [Vyapar generate barcode guide](https://api1.vyaparapp.in/guides/how-to-generate-a-barcode-in-vyapar)
- myBillBook auto-generates a barcode and item code per item, lets you change them under Edit Item, and prints up to 100 labels per item at once — [myBillBook KB](https://knowledge.mybillbook.in/articles/3073415-how-to-generate-barcode-for-items-using-mybillbook); [myBillBook barcode page](https://mybillbook.in/s/billing-software-with-barcode/)
- Zoho Inventory generates barcodes from one chosen identifier (SKU, EAN, UPC, serial or batch) and recently added embedded barcodes that carry quantity, batch and serial. Users have requested multiple barcodes per item in the community forum, and I found no official confirmation that it exists. Counts can be partial or full from the mobile app, with variances recorded — [Zoho QR/barcode help](https://www.zoho.com/en-ng/inventory/help/items/qrcode-generation.html); [Zoho community request](https://help.zoho.com/portal/pt/community/zoho-inventory?page=4); [Zoho warehouse](https://www.zoho.com/ae/inventory/warehouse-inventory-management/)
- Odoo's barcode app (plus multi-barcode add-ons) documents inventory adjustment by scanning, a reference design for scan-and-count — [Odoo docs](https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/barcode/operations/adjustments.html); [Odoo multi barcode module](https://www.odoo.com/apps/modules/17.0/sh_product_multi_barcode_stock_barcode_ent)
- Open Food Facts' public API needs no authentication. A barcode it doesn't know returns status 0. The project expects callers to cache results, and community clients self-limit to about 100 product reads per minute and about 10 searches per minute (these are not official figures) — [OFF API docs](https://openfoodfacts.github.io/documentation/docs/Product-Opener/api/); [OFF forum on API conditions](https://forum.openfoodfacts.org/t/conditions-to-use-the-open-food-facts-api/443)
- The India section of Open Food Facts passed 10k products around September 2024, about 15k by June 2025 and 20k by February 2026, adding roughly 18 a day (community blog, not official) — [OFF blog 10K](https://blog.openfoodfacts.org/en/news/open-food-facts-india-database-reaches-10k-product-milestone); [India Food Stats Feb 2026](https://indiafoodstats.blogspot.com/2026/02/wikipedia-of-food-in-india-just-got.html)
- GS1 India is the only authorised issuer of barcode numbers starting with 890. DataKart is its brand-owner product data repository, which feeds the free Smart Consumer app and offers API integration for ERP and other platforms. No public pricing or endpoints are documented — [GS1 India](https://gs1india.org/); [DataKart for brand owners](https://gs1india.org/datakart-for-brand-owners); [Smart Consumer](https://gs1india.org/services/smart-consumer)
- Label printer cost in India: the TSC TE244 (203 dpi, USB) costs about Rs 10,700 on GeM, Rs 11,745–11,899 at retailers and Rs 13,800–13,900 on Amazon or Flipkart — [GeM listing](https://org.gem.gov.in/cart/cart_global/directBuy/52247); [Golchha Computer](https://golchhacomputer.com/product/8667-tsc-barcode-label-printer-te244-black-white); [Ministry of POS](https://www.ministryofpos.com/?p=6813); [CashKaro](https://cashkaro.com/tsc-te244-desktop-thermal-transfer-barcode-printer-with-usb-connectivity-203-dpi/CKS-Electronics-Accessories-000166)

### Inferences
- A good flow: scan, then match an existing item (any of its barcodes). With no match, open a prefilled "new item" form, trying the local cache first, then Open Food Facts, then manual entry. Expect Open Food Facts to miss most Indian SKUs, especially non-food and regional brands, so manual entry with a camera photo must be quick.
- Storing a list of barcodes per item would beat most Indian competitors and handles old/new packaging and pack-vs-loose codes. Square's duplicate warning is a good guard to copy.
- For clothes and hardware, generate an internal code (not 890-prefixed, since GS1 numbers must be licensed) and print it on a TE244-class printer or a cheaper 2-inch thermal printer.

### Gaps
- No GS1 DataKart API pricing or terms for third parties. No other Indian product-lookup API with verified coverage was found.
- Prices of cheaper Indian label printers (for example 2-inch direct-thermal or Bluetooth models) were not researched.
- Exact help-centre flows for scan-to-stocktake in Vyapar, myBillBook, Marg, Swipe, GoFrugal and Khatabook were not found.

## Camera plus keyboard-wedge scanners in the same input; continuous scan UX

### Takeaway
To the browser, a USB or Bluetooth scanner is just a fast keyboard. Apps detect it with an Enter (CR) suffix plus a check for keystroke timing that is faster than human typing, and the input must keep focus. I found little vendor documentation on beep, counter or undo-last-scan UX. The practice of "each scan +1 and move the line to the top" comes from the Shopify ecosystem.

### Cited Findings
- A web app can't tell scanner keystrokes from typing unless it applies a rule, typically a prefix and then Enter within a very short timeframe — [Spectraqest docs](https://spectraqest.atlassian.net/wiki/x/VoC7w)
- Zebra suggests listening to key events and treating a pause between characters as the end of the barcode, because humans cannot type that fast — [Zebra developer blog](https://developer.zebra.com/blog/listening-keypress-events-datawedge)
- Scanners can be configured to append Enter (CR) or CR/LF. Use Tab instead when Enter would submit the form — [Cleverence LS2208 guide](https://www.cleverence.com/articles/for-business/ls2208-enter-after-scan-5829/)
- A scanner in serial/COM mode sends no keystrokes, so it must be set to USB-HID keyboard mode. Browsers can steal focus — [thetoolstrunk](https://thetoolstrunk.com/how-to-use-a-barcode-scanner/); [Zebra DataWedge keystroke output](https://techdocs.zebra.com/datawedge/11-0/guide/output/keystroke)
- Shopify ecosystem: each scan adds one, you can type a quantity directly, and the scanned line moves to the top — [Prediko](https://www.prediko.io/stocky-stocktakes); [MyWorks Stockroom](https://support.myworks.software/en/articles/15859208-use-stockroom-on-shopify-pos)

### Inferences
- Use a global keydown listener that buffers characters arriving less than about 30–50 ms apart and ends the scan on Enter. That way the scan works even when the search box isn't focused. Route the code to the same handler as the camera scanner result.
- For continuous scanning, add a beep or vibration and a running count, show the last scanned item prominently, and offer one-tap undo of the last scan.

### Gaps
- No primary vendor documentation found on Indian apps' undo or beep behaviour, or on exact timing thresholds.

## Navigation patterns and usability research

### Takeaway
Research favours visible navigation over a hamburger menu, especially on desktop. Material 3 recommends a bottom bar of 3–5 destinations on phones and a navigation rail on larger screens; the drawer is deprecated in M3 Expressive in favour of an expandable rail. Google's Next Billion Users research says new users struggle with hidden patterns such as the hamburger menu and need text labels alongside icons. Vyapar historically uses a long left drawer.

### Cited Findings
- In NN/g's study (179 users, 6 sites), hiding the main navigation cut discoverability almost in half and made tasks slower and harder. On desktop, hidden menus were used in 27% of cases, against 48–50% for visible or combo navigation, and the penalty was larger on desktop than on phones — [NN/g hamburger menus](https://www.nngroup.com/articles/hamburger-menus/); [NN/g desktop](https://www.nngroup.com/articles/find-navigation-desktop-not-hamburger/); [NN/g mobile](https://www.nngroup.com/articles/find-navigation-mobile-even-hamburger/)
- Material 3: navigation bar for 2–5 destinations on compact and medium windows; navigation rail for 3–7 destinations on larger screens; modal drawer for secondary destinations. The drawer is deprecated in M3 Expressive in favour of a collapsible or expandable rail (secondary sources; verify on m3.material.io) — [SAP Fiori M3 nav bar](https://www.sap.com/design-system/fiori-design-android/v26-4/components/m3-standard-components/navigation-bar/usage); [SAP Fiori M3 rail](https://www.sap.com/design-system/fiori-design-android/v26-4/components/m3-standard-components/navigation-rail/usage); [Android adaptive navigation](https://developer.android.com/develop/ui/compose/layouts/adaptive/build-adaptive-navigation); [9to5Google](https://9to5google.com/?p=672452)
- Google NBU: users may not understand basic icons, so add text labels that say what happens. Tasks that need mental models such as navigation required a lot of help. Familiar patterns (swipe, hamburger menus, English calls to action) need rethinking. Minimise text input. Voice helps low-literacy users — [Google Design: intuitive actions](https://medium.com/google-design/improving-comprehension-through-intuitive-actions-f7e6336e12e6); [Google NBU voice playbook](https://blog.google/technology/next-billion-users/voice-users-playbook/); [Informal teachers report](https://services.google.com/fh/files/misc/informal_teachers_pivotal_role_new_internet_users.pdf)
- Vyapar's main left menu lists Business Dashboard, Reports, Sale, Purchase, Expense, Other Income, Cash & bank, My Online Store, Settings, Backup/Restore, Utilities, Rewards and Help & Support, and the app offers Classic, Standard and Trending themes — [Vyapar feature list](https://vyaparapp.in/blog/vyapar-app-complete-feature-list-all-about-your-favorite-billing-software/); [Vyapar app features](https://vyaparapp.in/blog/vyapar-app-features/)

### Inferences
- Phone: 4–5 labelled bottom tabs (for example Bill, Khata, Items/Stock, Home, More), with "More" as a labelled grid of tiles, not a hamburger icon. Laptop: a persistent labelled rail or sidebar that can collapse to icons, plus a global search or command bar (Ctrl+K) to cut clicks.
- Let users pin frequent actions as home tiles. Show icons with a Hindi or English label, never an icon alone.

### Gaps
- Could not verify current (2026) navigation in myBillBook, Khatabook, Marg, Swipe or GoFrugal. Play Store screenshots or the apps themselves would be needed.
- Did not fetch the official m3.material.io pages, so the destination counts come from secondary sources.

## Category filtering in long item lists

### Takeaway
Baymard supports removable chips for applied filters on mobile, cautions against horizontal toolbars as the primary filter (users overlook them and they don't scale), and stresses multi-select. I found no direct research comparing a side category column with chips for POS item grids.

### Cited Findings
- Baymard: on mobile, show selected filters as a horizontally scrolling list or stacked removable chips. Users want multi-select, and 14% of benchmarked sites lack it — [Baymard filter UI](https://baymard.com/blog/ecommerce-filter-ui)
- Baymard has an article titled "Horizontal Filtering Toolbars: 2 Reasons to Be Cautious". Secondary summaries say such toolbars are overlooked and scale poorly, though they suit some sites — [Baymard product list research](https://baymard.com/research/ecommerce-product-lists); [Baymard current state of filtering](https://baymard.com/blog/current-state-product-list-and-filtering)
- In Baymard's 2025 benchmark as reported by a vendor, 78% of mobile sites have poor to mediocre filtering (secondary) — [WisePIM](https://wisepim.com/blog/ecommerce-product-filters-ux-best-practices)

### Inferences
- Phone: one row of horizontal category chips works for a few categories (say 5–10) with an "All" chip, with search as the main way to find items. Laptop counter: a left category column next to the item grid scales better for many categories. Avoid dropdowns, which hide the options.

### Gaps
- Baymard's full guidelines are paywalled. No POS-specific (shop-owner) study on category UI was found.
