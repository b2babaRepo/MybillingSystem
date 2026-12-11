# Jewellery Shop Software Features (India, late 2026)

Note: most sources are vendor sites or vendor-written comparison blogs (Codingclave, Aurex, GehnaERP each sell a product). Their price ranges are estimates. Researched 2026-11-24.

## Which products do Indian jewellers use, and which are popular with small/medium shops?

### Takeaway
The market splits into three groups. Legacy desktop ERPs (Marg, Busy, Tally add-ons, Jwelly, Omunim, DataCare, Wingold) suit established shops. Cloud/mobile-first jewellery SaaS (SwarnaVyapar/SwarnApp, Aurex, GehnaERP, Akrut) are newer. Generic GST billing apps with jewellery templates (Vyapar, myBillBook, Munim) sit at the low end. No reliable market-share data was found.

### Cited Findings
- 2026 buyer's guide lists SwarnApp, Jwelly ERP, GoFrugal Sapphire, Marg ERP Jewellery, Busy Jewellery, Akrut, Vyapar, myBillBook and Wingold Next as the main options — [Codingclave](https://codingclave.com/guides/best-jewelry-shop-software-india-2026)
- Aurex (May 2026) compares itself with MARG, Tally Prime and Munim. It says MARG has "strong CA familiarity in North India" and is Windows-only with weak mobile. It calls Tally a non-jewellery accounting tool, and Munim a template-based GST biller with SKU-level inventory only — [Aurex blog](https://www.aurexerp.com/blog/best-jewellery-software-india)
- Jwelly bills itself as the "best selling jewellery software of India" (gold, silver, diamond, kundan, antique) — [SourceForge](https://sourceforge.net/software/product/Jwelly/)
- Other vendors found: DataCare Next ([datacaresoftech.com](https://www.datacaresoftech.com/)), Akrut ([akruterp.com](https://akruterp.com/)), Solitaire ERP ([solitaire-erp.com](https://solitaire-erp.com/Home/Pricing?tag=jewellery-girvi-money-landing-app)), Omunim ([omunim.com](https://www.omunim.com/)). Techjockey also lists Ornate NX, GoldBook, JewelX, OptigoApps, SmartJewel ERP, Softleaf and JewellersLive — [Techjockey](https://www.techjockey.com/detail/marg-jewellery-software)

### Inferences
- For small and medium shops, the realistic set is Vyapar/myBillBook at the low end, SwarnaVyapar/Aurex/Akrut/GehnaERP as cloud jewellery-specific tools, and Marg/Busy/Omunim/DataCare as desktop jewellery ERPs.

### Gaps
- No independent popularity or market-share figures. Logic ERP, RISHAB, Aashna, SoftGold, eJewellery and Gehna were not individually verified.

## Feature catalogue by area

### Takeaway
A core feature set is now standard: daily rate master, tag-based stock with HUID, split GST billing, old gold/URD, karigar fine ledger, girvi, 11+1 schemes, approval/jangad, and WhatsApp bills. The differentiators are RFID, customer apps (schemes, catalogue), AI bill scanning, and live rate feeds.

### Cited Findings
**Rate management**
- Set today's gold/silver rate once, and it drives bills, estimates and stock valuation. The owner app shows the current rate on its home screen — [DataCare](https://www.datacaresoftech.com/)
- GoFrugal Sapphire: karat pricing with a live rate API. SwarnApp: live rate ticker — [Codingclave](https://codingclave.com/guides/best-jewelry-shop-software-india-2026)
- SwarnaVyapar has no live bullion feed. Rates are entered manually, and its free calculators use the rate you enter — [SwarnaVyapar](https://swarnavyapar.in/)
- Omunim: bhav cut / rate cut (full or partial) when old jewellery is exchanged, and metal-to-metal transactions on invoices — [Omunim](https://www.omunim.com/)

**Tagging and stock**
- The tag stores gross weight, net weight, purity, design, karigar and HUID. Tags can be generated, edited, weight-changed, split and cancelled, and print on any jewellery barcode printer. "Scan the tag, the bill fills itself" — [DataCare](https://www.datacaresoftech.com/)
- QR tag per piece: metal, purity, gross/net weight, stones, HUID — [SwarnaVyapar](https://swarnavyapar.in/)
- A weighing scale feeds gross weight straight into the tag/bill — [Omunim](https://www.omunim.com/)
- RFID: automated stock tally plus anti-theft RFID gates ([Omunim](https://www.omunim.com/)). DataCare's RFID add-on kit is tags + Zebra handheld + mobile app that flags missing pieces, Enterprise edition only ([DataCare](https://www.datacaresoftech.com/)). Stock-take claims: 30–60 min (Akrut), and 90 min vs 9 hours (SwarnApp). RFID hardware costs ₹40K–₹2L — [Codingclave](https://codingclave.com/guides/best-jewelry-shop-software-india-2026)
- Reports: tag stock + HUID, dead stock, total fine (gold/silver), weight-range stock movement — [DataCare](https://www.datacaresoftech.com/)

**Billing**
- Each line computes weight × purity × rate + making + CGST/SGST — [SwarnaVyapar](https://swarnavyapar.in/)
- Making charges per category, fixed or percentage, by weight or design. GST is 3% on gold and 5% on making — [Vyapar](https://vyaparapp.in/pos-software/jewellery)
- Split GST on one invoice: metal 3%, making 5%, packaging etc. 18%. E-invoice applies above ₹5 Cr turnover, and E-Way Bill for inter-state movement above ₹50K — [Codingclave](https://codingclave.com/guides/best-jewelry-shop-software-india-2026) (the 5% on making is for job work, per [Aurex](https://www.aurexerp.com/blog/best-jewellery-software-india))
- Old gold is taken on the same bill (purity and weight recorded), deducted from the purchase, and the item moves to refinery — [DataCare](https://www.datacaresoftech.com/). GehnaERP supports old gold + URD purchase — [GehnaERP](https://www.gehnaerp.com/resources/blog/gehnaerp-vs-marg-erp-2026-which-jewellery-software-fits-your-shop)
- Loyalty points added or redeemed on the invoice. GST e-invoicing with cess. Touch-screen POS. Payment gateway (Paytm, Razorpay, PhonePe) — [Omunim](https://www.omunim.com/)
- Marg: stage-wise billing, metal & currency ledger — [Techjockey](https://www.techjockey.com/detail/marg-jewellery-software)
- Jwelly: auto TDS/TCS, e-invoice/E-Way Bill, HUID workflow, multi-entity GST — [Codingclave](https://codingclave.com/guides/best-jewelry-shop-software-india-2026)

**Karigar / job work**
- Issue gold, silver and stones to each karigar and receive finished goods. Per-karigar fine-weight balance, wastage/metal loss per job, labour invoice, melting/refinery tracking — [DataCare](https://www.datacaresoftech.com/)
- Assign orders/repairs to karigars, track metal per karigar, filter order status (new/pending/ready), SMS the customer when ready — [Omunim](https://www.omunim.com/)
- AI scan: photograph a karigar bill and get rows back (item, purity, weight, wastage) — [SwarnaVyapar](https://swarnavyapar.in/)
- Wingold Next: per-design BOM, job cards, karigar piece-rate payroll — [Codingclave](https://codingclave.com/guides/best-jewelry-shop-software-india-2026)

**Girvi (mortgage loans)**
- KYC, simple and compound interest, top-ups, due-date reminders — [GehnaERP](https://www.gehnaerp.com/resources/blog/gehnaerp-vs-marg-erp-2026-which-jewellery-software-fits-your-shop)
- Compound interest, photos of pledged items, KYC, and an early warning about 3 months before a loan likely turns into a loss — [Omunim](https://www.omunim.com/)
- Loans against amount or metal — [DataCare](https://www.datacaresoftech.com/)

**Savings schemes**
- 11+1 schemes, fixed or flexible, with enrolment, instalments, maturity/redemption and bonus month — [SwarnaVyapar](https://swarnavyapar.in/)
- Gold-weight or amount schemes (kitty/chit), with a customer-facing Gold Scheme App — [DataCare](https://www.datacaresoftech.com/)
- Scheme EMI collected via the mobile app — [Omunim](https://www.omunim.com/)

**Approval / orders / repairs**
- Jangad (on-approval) issue/receipt with weight tracking — [DataCare](https://www.datacaresoftech.com/). Approvals with overdue reminders — [Omunim](https://www.omunim.com/)
- Repair/service order tracking — [myBillBook](https://mybillbook.in/s/jewellery-billing-software/)

**Accounting and reports**
- Outstanding, day book (rojmel), balance sheet, P&L, GST, TDS/TCS — [DataCare](https://www.datacaresoftech.com/)
- Tally-format voucher export, so the CA can keep the books in Tally — [Aurex](https://www.aurexerp.com/blog/best-jewellery-software-india)

**Customer-facing, mobile, staff**
- Public storefront with WhatsApp enquiry and no checkout, custom domain on Business. Google review QR. WhatsApp PDF bills and khata reminders. Staff roles with discount caps, attendance and sales by person. Hindi/English UI — [SwarnaVyapar](https://swarnavyapar.in/)
- Owner app (rates, cash, sales, stock photos, ledgers). E-catalogue add-on. Offline order app — [DataCare](https://www.datacaresoftech.com/)
- Customer app with catalogue, in-app purchase, order tracking, loan repayment. Multi-branch. E-commerce integration — [Omunim](https://www.omunim.com/)

### Inferences
- A minimum viable product would need: rate master per karat, a tag entity (gross/net/stone/purity/HUID/making), split-GST invoice, old-gold line with deduction, karigar fine ledger, girvi with simple/compound interest, 11+1 scheme, jangad, and WhatsApp share.

### Gaps
- Exact tag/label formats, printer models (beyond Zebra), and making-charge type enumerations (per gram / % / fixed / per piece) are not documented on the pages fetched.
- Girvi auction workflows were not detailed. Digital gold and EMI integrations were not found.

## Pricing models and levels (INR)

### Takeaway
Prices run from free (SwarnaVyapar Starter, Vyapar free) to about ₹3.5–6K/yr (myBillBook, Akrut, SwarnaVyapar Pro), ₹10–40K/yr for jewellery SaaS, and ₹1L+ for full ERPs and RFID bundles.

### Cited Findings
- SwarnaVyapar: Free (100 tags, 5 girvi, 1 scheme); Professional ₹499/mo or ₹5,499/yr; Business ₹999/mo — [SwarnaVyapar](https://swarnavyapar.in/)
- myBillBook: Plus ₹3,490/yr, Pro ₹3,990/yr, Pro Max from ₹570/mo — [myBillBook](https://mybillbook.in/s/jewellery-billing-software/)
- Aurex: Lite ₹9,990/yr, Growth ₹29,900, Enterprise ₹39,990 ([Aurex blog](https://www.aurexerp.com/blog/best-jewellery-software-india)). The homepage search snippet said "from ₹4,990/yr", which conflicts ([Aurex](https://www.aurexerp.com/))
- Akrut: from ₹1,999/yr, 14-day trial ([Akrut](https://akruterp.com/)). Codingclave instead says ₹15–60K/yr, which conflicts
- Solitaire ERP: Girvi app ₹6,000 in year 1, then ₹2,500 AMC; Stock+HUID ₹25,000 for 5 years — [Solitaire](https://solitaire-erp.com/Home/Pricing?tag=jewellery-girvi-money-landing-app)
- Marg Jewellery: ₹8,991 Basic / ₹13,500 Silver / ₹25,200 Gold ([Techjockey](https://www.techjockey.com/detail/marg-jewellery-software)). Others say about ₹10K+GST licence ([GehnaERP](https://www.gehnaerp.com/resources/blog/gehnaerp-vs-marg-erp-2026-which-jewellery-software-fits-your-shop)) or ₹15K to ₹1.5L+ ([Aurex](https://www.aurexerp.com/blog/best-jewellery-software-india))
- Tally Prime: Silver ₹22,500 / Gold ₹67,500 one-time, about ₹4,500 AMC — [Aurex](https://www.aurexerp.com/blog/best-jewellery-software-india)
- Estimates: Jwelly ₹15–75K/yr; GoFrugal ₹25K–1.2L/yr + setup; Busy ₹9–40K one-time + AMC; Vyapar ₹999–3,999/yr; Wingold ₹40K–2L + 15–20% AMC — [Codingclave](https://codingclave.com/guides/best-jewelry-shop-software-india-2026)

### Inferences
- Freemium with usage caps (tags, girvi loans, scheme enrolments, staff) is the emerging SaaS pricing pattern.

### Gaps
- GehnaERP, Omunim, DataCare and Jwelly do not publish prices.

## What's new or trending in 2025-2026

### Takeaway
The main shifts are silver HUID (from Sept 2025), RFID stock-takes, AI bill scanning and AI assistants, WhatsApp-first customer communication, cloud/mobile with India data residency, and DPDP compliance.

### Cited Findings
- Silver hallmarking under IS 2112:2025 started Sept 1, 2025 on a voluntary basis. HUID is mandatory on any hallmarked silver item. Seven purity grades, including new 958 and 999. More than 17 lakh articles were hallmarked in the first 3 months — [Business Today](https://www.businesstoday.in/personal-finance/investment/story/silver-jewellery-gets-safer-govt-makes-huid-compulsory-for-hallmarked-silver-boosting-transparency-consumer-trust-505408-2025-12-06); [SCC Online](https://www.scconline.com/blog/post/2025/09/06/hallmarking-unique-identification-for-silver-jewelry-and-articles/)
- Gold HUID has been mandatory since April 2023 — [Aurex](https://www.aurexerp.com/blog/best-jewellery-software-india)
- AI invoice scan and a monthly AI-question quota are sold as plan features — [SwarnaVyapar](https://swarnavyapar.in/)
- TCS 0.1%, DPDP Act (consent, 72-hour breach notice), WhatsApp Business API broadcasts, and AI photo search are cited as 2026 trends — [Codingclave](https://codingclave.com/guides/best-jewelry-shop-software-india-2026)
- India-hosted cloud, Tally export, and WhatsApp statement links — [Aurex](https://www.aurexerp.com/blog/best-jewellery-software-india)

### Inferences
- Software should store HUID for silver items too, and support 958/999 silver purity grades.

### Gaps
- Video-call selling, UPI-specific features, and digital-gold/EMI partner integrations were not found on the pages fetched.
