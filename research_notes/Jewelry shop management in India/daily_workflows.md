# Daily workflows of small and mid-size retail jewellery shops in India (gold, silver, diamond)

Research date: 20 Nov 2026. About 19 search and fetch calls. Most of the sources are consumer guides and vendor pages for Indian jewellery software. Primary trade sources were thin: IBJA's methodology page, the Tanishq page (403) and Moneylife (403) could not be read. Every worked example below is my own arithmetic using rates taken from the cited sources. Each one is labelled as such.

## 1. How a gold or silver sale bill is calculated

### Takeaway
The bill is: net metal weight × the day's rate for that karat, plus wastage (VA), plus making charges, plus the value of stones or diamonds, plus any hallmark charge. That gives the taxable value. GST is 3% on the whole taxable value, split CGST 1.5% + SGST 1.5% within a state or IGST 3% between states. The total is then rounded. Many consumer blogs say "5% GST on making charges". The CBIC FAQ contradicts this for a retail sale: the 5% rate applies only to job work by a karigar.

### Cited Findings
- **Basic formula**: (net weight in grams × daily gold rate) + making charges + wastage charges + stone or diamond value. The rate is set daily, either by hand or from a rate feed. Each bill stores the rate in force on its date. The rate can be overridden on a single bill. Making charges and wastage are set per item or category. — [Fyond (formerly GoClixy) jewellery billing blog](https://fyond.com/blog/jewellery-shop-billing-huid-gram-pricing-india)
- **Order of steps** in a GST bill: net weight × rate per gram, plus making, minus discount, gives the taxable value. GST is then added (CGST + SGST within the state, IGST between states). The bill lists item value, making, discount, GST and total as separate lines. HSN 7113 is used for jewellery. Example from the source: 10 g × ₹6,000 = ₹60,000, + ₹5,000 making, − ₹1,000 discount = ₹64,000 taxable. The source also notes HUID/hallmark details are recorded on the bill. — [myBillBook](https://mybillbook.in/blog/how-to-create-gst-bills-for-gold-and-silver-jewellery/)
- **Karat conversion**: 22K rate = 24K rate × 0.916. Final price = (rate per gram × net weight) + making + hallmarking charge + GST. — [Jainam (search summary)](https://www.jainam.in/?p=39007)
- **Making charges** are quoted either per gram (rate × weight) or as a percentage of gold value. — [ClearTax](https://cleartax.in/s/gold-making-charges); [CaratLane](https://www.caratlane.com/blog/how-to-calculate-the-price-of-your-gold-jewellery). A fixed charge per piece is also common for small items. I found no single source that states this explicitly, so I have also listed it under Gaps.
- **Wastage** is gold lost in making (filings, polishing). It is typically 5–15% depending on how intricate the design is. Some jewellers fold it into making charges. — [Bluestone blog](https://blog.bluestone.com/how-to-calculate-the-cost-of-your-gold-jewellery-at-home/) (search summary)
- **VA (value addition)** is the term used mainly in South India. It means making plus wastage combined into one percentage on top of the gold value, charged before GST. Rules of thumb from one source: about 8–12% for a machine-made chain and 15–25% for handcrafted bridal sets. Another source puts wastage at 2–15%. Yet another says 3–35% at traditional jewellers. VA is not recovered when the piece is resold. — [DigiRake VA guide](https://knowledge.digirake.com/lifestyle/va-in-gold-jewellery); [Bluestone making charges 2026](https://blog.bluestone.com/making-charges-on-gold-2026/)
- **GST on a retail sale**: the CBIC FAQ says GST is payable at 3% of the total transaction value of the jewellery, whether or not the making charge is shown separately. The 5% rate applies to job work: a registered job worker pays 5% on the job charges only. If the goldsmith is unregistered, the jeweller pays it under reverse charge. — [GST Council sectoral FAQ on gems and jewellery](https://gstcouncil.gov.in/sites/default/files/2024-02/sectoral-fq-gems-jewellery.pdf); [WB Commercial Tax FAQ](https://comtax.wb.gov.in/GST/GST_FAQ/FAQ_on_Gems_&_Jewellery_under_GST.pdf) (both via search summary; PDFs not opened)
  - Several secondary sources contradict this. Tally and ClearTax-style examples show 3% on gold + 5% on making: [Tally](https://tallysolutions.com/gst/how-to-calculate-gst-on-gold/). The Fyond blog also says "5% on making charges and wastage": [Fyond](https://fyond.com/blog/jewellery-shop-billing-huid-gram-pricing-india). CaratLane says 3% applies to the whole ticket, including making: [CaratLane](https://www.caratlane.com/blog/how-to-calculate-the-price-of-your-gold-jewellery). The CBIC position matches CaratLane.
- **Rate unit**: IBJA quotes per 10 g, separately for 999, 995, 916, 750 and 585 purity. IBJA rates exclude 3% GST and making charges. — [5paisa, IBJA daily](https://www.5paisa.com/blog/gold-rate-today-27-oct-2026). Recent level: IBJA 24K was ₹1,41,082 per 10 g on 27 Oct 2026. — [5paisa](https://www.5paisa.com/blog/gold-rate-today-27-oct-2026)
- **Silver bill formula**: silver rate × weight + making + GST. In India, silver making is often ₹10–50 per gram. Intricate 925 pieces cost more, about ₹50–100 per gram. City rates in mid-2026 were about ₹235/g (Jaipur) and ₹245/g (Makrana, 24 Jun 2026). — search summaries of [Padmam](https://www.padmam.com/blogs/news/how-to-calculate-the-price-of-silver-jewellery), [StableMoney Makrana](https://stablemoney.in/silver-rates/silver-rate-today-in-makrana), [Lemonn Jaipur](https://lemonn.co.in/silver-rates/silver-rate-today-in-jaipur)
- **HUID**: every hallmarked piece carries a unique 6-character alphanumeric HUID. It is stored in the product record and printed on the sale invoice. — [Fyond](https://fyond.com/blog/jewellery-shop-billing-huid-gram-pricing-india)

### Worked examples (my own arithmetic. Rates come from the sources above; the wastage, making and diamond figures are illustrative)

Base rate: IBJA 24K (999) ₹1,41,082 per 10 g, which is ₹14,108.20 per gram.
- 22K (916): 14,108.20 × 0.916 = ₹12,923.11/g
- 18K (750): 14,108.20 × 0.750 = ₹10,581.15/g
- 14K (585): 14,108.20 × 0.585 = ₹8,253.30/g

In practice, many shops show their own 22K board rate per 10 g, rounded, rather than this exact product.

**Example A: 22K plain gold chain, wastage % plus making per gram (common North and Central India style)**

| Line | Calculation | ₹ |
|---|---|---|
| Gross weight 20.450 g, no stones, so net weight 20.450 g | | |
| Gold value | 20.450 × 12,923.11 | 2,64,277.60 |
| Wastage 8% of weight | 1.636 g × 12,923.11 | 21,142.21 |
| Making ₹350/g | 20.450 × 350 | 7,157.50 |
| Taxable value | | 2,92,577.31 |
| CGST 1.5% + SGST 1.5% | 4,388.66 + 4,388.66 | 8,777.32 |
| Total | | 3,01,354.63 |
| Rounded | | **3,01,355** (round-off +0.37) |

Under the "5% on making" practice, the GST would instead be 3% × 2,85,419.81 + 5% × 7,157.50 = 8,562.59 + 357.88 = 8,920.47. The difference is small but the app should support only the CBIC-compliant way, with a setting if needed.

**Example B: 18K diamond ring, making as % of gold value, stone weight deducted, with an old gold exchange**

| Line | Calculation | ₹ |
|---|---|---|
| Gross 4.200 g including 0.30 ct diamonds (1 ct = 0.2 g, so 0.060 g) | net gold 4.140 g | |
| Gold value | 4.140 × 10,581.15 | 43,805.96 |
| Making 15% of gold value | | 6,570.89 |
| Diamond 0.30 ct × ₹60,000/ct (illustrative) | | 18,000.00 |
| Taxable value | | 68,376.85 |
| GST 3% | | 2,051.31 |
| Invoice total | | 70,428.16, rounded to **70,428** |
| Less old gold: 5.000 g gross, XRF reading 87.5% | fine 4.375 g × 14,108.20 = 61,723.38, minus 2% melting deduction (1,234.47) | −60,488.91 |
| Balance payable | | **9,939** (rounded) |

Whether GST is charged on the full new value or on the value net of exchange is a regulatory question. It is left to the GST researcher; see Gaps. Most retail practice shown in consumer sources applies GST to the full new bill and then deducts the old gold value as a payment.

**Example C: Silver payal pair (anklets)**

| Line | Calculation | ₹ |
|---|---|---|
| Net weight 120.000 g; rate ₹2,35,000/kg = ₹235/g | | |
| Silver value | 120 × 235 | 28,200 |
| Making ₹20/g | | 2,400 |
| Taxable value | | 30,600 |
| GST 3% | | 918 |
| Total | | **31,518** |

### Inferences
- The data model needs these fields per line:
  - gross weight, stone weight, net weight, all to 3 decimals in grams
  - purity (karat and/or touch %), rate per gram for that purity
  - wastage as % or as grams
  - making type (per gram / % / fixed per piece) and making value
  - stone lines (type, carat or count, rate, amount)
  - hallmark charge, HUID, discount, taxable value, CGST, SGST and IGST, and round-off
- Rates should be stored per 10 g for gold and per kg for silver, shown both ways, and saved with each bill.
- Weights need 3 decimals (milligram). Carats for diamonds need 2 decimals, with 1 ct = 0.2 g for deducting stone weight.

### Gaps
- I found no authoritative source for the BIS hallmark fee per article, or for whether shops pass it on as a separate line. Leave this to the BIS researcher.
- No source explicitly described "fixed making per piece". It is widely seen on shop bills (rings, nose pins) but I have no citation.
- Rounding conventions (nearest rupee versus nearest ₹10) are not documented in any source I found.

## 2. Old gold exchange and buying gold from customers

### Takeaway
The shop weighs the piece, removes stones and non-gold parts from the gross weight, and tests purity. Big chains and many town shops now use an XRF karat meter, which does not damage the piece. The traditional touchstone is still used. The shop then pays (fine weight × the day's rate) minus a deduction. Exchange against new jewellery usually gets a better deal than a cash buy. The value is set off against the new bill.

### Cited Findings
- **Karatmeter (XRF)** gives the karat of a solid piece without melting or filing it. — [Wikipedia: Karatmeter](https://en.wikipedia.org/wiki/Karatmeter)
- **Deductions vary.** One Nagpur jeweller advertises 0% deduction on 22K and 24K and claims 5–12% deduction plus a buy/sell rate spread is typical elsewhere. That is the seller's own claim. It credits 18K, 14K and 9K pieces in proportion to the tested purity, subtracts stones and non-gold parts from gross weight, and values diamonds separately. — [Londe Jewellers](https://londejewellers.com/gold-exchange)
- **Malabar and Tanishq** use XRF or karatmeter tests and value at the day's rate. Malabar accepts gold without the original bill. — [DigiRake on Malabar exchange](https://knowledge.digirake.com/lifestyle/malabar-gold-exchange-policy). Tanishq does the evaluation in front of the customer at the prevailing rate (search snippet; the [Tanishq page](https://www.tanishq.com/gold-exchange-program.html) returned 403).
- **Software flow**: enter the old item's weight and karat, the system computes melt value at the current rate, an exchange deduction of typically 3–5% for refining is applied, and the net credit goes against the new purchase. — [Fyond](https://fyond.com/blog/jewellery-shop-billing-huid-gram-pricing-india)
- **Bill example**: new jewellery ₹80,000 − old gold ₹30,000 = ₹50,000 payable. — [myBillBook](https://mybillbook.in/blog/how-to-create-gst-bills-for-gold-and-silver-jewellery/)
- **Resale**: VA and making are not recovered on resale; buyback is based on metal content only. — [DigiRake VA](https://knowledge.digirake.com/lifestyle/va-in-gold-jewellery)
- Customers usually sell back to the shop they bought from, because India lacks a transparent resale mechanism. — [Outlook Business](https://www.outlookbusiness.com/gold/selling-gold-or-recycling-old-gold-3729)

### Inferences
- An old-gold receipt or purchase voucher needs:
  - customer name and ID
  - item description and photo
  - gross weight, stone/dirt deduction, net weight
  - test method and reading (karat or %), fine weight
  - rate applied (24K, or the shop's buy rate), deduction %, value
  - mode: exchange against bill no. X, or cash/bank payout
- The old gold then goes into "old gold stock", which is melted or sent to a refiner. That stock should be held in fine weight.
- Shops often keep a separate, lower "buy rate" from the "sell rate". The rate board needs both.

### Gaps
- I found no neutral data on typical deduction percentages at small sarafa shops; the only figures are seller claims.
- I could not confirm current touchstone practice, or how "tanch" (touch) is noted on vouchers, from a citable source.

## 3. Gold savings schemes (11-month, monthly instalment, "kitty")

### Takeaway
The customer pays a fixed monthly instalment, usually for 10 or 11 months. The jeweller adds a bonus, often roughly one month's instalment or a discount on making. The total can only be redeemed as jewellery from that shop. Missed instalments can forfeit the bonus. There are two kinds: rupee-value schemes, and weight schemes where each instalment buys grams at that day's rate.

### Cited Findings
- **Tanishq Golden Harvest**: 10 or 11 monthly instalments. The bonus is said to equal one month's instalment, roughly an 8–9% effective discount. Another version offers 75% off the 11th instalment. Only one instalment a month is allowed. Missed payments may forfeit the bonus. The credit cannot be withdrawn as cash and works only for Tanishq jewellery. — [BasuNivesh review](https://www.basunivesh.com/tanishq-golden-harvest-savings-scheme-review/); [StableMoney](https://stablemoney.in/blog/is-tanishq-gold-investment-plan-worth-it); [Mia by Tanishq](https://www.miabytanishq.com/en_IN/blogs/beginners-guide/everything-you-need-to-know-about-golden-harvest) (via search summary; the sources disagree on details)
- **Kalyan**: the benefit is up to 2.67× the membership fee on the 11-month scheme. The customer must visit within 20 days after the 11th instalment to redeem. — [BankBazaar Kalyan schemes](https://www.bankbazaar.com/gold-rate/kalyan-jewellers-gold-schemes.html); [AIM India](https://aimindia.in/?p=15417) (search summary)
- **General**: making-charge and diamond inclusion and the expiry rules differ by scheme. — [BankBazaar gold schemes](https://www.bankbazaar.com/gold-rate/gold-schemes-by-jewellers-and-banks.html); [Moneylife](https://www.moneylife.in/article/gold-savings-scheme-from-jewellers-what-you-need-to-know/30186.html) (403 when fetched; title only)

### Inferences
- The scheme module needs:
  - scheme master (tenure, instalment amount, bonus rule, grace days, penalty, maturity window)
  - member enrolment with a passbook or card number
  - an instalment receipt for each payment, with a WhatsApp/SMS reminder
  - for weight schemes, grams credited at that day's rate
  - a maturity calculation and redemption against a sale bill
- A report should show liability to members (money collected but not yet redeemed).
- Informal "kitty" or lucky-draw schemes are run by some local shops. I have no citation for them; see Gaps.

### Gaps
- I could not open Moneylife or a primary legal text on the Companies (Acceptance of Deposits) Rules limit for these schemes. Commonly reported: the term must not exceed 12 months and the jeweller's contribution is restricted. This is not verified here; leave it to the regulation researcher.
- Local kitty or draw schemes at small shops were not documented by any source I found.

## 4. Customer orders (made-to-order) and repairs

### Takeaway
Custom orders are booked with a design, weight range, karat, an advance (cash or old gold), and a delivery date. The order becomes a karigar job card, with metal issued and received by weight and purity. The final bill is made at delivery on the actual weight. Repairs get a ticket and a status, and the item is handed back against that ticket.

### Cited Findings
- **Job card fields**: ID number, issue date, karigar contact, design or sketch reference, metal weight and purity issued, expected return date, agreed making charge, metal received back. Record weight and purity, not just a piece count. — [DEV Community: jewellery software](https://dev.to/jewellery_software/can-jewellery-software-track-metal-issued-to-karigars-for-specific-designs-2455); [Joolet ERP](https://joolet.com/?p=2680) (search summary)
- **Order lifecycle**: enter the design, customer, job details and expected date, and record advances and adjustments against the job card. When the finished piece is weighed, the final labour is calculated and the karigar ledger updated. Orders can be filtered by due this week, next week, 30 days, or overdue. — [JEWELKAM app](https://apps.apple.com/us/app/-/id1591046772); [PrismaNote repair software](https://www.prismanote.com/jewellery-repair-software) (search summary)
- **Karigar loss**: wastage or touch % is applied to the metal issued. The system flags loss above the expected wastage. Tally has issue and receipt variance reports for job work. — [Fyond](https://fyond.com/blog/jewellery-shop-billing-huid-gram-pricing-india); [Tally jewellery](https://tallysolutions.com/accounting-software/jewellery/) (search summary)
- **GST on karigar job work** is 5% on job charges, under reverse charge if the karigar is unregistered. — [GST Council FAQ](https://gstcouncil.gov.in/sites/default/files/2024-02/sectoral-fq-gems-jewellery.pdf) (search summary)

### Inferences
- The order slip needs:
  - order no., date, customer and phone, photo or sketch
  - karat, approximate weight, size
  - rate option: book rate today ("rate fixed") or bill at the delivery-day rate
  - advance in money or in old gold weight, delivery date, status
- A repair ticket needs: item description and photo, weight in, work to do, charge estimate, promised date, weight out, and a pickup signature or OTP.

### Gaps
- I found no source on how common "rate booking" (locking the rate on the advance) is at small shops, though it is widely advertised by chains.

## 5. Girvi (pledge loans against jewellery) by sarafa shops

### Takeaway
Many sarafas lend against pledged ornaments. They keep a girvi register (item, weight, purity, loan amount, date, interest rate) and charge monthly interest, usually simple interest. Some shops round to whole months or compound. On release, the shop collects principal plus interest and returns the item. State money-lender laws govern licences and interest caps.

### Cited Findings
- **Software features** observed:
  - GoldKhata calculates interest "exactly like your register" (monthly rounding with compounding). — [Techjockey: GoldKhata](https://www.techjockey.com/detail/goldkhata)
  - GehnaERP offers simple and compound interest and computes outstanding interest when a loan is repaid. — [GehnaERP blog](https://gehna-website-git-main-jatinagrawal31-gmailcoms-projects.vercel.app/resources/blog/why-you-need-a-girvi-management-software)
  - Evolve Girvi computes due amounts and late interest. — [Techjockey: Evolve](https://techjockey.com/detail/evolve-money-lending)
  - OnlineMunim records the purity, weight and value of the collateral. — [Techjockey: OnlineMunim blog](https://www.techjockey.com/blog/loan-finance-management-with-onlinemunim-jewellery-software/amp)
- **Legal frame** (only to the extent it affects the workflow):
  - Karnataka caps interest at 18% a year (1.5% a month). The Karnataka Money-Lenders Act requires a licence, a register, and the lender's name displayed over the shop. — [Deccan Herald](https://www.deccanherald.com/india/karnataka/bengaluru/private-lenders-can-levy-interest-up-to-18-yearly-2965830); [Karnataka Money-Lenders Act 1961](https://www.indiacode.nic.in/bitstream/123456789/7208/1/12_of_1962_%28e%29.pdf)
  - Maharashtra requires licensed money lenders to display their licence number and interest rate outside the premises. — [Hindustan Times via Magzter](https://www.magzter.com/es/stories/newspaper/Hindustan-Times-Mumbai/FARMERS-FIRST-RULES-FRAMED-TO-CHECK-WILY-LOAN-SHARKS)

### Inferences (illustrative; not sourced)
- **Example**: ₹1,00,000 lent on 5 Jan at 2% a month simple interest, released on 20 Apr. That is 3 months and 15 days.
  - Counting a part month as a full month (common register practice): 4 × ₹2,000 = ₹8,000 interest.
  - Day-wise: 105/30 × ₹2,000 = ₹7,000.
  - The app should offer both methods, plus a minimum-interest period and compounding at 12 months.
- **Records needed**:
  - girvi no., customer KYC, photos
  - each item's gross and net weight and estimated purity
  - valuation and loan-to-value ratio, loan amount, rate, start date
  - part payments, interest received, renewal, release date
  - auction or forfeiture notice
- Shops tend to keep girvi books separate from sales books.

### Gaps
- I found no source for typical sarafa girvi rates (often said to be 1–3% a month) or loan-to-value practice. Rules on pawnbroker licences for jewellers vary by state and were not researched.

## 6. Daily rate board and how rates are taken

### Takeaway
IBJA publishes AM and PM benchmark rates per 10 g for 999, 995, 916, 750 and 585 purity on working days, excluding GST and making. Shops set their board rate from IBJA, from the local sarafa association rate, or from live MCX/bullion-dealer quotes, plus their own margin. The rate can change during the day.

### Cited Findings
- **Fixings**: IBJA has AM and PM fixings covering 999, 995, 916, 750 and 585. Some days have no fixing (for example 9 Nov 2026). The rates exclude 3% GST and making. — [5paisa 9 Nov 2026](https://www.5paisa.com/blog/gold-rate-today-09-nov-2026); [IIFL (Gujarati)](https://www.iifl.com/gu/blogs/gold-loan/how-to-track-ibja-gold-rate-daily-and-use-it-for-gold-loan-planning); [IBJA rate PDF](https://www.ibjarates.com/UploadedFiles/30DaysPdf/Pdf_4624_20260618134348267_Daily%20Opening%20and%20Closing%20Market%20Rate.pdf)
- **Volatility**: day-to-day moves in Oct–Nov 2026 were ₹200–1,200 per 10 g, for example −₹208 on 27 Oct and +₹1,218 on 28 Oct. — [5paisa 28 Oct](https://www.5paisa.com/blog/gold-rate-today-28-oct-2026)
- **In software**, the rate is set daily by hand or through a rate feed, can be overridden per bill, and old bills keep their own rate. — [Fyond](https://fyond.com/blog/jewellery-shop-billing-huid-gram-pricing-india)

### Inferences
- **Rate board entity**: date and time, metal, purity, sell rate, buy rate, and source (IBJA AM/PM, association, manual). Keep a history, since one day can have several versions.
- Show the board as a shop display or TV screen, and as a WhatsApp image or status for customers.

### Gaps
- I found no citable description of how local sarafa associations publish their rates (WhatsApp groups, boards), or of how often small shops change rates within a day.

## 7. Udhaar and metal accounts (fine gold balance)

### Takeaway
Regular customers, karigars and wholesalers often have running accounts. Retail udhaar is usually kept in rupees. Trade accounts (karigar, wholesaler, sometimes loyal customers) are kept in fine weight, so that gold price changes do not distort the balance. Fine weight = gross or net weight × touch %.

### Cited Findings
- **Vendor features**: GoldMatrix advertises "Metal Accounting" for gold, silver and platinum, including old gold and girvi. — [G2: GoldMatrix](https://www.g2.com/sellers/gold-matrix)
- **Karigar metal accounts** are kept as weight balances, updated automatically from issue and receipt entries. — [DEV Community](https://dev.to/jewellery_software/can-jewellery-software-track-metal-issued-to-karigars-for-specific-designs-2455); [Frappe/Odoo module](https://apps.odoo.com/apps/modules/16.0/rg_jewelery_management_system) (search summary)
- **Purity tracking** by 916, 22K, 18K and similar. — [Busy jewellery](https://busy.in/gems-and-jewellery/)

### Inferences (no citation found)
- **Fine-balance example**: a karigar is issued 100.000 g of 99.5 (fine 99.500 g). He returns ornaments of 104.000 g net at 91.6 touch (fine 95.264 g). Wastage of 3% on 104 g is allowed (3.120 g fine). He owes 99.500 − 95.264 − 3.120 = 1.116 g fine.
- The customer ledger should allow a dual balance: rupees plus a fine-weight balance for gold and for silver. A weight balance can be settled in metal, or converted to rupees at the day's rate.
- "Touch/tunch 92" is generally understood as about 22K (91.6). This comes from general knowledge, not a citable source.

### Gaps
- The search found no trade source defining "tanch/tunch" or explaining customer fine-gold udhaar practice. Field interviews or vendor demos would be needed.

## 8. Silver specifics

### Takeaway
Silver is quoted per kg (IBJA and retail boards) and billed per gram. Making is a low per-gram amount (about ₹10–50/g; more for 925 designer pieces). Margins are thin, and payal, bichhiya and utensils are largely sold by weight. GST is 3%, the same as gold.

### Cited Findings
- **Making**: ₹10–50/g in Indian cities; intricate 925 pieces ₹50–100/g. — [Riyo Gems](https://riyogems.com/blogs/925/understanding-silver-making-charges-a-comprehensive-guide-to-jewelry-manufacturing-costs) (search summary)
- **Rates**: about ₹235/g (Jaipur) and ₹245/g (Makrana, 24 Jun 2026). — [Lemonn](https://lemonn.co.in/silver-rates/silver-rate-today-in-jaipur); [StableMoney](https://stablemoney.in/silver-rates/silver-rate-today-in-makrana)
- **Bill example**: 50 g 925 anklet × ₹90 = ₹4,500 + ₹700 making. This uses an old rate. — [myBillBook](https://mybillbook.in/blog/how-to-create-gst-bills-for-gold-and-silver-jewellery/)
- IBJA also publishes silver AM and PM rates. — [5paisa](https://www.5paisa.com/blog/gold-rate-today-09-nov-2026)

### Inferences
- Silver needs a per-kg rate field, a purity field (999 / 925 / lower-touch traditional payal), and per-gram or per-piece making. Utensils are often sold by weight with a fixed per-piece labour charge.

### Gaps
- I found no source for the touch % of traditional rural payal (often well below 925), or for how it is priced.
