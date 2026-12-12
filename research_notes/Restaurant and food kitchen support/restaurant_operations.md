# Restaurant operations and software for small Indian food businesses (restaurants, dhabas, cafes, sweet shops with seating, cloud kitchens)

Research date: 2026-11-03. Most sources are vendor blogs (Petpooja, DineOpen, Terra Insight), and each finding says so. DineOpen is a competitor of Petpooja, Restroworks and DotPe, so its figures on them are self-interested.

## Daily workflows: menu/prices, order taking, KOT, dine-in/takeaway/delivery, split bills, service charge, tips, day close, shifts

### Takeaway
A typical small outlet's day runs like this: menu and price list, then an order (table, counter token, or online), then a KOT to the kitchen, then the bill, which can be split or merged, then payment (cash, UPI, card, or an aggregator payout later), then shift handover, then day-end close. Day-end compares the cash count with POS totals and flags aggregator money still to come. By law, service charge must be optional.

### Cited Findings
- Restaurant billing apps include table-wise KOT, automatic order forwarding to the kitchen, per-table tracking, split or merged bills for groups, and printing at the table. Vyapar lists all of these — [Vyapar cafeteria POS](https://vyaparapp.in/pos-software/cafeteria); [Vyapar restaurant bill generator](https://vyaparapp.in/invoice-generator/restaurant)
- Petpooja's higher plans add a Captain (waiter) ordering app, token management (counter/QSR), a Kitchen Display System, Scan & QR ordering, a waiter calling system, a call-centre module, table reservation, and kiosk software — [Petpooja pricing](https://petpooja.com/pricing)
- Shift handover is a different event from day-end. At a shift change, the outgoing cashier's session is closed, the drawer is counted and the cash is signed over, and the business day stays open. Day-end close locks the day — [Petpooja glossary: quick shift change](https://blog.petpooja.com/glossary/quick-shift-change/)
- Day-end steps: close all open orders, run the end-of-day report (sales by channel, by payment mode, voids and discounts), count the cash, compare it with the POS total, and record the variance — [DineOpen daily sales report tool](https://www.dineopen.com/tools/daily-sales-report); [Petpooja day-end report guide](https://blog.petpooja.com/finance-compliance/restaurant-day-end-report-how-close-and-reconcile/)
- Reconciliation checks the cash drawer, card, UPI and online payments against POS sales. Aggregator sales settle later, so the day-end should show them as receivable — [Petpooja day-end guide](https://blog.petpooja.com/finance-compliance/restaurant-day-end-report-how-close-and-reconcile/)
- Suggested four-point daily cash match: the POS Z-report cash figure, the drawer count, the cash handover slip, and the bank deposit — [Terra Insight](https://www.terra-insight.com/insights/restaurant-daily-cash-deposit-reconciliation/)
- Service charge: on 28 March 2025 the Delhi High Court upheld the CCPA's 2022 guidelines. Restaurants cannot add a service charge to bills by default. A charge is allowed only if it is voluntary — [Business Standard](https://www.business-standard.com/india-news/delhi-hc-bans-mandatory-service-charges-calls-it-unfair-trade-practice-125032800820_1.html); [Mondaq](https://www.mondaq.com/india/hotels-hospitality/1645530/delhi-high-court-upholds-voluntary-nature-of-restaurant-service-charges)
- The CCPA then started suo motu action against 41 restaurants for default service charges, and Chaayos was fined Rs 50,000 — [Moneylife](https://moneylife.in/article/service-charges-chaayos-fined-50000-as-ccpa-launches-action-against-41-restaurants/81100.html). Five Delhi restaurants were ordered to refund service charges — [Moneylife](https://moneylife.in/article/5-delhi-restaurants-ordered-to-refund-unlawful-service-charges-collected-from-customers/77002.html)
- NRAI and FHRAI appealed the ruling to a division bench. I did not find the outcome — [Business Standard topic page](https://www.business-standard.com/topic/service-charge)
- GST: standalone restaurants and cloud kitchens charge 5% without ITC. Hotel restaurants where the room tariff is Rs 7,500 or more charge 18% with ITC — [Petpooja GST billing](https://blog.petpooja.com/finance-compliance/gst-billing-for-restaurants/); [IncorpX 2026](https://www.incorpx.io/blog/gst-on-restaurant-food-services-rates-2026)
- Since 1 January 2022, under Section 9(5), Swiggy and Zomato collect and pay the 5% GST on orders placed through them. The restaurant does not charge GST on those orders but reports them in GSTR-3B Table 3.1.1(ii) — [Disytax cloud kitchen GST](https://disytax.com/gst-for-cloud-kitchen/); [TaxAj](https://www.taxaj.com/learn/?p=497)

### Inferences
- The app needs an order type on every bill: dine-in (with a table), takeaway/parcel (with a token), own delivery, WhatsApp/phone order, or aggregator. Aggregator bills carry no GST from the restaurant and should be posted to a separate "platform 9(5)" bucket in the GST summary.
- Service charge should be off by default, and if switched on, removable on each bill. The bill should print it as optional. Tips are best recorded as a non-revenue line or a payment split.
- Shift close (cash per cashier) and day close (lock the day) are separate steps. Both fit naturally with a khata/cash-book model.
- Dhabas and sweet shops mostly need counter token billing plus a few tables, KOT printing and parcel charges. Full table management matters for cafes and casual dining.

### Gaps
- I found no authoritative source on how small Indian outlets handle tips, such as a staff tip pool or whether tips are taxed.
- I did not research the GST treatment of a voluntary service charge. The reporting is unresolved.
- I did not verify the notification numbers (46/2017, 17/2021-CT(Rate)) against the CBIC gazette.
- I found no primary data on how often small outlets split bills or on staff shift patterns.

## Delivery platforms: Swiggy/Zomato/ONDC handling, commissions, settlements, menu sync, own delivery and WhatsApp

### Takeaway
Swiggy and Zomato commissions usually run 16-30% before GST and other fees, so a restaurant keeps roughly 55% of the menu price. Payouts come weekly with deductions that are hard to follow, which is why reconciliation is a core pain point. ONDC, Ownly (Rapido) and Flipkart offer much lower commissions but far less volume.

### Cited Findings
- Commissions: Zomato and Swiggy typically charge 16-30%, and Rapido charges 8-15% under its June 2025 tie-up with NRAI — [Storyboard18](https://www.storyboard18.com/how-it-works/rapido-slashes-food-delivery-charges-by-half-to-take-on-zomato-swiggy-69346.htm)
- July 2026: the Bruhat Bengaluru Hotels Association put platform commissions at 8-28% and threatened a boycott from 15 August 2026. A cost breakdown cited 24-25% commission, plus 18% GST on the commission, 0.1% TDS, and about 2% payment gateway fee. On a Rs 400 dish, the restaurant gets about Rs 220. Restaurants complain that platforms fund discounts and run ads without consent, and that the restaurant bears the cost of cancellations and complaints — [The Week, 30 Jul 2026](https://www.theweek.in/news/biz-tech/2026/07/30/wont-take-orders-anymore-why-bengaluru-restaurants-are-threatening-to-boycott-zomato-swiggy.html)
- Older figures: NRAI's petition to the CCI (around 2021) said Zomato charged about 27.8% and cloud kitchens up to 37%. NRAI is asking the CCI to ban high commissions, price-parity clauses and forced exclusivity — [Moneylife](https://moneylife.in/article/competition-commission-orders-probe-into-conduct-of-zomato-swiggy/66816.html); [The Week](https://www.theweek.in/news/biz-tech/2026/07/30/wont-take-orders-anymore-why-bengaluru-restaurants-are-threatening-to-boycott-zomato-swiggy.html)
- Swiggy started a 2% collection fee on all restaurant orders in February 2025. It also announced a rain-surge per-order fee for restaurants from 25 November 2025 — [Terra Insight](https://www.terra-insight.com/insights/swiggy-restaurant-settlement-reconciliation/). After boycott calls, Swiggy said it would refund charges restaurants said were unauthorised — [Inc42](https://inc42.com/buzz/after-boycott-calls-swiggy-to-refund-alleged-unauthorised-charges-to-restaurants/)
- Settlement: both platforms pay weekly. Sources disagree on the day (Tuesday, Wednesday or Thursday). Penalties for rejected, late or cancelled orders are deducted from later payouts and often show only in the settlement file. Refunds appear as negative lines in later cycles. The dispute window is 7-14 days — [Terra Insight](https://www.terra-insight.com/insights/swiggy-restaurant-settlement-reconciliation/); [Petpooja commission calculator](https://blog.petpooja.com/free-tools/swiggy-zomato-commission-calculator-free/)
- Zomato offers daily payouts to some restaurants through its Restaurant Partner App. I could not confirm the launch date — [Inc42](https://inc42.com/buzz/zomato-rolls-out-daily-payout-for-select-restaurants)
- Other channels:
  - Magicpin, the largest ONDC food seller app, cut its fee to about Rs 5 per order for the rest of 2024 (now outdated) — [Entrackr 2024](https://entrackr.com/2024/10/magicpin-becomes-largest-food-delivery-seller-app-on-ondc)
  - Ownly (Rapido) runs a zero-commission model with a reported 40k+ daily orders in Bengaluru — [NewsBytes](https://www.newsbytesapp.com/news/business/flipkart-and-ownly-challenge-india-food-delivery-with-low-commissions/tldr)
  - Flipkart is launching food delivery in Bengaluru at a 10-11% commission — [Inc42](https://inc42.com/?p=566839)
  - ONDC retail transactions fell from 6.5M a month (October 2024) to 4.6M (February 2025) — [Inc42](https://inc42.com/?p=509526)
- Integration: Petpooja's base plan includes aggregator integrations. Its Growth plan adds Zomato/Swiggy reconciliation, and it also offers purchasing through Hyperpure, Swiggy Assure and DeliverIT DIY — [Petpooja pricing](https://petpooja.com/pricing)

### Inferences
- A small app does not need direct aggregator API integration to be useful. It can still log aggregator orders by hand or as a daily total, record expected net (gross minus commission %, GST on commission, TDS and fees), then match the weekly payout to a "Swiggy/Zomato receivable" khata and show the gap. That covers the most-cited pain.
- Owners can set a different menu price per channel (aggregator prices are often marked up), which helps keep margins.
- WhatsApp and phone orders with own delivery avoid commission. An order-taking screen with a customer khata (credit, repeat customers) fits the existing app well.

### Gaps
- I found no current official 2026 rate cards for Swiggy, Zomato, Ownly or ONDC seller apps.
- I did not research menu-sync mechanics such as item on/off toggles or the third-party integrator APIs (UrbanPiper and others).
- I found no data on what share of small outlets take WhatsApp orders.

## Software used by small Indian restaurants in 2025-2026: prices, features, complaints

### Takeaway
Petpooja is the reference product and the only big vendor with a public price list: Rs 12,000 a year base, up to about Rs 30,000 for add-on bundles, all before tax. Restroworks (formerly Posist) and DotPe (Rista) quote only on request. Vyapar offers low-cost billing with KOT and tables. Common complaints are slowness at peak hours, support response times, and costs rising through add-ons.

### Cited Findings
- **Petpooja (official page, prices before tax, labelled "indicative"):**
  - POSS Base Rs 12,000 (billed yearly, per the Software Advice listing below): cloud billing, menu, inventory, 90+ reports, aggregator integrations, unlimited users and terminals, Smart-Stock Manager, purchase integrations, AI agent, 24x7 online support.
  - Operations Manager Growth Rs 20,000: adds Captain app, token management, Zomato/Swiggy reconciliation, Tally integration, Scan & QR order, KDS, waiter calling, APIs.
  - Operations Manager Scale Rs 30,000: adds table reservation, kiosk, and 1,000 e-invoice credits.
  - Marketing Manager Rs 10,000-30,000: CRM, loyalty, WhatsApp Business (WABA) credits, website, feedback.
  - Source: [Petpooja pricing](https://petpooja.com/pricing)
- Third-party listings put Petpooja Core at Rs 12,000 + 18% GST a year — [Software Advice](https://www.softwareadvice.com/retail/petpooja-profile/). A competitor estimates Rs 3,000-12,000 a month all-in and cites a user whose cost rose from Rs 1,500 to Rs 7,000 a month for the same features. Treat both with caution — [DineOpen](https://www.dineopen.com/blog/petpooja-pricing-plans-2026.html)
- Petpooja reviews: Capterra rates its support 4.6/5. A 2025 Capterra India review complains of slowness at peak hours and slow support. Its Trustpilot score is about 3.2/5 — [Capterra India](https://www.capterra.in/software/172163/petpooja-restaurant-management-platform); [Trustpilot](https://www.trustpilot.com/review/petpooja.com)
- Petpooja's theft controls:
  - A leakage panel showing cancelled, modified or unbilled KOTs, reprints, waivers and table shifts.
  - Per-user rights for cancelling or editing a settled bill.
  - An audit trail recording user, time and device.
  - OTP approval for bulk deletes.
  - A consumption report comparing recipe-expected stock use with actual use.
  - Source: [Petpooja blog](https://blog.petpooja.com/industry-business-guides/restaurants-lose-money-to-staff-theft/)
- **Restroworks (formerly Posist):** custom pricing only, no free plan — [SaaSWorthy](https://www.saasworthy.com/product/restroworks/pricing). A competitor estimates about $2,000 setup plus $150 a month for one outlet — [DineOpen](https://www.dineopen.com/alternatives/restroworks). Its QR ordering product is called RestroScan — [Restroworks](https://www.restroworks.com/qr-code-ordering-system/)
- **DotPe:** pricing not published. Its POS is Rista, and its QR ordering is tied to payments — [DineOpen vs DotPe, Oct 2026](https://www.dineopen.com/vs/dineopen-vs-dotpe)
- **Vyapar:** restaurant/table app with GST bills, table management, KOT, inventory and offline mode, positioned for restaurants, cafes and cloud kitchens — [APKCombo listing](https://apkcombo.com/table-restaurant-billing-app/in.android.restaurant_billing/). A listing shows "from Rs 699/year", but it is unclear which product that covers — [Techjockey](https://www.techjockey.com/compare/honeybill-vs-vyapar)

### Inferences
- Pricing gap: the Petpooja stack small owners actually want (base plus QR, captain app and reconciliation) costs Rs 12k-32k a year, while Vyapar-class billing costs under Rs 2k a year. A Hindi/English khata app with a restaurant mode priced near Vyapar, but with KOT, tables, aggregator khata and a leakage report, would sit in that gap.
- Must-have features for parity:
  - KOT printing on a Bluetooth or thermal printer
  - Table and token modes
  - Split and merge bills
  - Order type tagging
  - Menu with variants (half/full) and add-ons
  - Per-user permissions and an audit trail for cancels and discounts
  - Day-end report
  - Recipe (BOM) based stock deduction

### Gaps
- I did not get official prices for Restroworks, DotPe, or Zomato/Swiggy's own POS tools.
- I did not research other small-outlet tools (Rista, eZee, Gofrugal, TMBill, Billberry) or Zomato's and Swiggy's own POS/partner tools.

## What small owners struggle with most: food cost, theft/pilferage, wastage, staff, cash leaks

### Takeaway
The leaks owners worry about most are inside the operation: cancelled or edited bills, voided KOTs, unauthorised discounts, reprints, under-pours, and ingredients walking out the back. Then come food-cost drift and wastage, and aggregator deductions. The data available is almost entirely vendor content.

### Cited Findings
- Theft methods:
  - Cancelling a bill after cash is paid and keeping the cash.
  - Comping items for friends.
  - Reprinting a bill and pocketing the second payment.
  - Voiding a KOT after the food has been served.
  - Applying discounts the guest never asked for.
  - Under-pouring at the bar (30 pegs from a bottle becoming 26).
  - Stock leaving by the back door.
  - Example (Petpooja calls it hypothetical): a biller cancelling one Rs 340 order every evening, about Rs 9,000 a month.
  - Source: [Petpooja blog](https://blog.petpooja.com/industry-business-guides/restaurants-lose-money-to-staff-theft/)
- ACFE's global estimate is that organisations lose about 5% of yearly revenue to internal fraud. This is not specific to India — [Petpooja blog citing ACFE](https://blog.petpooja.com/industry-business-guides/restaurants-lose-money-to-staff-theft/)
- KOT cancellations after cooking are a direct food-cost loss. A run of cancels on one person's shift, especially late at night or with vague reasons, should be checked against the cash count and Z report — [Petpooja KOT cancellation glossary](https://blog.petpooja.com/glossary/kot-cancellation/)
- Food cost targets: about 28-35% for full-service restaurants. A gap of more than 4 points between theoretical and actual cost points to portioning problems, spoilage or theft — [Petpooja food cost glossary](https://blog.petpooja.com/glossary/food-cost/); [Royal Table blog, Apr 2026](https://royal-table-0xwp.onrender.com/blog/how-indian-restaurants-cut-food-waste-theft-billing-software)
- A Hindi vendor guide covers stock and pilferage, with an anecdote of Rs 12,000 a month of theft caught in Delhi. This is a single vendor anecdote — [DineOpen Hindi](https://www.dineopen.com/hi/blog/restaurant-inventory-management-hindi)
- On the aggregator side: discounts and ads charged without consent, penalties, and cancellation losses — [The Week 2026](https://www.theweek.in/news/biz-tech/2026/07/30/wont-take-orders-anymore-why-bengaluru-restaurants-are-threatening-to-boycott-zomato-swiggy.html)

### Inferences
- Highest-value features for the app:
  1. Cancel, edit and discount permissions, with an owner alert on WhatsApp or the app, plus a daily "leakage" summary.
  2. Recipe-based theoretical consumption compared with actual stock count (weekly), giving a variance in Rs.
  3. A wastage log with reasons.
  4. Shift-wise cash variance.
  5. An aggregator receivable khata with an expected vs received gap.
- These fit the app's existing stock, suppliers and P&L modules. Food cost % per dish (from recipe x latest purchase price) links supplier price rises to menu margins.

### Gaps
- I found no independent Indian survey (NRAI India Food Services Report or similar) quantifying pilferage, wastage % or staff turnover for small outlets. I did not fetch the NRAI IFSR.
- I found no owner forum or Reddit evidence. I did not search those.
