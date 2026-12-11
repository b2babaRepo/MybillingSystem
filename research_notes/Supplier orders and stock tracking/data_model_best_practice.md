# Data model best practice: linking purchasing, stock and sales (small Indian retail/trade shops, 2026)

Reading note: "Cited Findings" are facts taken from fetched sources. "Inferences" are this researcher's design recommendations built on those facts and on general engineering practice; they are not sourced claims. Source quality: ERPNext and Odoo documentation are primary vendor docs. GST items come mostly from secondary commentary (ClearTax, Tally, TaxGuru, law-firm notes); the official e-way bill FAQ (docs.ewaybillgst.gov.in) returned HTTP 403 and could not be read, so GST details should be checked against CBIC text before being hard-coded.

## 1. Document chain and tables: PO, GRN, purchase bill, return; three-way match; statuses and quantities

### Takeaway
Mainstream ERPs keep three separate documents (order, receipt, bill), store only the quantity each document itself states, and derive pending/received/billed by summing child documents back onto the PO line. The receipt, not the PO or bill, is what moves stock, and it splits arrivals into accepted and rejected quantities.

### Cited Findings
- ERPNext Purchase Receipt records what actually arrived split into accepted quantity (added to usable stock in the accepted warehouse and valued) and rejected quantity (kept in a separate rejected warehouse, apart from usable stock) — [ERPNext Purchase Receipt](https://docs.frappe.io/erpnext/user/manual/en/purchase-receipt)
- Submitting a receipt updates the linked purchase order's received quantity and received percentage; the receipt stays "To Bill" until its accepted quantity is covered by a purchase invoice — [ERPNext Purchase Receipt](https://docs.frappe.io/erpnext/user/manual/en/purchase-receipt)
- Over-receipt is controlled by a configurable allowance percentage in Buying Settings; quantities beyond the allowance are blocked — [ERPNext Purchase Receipt](https://docs.frappe.io/erpnext/user/manual/en/purchase-receipt)
- A purchase return is created from the submitted receipt, with the rejected warehouse as the source of the returned quantity — [ERPNext Purchase Receipt](https://docs.frappe.io/erpnext/user/manual/en/purchase-receipt)
- The receipt carries the supplier's own delivery note/dispatch reference so warehouse and finance can match the physical delivery — [ERPNext Purchase Receipt](https://docs.frappe.io/erpnext/user/manual/en/purchase-receipt)
- "Ordered Qty" in ERPNext is defined as quantity on a purchase order not yet received through a purchase receipt or purchase invoice (it is the open/pending quantity, not the original order quantity) — [ERPNext Projected Quantity](https://docs.frappe.io/erpnext/user/manual/en/projected-quantity)
- Stock ledger entries in ERPNext are produced by Purchase Receipt, Delivery Note, Stock Entry, Stock Reconciliation, and by Sales/Purchase Invoice only when "Update Stock" is ticked (a bill can double as the receipt) — [ERPNext Stock Ledger](https://docs.frappe.io/erpnext/user/manual/en/stock-ledger)
- Odoo three-way matching compares the purchase order, the receipt and the vendor bill and shows a "Should Be Paid" field on the bill; it works when bill control policy is "received quantities". With a partial receipt, the draft bill includes only received products — [Odoo Bill control policies](https://www.odoo.com/documentation/17.0/applications/inventory_and_mrp/purchase/manage_deals/control_bills.html)
- Third-party Odoo walkthroughs describe an exception status when a bill covers more than was received, and a manual "force status" override; this is not in Odoo's own docs — [Cybrosys 3-way matching](https://www.cybrosys.com/odoo/odoo-books/v17/purchase/3way-matching)

### Inferences
- Suggested tables (all with tenant_id, client-generated UUID, created_at/by, and a device-side idempotency key for offline sync):
  - `supplier` (name, phone, GSTIN, state code, registration type: regular/composition/unregistered, payment terms, default lead days).
  - `purchase_order` + `purchase_order_line` (item, ordered_qty, order unit, conversion factor to base unit, agreed rate, GST rate, expected date).
  - `goods_receipt` (GRN) + `goods_receipt_line` (po_line_id nullable, item, received_qty, accepted_qty, damaged_qty, free_qty, batch/expiry, MRP, rate). Short and excess are not stored on the GRN; they are derived versus the PO line.
  - `purchase_bill` + `purchase_bill_line` (grn_line_id / po_line_id nullable, billed_qty, rate, discount, taxable value, CGST/SGST/IGST/cess, HSN).
  - `purchase_return` / debit note + lines (pointing at grn_line or bill_line, reason: damaged/expired/short/rate difference).
- Store on each line only what that document asserts. Derive per PO line: received = sum(grn accepted + damaged); pending = max(ordered - received - short_closed, 0); excess = max(received - ordered, 0); billed = sum(bill_line qty). Cache these on the PO line only as a projection that can be rebuilt from child rows.
- "Short" needs an explicit decision, because pending and short look identical arithmetically. Add `short_closed_qty` (a line-level "close short" action) so a PO line can be closed with less than ordered. Status is then derivable: draft -> sent -> partly received (0 < received < ordered and not closed) -> received (received >= ordered) -> closed (all lines received or short-closed, and billed); cancelled only if nothing was received.
- Three-way match for a small shop reduces to per-line flags computed on the bill: qty billed > qty accepted (do not pay in full), bill rate > PO rate beyond a tolerance, GST rate/HSN differs from item master. Show as a warning, never a hard block; kirana owners frequently receive goods with the bill and no PO.
- Support the short path as first class: a single "purchase entry" screen that creates GRN + bill together (equivalent to ERPNext's invoice with Update Stock). PO is optional; GRN without PO and bill without GRN must both be legal states.
- Damaged quantity should post to the ledger as a receipt into a non-sellable bucket (condition = damaged), not be dropped, so that the debit note to the supplier has stock to return and the audit trail balances.
- Corrections to a posted GRN or bill should be reversal movements plus a new document version, never an in-place edit of ledger rows.
- Can be deferred: PO approval workflow, blanket/contract orders, landed cost allocation, multi-warehouse transfers.

### Gaps
- No authoritative source was found for a standard status vocabulary; the status list above is a synthesis of ERPNext/Odoo behaviour and the brief, not a quoted standard.
- SAP Business One and Zoho Inventory documentation were not fetched (tool budget); their chains are believed to be the same shape but are unverified here.
- ERPNext's full status list for receipts (Completed, Return Issued, Cancelled) and PO billed-percentage logic were not described on the fetched page.

## 2. One product from several suppliers: supplier-item table, per-supplier quantities, scorecards, splitting demand

### Takeaway
ERPs model supplier-specific terms as a separate price/terms row keyed by item + supplier (+ unit, + validity dates) rather than columns on the item. Scorecard metrics have well-known formulas, but purchase price variance has several competing definitions, so the app must pick one and label it.

### Cited Findings
- ERPNext Item Price on a buying price list has a Supplier field (price specific to one supplier), a UOM (a price applies to a specific unit), a Packing Unit (quantity bought per unit, non-integer allowed), Lead Time in days (different vendors can have different prices based on lead time), Valid From / Valid Upto dates, and an optional Batch — [ERPNext Item Price](https://docs.frappe.io/erpnext/user/manual/en/item-price)
- Fill rate = fulfilled quantity / requested quantity x 100; sources distinguish quantity fill rate from order fill rate (orders completed in full) — [Tacto procurement glossary: fill rate](https://www.tacto.ai/en/procurement-glossary/fill-rate)
- On-time delivery = deliveries or PO lines received on or before the agreed due date / deliveries or PO lines due x 100; OTIF = lines both on time and in full / lines due — [SourceDay supplier scorecard](https://sourceday.com/blog/supplier-scorecard)
- Purchase price variance is defined inconsistently: (actual - contract price) / contract price; actual minus standard/agreed price; or original PO unit price versus final unit price times quantity — [SourceDay supplier performance metrics](https://sourceday.com/blog/supplier-performance-metrics/); [Vendorfi metrics library](https://vendorfi.pages.dev/blog/vendor-scorecard-metrics-library/)

### Inferences
- `supplier_item` (tenant_id, supplier_id, item_id, supplier_sku, supplier_item_name, purchase_unit, pack_size/conversion to base unit, min_order_qty, lead_time_days, last_rate, last_rate_date, last_grn_id, is_preferred, active). Unique on (tenant, supplier, item, purchase_unit). Auto-upsert it from every posted GRN/bill so the shopkeeper never maintains it by hand.
- Do not store per-supplier received totals as master data; they are a group-by over GRN lines joined to the GRN's supplier. Stock is fungible in a small shop, so on-hand should not be partitioned by supplier unless batches are in use (the batch row can carry supplier_id and grn_line_id for traceability and returns).
- Scorecard per supplier over a rolling 90 days, from documents already captured: fill rate = sum(accepted) / sum(ordered) on closed PO lines; on-time rate = lines fully received on or before expected date / lines due; price variance = (bill rate - PO rate) / PO rate, plus rate trend versus the previous purchase of the same item; damage rate = damaged / received; average actual lead days = receipt date - PO sent date (better input to reorder maths than the typed lead time).
- Splitting one demand: keep demand ("need 100 bags cement") in a reorder suggestion/requisition row and let it fan out into several PO lines on different POs, each holding `demand_id`. Covered = open + received PO line qty against that demand. One demand to many PO lines is enough; no many-to-many table needed at first.
- Default supplier rule that is explainable to a shop owner: preferred flag, else lowest last landed rate among suppliers who delivered recently, with lead time shown.

### Gaps
- ERPNext's "Item Supplier" child table (supplier part number) was not documented on the fetched page; unverified here.
- No source found with scorecard benchmarks suitable for Indian kirana/hardware wholesalers; thresholds must be set by the product team.

## 3. Stock ledger design: movements, on-hand/reserved/incoming/available, negative stock, units, batches/FEFO, costing

### Takeaway
The proven shape is one immutable movement row per item per source document line, with running balances cached in a per-item (per-location) summary row; "available" and "projected" are computed from on-hand, reserved and on-order. Weighted average cost is the simplest method that is correct for a small shop; each outgoing movement must snapshot the unit cost at posting time.

### Cited Findings
- ERPNext projected quantity = actual + planned + requested + ordered - reserved (minus production/subcontract reservations). Actual = physical stock in a warehouse; ordered = on PO, not yet received; reserved = on sales order, not yet delivered, increasing on sales order submit and decreasing on delivery note or sales invoice submit — [ERPNext Projected Quantity](https://docs.frappe.io/erpnext/user/manual/en/projected-quantity)
- The ERPNext stock ledger shows per entry the incoming rate (matches the source document rate), valuation rate (per the chosen valuation method), balance quantity and balance value (= valuation rate x balance qty), and a voucher link to the originating document — [ERPNext Stock Ledger](https://docs.frappe.io/erpnext/user/manual/en/stock-ledger)
- Odoo AVCO: on receipt, inventory value = previous value + incoming value and unit cost = inventory value / quantity on hand; deliveries leave at the current average cost regardless of purchase price. Worked example: receive 8 @ 10 (value 80), receive 4 @ 16 (value 144, cost 12), deliver 10 (value 24, 2 left @ 12), receive 2 @ 6 (value 36, cost 9) — [Odoo inventory valuation configuration](https://www.odoo.com/documentation/17.0/applications/inventory_and_mrp/inventory/product_management/inventory_valuation/inventory_valuation_config.html)
- Odoo FIFO, same sequence: delivering 10 removes 8 @ 10 + 2 @ 16 = 112, leaving 2 @ 16 = 32; then receiving 2 @ 6 gives value 44 — [Odoo inventory valuation configuration](https://www.odoo.com/documentation/17.0/applications/inventory_and_mrp/inventory/product_management/inventory_valuation/inventory_valuation_config.html)
- Odoo standard price: cost is set manually and valuation ignores the PO price; Odoo warns that changing costing method materially affects valuation and recommends consulting an accountant — [Odoo inventory valuation configuration](https://www.odoo.com/documentation/17.0/applications/inventory_and_mrp/inventory/product_management/inventory_valuation/inventory_valuation_config.html)
- ERPNext converts purchase unit to stock unit with a conversion factor on the receipt line (example: 10 boxes of 20 = 200 Nos) — [ERPNext Purchase Receipt](https://docs.frappe.io/erpnext/user/manual/en/purchase-receipt)
- ERPNext batches: every stock transaction of a batch item must carry a batch number; batch pick lists are filtered by item, warehouse, expiry date versus posting date, and actual quantity; from v15 negative stock is disallowed for batch/serial items even if enabled globally; batch tracking cannot be switched after an item has transactions — [ERPNext Batch](https://docs.frappe.io/erpnext/user/manual/en/batch)

### Inferences
- Movement row (append-only): id (UUID from device), tenant_id, item_id, location_id (default single), batch_id nullable, kind (purchase_receipt, purchase_return, sale, sale_return, adjustment_count, damage, expiry_writeoff, transfer_in/out, opening, pack_break, free_goods_in), qty_base signed in the item's base unit, entered_qty + entered_unit + conversion_factor (as typed, for display and audit), unit_cost (inbound: rate per base unit; outbound: cost snapshot), source_doc_type, source_doc_id, source_line_id, reverses_movement_id nullable, occurred_at (business time on device), recorded_at (server time), user/device. A unique constraint on (tenant, source_doc_type, source_line_id, kind, reverses_movement_id) makes sync retries idempotent.
- Keep four numbers per item (per location) and never mix them: on_hand = sum(movements); reserved = sum(open reservations); incoming = sum(pending PO line qty); available = on_hand - reserved; projected = on_hand + incoming - reserved (ERPNext's formula minus manufacturing terms). Only on_hand comes from the ledger; reserved and incoming come from their own documents, so cancelling a PO or order never needs a ledger entry.
- A `stock_balance` projection row (tenant, item, location[, batch]) with on_hand, reserved, avg_cost, stock_value, last_movement_seq gives fast reads and a lock target; it must be rebuildable by replaying the ledger, and a nightly check should compare the two.
- Negative stock: for an offline-first kirana app a hard block is the wrong default, because purchases are often entered after the sale and phones sync late. Recommended: allow negative on_hand for non-batch items with a visible "stock below zero, purchase entry missing?" flag and a per-tenant strict switch; always block for batch/expiry-tracked items (mirrors ERPNext v15). When negative, the sale's cost snapshot uses the last known average/last purchase rate and is marked provisional.
- Units: one base unit per item (the smallest sold: piece, or kg/litre with 3 decimals); an `item_unit` table (item, unit name, factor_to_base, barcode, is_purchase_default, is_sale_default, sale price per unit). Store ledger quantities in base units as numeric, not float. Loose sale from a bag (50 kg bag sold by kg) needs no pack-break movement when the bag is just a unit of the same item; a pack-break movement pair is only needed when case and piece are distinct items with separate barcodes and MRP.
- Batches: optional per item (`track_batch`, `track_expiry`). `batch` (item, batch_no, mfg_date, expiry_date, mrp, supplier_id, grn_line_id). FEFO = when a sale line of a batch-tracked item has no batch chosen, allocate from batches with on_hand > 0 ordered by expiry date (nulls last), then receipt date; exclude expired batches from sale and surface them in a near-expiry report (30/60/90 days). Medical shops need batch on the invoice; kirana can defer batches entirely. Using MRP as a pseudo-batch is a cheap intermediate step for FMCG.
- Costing: weighted (moving) average per item as default. Inbound: new_avg = (on_hand x avg + qty x rate) / (on_hand + qty) when on_hand > 0, else rate. Outbound: movement.unit_cost = current avg, and the sale line stores cost_amount so profit reports never recompute history. FIFO requires cost layers (remaining qty per receipt) and layer consumption rows; defer it. Batch-tracked items get near-FIFO if cost is kept per batch.
- Backdated entries (common offline) break running averages. Simplest rule: cost in server sequence order, keep occurred_at for reports, do not recost history; offer an explicit "recalculate cost from date" job later.
- GST and cost: unit_cost should exclude GST when the shop claims ITC, and include GST for composition/unregistered shops and for lines where ITC is blocked; store `itc_eligible` on the bill line and derive cost accordingly.

### Gaps
- No fetched ERPNext page states that stock ledger entries are immutable or how cancellation is represented; append-only-with-reversal is a design recommendation consistent with the app's existing ledger, not a quoted fact.
- No authoritative PostgreSQL-specific reference for ledger schema was found.
- Indian accounting standard rules on valuation method (AS 2 / Ind AS 2) were not verified in this session.

## 4. Stock cover, reorder point, suggested order quantity, dead/slow stock, ageing

### Takeaway
Cover is on-hand divided by a recent average sales rate; reorder point is lead-time demand plus safety stock. Cut-offs for slow and dead stock vary by source (60 to 180 days up to 12 months), so they should be per-trade settings rather than constants.

### Cited Findings
- Weeks of supply = on-hand inventory / average weekly sales, both in units (800 units at 100 a week = 8 weeks) — [Racklify weeks of supply](https://racklify.com/encyclopedia/weeks-of-supply-definition-and-how-to-calculate-it/)
- Average daily sales = units sold in a period / days in the period; days on hand = on-hand quantity / average daily sales. The value-based variant, days inventory outstanding = average inventory / cost of goods sold x days — [Shopify days inventory outstanding](https://www.shopify.com.au/retail/days-inventory-outstanding); [EazyStock DIO](https://www.eazystock.com/blog/an-introduction-to-days-inventory-outstanding-dio/)
- Reorder point = average daily usage x lead time in days + safety stock — [Netstock reorder point formula](https://www.netstock.com/blog/reorder-point-formula/); [Shopify safety stock vs reorder point](https://www.shopify.com/retail/safety-stock-vs-reorder-point)
- Systems differ on what is compared with the reorder point: some use available (on-hand minus allocations), many use on-hand + on-order - allocations — [Cleverence reorder point guide](https://www.cleverence.com/articles/for-business/how-to-calculate-safety-stock-and-reorder-point-4827/)
- Safety stock is a buffer for variation in demand or lead time; one reference cautions that no universal formula exists and the common statistical one can do damage if misapplied — [Wikipedia: Safety stock](https://www.wikipedia.org/wiki/Buffer_stock); [IBM: safety stock](https://www.ibm.com/topics/safety-stock)
- Common ageing buckets: 0-30, 31-60, 61-90, 90+ days (or adding 91-180 and 180+); perishables use narrower buckets; age is measured from a chosen reference such as receipt, last movement or manufacture — [Shopify inventory aging report](https://www.shopify.com/blog/inventory-aging-report); [Racklify aged inventory](https://racklify.com/encyclopedia/how-to-calculate-aged-inventory-metrics-reports-and-benchmarks/)
- Dead stock cut-offs disagree: one source treats no sales in twelve months as dead and six months as slow-moving; Shopify says an item is typically not dead until 180 days and that 60 to 90 days average age is ideal — [Beancount retailer guide](https://beancount.io/blog/2026/10/09/inventory-turnover-ratio-days-sales-inventory-dead-stock-retailer-guide); [Shopify inventory aging report](https://www.shopify.com/blog/inventory-aging-report)

### Inferences
- Formulas to implement (base units):
  - ADS = net units sold in last N days / days the item was in stock in that window (exclude stock-out days, otherwise fast sellers that ran out look slow). N = 30 default; 7 for perishables; 90 for hardware/building material.
  - Days of cover = available / ADS; weeks = days / 7; months = days / 30. Show "no sales" rather than infinity when ADS = 0.
  - Reorder point = ADS x lead_days + safety, with safety = ADS x safety_days (a days-based buffer such as 3 to 7 days; statistical safety stock is over-engineering for this segment).
  - Suggested order qty = max(0, ADS x (lead_days + target_cover_days) + safety - (on_hand + incoming - reserved)), rounded up to supplier pack size and minimum order quantity from `supplier_item`.
  - Trigger when (on_hand + incoming - reserved) <= reorder point, so an item already on order is not suggested twice.
- Seasonality: cheapest workable method is a blended rate = max(ADS last 30 days, ADS of the same window last year x growth factor), plus a tenant festival calendar (Diwali, wedding season, monsoon for paint/cement) applying a multiplier. Defer real forecasting.
- New items (under about 14 days of history): no computed ADS; use a manual min/max level or copy the rate of a sibling item in the category; flag as "learning".
- Ageing under weighted average has no cost layers, so compute age on a FIFO assumption for quantity only: walk receipts newest to oldest until on-hand is covered and bucket those quantities by receipt date. This needs only the ledger.
- Slow = no sale in 60 days or cover above about 90 days with stock > 0; dead = no sale in 180 days with stock > 0; near-expiry is a separate, more urgent list for food and medicine. Thresholds should be per-trade defaults and editable.
- Report stock value at cost by ageing bucket (bucket qty x current average cost); "money stuck" is the figure an owner acts on.

### Gaps
- The ASCM/APICS Dictionary definitions of available-to-promise, safety stock and weeks of supply could not be retrieved; formulas come from vendor and industry sites, which agree with each other.
- No source specific to Indian kirana demand patterns or recommended safety days was found.

## 5. Reserved stock: reservation rows, expiry and release, concurrency in PostgreSQL

### Takeaway
Reservations should be their own rows linked to an order line, not ledger movements; available = on-hand minus open reservations. In PostgreSQL the check and the write must happen in one transaction under a row lock (or an atomic conditional update) on a per-item balance row.

### Cited Findings
- ERPNext (v15+) creates Stock Reservation Entries against sales order items (or a pick list), with a user-chosen warehouse and quantity; unreserving cancels the entries, individually or in bulk — [ERPNext Stock Reservation](https://docs.frappe.io/erpnext/user/manual/en/stock-reservation)
- ERPNext can auto-reserve for a sales order when the linked purchase receipt is submitted (sales order -> material request -> purchase order -> purchase receipt) — [ERPNext Stock Reservation](https://docs.frappe.io/erpnext/user/manual/en/stock-reservation)
- Reserved quantity rises when a sales order is submitted and falls when a delivery note or sales invoice is submitted — [ERPNext Projected Quantity](https://docs.frappe.io/erpnext/user/manual/en/projected-quantity)
- Overselling is a read-then-write race; a plain SELECT takes no lock under PostgreSQL MVCC, so lock, check and update must be in one explicit transaction, typically `SELECT ... FOR UPDATE` on the inventory row — [Pessimistic vs optimistic locking in PostgreSQL](https://samowolabi.substack.com/p/optimistic-vs-pessimistic-locking); [dev.to: SELECT FOR UPDATE](https://dev.to/jacktt/understanding-the-select-for-update-sql-statement-900)
- A guarded atomic update (`UPDATE ... SET quantity = quantity - 1 WHERE sku = ... AND quantity > 0`) lets the database reject a decrement that would go negative — [HackerNoon: last item problem](https://hackernoon.com/mysql-race-conditions-fixing-the-last-item-problem)
- An optimistic alternative uses PostgreSQL's hidden `xmin` column as a version check so the update fails if another transaction changed the row — [ITNEXT: preventing overselling with xmin](https://itnext.io/concurrency-control-in-postgresql-preventing-overselling-with-xmin-6fd58ecdf77b)
- Reservation-table designs compute available as on-hand minus active reservations under the lock, put an expiry on each reservation so held stock is released, and note that one hot row can bottleneck very high-throughput SKUs — [TechInterview: inventory reservation low-level design](https://www.techinterview.org/post/3233469923/lld-inventory-reservation/?format=md)

### Inferences
- `stock_reservation` (id, tenant_id, item_id, location_id, batch_id nullable, qty_base, source_type: sale_order/challan/quotation hold, source_line_id, status: active/fulfilled/released/expired, expires_at nullable, created_by, released_reason, fulfilled_movement_id). Rows are never deleted; status changes are the audit trail.
- Lifecycle: order confirmed -> active reservation (partial allowed: reserve min(requested, available), remainder is back-order or promised against incoming). Delivery/invoice -> in the same transaction post the sale movement and mark the reservation fulfilled for the delivered qty (split the row if partial). Order cancelled or line reduced -> released. Expiry job -> expired, with a notice to the owner rather than silent release for B2B orders; short auto-expiry (hours) only for parked counter bills.
- Reserved must not be a ledger movement kind: reserving does not change physical stock, and mixing it in makes on-hand unprovable against a physical count.
- Concurrency recipe: one `stock_balance` row per (tenant, item, location) holding on_hand and reserved. Every posting transaction does `SELECT ... FOR UPDATE` on the balance rows it touches in a deterministic order (sorted by item_id) to avoid deadlocks, inserts ledger/reservation rows, then updates the balance. READ COMMITTED is sufficient with the row lock. CHECK constraints (`reserved >= 0`, and in strict mode `on_hand - reserved >= 0`) are a backstop. Contention is negligible at shop scale (two tills).
- Offline tills cannot take a server lock. Rule: a counter sale is a fact that already happened, so the server always accepts it on sync (possibly driving available negative and raising a conflict notice against an existing reservation); a reservation made offline is provisional until the server confirms it. Sales always win, reservations are confirmed server-side.
- Promising against incoming stock: let a reservation row point at a PO line (`against_po_line_id`) and convert it to an on-hand reservation when the GRN posts (the same idea as ERPNext's auto-reserve on purchase receipt). Deferrable.
- The repo's commit "sale orders with promised stock" suggests a promise concept already exists; reconcile the reservation table with it rather than adding a parallel one.

### Gaps
- ERPNext's page does not list reservation entry fields, statuses, behaviour on delivery, or batch-level reservation.
- PostgreSQL concurrency sources were blogs/tutorials, not the PostgreSQL manual; validate with a concurrent test in the app's own stack.
- No source on how long Indian trade counters customarily hold stock against an advance.

## 6. Goods tracking: expected dates, transporter/LR/vehicle, e-way bill, reminders, overdue POs

### Takeaway
An e-way bill is required when consignment value (including tax) exceeds Rs 50,000 for inter-state movement, but intra-state thresholds differ by state (several are Rs 1,00,000), so the threshold must be configuration. The app only needs to record e-way bill and transport references on the inbound shipment, not generate them.

### Cited Findings
- Standard threshold is Rs 50,000 for inter-state movement; intra-state limits are set by each state. Invoice value includes all taxes but excludes exempt goods billed together — [ClearTax e-way bill rules](https://cleartax.in/s/eway-bill-gst-rules-compliance)
- Reported intra-state thresholds: Rs 1,00,000 in Bihar, Delhi, Jharkhand, Madhya Pradesh (with exceptions), Maharashtra, Punjab, Tamil Nadu and Rajasthan (Rs 2,00,000 within city); Rs 50,000 in Andhra Pradesh, Chhattisgarh, Goa, Gujarat, Haryana, Himachal Pradesh, Karnataka, Kerala, Odisha, Telangana, Uttar Pradesh, Uttarakhand, West Bengal and others; several states restrict the requirement to specific goods — [ClearTax e-way bill rules](https://cleartax.in/s/eway-bill-gst-rules-compliance)
- The registered supplier (consignor) generates the bill before movement; the transporter generates it if neither party has; for purchases from an unregistered supplier the registered recipient is responsible as if they were the supplier — [ClearTax e-way bill rules](https://cleartax.in/s/eway-bill-gst-rules-compliance)
- Part A holds recipient GSTIN, delivery PIN code, invoice/challan number and date, goods value, HSN code, transport document number and reason; Part B holds the vehicle number (road) or transporter ID and transport document details (rail/air/ship). Validity starts when Part B is first entered — [ClearTax e-way bill rules](https://cleartax.in/s/eway-bill-gst-rules-compliance)
- Validity: 1 day for up to 200 km and 1 more day per additional 200 km or part for regular cargo (20 km steps for over-dimensional cargo); extensions capped at 360 days from generation — [ClearTax e-way bill rules](https://cleartax.in/s/eway-bill-gst-rules-compliance); another secondary source in search results still quoted an older 100 km per day slab — [Tally e-way bill guide](https://tallysolutions.com/accounting/the-ultimate-guide-to-e-way-bill-everything-you-need-to-know/)
- Part B is not required when the distance between consignor/consignee and the transporter is under 50 km within the same state — [ClearTax e-way bill rules](https://cleartax.in/s/eway-bill-gst-rules-compliance); one source warns the broad "under 50 km" shortcut is narrower in the current rule text — [InvoiceDataExtraction: India e-way bill system](https://invoicedataextraction.com/blog/india-e-way-bill-system)
- From 1 January 2025 an e-way bill can only be generated for a document dated within the previous 180 days — [ClearTax e-way bill rules](https://cleartax.in/s/eway-bill-gst-rules-compliance)
- Penalty for moving goods without a valid e-way bill: Rs 10,000 or the tax sought to be evaded, whichever is higher, plus possible detention and seizure — [ClearTax e-way bill rules](https://cleartax.in/s/eway-bill-gst-rules-compliance)
- Transporters without GST registration enrol for a 15-digit transporter ID (TRANSIN); the transport document number can be a goods receipt, railway receipt, airway bill or bill of lading number — [ClearTax e-way bill rules](https://cleartax.in/s/eway-bill-gst-rules-compliance)

### Inferences
- Add an optional `inbound_shipment` (or columns on the GRN/PO when one PO = one dispatch): po_id, supplier_invoice_no and date, dispatch_date, expected_date, transporter_name, transporter_id, lr_no (lorry receipt / bilty) and date, vehicle_no, eway_bill_no (12 digits), eway_valid_until, freight_amount, freight_paid_by, status (dispatched/in transit/arrived/received), LR photo. One PO can have several shipments (part dispatches), each becoming one GRN.
- E-way hint: when an inbound bill value (with tax) exceeds the tenant's configured threshold (default 50,000; a 1,00,000 preset for the states listed, editable) and no e-way bill number is recorded, show a soft warning. Do not block: exemptions and state rules vary, and the supplier normally generates it.
- For purchases from unregistered suppliers above the threshold, show a stronger prompt, since responsibility shifts to the registered buyer.
- Overdue = PO line pending > 0 and expected_date < today. Log date revisions (`po_followup`: date, channel call/WhatsApp, note, new promised date); "promised date slipped N times" is itself a supplier score input.
- Reminder schedule: day before expected date (confirm dispatch), on the expected date (arrival check), then every 2 days overdue until received or short-closed; plus an e-way validity expiry warning for goods in transit. Derive reminders from dates in the existing morning-reminder job; only a "snoozed until" field is needed.
- The same transport fields belong on outward delivery challans (building material dealers sending a truck above threshold); e-way bill API integration through a GSP can be deferred.

### Gaps
- The official NIC e-way bill FAQ could not be fetched (HTTP 403) and Rule 138 text was not read directly; the 200 km validity slab and state thresholds come from ClearTax and conflict with at least one older secondary source. Verify against CBIC before showing them to users.
- The recipient's accept/reject window (commonly described as 72 hours) and blocking of e-way generation for return non-filers were not confirmed by a fetched source.

## 7. User-defined categories: table vs free text, hierarchy, rename/merge, per-trade defaults

### Takeaway
No source was fetched specifically for this question within the tool budget; the content below is design reasoning only.

### Cited Findings
- Odoo attaches valuation settings to the product category, and different categories can use different settings, which is precedent for categories carrying defaults — [Odoo inventory valuation configuration](https://www.odoo.com/documentation/17.0/applications/inventory_and_mrp/inventory/product_management/inventory_valuation/inventory_valuation_config.html)

### Inferences
- Use a `category` table (id, tenant_id, name, parent_id nullable, sort_order, is_active, template_key nullable, default_gst_rate, default_hsn, default_unit, default track_batch/expiry, merged_into_id nullable) and `item.category_id`. Free text makes rename a mass update, breaks on spelling and Hindi/English variants, and cannot hold defaults.
- Keep entry as easy as free text: type-ahead that creates the row on the fly, with case- and whitespace-insensitive uniqueness per (tenant, parent, normalised name).
- Hierarchy: limit to two levels (category, sub-category) with a plain parent_id. That covers kirana (Grocery > Pulses), hardware (Plumbing > CPVC fittings), paint (Emulsion > Interior), medical. Deeper trees cost phone UI for little value; a recursive CTE handles roll-ups if depth grows later.
- Rename = update one row; documents reference the id, so history stays consistent.
- Merge = repoint items to the target, set `merged_into_id` on the source and deactivate it, so offline devices holding the old id can still sync and be redirected. Never hard-delete a category an unsynced device may reference.
- Per-trade defaults: ship seed templates keyed by trade and copy them into tenant rows at signup with `template_key`, so template improvements can be offered later without overwriting user edits. Brand/company is a separate attribute from category (matters for medical and paint).
- Put reorder and ageing defaults (cover days, slow-stock threshold, expiry tracking) on the category; that is where the table pays for itself.

### Gaps
- No documentation was fetched for ERPNext Item Group, Zoho categories or any Indian billing app's category model; nothing cited supports the two-level recommendation.

## 8. India-specific: GST on purchases (ITC, HSN, GSTIN), bill photos, schemes/free goods, MRP changes

### Takeaway
ITC depends on conditions observable in purchase data (valid tax invoice with supplier GSTIN, goods actually received, invoice visible in GSTR-2B, supplier paid within 180 days), so the purchase bill model should capture exactly those fields. Free goods and MRP revisions each need explicit representation rather than being folded into price.

### Cited Findings
- ITC conditions under section 16(2) are cumulative: a valid tax invoice or debit note from a registered supplier, actual receipt of the goods or services, tax paid to the government by the supplier, and the recipient's GSTR-3B filed — [Tally: Section 16 ITC eligibility](https://tallysolutions.com/gst/section-16-cgst-act-itc-eligibility/)
- ITC should be claimed only when the invoice appears in GSTR-2B, which is fed by the supplier's GSTR-1 filing — [Tally: Section 16 ITC eligibility](https://tallysolutions.com/gst/section-16-cgst-act-itc-eligibility/)
- The full invoice value including GST must be paid to the supplier within 180 days of the invoice date; otherwise ITC claimed must be reversed and can be re-claimed after payment — [Tally: Section 16 ITC eligibility](https://tallysolutions.com/gst/section-16-cgst-act-itc-eligibility/)
- Time limit to claim ITC: 30 November of the following financial year or the annual return filing date, whichever is earlier — [Tally: Section 16 ITC eligibility](https://tallysolutions.com/gst/section-16-cgst-act-itc-eligibility/)
- CBIC Circular 92/11/2019-GST treats "buy one get one free" as two or more supplies for a single price, not a free supply; section 17(5)(h) blocking does not apply and ITC need not be reversed. Free samples and gifts without consideration fall under 17(5)(h) and ITC is blocked/reversed unless the transaction is a Schedule I supply — [CBIC Circular 92/11/2019-GST](https://gstcouncil.gov.in/sites/default/files/2024-06/circular-cgst-92.pdf); [Masters India: GST on free samples and promotion schemes](https://www.mastersindia.co/gst/gst-on-free-samples-and-other-sales-promotion-schemes/)
- A TaxGuru article reports that a 57th GST Council meeting (8 October 2026) proposed removing the ITC restriction on free samples under section 17(5), not operative as of 20 October 2026; unverified against any official Council publication — [TaxGuru: 57th GST Council free samples ITC](https://taxguru.in/goods-and-service-tax/57th-gst-council-free-samples-itc-section-17-5-eligibility-practical-impact.html)
- After the September 2025 GST rate changes, a Department of Consumer Affairs notification of 9 September 2025 under the Legal Metrology (Packaged Commodities) Rules, 2011 allowed manufacturers, packers and importers to declare a revised MRP on unsold stock by stamping, sticker or online printing, with the original MRP still visible and the change at least matching the tax change; stickering was optional and the permission ran to 31 December 2025 or stock exhaustion — [S.S. Rana: LMPC compliance after GST rate revisions](https://ssrana.in/articles/government-relaxes-lmpc-compliance-after-gst-rate-revisions/); [Business Today, 9 Sep 2025](https://www.businesstoday.in/latest/economy/story/govt-allows-use-of-old-mrps-till-dec-but-firms-must-pass-on-gst-cuts-493267-2025-09-09)
- E-way bill Part A requires the HSN code and recipient GSTIN, tying purchase-line HSN capture to goods movement as well as returns — [ClearTax e-way bill rules](https://cleartax.in/s/eway-bill-gst-rules-compliance)

### Inferences
- Purchase bill header: supplier_id, supplier GSTIN snapshot, supplier invoice number and date (unique per tenant + supplier + financial year, to stop duplicate entry), place of supply/state code (drives IGST vs CGST+SGST), bill type (tax invoice / bill of supply from composition dealer / unregistered / import), reverse-charge flag, round-off, freight and other charges, payment due date, paid amount and last payment date (for the 180-day check), `gstr2b_status` (unknown/matched/missing/mismatch; manual tick first, automation later), `itc_claim_period`.
- Line fields: HSN, GST rate, taxable value, CGST/SGST/IGST/cess amounts stored as numbers (not recomputed), `itc_eligible` with reason, MRP, batch/expiry, scheme discount, free_qty.
- Derived ITC alerts that follow from the cited rules: bill about 150 days old with unpaid balance (approaching the 180-day reversal); bill not matched in GSTR-2B at month close; claim deadline approaching 30 November for prior-year bills; supplier GSTIN missing or bill not a tax invoice (no ITC).
- Bill photos: an `attachment` table (tenant, owner_type, owner_id, storage key, content hash, page_no, captured_at, uploaded_at) with uploads queued offline. Allow a bill to exist as "photo only, entry pending" so the owner can snap now and type later; link the photo to both GRN and bill. The hash prevents duplicate uploads on retry. OCR can be deferred.
- Schemes/free goods on purchase: record free_qty separately on GRN and bill lines (10+1). The ledger receives billed + free; cost is spread over all units, so average cost = taxable amount / (billed + free), making scheme margin visible. Keeping free_qty separate keeps supplier fill rate and GST reports (on billed value) correct. Other scheme forms map to: line discount (cash/quantity slab), bill-level discount, supplier credit note document (later claim), zero-rate line (free different item).
- Free goods given out by the shop (samples/gifts) should be a distinct movement kind so ITC reversal can be reported if the accountant requires it; a BOGO sale is a normal sale of two units at a combined price.
- MRP: store MRP on the batch or in an `item_mrp` history row (item, mrp, effective_from, source grn_line) rather than only on the item, because the same SKU is routinely on the shelf at two MRPs; sale lines snapshot MRP and selling price. On receipt, if MRP differs from the last one, prompt "new MRP, update selling price?". GST rate changes need an effective-dated `item_tax_rate` (item or HSN, rate, effective_from) so old bills reprint correctly, as the September 2025 revision showed.
- Composition-scheme and unregistered tenants cannot claim ITC: make the ITC layer switchable per tenant, with GST folded into cost.

### Gaps
- Sections 16 and 17(5) and Rule 37 were read only through secondary commentary, and secondary sources conflict on some details (for example interest on reversal); check statutory text before automating ITC computations.
- HSN digit requirements by turnover and tax-invoice mandatory particulars under Rule 46 were not confirmed by a fetched source.
- Whether the Legal Metrology revised-MRP relaxation was extended to 31 March 2026 is unconfirmed, and both dates have now passed; the current rule for re-stickering MRP was not established.
- Drug-specific requirements for medical shops (batch and expiry on invoices, Schedule H/H1 registers, DPCO ceiling prices) were not researched.
- GST record-retention period for purchase bill photos was not verified.
