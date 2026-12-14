# Restaurant, cafe, dhaba and QSR billing and kitchen operations in India (2025-2026)

Source caveat: most feature-level detail comes from Petpooja's own blog and product pages (vendor marketing, but the most detailed public description of Indian restaurant POS workflow). Restroworks (Posist), Busy and Marg publish far less; their gaps are noted. Pricing is mostly third-party or reseller-listed.

## Market context

### Takeaway
India food services ~Rs 5.69 lakh crore in FY24, still majority unorganised (56%), so most outlets are small, owner-run dhabas, cafes and QSRs where low-cost, simple billing matters.

### Cited Findings
- NRAI India Food Services Report 2024: market ~Rs 5,69,487 crore FY24, projected ~Rs 7.76 lakh crore by FY28 (8.1% CAGR); organised 43.8% vs unorganised 56.2% in FY24, organised projected ~52.9% by FY28; organised segment CAGR 13.2% — [NRAI](https://nrai.org/food-services-market-to-touch-rs-7-76-trillion-by-2028); [IndiaRetailing](https://www.indiaretailing.com/2024/07/10/food-services-sector-set-to-reach-rs-7-76-lakh-crore); [ZeeBiz](https://zeebiz.com/economy-infra/news-food-services-sector-set-to-reach-rs-776-lakh-crore-by-fy28-nrai-300670)
- City restaurant counts (both segments): Mumbai 141,456; Delhi 1,20,419 (66,230 organised); Hyderabad 74,807; Kolkata 61,305; top 9 cities ~59% of revenue — [Deccan Chronicle](https://deccanchronicle.com/southern-states/telangana/hyderabads-food-services-industry-booms-nrais-2024-report-1809982); [Millennium Post](https://www.millenniumpost.in/delhi/ncr-has-the-food-market-size-of-rs-42000-cr-states-nrai-report-571403)
- Petpooja claims 1,00,000+ restaurants on its POS — [Petpooja blog](https://blog.petpooja.com/operations-workflows/read-your-pos-leakage-panel-cancels-waivers-reprints/)

### Inferences
- The unorganised majority (dhabas, small cafes) is the white space for a cheap phone-first app; organised chains are locked into Petpooja/Restroworks.

### Gaps
- No NRAI data found on POS adoption rate among small/unorganised outlets.

## Order flow: dine-in, takeaway, delivery, aggregator; KOT, tables, settlement

### Takeaway
The core workflow is: captain/biller punches items against a table (or takeaway/delivery order type) -> POS fires one KOT per kitchen station -> table stays "running" and further KOTs are added -> modifications/cancels raise modify/void KOTs with a reason -> tables may be moved/merged -> at settlement the bill is printed (optionally split) and settled in one or more payment modes. Every change is logged against a user for leakage review.

### Cited Findings
- One order can generate several KOTs, one per kitchen station (e.g. cold section, main kitchen, bar) while closing into one customer bill; each KOT has a running serial number and timestamp; KOT can be printed or shown on a KDS with the same fields — [Petpooja glossary: KOT](https://blog.petpooja.com/glossary/kitchen-order-ticket/)
- Order can be entered on billing screen or captain app; system generates KOT and routes items to stations; same order becomes the GST bill without re-entry — [Petpooja glossary: KOT](https://blog.petpooja.com/glossary/kitchen-order-ticket/)
- KOT types: modify KOT (add/swap dish), void/cancel KOT (logged with reason + timestamp), transfer KOT (guests move table); modifier notes like "Jain", "no onion", "extra spicy", "half plate" print on the ticket — [Petpooja glossary: KOT](https://blog.petpooja.com/glossary/kitchen-order-ticket/)
- Petpooja POSS: up to 4 preset KOT cancellation reasons; reason can print on the KOT so the kitchen sees it — [Petpooja leakage panel](https://blog.petpooja.com/operations-workflows/read-your-pos-leakage-panel-cancels-waivers-reprints/)
- A KOT cancel only pulls the item from the kitchen; it does not remove a charge from an already generated bill (bill must be reversed separately). Guidance: captain may cancel freely before fire time, not after — [Petpooja search summary of KOT cancellation glossary](https://blog.petpooja.com/glossary/kot-cancellation/)
- Tables can be merged or moved on the fly; running order moves with guests; KOTs or individual items can be shifted to another table; every table move is recorded and feeds the leakage panel. Best practice: merge early, split only at settlement — [Petpooja split/merge](https://blog.petpooja.com/operations-workflows/split-restaurant-bill-merge-tables-without-errors/)
- Split bill methods: by percentage (equal shares), by price (each pays own items), by proportion (shared dishes divided, individual items stay) — each split is its own tax document with GST on its value; settled separately, mixed modes (UPI/card) across splits — [Petpooja split/merge](https://blog.petpooja.com/operations-workflows/split-restaurant-bill-merge-tables-without-errors/)
- Discounts at order level (divided across splits) or line-item level; discount rules prevent applying a table offer to each split separately — [Petpooja split/merge](https://blog.petpooja.com/operations-workflows/split-restaurant-bill-merge-tables-without-errors/)
- Captain app modifiers built into each item ("no garlic", "extra cheese", "half plate", "less spicy") — [Petpooja captain ordering](https://blog.petpooja.com/industry-business-guides/petpooja-captain-ordering-reduces-order-errors/)
- Complimentary (comp) items and bill waivers are tracked; a "Complimentary-order report" lists every free item with order number and reason; preset complimentary reasons recommended — [Petpooja leakage panel](https://blog.petpooja.com/operations-workflows/read-your-pos-leakage-panel-cancels-waivers-reprints/)
- Rights: "After Settlement Modification" right needed to cancel a settled bill or change its total; cancel rights can be moved from billers to floor manager; refunds and settled-bill cancel restricted to supervisors; bill waiver rights kept with a senior; managed in User Management — [Petpooja leakage panel](https://blog.petpooja.com/operations-workflows/read-your-pos-leakage-panel-cancels-waivers-reprints/)
- Other vendors (eZee Burrp, Yanolja) document "void KOT" and "void settled receipt" with a void order report, confirming the pattern is industry-standard — [eZee](https://cmezee.freshdesk.com/support/solutions/articles/9000258834-how-to-void-kot-in-ezee-burrp-7-0-); [Yanolja](https://yanoljacloudsolution.freshdesk.com/en/support/solutions/articles/9000275295-how-to-void-a-settled-receipt-order-and-get-the-void-order-report-in-pos-)
- Petpooja menu: different dine-in areas with a separate menu for each — [Petpooja menu](https://www.petpooja.com/menu)
- Token management (QSR counter flow) is an Operations-plan feature — [Petpooja pricing](https://petpooja.com/pricing)

### Inferences
- Minimum viable restaurant flow for a small-shop app: order types (dine-in table / takeaway / delivery / aggregator), running table with multiple KOTs, station routing by item category, modify/void KOT with mandatory reason, table move/merge, split at settlement, multi-mode settle, and role rights for cancel-after-print and post-settlement edits.
- "NC" (non-chargeable) bills in Indian POS usage correspond to Petpooja's "complimentary"/"waiver" concept; they need a reason and approver and must appear in a separate report so they do not vanish from sales.

### Gaps
- No primary source found that defines "NC bill" terminology as a distinct document type in Petpooja/Restroworks; treated above as complimentary/waiver.
- Restroworks KOT void reasons, Z-report contents and modifier handling not found publicly.

## Charges: packaging, delivery, service charge, tips, round-off; GST

### Takeaway
Service charge cannot be mandatory (CCPA 2022 guidelines upheld by Delhi HC, March 2025); restaurants food is 5% GST without ITC; on aggregator orders the platform pays the 5% GST under section 9(5). Packaging/delivery GST treatment is disputed among sources.

### Cited Findings
- Delhi HC (Justice Prathiba M. Singh, 28 Mar 2025) upheld CCPA guidelines: service charge and tips are voluntary, cannot be added automatically/by default; Rs 1 lakh costs imposed on associations; court suggested renaming to tip/gratuity/voluntary contribution — [Delhi HC judgment](https://delhihighcourt.nic.in/app/showFileJudgment/PMS28032025CW106832022_170351.txt); [LiveLaw](https://www.livelaw.in/amp/high-court/delhi-high-court/delhi-high-court-restaurant-service-charge-on-food-not-mandatory-287836); [Business Standard](https://www.business-standard.com/india-news/delhi-hc-bans-mandatory-service-charges-calls-it-unfair-trade-practice-125032800820_1.html)
- NRAI/FHRAI appealed; Division Bench reportedly gave no interim relief (date/status unverified) — [Asianet](https://newsable.asianetnews.com/india/delhi-high-court-denies-interim-relief-on-mandatory-service-charges-articleshow-i0cnn7t)
- Petpooja: suggested tip can be calculated on core amount (pre-tax) or total bill (default); service charge can be declined by guest on any bill — [Petpooja split/merge](https://blog.petpooja.com/operations-workflows/split-restaurant-bill-merge-tables-without-errors/)
- On restaurant services supplied via e-commerce operators, the ECO pays GST under section 9(5) (Notification 17/2021, from 1 Jan 2022); restaurant reports these as supplies on which ECO pays tax — [CBIC Circular 167/2021](https://www.gstcouncil.gov.in/sites/default/files/2024-06/circular-167-2021-gst.pdf); [ClearTax](https://cleartax.in/s/gst-on-service-supplied-restaurants-ecommerce-operators)
- Restaurants at 5% GST cannot claim ITC — [Tally](https://tallysolutions.com/gst/gst-on-restaurant-services-dine-in-vs-takeaway-vs-delivery-apps/); [Busy GST rates](https://busy.in/gst-rates/restaurant-meals/)
- Packaging charges: one view treats them as part of composite restaurant supply at 5% ([Taxmann](https://www.taxmann.com/post/blog/gst-on-supply-of-food-beverage-services)); another says separately charged packing attracts 18% ([TaxTMI](https://www.taxtmi.com/article/detailed?id=13608)) — conflicting.
- Platform delivery fee is the platform's own supply (18%), not part of restaurant service — [Taxmann](https://www.taxmann.com/post/blog/gst-on-supply-of-food-beverage-services)

### Inferences
- App should support optional charges per order type (packaging for takeaway/delivery, delivery charge for own delivery), a voluntary service charge that is OFF by default or removable per bill, tip line, and round-off; packaging should default to being taxed with the food at 5% (composite) with a configurable override.

### Gaps
- No authoritative CBIC clarification found on separately-charged packaging by restaurants; round-off conventions not sourced.

## Menu: variants, add-ons, combos, stations, happy hour, per-channel prices

### Takeaway
Indian POS menus are structured as item + variants (half/full, sizes) + add-ons/modifiers, mapped to a kitchen station, with separate price lists per order type/channel and time-bound offers.

### Cited Findings
- Petpooja POSS: separate price lists per order type — dine-in, delivery, takeaway, or custom channel; rationale: delivery carries commission and packaging costs — [Petpooja dynamic pricing glossary](https://blog.petpooja.com/glossary/dynamic-pricing/)
- Happy hour / weekday-lunch offers; advice to always set an end date on discounts — [Petpooja discount types](https://blog.petpooja.com/operations-workflows/types-of-restaurant-discounts/)
- Toggle menu/items on third-party platforms and edit prices from the billing screen — [Petpooja menu](https://www.petpooja.com/menu)
- Restroworks: variants searchable at takeaway and for online orders; cluster-level price management — [Capterra review](https://capterra.com/p/142877/Restroworks/reviews/?page=2)
- Half plate etc. handled as modifiers/variants on KOT — [Petpooja KOT glossary](https://blog.petpooja.com/glossary/kitchen-order-ticket/)

### Inferences
- "Half/full" is the single most common variant in dhabas; a variant + per-channel price matrix covers most needs. Combos could be modelled as a parent item with fixed child components for stock deduction.

### Gaps
- No source detailing combo handling or happy-hour automatic time-based price switching in Petpooja (only offer-level).

## Recipe/BOM, semi-finished, wastage, food cost

### Takeaway
Mid-market POS deducts raw material on each sale via item recipes, supports multi-stage (semi-finished) recipes and central kitchen, and compares actual vs recipe-expected consumption at day end; food cost % is the KPI.

### Cited Findings
- Petpooja: multi-stage recipe management; item-wise recipes; POS deducts stock automatically; central kitchen module for outlets (indents, supply, returns); POs with suppliers/central kitchen; e-way bills for POs — [Petpooja inventory](https://www.petpooja.com/inventory)
- Item-wise auto deduction plus day-end inventory reports to compare actual consumption with recipe cards; low-stock alerts — [Petpooja glossary: material consumption](https://blog.petpooja.com/glossary/material-consumption/); [raw material inventory](https://blog.petpooja.com/glossary/raw-material-inventory/)
- Recipe costing: selling price = cost per serving / target food cost % — [Petpooja recipe costing calculator](https://blog.petpooja.com/free-tools/recipe-costing-calculator-free/)
- Semi-finished as ingredient (e.g. kaju -> kaju paste -> kaju katli) — [GoFrugal recipe management](https://www.gofrugal.com/restaurant/features/recipe-management-system.html)
- Vyapar restaurant POS: tracks ingredient usage per dish, recipe costs, standardised recipes — [Vyapar restaurant POS](https://vyaparapp.in/pos-software/restaurant)
- Marg restaurant: recipe management, food cost analysis — [SoftwareSuggest Marg](https://www.softwaresuggest.com/marg-restaurant)
- Busy: claims "recipe costing"; no BOM/KOT detail on restaurant page — [Busy](https://busy.in/accounting/key-benefits-of-using-restaurant-specific-accounting-software/)

### Inferences
- An existing grocery app with stock + BOM can extend to: recipe per menu item/variant, production entry for semi-finished (gravy/base) that consumes raw and adds semi-finished stock, wastage entry with reason, and a theoretical (recipe x sales) vs actual (opening + purchase - closing) variance report.

### Gaps
- Petpooja's page does not explicitly describe a wastage module or a "theoretical vs actual" named report.

## Day-end / shift close and reports

### Takeaway
Day end = reconcile sales by payment mode against drawer cash, card, UPI and online; shift change closes a cashier session and counts the drawer; Z-report resets totals. Key reports: item-wise, hourly, payment-mode, discounts/taxes, cancelled/modified KOTs, reprints, complimentary, waiter-wise.

### Cited Findings
- Petpooja day-end: reconciles recorded sales with cash, card, UPI and online; totals by item and payment mode plus discounts, taxes and expenses; "ready in under 5 minutes"; count drawer against report before locking up — [Petpooja day end](https://blog.petpooja.com/finance-compliance/restaurant-day-end-report-how-close-and-reconcile/)
- Shift change moves one drawer from one biller to the next (outgoing session closed, drawer counted, new session opened); day-end reconciles all terminals and locks the business day — [Petpooja quick shift change](https://blog.petpooja.com/glossary/quick-shift-change/)
- Z report = final totals, resets; X report = mid-shift review — [Petpooja Z report](https://blog.petpooja.com/glossary/z-report/); [X report](https://blog.petpooja.com/glossary/x-report/)
- Hourly sales report: one row per trading hour — [Petpooja hourly](https://blog.petpooja.com/glossary/hourly-sales-report/)
- Leakage reports: KOT modification report (item/table/KOT-wise), Order Print Count report (reprints), After Print Modification report, Complimentary-order report; audit trail stamps user, time, terminal; recommended weekly 5-min scan. Red-flag example: one biller with 14 cancelled KOTs in a week, all "wrong entry", all after 10pm — [Petpooja leakage panel](https://blog.petpooja.com/operations-workflows/read-your-pos-leakage-panel-cancels-waivers-reprints/)
- Card MDR deducted before settlement (next working day); P2M UPI and RuPay debit zero MDR, same-day; reconcile card by settlement date — [Petpooja bank deposits](https://blog.petpooja.com/operations-workflows/why-swiggy-zomato-sales-bank-deposits-never-match/)
- Lightspeed Z report includes void summary by reason (international pattern) — [Lightspeed](https://resto-support.lightspeedhq.com/hc/articles/360007460293)
- Marg restaurant: waiter-wise and date-wise reports, sales analysis — [SoftwareSuggest Marg](https://www.softwaresuggest.com/marg-restaurant)

### Gaps
- Waiter-wise sales in Petpooja not confirmed from a primary page (Marg does claim it).

## Aggregator orders and reconciliation

### Takeaway
Aggregators take 16-30% headline commission (higher with ads, up to 35-40%), the platform pays the food GST, and payouts net out many deductions; POS vendors sell integration (orders flow into POS, menu toggle) plus payout reconciliation as add-ons.

### Cited Findings
- Commission 16-30% typical for Swiggy/Zomato; Rapido entered at 8-15% — [YourStory Jul 2025](https://yourstory.com/2025/07/zomato-swiggy-vs-restaurants-online-food-delivery-ondc-rapido)
- Zomato 10-28% plus payment gateway fees and GST; ads/banners push to 35-40% — [StartupTalky](https://startuptalky.com/food-delivery-apps-charges); [Business Standard](https://www.business-standard.com/article/companies/high-commissions-by-swiggy-zomato-have-restaurants-turning-to-alternatives-122083100554_1.html)
- Mint 2025 case: Bengaluru restaurant received under 40% of gross after charges — [Magzter/Mint](https://www.magzter.com/hi/stories/newspaper/Mint-Mumbai/RESTAURANTS-CHEW-ON-OLD-TRICKS-AS-AGGREGATORS-BITE)
- NRAI (Nov 2025) flags opaque ad spends; advertised 25% commission vs much higher effective — [Storyboard18](https://www.storyboard18.com/advertising/nrai-flags-opaque-ad-spends-and-algorithmic-blind-spots-on-quick-commerce-platforms-84173.htm); restaurants allege charges for ads/discounts without consent — [Outlook Business](https://www.outlookbusiness.com/start-up/news/restaurants-allege-zomato-swiggy-charge-them-for-ads-discounts-without-consent)
- Petpooja reconciliation: matches aggregator payout files against POS orders; flags amount differences (tax, discounts, rounding), status mismatches, missing orders, both directions; tracks actual vs anticipated commission; operator shares payout reports per cycle — [Petpooja online order reconciliation](https://www.petpooja.com/online-order-reconciliation)
- UrbanPiper (aggregator middleware) also markets payment-error detection on Zomato/Swiggy — [UrbanPiper](https://www.urbanpiper.com/blog/save-money-by-identifying-payment-errors-on-zomato-swiggy)
- Vendor claim (less reliable): payout cycle 7-10 business days, 18% GST on commission — [DineOpen](https://www.dineopen.com/hi/blog/swiggy-zomato-commission-kaise-bachaye)

### Inferences
- Direct Swiggy/Zomato API integration requires partner status; a small app can instead record aggregator orders manually (order type + platform order ID) and reconcile against an uploaded payout CSV, computing expected payout = order value - commission% - GST on commission - TDS/TCS - ads.

### Gaps
- Official current commission schedules and exact TDS/TCS deduction lines on payouts not found from primary sources.

## Vendors: Petpooja, Restroworks (Posist), Vyapar, Busy, Marg — features and prices

### Takeaway
Petpooja is the reference (public INR pricing: Rs 12,000/yr base); Restroworks is enterprise, quote-only; Marg sells a desktop restaurant edition Rs 7,200-25,200; Vyapar markets KOT/tables but light detail; Busy is accounting-first with no evidenced KOT/table module.

### Cited Findings
- Petpooja Base Plan Rs 12,000 ex-tax (page header says one-time; third parties describe it as annual — treat as per year/outlet, unverified): cloud billing, inventory, menu, 90+ reports, aggregator integrations, unlimited users/terminals, AI agent, 24x7 support. Operations Growth Rs 20,000 / Scale Rs 30,000 adds captain app, token management, Zomato/Swiggy reconciliation, Tally integration, Scan & QR order, KDS, waiter calling, call centre; Scale adds table reservation, kiosk, 1,000 e-invoice credits. Marketing Core/Growth/Scale Rs 10k/20k/30k (CRM, loyalty, WABA credits, website) — [Petpooja pricing](https://petpooja.com/pricing)
- Third-party estimate Rs 3,000-12,000/month equivalents for Petpooja; conflicting — [DineOpen](https://www.dineopen.com/blog/petpooja-pricing-plans-2026.html)
- Restroworks: no public pricing; Capterra/GetApp list "from $200"; competitor estimate Rs 2,000-5,000+/month plus Rs 15,000-50,000 setup (unverified) — [Capterra](https://www.capterra.com/p/142877/Restroworks/pricing/); [DineOpen vs Posist](https://www.dineopen.com/vs/dineopen-vs-posist). Has server/tablet ordering app — [Restroworks](https://www.restroworks.com/?p=32300)
- Marg ERP9+ Restaurant: KOT, KDS, table creation & transfer, colour-wise table status, recipe management, food cost, waiter-wise reports; Basic Rs 7,200 (single user), Silver Rs 12,600, Gold Rs 25,200 (multi-user), full licence, offline/desktop — [SoftwareSuggest](https://www.softwaresuggest.com/marg-restaurant); [Techimply](https://www.techimply.com/profile/marg-erp9-restaurant-software). Resellers list Rs 8,991-12,600 — [IndiaMART](https://m.indiamart.com/impcat/restaurant-billing-software.html)
- Vyapar restaurant: sends orders to kitchen (KOT), table assignment, recipe costing, multi-mode payments incl. UPI/QR, split bills, item-wise P&L and staff performance reports; no INR prices on page — [Vyapar restaurant POS](https://vyaparapp.in/pos-software/restaurant); [Vyapar POS machine](https://vyaparapp.in/lp/pos-machine/restaurant)
- Busy: restaurant page lists GST billing, stock/expiry, expenses, payroll, recipe costing, multi-location; KOT and table billing not mentioned; plans Start/Smart/Power/Power+ — [Busy](https://busy.in/accounting/key-benefits-of-using-restaurant-specific-accounting-software/)

### Inferences
- Gap in market: Busy/Vyapar-class shops (cheap, accounting-strong) lack deep KOT/leakage controls; Petpooja has them but full stack reaches Rs 32,000+/yr. A small-shop app bundling khata/accounting with a lean KOT + leakage report set could undercut.

### Gaps
- Vyapar and Busy current INR plan prices not captured here (check their pricing pages). Marg's restaurant KOT captain app and happy-hour support not confirmed. No Restroworks public docs on features found.

## Owner pain points and leakage controls

### Takeaway
Owner pain centres on staff theft via cancels, comps, reprints and post-settlement edits; aggregator margin erosion; and cash-vs-report gaps at day end.

### Cited Findings
- Leakage signals: cancelled/modified KOTs, bill waivers, comps, reprints, after-print modifications, post-settlement edits, recurring "friends" discounts — [Petpooja leakage panel](https://blog.petpooja.com/operations-workflows/read-your-pos-leakage-panel-cancels-waivers-reprints/)
- Controls: preset mandatory reasons, restrict settled-bill cancel/refund to supervisors, audit trail (user/time/terminal), weekly review, compare biller vs peers on same shift — [same](https://blog.petpooja.com/operations-workflows/read-your-pos-leakage-panel-cancels-waivers-reprints/)
- Dine-in revenue leak audit checklist published by Petpooja — [Petpooja checklist](https://blog.petpooja.com/templates-checklist/dine-in-revenue-leak-audit-checklist/)
- Split checks: verify split parts sum to original — [Petpooja split/merge](https://blog.petpooja.com/operations-workflows/split-restaurant-bill-merge-tables-without-errors/)
- Aggregator margin squeeze and opaque deductions — see aggregator section ([YourStory](https://yourstory.com/2025/07/zomato-swiggy-vs-restaurants-online-food-delivery-ondc-rapido))

### Inferences
- The highest-value controls to build first: KOT-before-bill (no item served without KOT), mandatory cancel reason, owner PIN for comp/NC/discount above X%, reprint counter, post-print edit log, and a one-screen daily leakage summary sent to the owner's phone.

### Gaps
- No independent survey (non-vendor) quantifying leakage % in Indian restaurants was found.
