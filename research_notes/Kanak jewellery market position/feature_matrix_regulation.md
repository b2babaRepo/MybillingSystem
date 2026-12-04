# Kanak vs Indian jewellery retail software: feature matrix and regulation (late 2026)

Scope note: this builds on `reports/Jewelry shop management in India.md` (rate engine, HUID/BIS rules, PMLA, girvi caps, Vyapar vs ERP table). That material is not repeated here except where needed for the matrix. Almost all vendor feature claims are vendor-stated or from listing sites/biased comparison pages; no hands-on demos were done. "?" = not found / not stated, which is not proof of absence.

## What features are table-stakes vs differentiators in 2026, and where is Kanak at par, ahead, or missing?

### Takeaway
Rate/purity billing, making/wastage, HUID on bill, old-gold exchange, barcode tags, GST billing and WhatsApp bill sharing are table-stakes even for cheap apps (Vyapar, myBillBook). Girvi, savings schemes, karigar job work and approval memos separate dedicated ERPs (Omunim, Marg, SwarnApp, Jwelly, Akrut) from generic billing apps. Kanak already covers that ERP-depth set plus multi-language and multi-platform, which puts it at par with dedicated ERPs on modules and ahead of generic apps. Its visible gaps are RFID, GST e-invoice / e-way bill generation, GSTR exports (unconfirmed), multi-branch, an owner/customer app or catalogue, and thermal/dumbbell tag printing (it only has A4 tag sheets).

### Cited Findings
**Vendor coverage (vendor or listing claims)**
- Omunim (Online Munim, Pune): girvi module with interest calculation, client KYC, photos and girvi transfers; monthly saving schemes; RFID hardware and software for fast stock tally (RFID system listed at ₹20,000); owner/salesman mobile app for reports, orders, stock; loyalty, SMS CRM, e-commerce integration — [IndiaMART/Omunim search summary](https://m.indiamart.com/omuniumsoftware/rfid-system.html); [G2](https://www.g2.com/products/omgold/discuss); [jewellery.omunim.in](https://jewellery.omunim.in). Hindi and Gujarati UI per earlier notes — [Omunim](https://omunim.com/)
- Marg ERP 9+ Jewellery: girvi/mortgage transactions and bank master — [Marg Care](https://care.margcompusoft.com/margerp/jewellery/2854/1/how-to-create-an-item-of-girvi-mortgage-in-marg-software); HUID kept per ornament by renaming the "manufacturer" field to HUID, HUID-wise stock report — [Marg Care](https://care.margcompusoft.com/margerp/jewellery/171339/1/common). This suggests HUID is a repurposed field rather than a native data type. Listings add karigar, girvi, kitty and bank reconciliation — [SoftwareSuggest](https://www.softwaresuggest.com/marg-jewellery)
- Codingclave's 2026 comparison (Codingclave sells custom builds, so it is biased) — [Codingclave](https://codingclave.com/guides/best-jewelry-shop-software-india-2026):
  - SwarnApp: ₹9,970–35,000/yr; girvi, gold-saving and chit schemes, native HUID, RFID with handheld readers, e-invoice, WhatsApp Business API; cloud-only with no reliable offline mode; weak manufacturing.
  - Jwelly ERP (MMI): ₹15,000–75,000/yr; HUID with BIS portal verification, karigar issue/receive and job cards, e-invoice + e-way bill + TDS/TCS; dated Windows UI, weak mobile app, WhatsApp only via a third party.
  - GoFrugal Sapphire: ₹25,000–1.2L/yr plus ₹50K–2L setup; saving schemes, per-piece HUID, e-invoice, e-way bill for stock transfers, cross-branch "Customer 360"; 6–10 week onboarding.
  - Marg: ₹12,000–50,000/yr or ₹25K–1.2L one-time; girvi with interest and reminders, kitty schemes, RFID tag printing, karigar with labour bills, e-invoice + e-way bill, design library; weak mobile app.
  - Busy Jewellery: ₹9,000–40,000 one-time + AMC; HUID printed but BIS check manual, e-invoice + e-way bill; no WhatsApp, no native RFID.
  - Akrut: RFID-first, HUID/BIS certificate linking, karigar job work, e-invoice; WhatsApp campaigns.
  - Vyapar: free–₹3,999/yr; no girvi, schemes, RFID or karigar; HUID manual only.
  - myBillBook: ₹999–4,999/yr; HUID per item, e-way bill, WhatsApp invoice sharing, Hindi and regional languages; limited multi-branch.
  - WinGold Next: ₹40K–2L + 15–20% AMC; manufacturing and karigar focus, weak retail, 4–6 weeks of training.
- Jwelly iPhone app is an owner/admin app for reports, inventory and ledger — [App Store](https://apps.apple.com/bm/app/jwelly/id1262706601); SourceForge lists gold, silver, diamond and kundan support — [SourceForge](https://sourceforge.net/software/product/Jwelly/)
- GehnaERP: karigar settlement, WIP per karigar, wastage monitoring, box issue/closing (unofficial Scribd feature document) — [Scribd](https://www.scribd.com/document/978361504/Features); quotation-based pricing — [SaaSworthy](https://www.saasworthy.com/product/gehna-erp). No evidence found for a customer app, WhatsApp or schemes.
- "Ornaz": no product of that name found. The closest is ORNATE by DSoft Infotech, a Windows "semi-ERP exclusively for jewellers" since 1988 — [IndiaMART](https://m.indiamart.com/dsoft-infotect/); [SourceForge](https://www.sourceforge.net/software/product/ORNATE-Software). Acme Infovision (Satara) sells Acme Infinity ERP for jewellery retail, wholesale and manufacturing; no feature detail found — [CIOTechOutlook](https://enterprise-resource-planning.ciotechoutlook.com/vendor/2017/Acme_Infovision)
- Logic ERP: no jewellery-specific feature page found. SourceForge lists it as a general retail and manufacturing ERP — [SourceForge](https://www.sourceforge.net/software/compare/Diaspark-vs-LOGIC-ERP)
- TallyPrime: jewellery inventory page plus native e-invoice generation; jewellery depth comes from third-party TDL add-ons — [Tally](https://tallysolutions.com/inventory-management-software/jewellery/)
- RFID is marketed as the 2026 stock-tally upgrade for multi-branch stores — [JewelSteps](https://jewelsteps.com/how-rfid-jewellery-software-is-transforming-global-jewellery-businesses-in-2026/)

### Matrix (Y = claimed, P = partial/manual, N = stated absent, ? = not found)

| Feature | Kanak | Omunim | Marg | SwarnApp | Jwelly | GoFrugal | Busy | Vyapar | myBillBook | Tally (+TDL) |
|---|---|---|---|---|---|---|---|---|---|---|
| Daily rate / per-purity auto pricing | Y | Y | Y | Y | Y | Y | Y | P | Y | via TDL |
| Making / wastage rules | Y | Y | Y | Y | Y | Y | Y | P | Y | via TDL |
| HUID capture/search | Y (search) | Y | P (repurposed field) | Y | Y (+BIS verify) | Y | P | P | Y | ? |
| Girvi with interest | Y | Y | Y | Y | ? | ? | ? | N | N | ? |
| Gold saving schemes | Y | Y | Y (kitty) | Y | ? | Y | ? | N | N | ? |
| Old gold exchange | Y | Y | Y | ? | ? | ? | ? | P | ? | ? |
| Estimates | Y | ? | Y | ? | ? | ? | Y | Y | Y | Y |
| Approval memos | Y | ? | Y | ? | ? | ? | ? | N | N | ? |
| Karigar / job work | Y | ? | Y | N | Y | ? | ? | N | N | ? |
| Barcode tags | Y (A4 sheets only) | Y | Y | Y | ? | Y | Y | Y | Y | Y |
| RFID | N | Y | Y | Y | ? | ? | N | N | N | ? |
| E-invoice / e-way bill | ? (not listed) | ? | Y | Y | Y | Y | Y | P | e-way Y | Y |
| GSTR export | ? | ? | Y | ? | ? | ? | Y | Y | Y | Y |
| Multi-branch | ? | Y | Y | Y | ? | Y | ? | P | P | Y |
| Owner mobile app | Android early access + PWA | Y | P (weak) | ? | P (weak) | P | P | Y | Y | P |
| Cloud sync | Y (web/PWA) | Y | Y | Y (cloud-only) | P | Y | P | Y | Y | P |
| WhatsApp bills | ? (not listed for Kanak) | SMS | ? | Y (API) | P (3rd party) | ? | N | Y | Y | ? |
| Hindi/Gujarati/regional UI | Y (EN/HI/GU) | Y (HI/GU) | ? | ? | ? | ? | ? | ? | Y | ? |
| Customer app / catalogue | N | e-com integration | design library | ? | N | ? | N | N | N | N |
| Staff roles/PINs, approvals | Y | ? | ? | ? | ? | ? | ? | P | P | Y |
| Guided setup + Excel import | Y | ? | ? | ? | ? | onboarding 6–10 wks | ? | ? | ? | ? |

### Inferences
- Table-stakes in 2026, which every serious buyer expects: rate board with per-purity rates, making/wastage, HUID on bill, old gold, barcode tags, GST bill, WhatsApp sharing, a mobile view. Kanak is at par on these, apart from tag printer formats and WhatsApp (which needs confirming).
- ERP-depth set (girvi, schemes, karigar, approval memos, estimates): Kanak is at par with Omunim and Marg, and ahead of Vyapar and myBillBook, which lack them all.
- Kanak's likely advantages: a modern multi-platform UI (Windows Store, Android, PWA) where rivals are faulted for dated Windows UIs and weak mobile apps; quick self-serve setup with Excel import where GoFrugal and WinGold need 4–10 weeks; built-in staff PIN/role approvals; EN/HI/GU out of the box. Language alone is not unique, since Omunim, myBillBook and SthirApp also offer it.
- Gaps, in priority order:
  1. GST e-invoice/IRN and e-way bill. Needed for shops above ₹5 crore and for gold movement where a state mandates it.
  2. GSTR-1/3B exports.
  3. Thermal/dumbbell tag printing (TSPL/ZPL), since A4 sheets suit only small shops.
  4. RFID, which is needed only for chains and large showrooms.
  5. Multi-branch stock transfer and rate push.
  6. Customer-facing catalogue, scheme-passbook app, or WhatsApp catalogue. Differentiators here are scheme self-service and online instalment payment.
  7. BIS HUID verification link.

### Gaps
- No official feature pages read for Logic ERP (jewellery), Acme Infinity, Swarnam or Gehna's customer app. "Swarnam" and "Ornaz" were not found under those names.
- Kanak's own e-invoice, GSTR, WhatsApp and multi-branch status was not given in the brief and should be checked in the product.
- No independent reviews or app store ratings were compared.

## What regulatory items must the software handle?

### Takeaway
The minimum compliance set is: BIS hallmark/HUID lines on the bill (the district list changes often, 398 districts as of Nov 2026); 3% GST with an IRN e-invoice once aggregate turnover exceeds ₹5 crore; e-way bill rules for gold, which differ by state; the cash limit and PAN/KYC at ₹2 lakh; PMLA record-keeping at ₹10 lakh cash; and girvi licence and interest caps under state money-lending acts.

### Cited Findings
- GST e-invoice threshold is ₹5 crore aggregate turnover, in effect since 1 Aug 2023. A ₹2 crore reduction has been discussed but not implemented — [SMFG India Credit](https://www.smfgindiacredit.com/knowledge-center/what-is-e-invoice-in-gst.aspx); [Tally](https://tallysolutions.com/gst/e-invoicing-limit-india/). B2C retail bills are outside e-invoicing, so this matters mainly for B2B and wholesale sales.
- E-way bill for gold: Cleartax says it became mandatory for gold after a Sept 2022 NIC update, with no consolidated EWB and Part-B vehicle details left blank for safety — [Cleartax](https://cleartax.in/s/gst-e-way-bill-for-gold-precious-stones). Earlier notes and press say the GST Council allowed states to mandate it intra-state (Kerala at ₹2 lakh, later reported as ₹10 lakh). The sources conflict, so state-level configuration is needed — [Outlook Business](https://www.outlookbusiness.com/news/gst-council-gst-council-to-consider-making-e-way-bill-mandatory-for-gold-precious-stones-news-204333)
- BIS: each hallmarked article has a unique, traceable HUID, which consumers can verify in the BIS CARE app — [BIS](https://www.bis.gov.in/hallmarking-jewellers/). District count, ₹40 lakh turnover exemption, bill-line requirements, silver HUID (voluntary), PMLA ₹10 lakh, ₹2 lakh cash and PAN, and Karnataka 18% girvi cap are all covered and cited in `reports/Jewelry shop management in India.md`.
- Marg assigns HUID items HSN 998348 at 18% (presumably the hallmarking service charge), per its own help — [Marg Care](https://care.margcompusoft.com/margerp/jewellery/171339/1/common). This conflicts with treating the hallmark charge as part of a 3% composite supply and needs a CA's view.

### Inferences
- Kanak should make rules server-side configuration: hallmark districts, state e-way thresholds, girvi caps by state, and cash/PAN limits.
- Compliance is a cheap differentiator. Rivals often handle HUID manually and split GST at 3%/5%.

### Gaps
- No current CBIC notification read on a gold-specific e-invoice exemption. A 2022 article mentioned one under the old ₹50 crore regime.
- State-by-state e-way thresholds for gold were not verified beyond Kerala.
- Under the Companies (Acceptance of Deposits) rules, the treatment of 11+1 schemes was not checked again here.
