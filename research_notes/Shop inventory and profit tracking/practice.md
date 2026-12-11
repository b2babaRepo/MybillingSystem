# How retailers and Indian small shops manage inventory and profit (as of 2 November 2026)

Evidence note: vendor pages are labelled "(vendor claim)". Search summaries were the main input; only the Accountune page was opened in full. Treat exact wording and menu paths as needing a check against the live page.

## How do organised retailers and ERPs handle purchasing, stock, costing, shrinkage, reorder, ABC and profit?

### Takeaway
ERPs share one chain: purchase order, goods receipt, stock ledger, costing, then count and adjust. Average cost is the common and simplest default. I could document system behaviour better than DMart or Reliance internal practice, which is largely undisclosed.

### Cited Findings
Costing
- TallyPrime offers At Zero Cost, Average Cost, FIFO, FIFO Perpetual, Last Purchase Cost, LIFO Annual and Perpetual, Standard Cost and Monthly Average Cost; Average Cost is the default — [Tally help](https://help.tallysolutions.com/tally-prime/inventory/stock-valuation-methods-tallyprime/)
- Under FIFO in Tally, rising prices raise closing stock value — [Tally help](https://help.tallysolutions.com/tally-prime/inventory/stock-valuation-methods-tallyprime/)
- Zoho Inventory uses FIFO and Weighted Average Cost; WAC is total value of available quantity divided by total quantity — [Zoho help](https://www.zoho.com/inventory/help/reports/inventory-valuation-reports.html). Its WAC Summary report shows how the average moves as stock arrives at different prices — [Zoho docs](https://zstatic.zohostatic.com/za/inventory/kb/items/inventory-wac-report.md)
- Odoo supports standard cost, AVCO and FIFO; AVCO smooths price swings but loses the link to individual receipts (partner blog, not Odoo docs) — [Odoo Experts](https://www.odooexperts.nl/en/blog/blog-70/how-does-inventory-valuation-work-in-odoo-302)
- Picking order is separate from the financial costing method (secondary source) — [Octura](https://octurasolutions.com/resources/12-odoo-features-that-reduce-inventory-carrying-costs)

Reorder, counting and ABC
- Tally allows reorder and minimum order levels with shortage reports (vendor claim) — [Tally](https://tallysolutions.com/ssa/features/inventory-management/)
- Odoo replenishment uses minimum and maximum quantities, multiples and a Buy route (third-party skill page, unverified) — [Skill page](https://claudeskills.info/skills/sickn33/agentic-awesome-skills/odoo-inventory-optimizer/)
- Cycle counting counts portions of stock on a rolling basis, with a common policy of A monthly, B quarterly and C twice yearly — [Cleverence](https://www.cleverence.com/articles/business-blogs/odoo-cycle-count-4729/)
- Tally stock ageing can group batches by expiry, manufacturing or purchase date once batch processing is on — [Tally help](https://help.tallysolutions.com/docs/te9rel66/Reports/Display_Inventory_Reports/Intro_Stock_Ageing_Analysis.htm)

Shrinkage
- Barometer data put India at 3.2% of sales in 2009 — [IFSEC](https://www.ifsecglobal.com/india-region/india-tops-retail-shrinkage-rate/). This is old and not grocery-specific.
- A 2024 report calls shrinkage disclosure "something of a taboo", cites V-Mart at 0.5% (FY24), and quotes the RAI chief calling up to 0.5% manageable against 1.5-2% globally — [Third Eyesight](https://www.thirdeyesight.in/tag/organised-retail/page/7/)
- An accounting firm blog gives 1-2% of sales, with grocery at the top, and says loose-item weighing and unlogged returns explain more than theft. No primary source is given — [Patron Accounting](https://www.patronaccounting.com/blog/stock-shrinkage-gross-margin-retail)
- The same source lists wrong goods receipts and unit-of-measure slips as causes, and suggests quarterly counts with monthly counts for high-risk categories — [Patron Accounting](https://www.patronaccounting.com/blog/stock-shrinkage-gross-margin-retail)

DMart benchmarks (FY26)
- Net profit Rs 3,224 crore against Rs 2,927 crore in FY25; EBITDA margin 7.8% against 7.9% — [DMart press release, 2 May 2026](https://nsearchives.nseindia.com/corporate/DMART_02052026173007_ASLPressRelease02052026.pdf)
- Standalone gross margin 14.30% against 14.14%; inventory days 33.2 against 31.4; payable days 7.2 — [ScanX](https://scanx.trade/stock-market-news/companies/avenue-supermarts-fy26-results-revenue-rises-15-9-to-66-968-cr/46523060). Conflict: [Quartr](https://quartr.com/events/avenue-supermarts-limited-dmart-investor-update_FYuEztZU) reports 29.2 days for FY26, and [Stockezee](https://www.stockezee.com/stocks/dmart/financials) shows 15.06% gross margin. Definitions probably differ.

### Inferences
- Moving weighted average per item is the best fit for a shop: one number per item, no batch layers, and a permitted method (see the last section).
- A simple ABC needs no formula: rank items by last 90 days' gross profit and call the top ones "important items". The cut-offs would be a product choice.
- Spot-count a few important items weekly rather than asking for a full stock-take. This adapts cycle counting.
- Do not apply ERP purchase orders as a required step. Shopkeepers ordering by phone from a salesman may only need "purchase bill entry" as the receipt.
- DMart's roughly 14% gross margin and 33 inventory days give a rough upper reference. Do not present them as kirana targets.

### Gaps
- Purchase order and goods receipt workflows in Tally, Zoho and Odoo were not confirmed from docs. Odoo scrap and official ABC handling also were not.
- No DMart or Reliance public source was found on GRN process, costing policy, shrinkage or expense allocation. The DMart annual report accounting policy note should be checked.
- No sourced method for allocating expenses to items or categories was found. No current grocery shrinkage figure for India was found.

## What do kirana apps offer for stock, purchases, suppliers and P&L, and on which screens?

### Takeaway
Stock summary, low-stock report, P&L and item-level profit are standard. Vyapar is broadest in what I found, and Khatabook is ledger-first with basic stock. I could not verify Marg.

### Cited Findings
| App | Stock | Reorder | Profit | Purchases and suppliers |
|---|---|---|---|---|
| Vyapar (vendor claims) | [Stock summary](https://vyaparapp.in/blog/?p=4124) with quantity and value | [Minimum quantity, warning during sale, red flag in item list, Low Stock Report](https://vyaparapp.in/guides/how-to-set-a-low-stock-alert-in-vyapar) | [P&L, item-wise, bill-wise and party-wise profit](https://vyaparapp.in/blog/vyapar-app-features/) | [Claims auto-created purchase orders at low stock](https://api1.vyaparapp.in/free/inventory-management-software/retail); workflow unverified |
| myBillBook (help docs) | [Stock Summary, Stock Detail; valuation with or without tax flows to P&L and Balance Sheet](https://knowledge.mybillbook.in/articles/0497559-how-to-choose-stock-value-with-or-without-tax-in) | [Low Stock Summary against reorder level](https://knowledge.mybillbook.in/articles/0497559-how-to-choose-stock-value-with-or-without-tax-in) | [Reports > Profit & Loss: revenue, expenses, gross and net profit by period](https://knowledge.mybillbook.in/articles/9707273-comprehensive-financial-reporting-daily-summary-balance-sheet-and-pandl-statement) | Purchase order flow not confirmed |
| Khatabook (listing) | [Live stock, history with sale and purchase prices](https://www.capterra.in/software/197475/khatabook) | [Low-stock alerts](https://apps.apple.com/us/app/id6633420817) | Not confirmed | Core is [customer credit, reminders, reports](https://apps.apple.com/us/app/id6633420817) |
| Marg | Not found | Not found | Not found | Not found |

- Comparable products: [Busy offers a Reorder Report](https://busy.in/accounting-software/retail-shop/kirana-store/) (vendor claim), and [LOGIC ERP lists expiry, batch, re-order and dump stock management](https://logicerp.com/retail/fmcg/kirana-stores-retail-software) (vendor claim)
- Vyapar's page mentions [fast and slow-moving items and dead stock](https://api1.vyaparapp.in/free/erp-software/inventory) (vendor claim)

### Inferences
- The with-tax or without-tax choice in myBillBook shows GST treatment of stock is a real user decision. Grocery Khata should set a sensible default by GST status rather than ask.
- A minimum set of screens is: item stock list, "buy soon" list, purchase bill entry, supplier dues, and a monthly profit page.

### Gaps
- Marg's features need its own docs or a demo. Plan-tier availability was not checked for any app.
- No independent usability review of these screens was found.

## What do shopkeepers actually track, what are typical margins, and what are the pain points?

### Takeaway
Reliable margin data is thin. Blended gross margin of about 8-15% is the working range, and all of it is indicative. Credit is the clearest tracked item; I found no large study of what is recorded for stock.

### Cited Findings
- Accountune bands (31 August 2026, vendor, unattributed, "indicative"): branded staples low to high single digits; packaged FMCG high single digits to mid teens; beverages and impulse low to high teens; personal care low teens to 20%; general merchandise mid teens and above; loose goods mid teens to 30%; blended gross high single digits to mid teens; net low single digits to low double digits — [Accountune](https://accountune.com/kirana-store-profit-margin)
- Others: "close 8-10%" gross — [India Retailing](https://www.indiaretailing.com/?p=46615); staples 5-8%, packaged foods 10-15% — [IIFL](https://www.iifl.com/index.php/blogs/gold-loan/kirana-store-business-plan-india)
- Rent is usually the largest fixed cost and staff second. Wastage and expiry are most underestimated because they never appear as a transaction. Credit older than 60 days is suggested as likely uncollectible — [Accountune](https://accountune.com/kirana-store-profit-margin)
- Many published figures mix gross margin with net profit — [Accountune](https://accountune.com/kirana-store-profit-margin)
- Survey of 200 stores: 26% struggled to learn or adopt new tools, 16% cited cost (VC-funded, 2022) — [Flourish](https://flourishventures.com/research/digitizing-the-corner-shop/india-spotlight/)
- Qualitative study: poor access, reliability and cost constrain adoption — [Seethamraju & Diatha, 2018](https://repository.iimb.ac.in/bitstream/2074/13997/1/Diatha_ACIS_2018.pdf)
- Trade credit is the most popular working capital source for grocery stores (student project) — [IIMB](https://repository.iimb.ac.in/handle/2074/19444?mode=full)
- Customers forgetting dues makes accounts hard to keep (industry coverage) — [Substack](https://finnsnmarks.substack.com/p/khatabook-bahi-khatas-in-a-digital)

### Inferences
- Likely pain points for design: typing item-level purchases, loose goods with no fixed unit, unrecorded wastage and home use, and confusing cash with profit.
- Supplier credit deserves equal weight with customer credit, given trade credit's role.
- Show profit as an estimate with a confidence hint, and ask for few inputs. Category-level margins may be easier than per-item cost for loose goods.

### Gaps
- No large measured study of kirana gross or net margin, or of paper record practices, was found. The full [Flourish PDF](https://flourishventures.com/wp-content/uploads/2023/04/FV-16245-DCS-Downloadable-India-FINAL-2022-10-26.pdf) was not read.
- No field data was found on shrinkage in kiranas.

## What is a simple shop P&L, and how are opening and closing stock valued for ITR-4 and 44AD?

### Takeaway
Use: sales, minus (opening stock + purchases - closing stock), gives gross profit; minus expenses gives net profit. For tax, value stock at lower of cost and net realisable value using FIFO or weighted average, consistently. ITR-4 asks for closing inventories and related balances, so 31 March figures matter even for presumptive filers.

### Cited Findings
- Income-tax Act, 2025 replaced the 1961 Act from 1 April 2026; Section 58 consolidates 44AD, 44ADA and 44AE; FY 2025-26 returns stay under the 1961 Act (secondary) — [TaxGuru](https://taxguru.in/income-tax/analysis-presumptive-taxation-section-58-income-tax-act-2025.html); [official section page](https://www.incometaxindia.gov.in/w/section-58-144)
- Limit Rs 2 crore, or Rs 3 crore if cash receipts are at most 5% of turnover; 6% and 8% rates continue (secondary; concordance tables can conflict) — [TaxGuru](https://taxguru.in/income-tax/presumptive-taxation-residents-1961-act-via-a-vis-2025-act.html)
- ITR-4 AY 2026-27 mandatory fields: E15 sundry creditors, E19 inventories, E20 sundry debtors, E21 bank balance, E22 cash in hand, as at 31 March 2026 (blog; confirm in utility) — [Taxheal](https://www.taxheal.com/?p=129364); bank balance is new — [A2Z Taxcorp](https://a2ztaxcorp.net/cbdt-makes-balance-with-banks-disclosure-mandatory-in-itr-4-for-ay-2026-27/)
- ICDS II: lower of cost and NRV; FIFO or weighted average for interchangeable items; retail method allowed for many rapidly changing items with similar margins, deducting an average gross margin percentage from sales value; no change of method without reasonable cause — [Taxheal](https://www.taxheal.com/icds-ii-income-computation-and-disclosure-standard-ii.html)
- Section 145A (1961 Act) requires purchases, sales and inventory to include tax, duty, cess or fee actually paid or incurred — [ITAT order](https://itat.gov.in/public/files/upload/1727959764-558%20Marine%20Business%20Associates.pdf). A change to closing stock should be mirrored in opening stock — [BCAJ](https://bcajonline.org/journal/s-145a-if-a-change-per-se-is-forced-upon-assessee-in-valuation-of-closing-stock-corresponding-adjustment-in-opening-stock-to-be-carried-out-for-consistency/)

### Inferences
Suggested monthly layout, with invented figures:

| Line | Rs |
|---|---|
| Sales | 3,00,000 |
| Opening stock | 2,00,000 |
| + Purchases | 2,70,000 |
| - Closing stock | 2,10,000 |
| = Cost of goods sold | 2,60,000 |
| Gross profit (13.3%) | 40,000 |
| - Rent, staff, electricity, other | 20,000 |
| - Stock damaged or expired, if not already in closing stock | 2,000 |
| - Credit written off | 1,000 |
| Net profit before owner's drawings and tax | 17,000 |

- If damaged stock is simply absent from closing stock, it is already inside cost of goods sold. Deducting it again double counts. Show it as a memo or move it out of cost.
- Owner's home use is not an expense; it reduces stock and should be recorded separately.
- This year's closing stock must carry forward as next year's opening stock, and the method should stay fixed.
- For a shop lacking per-item costs, the retail method gives a practical estimate: shelf value x (1 - average margin %). Whether it suits a mixed kirana, whose margins vary by category, needs a CA's view. Applying it by category is closer to the "similar margins" condition.
- The app should show GST registered and ITC-eligible treatment as a CA-reviewed setting, not a built-in tax conclusion.

### Gaps
- Whether ICDS II strictly applies to presumptive filers, and whether a presumptive filer needs a formal stock valuation, was not established. Books requirements under 44AA and its 2025 Act equivalent were not found.
- How 145A's inclusive rule works with GST input tax credit was not sourced. The 2025 Act equivalent section was not identified.
- Which receipts earn the 6% rate was not sourced here, and sources disagree or are unclear on audit and five-year lock-in under Section 58. The enacted text should be checked.
- ITR-4 field numbers for AY 2027-28 were not checked.
- A prior ITAT plea that ICDS II prevails over 145A is an argument, not a settled holding. This is general research, not tax advice.
