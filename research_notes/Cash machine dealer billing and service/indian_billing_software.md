# How Indian billing/ERP software handles billing and inventory for an equipment dealer (cash counting machines, gold testers, POS machines, safes, spares)

Research date: 2 Dec 2026. Search budget was limited (~15 calls). Most sources are vendor help/marketing pages or third-party listings. Price figures conflict across sources and are flagged.

## GST invoicing: B2B/B2C, quotation/challan, GSTIN, CGST/SGST vs IGST, e-way bill and e-invoice

### Takeaway
Every mainstream product generates GST invoices with e-way bill and e-invoice (IRN/QR) support, but it is often gated to higher tiers (myBillBook Platinum/Enterprise, Swipe "RISE + E-Invoice"). TallyPrime and Odoo document the deepest e-invoice/e-way flows (generate, cancel, update, track; discrepancy reports).

### Cited Findings
- TallyPrime: you can generate, cancel, update and track e-Way Bills directly from TallyPrime — [Tally what's new](https://tallysolutions.com/whats-new/)
- TallyPrime: a cancelled e-invoice keeps its QR code and IRN details in the voucher for reference; a discrepancy report lists vouchers/ledgers/stock items with mismatched or incomplete info — [Tally help, features](https://help.tallysolutions.com/tally-prime/tallyprime-features-capabilities/)
- Odoo India: e-waybill is created from a delivery order or receipt via a "Create E-waybill/Challan" button; the delivery must be validated first; "Generate e-Waybill" sends it to the NIC portal; needs the Indian E-waybill Stock module — [Odoo 17 India localization](https://www.odoo.com/documentation/17.0/applications/finance/fiscal_localizations/india.html)
- Odoo states compliance with the Indian GST e-Invoice system — [Odoo saas-17.4 docs](https://www.odoo.com/documentation/saas-17.4/applications/finance/fiscal_localizations/india.html)
- myBillBook: e-way bills generated alongside e-invoices; feature on Platinum and Enterprise plans; Platinum includes 50 e-way bills per year — [myBillBook e-way bill page](https://freetrial.mybillbook.in/generate-eway-bills.html); [myBillBook e-invoicing](https://mybillbook.in/s/best-e-invoicing-software/)
- Swipe: e-invoice is in "RISE + E-Invoice" tier (₹7,499/user/yr) with "one-click multi e-invoicing" per Capterra; SoftwareSuggest (Sept 2025) instead lists e-invoicing under RISE — [Capterra Swipe pricing](https://www.capterra.com/p/10008988/Swipe/pricing/); [SoftwareSuggest Swipe](https://www.softwaresuggest.com/swipe-billing)
- Zoho Books: partner page claims coverage from GSTR-1 filing to e-invoicing and e-way bills; which tier unlocks e-invoicing is not confirmed — [ITforSME Zoho Books](https://itforsme.in/pricing/zoho-books-india)

### Inferences
- For a dealer selling ₹50k+ machines (e.g., note-counting machines to banks), e-way bill support will be needed on most B2B consignments, so the entry tiers of myBillBook/Swipe may not suffice.
- The ₹50,000 e-way bill threshold and turnover-based e-invoice mandate are statutory rules (not verified from a source in this session); all products treat them as user-triggered actions on the invoice rather than automatic blocking.

### Gaps
- No source fetched on GSTIN auto-validation/fetch (name/address from GSTIN) per product, or on automatic CGST/SGST vs IGST switching by place of supply; widely advertised but not verified here.
- Quotation/proforma and delivery-challan flows per product not verified (Odoo "E-waybill/Challan" button is the only cited mention).

## Serial number / IMEI tracking, batches for spares, low stock

### Takeaway
All main products offer per-unit serial tracking with "pick the serial at sale" flows; BUSY is the most explicit about warranty per serial (purchase/sale/installation) and a Serial No.-wise stock report; myBillBook explicitly blocks duplicate serials; Vyapar requires choosing either batch or serial per item and gates it to Premium.

### Cited Findings
- Vyapar: serial and batch tracking for Premium users; one method per item (batch OR serial); at sale it prompts to select the specific batch/serial; serial/IMEI printable on invoice for warranty; Item Serial Report shows current quantity by serial — [Vyapar guide](https://vyaparapp.in/guides/how-to-add-item-batches-serial-numbers-in-vyapar)
- BUSY: enable via Settings > Features/Options > Inventory > Serial No., then per item; numbering automatic (structured) or manual (typed/scanned); on purchase F7 picks last serial, Alt+F7 generates next; barcode scanner capture; on sale select or scan serial, printed on invoice; Purchase, Sale and Installation Warranty per serial; up to 10 descriptions per serial; Serial No.-wise Stock report (Reports > Advanced Inventory) — [BUSY serial & warranty](https://busy.in/accounting-software/serial-number-warranty-tracking/); [BUSY FAQ](https://busy.in/faqs/features/inventory-parameter-batch-serial-number/45/)
- myBillBook: enable Serial Number/IMEI in Item Settings; enter one serial per unit on stock-in, manual or scanned "where available"; select serial on sales invoice; prevents duplicate serials for the same item; search a serial to see sold/available and open the linked invoice (date, customer); 20-character limit reported — [myBillBook serialization](https://mybillbook.in/s/features/serialization/)
- Zoho Inventory: Settings > Preferences > Items > Serial Number Tracking; serials stored on purchase bills; hand-pick serials on invoices and transfer orders; only on selected plans (community says Standard and above) — [Zoho serial doc](https://www.zoho.com/inventory/help/advanced-inventory-tracking/serial-number-tracking.html); [Zoho community](https://help.zoho.com/portal/en/community/topic/introducing-serial-number-tracking-in-zoho-inventory?page=7)
- Swipe: Serial No./IMEI tracking and Batch & Expiry in RISE / RISE + E-Invoice tiers — [Capterra Swipe pricing](https://www.capterra.com/p/10008988/Swipe/pricing/)
- Marg: lists batch and serial number tracking among features — [SoftwareSuggest Marg GST](https://www.softwaresuggest.com/marg-gst)
- TallyPrime: batches created on the fly with mfg/expiry; Batch Summary report with qty/rate/value and drill-down — [Tally batches](https://help.tallysolutions.com/tally-prime/inventory/batches-in-tallyprime/); [Batch Summary](https://help.tallysolutions.com/batch-summary/)

### Inferences
- A cash-machine dealer should treat machines as serial-tracked (warranty/AMC follow-up) and spares as plain SKU or batch; Vyapar's one-method-per-item rule is fine for that split.
- "Blocked if unavailable" is only explicitly confirmed by myBillBook (duplicate prevention); pick-from-list UIs in Vyapar/BUSY/Zoho imply only in-stock serials are offered, but not verified.

### Gaps
- TallyPrime native serial-number tracking: no Tally doc found in this session (Tally commonly uses batches as a serial workaround; unverified).
- Serial lifecycle (purchase → sale → return → repair) reports beyond BUSY/Vyapar/myBillBook search not found; low-stock reorder alert specifics not verified per product.

## Multi-godown stock and transfers (incl. technician vans)

### Takeaway
Godown/location stock exists in Vyapar, myBillBook (Platinum), TallyPrime (Stock Journal), Zoho (transfer orders with serials) and Odoo; none document "technician van" as a concept, but a van can be modelled as a godown.

### Cited Findings
- Vyapar: ship godown-to-godown or godown-to-customer; per-godown view shows batch and serial numbers — [Vyapar inventory software](https://vyaparapp.in/inventory-management-software)
- myBillBook: godown management on Platinum; view and transfer stock by godown — [myBillBook inventory](https://mybillbook.in/s/best-inventory-management-software/)
- TallyPrime: inter-godown transfer via Stock Journal (Alt+F7), not affecting sales/purchase accounts; freight/handling can be loaded on transfers — [Tally business guide](https://tallysolutions.com/business-guides/tallyprime-inventory-management-godown-batch-tracking/)
- Zoho Inventory: serials hand-picked on transfer orders — [Zoho serial doc](https://www.zoho.com/inventory/help/advanced-inventory-tracking/serial-number-tracking.html)

### Gaps
- Whether serial history carries through a Vyapar godown transfer was not confirmed.

## Payments: split/partial, aging, WhatsApp/SMS reminders

### Takeaway
Reminders are common (Swipe SMS/email auto reminders; OkCredit free auto SMS + one-tap WhatsApp with payment link; Khatabook reminders mostly manual share). Split-payment and aging specifics were not verified in this session.

### Cited Findings
- Swipe: automatic reminders for pending invoices via SMS or email; UPI QR / payment gateway collection with status tracking — [Swipe blog](https://getswipe.in/blog/billing-software/easy-billing-software); [Software Advice Swipe](https://www.softwareadvice.com/accounting/swipe-profile)
- OkCredit: automatic SMS reminder on outstanding balances; one-tap WhatsApp reminder with payment link; reminders in free plan, unlimited SMS on Premium (vendor claims, partly inconsistent) — [OkCredit reminder app](https://okcredit.in/payment-reminder-app); [OkCredit FAQ](https://okcredit.in/faq)
- Khatabook: WhatsApp reminders sent as a shared link from the user's phone, no public API (per a competitor's guide, biased) — [RichAutomate](https://richautomate.in/blog/khatabook-whatsapp-payment-reminders-india-2026); auto-reminder help page — [Khatabook help](https://sites.google.com/khatabook.com/bizahelpportal/auto-reminder)

### Gaps
- Split payment (cash+UPI+card on one bill), partial payment against invoice and receivables aging reports per product were not verified.

## Audit trail, cancellation, roles

### Takeaway
TallyPrime has the best-documented audit trail (Edit Log since Release 2.1; separate "TallyPrime Edit Log" edition meets MCA audit-trail compliance).

### Cited Findings
- TallyPrime Edit Log tracks changes to vouchers, ledgers, stock items and groups; filter by user/activity; shows change types like IRN and EWB details — [Tally Edit Log](https://help.tallysolutions.com/tally-prime/edit-log/tracking-modifications/)
- Only "TallyPrime Edit Log" meets audit-trail compliance requirements; feature set otherwise same — [Tally Edit Log get started](https://help.tallysolutions.com/tally-prime/edit-log/get-started-with-edit-log/)

### Gaps
- Role/permission models (owner vs counter staff) and cancel-with-reason for Vyapar, myBillBook, Swipe, BUSY, Marg not researched in this session.

## Printing and keyboard-first billing

### Cited Findings
- Serial/IMEI printed on invoice: Vyapar, BUSY, myBillBook — sources above.
- BUSY keyboard shortcuts in serial entry (F7, Alt+F7); TallyPrime is keyboard-driven (e.g., Alt+F7 Stock Journal) — [BUSY](https://busy.in/accounting-software/serial-number-warranty-tracking/); [Tally guide](https://tallysolutions.com/business-guides/tallyprime-inventory-management-godown-batch-tracking/)

### Gaps
- A4 template fields (warranty terms, transport/vehicle details, UPI QR) and 3-inch thermal support not verified per product.

## GST returns and profit reports

### Cited Findings
- Odoo: GSTR-1 generated in spreadsheet view and "Push to GSTN" with status tracking — [Odoo India docs](https://www.odoo.com/documentation/17.0/applications/finance/fiscal_localizations/india.html)

### Gaps
- GSTR-2B reconciliation, 3B, and profit-by-category reports per product not verified.

## Pricing for small dealers (excl. 18% GST unless noted; sources conflict)

### Cited Findings
- Vyapar desktop: ~₹3,399–3,799/yr Silver; Gold ~₹4,099–4,799; promotional offers exist — [Capterra](https://www.capterra.com/p/180579/Vyapar/pricing/); [Techjockey](https://www.techjockey.com/detail/vyapar); [Vyapar offer](https://vyaparapp.in/offers/discount-on-app-at-canopy)
- myBillBook: Platinum ~₹417/mo billed annually; other pages show ₹217/mo or "from ₹33/mo" — [myBillBook](https://freetrial.mybillbook.in/Best-GST-billing-software.html)
- Swipe: PRO ₹2,999, JET ₹4,199, RISE ₹5,499, RISE+E-Invoice ₹7,499 per user/yr; free version — [Capterra](https://www.capterra.com/p/10008988/Swipe/pricing/)
- TallyPrime: Silver ₹22,500 perpetual, Gold ₹67,500; Silver rental ~₹750/mo or ₹8,100/yr; TSS ₹4,500/yr (third-party, one outlier ₹18,000) — [Tally TCO](https://tallysolutions.com/business-guides/tallyprime-total-cost-of-ownership-india/); [tallyatcloud](https://tallyatcloud.com/articles/tallyprime-pricing-in-india-2026-official-guide-for-businesses)
- Marg: Basic ₹10,300, Silver ₹13,900, Gold ₹26,000 (+GST), extra user ₹3,000; IndiaMART shows ₹9,999/yr — [eChai](https://echai.ventures/startingup/r/marg-erp-pricing--t5-su-tools-money-r013); [IndiaMART](https://m.indiamart.com/margbusinesssoftwareandsolutions/billing-software.html)
- Zoho Books: free (<₹25L revenue), Standard ₹899/mo, Professional ₹1,499/mo, Premium ₹2,999/mo (Mar 2026 third-party) — [Patron calculator](https://www.patronaccounting.com/tools/zoho-books-pricing-calculator)

### Gaps
- BUSY prices and Odoo India per-user prices not retrieved; Zoho Inventory India prices not retrieved.
