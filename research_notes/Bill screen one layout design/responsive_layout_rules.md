# Responsive layout rules: one consistent "category rail + item grid + cart" billing screen

## 1. Layout guidance from design systems (keep the same structure, change the density)

### Takeaway
Material 3 / Android and Apple both work by window width class: compact under 600dp, medium 600–839dp, expanded 840dp and up. The **supporting pane** canonical layout matches rail+grid (main) plus cart (supporting) most closely. At expanded width it splits about 70/30. At compact width the supporting content moves **below the main content or into a bottom sheet**, and the main content stays where it is. So keeping the rail and grid as the stable core and moving only the cart is the pattern the design systems themselves endorse.

### Cited Findings
- Window size classes: compact < 600dp, medium >= 600dp, expanded >= 840dp — [Android canonical layouts](https://developer.android.com/develop/adaptive-apps/guides/canonical-layouts)
- Supporting pane: the primary area takes most of the window and the secondary area shows supporting content. At expanded width give about 70% to main and 30% to supporting. At compact width put the supporting content below the main content or in a bottom sheet — [Android canonical layouts](https://developer.android.com/develop/adaptive-apps/guides/canonical-layouts)
- List-detail: the panes sit side by side on expanded/large windows. On compact/medium only one pane shows at a time (stacked navigation) — [Android canonical layouts](https://developer.android.com/develop/adaptive-apps/guides/canonical-layouts); also restated in [SAP Fiori Android canonical layouts](https://www.sap.com/design-system/fiori-design-android/v26-4/foundations/adaptive-layout/canonical-layouts) (secondary source)
- Apple: split view behaviour depends on size class. Regular width (iPad, landscape large iPhone) shows columns. Compact width (portrait iPhone, Slide Over) collapses them into a stack — [WWDC20 10105](https://developer.apple.com/videos/play/wwdc2020/10105/); [SwiftUI NavigationSplitView](https://developer.apple.com/tutorials/data/documentation/swiftui/navigationsplitview.md)
- Apple sidebar row height, text and glyph size scale with the sidebar size setting (small/medium/large). That is density changing, not structure — [HIG Sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars.md)
- SAP iOS guidance (secondary): one column in compact, two or three in regular. The sidebar is kept in compact by default on recent iOS, where older iOS swapped it for a tab bar — [SAP Fiori iOS multi-column](https://www.sap.com/design-system/fiori-design-ios/v26-4/foundations/adaptive-layout/multi-column-layout)

### Inferences
- The billing screen should have one DOM tree and one structure: `[rail | grid | cart]`. At each width class only these should change:
  - grid column count (for example 2 on phone, 3–4 on tablet, 4–6 on desktop, or use `grid-template-columns: repeat(auto-fill, minmax(Npx, 1fr))` so the count follows the grid's own width)
  - rail width (narrow icon+label rail on phone, wider on desktop)
  - cart placement: a side column at expanded width; a bottom sticky bar that expands into a sheet at compact width (and optionally medium)
- Use Material's two-pane rule for when the cart becomes a column: about 840px and up. Below that, rail + grid fill the width and the cart becomes a bar or sheet.
- On a phone, avoid list-detail "page switching", where tapping a category opens a new screen. It breaks "same screen". A persistent narrow rail keeps the structure.

### Gaps
- I could not fetch m3.material.io directly (404). The pane widths and the 1200/1600 large/extra-large classes are not confirmed from the primary source here.
- I did not research Fluent 2 layout guidance (out of time and tool budget).

## 2. Container queries vs media queries; React matchMedia pitfalls

### Takeaway
Use CSS container queries for components that sit in different widths (the category panel, the tile grid). Tailwind v4 builds them in (`@container`, `@sm:`, `@max-md:`, stacked ranges) with no plugin. Avoid reading `window.matchMedia(...).matches` once at render. Either make the layout pure CSS or subscribe with `useSyncExternalStore`.

### Cited Findings
- Tailwind v4: mark a parent with `@container` and use `@sm:`, `@md:` and so on on descendants. These are mobile-first. `@max-*` variants apply below a size, and ranges stack (`@sm:@max-md:`). The `@tailwindcss/container-queries` plugin is only needed for v3.2+ — [Tailwind responsive design docs](https://tailwindcss.com/docs/responsive-design); [plugin repo](https://github.com/tailwindlabs/tailwindcss-container-queries)
- Sources disagree on Tailwind's container size scale (one article lists 640/768px, another @md = 28rem). The rem-based scale (@md about 28rem) is consistent with v4, and the 640/768 numbers look like viewport breakpoints mislabelled — [SitePoint](https://www.sitepoint.com/tailwind-css-v4-container-queries-modern-layouts/) vs [StaticMania](https://staticmania.com/blog/tailwind-4-container-queries). Check this against the project's `node_modules/tailwindcss/theme.css`.
- `useSyncExternalStore` is React's API for subscribing to external stores. The common media-query hook uses `subscribe` = `mql.addEventListener('change', cb)` and `getSnapshot` = `matchMedia(q).matches`, with a `getServerSnapshot` fallback — [react.dev useSyncExternalStore](https://react.dev/reference/react/useSyncExternalStore.md); community examples [DEV](https://dev.to/salimzade/handle-media-query-in-react-with-hooks-3cp3), [Epic React](https://advanced-apis.epicreact.dev/09/01)

### Inferences
- If you read `matchMedia(q).matches` once (in a `useState` initialiser or a plain variable), the value goes stale. Rotating a tablet, resizing a desktop window or entering split-screen will not re-render, so the screen gets stuck in the wrong layout. The fix, in order of preference:
  1. Pure CSS (Tailwind responsive or `@container` classes on one DOM tree). No JS state, no hydration mismatch.
  2. When JS truly must know, for example whether to mount a bottom-sheet portal: `useSyncExternalStore(subscribe, () => matchMedia(q).matches, () => false)`.
- Put `@container` on the rail+grid wrapper so the grid column count follows the space left after the cart column, not the viewport. That avoids grid tiles being crushed when the cart appears at 840px+.

### Gaps
- I could not fetch the Tailwind docs directly (domain blocked). The details come from search snippets of the official page.

## 3. Vertical scrolling rails: visibility, affordances, independent scroll regions

### Takeaway
Hidden scrollbars are a documented usability problem. Mobile and Mac users often can't tell that content is cropped. Keep a visible (thin) scrollbar on the rail, and add fade or shadow hints as a supplement. Use `overscroll-behavior: contain` so the rail doesn't drag the page. Make each region its own scroll container inside a fixed-height shell, with `min-h-0` on the flex/grid children. Size the shell with `dvh`, not `vh`.

### Cited Findings
- Baymard: iOS, Android and Mac trackpads hide inactive scrollbars, so users often can't see that an inline area is cropped. Some testers concluded that options didn't exist. Nested scroll areas add mental overhead, and reaching the end can "hijack" and jerk the page. Baymard's preference is to avoid inline scroll areas or make the cropping obvious — [Baymard inline scroll areas](https://baymard.com/research-articles/inline-scroll-areas)
- NN/g: a visible scrollbar signals more content. Horizontal scrolling cues are weak, which supports a **vertical** rail over a horizontal chip strip for many departments — [NN/g scrolling and scrollbars](https://www.nngroup.com/articles/scrolling-and-scrollbars/); [NN/g horizontal scrolling](https://www.nngroup.com/articles/horizontal-scrolling/)
- Chrome guidance: with a visible scrollbar, hints are supplemental. Removing the scrollbar is "not recommended", and if you do, the hint must meet 3:1 contrast (WCAG 1.4.11). Use shadows for vertical scrollers and fades for horizontal ones. There is a pure-CSS pattern with `container-type: scroll-state` and `@container scroll-state(scrollable: block-end)`, and fallbacks via scroll-driven animations, `background-attachment: local` covers, or an IntersectionObserver on sentinels — [Chrome scrollability affordance hints](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-atoms/scrollability-affordance-hints.md.txt)
- Set `scroll-padding` to the fade size so focused or snapped items aren't hidden under the fade — [same Chrome guide](https://developer.chrome.com/docs/modern-web-guidance/guides/ui-atoms/scrollability-affordance-hints.md.txt)
- `overscroll-behavior: contain` stops scroll chaining to the parent or page once the element hits its edge, while keeping the local bounce. MDN marks it "Limited availability" (not Baseline) — [MDN overscroll-behavior](https://developer.mozilla.org/en-US/docs/Web/CSS/overscroll-behavior)
- Viewport units: `svh` is the height with mobile browser UI expanded, `lvh` with it collapsed (same as legacy `vh`), and `dvh` updates as the toolbars show and hide. A `100vh` shell can therefore overflow behind the address bar on mobile — [web.dev viewport units](https://web.dev/blog/viewport-units)

### Inferences (implementation rules)
- Shell: `h-dvh` (or `h-svh` if you want no layout shifts while the toolbar animates) as a `grid`/`flex` with a single page-level scroll disabled. Each pane gets `min-h-0` (flex/grid children default to `min-height:auto` and won't shrink, so their `overflow-y-auto` never triggers) plus `overflow-y-auto overscroll-contain`.
- Rail: thin but visible scrollbar (`scrollbar-width: thin`, plus a `scrollbar-gutter: stable` reservation so items don't shift). Add a bottom shadow hint while more content lies below. Size rows so the last visible item is cut off part-way, a "peek" that signals more.
- Active department: when it changes, or on mount, call `el.scrollIntoView({block: 'nearest'})` on the active rail item so it is never off-screen. Style it as selected with `aria-current`.
- Tile grid: its own scroll container, so the rail stays put while the grid scrolls (the Blinkit-style behaviour).

### Gaps
- I found no quantitative study comparing thin visible scrollbars with fades alone. The evidence is qualitative (Baymard, NN/g, Chrome).
- I did not verify that `scrollbar-gutter` and `scroll-state` container queries are supported in the target browsers. `scroll-state` queries are Chromium-only as of recent guidance, so treat them as progressive enhancement.

## 4. Should the category browser carry its own header/title?

### Takeaway
I found no direct study on headers inside category panels. Indirect evidence points one way: Baymard says inline scroll areas already hide content, and every fixed pixel spent on a header shrinks the visible rail. On phones, drop a redundant "Categories" title and let the selected state, plus the screen's own app bar, explain the rail.

### Cited Findings
- Inline areas cost the user their overview, because they must remember content that is out of view — [Baymard](https://baymard.com/research-articles/inline-scroll-areas)
- Apple sidebars rely on row styling and selection for orientation, and density adapts with size — [HIG Sidebars](https://developer.apple.com/design/human-interface-guidelines/sidebars.md)

### Inferences
- If a label is needed for accessibility, use `aria-label="Departments"` on the `<nav>` rather than a visible header. At most, allow a small sticky search field at the top of the rail on tablet and desktop.

### Gaps
- I found no NN/g or Baymard source that specifically measures redundant headers on small screens.

## 5. Phones: cart as a bottom bar or sheet with the same rail+grid above

### Takeaway
Yes. Material's supporting-pane guidance explicitly allows supporting content in a bottom sheet at compact width, and Indian quick-commerce apps (Blinkit, Zepto) use a left category rail, a product grid and a sticky "View cart" bar on category pages. The rail+grid is the "screen", and the cart only changes container.

### Cited Findings
- Compact width: put the supporting content below the main content or in a bottom sheet — [Android canonical layouts](https://developer.android.com/develop/adaptive-apps/guides/canonical-layouts)
- A Zepto UX case study looks at the cart-building flow (home, category pages, cart) — [Bootcamp Zepto case study](https://bootcamp.uxdesign.cc/case-study-improving-the-experience-of-the-zepto-app-4f09ee43e16e). The snippet did not describe the rail itself.

### Inferences
- Phone: a sticky bottom bar (item count, total, "Bill" or "Pay") that opens into a sheet with the full bill. Keep the rail and grid in place behind it, and add bottom padding to the grid equal to the bar height so the last tiles aren't covered.
- Tablet landscape and desktop: the same bill content rendered in a right column of about 30% (Material's 70/30). Use one `<BillPanel>` component rendered in both containers, so the content is identical.

### Gaps
- I found no published teardown that documents Blinkit's or Zepto's left-rail layout. The claim about their layout comes from general knowledge of the apps, not from a cited source, so it should be checked against screenshots.
