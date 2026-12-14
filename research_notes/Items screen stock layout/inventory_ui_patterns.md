# Inventory / item-stock screen UI patterns (phone + wide screen)

Research method: about 12 web searches and fetches, December 2026. Several findings come only from search snippets, and those are marked "(snippet)". The canonical Material 3 page m3.material.io/.../list-detail returned 404 to the fetcher, so the Android developer docs were used instead.

## List-detail (master-detail) split view: when, breakpoints, collapse

### Takeaway
Use list-detail when users browse a large collection and need depth on one item at a time. Show both panes side by side at expanded width (840dp and up; 600 to 840dp is optional). Below that, show one pane at a time: list first, then the detail pane full screen after a tap, and back returns to the list.

### Cited Findings
- List-detail is a dual-pane layout: a list in one pane and details of the selected item in the other. It is "particularly useful for applications that provide in-depth information about elements of large collections". — [Android Developers: List-detail](https://developer.android.com/develop/ui/compose/layouts/adaptive/list-detail)
- In large windows the panes sit side by side. In small windows only one pane shows at a time, and once an item is selected the detail pane takes the whole screen. An optional third "extra" pane is supported. — [Android Developers: List-detail](https://developer.android.com/develop/ui/compose/layouts/adaptive/list-detail)
- Back behaviour: the recommended default (PopUntilScaffoldValueChange) behaves differently by layout. On a single pane, back skips through detail-content changes and returns to the list. In two-pane, changing the selected item is not a back step. — [Android Developers: List-detail](https://developer.android.com/develop/ui/compose/layouts/adaptive/list-detail)
- Width window size classes: compact is under 600dp, medium is 600 to 840dp, expanded is 840 to 1200dp, and large and extra-large sit above that. The classes describe the app window, not the device type. Google suggests designing for expanded first. — [Android Developers: Use window size classes](https://developer.android.com/develop/adaptive-apps/guides/use-window-size-classes)
- Apple: a split view needs horizontal space. NavigationSplitView collapses at narrow size classes such as iPhone, where it shows only the primary (list) content. In a smaller window, Apple suggests auto-hiding the sidebar, as Mail does. — [Apple HIG Split views](https://developer.apple.com/design/human-interface-guidelines/split-views); [Apple HIG Sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars) (snippet); [SwiftUI NavigationSplitView](https://developer.apple.com/documentation/swiftui/navigationsplitview)
- Apple: do not put critical information or actions at the bottom of a sidebar. — [Apple HIG Sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars) (snippet)

### Inferences
- For a web app (React), map the breakpoints roughly to CSS px. Below about 600px, show the list only and push detail as its own route with a back arrow. At 840px and up, show the list (about 320 to 400px wide) beside the detail. In between, either option works. Put the selected item in the URL so that back and refresh behave the same at every width.
- Highlight the selected row in two-pane mode. Show an empty "Select an item" state in the detail pane before anything is selected.

### Gaps
- The Material 3 list-detail spec page (pane widths and spacing) could not be fetched.
- I did not verify the item screens of Square, Lightspeed or Shopify POS from primary docs.

## Showing the key stock quantity at a glance

### Takeaway
Make the stock quantity the largest number on the detail view and always show its unit. Encode the status (in stock, low, out, negative) with colour plus an icon and a text label, never colour alone.

### Cited Findings
- WCAG 1.4.1 (Level A): colour must not be the only means of conveying information. Add shape or text. Colour coding is still allowed when it is redundant with another cue. — [W3C Understanding SC 1.4.1](https://www.w3.org/WAI/WCAG22/Understanding/use-of-color.html)
- Status example: green with a checkmark, yellow with an exclamation mark, red with an x. Give icons text alternatives. — [W3C SC 1.4.1](https://www.w3.org/WAI/WCAG21/Understanding/Use-of-Color.html); [Oracle accessibility guidance](https://docs.oracle.com/cd/G10809_01/pt861pbr4/eng/pt/tacs/ProvidingAlternativestoColorCodingtoConveyMeaning-ba7fc3.html) (snippet)
- Non-text UI elements such as icons and status shapes need 3:1 contrast. — [W3C Non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast)
- Shopify Polaris badge pattern for inventory states: "In stock" uses a success tone, "Low stock" a warning tone with an alert-triangle icon, and "Out of stock" a critical tone. — [Shopify Polaris Badge](https://shopify.dev/docs/api/app-home/v1.1-rc/web-components/feedback-and-status-indicators/badge) (snippet)
- Polaris sets no canonical low-stock threshold. The threshold is up to the merchant or app. — same source (snippet)

### Inferences
- Pattern: a big number with the unit in smaller text next to it ("42 kg"), and a badge under it ("Low, reorder at 50"). In list rows, right-align the stock number with tabular numerals and add a small status badge only for low, out or negative, so the badges keep their signal value.
- Negative stock should be its own state (for example "Negative: check entries"), shown with the critical tone and a distinct icon, because it signals a data error rather than a shortage.

### Gaps
- I found no NN/g article specifically on big-number placement for stock.

## Stock value, reorder level, days of stock left

### Takeaway
Show supporting numbers as small labelled stats beside or under the main quantity. "Days of stock left" (on hand divided by average daily sales) with a red, amber or green status is a common pattern in inventory planners.

### Cited Findings
- Zoho Inventory item overview shows Stock on Hand and Committed Stock, and derives "Available for Sale" as on hand minus committed. The reorder level is defined as the minimum level at which to replenish. — [Zoho Inventory Item details](https://www.zoho.com/inventory/help/items/item-details.html) (snippet)
- Shopify splits On hand into Committed, Unavailable and Available states. — [Shopify adjustment history](https://help.shopify.com/en/manual/inventory-and-locations/adjusting-inventory/adjustment-history) (snippet)
- Days on hand equals available units divided by historical daily sales; for example, 10,000 units at 500 a day is 20 days. — [Flourish docs](https://docs.flourishsoftware.com/article/qvabf145lk-inventory-planning-dashboards-cannabis) (snippet)
- Sellerboard leaves out-of-stock days out of the velocity calculation. JD Edwards shows negative days of supply as 0. frePPLe uses a red, yellow and green stock indicator. — [Sellerboard](https://help.sellerboard.com/?p=3397); [Oracle JDE Days of Supply](https://docs.oracle.com/en/applications/jd-edwards/supply-chain-manufacturing/9.2/eoarp/viewing-days-of-supply.html); [frePPLe](https://frepple.com/docs/current/user-interface/plan-analysis/inventory-planning.php) (all snippet)
- Shopify apps such as Stock Runway and Days of Cover show days left on the product page, next to the reorder point. — [Stock Runway](https://apps.shopify.com/stock-runway); [Days of Cover](https://apps.shopify.com/days-of-cover) (snippet)

### Inferences
- A simple bar showing stock against the reorder level can help, but only when a reorder level is set. Otherwise plain numbers are clearer. A gauge without a defined maximum misleads.
- Hide "days left" when there is too little sales history, rather than showing a noisy number.

### Gaps
- I found no usability study comparing bars or gauges with plain numbers for stock.

## Multi-unit quantities (cases + pieces)

### Takeaway
Store stock in one base unit and display or enter it in any configured unit through a conversion (1 case = 12 pcs).

### Cited Findings
- Square stock conversion: add units to an item and set a conversion, such as "12 candles = 1 case". Counts can be entered in any configured unit and are converted automatically. — [Square: Stock conversion](https://squareup.com/help/article/7237-stock-conversion-sell-by) (snippet)
- Lightspeed models packaging as a chain from outer to inner packs (CASE-24 -> PACK-6 -> BOTTLE-1). Ordering a case adds 24 base units. — [Lightspeed X-Series Product packaging](https://x-series-api.lightspeedhq.com/v1.0/docs/products_packaging); [Lightspeed K-Series](https://k-series-support.lightspeedhq.com/hc/articles/6669636140443) (snippet)
- Users reported that early Square POS allowed counting only in the first unit, which caused friction. — [Square community](https://community.squareup.com/t5/Product-Updates/Sell-by-units-and-stock-conversion-for-retail/ba-p/350755) (snippet)

### Inferences
- Display: "5 cases + 3 pcs (63 pcs)". The compound form is for reading, and the base total is for sorting and comparing. Let the stock-adjust input take either unit.

### Gaps
- I found no formal UX guidance on compound-unit display.

## Movement history and quick actions

### Takeaway
Use a per-item history tab with date, who or what made the change, the change amount and the resulting quantity. Show automatic sources (sale, purchase) as labelled activity types.

### Cited Findings
- Shopify adjustment history columns are Date, Created by and Activity, plus quantity states (On hand, Unavailable, Incoming). On hand is shown as the value after the adjustment. Automatic changes such as an order name their source. History covers 180 days, with a report for older data. — [Shopify adjustment history](https://help.shopify.com/en/manual/inventory-and-locations/adjusting-inventory/adjustment-history) (snippet; a POS page says 90 days, so the sources conflict)

### Inferences
- Columns: date | type (sale, purchase, adjust, return) linking to the document | +/- change (sign plus colour) | running balance. Place "Adjust stock" as the primary button next to the big number, and "Edit" as secondary. Require a reason for each adjustment. Prefer undo or a reason-entry step to a blocking "Are you sure?" dialog.

### Gaps
- I did not find primary guidance from Square or Zoho on placing quick actions.

## Summary tiles and filter chips

### Takeaway
Put a few tappable tiles above the list (total items, low, out, stock value). Tapping a tile applies the matching filter chip, and active filters must be visible.

### Cited Findings
- Show clearly which filters are active, using chips or badges, with a summary at the top of the results. — [Visa Design System Filters](https://design.visa.com/patterns/filters) (snippet)
- Summary cards should say what the measure is, its time range, and whether it needs action. — [Pixso mobile dashboard](https://pixso.net/tips/mobile-dashboard-ui) (snippet, secondary)
- Use simple views and high-level summary stats on mobile. — [Tableau blog](https://tableau.com/fr-ca/blog/mobile-dashboard-design-less-more-small-screen-47854) (snippet)

### Inferences
- On phones, show tiles as a 2x2 grid or a horizontal scroller, and keep filter chips in one horizontally scrolling row.

### Gaps
- I found no NN/g source specific to this.

## Readability for low-literacy and Hindi/Gujarati users; touch targets

### Takeaway
Rely on numerals, icons and minimal text. Use touch targets of at least 48dp (or 44pt) with spacing between them.

### Cited Findings
- Microsoft Research India: low-literate users in Bangalore could easily recognise numerals, so the text-free UIs kept numerals. Guidelines call for little or no text and for numbers, icons and audio used together. — [Microsoft Research: UIs for low-literate users](https://www.microsoft.com/en-us/research/project/uis-low-literate-users/); [Medhi et al. 2007](https://courses.cs.washington.edu/courses/cse490c/18au/readings/medhi-2007.pdf) (snippet)
- Low literacy also correlates with difficulty navigating hierarchies, so keep navigation shallow. — [Medhi Thies 2015](https://courses.cs.washington.edu/courses/cse490c/18au/readings/medhi-thies-2015.pdf) (snippet)
- Touch targets should be at least 48x48dp with 8dp spacing. iOS recommends 44x44. WCAG 2.5.8 (AA) sets a 24px minimum. — [Google Android accessibility](https://support.google.com/accessibility/android/answer/7101858); [Material density](https://material.io/design/layout/applying-density.html)

### Inferences
- Keep quantities in Western Arabic digits even in Hindi or Gujarati interfaces, unless users ask otherwise, so they match bills. Pair each status with an icon, and use larger type for the main number.

### Gaps
- I found no source on Devanagari or Gujarati type sizes, or on the choice between native and Western digits, for low-literacy users.
