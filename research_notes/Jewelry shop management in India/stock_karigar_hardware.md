# Jewellery shop inventory in India: stock by weight and piece, karigar job work, tags, scales and loss controls

Scope note: India only, current practice 2025–2026. Billing formulas and legal rules are covered only where they shape stock data. Most sources are Indian jewellery software vendors (Tally, BUSY, Marg, myBillBook, JSoft, Joolet, GoClixy/Fyond) and hardware sellers (IndiaMART, Hindustan Scale, iScale, Indian Barcode Corporation). These are marketing or help pages, so they show which features are common in the market but not how widely each is actually used. Independent trade-press sources (Retail Jeweller India) mostly returned HTTP 403 when fetched, and TallyPrime's jewellery guide did too.

## Stock keeping: tagged pieces vs loose metal by weight; daily tally, counters and trays

### Takeaway
Indian jewellery stock runs two ledgers side by side. (1) Finished ornaments are tagged one piece at a time, and each tag holds gross weight, stone weight, net weight, purity, design or category, making charge, HUID and a barcode. (2) Loose metal (bullion, old gold, scrap, karigar balances) is kept by weight and purity, usually converted to fine (24K-equivalent) grams. Stock is tallied by counter or tray, and the check is on both piece count and total gross weight.

### Cited Findings
- Fields carried by a single ornament, as one vendor lists them: gross weight, net weight, purity, stone weight, making charges, design code, HUID or hallmark details, and a barcode tag. Barcode tags let staff "identify the exact ornament during billing and stock checking" — [myBillBook](https://mybillbook.in/blog/choose-jewellery-billing-software-inventory-management/)
- Software subtracts stone weight from gross weight to get net metal weight — [myBillBook jewellery billing](https://mybillbook.in/s/?p=28838); also [Marg](https://margcompusoft.com/m/jewellery-billing-management-2026-complete-guide-to-boost-profits/)
- Odoo's jewellery module records gross weight, net weight and stone weight at every stock movement — [Cybrosys/Odoo jewellery](https://www.cybrosys.com/odoo/industries/jewelry-and-watch-retail/)
- BUSY's jewellery module tracks stock by metal, purity, design and weight, and includes physical stock verification and date-wise gold rates — [BUSY gems & jewellery](https://busy.in/gems-and-jewellery/)
- JSoft's ERP lists counter-wise stock management, a daily counter stock report and physical stock verification — [JSoft Extreme](https://alphaebarcode.com/jsoft-extreme-wholesale-erp)
- According to TallyPrime's guide (search snippet only, the page returned 403), a stock summary can show how many items are on a tray along with the total metal weight in the vault. TallyPrime also tracks gold and silver stock by weight, not only by piece count — [TallyPrime guide](https://tallysolutions.com/business-guides/manage-gold-stock-making-charges-hallmarking-gst-tallyprime/); [Tally jewellery inventory](https://tallysolutions.com/inventory-management-software/jewellery/)
- Lot-wise tracking (optional) appears in vendor lists next to barcode/QR printing and gross/net weight fields — [myBillBook](https://mybillbook.in/s/?p=28838)
- Old gold taken in exchange is recorded with weight, purity, rate and agreed value. The total old gold weight held for reprocessing is tracked as stock, separate from finished goods — [Fyond (formerly GoClixy) buyer's guide](https://fyond.com/blog/best-jewellery-shop-software-india-buyers-guide)
- For the metal register, gold below 24K is converted to 24K equivalent. Example: 1,000 g of 22K scrap equals 916.6 g of 24K — [Terra Insight](https://www.terra-insight.com/insights/wastage-loss-gold-jewellery-manufacturing-inventory-reconciliation)
- With RFID, stock is counted twice a day, at opening and closing. One example is Bhima & Brothers, which used handheld readers at the start and end of the day — [SecureIDNews](https://www.secureidnews.com/news-item/indian-jewelry-retailer-deploys-rfid-solution/); [RFID Journal](https://www.rfidjournal.com/?p=81856)

### Inferences
- Suggested data model: a `Tag/Piece` entity (tag_no, barcode/QR value, optional RFID EPC, metal, purity/karat, category, design_code, gross_wt, stone_wt, net_wt, making type and value, wastage %, HUID, counter_id, tray_id, lot_id, source (purchase, karigar receipt, opening stock), status (in stock, on approval, sold, melted, returned to supplier), photo) and a weight-based `Metal Account` keyed by metal and purity (fine-gram balance per location, vault, karigar or refiner). Each tag status change should also record a weight movement, so the gram-wise stock summary always matches the sum of tags.
- A daily tally needs one record per counter or tray: expected piece count and gross weight, scanned or counted pieces and weight, and a list of tags that are missing or extra.
- Non-tagged "lot" items (small studs, chains sold by weight from a box) need a lot record holding total pieces and total weight, which goes down with each sale.

### Gaps
- No independent source found on how many small Indian shops tag every piece versus keeping weight-only stock. Small rural shops very likely run on paper or weight registers, but this is unverified.
- The detailed TallyPrime and Retail Jeweller India pages could not be fetched (403).

## Tags and labels: dumbbell/butterfly tags, what is printed, printers, RFID

### Takeaway
Jewellery tags are small thermal-transfer "dumbbell" or "barbell" labels that loop around the piece. They carry a tag number, a barcode or QR code, gross and net weight, and purity, printed on desktop barcode printers such as the TSC TE244 or TTP-244 Pro (about ₹10,300–12,000 on IndiaMART) or Zebra models. RFID (UHF Gen2) jewellery tags and RFID trays are sold in India and used by larger chains for counting a whole tray at once and for security. They are not standard in small shops.

### Cited Findings
- Barcode/QR labels with gross weight, net weight and purity, plus "RFID audit compatibility" for scanning a whole tray — [myBillBook](https://mybillbook.in/s/?p=28838)
- Another vendor's tags carry weight, stone details and labour cost for each item — [myBillBook blog](https://mybillbook.in/blog/?p=10066)
- Dumbbell labels about 20 x 20 x 15 mm sold with a TSC TC300 thermal-transfer printer and resin ribbon (a UK seller). Dumbbell tags are described as suitable for barcodes, QR codes, prices and product details on Zebra, TSC, TVS and Citizen printers — [AM Labels](https://amlabels.co.uk/jewellery-solution-tsc-tc300-thermal-transfer-printer-labeldirect-basic-software-20-x-20-x-15mm-dumbbell-jewellery-labels-quantity-4-000-1-x-83-x-74m-resin-ribbon-aml-jwls2.html)
- The common Zebra barbell jewellery label is 2.2" x 0.5" (about 3,510 per roll) — [LabelValue](https://www.labelvalue.com/zebra-jewelry-labels-barbell-labels-lv-17757.html). Zebra's documentation says barbell tags need label height, gap and offset set in dots, because of the gap in the middle of the tag — [Zebra EPL jewel](https://support.zebra.com/cpws/docs/eltron/epl_jewel.htm)
- One seller fits a 2D barcode about 3/8" square onto a small barbell label — [Square seller community](https://www.sellercommunity.com/t5/Developer-Discussions/Jewelry-Labels/td-p/148535)
- TSC TE244 (203 dpi, about 4.25" print width) priced at ₹10,500–12,000 per piece on IndiaMART; TTP-244 Pro at about ₹10,300 — [IndiaMART DH IT Solutions](https://m.indiamart.com/dhitsolutions/barcode-printer.html); [IndiaMART Bright Technology](https://m.indiamart.com/bright-technology-mumbai); [IndiaMART D K Enterprises](https://m.indiamart.com/dkenterprisesindore/barcode-label-printer.html)
- RFID jewellery label tag sold in India (Mindware, via Indian Barcode Corporation): UHF 840–960 MHz, EPC Class 1 Gen 2 / ISO 18000-6C, Alien Higgs-3 chip, 512-bit memory, paper label, single use, about 5-year life, price on request. Listed uses include counting many pieces in bags or trays — [Indian Barcode Corporation](https://indianbarcodecorporation.com/rfid-jewellery-label-tags). RFID hard tags are also sold — [Indian RFID](https://www.indianrfid.com/rfid-jewellery-hard-tags)
- SreeThangam Jewellery (The Chennai Silks group) uses RFID-enabled trays. Placing an item on the tray pulls up its weight, wastage and carat details, which speeds up checkout — [IndiaRetailing](https://www.indiaretailing.com/?p=167159); [Retail Jeweller India](https://retailjewellerindia.com/sree-thangam-specialises-in-traditional-style-gold-and-diamond-jewellery-and-recently-launched-its-latest-uncut-diamond-jewellery-collection-sahanas)
- Bhima & Brothers (South India, older case) linked RFID tags to handheld readers and POS billing at one of its five stores, updating stock when an item sold — [RFID Journal](https://www.rfidjournal.com/?p=81856)
- An earlier Indian pilot (Jewelex, Mumbai, 2008) used active tags for high-value pieces and passive tags for lower-value ones, with exit alarms — [RFID Journal](https://www.rfidjournal.com/?p=81978). Another system sounds an alarm if a tag is removed without proper deactivation — [SecureIDNews](https://www.secureidnews.com/news-item/indian-jewelry-retailer-deploys-rfid-solution/)
- Jewellery RFID tags use an insulating layer or a "flag" antenna so they still read when packed tightly on metal trays — [Electronics Online](https://www.electronicsonline.net.au/content/components/article/rfid-technology-for-jewellery-inventory-management-264713011)
- A vendor blog claims "80–90% faster stock audits" with no source behind it, so treat it as unreliable — (blog surfaced in search; not cited as fact)

### Inferences
- Minimum tag print layout for the app: shop short name, tag number (human-readable), barcode (Code128) or QR, gross wt, net wt (or stone wt), purity (22K/916, 18K/750), and optionally a making code or HUID. Price is usually left off gold tags because the rate changes daily. That fits the tags showing weights rather than prices in the sources above.
- Support both 1D barcode and QR. QR fits better on small dumbbell tags.
- RFID should be an optional field (EPC per tag) plus a "bulk scan reconcile" screen, aimed at mid-size and large shops. Small shops will use barcode scanning per tray.
- Printing: generate TSPL (TSC) and ZPL/EPL (Zebra) templates, or print through the Windows driver. Allow configurable label sizes, since dumbbell dimensions differ by supplier.

### Gaps
- No source found for Indian prices of dumbbell tag rolls or RFID tags per piece, or for Godex printer use in Indian jewellery shops specifically.
- No source confirmed recent RFID rollouts at Tanishq, Senco, Malabar or Kalyan. Adoption figures are not available.
- No source found specifically on "butterfly" tag usage in India.

## Weighing scales: precision, brands, software link, stamping

### Takeaway
Shop counters mostly use jewellery scales that read to 0.01 g (10 mg). 0.001 g (1 mg) balances are used for small items and stones. Indian brands sold include Hindustan Scale, iScale and UP Scales, all offering Legal Metrology–stamped models with RS-232 or USB output that billing software can read. Vendors say stamping must be renewed yearly.

### Cited Findings
- Hindustan Scale JEWE2000/JEWE2001: 2–3 kg x 10 mg jewellery scales, with print key/printer output. Each JEWE2000 comes with a stamping certificate, and the Legal Metrology stamp on a new scale is valid for 1 year — [Hindustan Scale JEWE2000](https://www.hindustanscale.com/product/jewellery-weighing-scale-jewe2000/); [JEWE2001](https://www.hindustanscale.com/?p=17530)
- Hindustan LAB300: 300 g x 0.001 g, Legal Metrology stamped, RS-232 output, battery backup. Hindustan says its RS-232 systems work with most third-party software — [Hindustan Scale](https://www.hindustanscale.com/)
- iScale Cerkel i-34: 300 g x 0.001 g with RS-232, marketed for gold jewellery, about ₹16,999. Some iScale 0.01 g models are marked "Not A Legal Scale for Commercial use" — [iScale India](https://iscaleindia.com/?p=12052)
- UP Scales recommends 0.01 g for gold jewellery and 0.001 g for small items and gemstones. Its precision balances connect over RS-232 or USB, and it says all commercial scales need a legal metrology stamp — [UP Scales blog](https://upscales.buyweighingmachine.com/blog/jewelry-gold-weighing-scales-0001g-accuracy-for-precious-metals-up-scales-delhi-ncr)
- SRS360 pocket scale: 600 g x 0.01 g with tola and carat units — [Hindustan Scale SRS360](https://www.hindustanscale.com/product/srs360-precision-scale/)
- Jewellery billing vendors describe a direct scale link (USB or Bluetooth) so weight goes into the bill or tag without typing, and list net/gross/stone/purity-adjusted weight modes — [DEV Community jewellery software](https://dev.to/jewellery_software/can-jewellery-software-integrate-with-digital-weighing-scales-57fe); [myBillBook](https://mybillbook.in/s/?p=28838)
- A general scale-integration pattern: auto-print when the scale reports a stable weight — [Hindustan auto-printing](https://www.hindustanscale.com/auto-printing-label-printing/)

### Inferences
- The app needs a "read weight from scale" service. A desktop or bridge app reads RS-232 or USB-CDC serial data (usually ASCII lines with a stable/unstable flag and the weight in grams) and pushes it to the tag-creation, billing and karigar-receipt screens. Web Serial API (Chrome) is one browser route. Store `weight_source = scale/manual` and the scale ID on each weight entry for audit.
- Weight precision fields: store grams to 3 decimals (mg). Stones are in carats (1 ct = 0.2 g) to 2–3 decimals.
- Keep a scale master with stamping certificate number and expiry date, and show a renewal reminder.

### Gaps
- The yearly re-stamping period and the stamping rules come from vendor pages only. No official Legal Metrology source was fetched (legal detail is outside this scope anyway).
- No public spec found for the serial output formats of Indian jewellery scales. These vary by model.

## Karigar job work: issue, receipt, wastage, labour, metal balance, melting

### Takeaway
Each karigar has a running fine-metal account. The shop issues gold (fine bullion or old gold) by weight and purity against a job card or challan. The karigar returns finished pieces plus scrap, which are weighed and purity-checked. The difference is set against an agreed wastage allowance by design type, and labour is paid per gram or per piece. Anything left over stays as the karigar's metal balance. Old gold goes through melting and refining, with a recorded melting loss.

### Cited Findings
- Issue record: karigar name, gold weight issued, purity, date. Return record: weight returned as finished pieces plus scrap, with a purity check. Variance: issued vs returned weight, separating legitimate wastage from excess. One karigar can have several open orders. History helps spot karigars with consistently high wastage. Untracked issued gold "can be substituted with lower-purity material, retained in excess quantities, or simply lost" — [Fyond buyer's guide](https://fyond.com/blog/best-jewellery-shop-software-india-buyers-guide)
- Each karigar is treated as a running fine-gold loan account (issued vs returned) — [Sunpasal/vendor via search](https://jewellery-landing.pages.dev/). Joolet lets the shop control loss by percentage or "touch" — [Joolet](https://joolet.com/?p=2700)
- TallyPrime's Issue Variance and Receipt Variance reports compare issued and received quantities against each job work order — [Tally jewellery](https://tallysolutions.com/accounting-software/jewellery/)
- Job card fields: metal issued, purity, weight, agreed wastage allowance and labour rate. After the finished receipt is weighed, labour is calculated and the karigar ledger updated. Advances and payments are posted to the same job card. Worked example: 100 g issued, 98.3 g returned, 1.7 g loss within a 2% allowance — [Cake.me karigar management](https://www.cake.me/portfolios/jewellery-karigar-management) (practitioner portfolio; treat as indicative)
- Wastage bands by design type (industry benchmarks, not statutory): machine-made plain chains/mangalsutra 1–2%; standard cast 2–4%; handmade light/temple/simple filigree 4–6%; heavy filigree/meenakari/kundan/hand-set diamond 6–8%. No BIS or CBIC norm exists — [Terra Insight](https://www.terra-insight.com/insights/wastage-loss-gold-jewellery-manufacturing-inventory-reconciliation)
- Melting loss is typically 0.3–0.7% (0.3% for fresh 24K, 0.5% for scrap in an efficient furnace, 0.7% in an older gas furnace), recorded on the refiner's assay certificate — [Terra Insight](https://www.terra-insight.com/insights/wastage-loss-gold-jewellery-manufacturing-inventory-reconciliation)
- Reconciliation per challan: input (24K equivalent) = output + making wastage + melting loss + karigar retention. A leftover gap is unexplained. Noise threshold is about 0.3–0.5% of input, and anything outside the band is flagged. Example: 1,000 g issued, 928 g out, 60 g declared wastage, 12 g (1.2%) unexplained — [Terra Insight](https://www.terra-insight.com/insights/wastage-loss-gold-jewellery-manufacturing-inventory-reconciliation)
- Records listed: job-work challan register (input, target output, permitted wastage, retention, conversion factor); karigar-signed weighing certificates; refining assay certificates; design master with a wastage band per SKU; karigar master (PAN, GSTIN, labour arrangement); HUID lot master linking each piece to its challan — [Terra Insight](https://www.terra-insight.com/insights/wastage-loss-gold-jewellery-manufacturing-inventory-reconciliation)
- Indicative labour rates per gram (vendor blog): ₹200–400 for simple, ₹400–700 for medium, ₹800–1,500+ for intricate. One trade report says artisan wages are sometimes measured as a share of weight lost in manufacture — [Joolet manufacturing costs](https://joolet.com/?p=625); [Retail Jeweller India](https://retailjewellerindia.com/manufacturers-discuss-impact-of-low-labour-to-artisans-suggest-measures-to-curb-the-outcome) (snippet only, page 403)
- Wastage % is stored per product type (casting, handmade, machine-made) — [Fyond](https://fyond.com/blog/best-jewellery-shop-software-india-buyers-guide)
- Vendors list karigar management as "issue + receive + wastage + labour bill auto-calc" — [Fyond/GoClixy HUID guide](https://saas.goclixy.com/blog/jewellery-shop-billing-huid-gram-pricing-india)
- (Tax context only, for other researchers) Section 143 CGST one-year return for job-work inputs, ITC-04 quarterly with a loss/waste column — [Terra Insight](https://www.terra-insight.com/insights/wastage-loss-gold-jewellery-manufacturing-inventory-reconciliation)

### Inferences
- Entities:
  - `Karigar` (name, phone, address, PAN, GSTIN optional, default labour type, default wastage %)
  - `JobOrder/Challan` (no., date, karigar, design/category, target pieces and weight, due date, allowed wastage %, labour rate and type per gram/per piece/fixed, status)
  - `Issue lines` (metal, purity, gross wt, fine wt, source: bullion/old gold/lot, plus stones issued with count and carat)
  - `Receipt lines` (each finished piece: gross, stone, net wt, purity tested, optionally auto-creating a tag; plus scrap/dust returned with weight and purity)
  - `Settlement` (allowed wastage fine wt, actual loss, excess loss charged to the karigar in fine grams or cash, labour amount, payments/advances)
  - `Karigar fine balance` (running fine grams owed either way, per metal)
- Fine weight = gross weight x purity/24 (or touch %/100). All karigar balances should be kept in fine grams so different karats can be compared.
- Melting/refining batch: input lots (old gold weights and purities), output bar weight and assay purity, melting loss, refiner name and certificate number. The output goes into the bullion account.
- Alerts: open job orders past due, wastage above band, karigar balance above a threshold.

### Gaps
- No primary source (karigar or trade body) gives typical labour per piece for silver work, or how "touch"-based settlements are agreed locally (e.g. 91.6 touch issued against 92 touch returned). These practices vary by region and were not documented.
- YouTube walkthroughs were not checked.

## Diamonds and stones: carat weight, certificates, stone details per piece

### Takeaway
Each tagged piece needs one or more stone lines. For diamonds these carry carat weight, count, shape, colour, clarity, cut and certificate lab and number (IGI or GIA). Coloured or semi-precious stones need weight in carat or grams and a rate. Stone weight is subtracted from gross weight to get net metal weight.

### Cited Findings
- Jewellery software keeps certificate details such as lab name, certificate number, cut, colour, clarity and carat weight, plus the grading report for each stone — [DEV Community](https://dev.to/jewellery_software/can-jewellery-software-manage-certifications-and-lab-reports-for-diamonds-and-gemstones-6m3)
- The report number is the lookup key. Jewel360 auto-fills stone details from GIA and allows manual entry when there is no certificate — [Jewel360 stone management](https://knowledge.jewel360.com/article/stone-management-for-jewel360)
- A sample IGI report shows carat 0.80, colour I, clarity VS1, cut Excellent, plus polish, symmetry, fluorescence and report number. IGI laser-inscribes the report number on the girdle — [IGI jewelry reports](https://www.igi.org/reports/jewelry-reports/); [IGI sample PDF](https://pdf.igi.org/ID631497393.pdf)
- Stone weight deducted from gross weight to give net gold weight — [myBillBook](https://mybillbook.in/s/?p=28838)

### Inferences
- `StoneLine` per tag: stone type (diamond/CZ/ruby/emerald/polki/kundan/pearl), natural or lab-grown flag, count, carat weight, weight in grams for deduction (ct x 0.2), shape, size or sieve, colour, clarity, cut, certificate lab, certificate number, certificate PDF or photo, rate per carat, stone value.
- The lab-grown flag matters because both natural and lab-grown diamonds carry IGI reports.

### Gaps
- Found no India-specific source on how small shops record mixed small diamonds (melee) by sieve size and total carat. Those are usually entered as a total carat weight and count per piece, but this is unverified.

## Silver stock and articles sold by weight vs by piece

### Takeaway
Silver is kept by weight like gold. It is sold either at a per-gram rate plus a per-gram or per-piece making charge, or at a fixed per-piece price for standard articles such as utensils and coins. The software needs to handle both modes for each item.

### Cited Findings
- Example of a per-gram rate plus a fixed per-piece making charge: ₹109.6/g silver rate with ₹300 making per piece (Indore, 4 Dec 2025) — [TallyAtCloud](https://www.tallyatcloud.com/article/silver-price-in-madhya-pradesh-indore-bhopal-markets-on-4-december-2025-how-to-record-silver-rates-in-tally-prime-complete-guide/515/0/1)
- Formula seen in a Lajpat Nagar guide: (silver rate x weight) + making + GST, with making charged per gram in one example and per piece in another — [TallyAtCloud Lajpat Nagar](https://tallyatcloud.com/articles/silver-prices-in-lajpat-nagar-29-november-2025-complete-area-wise-rates-how-to-implement-silver-rates-in-tally-prime)
- On wholesale listings, silver articles are priced per piece, sometimes with weight stated (e.g. a 397 g statue at ₹47,240/piece) — [IndiaMART silver articles](https://m.indiamart.com/impcat/silver-articles.html)
- Making can be a flat amount per piece, a percentage or a per-gram charge — [Tally jewellery](https://tallysolutions.com/accounting-software/jewellery/)
- Silver jewellery needs its own HSN code — [Fyond](https://fyond.com/blog/best-jewellery-shop-software-india-buyers-guide)

### Inferences
- Item setting `sale_mode = by_weight | by_piece`. By-weight items are tagged with weight like gold. By-piece items (fixed-price silver coins, gift articles, imitation or fashion jewellery) behave like normal barcode stock with quantity, and an optional reference weight is still recorded for the silver balance.
- Silver purity values: 999, 925 (sterling), and lower "touch" for local articles.

### Gaps
- No authoritative source on how common each mode is. This is market practice that varies by region.

## Theft/loss controls: approval (memo) out to customers, daily opening/closing counts

### Takeaway
Pieces sent "on approval" go out on an approval challan. The piece's tag status changes so it drops out of saleable stock but stays in the shop's ownership. The approval is later converted to a sale or returned and re-checked by weight. This, together with tray or counter counts at opening and closing and weight checks, is the main loss control.

### Cited Findings
- Marg's approval entry: Transactions > Sale > Approval, with date, party, an auto-generated challan number, item type and item, item description, quantity and rate. The entry serves as proof of delivery and reduces stock — [Marg help](https://care.margcompusoft.com/margerp/jewellery/1859/1/how-to-create-approval-entry-in-jewellery-setup-of-marg-software)
- Memo-out stock is still owned by the vendor but temporarily unavailable for sale. On return, the status moves from Memo Out back to stock — [Valigara help](https://help.valigara.com/support/solutions/articles/17000148994) (not India-specific, but the same pattern)
- Approval items carry an expected return date, with flags for late returns and records of damage or weight loss on return — [DEV Community](https://dev.to/jewellery_software/how-does-the-system-manage-approval-items-returned-late-or-damaged-697)
- Approvals are also given to agents and wholesalers and tracked the same way — [Hashnode](https://hashnode.com/posts/can-jewellery-software-track-approval-items-given-to-wholesalers-or-agents/6958f3036b0cc63b21a63289)
- Stock received on approval from a supplier is sent back with a separate "Return Appro" function rather than a manual stock adjustment — [Retail Edge](https://help.retailedgeconsultants.com/portal/en/kb/articles/return-appro)
- Opening and closing RFID stock counts (Bhima), exit alarms when a tag is improperly removed — [RFID Journal](https://www.rfidjournal.com/?p=81856); [SecureIDNews](https://www.secureidnews.com/news-item/indian-jewelry-retailer-deploys-rfid-solution/)
- Daily counter stock report and physical stock verification — [JSoft](https://alphaebarcode.com/jsoft-extreme-wholesale-erp)
- Manual counting errors increase the longer a count takes — [Electronics Online](https://www.electronicsonline.net.au/content/components/article/rfid-technology-for-jewellery-inventory-management-264713011)

### Inferences
- `Approval` entity: approval no., date, party (customer, agent or wholesaler), list of tags with gross and net weight at issue, expected return date, salesperson, and status per line (out, sold-converted, returned). On return, re-weigh and flag any weight difference above about 0.01 g.
- Also needed: supplier-side "approval in" (stock received on memo, tagged but marked supplier-owned).
- Daily controls: an opening count and a closing count per counter or tray (pieces and gross weight, scan or manual), counter handover between staff with sign-off, a missing-tag report, and a vault in/out register for trays moved at open and close.
- Every status change on a tag (counter move, approval, sale, return, melt, karigar re-work) should be written to an append-only movement log with user and time.

### Gaps
- No Indian source quantified shrinkage or described insurance-driven stock count rules. CCTV and other non-software controls were not researched.
