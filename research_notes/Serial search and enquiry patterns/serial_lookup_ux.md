# Serial / IMEI / chassis number lookup UX (dealer, service, POS software)

## How do competing tools handle serial search (typing behaviour, matching, scanning, normalisation)?

### Takeaway
Mainstream tools are surprisingly weak here: Zoho Inventory currently says serial search is not supported, Square has no serial field, Tally only offers a Batch Summary report, and Odoo uses a Lot/Serial filter that opens a record with Traceability buttons. Indian SMB billing apps (myBillBook, Vyapar) market a "search a serial/IMEI, see whether it is in stock or sold, open the invoice" flow, which is the pattern to copy and improve. None of the sources document O/0 or I/1 handling.

### Cited Findings
- Zoho Inventory KB: "as of now you cannot perform a search with serial numbers"; an older 2019 release note claimed serials were added to Advanced Search for Items, Invoices, Bills, Transfer Orders (sources conflict; KB is newer) — [Zoho KB](https://www.zoho.com/inventory/kb/advanced-inventory-tracking/serial-number-search.html); [Zoho community 2019](https://help.zoho.com/portal/en/community/topic/whats-new-in-zoho-inventory-april-2019?page=18)
- Zoho API has a serial-numbers endpoint (search by item, fetch one serial's details) — [Zoho API](https://www.zoho.com/inventory/api/v1/serialnumbers/)
- Odoo: filter stock by Lot/Serial Number, click it to open the Lot/Serial form; "Location" and "Traceability" smart buttons show on-hand stock and every operation for that serial — [Odoo 17 docs](https://www.odoo.com/documentation/17.0/applications/inventory_and_mrp/inventory/product_management/product_tracking.html)
- Tally Prime: no serial report; shops use the IMEI as a one-unit batch number and check Batch Summary (inward/outward, closing qty) under Display More Reports > Inventory Books > Batch — [Tally help](https://help.tallysolutions.com/batch-summary/); [Tally batches](https://help.tallysolutions.com/tally-prime/inventory/batches-in-tallyprime/)
- Marg: IMEI/serial/charger serial tracked as "parameter-wise inventory"; has an "IMEI-wise" view and an IMEI Updation utility for negative IMEI stock — [Marg Care](https://care.margcompusoft.com/margerp/mobile-setup-queries/52669/1/How-to-view-IMEI-wise); [Marg negative IMEI](https://care.margcompusoft.com/margerp/management-reports/66390/1/if-imei-number-display-negative-then-how-to-resolve-it-in-mobile-setup-of-marg-software)
- Vyapar (marketing page): "Search bills with IMEI numbers and find out the customer of the product"; serial tracking is Premium; sale prompts to pick the serial — [Vyapar mobile shop](https://api2.vyaparapp.in/free/billing-software-for-retail-shop/mobile-shop); [Vyapar guide](https://api1.vyaparapp.in/guides/how-to-add-item-batches-serial-numbers-in-vyapar)
- myBillBook: "Search individual Serial Numbers to quickly find and check the status of a particular stock unit"; sold serials link to invoice details; barcode scanning offered for entering serials — [myBillBook](https://mybillbook.in/s/features/serialization/)
- Lightspeed X-Series: Inventory > Serial Numbers page lists all serials with search filters; at checkout an unknown serial prompts "capture as new or retype" — [Lightspeed support](https://x-series-support.lightspeedhq.com/hc/articles/25534199507483); [Lightspeed API](https://x-series-api.lightspeedhq.com/reference/get-serialnumber)
- Square: no native searchable serial field; users put serials in notes (not searchable) or use third-party apps — [Square community](https://community.squareup.com/t5/Orders-Menu-Items-Catalog/Searching-transactions-by-item-in-Square-for-Retail-POS/m-p/784837)
- Ambiguous-character precedent: Crockford Base32 decoding accepts any case and treats I/i/L/l as 1 and O/o as 0 (same in 2026 IETF draft) — [Crockford](https://crockford.com/base32); [IETF draft](https://datatracker.ietf.org/doc/draft-crockford-davis-base32-for-humans/)
- Camera scanning in the browser: Barcode Detection API is "Limited availability", HTTPS only, supports code_128, code_39, ean_13, qr_code, data_matrix etc.; feature-detect with `"BarcodeDetector" in globalThis` — [MDN](https://developer.mozilla.org/en-US/docs/Web/API/Barcode_Detection_API)

### Inferences
- Recommended matching: normalise both stored and typed value (trim, remove inner spaces/hyphens, uppercase); exact match first, then fall back to "ends with"/"contains" (staff often read only the last 4-6 digits off a sticker), then an O->0, I/L->1 folded comparison shown as "Did you mean...". Never auto-fold silently when it yields multiple hits.
- Search-as-you-type (debounced ~300 ms, from 3-4 chars) suits partial matches on a small shop dataset; also keep an explicit submit (Enter / button) because barcode scanners send Enter and Baymard notes missing submit buttons hurt on mobile (see Q3).
- IMEI is 15 digits; a numeric-only query of 15 digits can be validated (Luhn) to warn on typos. (Luhn fact from general knowledge, not fetched.)
- Camera scan: use BarcodeDetector where present (Android Chrome), fall back to a JS library (e.g. ZXing) for iOS Safari.
- An unknown serial should offer "Not found - add as new unit / check spelling", like Lightspeed's capture-or-retype prompt.

### Gaps
- No documentation found for tractor/garage DMS chassis-number search, or for O/0 handling in any POS tool.
- Vyapar/myBillBook details come from marketing pages, not help articles; exact match rules unknown.

## What should the result show and which quick actions?

### Takeaway
The useful answer is a unit "status card": product, status (in stock / sold / returned), sold to + date + bill link, and traceability history (Odoo). Warranty/AMC/service-history display was not documented in the sources reviewed; it is an opportunity.

### Cited Findings
- myBillBook result answers available vs sold and links to the invoice (when and to whom) — [myBillBook](https://mybillbook.in/s/features/serialization/)
- Vyapar positions IMEI search as finding the customer of the product; serial printed on invoice "for future warranty tracking" — [Vyapar](https://api2.vyaparapp.in/free/billing-software-for-retail-shop/mobile-shop)
- Odoo serial form exposes Location and Traceability (all moves/documents) — [Odoo 17](https://www.odoo.com/documentation/17.0/applications/inventory_and_mrp/inventory/product_management/product_tracking.html)
- ERPNext has a Warranty Claim doc tied to serial numbers (warranty/AMC expiry on serial) — [Frappe docs](https://docs.frappe.io/erpnext/warranty.md)
- Lightspeed R-Series tracks which serial returns to inventory on refund — [Lightspeed](https://retail-support.lightspeedhq.com/hc/en-us/articles/15562185282459-Release-notes-for-May-5-to-May-19)

### Inferences
- Card layout (top to bottom): product name + serial (highlight matched part); status chip; customer name + phone; bill no. + date; warranty "valid till dd-mm-yyyy (n days left)" / "expired"; AMC; last service + count of job cards.
- Quick actions: Open bill, New job card, Call, WhatsApp, Register/extend warranty; for in-stock units: Sell / Add to bill.
- Multiple hits: compact list with status chips, tap to expand.

### Gaps
- No source documented warranty-expiry or service-history display on a serial lookup in Indian billing apps.

## Mobile keyboard behaviour

### Takeaway
Use a real `<form>` so Enter submits, `type="search"` (or text), `enterkeyhint="search"`, and turn off autocorrect/autocapitalize interference; enterkeyhint only changes the key label, it does not submit.

### Cited Findings
- enterkeyhint values include `search` ("show results for the text typed"); it is independent of `inputmode`; it is presentational, so submission relies on normal implicit form submission — [MDN enterkeyhint](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Global_attributes/enterkeyhint)
- MDN example: `<input type="search" spellcheck="false">` inside `<form role="search">` with a submit button — [MDN search role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/search_role)
- Missing explicit submit button next to a mobile search field causes friction (Baymard) — [Baymard](https://baymard.com/ecommerce-search)

### Inferences
- Suggested markup: `<input type="search" inputmode="text" enterkeyhint="search" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false">` — serials are alphanumeric, so do not use `inputmode="numeric"` by default (offer a 123 toggle for IMEI-only shops). `autocapitalize="characters"` and `autocorrect` are from general knowledge (autocorrect is Safari-specific), not fetched.
- Call `preventDefault()` in onSubmit, run the search, and blur input to dismiss the keyboard so the result card is visible.

### Gaps
- Did not fetch web.dev/MDN pages for autocapitalize/autocorrect specifics.

## Accessibility basics

### Takeaway
Wrap in `<search>` or `<form role="search">`, give the input a visible label, and announce result counts via a pre-existing `role="status"` region without moving focus.

### Cited Findings
- `<input type="search">` alone is not a landmark; use `<search>` or `role="search"` on the form; label the input; do not include the word "search" in aria-label (gets doubled) — [MDN search role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/search_role)
- WCAG 4.1.3: "Searching...", "18 results returned", "No results returned" are status messages that must be programmatically announced — [W3C Understanding 4.1.3](https://www.w3.org/WAI/WCAG21/Understanding/status-messages)
- Technique ARIA22: `role="status" aria-atomic="true"` container; live region must exist in DOM before update — [W3C ARIA22](https://w3.org/WAI/WCAG22/Techniques/aria/ARIA22); [W3C example](https://www.w3.org/WAI/WCAG21/working-examples/aria-role-status-searchresults)
- Showing results with no live region is a documented failure — [W3C failure example](https://www.w3.org/WAI/WCAG22/working-examples/failure-status-message)

### Inferences
- Status text in the user's language (en/hi/gu), e.g. "1 unit found: sold to X on date"; camera scan button needs an aria-label ("Scan barcode"); tap targets >= 44px.

### Gaps
- No NN/g article found comparing live vs submit search directly.
