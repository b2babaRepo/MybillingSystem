# Competitors: stock management, orders, packaging units and stock/sales reporting in Indian billing apps (as of Nov 2026)

Method note: about 19 search/fetch calls. Several vendor pricing pages (Vyapar, Swipe) render client-side and returned no content, so plan/price facts for those come from third-party listings or search-result summaries of vendor pages and are marked accordingly. "Vendor claim" = taken from the vendor's own marketing/help page and not independently confirmed. "Search summary" = I saw the fact only in a search-result summary of the linked page, not in the fetched page itself; treat as lower confidence.

## 1. Stock ledger, item-wise history, stock summary/valuation, stock adjustment, stocktake

### Takeaway
Tally Prime is the reference for stock reporting depth (Stock Summary, Stock Query, Movement Analysis, Reorder Status, Item Cost Analysis, Ageing); Zoho matches it on valuation (FIFO cost-lot tracking) and adds stock counting on higher plans. The mobile-first apps (Vyapar, myBillBook, Khatabook, Swipe) offer a stock summary, low-stock report and basic item history, and are criticised for not scaling beyond a single shop.

### Cited Findings
- Tally Prime inventory reports named in the official help: Stock Summary (item-wise quantity, rate, value), Stock Group Summary, Stock Category Summary (cross-classification such as brand/size), Stock Query (full detail of one item: closing balance, cost and selling prices, valuation), Movement Analysis (inflow/outflow, used to spot fast and slow movers), Reorder Status (net available stock after pending purchase and sales orders), Item Cost Analysis (cost and profitability by stock group and item). — [Tally help: Inventory reports](https://help.tallysolutions.com/tally-prime/inventory-reports/inventory-reports-tally/)
- Tally's Movement Analysis only covers inventory transactions integrated with accounts (sales, purchases). (Search summary of Tally help.) — [Tally help: Inventory reports](https://help.tallysolutions.com/tally-prime/inventory-reports/inventory-reports-tally/)
- Zoho Inventory has a FIFO Cost Lot Tracking report split into "product in" and "product out" sections; asset value for FIFO items uses the earliest purchase cost of available stock. (Search summary of Zoho help.) — [Zoho Inventory: Inventory reports](https://www.zoho.com/in/inventory/help/reports/inventory-reports.md)
- Zoho Inventory India: stock counting (stocktake) is listed for Premium, Plus and Enterprise plans, not Free/Standard. — [Zoho Inventory India pricing](https://www.zoho.com/in/inventory/pricing/)
- Vyapar (vendor claim): customizable inventory reports, real-time monitoring of item movement and stock value; a Low Stock Report exportable to Excel or PDF. (Search summaries.) — [Vyapar inventory tracking](https://vyaparapp.in/free/inventory-management-software/inventory-tracking); [Vyapar low stock guide](https://api1.vyaparapp.in/guides/how-to-set-a-low-stock-alert-in-vyapar)
- Khatabook: described as tracking stock in/out with profit reports and a low-stock alert; one listing says it offers "detailed stock history with sale and purchase price with notes". These are aggregator/app-listing descriptions, not Khatabook documentation. (Search summaries.) — [unitQ Khatabook scorecard](https://unitq.com/unitq-scorecards/khatabook); [Capterra Khatabook](https://www.capterra.com/p/197475/KhataBook/)
- OkCredit's own llms.txt lists stock management among its features while describing the app as a free digital udhar ledger. No detail on reports. (Search summary.) — [OkCredit llms.txt](https://okcredit.in/llms.txt)
- Swipe: users can download current-inventory reports and bulk-update inventory quantities; its help site links a "warehouse inventory status" page and a "generate stock report" option. (Search summaries.) — [Techjockey Swipe](https://www.techjockey.com/detail/nextspeed-swipe); [Swipe llms.txt](https://getswipe.in/llms.txt)
- Competitor-authored review (ProfitBooks, a Vyapar rival; cites no user reviews): Vyapar reports (P&L, balance sheet, sales summaries) are "insufficient for advanced analysis", fine for one shop but not for comparison across locations. — [ProfitBooks Vyapar review](https://profitbooks.net/vyapar-review/)

### Inferences
- A per-item stock ledger (every in/out with running balance, voucher link) plus a stock summary with valuation is table stakes in the desktop tier (Tally, Busy, Marg) and is the least-documented area in mobile apps. A clean, mobile-readable item ledger is a plausible differentiator for Grocery Khata.
- Tally's "Reorder Status = stock on hand + pending purchase orders - pending sales orders" is the right model if orders are built: reorder logic should use net available stock, not just on-hand.

### Gaps
- I found no vendor page that documents "stock adjustment with reason codes" for any of Vyapar, myBillBook, Khatabook or Swipe. Not confirmed either way.
- Tally's Stock Item Vouchers (item ledger), Physical Stock voucher and Stock Journal exist in my background knowledge but were not on the page I fetched; unsourced here.
- Valuation method (FIFO vs weighted average vs last purchase) used by Vyapar, myBillBook, Swipe and Khatabook was not found.
- Marg and Busy stock-report lists were not retrieved from primary sources.

## 2. Purchase order, GRN, pending orders, sale order, delivery challan, order-to-invoice conversion, backorders

### Takeaway
Orders and challans exist in almost every product but are plan-gated in the mobile apps (e.g. Swipe puts delivery challan in Jet, not Pro). True backorder handling and order-aware reorder status were only confirmed for Zoho Inventory and Tally; a formal GRN step was not confirmed for any mobile-first app.

### Cited Findings
- Zoho Inventory India lists backordering, dropshipment and composite items on every plan including Free. — [Zoho Inventory India pricing](https://www.zoho.com/in/inventory/pricing/)
- Tally Prime Reorder Status report nets off pending purchase and sales orders, which implies order outstandings are tracked; tracking numbers can be attached to sales orders and purchase vouchers for cost tracking. — [Tally help: Inventory reports](https://help.tallysolutions.com/tally-prime/inventory-reports/inventory-reports-tally/)
- myBillBook (vendor claim): "raise purchase orders, check outstanding, and track every order" alongside supplier management. The official pricing page does not map purchase order, sale order or delivery challan to any plan. — [myBillBook inventory software page](https://mybillbook.in/s/best-inventory-management-software/); [myBillBook pricing](https://mybillbook.in/pricing)
- Swipe: Pro plan includes unlimited invoices, purchases and quotations (third-party listing); Jet adds e-way bills, delivery challan, Excel import/export and custom fields (Swipe's own llms.txt, via search summary). Sales orders appear in GetApp's feature list without detail. — [Techjockey Swipe](https://www.techjockey.com/detail/nextspeed-swipe); [Swipe llms.txt](https://getswipe.in/llms.txt); [GetApp Swipe](https://www.getapp.com/finance-accounting-software/a/swipe/)
- Gofrugal (vendor claim): rule-based reorder by item, category or outlet with purchase orders generated when stock crosses a threshold; reorder formulas can use min/max stock, sales and purchase history, purchase unit factor and sales order frequency; AI recommendations via a product called "The Eye". (Search summary.) — [Gofrugal procurement](https://www.gofrugal.com/retail/features/procurement-software.html); [Gofrugal purchase management](https://gofrugal.com/retail/features/purchase-management.html)

### Inferences
- For a kirana/wholesale target, the practical minimum is: purchase order -> convert to purchase bill (partial receipt allowed) and sale order -> challan -> invoice. A separate GRN document looks like an ERP-tier feature rather than something small-shop apps expose.
- Since Swipe gates the delivery challan behind its second paid tier, including challan and order conversion in a base plan would be a pricing advantage.

### Gaps
- Vyapar sale order / purchase order / delivery challan and their conversion flows: widely known to exist but I did not retrieve a source in this session; plan gating unknown.
- GRN (goods received note) as a distinct document: no source found for any competitor.
- Partial fulfilment / backorder behaviour in Vyapar, myBillBook, Swipe, Marg, Busy: not found.
- Khatabook and OkCredit: no evidence of any order documents.

## 3. Units, conversion, package count + weight, batch/expiry, serial, MRP, godowns, stock transfer

### Takeaway
Alternate/compound units are standard in Tally and plan-gated in Zoho (Premium and up); mobile apps advertise "unit conversion" without documenting dual-quantity tracking. Batch/expiry, serial and multi-godown are consistently the features pushed into upper tiers (Vyapar Platinum, myBillBook Pro, Swipe Rise/Biz, Zoho Premium).

### Cited Findings
- Tally Prime: alternate units let you transact in a second unit (e.g. sell in grams or boxes while stock is held in kg) without changing the primary unit; compound units combine two simple units (e.g. 1 dozen = 12 pcs). — [Tally help: Inventory reports](https://help.tallysolutions.com/tally-prime/inventory-reports/inventory-reports-tally/)
- Tally Prime batches carry manufacturing date, expiry date and days remaining to expiry; multi-godown tracking is documented in a May 2026 Tally guide. (Search summary.) — [Tally: multi-location inventory with batch and expiry](https://tallysolutions.com/business-guides/tallyprime-inventory-management-godown-batch-tracking/)
- Zoho Inventory India: batch tracking, serial number tracking and units-of-measure conversion are in Premium (Rs 2,299/org/month billed annually), Plus and Enterprise; locations allowed are Free 1, Standard 2, Premium 4, Plus 6, Enterprise 10. — [Zoho Inventory India pricing](https://www.zoho.com/in/inventory/pricing/)
- myBillBook: "Godowns (Unlimited)" is in Pro and Pro Max, not Plus. Batch-wise stock with expiry and manufacturing dates, FEFO suggestions and batch-level expiry reports are vendor claims on marketing pages; transfers between godowns "on applicable plans". — [myBillBook pricing](https://mybillbook.in/pricing); [myBillBook inventory software page](https://mybillbook.in/s/best-inventory-management-software/)
- Vyapar (vendor claim): unit conversion, multi-warehouse and inter-location transfer, batch-wise sales and purchase reports, expiry reminders. (Search summary.) — [Vyapar inventory tracking](https://vyaparapp.in/free/inventory-management-software/inventory-tracking); [Vyapar retail store inventory](https://vyaparapp.in/free/inventory-management-software/retail-store)
- Vyapar godown and stock transfer are reported as Platinum-only, with Gold excluding POS billing, godown and stock transfer, loyalty points and custom label printing (third-party comparison seen in search summary; exact page not fetched). — [itforsme Vyapar pricing](https://www.itforsme.in/pricing/vyapar-india); [Vyapar Platinum plan page](https://vyaparapp.in/platinum-plan)
- Swipe: Batches (price, expiry/manufacturing date, batch number per batch) are available on the Rise and E-Invoicing plans per a Swipe community answer; serial number/IMEI, variants and grouping are listed by review sites; multiple warehouses appear in the custom-priced Biz plan on a reseller page. (Search summaries.) — [Swipe community: batch and expiry plans](https://community.getswipe.in/t/which-plans-include-the-batch-and-expiry-feature/1450); [Software Advice Swipe](https://www.softwareadvice.com/accounting/swipe-profile); [Techjockey Swipe](https://www.techjockey.com/detail/nextspeed-swipe)
- Marg ERP: batch-wise stock, near-expiry tracking (FEFO), serial/IMEI and auto-reorder described as core strengths, aimed at pharmacies and FMCG distributors. Source is a rival product's comparison page. (Search summary.) — [Commmerce vs Marg](https://commmerce.com/compare/commmerce-vs-marg/)
- Busy: batch tracking, serial numbers, MRP-based pricing, stock ageing reports, variants, reorder levels and multi-warehouse stock transfers, "depending on plan"; setting up batch + variants + MRP needs careful initial setup. Source is a competitor (ProfitBooks). (Search summary.) — [ProfitBooks Busy comparison](https://profitbooks.net/busy-vs-profitbooks/)
- Gofrugal supermarket POS (vendor claim): integrated weighing scale to weigh loose items and bill by quantity. (Search summary.) — [Gofrugal grocery store software](https://cdn-origin.gofrugal.com/retail/supermarket-pos/grocery-store-software.html)
- Competitor-authored criticism: Vyapar batch tracking, expiry management and multi-warehouse transfers are "either absent or so basic" for businesses with 500+ SKUs across locations. — [ProfitBooks Vyapar review](https://profitbooks.net/vyapar-review/)

### Inferences
- No source showed any competitor tracking both package count and weight simultaneously for the same stock line (e.g. "12 bags AND 598.5 kg" where bags are not uniform). Tally's alternate unit is a fixed or per-transaction conversion, which is close but is desktop-only. This looks like an open niche for grain/sugar/oil wholesalers.
- Because every mobile competitor gates batch/expiry and godowns behind upper tiers, these are monetisation levers the market already accepts paying for.

### Gaps
- Exact behaviour of Vyapar and myBillBook secondary units (fixed conversion only? separate price per unit? loose sale from a pack?) was not found in sources.
- Swipe alternate-unit support: no source found.
- MRP handling (multiple MRPs per item, MRP-wise stock) for Vyapar, myBillBook, Swipe, Marg: not found. Marg is known for this in pharma/FMCG but I have no citation.
- Repacking / bulk-to-loose conversion in Gofrugal or others: not found.
- Khatabook / OkCredit: no evidence of units conversion, batches, serials or godowns.

## 4. Low-stock alerts, reorder level, notification channels, suggested purchase, expiry alerts

### Takeaway
Every product has a per-item minimum/reorder level; alerts are almost always in-app (pop-up at billing, a low-stock report, or a push notification). Only Gofrugal clearly auto-generates suggested purchase orders from rules; no source showed low-stock alerts delivered over WhatsApp or SMS.

### Cited Findings
- Vyapar: a pop-up appears during a sale when an item is at or below its minimum stock level, plus a Low Stock Report exportable to Excel/PDF; per-product reorder points and auto-reminders for items nearing expiry are vendor claims. (Search summaries.) — [Vyapar low stock guide](https://api1.vyaparapp.in/guides/how-to-set-a-low-stock-alert-in-vyapar); [Vyapar low stock alerts](https://vyaparapp.in/use-cases/low-stock-alerts)
- myBillBook: low-stock alert is toggled per item and a notification is sent when the threshold is reached. (Search summary.) — [myBillBook help: enable low-stock alerts](https://knowledge.mybillbook.in/articles/6353775-how-to-enable-low-stock-alerts-in-mybillbook)
- Tally Prime: reorder level and minimum order quantity per item; Reorder Status report shows shortfall and quantity to order, netting pending orders. — [Tally help: Inventory reports](https://help.tallysolutions.com/tally-prime/inventory-reports/inventory-reports-tally/); [Tally: stock alerts for store managers](https://tallysolutions.com/business-guides/tallyprime-stock-alerts-for-store-managers/)
- Tally Prime Stock Ageing Analysis can age by purchase, manufacture or expiry date with user-defined slabs and lists batches expired or about to expire; batch options appear only when batch processing is enabled in F11. (Search summary.) — [Tally help: Stock ageing analysis](https://help.tallysolutions.com/tally-prime/inventory-reports/stock-ageing-analysis-report-tally/)
- Zoho: item-specific reorder points with email and pop-up notification are documented on the Zoho POS page; Zoho Inventory documents the Reorder Level field but the email alert was not confirmed for Inventory in what I retrieved. (Search summary.) — [Zoho POS inventory management](https://www.zoho.com/en-in/pos/features/inventory-management.html)
- Gofrugal (vendor claim): automatic PO generation at threshold, with formulas based on min/max, sales and purchase history. (Search summary.) — [Gofrugal procurement](https://www.gofrugal.com/retail/features/procurement-software.html)
- Khatabook: low-stock alert mentioned in aggregator/G2 summaries only. (Search summary.) — [G2 Khatabook reviews](https://www.g2.com/products/khatabook/reviews)

### Inferences
- A daily WhatsApp/SMS digest ("5 items below reorder level, 3 batches expiring this month") with a one-tap draft purchase order per supplier appears to be unoccupied ground among the small-shop apps, and fits Grocery Khata's existing daily-reminder plumbing.
- Suggested order quantity based on recent sales velocity (days of cover) is only evidenced at Gofrugal's price point; a simple version would stand out at the low end.

### Gaps
- Whether any competitor sends low-stock alerts by WhatsApp, SMS or email (other than Zoho email): no source found; absence is not confirmed.
- Swipe low-stock alert mechanics and plan: not found.
- Expiry-alert lead-time settings (e.g. 30/60/90 days) in Vyapar, myBillBook, Marg: not found.

## 5. Sales reports: item-wise, category-wise, party-wise, profit per item, fast/slow movers, dead stock, ageing, ABC

### Takeaway
ABC classification and inventory ageing are confirmed only for Zoho (Books/Inventory) and ageing/movement analysis for Tally; Busy is reported to have stock ageing. For the mobile apps I found only general claims of item/batch-wise sales and profit reports, with no evidence of fast/slow-mover, dead-stock or ABC reports.

### Cited Findings
- Zoho Books (India help): ABC Classification report groups items into classes A/B/C by revenue with customisable percentage limits; it cannot be viewed in Zoho Books if the organisation has more than 1,000 items. Inventory Aging Summary groups items in configurable intervals with quantity and asset value per interval. (Search summary.) — [Zoho Books India: inventory reports](https://www.zoho.com/in/books/help/reports/inventory.md)
- Zoho Inventory: Batch Details report gives a stock summary of batch-tracked items over a period. (Search summary.) — [Zoho Inventory: Inventory reports](https://www.zoho.com/in/inventory/help/reports/inventory-reports.md)
- Tally Prime: Movement Analysis for fast/slow movers; Item Cost Analysis for cost and profitability by group and item; Stock Ageing Analysis with custom slabs. — [Tally help: Inventory reports](https://help.tallysolutions.com/tally-prime/inventory-reports/inventory-reports-tally/); [Tally help: Stock ageing analysis](https://help.tallysolutions.com/tally-prime/inventory-reports/stock-ageing-analysis-report-tally/)
- Busy: stock ageing reports listed among inventory features (competitor-authored source). (Search summary.) — [ProfitBooks Busy comparison](https://profitbooks.net/busy-vs-profitbooks/)
- Vyapar (vendor claim): batch-wise reports for sales and purchases to see which batches perform best. (Search summary.) — [Vyapar retail store inventory](https://vyaparapp.in/free/inventory-management-software/retail-store)
- Khatabook: "profit reports" mentioned in an aggregator summary only. — [unitQ Khatabook scorecard](https://unitq.com/unitq-scorecards/khatabook)
- myBillBook official pricing page does not list item-wise profit or any named stock/sales report against a plan. — [myBillBook pricing](https://mybillbook.in/pricing)

### Inferences
- Fast/slow movers, dead stock (no sale in N days, with value locked) and ABC by revenue are cheap to compute from an item ledger and are not evidenced in the Rs 3,000-10,000/year app tier. Shipping them in plain language ("items not sold in 60 days: Rs 42,000 stuck") is a low-cost differentiator.
- Zoho's 1,000-item cap on ABC in Books suggests these reports are compute-heavy at scale; pre-aggregate rather than compute on demand.

### Gaps
- Named report lists (item-wise sale, party-wise item sale, item profit and loss, category-wise) for Vyapar, myBillBook and Swipe were not retrieved from primary pages; they are commonly advertised but unsourced here.
- Dead-stock and ABC reports in Marg and Busy: explicitly not found in results.
- Gofrugal analytics report list: not retrieved.

## 6. Plans/prices and known user complaints about inventory

### Takeaway
Published prices are inconsistent across sources for nearly every vendor (heavy discounting, reseller prices, per-user vs per-org); the stable pattern is roughly Rs 3,000-4,000/year entry, Rs 4,000-10,000/year for godown/batch tiers in mobile apps, Rs 18,000-22,500 perpetual for Tally Silver, and Rs 12,000-90,000/year for Zoho Inventory. Independent, specific complaints about inventory features were scarce; the clearest themes are weak multi-location/batch depth in Vyapar and feature gating.

### Cited Findings
- myBillBook official pricing (discounted): Plus Rs 3,490/year (Rs 291/month; 1 business, 1 user + CA; barcode; no godown); Pro Rs 3,990/year (Rs 333/month; unlimited godowns; label printer); Pro Max from Rs 570/month billed annually (3 users + CA, 2 businesses, POS, desktop and web). The page's FAQ says the basic plan "starts at Rs.349/month", conflicting with the card price. Older marketing pages still show Silver/Diamond naming (Diamond Rs 217/month billed annually) and a "Rs 399/year" headline. — [myBillBook pricing](https://mybillbook.in/pricing); [myBillBook free-trial landing page](https://freetrial.mybillbook.in/best-inventory-management-software.html)
- Vyapar: third-party listings show pricing starting at Rs 3,399/year; Silver Rs 3,399 and Gold Rs 3,999/year on one listing; Vyapar's own offers page shows Platinum at Rs 10,199 for 1 year (struck-through Rs 23,999) and Rs 19,499 for 3 years, including POS and barcode generator, multi-outlet management and "advanced analytics". Sources conflict and a review notes tier logic is not cleanly published. (Search summaries; official pricing page returned no content.) — [Software Advice Vyapar](https://www.softwareadvice.com/accounting/vyapar-profile/); [Vyapar offers page](https://vyaparapp.in/offers/discount-on-app-at-canopy); [ProfitBooks Vyapar review](https://profitbooks.net/vyapar-review/)
- Swipe: Capterra lists Pro Rs 2,999, Jet Rs 4,199, Rise Rs 5,499 and Rise + E-Invoice Rs 7,499 per user per year, with a free version; Swipe's llms.txt gives Jet Rs 308/month and Rise Rs 418/month; Biz is custom-priced; Techjockey says pricing starts at Rs 1,270/year. (Search summaries; official pricing page returned no content.) — [Capterra Swipe pricing](https://www.capterra.com/p/10008988/Swipe/pricing/); [Swipe llms.txt](https://getswipe.in/llms.txt); [Techjockey Swipe](https://www.techjockey.com/detail/nextspeed-swipe)
- Zoho Inventory India (per organisation per month, billed annually, excl. GST): Free Rs 0 (50 orders, 1 user, 1 location); Standard Rs 999 (500 orders/month, 3 users, 2 locations); Premium Rs 2,299 (3,000 orders, 5 users, 4 locations); Plus Rs 4,999; Enterprise Rs 7,499. — [Zoho Inventory India pricing](https://www.zoho.com/in/inventory/pricing/)
- Tally Prime: perpetual licence plus annual TSS renewal; Silver and Gold have the same features and differ by concurrent users; Silver quoted at Rs 600/month rental or Rs 18,000 one-time by one source and Rs 22,500 perpetual (pre-tax) by another. Gold price not found. (Search summaries, third-party.) — [AI Accountant: Tally Prime pricing](https://www.aiaccountant.com/blog/tally-prime-pricing-india); [Patron Accounting comparison](https://www.patronaccounting.com/tools/accounting-software-comparison)
- Busy: Capterra lists from Rs 6,999/year; Techjockey shows tiers Rs 4,999 (Blue), Rs 6,999 (Saffron), Rs 9,999 (Emerald) with billing period unclear; another source gives Busy 21 Standard at Rs 16,500 perpetual; Busy's own page says "from Rs 5,000". (Search summaries.) — [Capterra Busy vs Tally](https://www.capterra.com/compare/71449-127762/Busy-Accounting-Software-vs-Tally-ERP-9); [Techjockey Busy vs Tally](https://www.techjockey.com/compare/busy-accounting-software-vs-tally-erp-9); [Busy vs Marg](https://busy.in/busy-vs-marg.md)
- Marg ERP 9: a Marg partner/reseller lists Basic at Rs 8,100 one-time single user, with annual support Rs 2,000-5,000 by edition. (Search summary.) — [itforsme Marg pricing](https://itforsme.in/pricing/marg-erp-india)
- Gofrugal: its own POS page cites a starter edition at Rs 18,000/year; a Petpooja blog cites Rs 8,999/year. Conflict unresolved. (Search summaries.) — [Gofrugal POS software](https://cdn.gofrugal.com/pos-software); [Petpooja grocery POS blog](https://blog.petpooja.com/industry-business-guides/pos-software-grocery-store-india/)
- Khatabook and OkCredit: OkCredit describes itself as free; no Khatabook inventory pricing found. — [OkCredit llms.txt](https://okcredit.in/llms.txt)
- Ratings: Vyapar 4.3/5 on Capterra (181 reviews), 4.4/5 on G2 (58 reviews); Busy 4.2 and Tally Prime 4.4 on Capterra. (Search summaries.) — [Capterra Vyapar](https://www.capterra.com/p/180579/Vyapar/); [G2 Vyapar reviews](https://g2.com/products/vyapar/reviews?page=2); [Capterra Busy vs Tally](https://www.capterra.com/compare/71449-127762/Busy-Accounting-Software-vs-Tally-ERP-9)
- Vyapar complaints found: no real-time cloud sync for multi-location businesses (review summary); staff roles are broad/limited permission control; a 1-star Capterra review says WhatsApp invoices arrive as blank files; another says support did not respond. Inventory feedback on G2 is mostly positive (easy to use; auto-deduction of raw materials). (Search summaries.) — [The CFO Club Vyapar review](https://thecfoclub.com/tools/vyapar-review/); [Capterra Vyapar](https://www.capterra.com/p/180579/Vyapar/); [G2 Vyapar reviews](https://g2.com/products/vyapar/reviews?page=2)
- Khatabook complaints/limits: a Capterra reviewer reports black-screen issues; a rival (Commmerce) says it is a bookkeeping and payments app lacking real multi-outlet inventory. — [Capterra Khatabook](https://www.capterra.com/p/197475/KhataBook/); [Commmerce vs Khatabook](https://commmerce.com/compare/commmerce-vs-khatabook/)
- One reviewer view: Busy's differentiator against Tally is inventory (multi-godown stock, costing, configurable vouchers) at a comparable price. — [Patron Accounting comparison](https://www.patronaccounting.com/tools/accounting-software-comparison)

### Inferences
- Feature-gating summary supported by sources: godowns sit in myBillBook Pro (Rs 3,990/yr), Vyapar Platinum (about Rs 10,199/yr, third-party attribution for the gating) and Swipe Biz (custom); batch/expiry in Swipe Rise (Rs 5,499/yr) and Zoho Premium (about Rs 27,600/yr). myBillBook is the price floor for unlimited godowns.
- Because pricing pages are opaque and inconsistent, transparent plan-to-feature mapping is itself a trust advantage.
- The scarce independent complaint data means the "Vyapar inventory is too basic" theme rests mainly on a competitor's article; treat as a hypothesis to validate with shopkeeper interviews or Play Store review mining.

### Gaps
- Official current Vyapar and Swipe plan-to-feature matrices could not be read (JS-rendered pages).
- Play Store reviews were not mined; no stock-mismatch, negative-stock or sync-speed complaints were found for any app in this session.
- No inventory-specific complaints found for myBillBook, Swipe, Marg, Busy, Tally, Zoho or Gofrugal.
- Just Billing and Bahi Khata were not researched (call budget).
- Zoho Books (as distinct from Zoho Inventory) India plan gating for inventory features was not retrieved.
