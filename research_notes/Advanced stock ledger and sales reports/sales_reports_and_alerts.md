# Sales-order tracking, sales analytics and low-stock reminders for small Indian shops and traders (2026)

Research date: 10 Nov 2026. Source quality note: vendor help docs (Tally, Zoho, Vyapar, Marg) are reliable for "how the product behaves"; most formula and threshold sources are vendor blogs that agree with each other but are not standards; India-specific quantified evidence on stockouts is weak (flagged where used).

## 1. Sale orders: booking, pending / partly delivered, backorders, order-to-bill, reserved vs available stock

### Takeaway
The proven model (Tally, Zoho) is: a sale order does not move physical stock but creates a "committed/reserved" quantity; Available = On hand - Committed; an order stays open with a due quantity until fully billed/delivered or manually pre-closed; reorder logic must use net available (stock + incoming purchase orders - pending sale orders), not stock on hand.

### Cited Findings
- Zoho defines Available for Sale as "the remaining uncommitted quantity (Stock on Hand - Committed Stock)". Committed stock = quantity on a sales order not yet invoiced (accounting view) or not yet shipped (physical view). — [Zoho Inventory KB: physical vs accounting stock](https://www.zoho.com/inventory/kb/items/stock-tracking-mode.html); [Zoho item details](https://www.zoho.com/us/inventory/help/items/item-details.md)
- Zoho keeps two stock views: Accounting stock moves on invoices and bills; Physical stock moves on purchase receives and shipments. Example: invoice 5 of 20 → accounting stock 15, physical stock still 20 until shipped. — [Zoho Inventory KB](https://www.zoho.com/inventory/kb/items/stock-tracking-mode.html)
- Zoho Books defines committed stock as a sales order or delivery challan not yet invoiced. — [Zoho Books KB: committed stock](https://zstatic.zohostatic.com/books/kb/items/committed-stock.md)
- Zoho backorder = a purchase order raised from a sales order when items are out of stock or committed elsewhere; the sales order goes ON HOLD (no packages/invoices can be raised) and returns to Confirmed once the purchase is billed; bulk backorder across several sales orders is supported. — [Zoho backorders help](https://www.zoho.com/au/inventory/help/backorder/backorders.html)
- User complaint (community, not official): with 80 on hand and a confirmed order for 100, Zoho showed Stock on Hand 80 / Committed 100, and the 20-unit shortfall was not visible in the item list or API. Lesson: show the shortfall explicitly. — [Zoho community thread](https://help.zoho.com/portal/en/community/topic/inventory-back-order-reporting-management-broken-or-fatally-flawed)
- Another Zoho community thread complains that on-hand shown while entering a sales order does not net off committed stock. — [Zoho community](https://help.zoho.com/portal/en/community/topic/inventory-on-hand-when-entering-sales-order-does-not-net-off-committed-stock)
- TallyPrime: Sales Order Outstandings report tracks pending orders by stock group, stock item, party group, ledger or all orders; a "Sales Orders (Due Only)" view lists only open orders with due quantities. — [TallyPrime sales order help](https://help.tallysolutions.com/tally-prime/sales-process/sales-order-tally/); [Sales order outstandings](https://help.tallysolutions.com/sales-order-outstandings/)
- TallyPrime: an order closes fully once delivery completes; otherwise it is partially closed and the balance stays in outstandings. Orders can be pre-closed (partly or wholly) from the voucher or from the outstanding report when the customer no longer needs the remaining goods. — [TallyPrime sales order help](https://help.tallysolutions.com/tally-prime/sales-process/sales-order-tally/); [Pre-close sales order](https://help.tallysolutions.com/tally/pre-close-sales-order/)
- TallyPrime Reorder Status report computes "Nett Available" from stock available plus pending purchase orders and pending sales orders, and flags an item when Nett Available falls below the reorder level. (The help page does not spell out the arithmetic.) — [TallyPrime reorder status help](https://help.tallysolutions.com/tally-prime/inventory/reorder-stock-items-reorder-status-and-reorder-quantity/)

### Inferences
- Implementable stock quantities per item (derived from the Zoho/Tally definitions above):
  - On hand = physical quantity in the shop.
  - Reserved (committed) = sum of (ordered qty - delivered/billed qty - pre-closed qty) over open sale orders.
  - Available to sell = On hand - Reserved (can go negative = shortfall/backorder quantity; display as "Short by N").
  - Incoming = sum of open purchase-order quantities not yet received.
  - Net available (for reorder) = On hand + Incoming - Reserved.
- Order line status can be derived, not stored: Pending (delivered = 0), Partly delivered (0 < delivered < ordered), Completed (delivered >= ordered), Closed short (pre-closed with reason), Overdue (due date < today and balance > 0).
- Order-to-bill conversion should carry order line references into the bill so the balance reduces automatically; allow partial conversion and several bills per order (Tally behaviour).
- Useful order KPIs a small trader can read: number and value of pending orders; orders due today / overdue; fill rate = qty delivered / qty ordered; order-to-bill conversion % = orders fully billed / orders booked; lost value from pre-closed quantities (with reason: out of stock, customer cancelled, price).
- A "soft reserve" is safer for kirana-type shops: warn at billing when a walk-in sale would eat into reserved stock rather than hard-blocking it.
- Avoid Zoho's hard ON HOLD lock for small shops; a simple "waiting for stock" tag with a one-tap "add to supplier order list" achieves the same outcome.

### Gaps
- No source found on how widely small Indian retailers (as opposed to wholesalers/distributors) actually use sale orders; likely mostly wholesale, made-to-order and phone/WhatsApp orders. Not verified.
- Vyapar and Marg sale-order behaviour (whether they reserve stock) was not checked in this pass.
- Tally's exact Nett Available arithmetic and whether it filters sales orders by due date is not documented on the page read.

## 2. Sales analysis: dimensions, fast/slow movers, ABC / FSN / XYZ, dead stock and ageing, sell-through, turnover, days of cover, GMROI, item-wise profit

### Takeaway
All the standard metrics reduce to a handful of fields a billing app already has (qty sold, sale value, cost, stock on hand, last sale date, received qty). Published thresholds are rules of thumb that vary by source, so thresholds should be defaults per trade/category that the app can tune, and shopkeepers should see plain labels (fast / slow / not selling) rather than the acronyms.

### Cited Findings
Formulas
- Inventory turnover = COGS / Average inventory; COGS = Beginning inventory + Purchases - Ending inventory; Average inventory = (Beginning + Ending) / 2. — [Shopify inventory formulas](https://www.shopify.com/blog/inventory-formulas)
- Days sales of inventory (DSI) = (Inventory / COGS) x 365; also written as (Average inventory cost / COGS) x days in period, or approximated as 365 / turnover. — [Shopify inventory formulas](https://www.shopify.com/blog/inventory-formulas); [Cleverence retail inventory metrics](https://www.cleverence.com/amp/articles/for-business/inventory-metrics-for-retail-4827/)
- GMROI = Gross margin / Average inventory cost (x 100 if shown as %). — [Shopify inventory formulas](https://www.shopify.com/blog/inventory-formulas); [SPS Commerce GMROI](https://www.spscommerce.com/community/articles/what-is-gross-margin-return-on-inventory-investment-gmroi)
- Sell-through rate = Units sold / Units received (or on hand at period start) x 100, typically measured over 30 days. — [Shopify inventory formulas](https://www.shopify.com/blog/inventory-formulas); [Cleverence retail inventory metrics](https://www.cleverence.com/amp/articles/for-business/inventory-metrics-for-retail-4827/)
- Stock-to-sales ratio = inventory cost / sales. — [Shopify inventory formulas](https://www.shopify.com/blog/inventory-formulas)
- Inventory holding cost % = (storage + labour + opportunity cost + depreciation) / inventory value x 100; guidance that holding cost "shouldn't exceed 20% to 30%" of annual inventory value. — [Shopify inventory formulas](https://www.shopify.com/blog/inventory-formulas)

Benchmarks (weak; treat as indicative)
- One 2026 guide gives a grocery/CPG GMROI range of about 1.2-2.0; a calculator page says "above 2.0 is generally healthy". These conflict in tone and neither is India-specific. — [beancount.io GMROI guide](https://beancount.io/blog/2026/07/13/gmroi-gross-margin-return-on-inventory-investment-guide); [calcbee GMROI](https://calcbee.pages.dev/calculators/financial/investing/gmroi)
- General retail: most retailers look for about 80% sell-through by the time markdowns begin (not grocery-specific). — [Lightspeed inventory KPIs](https://www.lightspeedhq.com/blog/5-useful-kpis-track-success-inventory/)
- SPS Commerce explicitly says its grocery GMROI example numbers are not real benchmarks. — [SPS Commerce GMROI](https://www.spscommerce.com/community/articles/what-is-gross-margin-return-on-inventory-investment-gmroi)

Classification
- ABC ranks items by annual consumption value (unit cost x annual usage / units sold x cost). A items: roughly 10-20% of SKUs driving 70-80% of value; common cumulative-value cut 80 / 15 / 5; C items about half of SKUs. — [beancount.io XYZ/FSN/VED guide](https://beancount.io/blog/2026/10/29/xyz-fsn-ved-analysis-inventory-classification-safety-stock-guide); [EazyStock ABC](https://www.eazystock.com/blog/how-to-use-abc-analysis-for-inventory-management/)
- XYZ uses coefficient of variation (CV = standard deviation / mean of periodic demand): X = CV below 0.5 (common cutoff), Z = CV above 1.0 (suggested start), Y in between; thresholds should be tuned to own data. — [beancount.io XYZ/FSN/VED guide](https://beancount.io/blog/2026/10/29/xyz-fsn-ved-analysis-inventory-classification-safety-stock-guide)
- FSN classifies by movement speed, independent of value and variability; turnover ratio = annual issues / average on-hand quantity (or use days of cover). Fast = turnover of 3 or more (typically under ~20% of SKUs); Non-moving = zero movement across the whole review period; slow is in between (no numeric cutoff given). — [beancount.io XYZ/FSN/VED guide](https://beancount.io/blog/2026/10/29/xyz-fsn-ved-analysis-inventory-classification-safety-stock-guide); [Cleverence FSN](https://www.cleverence.com/amp/articles/for-business/fsn-analysis-of-inventory-control-7482/)
- ABC x XYZ policy matrix (qualitative): AX tight control, lean stock, automated replenishment, frequent review; AY seasonal planning with moderate buffers; AZ individual attention / order on demand; BX standard reorder point; CX simple bulk ordering, infrequent review; CY order to cover the season; CZ order on demand or drop the SKU. — [beancount.io XYZ/FSN/VED guide](https://beancount.io/blog/2026/10/29/xyz-fsn-ved-analysis-inventory-classification-safety-stock-guide)

Dead stock and ageing
- Common ageing buckets: 0-30, 31-60, 61-90, 90+ days; some extend to 91-180 and 180+ (or 181-365, 365+); finer bands for fast-moving retail: 0-7, 8-14, 15-30, 31-60, 60+. — [Shopify inventory aging report](https://www.shopify.com/blog/inventory-aging-report); [Cleverence stock aging analysis](https://www.cleverence.com/articles/for-business/stock-aging-analysis-5829/); [Busy inventory aging report](https://busy.in/inventory-guide/inventory-aging-report-aged-stock-analysis/)
- Dead-stock cutoff varies by source: 180 days (Shopify; Finale "180+ days: likely deadstock"), 90 days for fashion/fast retail, 12+ months of zero movement in other definitions. Sources agree the cutoff must depend on category; measure days since last sale. — [Shopify inventory aging report (IE)](https://www.shopify.com/ie/blog/inventory-aging-report); [Cleverence aging stock](https://www.cleverence.com/amp/articles/for-business/aging-stock-4728/)

Indian vendor practice
- Vyapar has a Stock Summary (quantity and value per item), Stock Detail (ins and outs per item), and a dedicated Item-wise Profit & Loss report showing most profitable and best-selling items. — [Vyapar stock guide](https://vyaparapp.in/guides/how-to-manage-stock-inventory-in-vyapar); [Vyapar P&L guide](https://api1.vyaparapp.in/guides/how-to-check-profit-and-loss-report-in-vyapar)
- Marg ERP has a Stock Analysis screen and near-expiry / expired reports, plus the ability to build a return list of near-expiry items for the distributor. — [Marg stock analysis](https://care.margcompusoft.com/margerp/stock-analysis/186267/1/how-to-view-stock-analysis-in-marg-erp-software); [Marg near expiry report](https://care.margcompusoft.com/margerp/inventory-reports/30305/1/how-to-view-near-expiry-report-in-marg-software)

### Inferences
- Minimum data model for all of the above: per sale line (item, qty, net sale value, cost at time of sale, bill timestamp, customer, salesperson/user), per item (category, brand, supplier, stock on hand, last sale date, last purchase date, received qty per batch).
- Practical per-item formulas for a small shop:
  - Average daily sales (ADS) = units sold in last N days / N. Use N = 30 by default; use days-in-stock rather than calendar days if stockout days are recorded, otherwise ADS is understated after a stockout.
  - Days of cover = Available stock / ADS (show "no sales" when ADS = 0).
  - Item profit = sum(qty x (net selling price - cost)); margin % = profit / net sales. Cost should be the cost captured on the sale line (weighted average or batch cost), exclusive of GST for registered shops.
  - Stock turnover (period) = cost of goods sold in period / average stock value; with only current stock known, approximate with current stock value.
  - GMROI = gross profit in last 12 months / average stock value at cost. Plain reading: "for every Rs 1 kept in this item, you earned Rs X".
  - Sell-through (useful for seasonal/festival lots and fashion) = units sold from the lot / units received in the lot.
  - Stock age = today - date of oldest unsold batch (FIFO); if batches are not tracked, fall back to days since last sale and days since last purchase.
- Suggested default classes (tunable; built from the cited ranges, not from a single standard):
  - ABC by last-90-day sales value or profit: A = top 80% cumulative, B = next 15%, C = last 5%.
  - Movement: Fast = sold on most days / days of cover under ~15; Slow = sold in the period but days of cover above ~60; Not selling = no sale in 60-90 days (grocery/FMCG), 90-180 days (general merchandise, hardware, furniture); Dead = no sale in 180+ days.
  - XYZ only internally (CV on weekly sales: <0.5 steady, 0.5-1.0 variable, >1.0 erratic) to decide how much safety stock to hold and whether to trust the forecast; do not expose to the shopkeeper.
- What a small shop can realistically use: top sellers, not-selling list with money stuck, item profit, days of cover, and one "money stuck in slow stock" figure. Turnover, GMROI and ABC-XYZ are better as behind-the-scenes drivers of suggestions and for a paid "advanced" report tab aimed at wholesalers.
- Sales breakdown dimensions worth supporting with the same query: category, item, brand, customer, salesperson (bill creator), hour of day, weekday, month, and festival period vs normal period comparison.

### Gaps
- No authoritative India-specific benchmarks found for kirana stock turnover, days of inventory, or GMROI. The only quantified grocery GMROI range (1.2-2.0) is from a single non-authoritative guide.
- No numeric cutoff for "slow" in FSN was found in the sources; the defaults above are inferences.
- Time-of-day and salesperson analysis best practice was not separately sourced; treated as standard POS reporting.

## 3. Remaining stock and reorder: reorder point, min/max, EOQ, seasonality, suggested quantity, lead time

### Takeaway
Reorder point = average daily sales x lead time + safety stock is the consensus formula; the "max minus average" safety stock is the simplest version that works with sparse data. Tally's shortfall / minimum-order-quantity rule is a ready-made model for suggested order quantity. Classical EOQ fits poorly for small Indian shops where suppliers visit on a fixed cycle; a days-of-cover target is more practical.

### Cited Findings
- Reorder point = (average daily sales x lead time in days) + safety stock; the lead-time part is simply the stock expected to sell while waiting for delivery. — [Katana reorder point formula](https://katanamrp.com/reorder-point-formula/); [Qogita reorder point](https://www.qogita.com/blog/reorder-point/)
- Simple safety stock (max-average method) = (max daily sales x max lead time) - (average daily sales x average lead time); easy to explain and usable with sparse data, but it overshoots when there are outliers. — [Shopify safety stock](https://www.shopify.com/au/blog/safety-stock); [inFlow safety stock calculation](https://inflowinventory.com/blog/safety-stock-calculation)
- Worked example from a retailer guide: average 20 units/day, lead time 10 days, max 30 units/day, max lead time 15 days → lead-time demand 200, safety stock 250, reorder point 450. — [Cleverence reorder point with safety stock](https://www.cleverence.com/amp/articles/for-business/how-to-calculate-reorder-point-with-safety-stock-5829/)
- EOQ answers "how much to order"; reorder point answers "when to order"; EOQ assumes stable demand and constant costs. — [Cleverence inventory model formulas](https://www.cleverence.com/amp/articles/for-business/inventory-model-formulas-5827/)
- TallyPrime simple reorder: per item you set a Reorder Quantity (minimum stock to keep) and a Minimum Order Quantity. Advanced reorder: both can be tied to past consumption over a period (days / weeks / months / years) with a Higher/Lower criterion versus the fixed figure. Levels can be set for a stock group or category as well as per item. — [TallyPrime reorder help](https://help.tallysolutions.com/tally-prime/inventory/reorder-stock-items-reorder-status-and-reorder-quantity/)
- TallyPrime order suggestion: Shortfall = Reorder level - Nett Available (when positive). Order to be placed = Shortfall if Shortfall > Minimum Order Quantity, else Minimum Order Quantity. Report has an F8 "Reorder Only" filter. — [TallyPrime reorder help](https://help.tallysolutions.com/tally-prime/inventory/reorder-stock-items-reorder-status-and-reorder-quantity/)
- Vyapar: a minimum quantity per item; restock reminders are based on low-stock alerts and past sales; stock updates on every sale, return and purchase. — [Vyapar low stock alerts](https://vyaparapp.in/use-cases/low-stock-alerts)
- Replenishment cycles in India: a Bengaluru store reported weekly distributor replenishment; a rural Andhra Pradesh owner had to visit the wholesale dealer because companies do not visit regularly. — [Citizen Matters: FMCG distribution](https://citizenmatters.in/fmcg-distribution-system-bangalore/)
- Vendor claims (not independent): a retailer stocks only 650-1,000 SKUs due to capital and shelf limits, and cutting the procurement cycle from 10 days to 3 lets the same capital carry about 3x more SKUs (Bizom); traditional distribution about seven days vs next-day replenishment from B2B platforms (Jumbotail). — [Bizom kirana sales strategies](https://bizom.com/blog/strategies-to-increase-kirana-sales/); [ITLN on Jumbotail](https://www.itln.in/e-commerce/how-jumbotail-is-reimagining-supply-chain-execution-for-india-kirana-1359268)
- Festival seasonality: companies generally load festive stock, packs and promotions into retail around 15 August; in the first half of October 2022 stocking at mom-and-pop outlets rose 26% on average; Diwali-week 2022 consumer goods sales were up 10.6% year on year (Bizom data). — [Money9 festive shelf space](https://www.money9.com/news/exclusive/festival-season-pushes-consumer-companies-to-book-retail-shelf-space-72574.html); [Business Standard, Oct 2022](https://business-standard.com/article/companies/festivities-cause-fmcg-sales-pick-up-in-the-first-two-weeks-of-october-122101801301_1.html); [BQ Prime Diwali 2022](https://www.bqprime.com/amp/business/diwali-splurge-also-bares-lingering-pain-for-consumption-in-india)
- 2025 festive season: CAIT survey put festive trade at Rs 5.4 trillion in goods, about 25% above 2024, with 72% of traders reporting higher sales and rural/semi-urban areas near 28% of sales; an FMCG forecast projected 9-11% festive demand growth with selective consumers. Survey/estimate based. — [Retail Insight Network on CAIT survey](https://www.retail-insight-network.com/newsletters/india-retail-sector-cait-survey); [Outlook Business](https://www.outlookbusiness.com/amp/story/corporate/fmcg-demand-set-to-rise-911-this-festive-season-but-consumers-stay-selective)

### Inferences
- Recommended implementable set (per item, recomputed nightly):
  - ADS = units sold in last 30 in-stock days / 30 (fallback 7-day ADS for new or fast items; take max(ADS30, ADS7) for fast movers to react to spikes).
  - Lead time (LT) = average of (goods received date - order date) over the last 3-5 purchases from that supplier; default 2 days (local wholesaler), 7 days (distributor on a weekly beat) when no history. Track max LT too.
  - Safety stock = (max daily sales x max LT) - (ADS x avg LT); cap at a sensible multiple (for example no more than 1x lead-time demand) to blunt the outlier problem noted in the sources; or simpler: safety days = 2-3 days of ADS for fast items, 0 for slow.
  - Reorder point (ROP) = ADS x LT + safety stock. Equivalent in days: reorder when days of cover <= LT + safety days.
  - Min level = safety stock; Max level = ROP + order-cycle quantity = ADS x (LT + review period) + safety stock, where review period = days between supplier visits.
  - Suggested order qty = max(Max level - Net available, supplier minimum order qty), rounded up to case/pack size (Tally's shortfall-vs-MOQ rule generalised).
  - Stockout date estimate = today + Available / ADS.
- EOQ: the textbook formula is EOQ = sqrt(2 x annual demand x cost per order / annual holding cost per unit). This formula is from general knowledge and was not confirmed by a fetched source in this pass; verify before quoting. For kirana-type shops the ordering cost is close to zero (salesman visits anyway) and order timing is fixed by the beat, so EOQ adds little; "order up to X days of cover" is the practical equivalent. EOQ may be worth offering only to wholesalers who pay freight per order.
- Auto-suggest the levels: most shopkeepers will not type a reorder level per item (Vyapar and Tally both require manual entry). Computing ROP from sales history and letting the user override it is a differentiator.
- Festival handling: store a seasonal multiplier per category = (sales in the same festival window last year / sales in a normal window last year); apply it to ADS for a pre-festival window (start prompting 3-4 weeks ahead, matching the trade's mid-August loading for the Sept-Nov season). With under a year of data, let the user choose "stock up for Diwali / Holi / Eid / Raksha Bandhan / wedding season / monsoon" with a default uplift they can edit. The cited 26% stocking rise (Oct 2022) is a reasonable sanity anchor, not a rule.
- Supplier lead time tracking needs only two dates per purchase (ordered on, received on) and gives a supplier reliability view: average LT, worst LT, short-supply % (received qty / ordered qty).

### Gaps
- EOQ formula not confirmed against a fetched source (see above).
- No India study found quantifying typical kirana supplier lead times or their variability; only anecdotes and vendor claims.
- No category-level festival uplift percentages (for example sweets, dry fruits, oil, gifting packs) found; only aggregate figures.
- Statistical safety stock (z x sigma x sqrt(LT)) and service-level targets were not sourced in this pass; the beancount guide gives only qualitative buffers by XYZ class.

## 4. Reminders before stock runs out: triggers, channels, alert fatigue, expiry alerts

### Takeaway
Existing Indian apps trigger only on a manually set minimum quantity, shown in-app. The better trigger is forward-looking (days of cover vs lead time), prioritised by sales/profit importance, and bundled into one daily digest with a short "order today" list; WhatsApp utility messages cost roughly Rs 0.11-0.16 each in India in 2026 and are now charged even inside the service window.

### Cited Findings
- Vyapar: alert fires when quantity reaches the per-item minimum; a dialogue pops up during a sale when the item being added is at or below minimum; a dashboard Low Stock widget lists such items; a Low Stock Report (Reports > Inventory Reports) can be filtered by category and exported to Excel/PDF. The use-case page does not name any WhatsApp/SMS/push channel for the alert. — [Vyapar: set a low stock alert](https://vyaparapp.in/guides/how-to-set-a-low-stock-alert-in-vyapar); [Vyapar low stock alerts](https://vyaparapp.in/use-cases/low-stock-alerts)
- Vyapar's marketing claims for low-stock alerts (unsourced, no methodology): 95% in-stock rate, 30% less dead stock, Rs 50K/month cash saved from reduced over-ordering. Treat as marketing. — [Vyapar low stock alerts](https://vyaparapp.in/use-cases/low-stock-alerts)
- TallyPrime: no push alert in the core flow; the Reorder Status report with "Reorder Only" filter is the mechanism, and it accounts for pending orders. — [TallyPrime reorder help](https://help.tallysolutions.com/tally-prime/inventory/reorder-stock-items-reorder-status-and-reorder-quantity/); [Tally stock alerts guide](https://tallysolutions.com/business-guides/tallyprime-stock-alerts-for-store-managers/)
- Marg ERP: Near Expiry Stock report by date range (Stocks > Near Expiry Stock; also Daily Reports > Inventory Reports > Near Expiry/Expired), an expired-item alert during billing, batch-wise tracking, and a return list of near-expiry/expired items for the distributor. — [Marg near expiry report](https://care.margcompusoft.com/margerp/inventory-reports/30305/1/how-to-view-near-expiry-report-in-marg-software); [Marg expired alert while billing](https://care.margcompusoft.com/margerp/batch/181918/1/if-item-expired-alert-appear-while-billing-then-how-to-resolve-it-in-marg-software); [Marg stock analysis](https://care.margcompusoft.com/margerp/stock-analysis/186267/1/how-to-view-stock-analysis-in-marg-erp-software)
- WhatsApp Business Platform, India 2026: utility messages roughly Rs 0.11-0.16 each (sources quote Rs 0.115 and Rs 0.145); marketing roughly Rs 0.78-0.88. From 1 Oct 2026 utility templates are charged whether or not a customer service window is open (they were free inside the 24-hour window from July 2025). Volume discounts exist for utility and authentication only. Quotes differ on whether GST is included. — [baat.ai WhatsApp API pricing India](https://baat.ai/blog/whatsapp-api-pricing-india); [AiSensy pricing update Oct 2026](https://m.aisensy.com/blog/whatsapp-pricing-update-october-2026/); [Robylon WhatsApp pricing India](https://www.robylon.ai/blog/whatsapp-business-api-pricing-india)
- Alert fatigue (vendor-sourced, no linked study): apps using digests reportedly see 35% higher engagement and 28% lower opt-out than apps sending individual alerts; apps with full preference controls reportedly see 43% lower opt-out. Recommended controls: categories, per-category channel, frequency (instant vs daily summary), and frequency caps to stop bursts. — [Courier: reduce notification fatigue](https://www.courier.com/blog/how-to-reduce-notification-fatigue-7-proven-product-strategies-for-saas)
- Braze informal staff survey (explicitly not statistically significant): 25% opted out of push because they received too many. — [Braze: why users opt out of push](https://www.braze.com/resources/articles/opt-out-of-push-notifications-why-users-do-it)
- Reuters Institute work on news alerts: 79% of respondents receive no news alerts in an average week; The Times (London) caps itself at four alerts a day. — [NewscastStudio summary, June 2025](https://www.newscaststudio.com/2025/06/23/study-finds-majority-of-mobile-users-avoid-news-alerts-due-to-overload/)
- Indian users are comfortable with WhatsApp voice notes and voice-to-text and dislike typing. — [The Hard Copy: observations from a tier-2 town](https://thehardcopy.co/observations-from-a-tier-2-town/)

### Inferences
- Trigger set (in priority order), each producing at most one line per item per day:
  1. Out of stock and was selling: stock <= 0 and ADS > 0 (highest priority; show estimated sales lost per day = ADS x selling price).
  2. Will run out before new stock can arrive: days of cover <= supplier lead time (+ safety days).
  3. Below reorder point / below user-set minimum (the Vyapar/Tally-style trigger, kept for user-set levels).
  4. Fast seller about to run out: item in top-20 by sales or A class and days of cover <= 3, or sudden spike (ADS7 > 1.5 x ADS30) that pulls forward the stockout date.
  5. Reserved exceeds available: open sale orders cannot be met (shortfall quantity and affected customers).
  6. Festival pre-stock prompt: N weeks before a festival for categories with a seasonal uplift.
  7. Expiry: batch expiring within X days and expected sales before expiry (ADS x days left) < batch quantity, i.e. "will not sell out in time". Default windows by trade: dairy/bakery 2-3 days, packaged food 30 days, medicines 60-90 days (windows are suggested defaults, not sourced).
  8. Not selling: no sale in 60/90/180 days with money stuck = qty x cost (weekly, not daily).
- Suppression rules to avoid fatigue: do not alert on items with ADS = 0 (unless user set a minimum); ignore C-class slow items unless stock is zero; once alerted, stay silent until the state changes (ordered, stock received, or worsened to a higher priority); "snooze 3 days", "already ordered" and "stop tracking this item" actions; mark an item as "ordered" automatically when a purchase order exists (use net available, as Tally does).
- Channel plan: in-app badge and a single "Order today" screen for everything; one morning digest (push, and optionally WhatsApp) with the top 5 items and a count of the rest; instant push only for trigger 1 on an A-class item and trigger 5. A weekly digest for dead stock and expiry. Let the user pick time, channel and language.
- Cost sizing: one WhatsApp utility digest per day is about Rs 3.5-5 per shop per month at Rs 0.115-0.16 per message (30 messages), so a daily digest is affordable on a paid plan, whereas per-item WhatsApp alerts are not. SMS needs DLT template registration; DLT SMS pricing was not sourced.
- A WhatsApp digest that doubles as a ready-to-forward supplier order list (item, suggested qty) matches how shopkeepers already order from distributors and gives the alert an immediate action.

### Gaps
- No independent controlled study found comparing digest vs real-time alert opt-out; the 28% / 35% / 43% figures are vendor-cited without a linked study.
- No published threshold of "maximum alerts per day/week" for business apps found.
- SMS (DLT) per-message pricing in India not found in this pass.
- Whether Vyapar, myBillBook or Khatabook send low-stock alerts over WhatsApp/push was not confirmed.
- Expiry-window defaults by category are not sourced.

## 5. Dashboards and report design that non-accountant shopkeepers understand (plain language, colour, top-5 lists, Hindi/regional languages)

### Takeaway
Evidence is qualitative (field studies and case studies, not controlled tests): use everyday spoken vocabulary rather than formal Hindi, pair text with stable, large icons, keep positions fixed, favour voice and WhatsApp-style interactions, and expect many users to prefer Hinglish or English labels for business terms.

### Cited Findings
- Snapdeal's vernacular work found everyday Hindi differs from formal Hindi: few people say "बस्ता", most say "बैग". — [Snapdeal Vernacular (Medium / Bootcamp)](https://medium.com/design-bootcamp/snapdeal-vernacular-e33681e04f91)
- User research on emerging Indian users: some found the formal Hindi used in apps hard to understand, and English emerged as the most chosen language for digital interactions. — [CustomerThink: reading proficiency and digital product engagement](https://customerthink.com/impact-of-reading-proficiency-on-digital-product-engagement-get-to-know-your-emerging-indian-user/)
- Tier-2 field observation: users associate a function with the button's location on screen rather than its icon or caption, so avoid moving buttons; users like voice-to-text and WhatsApp voice notes, dislike typing, and often type regional languages in English script. — [The Hard Copy: observations from a tier-2 town](https://thehardcopy.co/observations-from-a-tier-2-town/)
- munshiG, a voice-enabled bookkeeping app for kirana stores, piloted with 39 stores in Udaipur: accent recognition was a challenge, and the same item has different vernacular names by city (onion = "kanda" in Mumbai, "pyaaz" in Ahmedabad). — [MicroSave: munshiG](https://www.microsave.net/2019/07/12/munshig-digital-assistant-for-grocery-stores/)
- Low-literacy design practice (Navana / Hello Ujjivan): image-based, text-light, voice-assisted, with large sign-like icons for each function. — [ThePrint: voice-based banking for low-literate Indians](https://theprint.in/ground-reports/voice-based-banking-for-low-literate-indians/2610584)
- Kirana digital adoption depends heavily on user confidence; "earn-while-you-learn" WhatsApp modules that teach an app in small steps are suggested. — [Policy Circle: kirana stores embracing digital retail tools](https://www.policycircle.org/opinion/kirana-stores-online-retail/)
- Vyapar exposes low stock as a dashboard widget rather than only a report, and offers category filter plus Excel/PDF export on the report. — [Vyapar: set a low stock alert](https://vyaparapp.in/guides/how-to-set-a-low-stock-alert-in-vyapar)

### Inferences
- Replace jargon with questions/plain labels (Hindi examples in everyday register; to be reviewed by native speakers per language):
  - Fast movers → "सबसे ज़्यादा बिकने वाला माल" / Top selling
  - Dead stock → "जो माल नहीं बिक रहा" + "इसमें फँसा पैसा ₹X" (money stuck)
  - Days of cover → "कितने दिन चलेगा" (e.g., "3 दिन का माल बचा है")
  - Reorder list → "आज मँगवाना है" (Order today)
  - Reserved stock → "ऑर्डर के लिए रखा माल"; Available → "बेचने के लिए बचा"
  - GMROI → "₹1 लगाने पर ₹X कमाई"
  - Item profit → "किस माल में कितना मुनाफ़ा"
- Keep business nouns many traders already use in English/Hinglish (stock, order, bill, GST, item, rate) rather than translating them into formal Hindi; offer language switch per user, and allow item names in the shop's own wording (regional synonyms).
- Dashboard structure: 3-4 cards at most above the fold: today's sale and profit, "Order today" (count + top 5), "Not selling" (money stuck), pending orders due. Each card = one number + one sentence + one action. Top-5 lists with "see all" instead of long tables.
- Traffic-light colour consistently tied to days of cover: red = out of stock or will run out before supply arrives, amber = below reorder point, green = fine, grey/blue = overstock or not selling. Always pair colour with icon and words (colour-blind users, sunlight on cheap screens).
- Compare with the shopkeeper's own past ("पिछले हफ़्ते से ₹2,300 ज़्यादा") rather than ratios or percentages; prefer rupees and days over ratios.
- Keep positions of cards and buttons fixed between releases (location memory finding).
- Offer a voice/WhatsApp readout of the daily digest and shareable report images/PDFs for WhatsApp.
- Hide ABC/XYZ/FSN labels; advanced users (wholesalers, accountants) can get them in an "Advanced" tab or export.

### Gaps
- No controlled usability data found on which chart types or colour schemes kirana owners read correctly; this needs the product's own field testing.
- No source found comparing comprehension of Hindi vs Hinglish vs regional-language report labels for shopkeepers specifically.
- Gujarati/Marathi/Tamil/Bengali term lists not researched.

## 6. Evidence on stockout and overstock cost for small retailers (India or comparable markets)

### Takeaway
Robust numbers are global: about 8% of items are out of stock at any time and roughly a third of shoppers facing a stockout buy at another store; India-specific kirana figures (up to 40% availability problems, 12% shrinkage) exist but are weakly sourced. Overstock cost is best expressed as holding cost of about 20-30% of inventory value per year and cash locked on the shelf.

### Cited Findings
- Corsten and Gruen (worldwide study, 71,000+ consumers in 29 countries): average out-of-stock level 8.3%; 72% of stockout causes arise at store level (ordering, forecasting, shelf replenishment). — [Corsten & Gruen chapter listing (UNH)](https://findscholars.unh.edu/display/publication365339); [Stock-Outs Cause Walkouts (HBR article copy)](https://es.scribd.com/document/282295387/Stock-Outs-Cause-Walkouts)
- Shopper responses to a stockout in that research: 31% switch stores, 26% switch brands, 19% substitute within the same brand, 15% delay the purchase, 9% do not buy at all. — [Corsten & Gruen chapter listing (UNH)](https://findscholars.unh.edu/display/publication365339)
- IHL Group (date not confirmed): grocery stores lose about $0.68 in sales per customer when a product or adequate substitute is unavailable; warehouse clubs $1.78. — [Retail TouchPoints on IHL study](https://retailtouchpoints.com/?p=193)
- 2024 US consumer survey (1,340 consumers, stated intentions): when items are out of stock 47% search online instead, 32% switch to a different brand. — [A Closer Look survey](https://a-closer-look.com/?p=1862)
- UK grocery 2026: an estimated GBP 2.1 billion of grocery sales a year are at risk from stock gaps, either lost or displaced to competitors. — [Retail Economics: The Availability Effect](https://mail.retaileconomics.co.uk/retail-insights/thought-leadership-reports/the-availability-effect-trust-margin-loyalty-grocery-2026)
- Commonly cited range for lost sales from out-of-stocks is 2-4% of sales (blog, no primary source named). — [Accelerated Analytics, Feb 2026](https://www.acceleratedanalytics.com/blog/2026/02/14/lost-revenue-not-reported/)
- India (weak source, no methodology): kirana stores are estimated to have availability problems of up to 40% at any time and shrinkage of more than 12%. — [IndiaRetailing](https://indiaretailing.com/2014/05/13/madagascar-retail-solutions-pvt-ltd)
- India: a Kiko Live survey of close to 50 kirana owners named delayed product availability among three key issues; 80% expressed a need for digitalisation to win back business from quick commerce. Small vendor-run sample. — [CXOToday](https://cxotoday.com/media-coverage/80-kirana-stores-express-need-for-digitalisation-win-back-business-from-zepto-blinkit/)
- India: several AI-led pilots are said to report significant stockout reductions for kiranas (no figures given). — [Policy Circle](https://www.policycircle.org/opinion/kirana-stores-online-retail/)
- Overstock: holding cost guidance of 20-30% of inventory value per year. — [Shopify inventory formulas](https://www.shopify.com/blog/inventory-formulas)
- Overstock, illustrative (not survey data): a kirana with Rs 5 lakh stock turning every 45 days frees over Rs 1.1 lakh by cutting to 30 days. — [commmerce.com: kirana dead stock and forecasting](https://commmerce.com/blog/how-indian-kirana-stores-cut-dead-stock-demand-forecasting/)
- Working capital context: an IIM Bangalore project report (2020) found trade credit is the most common funding source for grocery kiranas. ONDC's DigiDukaan pilot reports reduced working-capital lock-up without baseline or sample size. — [IIMB repository](https://repository.iimb.ac.in/handle/2074/19444?mode=full); [ONDC DigiDukaan](https://ondc.org/pages/digidukaan.html)
- Competitive pressure raising the cost of a stockout: quick commerce reported gaining about 1 percentage point of share per quarter in top metros at the expense of kiranas. — [HDFC Sky news](https://hdfcsky.com/news/quick-commerce-is-quietly-killing-indias-kirana-store-model-gaining-1percent-share-quarterly-in-top-me)

### Inferences
- In-app "cost of stockout" estimate a shop can understand: lost sale estimate = days out of stock x ADS x selling price (and x margin for lost profit). Using the Corsten-Gruen split, about 40% of stockout occasions (31% store switch + 9% no purchase) are a direct loss to the shop and the rest are partially recovered through substitution or delay; applying 0.4 as a conservative factor is defensible but it is a global supermarket figure, not kirana-specific.
- In-app "cost of overstock" estimate: money stuck = qty x cost for items beyond, say, 60 days of cover; annual carrying cost roughly 20-30% of that, or use the shop's own borrowing rate.
- The Rs 5 lakh / 45-to-30-day arithmetic checks out in principle (5,00,000 x 15/45 = about Rs 1.67 lakh of stock reduction; the source says "over Rs 1.1 lakh"), so quote it only as illustrative.
- Since 72% of stockout causes are store-level ordering/replenishment practices, reminders and suggested order quantities target the largest controllable cause.

### Gaps
- No rigorous, recent India study quantifying kirana out-of-stock rates or lost sales was found; the 40% availability figure is old (2014) and unsourced. NielsenIQ/Kantar panel data or Bizom reports may have this but were not located.
- The widely repeated "4% of sales lost to stockouts" figure could not be traced to a primary source in this pass.
- No India data found on dead-stock or expiry write-off rates for small grocers or on typical kirana inventory days.
- IHL's latest "inventory distortion" global figures were not retrieved.
