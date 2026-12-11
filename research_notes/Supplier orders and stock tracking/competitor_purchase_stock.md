# Competitor handling of supplier purchase orders, goods receiving and stock (India, as of Nov 2026)

Method note for the report writer: findings below come mostly from search-result extracts of vendor help pages, not full page reads (two direct fetches of Zoho and Odoo docs failed; one Tally help page was read in full). Where a claim rests on a vendor marketing page, a community post or an aggregator, that is stated. Plan-tier information was largely NOT confirmable and is listed under Gaps rather than guessed.

## 1. For each app: which features exist, on which plan tier, and what the workflow looks like (PO -> GRN/receipt -> purchase bill -> payment)

### Takeaway
The market splits into three levels: ledger apps (Khatabook, OkCredit) with no evidenced PO/receiving flow; mobile billing apps (Vyapar, myBillBook, Swipe) with a two-step "PO -> convert to purchase bill" flow and no separate goods-receipt document; and ERP-class tools (Zoho Inventory, TallyPrime, Marg, Busy, GoFrugal, Odoo) with a three-document flow (PO -> receipt note/GRN -> bill) plus pending-order reports. Plan tiers could not be reliably confirmed for most products.

### Cited Findings

**Vyapar**
- Vyapar's own pages say users can create and share purchase orders from the app, that inventory updates automatically when purchase orders are received, and that a PO can be converted into an invoice/bill (vendor marketing claim) — [Vyapar vendor management page](https://api1.vyaparapp.in/business-management-software/vendor-management); [Vyapar order management page](https://api1.vyaparapp.in/free/inventory-management-software/order-management)
- Vyapar has a "Sale/Purchase Order transaction report" listing all orders placed/received in a chosen period — [Vyapar feature list blog](https://vyaparapp.in/blog/vyapar-app-complete-feature-list-all-about-your-favorite-billing-software/)
- Aggregator pricing: a range of Rs 3,399 to Rs 8,848 per year across 2 plans, with "Desktop Gold 1 Year" at Rs 3,399/yr (aggregator figure, not verified on Vyapar's pricing page) — [GetApp Vyapar listing](https://www.getapp.com/accounting-software/a/vyapar)

**myBillBook**
- myBillBook states that once the order is received the same PO can be converted into a purchase bill "with just one click" — [myBillBook PO generator page](https://mybillbook.in/s/free-purchase-order-generator/)
- Stock reports listed by myBillBook include item-wise sales quantity and purchase quantity for a period, and a list of items whose stock on hand is below the set reorder level (low stock) — [myBillBook inventory software page](https://mybillbook.in/s/best-inventory-management-software/)
- Godown: stock can be transferred between godowns with a single entry; "applicable plans" support location-wise stock — [myBillBook inventory software page](https://mybillbook.in/s/best-inventory-management-software/)
- Plan tier conflict: a third-party review says multi-godown unlocks only in Platinum and e-invoicing in Enterprise, while other listings put godown management in Diamond. Prices seen: Diamond Rs 217/month billed annually excl. GST (another page says Rs 291/month), Platinum Rs 250/month, Enterprise Rs 417/month; one listing says paid plans start from Rs 34/month — [Accountune features/comparison](https://accountune.com/features); [SoftwareSuggest myBillBook](https://www.softwaresuggest.com/mybillbook); [myBillBook free-trial page](https://freetrial.mybillbook.in/best-inventory-management-software.html)

**Swipe**
- Swipe supports partial conversion of a PO: open the purchase order -> More -> Convert -> "Convert to purchase", tick the products and enter the quantity to convert, save (web and mobile both documented) — [Swipe community: partial PO conversion on web](https://community.getswipe.in/t/how-to-convert-purchase-order-in-to-purchase-invoice-partially-on-web/1224); [Swipe community: partial PO conversion on mobile](https://community.getswipe.in/t/how-to-convert-purchase-order-into-purchase-partially-in-mobile/1266)
- Swipe mobile has Reports -> Item Reports -> Low Stock, including batch-level low stock and a bulk download of low-stock items for all variants — [Swipe community: low stock for batches](https://community.getswipe.in/t/how-to-view-low-stock-for-batches-on-mobile/1890); [Swipe community: download low stock in bulk](https://community.getswipe.in/t/how-to-download-low-stock-items-in-bulk-for-all-the-variants-on-the-mobile/1887)
- Aggregator pricing: a paid tier at Rs 2,999 per user per year plus a free version (aggregator figure) — [Software Advice Swipe profile](https://www.softwareadvice.com/accounting/swipe-profile)

**Khatabook / OkCredit**
- OkCredit describes itself as a ledger tracking both money customers owe and money owed to suppliers (payables and receivables in one ledger); no PO or inventory feature is mentioned on that page — [OkCredit business ledger page](https://okcredit.in/business-ledger-app)
- Khatabook is described by comparison sites as focused on recording daily transactions, with reviewers noting that users needing advanced inventory look elsewhere; Vyapar is described as broader (inventory plus financial management) — [Techjockey Khatabook vs Vyapar](https://www.techjockey.com/compare/khatabook-vs-vyapar); [Capterra Khatabook](https://www.capterra.com/p/197475/KhataBook/)
- Khatabook's only PO content found was a generic blog explainer on PO format (dated April 2022), not an in-app feature — [Khatabook blog](https://khatabook.com/blog/purchase-order-format)

**Zoho Inventory / Zoho Books**
- Workflow is PO -> Purchase Receive -> Bill. A receive can be saved "as In Transit" (goods not yet arrived) or "as Received" — [Zoho Inventory purchase receive help](https://www.zoho.eu/inventory/help/purchase-orders/purchase-receive.html)
- Partial receive: choose the partial receive option, adjust quantity, save — [Zoho Inventory KB: PO receives](https://www.zoho.com/inventory/kb/purchase-order/po-receives.html)
- API statuses: received_status = draft / in_transit / received; billed_status = billed / partially_billed / unbilled — [Zoho Inventory API: purchase receives](https://www.zoho.com/inventory/api/v1/purchasereceives/)
- Partial billing: a bill is created for received items, PO status becomes "Partially Billed", and "Convert to Bill" can be used again for the remainder; several POs can be merged into one bill — [Zoho Books KB](https://www.zoho.com/books/kb/purchase-order/single-multiple-bill-purchase-order.html); [Zoho Inventory KB](https://www.zoho.com/inventory/kb/purchase-order/po-bill-partially.html)
- Pricing (third-party, conflicting): one free plan and four paid plans, annual billing excl. 18% GST (guide updated June 2026); a reseller page says the free plan allows 50 orders/month and paid plans scale to 25,000 orders/month at Rs 4,999 — [Digiwah guide](https://digiwah.com/zoho-inventory/); [ITforSME reseller pricing](https://itforsme.in/pricing/zoho-inventory-india)

**TallyPrime**
- PO -> Receipt Note -> Purchase invoice, but a purchase invoice can be booked directly against the PO without a receipt note — [TallyPrime purchase order help](https://help.tallysolutions.com/tally-prime/purchase-process/purchase-order-tally/)
- "Purchase Order Outstandings" report can be viewed by stock group, stock item, group, ledger (supplier) or all orders; orders can be pre-closed from report or voucher, including when small quantities remain pending — [TallyPrime purchase orders help](https://help.tallysolutions.com/purchase-orders/)
- "Pending Purchase Order Summary" (Analysis & Verification -> Pending Documents) lists orders not completed, partially or fully, grouped by party — [TallyPrime pending orders](https://help.tallysolutions.com/tally-prime/analysis-verification/pending-orders-tally/)

**Marg ERP 9+ / Marg Books**
- Marg ERP 9+: Transactions -> Purchase Order -> Party Summary shows parties with pending orders, drill into one party; a Summary view also exists — [Marg Care: party summary](https://care.margcompusoft.com/margerp/purchase-order/178110/1/How-to-view-All-Party); [Marg Care: see purchase order](https://care.margcompusoft.com/margerp/purchase-order/31691/1/How-to-see-Purchase-Order)
- Marg Books: Report -> Inventory Report -> Pending Order (Purchase Reports), with party selection, summarised/detailed view, and Excel/PDF/print/share — [Marg Care: pending PO report in Marg Books](https://care.margcompusoft.com/marg-book/inventory-master/184127/9/how-to-view-pending-purchase-order-report-in-marg-books)
- Shortage/reorder list can be turned into POs via "Generate Purchase Order", and the order can be split into several parts — [Marg Care: generate purchase order](https://care.margcompusoft.com/margerp/purchase-order/52251/1/How-to-generate-purchase-order)

**Busy**
- Display -> Order Processing reports -> Pending Orders, for sale or purchase orders, party-wise or item-wise; an item-wise pending order report "with deficiency" exists; the same family is labelled Quotation/Order/Challan processing report — [Busy FAQ 56032](https://busy.in/faqs/what-reports-can-i-generate-for-pending-sales-orders-in-busy-answerid-56032/); [Busy inventory FAQs](https://busy.in/faqs/inventory-reports/inventory-books/6/)

**GoFrugal**
- Reorder rules can be set by item, category or outlet and POs generated automatically when thresholds are breached; three-way reconciliation matches supplier invoice against PO and GRN (vendor marketing) — [GoFrugal procurement software](https://www.gofrugal.com/retail/features/procurement-software.html)
- GoSure GRN is a mobile inward app that scans barcodes/EAN/item codes to check each delivery against the order — [GoFrugal GoSure GRN](https://www.gofrugal.com/inventory-app/grn-goods-received-note.html)
- POs can be emailed to suppliers from a reorder template; central purchase consolidates store indents into POs and tracks supplier performance — [GoFrugal purchase management](https://gofrugal.com/retail/features/purchase-management.html); [GoFrugal central purchase](https://www.gofrugal.com/hq/central-purchase)

**Odoo (reference ERP)**
- 3-way matching works only with bill control policy "Received quantities"; enabled in Purchase -> Configuration -> Settings -> Invoicing; bills then show a "Should Be Paid" field — [Odoo 18 bill control docs](https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/purchase/manage_deals/control_bills.html)
- If the full PO quantity is not received, the draft vendor bill includes only received products; at least a partial receipt is needed to create a bill under that policy — [Odoo 18 manage vendor bills](https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/purchase/manage_deals/manage.html)

### Inferences
- The mobile-first Indian apps treat "convert PO to purchase bill" as the receiving event; there is no separate GRN, so goods-arrived-but-bill-not-yet and bill-arrived-but-goods-short cases are not modelled. A simple "receive" step (with or without bill) would be a differentiator at the kirana tier.
- Swipe's tick-items-and-enter-quantity partial conversion is the simplest documented partial-receipt pattern among the mobile apps.
- Khatabook and OkCredit are not real competitors on supplier orders; they compete only on the supplier-ledger (payable) side.

### Gaps
- Exact plan tier on which POs, godowns, low-stock reports and categories unlock for Vyapar, myBillBook and Swipe: not confirmed from official pricing pages; third-party sources conflict.
- Whether Vyapar supports partial conversion of a PURCHASE order (it documents it for sale orders only): not found.
- OkShop (OkCredit) current status and inventory features: no source found.
- Khatabook in-app stock/low-stock features: no primary source found in this run.
- TallyPrime, Marg, Busy, GoFrugal licence prices in 2026: not researched.
- Payment step (bill -> supplier payment, part payment) per app: not specifically researched.

## 2. How they show ordered vs received vs pending quantity, and handle short, excess, damaged and returned goods

### Takeaway
ERP-class tools show pending quantity as a report (order outstanding / pending orders, party-wise and item-wise) and keep the PO open until explicitly closed; mobile apps show only an order status (open / partially open / closed). Explicit handling of short, excess and damaged receipts was not documented in any source found for the mobile apps.

### Cited Findings
- Vyapar (sales side): choosing "Convert to Partial" while saving leaves the order status as "Partially Open", and later invoices are raised against the same order; orders with an advance amount cannot be converted partially — [Vyapar video: partial sale order](https://vyaparapp.in/videos/how-to-manage-partial-sale-order)
- Swipe: partial conversion by ticking products and entering quantity per product — [Swipe community](https://community.getswipe.in/t/how-to-convert-purchase-order-in-to-purchase-invoice-partially-on-web/1224)
- Zoho: PO statuses include Partially Received and Partially Billed; a Zoho community tip uses a script triggered on "Partially Received" comparing quantity ordered with quantity received to notify the vendor of remaining goods, implying this reminder is not built in — [Zoho community tip 6.2](https://help.zoho.com/portal/es/community/topic/tip-6-2-notify-vendors-of-the-remaining-goods-you-are-yet-to-receive?page=11); [Zoho Books KB](https://www.zoho.com/books/kb/purchase-order/single-multiple-bill-purchase-order.html)
- TallyPrime: pending references for an order continue to exist until the user closes them; pre-close is available for short-supplied or cancelled orders — [TallyPrime purchase orders help](https://help.tallysolutions.com/purchase-orders/)
- Busy: item-wise pending order report shows deficiency across orders — [Busy inventory FAQs](https://busy.in/faqs/inventory-reports/inventory-books/6/)
- Odoo: draft bill carries only received quantities when the receipt is partial — [Odoo 18 manage vendor bills](https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/purchase/manage_deals/manage.html)
- A third-party Odoo GRN module shows ordered, received and balance quantities per PO line (reference pattern, not core Odoo) — [Odoo Apps: purchase_grn](https://apps.odoo.com/apps/modules/19.0/purchase_grn)

### Inferences
- The common mental model is three numbers per PO line: Ordered, Received, Pending (Balance), plus a "close short" action (Tally's pre-close) to stop a small leftover showing as pending forever.
- Zoho's need for a custom script to remind vendors of the balance suggests "remind supplier about pending quantity" is an under-served feature.

### Gaps
- Debit note / purchase return linkage to PO or GRN in each app: not researched in this run; no source was collected.
- Excess receipt (received more than ordered) and damaged/rejected quantity at receipt: no documentation found for any app; Odoo's backorder prompt at receipt validation was searched but not retrieved from official docs.
- GoFrugal's handling of short delivery on a GRN: not described on its marketing pages.

## 3. How they define and display available stock = on hand - reserved + incoming

### Takeaway
Three reference definitions exist: Zoho's "Available for Sale = Stock on Hand - Committed", TallyPrime's "Nett Available" (closing stock adjusted for pending purchase and sales orders), and Odoo's "Forecasted = On Hand - Outgoing + Incoming". No evidence was found that the mobile billing apps show reserved or incoming stock at all.

### Cited Findings
- Zoho Inventory: a user example shows 80 on hand, 100 committed, -20 available for sale; the item list still shows 80 as stock on hand, and only "Available for sale" can be added as a display column, not a back-ordered quantity (user complaint, not official doc) — [Zoho community: back order reporting](https://help.zoho.com/portal/en/community/topic/inventory-back-order-reporting-management-broken-or-fatally-flawed?page=1)
- Zoho backorder: a PO raised from a sales order when items are out of stock; can be created only if the items in the sales order are out of stock — [Zoho Inventory backorders help](https://www.zoho.eu/inventory/help/backorder/backorders.html)
- TallyPrime Reorder Status report columns: Re-order Level, Nett Available (stock available adjusted for pending purchase orders and sales orders), Shortfall (reorder level minus nett available, shown only when positive), Min Order Qty, Order to be Placed (shortfall if greater than min order qty, otherwise min order qty). The page does not print an explicit formula — [TallyPrime reorder status help](https://help.tallysolutions.com/reorder-stock-items-reorder-status-and-reorder-quantity/)
- Odoo: forecasted quantity = on hand - outgoing + incoming (formula stated in the Odoo forum, not in official docs); confirmed SOs reduce forecasted stock by scheduled delivery date; a negative forecast means demand exceeds available plus incoming stock — [Odoo forum](https://www.odoo.com/forum/help-1/odoo-10-qty-on-hand-and-forecast-quantity-diffeence-124057); [Odoo forecasted report docs](https://odoo.com/documentation/latest/applications/inventory_and_mrp/inventory/warehouses_storage/reporting/forecast.html)
- Standard Odoo counts confirmed POs and manufacturing orders as incoming, and confirmed SOs and MOs as outgoing (third-party blog) — [Silverdale blog](https://www.silverdale.us/blog/silverdale-apps-13/show-quotation-estimate-confirmed-quantity-in-forecast-4186)

### Inferences
- A two-line display fits a small shop: "In shop (on hand)" and "Free to sell (on hand - promised)", with "Coming (on order)" shown separately; folding incoming into "available" as Tally's Nett Available does suits reorder decisions but not promise-to-customer decisions.
- Zoho users' confusion over negative "available for sale" indicates the screen should explain the number (for example "20 short for booked orders").

### Gaps
- Official Zoho definitions of Committed Stock / Available for Sale (accounting vs physical stock) and official Odoo definitions of Reserved / Free to Use: pages not retrieved.
- Whether Vyapar, myBillBook or Swipe reserve stock against sale orders: no source found.

## 4. Which reports users like or complain about (reviews), especially kirana, hardware, building-material and medical shops

### Takeaway
Review evidence found was generic (ease of use and price praised; data reliability, limited report customisation and app lag criticised) and not specific to stock/purchase reports or to the named trades. This question is largely unanswered.

### Cited Findings
- Ratings: Vyapar 4.3 (181 reviews) and myBillBook 4.5 (52 reviews) on Capterra — [Capterra Vyapar vs myBillBook](https://www.capterra.com/compare/180579-202732/Vyapar-vs-FloBooks)
- Vyapar complaints on Capterra: data disappearing and calculations not matching at year end; a 1/5 review titled "NEVER BUY VYAPAR if you require serious accounting" — [Capterra Vyapar reviews](https://www.capterra.com/p/180579/Vyapar/reviews/)
- Vyapar praise: easy, pocket-friendly, active support; business reports give useful insight into sales and expenses — [Capterra Vyapar reviews](https://www.capterra.com/p/180579/Vyapar/reviews/); [Techjockey Vyapar reviews](https://www.techjockey.com/us/reviews/vyapar)
- myBillBook complaints: limited customisation of invoice templates and reports; app lag — [Capterra myBillBook reviews](https://www.capterra.com/p/202732/FloBooks/reviews/); [Techjockey myBillBook reviews](https://www.techjockey.com/reviews/mybillbook-accounting-software)
- Zoho Inventory: a long-running community thread calls back-order reporting "broken or fatally flawed" because back-ordered quantity is not visible in the item list or API — [Zoho community](https://help.zoho.com/portal/en/community/topic/inventory-back-order-reporting-management-broken-or-fatally-flawed?page=1)
- Report sets that exist (by vendor documentation): Busy Stock Ageing (FIFO basis) with item/group, warehouse and date filters and optional value, plus Item Critical Level / Reorder Level reports with warn-or-block at transaction time — [Busy stock ageing and reorder](https://busy.in/accounting-software/stock-ageing-reorder-management/)
- Marg stock ageing report (documented for DMSXpert, a Marg product) under Stock -> Stock Ageing Report with Excel export — [Marg Care stock ageing](https://care.margcompusoft.com/margerp/stock-ageing-report/149634/1/common)
- Marg Books reorder on "minimum basis" = defined minimum quantity - closing stock — [Marg Books reorder management](https://care.margcompusoft.com/marg-book/inventory-report/174024/9/what-is-the-process-of-re-order-management-in-marg-books)
- TallyPrime reorder level can be consumption-based: a period (days/weeks/months/years) and a Higher/Lower criterion against the fixed quantity; a Reorder Status report shows shortfall and suggested order — [TallyPrime reorder help](https://help.tallysolutions.com/reorder-stock-items-reorder-status-and-reorder-quantity/)

### Inferences
- Desktop tools (Tally, Busy, Marg) own ageing and consumption-based reorder; the mobile apps stop at a fixed low-stock threshold. "Days of stock left" computed from recent sales appears absent from the mobile tier in the sources found.

### Gaps
- Play Store reviews mentioning stock or purchase reports: none retrieved.
- Trade-specific feedback (kirana, hardware, building material, medical): no reliable source found.
- Days/weeks/months of stock cover as a named report in any of these apps: not found.
- Stock summary search/filter details, user-defined item categories and automatic stock reduction on sale per app: not specifically documented in sources retrieved (Tally stock groups, Busy item groups and GoFrugal categories are referenced only indirectly above).

## 5. Simple mobile patterns that work for small shopkeepers (WhatsApp PO, photo of supplier bill, barcode receive) and tracking of supplier orders

### Takeaway
Documented patterns are: generate the PO from a shortage/low-stock list and share it on WhatsApp (Marg Books), share POs from the app (Vyapar), one-tap convert PO to purchase bill (myBillBook), tick-and-quantity partial conversion (Swipe), and barcode-scan receiving against the order (GoFrugal GoSure GRN). Tracking of transport/LR, e-way bill and delivery reminders on purchase orders was not evidenced.

### Cited Findings
- Marg Books: shortage-based order is generated and can be shared via WhatsApp or email; orders then appear under Purchase -> Order — [Marg Books reorder management](https://care.margcompusoft.com/marg-book/inventory-report/174024/9/what-is-the-process-of-re-order-management-in-marg-books)
- Vyapar: create and share purchase orders directly from the app (vendor claim) — [Vyapar vendor management page](https://api1.vyaparapp.in/business-management-software/vendor-management)
- myBillBook: one-click PO to purchase bill — [myBillBook PO generator page](https://mybillbook.in/s/free-purchase-order-generator/)
- Swipe: partial PO conversion on mobile by selecting items and quantities — [Swipe community](https://community.getswipe.in/t/how-to-convert-purchase-order-into-purchase-partially-in-mobile/1266)
- GoFrugal GoSure GRN: scan barcode/EAN/item code to verify inward goods against the order on a phone — [GoFrugal GoSure GRN](https://www.gofrugal.com/inventory-app/grn-goods-received-note.html)
- Zoho: "In Transit" purchase receive state for goods dispatched but not arrived — [Zoho Inventory purchase receive help](https://www.zoho.eu/inventory/help/purchase-orders/purchase-receive.html)
- TallyPrime: sales order ageing by bill date or due date via F6 in Order Details; no equivalent purchase-order ageing steps were found — [TallyPrime sales order outstandings](https://help.tallysolutions.com/sales-order-outstandings/)
- Other (non-Indian) tools let the user select low-stock items, filtered by supplier, and auto-fill a PO — [SalesBinder low stock report with POs](https://www.salesbinder.com/news/new-low-stock-report-with-purchase-orders)

### Inferences
- The strongest small-shop loop evidenced is: low-stock list -> pick items -> PO per supplier -> WhatsApp -> tick received quantities -> purchase bill. Each step exists in some competitor, but no single mobile app was shown to have all of them.
- Expected delivery date, transporter/LR number and overdue-delivery reminders on supplier orders look like open ground in the mobile tier, subject to the gaps below.

### Gaps
- Photo/OCR capture of supplier bills in Vyapar, myBillBook, Swipe or Zoho: not researched; no source collected.
- Expected delivery date fields, transport/LR details, e-way bill on inward supply and reminders for overdue POs per app: no source found.
- Receiving one product from several suppliers and per-supplier received/pending reports: only Tally (outstandings by stock item or by ledger), Marg (party summary) and Busy (party-wise/item-wise pending) are evidenced; nothing for the mobile apps.
