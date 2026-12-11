# Menu navigation audit (Grocery Khata frontend, code as of 9 Nov 2026)

Sources are local files under `frontend/src`. Line numbers come from reading the code. I did not run the app.

## How the side menu works today

### Takeaway
On a laptop (lg and wider) the side menu is a 240px drawer that **lays over the page**. It is shut by default, opened by a hamburger button in the header, and closes on any link click or a click on the dimmed backdrop. On phones the same `<nav>` element is a 5-tab bottom bar, and the MONEY/SHOP groups are hidden there.

### Cited Findings
- `const [menuOpen, setMenuOpen] = useState(false)` lives in the Shop component. A comment says the menu "stays out of the way until asked for". The state is not remembered, so it resets to shut on every reload. — [App.tsx:204-205](frontend/src/App.tsx)
- Header hamburger button: `hidden ... lg:flex`, so it only shows on laptop. It toggles menuOpen and sets aria-expanded. — [App.tsx:296-298](frontend/src/App.tsx)
- Back button: on laptop it is hidden when the page is a side-menu page, a customer or an order (`lg:hidden`). So on laptop the user has to reopen the menu to move between those pages. — [App.tsx:300-304](frontend/src/App.tsx)
- Five tabs: Home, Khata, Bill, Orders (with a new-order badge), Items. — [App.tsx:241-247](frontend/src/App.tsx)
- Side groups, laptop only: MONEY has Dues, Money received, Cash book, Expenses and Reports, plus P&L and GST for the owner. SHOP has Stock count and Estimates, plus Suppliers, Reorder, Offers and Settings for the owner. — [App.tsx:250-264](frontend/src/App.tsx)
- Link count: the owner sees 5 tabs + 7 MONEY + 6 SHOP = **18 links**. A helper sees 5 + 5 + 2 = **12 links**.
- The account menu repeats several pages: Settings, Suppliers, Profile, My plan, Team, Household lists and Sync. — [App.tsx:318-332](frontend/src/App.tsx)
- The backdrop (`hidden lg:block`) closes the menu on click. The `<nav onClick={() => setMenuOpen(false)}>` closes it after any pick. When shut, the nav gets `lg:hidden`. When open, it is `fixed`, `w-60`, `z-20`, with a shadow, so it covers content and does not push it aside. — [App.tsx:473-474](frontend/src/App.tsx)
- Group headings and links are text only, with no icons. Only the 5 tabs have icons. — [App.tsx:493-506](frontend/src/App.tsx)
- The page title shows in the header on laptop (`shopName · pageTitle`). — [App.tsx:266, 307](frontend/src/App.tsx)

### Inferences
- Every move on laptop costs 2 clicks: open the menu, then pick a link. Coming back takes 2 more, because the back button is hidden on side pages. That explains the owner's "multiple times clicking on menu" complaint.
- The owner's screenshot (menu open next to the category column) is the overlay state. The drawer sits on top of the page, so the menu and PickItems' own category column look like two sidebars side by side.
- About 30 routes (rooms, tables, jobs, medical/*, store, rates, etc., App.tsx:339-466) have no menu entry. They are reachable only from Home rows.

### Gaps
- Whether a laptop user ever sees the bottom bar: no. The nav becomes the drawer on laptop, so the 5 tabs are hidden too unless the drawer is open.

## Second-level navigation inside screens and click counts

### Takeaway
PickItems adds a second sticky sidebar on laptop. Reports is a hub of buttons. Items uses a chips row. Most tasks take 1 tap on a phone and 2 clicks on a laptop, and sub-reports take 3–4.

### Cited Findings
- PickItems on laptop has an `<aside>` category column (`lg:sticky lg:overflow-y-auto lg:max-h-[calc(100dvh-6rem)]`): Popular, All, then every category with its count. — [PickItemsScreen.tsx:166-169](frontend/src/screens/PickItemsScreen.tsx)
- PickItems on phone shows the same choices as a horizontal chips row. — [PickItemsScreen.tsx:204-206](frontend/src/screens/PickItemsScreen.tsx)
- PickItems also has a category picture-tile grid when no filter is set. — [PickItemsScreen.tsx:208](frontend/src/screens/PickItemsScreen.tsx)
- Reports hub buttons: Week, plus owner-only Customers, Item margin, Sizes, Staff sales, P&L and GST. P&L and GST are also in the side menu, so they appear twice. — [ReportsScreen.tsx:127-133](frontend/src/screens/ReportsScreen.tsx)
- Items: the filter is a chips row (All, low stock, categories), plus a Reorder banner. — [ItemsScreen.tsx:96-106](frontend/src/screens/ItemsScreen.tsx)
- Click counts from the code paths above:

| Task | Phone | Laptop (menu shut by default) |
|---|---|---|
| Start a bill | 1 (Bill tab) | 2 (☰ → Bill) |
| Record kharcha | 1 (Home "Expenses" row, HomeScreen.tsx:300) | 2 (☰ → Expenses), or 1 if already on Home |
| See dues | 1 (Home row, HomeScreen.tsx:34/94) | 2 |
| Week report | 2 (Home Reports row HomeScreen.tsx:99 → Week) | 3 (☰ → Reports → Week) |
| Add stock (pick items) | 1–2 (Home row HomeScreen.tsx:163/168, or Items) | 2–3 |
| GST | 2–3 (Home → Reports → GST) | 2 (☰ → GST) |

### Inferences
- On laptop, starting from a non-Home page with the menu shut, every row is +1 click compared with a menu that stays visible.

### Gaps
- Settings sub-navigation was not read in detail.

## Home shortcuts and duplication

### Takeaway
Home already works as the phone's "more" menu, through many conditional rows. Dues, Cash book, Reports, Expenses, Settings, Suppliers and Pick items each exist in 2–3 places.

### Cited Findings
- Home rows: Dues (:34, :94), Suppliers (:39), Cash book (:87), Reports (:99), Store (:105), trade-specific rows Rooms, Tables, Bookings, Jobs, Painters and Rates (:117-143), Settings (:156), Pick items (:163, :168), Items (:173), Khata (:182), Plan (:282), Expenses / Expenses month (:300, :306). — [HomeScreen.tsx](frontend/src/screens/HomeScreen.tsx)
- The App.tsx comment states the design intent: "the pages a phone reaches from Home get their own place in the side menu". — [App.tsx:249](frontend/src/App.tsx)

### Inferences
- Duplication by item: Dues is in Home ×2 and the menu. Settings is in Home, the menu and the account menu. Suppliers is in Home, the menu and the account menu. P&L and GST are in the menu and Reports.

## Redesign options

### Takeaway
Lead option, per the owner's later request: a Claude-desktop-style panel toggle with a remembered open/shut state and a collapsed icon rail. Alternatives: a top tabs bar with a "More" page, a command search with pinned favourites, and a task-based Home. PickItems should drop its second sidebar for a chips row either way.

### Option A (lead): panel toggle, remembered, collapses to an icon rail
- **What:** replace the hamburger at App.tsx:296-298 with a "panel" icon (a rectangle with a left bar), placed at the far left of the header next to the back button.
  - On laptop it switches between two states:
    - **expanded:** 240px, labels showing, pushes content rather than covering it.
    - **rail:** about 64px, icons only, tooltip or `title` with the label, active page highlighted.
  - The choice is saved in localStorage, wrapped in try/catch.
  - On phone the same icon opens a slide-in drawer with all 18 links. The bottom 5 tabs stay.
- **Changes in App.tsx:**
  1. `menuOpen` becomes `const [panel, setPanel] = useState(() => read('gk.panel') ?? 'open')`.
  2. Remove the backdrop at :473.
  3. Remove the close-on-click at :474 for laptop. Keep it for the phone drawer.
  4. Remove the `lg:hidden` toggle. Use `lg:w-60` or `lg:w-16` instead, and add a matching `lg:pl-60` / `lg:pl-16` on the root div (:294) so content shifts over.
  5. Add an icon to each `sideGroups` link (:250-264); today they are text only.
  6. Show the header button on phones too (drop `hidden ... lg:flex`).
  7. Keep the back button on laptop for detail pages.
- **Clicks:** with the panel open or as a rail, every listed page is 1 click on laptop, down from 2–3.
- **Pros:** matches the owner's mental model. Small code change, all in the shell. No page overlay. The rail keeps width for Bill and Items.
- **Cons:** icons for 13 extra links must be drawn and recognisable to low-literacy users; the rail needs tooltips, and on touch laptops a long-press. Content width shrinks by 240px when expanded.
- **Bundle:** about 13 small inline SVG icons plus a few lines of state, roughly 1–2 KB gzip, in the always-loaded shell. The budget is at 130.0/130 KB, so icons may need to come from an existing icon file or something else must be trimmed.
- **Effort:** small to medium, about 1 day.

### Option B: top tabs on laptop + a "More" grid page
- **What:** on laptop, the 5 main tabs move into the header as a horizontal bar, and a "More" tab opens a `/more` page. That page is a grid of big icon tiles grouped as Money and Shop, owner-only tiles hidden for helpers. On phone, Items or Home becomes "More" in the bottom bar, or the grid sits at the top of Home.
- **Pros:** no sidebar at all, so full width. The grid is lazy-loaded, so the shell cost is near zero. Big tiles suit low-literacy users.
- **Cons:** money pages are 2 clicks again (More → tile). Diverges from what the owner asked for.
- **Effort:** medium.

### Option C: command search (Ctrl+K / search box) + pinned favourites
- **What:** a search box in the header. Ctrl+K or a tap opens it, and the user types "gst", "kharcha", "udhaar" or "बही" to jump to a page. Hindi and English keywords come from the i18n labels. 3–4 pinned favourites show as header chips.
- **Pros:** fastest for power users on the counter laptop, and reaches the roughly 30 routes that have no menu entry.
- **Cons:** weak for low-literacy users and Hindi typing on cheap phones. The palette must be lazy-loaded to protect the budget. Best as an add-on to A, not a replacement.
- **Effort:** medium.

### Option D: task-based, role-aware Home; no side menu on small screens
- **What:** Home becomes a tile grid of "what do you want to do": Bill, Udhaar, Kharcha, Dues, Stock, Reports. It is role-aware: helpers see only their tiles. The side menu is dropped below lg, and on laptop Home's tile grid sits beside the content.
- **Pros:** one place to find everything, which cleans up today's long conditional row list (HomeScreen.tsx:34-306).
- **Cons:** moving between two non-Home pages always goes through Home, which is 2 clicks. It is a bigger rewrite of HomeScreen.
- **Effort:** medium to large.

### Pick items category column (applies to every option)
- **Option 1, recommended:** on laptop, use the same horizontal chips row that phones already get (PickItemsScreen.tsx:204-206), wrapped onto two lines or scrolled sideways, and delete the `<aside>` at :166-169. Only one sidebar remains, and the code shrinks.
- **Option 2:** keep the column, but have it auto-collapse the main panel to a rail on this route.
- **Option 3:** replace the column with a "Category ▾" dropdown. It is compact, but adds a tap and hides the choices.

### Inferences
- A combined with chips on PickItems answers the complaint most directly and with the smallest shell cost. C can be added later as a lazy chunk.

### Gaps
- The bundle effect of each option is estimated, not measured. The 130.0 KB / 130 KB budget figure comes from the brief, not from a build I ran.
- No user testing data on whether low-literacy users recognise the icons.
