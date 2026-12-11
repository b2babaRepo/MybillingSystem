# Statement and report column headings: screen audit (Grocery Khata, 8 November 2026)

How this was checked: by reading the code on branch `feature/phase1-walking-skeleton`, including the uncommitted working tree, under `C:\Users\Ravi Mishra\source\repos\Grocery_app`. All citations are repo-relative `file:line`. For the demo at http://127.0.0.1:8088 I made only read-only `curl` GETs of `/` and `/sw.js` to see which build it serves. I did not open the browser pane, sign in, change data or stop any server, so nothing was compared by eye on screen. I did not see the owner's screenshot, only the description in the brief. No code was changed.

## Does the owner's supplier statement screenshot predate the heading row?

### Takeaway
Very likely yes. The supplier statement print is new, uncommitted work. The source file that has the heading row was saved at 10:19 on 8 Nov 2026. The bundle built at 10:22 has the heading, and the demo on port 8088 serves that bundle. A page with no headings can only come from an older build of the same uncommitted work. The app's service worker uses `registerType: 'prompt'`, so a phone or browser that opened the demo earlier keeps showing the old cached PrintScreen until the owner taps "Update" on the banner. The headings themselves do not answer the owner's question: they say "Amount" and "Balance" but not who owes whom.

### Cited Findings
- The supplier print renders `<thead>` with Date / Details / Amount / Balance — [frontend/src/screens/PrintScreen.tsx:100-104](frontend/src/screens/PrintScreen.tsx). Keys: `supplier2.colDate/colDetails/colAmount/balance` = "Date / Details / Amount / Balance" in English and "तारीख़ / विवरण / रक़म / बाक़ी" in Hindi — [frontend/src/i18n/enMore.ts:706](frontend/src/i18n/enMore.ts), [frontend/src/i18n/hiMore.ts:708](frontend/src/i18n/hiMore.ts).
- `git diff` shows the whole `SupplierStatementPrint` function (lines 89-119) and the `'supplier'` print kind as uncommitted additions. The last commit that touched PrintScreen.tsx (0b55c1f) had no supplier print at all — `git diff -- frontend/src/screens/PrintScreen.tsx`.
- File times: `PrintScreen.tsx` was saved 2026-11-08 10:19:06. `frontend/dist/index.html` and assets were built 10:22:10, and `sw.js` at 10:22:33 — `ls --full-time`.
- `frontend/dist/assets/PrintScreen-C9fV3ZKE.js` contains `supplier2.colDate` / `supplier2.colDetails` inside `th` elements (grep of the built bundle).
- `http://127.0.0.1:8088/` serves `assets/index-D4by_VXQ.js`, the same file as `frontend/dist/index.html`. Its `sw.js` precaches `PrintScreen-C9fV3ZKE.js` (curl, read-only).
- The service worker is set to wait for the user: `registerType: 'prompt'` — [frontend/vite.config.ts:14](frontend/vite.config.ts). `onNeedRefresh` only sets `updateReady`, and the new version applies when the user taps Update — [frontend/src/lib/pwa.ts:24-27](frontend/src/lib/pwa.ts), [frontend/src/lib/pwa.ts:51-53](frontend/src/lib/pwa.ts). The banner text is "A new version of the app is ready." — [frontend/src/components/AppBanners.tsx:30-33](frontend/src/components/AppBanners.tsx), [frontend/src/i18n/en.ts](frontend/src/i18n/en.ts) (`pwa.updateReady`).
- The described rows match the current code. Details = kind label + note + reference ("Opening balance", "Bill" + "RG-101", "Paid" + "CHQ 5521") — [frontend/src/screens/PrintScreen.tsx:109](frontend/src/screens/PrintScreen.tsx); kind labels: [frontend/src/i18n/enMore.ts:706](frontend/src/i18n/enMore.ts) (`kind: { opening: 'Opening balance', bill: 'Bill', payment: 'Paid', ... }`).

### Inferences
- The owner most likely printed from a tab or installed PWA loaded before about 10:22, or from a build made between adding the print and adding the `<thead>`. After they tap "Update" (or hard-reload), the heading row should appear.
- Even with headings, "Amount" and "Balance" do not say which way the money goes, and that is exactly what "what are the two rupee columns?" asks. See question 2, item 1.

### Gaps
- There is no earlier built bundle to compare, so I cannot prove that a build without headings was ever deployed. This inference rests on file times and the uncommitted diff.
- I did not see the owner's screenshot, so the paper size (A4 / 80 mm / 58 mm) and the language are unknown.

## Which money tables are missing headings or are unclear, and what label does each need? (ranked)

### Takeaway
Most tables with real columns now have heading rows. The bill, the customer month statement, the supplier statement, the kharcha print, the size report, the staff sales and dues desktop tables, and every CSV do. The confusion that remains is about direction, not missing headers. "Amount" and "Balance" never say who owes whom. Bills carry no sign while payments carry "−". A negative balance prints as "-₹" with no word for it. One Hindi label (`supplier2.theyOwe`) can be read as the opposite of what it means. The kharcha print and the four-column statements are not built for thermal rolls, and the H1 register print leaves out its date range.

### Cited Findings — ranked by how confusing to a shop owner

**1. Supplier statement print: the direction of Amount and Balance is not said (HIGH)**
- The Amount cell shows "−" for payments and nothing for bills: `{e.amount < 0 ? '−' : ''}` — [frontend/src/screens/PrintScreen.tsx:110](frontend/src/screens/PrintScreen.tsx). The customer statement uses both "+" and "−" — [frontend/src/screens/PrintScreen.tsx:149](frontend/src/screens/PrintScreen.tsx).
- The Balance column and the bottom total just say "Balance"/"बाक़ी", with no "we owe them" — [frontend/src/screens/PrintScreen.tsx:102](frontend/src/screens/PrintScreen.tsx), [frontend/src/screens/PrintScreen.tsx:116](frontend/src/screens/PrintScreen.tsx). The words already exist as `supplier2.weOwe: 'We owe them'` / `theyOwe: 'They owe us'` and are used only in the opening-balance form — [frontend/src/i18n/enMore.ts:706](frontend/src/i18n/enMore.ts), [frontend/src/screens/SuppliersScreen.tsx:279](frontend/src/screens/SuppliersScreen.tsx).
- A negative balance (an advance, or the supplier owes the shop) is printed by `formatRupees`, an `Intl` currency formatter, so it comes out as "-₹…" with no label — [frontend/src/lib/format.ts:5](frontend/src/lib/format.ts).
- There is no separate opening-balance row. The opening balance is just the first entry if one exists, labelled "Opening balance" — [frontend/src/screens/PrintScreen.tsx:107-109](frontend/src/screens/PrintScreen.tsx). The customer statement has a dedicated "Previous dues" row — [frontend/src/screens/PrintScreen.tsx:139-141](frontend/src/screens/PrintScreen.tsx).
- Recommended labels:
  - Amount column → "Bill (+) / Paid (−)" | "बिल (+) / दिया (−)". Better: two columns, "Bill amount" | "बिल रक़म" and "Paid" | "दिया", the Dr/Cr layout Tally users know.
  - Balance column → "Balance (we owe)" | "बाक़ी (हमें देना है)".
  - Bottom line → "We owe {{name}} ₹X" | "{{name}} को ₹X देना है". When negative: "{{name}} owes us ₹X" | "{{name}} से ₹X लेना है".
  - Add a sentence under the title: "+ bill raises what we owe, − payment lowers it" | "+ बिल से देना बढ़ता है, − भुगतान से घटता है".
- Also on the supplier print:
  - A cancelled bill is not struck through. The print's entry type leaves out `cancelled`, though the API sends it — [frontend/src/screens/PrintScreen.tsx:92](frontend/src/screens/PrintScreen.tsx), [backend/src/GroceryKhata.Api/Ledger/Suppliers.cs:261](backend/src/GroceryKhata.Api/Ledger/Suppliers.cs). The on-screen list does strike it through — [frontend/src/screens/SuppliersScreen.tsx:385](frontend/src/screens/SuppliersScreen.tsx).
  - The cancellation row has kind "Bill cancelled" plus a stored English note "Bill cancelled", so it prints "Bill cancelled Bill cancelled", and in Hindi "बिल रद्द Bill cancelled" — [backend/src/GroceryKhata.Api/Ledger/Suppliers.cs:507](backend/src/GroceryKhata.Api/Ledger/Suppliers.cs), [frontend/src/screens/PrintScreen.tsx:109](frontend/src/screens/PrintScreen.tsx).
  - The payment mode (cash/bank) shows on screen but not on the print — [frontend/src/screens/SuppliersScreen.tsx:382](frontend/src/screens/SuppliersScreen.tsx) vs [frontend/src/screens/PrintScreen.tsx:109](frontend/src/screens/PrintScreen.tsx).
  - Dates print as `toLocaleDateString('en-IN')`, e.g. "8/11/2026", while the customer statement prints "8 Nov" — [frontend/src/screens/PrintScreen.tsx:108](frontend/src/screens/PrintScreen.tsx) vs [frontend/src/screens/PrintScreen.tsx:144](frontend/src/screens/PrintScreen.tsx).

**2. Hindi `supplier2.theyOwe` can be read as the opposite (HIGH, Hindi only)**
- `weOwe: 'हमें देना है'`, `theyOwe: 'उन्हें देना है'` — [frontend/src/i18n/hiMore.ts:708](frontend/src/i18n/hiMore.ts). "उन्हें देना है" is commonly read as "(we) have to give to them", so both dropdown options can look like "we owe" — [frontend/src/screens/SuppliersScreen.tsx:279](frontend/src/screens/SuppliersScreen.tsx). The dairy has the same kind of ambiguity: `owesUs: '{{amount}} देना है'` (the farmer owes us), next to `weOwe: '{{amount}} बाकी'` — [frontend/src/i18n/hiMore.ts:641](frontend/src/i18n/hiMore.ts), used at [frontend/src/screens/DairyScreen.tsx:285](frontend/src/screens/DairyScreen.tsx).
- Recommended:
  - `theyOwe` → "They owe us" | "उनसे लेना है".
  - Dairy `owesUs` → "owes us {{amount}}" | "{{amount}} लेना है".
  - Dairy `weOwe` → "we owe {{amount}}" | "{{amount}} देना है". The English "due {{amount}}" is also vague.

**3. Customer month statement: the sign of the balance is not said (MEDIUM-HIGH)**
- The table has headings (Date, Details, Amount, Balance) and an opening row "Previous dues"/"पिछला बाकी", and ends with "Balance due"/"कुल बाकी" — [frontend/src/screens/PrintScreen.tsx:133-141](frontend/src/screens/PrintScreen.tsx), [frontend/src/screens/PrintScreen.tsx:155-157](frontend/src/screens/PrintScreen.tsx); keys at [frontend/src/i18n/enMore.ts:582-587](frontend/src/i18n/enMore.ts) (`print.openingBalance/closingBalance/date/details/amount/balance`). Hindi equivalents: [frontend/src/i18n/hiMore.ts](frontend/src/i18n/hiMore.ts) `print` block.
- Amount carries + for udhaar and − for jama, but the heading does not explain the signs — [frontend/src/screens/PrintScreen.tsx:149](frontend/src/screens/PrintScreen.tsx). Details does name the kind ("Udhaar"/"Jama") — [frontend/src/screens/PrintScreen.tsx:146](frontend/src/screens/PrintScreen.tsx), [frontend/src/i18n/en.ts:59-60](frontend/src/i18n/en.ts).
- An advance (negative balance) prints as "Previous dues -₹200" or "Balance due -₹200", which contradicts itself — [frontend/src/lib/format.ts:5](frontend/src/lib/format.ts).
- Recommended:
  - Amount → "Udhaar + / Jama −" | "उधार + / जमा −".
  - Balance → "Balance (customer owes)" | "बाकी (ग्राहक से लेना)".
  - When negative, show "Advance ₹200" | "एडवांस ₹200" instead of "-₹200". The app already has `advance: 'Advance'` for its on-screen Balance chip — [frontend/src/components/ui.tsx:34-43](frontend/src/components/ui.tsx).

**4. Statements on 58 mm / 80 mm rolls (MEDIUM)**
- Rolls print at 72 mm (80 mm paper) and 48 mm at 11 px (58 mm paper) — [frontend/src/index.css:65-67](frontend/src/index.css). Only `.bill-lines` tables get the two-line receipt layout, and only bills drop a column on 58 mm — [frontend/src/index.css:74-78](frontend/src/index.css).
- Both statements are plain four-column tables without `bill-lines` — [frontend/src/screens/PrintScreen.tsx:99](frontend/src/screens/PrintScreen.tsx), [frontend/src/screens/PrintScreen.tsx:132](frontend/src/screens/PrintScreen.tsx). Amount and balance cells are `whitespace-nowrap` — [frontend/src/screens/PrintScreen.tsx:110-111](frontend/src/screens/PrintScreen.tsx). On 48 mm the Details column will be squeezed to a word or two per line.
- The paper picker sets the page rule — [frontend/src/lib/paper.ts:24-26](frontend/src/lib/paper.ts), [frontend/src/screens/PrintScreen.tsx:68-72](frontend/src/screens/PrintScreen.tsx).
- Recommended: on rolls, put Details on its own row and Amount / Balance underneath, as bills already do. Keep the short headings "Amt"/"Bal" with the direction word in the bottom line.

**5. Kharcha month print: no paper choice, and the mode is untranslated (MEDIUM)**
- It has a heading row: Date / Heading / Note / Mode / Amount, in Hindi "तारीख / किस पर / नोट / कैसे / राशि" — [frontend/src/screens/KharchaMonth.tsx:135](frontend/src/screens/KharchaMonth.tsx), [frontend/src/i18n/kharcha.ts:48-54](frontend/src/i18n/kharcha.ts).
- The Mode cell prints the raw code in capitals, `{l.mode}` with `uppercase` (CASH/UPI), and does not translate it in Hindi — [frontend/src/screens/KharchaMonth.tsx:142](frontend/src/screens/KharchaMonth.tsx).
- It does not use the shared `Page` component, so there is no A4/80/58 picker and no `.receipt` class. Five columns on a roll printer are not handled — [frontend/src/screens/KharchaMonth.tsx:128-158](frontend/src/screens/KharchaMonth.tsx).
- Recommended: Mode → `t(l.mode)` ("Cash"/"नकद", "UPI"). Reuse `Page` so the paper picker applies.

**6. Money columns with no headings or direction in CSV downloads (MEDIUM, for the CA and for owners who open them in Excel)**
- Month CSV: header "Date,Sales,Received". It then adds Total, "Estimated profit", "Running expenses" and "Net profit" rows whose numbers sit under the **Sales** heading — [backend/src/GroceryKhata.Api/Ledger/GstExport.cs:69-78](backend/src/GroceryKhata.Api/Ledger/GstExport.cs) (and a parallel copy at [backend/src/GroceryKhata.Api/Ledger/Reports.cs:588-598](backend/src/GroceryKhata.Api/Ledger/Reports.cs)). Recommended: a blank line, then a new header row "Summary,Amount".
- Dues CSV: the "Balance" column has no direction, and a negative number means an advance — [backend/src/GroceryKhata.Api/Ledger/Reports.cs:404](backend/src/GroceryKhata.Api/Ledger/Reports.cs). Recommended: "Customer owes (minus = advance)".
- Supplier-dues CSV: "Due" → "We owe (minus = they owe us)" — [backend/src/GroceryKhata.Api/Ledger/Reports.cs:392](backend/src/GroceryKhata.Api/Ledger/Reports.cs).
- P&L CSV: "Line,Amount", with deductions written as negative numbers. That is acceptable — [backend/src/GroceryKhata.Api/Ledger/Reports.cs:420-433](backend/src/GroceryKhata.Api/Ledger/Reports.cs).
- Purchase register: a full header row. "Freight and round-off" and "Bill total" are filled only on a bill's first GST-rate row and are blank on the rest, which is not explained anywhere — [backend/src/GroceryKhata.Api/Ledger/PurchaseOrders.cs:299-310](backend/src/GroceryKhata.Api/Ledger/PurchaseOrders.cs).
- The GST CSV has a header for each section (bills, rate summary, credit notes, HSN) — [backend/src/GroceryKhata.Api/Ledger/GstExport.cs:345-374](backend/src/GroceryKhata.Api/Ledger/GstExport.cs). The year CSV has a full header — [backend/src/GroceryKhata.Api/Ledger/GstExport.cs:13](backend/src/GroceryKhata.Api/Ledger/GstExport.cs).
- All CSV headers are English only.

**7. On-screen supplier ledger and supplier list: due shown without a direction (MEDIUM-LOW)**
- Each line shows "Balance ₹X" — [frontend/src/screens/SuppliersScreen.tsx:386](frontend/src/screens/SuppliersScreen.tsx). The supplier header shows a bare red amount — [frontend/src/screens/SuppliersScreen.tsx:254](frontend/src/screens/SuppliersScreen.tsx).
- In the list, each supplier's due is a bare amount, negative as "-₹" — [frontend/src/screens/SuppliersScreen.tsx:86](frontend/src/screens/SuppliersScreen.tsx). Only the total card says "You owe suppliers" — [frontend/src/screens/SuppliersScreen.tsx:64-65](frontend/src/screens/SuppliersScreen.tsx).
- Recommended: a small line under the amount, "We owe" | "देना है", or "They owe us" | "लेना है".

**8. Customer khata history (customer screen and the customer's khata link page): running balance not signed (LOW-MEDIUM)**
- Each row shows "+/−amount" and then "Balance ₹X"/"बाकी ₹X" — [frontend/src/components/KhataHistory.tsx:100-103](frontend/src/components/KhataHistory.tsx), [frontend/src/i18n/enMore.ts:68](frontend/src/i18n/enMore.ts), [frontend/src/i18n/hiMore.ts:70](frontend/src/i18n/hiMore.ts). An advance shows "Balance -₹X".
- The same component is used on CustomerScreen and on the khata link page — [frontend/src/screens/CustomerScreen.tsx:282](frontend/src/screens/CustomerScreen.tsx), [frontend/src/screens/khata/KhataViews.tsx:198](frontend/src/screens/khata/KhataViews.tsx).
- The headline Balance chip is labelled Owes/Advance/Settled — [frontend/src/components/ui.tsx:34-43](frontend/src/components/ui.tsx), [frontend/src/screens/khata/KhataViews.tsx:182](frontend/src/screens/khata/KhataViews.tsx). The khata list on the customer's own page says "You owe" — [frontend/src/screens/khata/KhataViews.tsx:291-293](frontend/src/screens/khata/KhataViews.tsx).
- Recommended: when negative, use "Advance ₹X" | "एडवांस ₹X".

**9. H1 register print: the date range and shop name are missing (LOW-MEDIUM, matters for an inspector)**
- The From / To fields are `print:hidden`, and the printed heading is just "rx.register" — [frontend/src/screens/H1RegisterScreen.tsx:23-28](frontend/src/screens/H1RegisterScreen.tsx). Rows are labelled cards (Patient:, Doctor:) — [frontend/src/screens/H1RegisterScreen.tsx:33-36](frontend/src/screens/H1RegisterScreen.tsx).
- Recommended: a printed line "{{shop}} · H1 register {{from}} to {{to}}" | "{{shop}} · H1 रजिस्टर {{from}} से {{to}}".

**10. Item margin list: the right-hand figure has no label (LOW)**
- Each row shows a bold amount and a % chip with no "Profit" label. The only label is on the summary card above — [frontend/src/screens/ItemMarginScreen.tsx:53-54](frontend/src/screens/ItemMarginScreen.tsx), [frontend/src/screens/ItemMarginScreen.tsx:77-79](frontend/src/screens/ItemMarginScreen.tsx).
- Recommended: a small heading row over the list, "Item · Profit · Margin %" | "सामान · नफ़ा · मार्जिन %".

**11. Reports month top items, and the cash book lines (LOW)**
- Top items show "qty · ₹amount" with no heading — [frontend/src/screens/ReportsScreen.tsx:115-117](frontend/src/screens/ReportsScreen.tsx).
- Cash book lines show a coloured "+/−amount", with time, source and mode underneath, but no running cash total and no heading — [frontend/src/screens/CashBookScreen.tsx:60-76](frontend/src/screens/CashBookScreen.tsx). The galla card uses explicit "+ Cash in / − Cash out / = Should be" — [frontend/src/screens/CashBookScreen.tsx:162-164](frontend/src/screens/CashBookScreen.tsx), and that pattern is clear.
- Recommended: "Money in + / Money out −" | "आया + / गया −" above the cash book list.

**12. Dairy farmer bills: due without a label (LOW, dairy shops only)**
- On the 10-day bill cards the due is a bare amount, red when negative — [frontend/src/screens/DairyScreen.tsx:325](frontend/src/screens/DairyScreen.tsx). The deductions line is labelled — [frontend/src/screens/DairyScreen.tsx:327](frontend/src/screens/DairyScreen.tsx).
- Recommended: "To pay ₹X" | "₹X देना है"; when negative, "Farmer owes ₹X" | "₹X लेना है".

**Already clear (headings present, signs explicit):**
- Bill and provisional bill: Item / Qty / Rate / Amount, plus a GST table with a caption and Taxable/CGST/SGST/IGST headings. On 58 mm the Rate column is dropped by design — [frontend/src/screens/PrintScreen.tsx:231-235](frontend/src/screens/PrintScreen.tsx), [frontend/src/screens/PrintScreen.tsx:319-353](frontend/src/screens/PrintScreen.tsx), [frontend/src/index.css:74-78](frontend/src/index.css).
- Staff sales: a DataTable with column headers and a totals footer — [frontend/src/screens/StaffSalesScreen.tsx:42-49](frontend/src/screens/StaffSalesScreen.tsx).
- Dues: a desktop DataTable with age-bucket headers and "Total due"; the mobile cards are labelled — [frontend/src/screens/DuesScreen.tsx:76-86](frontend/src/screens/DuesScreen.tsx), [frontend/src/screens/DuesScreen.tsx:88-100](frontend/src/screens/DuesScreen.tsx).
- Size report: Size / Sold / Left headings — [frontend/src/screens/SizeReportScreen.tsx:53-56](frontend/src/screens/SizeReportScreen.tsx).
- Label-value pages with no columns to confuse:
  - P&L, where deductions show as negative — [frontend/src/screens/ProfitLossScreen.tsx:39](frontend/src/screens/ProfitLossScreen.tsx), [frontend/src/screens/ProfitLossScreen.tsx:57-82](frontend/src/screens/ProfitLossScreen.tsx).
  - Pharmacy month — [frontend/src/screens/PharmacyMonthScreen.tsx:21-52](frontend/src/screens/PharmacyMonthScreen.tsx).
  - GST export summary — [frontend/src/screens/GstExportScreen.tsx:67-76](frontend/src/screens/GstExportScreen.tsx).
  - Reports month and year — [frontend/src/screens/ReportsScreen.tsx:57-138](frontend/src/screens/ReportsScreen.tsx).
- Supplier orders and returns: rate and value shown next to labelled lines — [frontend/src/screens/SupplierOrders.tsx:93](frontend/src/screens/SupplierOrders.tsx), [frontend/src/screens/SupplierOrders.tsx:161](frontend/src/screens/SupplierOrders.tsx).

### Inferences
- The problem the owner hit, "which rupee column is which", is now about direction more than missing headers. Two changes would remove most of the confusion on both statements: (a) direction words in the Balance heading and the bottom line, and (b) "Advance"/"लेना है" in place of "-₹".
- Hindi spells "amount" three ways: `print.amount` 'रकम', `supplier2.colAmount` 'रक़म' and kharcha 'राशि' ([frontend/src/i18n/hiMore.ts:708](frontend/src/i18n/hiMore.ts), [frontend/src/i18n/kharcha.ts:54](frontend/src/i18n/kharcha.ts)). One word would read more consistently.
- `print.compositionNote` is English in hiMore.ts as well. That may be deliberate, since it is statutory wording ([frontend/src/i18n/hiMore.ts](frontend/src/i18n/hiMore.ts) `print` block, line 23 within it).

### Gaps
- I did not look at any screen in the browser, so wrapping on 58 mm / 80 mm is reasoned from the CSS widths, not seen in a print preview.
- I did not check screens outside the listed scope, for example trade bills and pharmacy assist prints.
- I did not test how the Hindi wording reads with owners. The ambiguity of "उन्हें देना है" is a judgement about language, not a test result.
