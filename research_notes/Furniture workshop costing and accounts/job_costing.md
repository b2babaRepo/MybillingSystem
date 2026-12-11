# Job Costing for Small Indian Furniture Workshops

## Bill of materials and wastage

### Takeaway
Workshops price solid wood by cft, plywood/board by sq ft or by the 8x4 ft (32 sq ft) sheet, and laminate, veneer and finish by sq ft. A planning wastage of about 8-12% on plywood/board is the only India-linked figure I found, and its source is weak.

### Cited Findings
- Standard Indian plywood sheet is 8 ft x 4 ft (32 sq ft). Duroply publishes a wardrobe cut-list calculator and tips on reducing wastage — [Duroply blog](https://www.duroply.in/blog/?p=5138)
- Plywood/board wastage 8-12% (attributed to NSDC carpentry training; the original was not verified). The same source warns against a single blanket wastage % and suggests a figure per material — [InfraLens wastage factors](https://infralens.in/knowledge/construction-material-wastage-factors-india)
- Price ranges (InfraLens, Oct 2026, aggregated from dealers and listings). Commercial 19mm MR plywood ₹65-90/sq ft by city. Laminate 1mm ₹80-250/sq ft. Veneer finish ₹150-600/sq ft. PU paint on ply ₹200-400/sq ft. Teak by grade: Burma ₹5,000+/cft, CP ₹3,500-4,500/cft, Malaysian ₹2,500-3,500/cft — [InfraLens wood prices](https://infralens.in/prices/wood)
- Teak (sagwan) city rates: Varanasi ₹3,459/cft (range ₹2,653-4,264), Noida ₹3,760, Coimbatore ₹3,610, Ahmedabad ₹3,348 — [InfraLens Varanasi](https://www.infralens.in/prices/wood/varanasi)
- Sheesham is often sold per kg or per piece, and some sellers quote per sq ft for custom furniture — [Interior Company](https://www.interiorcompany.com/in/trends/teak-wood-vs-sheesham)
- Raw materials typically make up 45-55% of revenue in a furniture unit (timber, ply, MDF, hardware, upholstery) — [Finline DPR guide](https://finline.in/project-report/furniture-unit)
- A practitioner forum reports adding no more than 10% for waste on solid lumber — [Fine Woodworking forum](https://www.finewoodworking.com/forum/measuring-lumber)
- Sawdust is the largest share of carpentry-shop wood waste, followed by wanes and offcuts (Sri Lankan study) — [SJP journal](https://journals.sjp.ac.lk/index.php/fesympo/article/view/5327/3981)

### Inferences
- In the app, a BOM line could be: item, unit (cft / sheet / sq ft / kg / piece / litre), qty, rate, wastage %, with defaults by material (for example ply 10%, solid wood 15-25% because of log/plank conversion loss). The solid-wood figure is my assumption and is not sourced.
- Sheet-based ply costing is better than sq-ft costing: count whole sheets used, and keep offcuts as stock.

### Gaps
- No sourced India figures for foam (density/kg), sofa fabric per seat, hardware kits, adhesive (Fevicol) or polish consumption per product.
- No sheesham/mango/neem cft benchmark. Solid-wood wastage % is not sourced.

## Labour costing

### Takeaway
Skilled carpenter day rates in 2026 are roughly ₹750-1,050/day in tier-2 cities, and monthly pay is ₹14k-39k. I found no published piece rates (per chair, per sofa seat), so these have to be captured from each workshop.

### Cited Findings
- Jaipur: skilled carpenter ₹910/day for an 8-hr shift (range ₹756-1,064); unskilled labour ₹618/day; updated 24 Oct 2026 and inferred from listings — [InfraLens Jaipur labour](https://infralens.in/prices/labour/jaipur)
- Carpenters and joiners in India: ₹14,348-39,466/month (2025) — [WageIndicator](https://prd.wageindicator.org/en-in/work-in-india/role-and-pay/india-carpenters-and-joiners)
- Upholsterers: ₹16,723-28,465/month (2025) — [WageIndicator upholsterers](https://prd.wageindicator.org/en-in/work-in-india/role-and-pay/india-upholsterers-and-related-workers)
- A sofa-lining job (Lucknow, 2023) paid ₹18-20k/month — [TeamLease](https://www.teamlease.com/jobs/sofa-set-lining-work-recruitment-in-lucknow-416558)
- Small shops often under-cost labour because they use the bare wage rather than the fully loaded cost (one blog estimates 20-30% under-costing; unverified) — [Beancount upholstery guide](https://beancount.io/blog/2026/07/13/upholstery-reupholstery-shop-bookkeeping-guide)

### Inferences
- The app should support three labour modes per job:
  1. daily-wage: days x rate, logged per karigar per job
  2. piece-rate: units x rate per product/stage, e.g. a per-seat rate for sofas
  3. contract/thekedar: a lump sum per job
- Overtime can be entered as extra half-days or hours x (day rate/8 x multiplier).
- Allocation: a simple daily attendance sheet tagging each karigar's day (or half-day) to a job number.
- Per-seat labour can be estimated as monthly wage ÷ seats completed per month. This method was suggested by the search synthesis and is not a published norm.

### Gaps
- No sourced piece rates for chairs, beds, wardrobes or sofa seats, and no published overtime norms for this sector. Field interviews in clusters (Saharanpur, Jodhpur, Kirti Nagar Delhi) are needed.

## Machine costing

### Takeaway
Use the standard cost-accounting machine hour rate: depreciation/hr + power/hr + repairs/hr, with standing charges added separately. Woodworking machinery is depreciated at about 15% WDV for tax.

### Cited Findings
- Machine hour rate = machine running costs ÷ expected operating hours. Depreciation/hr = (cost − scrap) ÷ life hours. Power = units/hr x tariff (ICAI example: 25 units at ₹5). Repairs over the machine's life are spread over its hours. Fixed/standing charges ÷ normal hours — [ICAI Overheads lecture](https://live.icai.org/bos/vcc-2nd-batch-recorded-lectures/pdf/Overheads.pdf); [SRCC question bank](https://srcc.edu/sites/default/files/Overhead_Question%20Bank_B.Com_.(H)_SEM_IV_Paper_BCH4.1_COST_ACCOUNTING_MODULE_8.pdf)
- Machine price ranges:

  | Machine | Price range |
  |---|---|
  | Band/table saw | ₹60k-2L |
  | Planer | ₹50k-1.5L |
  | Router/shaper | ₹40k-1L |
  | Panel saw | ₹1.5-5L |
  | Edge bander | ₹80k-3L |
  | Hot press | ₹1-4L |
  | Spray booth | ₹80k-2.5L |
  | Compressor | ₹20-60k |

  Total for a small unit is ₹3-10L, and for a medium unit ₹10-30L. Depreciation is about 15% WDV under the Income Tax Act — [Finline](https://finline.in/project-report/furniture-unit)
- UP MSME pre-feasibility report for a wood furniture unit: project cost ₹13.66 lakh, about 2,000 sq ft, turnover about ₹151 lakh at full capacity (the PDF text could not be extracted for line items) — [UP MSME report](https://msme1connect.up.gov.in/Projectreport/Project%20Report638665867034417172.pdf)

### Inferences
- For tiny shops, a simpler method works: monthly machine cost (depreciation/12 + maintenance) folded into overhead and allocated per labour-day. A machine-hour rate is only worth it for CNC routers, panel saws and edge banders, where usage differs a lot between jobs.

### Gaps
- No sourced CNC router prices, kWh per machine hour, or commercial/industrial tariff figures in this pass. Check the state DISCOM tariff orders.

## Overheads

### Takeaway
Rent, electricity, transport and packing are usually lumped together and spread over jobs. The simplest defensible base is overhead per labour-day (or per labour-hour).

### Cited Findings
- Spreading overhead as a flat % of revenue distorts job margins. Using a labour-hours driver and splitting overhead into fixed and variable parts is preferred — [Intuit job order costing](https://www.intuit.com/enterprise/blog/pricing/job-order-costing)
- A custom-table example was underpriced because utilities, tool depreciation and admin were left out — [Intuit](https://www.intuit.com/enterprise/blog/pricing/job-order-costing)
- If the overhead rate is set from overestimated labour hours, overhead ends up under-applied — [Chron](https://smallbusiness.chron.com/manufacturing-overhead-may-underapplied-70533.html)

### Inferences
- Overhead rate = (monthly rent + electricity bill + helper/admin salaries + machine depreciation + misc) ÷ productive labour-days in the month. Each job then gets labour-days x that rate.
- Transport and packing should be direct per-job costs, not overhead.

### Gaps
- No India-specific data on workshop rent per sq ft or typical monthly electricity bills.

## Costing method, pricing, advances and WIP

### Takeaway
To-order furniture fits job costing. Stock lines (for example, 10 identical chairs) fit batch costing, with a standard cost per design derived from past jobs. Pricing is cost-plus, the customary advance is 50%, and the balance is due before dispatch.

### Cited Findings
- Gross margin 25-40%; net 12-20% by years 3-4 at 65-70% capacity utilisation — [Finline](https://finline.in/project-report/furniture-unit)
- A Chennai carpentry workshop takes a 50% advance, with 6-9 months delivery — [IndiaMART Sakthiganapathy Furniture](https://m.indiamart.com/shaktiganapati)
- A Jodhpur manufacturer asked for 50% advance and 50% before dispatch (forum post) — [HiFiVision](https://www.hifivision.com/threads/anyone-who-resides-in-jodhpur.14010)
- Tracking actual bench hours per piece type improves estimates — [Beancount](https://beancount.io/blog/2026/07/13/upholstery-reupholstery-shop-bookkeeping-guide)

### Inferences
- Suggested app flow: Quote (BOM + labour estimate + overhead + margin %) → Order with advance → Job card with stages (cutting, frame, upholstery/polish, fitting, delivery) → actual material issues and labour logs → close the job showing estimated vs actual cost and profit.
- WIP value = materials issued + labour logged + overhead applied on open jobs.
- Standard cost per design can be the average of the actuals from the last N jobs for that design.

### Gaps
- No ICMAI furniture-specific guidance located. No Indian YouTube or blog sources on this were found in this pass.

## Common mistakes

### Takeaway
The recurring failures are: leaving out overhead and machine wear, costing labour at the bare wage, using a flat overhead %, and never comparing the estimate with the actual cost.

### Cited Findings
- Labour costed at the bare wage; leaving out utilities, depreciation and admin; flat-% overhead allocation — [Intuit](https://www.intuit.com/enterprise/blog/pricing/job-order-costing); [Beancount](https://beancount.io/blog/2026/07/13/upholstery-reupholstery-shop-bookkeeping-guide)
- "Unless you properly account for overhead on job bids, you are just guessing" — [Textiles.org](https://www.textiles.org/2019/10/04/dont-overlook-overhead/)
- Underquoting tips from a small-business advisory body — [Small Business WA](https://www.smallbusiness.wa.gov.au/blog/3-tips-avoid-underquoting)

### Inferences
- Other likely India-specific mistakes, my inference and not sourced: ignoring wastage and offcuts, not charging for design changes made mid-job, mixing household and shop cash, not tracking advances against jobs, and ignoring the cost of wood price rises during long delivery windows.

### Gaps
- None of the sources studied Indian workshops specifically.
