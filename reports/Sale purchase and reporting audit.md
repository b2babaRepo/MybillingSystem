# Sale, purchase and reporting audit

16 Nov 2026 · Grocery Khata (web app, React + .NET) · measured from the code, the running app and earlier research in `reports/`

## Where we are, in one paragraph

On **features**, sale, purchase and reporting are now at or ahead of the phone apps shopkeepers compare us with (Vyapar, myBillBook, Khatabook) for a small shop: GST invoices, khata, stock by size and batch, supplier orders through to debit notes, Tally export, and plain-language reports all work end to end and are tested (433 backend, 108 frontend tests). The gaps are at the top end: no direct GST filing, no GSTR-2B matching, and no e-invoice IRN. On **design consistency**, the app looks unified on screen, but underneath it's held together by copy-paste: only a quarter of buttons use the shared Button, colours and corner sizes are mostly hand-picked, and two screens use browser pop-ups the app itself avoids elsewhere. Users don't see this yet, but every new screen makes it harder to keep the look consistent.

**Overall: features 8/10 · design system 5/10.**

---

## Part 1 · Design system audit

### Summary
**Screens reviewed:** 101 (139 component files) · **Issues found:** 9 · **Score: 52/100**

### Token coverage

| Category | Defined as tokens | Hardcoded found | Verdict |
|---|---|---|---|
| Colours | 7 semantic tokens (`ink`, `muted`, `line`, `ground`, `udhaar`, `jama`, `due`) with dark-mode versions | **1,257** raw Tailwind palette classes (teal ×600+, amber, red, slate) and **290** hex values in components | ⚠️ The brand colour (teal) isn't a token. Semantic tokens are used 1,972 times, so about 40% of colour is off-system |
| Corner radius | none | `rounded-xl` 711, `rounded-[18px]` 308, `rounded-2xl` 152, `rounded-[20px]` 56, `rounded-[14px]` 54, `rounded-lg` 70 | ❌ Six radii doing three jobs (card, control, chip) |
| Type size | Tailwind scale | 136+ off-scale sizes: `text-[13px]` 48, `[17px]` 31, `[15px]` 29, `[11px]` 28 | ⚠️ Mostly fine, but the extra sizes drift |
| Spacing | Tailwind scale | 667 arbitrary `[Npx]` values, all kinds | ⚠️ |
| Touch size | — | `min-h-11/12` on 782 controls | ✅ Good for a shop counter |

### Component completeness

| Component | Shared version | Adoption | States | Score |
|---|---|---|---|---|
| Button | `ui.tsx` `Button` (tones) | **233 shared vs 655 hand-styled `<button>`** (26%) | disabled ✅, loading ❌ | 4/10 |
| Text input | `Field` | 241 vs 292 raw `<input>`, plus **8 local `input` class strings** | error state ❌ (messages are separate text) | 5/10 |
| Select | none | 130 raw `<select>` | — | 3/10 |
| Table | `DataTable` | used in **3** files; **17** files build their own `<table>` | sort ✅ in DataTable only | 4/10 |
| Bottom sheet | `Sheet` | 12 uses; several screens open their own | ✅ | 7/10 |
| Confirm / ask | `confirmAsk` / `ask` (the app's own boxes, because browsers block pop-ups) | 46 uses; **2 still use `window.confirm` / `window.prompt`**: closing the books (`BooksCard`) and the weighbridge claim rate (`SupplierOrders`) | ✅ | 7/10 |
| Money | `formatRupees` | near-total; 5 hand-made `₹${…}` (Dairy, a test) | ✅ | 9/10 |
| Balance chip | `Balance` | khata only | ✅ | 8/10 |
| Accessibility | — | 315 `aria-label`s; Hindi, Gujarati and English throughout; dark mode | ✅ | 8/10 |

### The three areas side by side

| Area | Screens | Card radius used | Shared `Button` / raw `<button>` | Own tables | Hex colours |
|---|---|---|---|---|---|
| **Sale** (Bill, Print, Trade bill) | 5 | mostly `rounded-xl` | **3 / 77** | 5 | 13 |
| **Purchase** (Suppliers, orders, goods in) | 6 | `[18px]` and `xl` mixed | 12 / 55 | 1 | 21 |
| **Reports** (day, month, GST, stock, P&L…) | 13 | `[18px]` and `xl` mixed | 19 / 46 | 6 | 49 |

The bill screen, the most-used screen, is also the least standardised (**1,077 lines**, 77 hand-styled buttons). Reports carry the most hand-picked colours (charts and status chips).

### Naming consistency

| Issue | Where | Recommendation |
|---|---|---|
| Same pattern, different names | `input`, `inputClass`, `field` consts in 8 files | One `Input` / `Select` component |
| Status colours named by hue, not meaning | `bg-amber-50`, `bg-red-50`, `text-teal-800` for "low", "out", "ok" | Tokens `warn`, `danger`, `ok`, `brand` alongside `due`, `jama` |
| Card style repeated inline | `rounded-[18px] bg-white p-4 shadow-sm` in dozens of screens | `Card` component |

### Priority actions
1. **Add `brand`, `warn`, `ok` colour tokens and three radius tokens (control, card, chip)**, then replace the most common classes (`bg-teal-700`, `rounded-[18px]`, `rounded-xl`). That moves about 1,000 usages onto the system, and the look won't change.
2. **Make `Card`, `Input` and `Select`, and give `Button` a loading state.** Then convert the bill screen first: it's the screen used most, and it has 77 hand-styled buttons.
3. **Replace the last two browser pop-ups** (closing the books, weighbridge rate) with the app's own `confirmAsk` / `ask`. Some phone browsers block pop-ups, so these two can silently fail today.
4. **Route report tables through `DataTable`.** That gives every report sorting, the same layout, and CSV the same way.

---

## Part 2 · Feature audit against other apps

Rival notes come from earlier research in `reports/` (rival POS, GST filing review, stock ledger), not a fresh survey.

### Sale

| Capability | Grocery Khata | Typical rivals (Vyapar / myBillBook / Khatabook) |
|---|---|---|
| Fast counter bill on a phone, tiles, sizes and colours, barcode | ✅ | Vyapar/myBillBook ✅ (desktop-led POS); Khatabook basic |
| GST tax invoice (HSN, CGST/SGST/IGST, bill of supply, without-GST choice) | ✅ | ✅ |
| Split payment, UPI, card, cheque (counted when received, shown pending) | ✅ | ✅ |
| Hold and resume, estimates, sale orders with reserved stock | ✅ | ✅ (often on paid plans) |
| Credit notes and returns with refund mode | ✅ | ✅ |
| Thermal/Bluetooth printing, WhatsApp bill, PDF | ✅ | ✅ |
| Works offline and syncs | ✅ | Vyapar ✅, others partial |
| E-way bill JSON | ✅ | ✅ |
| **E-invoice IRN** (needed only above ₹5 cr turnover) | ❌ | Vyapar/myBillBook ✅ |
| Online store link and QR orders | ✅ | myBillBook/Khatabook ✅ |
| Hindi, Gujarati, English UI | ✅ | ✅ (Vyapar fewer screens translated) |

**Sale: at par, ahead at the counter.** Only gap: e-invoice IRN, which matters only for larger traders.

### Purchase

| Capability | Grocery Khata | Typical rivals |
|---|---|---|
| Supplier bills with GST input, freight and landed cost | ✅ | ✅ (landed cost rare outside Tally/Busy) |
| Purchase orders → goods received → bill matching, late and short tracking | ✅ | Vyapar/myBillBook basic PO; full flow mainly Tally/Busy/Marg |
| Bags/cartons, weight per item, freight by weight, weighbridge shortfall → numbered GST debit note | ✅ | Rare on phone apps; Busy/Marg have parts |
| Supplier returns and credit notes with GST reversal | ✅ | ✅ |
| Batch, expiry, godowns, bardana | ✅ | Marg/Busy ✅; phone apps partial |
| "What to order" with supplier WhatsApp | ✅ | Partial |
| Purchase register for the CA, Tally XML | ✅ | ✅ |
| **GSTR-2B matching** (supplier invoices against the portal) | ❌ | ClearTax/Tally ✅; Vyapar/myBillBook partial |

**Purchase: ahead of the phone apps**, close to desktop trading software. Gap: GSTR-2B reconciliation.

### Reporting

| Capability | Grocery Khata | Typical rivals |
|---|---|---|
| Day, week and month reports; item, size, staff, customer patterns | ✅ | ✅ (size report rare) |
| Profit and loss, item margins, discounts report | ✅ | ✅ |
| Cash book, bank book (with statement import), cash count | ✅ | ✅ |
| Stock statement (GST stock account), stock health, stocktake | ✅ | ✅ |
| GST payable (3B/CMP-08 working), HSN summary, GSTR-1 data, sales and purchase registers | ✅ | ✅ |
| Closed books (month lock with reopen log) | ✅ | Tally/Busy ✅; phone apps rarely |
| Item names and dates in the user's language | ✅ | Partial |
| **Direct GST filing** from the app | ❌ | Vyapar/myBillBook/ClearTax ✅ via a GST provider |
| **Balance sheet** | ❌ | Vyapar/myBillBook/Tally ✅ |
| Owner dashboard with charts | ✅ (month charts) | ✅ |

**Reporting: strong for running the shop; behind for the CA's year-end view.** Missing: balance sheet and direct filing.

### Gaps, ranked by what shopkeepers will notice
1. **Balance sheet**: the CA asks for it every year. The data needed (khata, supplier dues, stock, cash, bank, capital) is already in the app.
2. **Direct GST filing / GSTR-2B matching**: needs a GST provider (GSP) contract; until then the CA-ready export is the answer.
3. **E-invoice IRN**: only for shops above ₹5 crore; low priority for this audience.

---

## Recommended order
1. **Quick fix (≈1 hour):** replace the two browser pop-ups (closing the books, weighbridge rate).
2. **Design tokens and Card/Input/Select (≈2 days):** keeps the look consistent as screens keep growing; bill screen first.
3. **Balance sheet report (≈2–3 days):** the biggest feature gap that is fully in our hands.
4. **GST provider for filing and 2B matching:** a business decision (contract and cost) before any build.
