# Current bill screen: layout audit by screen size

Sources are local files (read-only audit, working tree incl. uncommitted edits to BillScreen.tsx / CategoryMenu.tsx):
- BS = [frontend/src/screens/BillScreen.tsx](frontend/src/screens/BillScreen.tsx)
- CM = [frontend/src/components/CategoryMenu.tsx](frontend/src/components/CategoryMenu.tsx)
- APP = [frontend/src/App.tsx](frontend/src/App.tsx)

Width bands used below: phone <640, small tablet 640-1023, laptop 1024-1279, wide 1280+ (2xl 1536+).

## 1. Breakpoint branches in BillScreen.tsx

### Takeaway
The bill screen has at least four distinct UIs: phone (popup menu + 3-col tiles + sticky bill bar), small tablet (embedded menu stacked ABOVE the bill, single column), laptop (two columns: embedded menu left, 420px bill right, plus a "keys" button), wide (bill becomes an invoice table with tabs, preview toggle, column 52%).

### Cited Findings
- JS flags (BS:68-71): `wide = matchMedia('(min-width: 1024px)')` only changes how many search tiles show (`slice(0, query || wide ? 30 : 12)`); `roomy = matchMedia('(min-width: 640px)')` decides whether the embedded CategoryMenu is shown instead of the tile grid. — [BS](frontend/src/screens/BillScreen.tsx)
- BS:319 `keyboardDesk = matchMedia('(min-width: 1024px) and (pointer: fine)')` — keyboard shortcut behaviour only on mouse desktops. — [BS](frontend/src/screens/BillScreen.tsx)
- Root (BS:675): `flex flex-col gap-3 p-4 lg:grid lg:grid-cols-[minmax(0,1fr)_420px] lg:items-start lg:gap-4 xl:grid-cols-[minmax(0,1fr)_minmax(0,52%)]`. Below 1024 everything stacks (items then bill); 1024-1279 bill column is fixed 420px; 1280+ bill takes 52% of width. — [BS](frontend/src/screens/BillScreen.tsx)
- Left column BS:677 `lg:col-start-1`; right (bill) column BS:858 `lg:sticky lg:top-20 lg:col-start-2 lg:row-start-1 lg:max-h-[calc(100dvh-6rem)] lg:overflow-y-auto` (bill scrolls independently only at lg+). — [BS](frontend/src/screens/BillScreen.tsx)
- Pills row BS:684-689 ("वापसी या एक्सचेंज" find-bill pill `bg-[#fde8ec] text-[#be123c]`, "एक्सचेंज पर्ची" slip pill `aria-pressed`, violet `#6d28d9` when on, plus open-shift chip): `flex flex-wrap`, NO breakpoint classes — same at all widths but wraps differently; hidden whenever an exchange is active. Slip form BS:691+. — [BS](frontend/src/screens/BillScreen.tsx)
- Search row BS:731-736: झलक/preview button `hidden ... xl:flex` (only 1280+); कीज़/keys button `hidden ... lg:flex` (1024+); category-menu button always shown but its label `hidden sm:inline` (icon-only on phone); scan button when `canScan`. — [BS](frontend/src/screens/BillScreen.tsx)
- Keys help panel BS:739 `hidden ... lg:block`. — [BS](frontend/src/screens/BillScreen.tsx)
- Popup CategoryMenu BS:749-755 opens from the menu button at every width (`menuOpen`). — [BS](frontend/src/screens/BillScreen.tsx)
- Live print preview BS:768 `hidden xl:block`; when on, embedded menu and tile grid get `xl:hidden` (BS:781, BS:790). — [BS](frontend/src/screens/BillScreen.tsx)
- Embedded menu BS:780-788: rendered only when `roomy && !query` (>=640 and search empty). Typing in search swaps it back to the tile grid. — [BS](frontend/src/screens/BillScreen.tsx)
- Tile grid BS:790: `grid grid-cols-3 gap-2 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6`, plus `hidden` when `roomy && !query`. So phone always sees tiles (top 12), tablet+ sees tiles only while searching. — [BS](frontend/src/screens/BillScreen.tsx)
- Bill tabs BS:860 `hidden ... xl:flex` (held bills as tabs, 1280+); held-bill chips BS:872 `xl:hidden` (below 1280). — [BS](frontend/src/screens/BillScreen.tsx)
- Bill lines: table header BS:920 `hidden xl:grid ${DESK_COLS}`; row BS:926 `flex ... lg:py-1.5 lg:[&>button]:h-8 lg:[&>button]:w-8 xl:grid`; serial no. BS:927 `hidden xl:block`; inline price label BS:930 `xl:hidden`; price input BS:937 `h-11 w-16 ... lg:h-8`; −/+ buttons BS:1050/1052 `h-10 w-10 lg:h-8 lg:w-8 xl:hidden`; desktop rate input BS:1057 and GST% BS:1060 `hidden xl:block`; amount BS:1061 `w-20 xl:w-auto`. `DESK_COLS` BS:1490 = `xl:grid-cols-[1.25rem_minmax(0,1fr)_4rem_4.5rem_3.5rem_3rem_5.5rem] xl:gap-x-2`. Qty input BS:1540 `h-10 w-14 lg:h-8 xl:w-full xl:border`. — [BS](frontend/src/screens/BillScreen.tsx)
- Sticky bill bar BS:1364-1369: shown when `cart.length > 0 && !billInView`; `fixed inset-x-0 bottom-[calc(68px+env(safe-area-inset-bottom))] z-10 h-14 lg:hidden w-[calc(100%-2rem)] max-w-[34rem]`, text "N सामान" + "₹due · बिल बनाएँ ↓", scrolls to bill. Visible below 1024 only (sits above the 68px bottom tab bar). — [BS](frontend/src/screens/BillScreen.tsx)

### Inferences
- Small tablet (640-1023) is the oddest band: embedded menu (tall, ~100dvh-11rem) sits above a stacked bill, so the bill is pushed off-screen and only the sticky bar reaches it.
- Bill line UI has three variants: phone/tablet cards with big −/+ (h-10), laptop compact cards (h-8), wide invoice table with no −/+.

### Gaps
- Did not render in a browser; pixel results inferred from classes.

## 2. CategoryMenu.tsx: embedded vs popup

### Takeaway
Embedded and popup share the same body but differ in container, overlay, close button and bottom bill bar; both always render the "सब विभाग" header with count and search button, and the department rail hides its scrollbar.

### Cited Findings
- Props CM:40-51 incl. `embedded = false`, `mode = 'bill' | 'order'`. Escape handling CM:68 ignores Esc in embedded home state. — [CM](frontend/src/components/CategoryMenu.tsx)
- Overlay CM:94: popup only, `fixed inset-0 z-50 hidden bg-black/45 backdrop-blur-[2px] lg:block` (dim backdrop only at 1024+). — [CM](frontend/src/components/CategoryMenu.tsx)
- Container CM:96-98: embedded `flex h-[calc(100dvh-11rem)] min-h-[480px] max-h-[900px] flex-col overflow-hidden rounded-card border border-line bg-ground`; popup `fixed inset-0 z-50 flex flex-col bg-ground` full screen below 1024, and at lg a centred 420px card `lg:inset-y-6 lg:left-1/2 lg:w-[420px] lg:-translate-x-1/2 lg:rounded-3xl lg:shadow-2xl`. — [CM](frontend/src/components/CategoryMenu.tsx)
- Three body states CM:99+: `open` category -> `Listing` (CM:~285-303: horizontal tab strip `overflow-x-auto`, chip row, `grid grid-cols-2` items `[scrollbar-width:thin]`); `query !== null` -> search header (back + input) and results `grid grid-cols-2` (CM:104-133); home -> header + rail + tiles. — [CM](frontend/src/components/CategoryMenu.tsx)
- Header block (home) CM:136-145: `header flex ... border-b bg-white py-3 pl-4 pr-3`; title `text-xl font-bold` = t('catMenu.title') ("सब विभाग"); count `text-[13px] text-muted` = t('catMenu.count', {count: sellable.length}) ("146 सामान"); search button `h-11 w-11 rounded-xl bg-line/50` -> setQuery(''); close X only when `!embedded`. This is the block the owner wants removed. — [CM](frontend/src/components/CategoryMenu.tsx)
- Rail CM:147: `nav flex w-[92px] shrink-0 flex-col overflow-y-auto border-r bg-white pb-24 [scrollbar-width:none]` — scrollable by wheel/touch but no visible scrollbar (Firefox/Chromium via scrollbar-width). Items: optional "usual" star button, then each department `py-2.5 border-l-4`, 40px icon, `text-[13px]` name, `text-[10.5px]` sub-name; active `border-brand bg-brand-soft`. Click scrolls the main section into view. — [CM](frontend/src/components/CategoryMenu.tsx)
- Tiles CM:167-175: `main flex-1 overflow-y-auto px-3 pb-24 pt-3.5 [scrollbar-width:thin]`, sections per department, `grid grid-cols-3 gap-2.5` (fixed 3 columns at all widths, no breakpoints). Tile CM:198 `aspect-square` tinted. — [CM](frontend/src/components/CategoryMenu.tsx)
- Bill bar CM:183-189: popup only (`!embedded`), `-mt-[76px] h-[60px] rounded-2xl bg-brand`, shows "N items + ₹total" and "view bill" — closes the popup. The `pb-24` (96px) bottom padding on rail/main exists to clear this bar, but is also applied in embedded mode where no bar exists. — [CM](frontend/src/components/CategoryMenu.tsx)

### Inferences
- Rail is clipped by the embedded container's fixed height (min 480, max 900px, else 100dvh-11rem); with ~15+ departments at ~85px each, items below fold are reachable only by blind scrolling — matching complaint (3).
- Embedded tiles stay 3-col even in a wide left column, so tiles become very large on laptop/desktop.

### Gaps
- Exact department count per trade not checked (lib/categoryTree.ts not read in detail).

## 3. matchMedia flags do not react to resize

### Takeaway
Confirmed: `wide`/`roomy`/`keyboardDesk` are plain `.matches` reads during render with no listener, so they only change when something else re-renders the screen.

### Cited Findings
- BS:68, 70, 319 use `window.matchMedia(...).matches` inline; grep found no `resize` or `change` listener in BillScreen.tsx. — [BS](frontend/src/screens/BillScreen.tsx)

### Inferences
- Rotating a tablet or resizing a window across 640px leaves the old choice (embedded menu vs tile grid) until the next state change (e.g. typing, adding an item), while Tailwind classes switch instantly — mixed hybrid layouts can appear (e.g. tile grid hidden by `hidden` class logic computed for old width). A `useMediaQuery` hook with a change listener, or pure CSS, would fix it; a single layout removes the need.

### Gaps
- None.

## 4. App shell at lg

### Takeaway
At 1024+ the app shell swaps the bottom 5-tab bar for a left side menu (64px collapsed / 240px open) and widens the content box; this is a second, shell-level layout switch on top of the bill screen's own.

### Cited Findings
- APP:421 wrapper `mx-auto min-h-dvh max-w-xl pb-20 lg:max-w-none lg:pb-6` — below 1024 the whole app is capped at max-w-xl (576px) and centred, with 80px bottom padding for the tab bar. — [APP](frontend/src/App.tsx)
- APP:422-434 header: hamburger and logo `hidden lg:flex/lg:block`; page title suffix `hidden lg:inline`; `lg:h-16`. — [APP](frontend/src/App.tsx)
- APP:464 main: `lg:ml-60` (menu open) or `lg:ml-16`; for /bill `lg:max-w-6xl 2xl:max-w-[1500px]`. — [APP](frontend/src/App.tsx)
- APP:674-688 nav: below lg `fixed bottom-0 h-[68px] max-w-xl grid-cols-5`; at lg becomes left rail `lg:top-16 lg:w-60|lg:w-16 lg:grid-cols-1 lg:overflow-y-auto lg:[scrollbar-width:thin]`. — [APP](frontend/src/App.tsx)

### Inferences
- Because the shell caps width at 576px below 1024, a 640-1023 tablet actually gets a 576px-wide bill screen: the embedded menu (rail 92px + 3-col tiles) and bill all live in that narrow stacked column.
- The sticky bill bar offset `bottom-[calc(68px+...)]` is coupled to the 68px tab bar; both vanish together at lg.
- The bill column sticky top `lg:top-20` (80px) assumes the lg 64px header.

### Gaps
- Not checked whether other screens rely on max-w-xl below lg.

## 5. What must change for one layout at every width

### Takeaway
Remove the `roomy`/`wide` JS branches and most lg/xl variants, always render the embedded menu (no header) beside or above a single bill design, make the rail scrollbar visible, and size the menu by the viewport rather than min/max pixel caps.

### Cited Findings (locations to change)
- BS:68-71, 780, 790: drop `roomy`/`wide`; always show embedded CategoryMenu when not searching (or keep menu and show search results inside it). — [BS](frontend/src/screens/BillScreen.tsx)
- BS:675, 858: choose one arrangement (e.g. always rail+tiles left, bill right via CSS grid that just scales, or same stack everywhere) instead of flex-col -> 420px -> 52%. — [BS](frontend/src/screens/BillScreen.tsx)
- BS:731-739, 768, 860, 872, 920-1061, 1490, 1540: unify bill line UI (one row design with −/+), held bills (tabs or chips, not both), and decide whether preview/keys are shown everywhere or nowhere. — [BS](frontend/src/screens/BillScreen.tsx)
- BS:1366 sticky bar `lg:hidden`: keep or remove consistently. — [BS](frontend/src/screens/BillScreen.tsx)
- CM:136-145: delete home header (title, count, search button) at least when `embedded`; search can rely on the bill screen's own search box. — [CM](frontend/src/components/CategoryMenu.tsx)
- CM:147: replace `[scrollbar-width:none]` with `[scrollbar-width:thin]` (plus `::-webkit-scrollbar` styling if desired) and drop `pb-24` in embedded mode. — [CM](frontend/src/components/CategoryMenu.tsx)
- CM:97: replace `h-[calc(100dvh-11rem)] min-h-[480px] max-h-[900px]` with a height tied to the available viewport (e.g. flex-1 within a full-height screen) so the rail is not clipped. — [CM](frontend/src/components/CategoryMenu.tsx)
- CM:175: 3-col tile grid fixed — fine for one layout, or use auto-fill `grid-cols-[repeat(auto-fill,minmax(96px,1fr))]` to scale smoothly without breakpoints. — [CM](frontend/src/components/CategoryMenu.tsx)
- APP:421, 674: shell still switches at lg; a truly single screen would need the shell's width cap/bottom bar decision to be consistent too (or accepted as outside the bill screen). — [APP](frontend/src/App.tsx)

### Inferences
- Popup mode (CM:94-98, 183) is still used by other screens (`mode='order'`, supplier orders/returns per recent commits), so header removal should be gated on `embedded` or a new prop rather than deleted outright.

### Gaps
- index.css dark-mode overrides and lib/categoryTree.ts were not examined in detail; grep found no scrollbar rules in index.css.
