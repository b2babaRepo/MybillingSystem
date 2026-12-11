# Large-screen header layout in Grocery Khata

How this was checked: code read at `frontend/src` on branch `feature/phase1-walking-skeleton`. Layout was measured in the browser pane against the Vite dev server on port 5173, which was already running and was left running. Inside that one tab, `fetch` to `/api/` was blocked and a made-up in-memory "Demo Fashion House" session was used, so no API writes were made during measuring. The real saved session on that origin was checked afterwards and was unchanged. The demo at 127.0.0.1:8088 got one read-only `GET /` only; I did not sign in to it. I did not see the owner's screenshot itself, only the description in the brief. My render reproduced that description (teal bar starting at x=240, white block above Home, card cutting a narrower teal band). The demo's built bundle was not compared with the source.

Repo references below are `file:line` under `frontend/src`. Measurements are marked "measured".

## What causes the layout: breakpoints, empty space above the side navigation, header start, narrow content

### Takeaway
All of it comes from one `lg` (1024px) shell in `App.tsx`. The whole page, header included, is pushed right by `lg:pl-60`, while the fixed side navigation runs from y=0 with 80px of top padding reserved for a header that is not above it. Separately, Home's teal band lives inside the width-capped `<main>`, so it is narrower than the header and the card cuts it.

### Cited Findings
Breakpoints
- The repo sets no custom breakpoints: the `@theme` block has only fonts and colours (`index.css:4-13`), and `index.css` has no layout media queries (only reduced motion at `:60` and print at `:80`). Tailwind is `^4.3.3` (`package.json:32`), so the default `lg` and `xl` apply. The measured switch to the shell matches `lg`; the docstring in `components/ListDetail.tsx:4` also says "Desktop (1024px+)".
- Below `lg` the root is a centred phone column, `mx-auto max-w-xl` (`App.tsx:278`).

Empty block above the side navigation
- The nav is `fixed` with `lg:inset-y-0` and `lg:pt-20` (`App.tsx:445`). It has `bg-white`, so it is a white box from the top of the window, and its first item waits 80px down.
- Measured at 1440x900: nav x=0 y=0 w=240 h=900, padding-top 80px, first item (Home) at y=80.
- `lg:pt-20` was evidently a spacer for the header's height, but the header is not over the nav. So the 80px shows as an empty white block. The same `lg:inset-y-0 ... lg:pt-20` is copied in the planner nav (`screens/planner/PlannerApp.tsx:104`).

Why the header starts after the column
- The header is a child of the root wrapper that has `lg:pl-60` (`App.tsx:278-279`). Its width is the wrapper's content box, so it starts at 240px.
- Measured header: x=240, w=1200 at 1440; w=1680 at 1920; h=72 on Home, 68 on other pages (Bill's `<main>` starts at y=68).

Why the content is narrower than the bar, and why the card cuts it
- `<main>` is `lg:mx-auto` with `lg:max-w-4xl` (896px), or `lg:max-w-6xl` (1152px) on a hard-coded list of paths (`App.tsx:316`). Home gets 896.
- Home's teal band `<div className="h-14 bg-teal-700" />` (`screens/HomeScreen.tsx:56`) is inside `<main>`, so it takes main's width. The card is pulled up over it with `-mt-12` and `mx-4` (`HomeScreen.tsx:57`). The design comment at `HomeScreen.tsx:20-21` shows this overlap is intended for the phone, where band and header are the same width.
- Measured at 1440: header x=240 w=1200; band x=392 w=896; card x=408 w=864. So there are 152px grey gaps either side of the band, and the teal band shows as two 16px stubs beside the card.
- Measured at 1920: band x=632 w=896, leaving 392px grey each side. At 1280 (with a scroll bar): band x=304 w=896.

### Inferences
- There are three separate defects, not one: root padding (header start), `pt-20` on the nav (white block), and a phone-only band shown on desktop (cut bar). Fixing only the first still leaves the cut band.
- Header height varies (68 or 72) because the greeting line appears only on Home (`App.tsx:286`). Sticky offsets are guesses against it: `lg:top-20` = 80px (`ListDetail.tsx:16`, `BillScreen.tsx:352`, `PickItemsScreen.tsx:164`) and `lg:top-16` = 64px (`PickItemsScreen.tsx:229`), which is less than 68, so that bar would tuck about 4px under the header.

### Gaps
- Not checked on a real shop PC, Hindi text, or at browser zoom levels.

## Which screens have their own header, and what a full-width header affects

### Takeaway
Only the `Shop` shell and its near-copy in `PlannerApp` need changing. Print pages, public pages, Team, Agent and Platform return before the shell, so they are not affected. The phone layout and bottom tabs stay the same if every change is `lg:` or `print:` prefixed. The shop name appears once today; it would appear twice only if a brand block were added and the header title kept.

### Cited Findings
Screens outside the shell (own layout, unaffected)
- Public: store `/s/`, bill link `/b/`, pay page, khata link `/k/`, team view `/tv/`, plan bill (`App.tsx:100-147`).
- Own headers: Team (`TeamScreen.tsx:57`), Agent (`AgentScreen.tsx:42`), customer khata (`khata/KhataViews.tsx:230`).
- Platform has its own full-height left nav (`PlatformScreen.tsx:107`), which is a working example of the other pattern, and it sits in the repo in dark slate.
- Print: `/print/kharcha` and `/print/statement|bill` return before the shell (`App.tsx:261-275`), and `PrintScreen.tsx:56` has its own page. Unaffected.

Same shell, must change together
- `PlannerApp.tsx:55-56` (root and header), `:83` (`lg:max-w-4xl` main), `:104` (nav). `PlanHomeScreen.tsx:93` has a teal block inside that capped main, so it likely has the same cut-band look on desktop (not rendered).

Things tied to the shell's geometry
- Fixed items offset by the 240px sidebar stay correct because the sidebar width does not change: `AppBanners.tsx:32,43` and `CustomerScreen.tsx:304,317` (`lg:left-64`), `CommonListScreen.tsx:119`, `StocktakeScreen.tsx:67`, `planner/AiOrderScreen.tsx:201`, `planner/ListScreen.tsx:223`, `planner/SendScreen.tsx:207` (`lg:left-60`).
- Those last five also hard-code `lg:max-w-4xl`, so they match main's width only while main stays 896px. Widening those pages means changing them too.
- Stacking: header and nav are both `z-10`. Sheets are `z-20` (`ui.tsx:55`), account sheet `z-30` (`AccountMenu.tsx:50`), so overlays still cover a full-width header.

Print inside the shell
- `App.tsx` has zero `print:` classes, and `index.css:80` only sets the print background. So Tags (`TagsScreen.tsx:47`), My Store QR (`MyStoreScreen.tsx:45`) and the H1 register (`H1RegisterScreen.tsx:28`) call `window.print()` with the shell's header and nav not hidden.

Shop name
- Visible once in the shell: the header `h1` (`App.tsx:287`), with `· Home` shown only at `lg`. `shopName` also feeds the account sheet role line (`App.tsx:300`, shown at `AccountMenu.tsx:57`) only when opened.
- Page title only exists for tabs and side links (`App.tsx:258`), so pages like `/store` or `/profile` show the shop name alone.

### Inferences
- Phone safety: the header stays first in the DOM and the nav's non-`lg` classes do not change, so phone output is unchanged. One unstyled wrapper around `<main>` has no phone effect.
- First-load budget: `check-budget.mjs` counts gzipped JS only (`scripts/check-budget.mjs:1-3,9`). These are class changes, plus at most one tag for the existing `public/favicon.svg`. JS growth is roughly nil.
- The print gap is likely a real existing bug: a page narrower than 1024px would print the phone form, with the fixed bottom tabs. Not test-printed.

### Gaps
- `PlanHomeScreen` was not rendered on desktop. Printing was not exercised.

## Desktop app shell pattern, recommendation, exact changes, widths and scroll bars

### Takeaway
Use a full-width top bar over a left sidebar. It is what the owner asked for, it is a documented shell pattern, it matches what Zoho's docs describe, and it is the smallest change. Keep the shop name in the bar only. Vendor evidence is thin because no vendor screenshots were reviewed, so the choice rests mainly on the owner's request and fit with the code.

### Cited Findings
Guidance
- IBM Carbon: the UI shell header is the topmost element, spans the full viewport width and stays persistent; order runs from hamburger and product name to utilities such as profile, with the left panel as a paired option below it — [Carbon UI shell header](https://carbondesignsystem.com/components/UI-shell-header/usage/)
- Microsoft: NavigationView shows an expanded left pane at 1008px or wider, icon-only from 641 to 1007px, and a menu button at 640px or less. It recommends 24px content margins (12px in Minimal mode) — [NavigationView](https://learn.microsoft.com/en-us/windows/apps/develop/ui/controls/navigationview)
- Microsoft: breakpoints are small up to 640, medium 641 to 1007, large 1008 and up; sizes and margins should be multiples of 4, and you should design for the window, not the screen — [Screen sizes and breakpoints](https://learn.microsoft.com/en-us/windows/apps/design/layout/screen-sizes-and-breakpoints-for-responsive-design)
- Material 3: expanded from 840dp, large from 1200dp, extra-large from 1600dp, reported by a third-party implementation; m3.material.io returned 404 on the page tried — [bevy_material_ui](https://docs.rs/crate/bevy_material_ui/latest/source/src/adaptive.rs)
- Material 3 Expressive replaces the drawer with an expanded rail, per SAP's M3 guide — [SAP Fiori navigation rail](https://www.sap.com/design-system/fiori-design-android/v25-8/components/m3-standard-components/navigation-rail/usage)
- Shopify Polaris: Frame holds both navigation and top bar. The React top bar is now deprecated, because the Shopify admin owns the global top bar for embedded apps — [Shopify migration guide](https://shopify.dev/docs/apps/build/app-home/migrate-from-polaris-react/top-bar)
- Polaris Page: `fullWidth` removes the normal maximum width and `narrowWidth` reduces it for single-column pages, so capped width is the default. The exact pixel value was not confirmed — [Polaris Page docs](https://unpkg.com/@shopify/polaris@4.6.1/docs/components/Page/README.md)

Vendors
- Zoho Books: its redesign note refers to "the top band and the side navigation bar" — [Zoho community](https://help.zoho.com/portal/en/community/topic/introducing-a-refreshed-design-to-enhance-your-user-experience-in-zoho-books)
- Zoho Books: the organisation name is in the top right corner and opens the switcher — [Zoho Books help](https://www.zoho.com/books/help/personalize/more-actions.html)
- Zoho CRM moved its menu from the top bar to a collapsible vertical sidebar — [Zoho CRM post](https://help.zoho.com/portal/en-gb/community/topic/unveiling-zoho-crms-new-user-interface-the-nextgen-ui?page=7)
- Vyapar: a left menu with Dashboard, Reports, Sale, Purchase and so on; company details open from the top-left corner, though that text may describe the mobile app — [Vyapar blog](https://vyaparapp.in/blog/vyapar-app-complete-feature-list-all-about-your-favorite-billing-software/)
- myBillBook: Settings sits on the left sidebar — [myBillBook KB](https://knowledge.mybillbook.in/articles/3598167-how-to-add-or-delete-a-business-in-mybillbook-account)

Scroll bars
- Measured at 1366x657 (my stand-in for a laptop with browser bars): two scroll bars. Nav content 860px in a 658px box; page 808px in 658px. Both scroll bars took 15px (the nav's items shrank from 215 to 200px wide).
- Measured at 1280x720: nav content 860px against 720px, so the nav overflows here too. The width read gave 0 for the nav bar, likely read before repaint, so treat that one reading as unconfirmed.
- At 1440x900 and 1920x1080 there was no overflow on the near-empty test page.
- Cause: nav has `lg:overflow-y-auto` (`App.tsx:445`), and 80px of its 860px is the wasted `pt-20`. A third inner scroll exists in the bill panel and list panes (`BillScreen.tsx:352`, `ListDetail.tsx:16`).
- The page scroll bar coming and going changes layout width by 15px (measured 0 vs 15).
- `scrollbar-gutter: stable` reserves the space with classic scroll bars and is Baseline 2024 — [MDN](https://developer.mozilla.org/en-US/docs/Web/CSS/scrollbar-gutter)

### Inferences
Comparison for this app

| | A: full-width bar over sidebar (recommended) | B: full-height sidebar, brand at its top |
|---|---|---|
| Owner's request | Exactly this | No: bar still starts at 240px |
| Code change | Small, shop name stays in place | Moves name, chip logic and title; risk of name twice |
| Sidebar height | Loses 64px | Gains 64px |
| Brand colour | Strong teal band across the app | White column beside teal; a teal-filled sidebar would be a bigger redesign |
| Precedent | Carbon; Zoho's top band plus side nav | `PlatformScreen.tsx:107`; Zoho CRM's sidebar direction |

Exact changes, in words (not applied)
1. Root (`App.tsx:278`): remove `lg:pl-60`. The header then runs from x=0 to the right edge.
2. Wrap `<main>` in a plain block carrying `lg:pl-60`, so content still clears the sidebar.
3. Header (`App.tsx:279`): fix the desktop height at 64px with `lg:h-16 lg:py-0`, and use `lg:px-6`. The Home greeting and title (48px) still fit. Add `print:hidden`.
4. Nav (`App.tsx:445`): replace `lg:inset-y-0` with `lg:top-16` (the base `bottom-0` stays) and replace `lg:pt-20` with `lg:pt-3`. Add `print:hidden`. Nothing else changes, so the bottom tabs stay as they are.
5. Logo and name: put a 32px mark from the existing `public/favicon.svg` at the far left, `hidden lg:block`, then the single `h1`: "Demo Fashion House · Home". Do not add a brand block to the sidebar. The sync chip and account circle stay at the far right.
6. Home band: add `lg:hidden` to `HomeScreen.tsx:56`, and give the card a normal top margin at `lg` in place of `-mt-12`. The phone keeps the overlap.
7. Sticky offsets: with a constant 64px header, make `lg:top-16` and `lg:top-20` deliberate. Use 64px plus a 16px gap, and fix `PickItemsScreen.tsx:229`.
8. Apply steps 1 to 4 to `PlannerApp.tsx:55-56,83,104`, and check `PlanHomeScreen.tsx:93`.

Content widths (my judgement, using Microsoft's 24px margin; subtract about 15px when a classic scroll bar shows)

| Window | Room right of sidebar | Work screens (bill, items, khata, dues, orders) | Home, reports | Forms, profile, plan |
|---|---|---|---|---|
| 1280 | 1040 | 992 (fill) | 992 (fill) | 768 |
| 1440 | 1200 | 1152 (fill) | 1152 | 768 to 896 |
| 1920 | 1680 | 1600 cap | 1280 cap, or 1600 with a two-column Home | 896 |

- Today's values are 896 or 1152 at every width above those limits, which leaves 264px grey each side of Bill at 1920 (measured main x=504 w=1152).
- Replace the long path test at `App.tsx:316` with named width tiers. Remember the five footers with `lg:max-w-4xl` listed earlier.

Avoiding two scroll bars
- Keep the window as the one main scroller. That keeps sticky panels, `scrollIntoView` and print working, and is less risky than an inner-scrolling `<main>`.
- Removing `pt-20` cuts nav content to about 792px, which fits only if the window is about 856px tall. Tightening rows (links 40 to 36px, tabs 48 to 44px, smaller gaps) gives about 720px, fitting from about 784px.
- A 1366x768 laptop will still overflow, so the nav also needs a thin, quiet scroll bar shown only on overflow, or collapsible Money and Shop groups. `scrollbar-width: thin` was not looked up in this session.
- Stop the 15px jump with `overflow-y: scroll` on `html` at `lg`. I prefer this to `scrollbar-gutter: stable`, because the reserved gutter could leave a grey strip at the right end of the teal bar. That strip is my expectation and was not tested.

### Gaps
- No vendor screenshots were reviewed. Vyapar desktop's actual top area, myBillBook's company name position and Zoho Books' current logo position are unconfirmed. Vendor pages are help text and marketing.
- I found no neutral source that compares the two shells directly, and no usage data for these shop owners' screens.
- Official Material 3 and Polaris pixel values were not confirmed from primary pages.

## Other large-screen problems, including the bill screen

### Takeaway
The bill's empty left area comes from a 12-item cap applied before grouping by style, so the clothes demo shows just 5 cells. It is not a grid fault alone; the width cap and fixed column counts add to it.

### Cited Findings
Bill screen
- Cap before grouping: `tiles` is cut with `.slice(0, query ? 30 : 12)` (`BillScreen.tsx:42`), then grouped by `groupStyles(tiles)` (`:296`).
- The Demo Fashion House seed has exactly 12 products in 4 styles (`deploy/demo/seed-clothes.mjs`: 4+3+4+1 sizes). So the grid would be 4 style tiles plus "Loose item", one row at `xl`, with nothing below (derived from code; the test run had no products).
- Measured at 1920x1080: left column x=520 w=684, tile columns 130.4px, bill panel x=1220 w=420, main x=504 w=1152. So there are 264px gaps both sides of main, and below the single row the left column is empty to the bottom of the window.
- Fixed columns: `grid-cols-3 lg:grid-cols-4 xl:grid-cols-5` (`BillScreen.tsx:295`). Derived at 1024 wide: left column about 316px, so about 73px per tile, which is too tight, because the 420px panel is fixed (`:248`).
- The empty bill panel is only 80px tall (measured), a small floating card. Prior review also asked for a full-height panel with total and save pinned — `research_notes/Desktop screen design review/remaining_screens_review.md:39`.

Elsewhere
- Account menu is a bottom sheet at all widths (`AccountMenu.tsx:50` uses `items-end`, no `lg` variant), so on a monitor it rises from the bottom, far from the circle at top right.
- Home rows use `lg:grid-cols-4` with only two children (`HomeScreen.tsx:82,89`), leaving half of each row empty, as visible in my render.
- Home link bars stretch the full card width (`HomeScreen.tsx:101` onward), and some duplicate sidebar links such as Dues and Reports.
- Sub-pages without a side link show no page title (`App.tsx:258`).
- Prior review already noted stretched phone layouts on most screens — `research_notes/Desktop screen design review/remaining_screens_review.md:8`.

### Inferences
- Bill fix, by priority: group first, then limit by tiles, so 12 means 12 tiles. On `lg` show many more tiles (for example 40, or all with a scroll and category chips), keeping 12 on phones. Use `repeat(auto-fill, minmax(140px, 1fr))` at `lg`. Move Bill to the "fill" width tier. Make the panel full height with save pinned.
- The tile limit is JS, so it needs a small width check; this adds negligible code and `BillScreen` is not in the first-load entry (`App.tsx:19-20` lazy-loads it).
- Account menu: at `lg`, anchor it as a panel under the circle at top right.
- Home: on `lg` drop the duplicate links or use a two-column dashboard, with sales and actions on the left and dues and to-do on the right.

### Gaps
- Bill was measured with no products and no cart, so a filled cart's height and real tile heights are not measured. Other trades' bill screens were not checked.
