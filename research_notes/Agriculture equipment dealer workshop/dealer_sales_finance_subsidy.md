# Farm Implement Dealer Sales, Finance, Subsidy and GST (India, 2025-2026)

## 1. Stock sourcing, margins and pricing

### Takeaway
Dealers are either OEM-authorised (tractor brand such as Mahindra/Sonalika plus its implements) or multi-brand implement dealers stocking regional makers (Fieldking, Shaktiman, Rotoking, Dashmesh, etc.). Public margin data is thin and promotional. Pricing is list price/"ex-showroom" plus a negotiated discount, and for subsidy sales the negotiated price is recorded on the portal.

### Cited Findings
- Blended dealership margin incl. service and spares is put at "~15%-18% in many cases". This comes from a promotional franchise blog, so weight it low — [FranchiseBazar](https://www.franchisebazar.com/blog/the-most-profitable-agriculture-equipment-dealerships-in-india-for-2026)
- Fieldking dealership listing shows margin figures of 9% / 5% and commission of 12% / 7% for two formats. The table is ambiguous — [SMERGERS](https://www.smergers.com/distributorship/fieldking/555tf/)
- Dealer income streams: tractor sales, implement sales, spares, servicing and subsidy-scheme sales. No figures given — [Indo Farm](https://www.indofarm.in/?p=5873)
- Indicative retail prices: Rotoking rotavator from about INR 53,000; Mahindra rotavator from about INR 80,000 — [TractorKarvan Rotoking](https://tractorkarvan.com/index.php/rotoking-implements/rotavator); [TractorKarvan Mahindra](https://tractorkarvan.com/index.php/mahindra-implements/rotavator)
- On subsidy portals the dealer uploads bill details, the implement and the **negotiated price**, plus the payment receipt — [Odisha DBT-FM operational modality 2024](https://agri.odisha.gov.in/sites/default/files/2025-03/OPERATIONAL%20MODALITY%20DBT-FM%20%282024%29.pdf)
- In Odisha, only machines approved by the State Level Technical Committee (SLTC) can be listed for subsidy sale, and manufacturers are empanelled through EOI notices — [OFMRDC SLTC manual](https://ofmrdc.odisha.gov.in/permanentFiles/SLTC%20USER%20MANUAL%20FOR%20MANUFACTURERS-PDF.pdf)

### Inferences
- The app needs list price, discount, negotiated price, and cost price per item to track margin. "On-road" mostly applies to tractors (RTO, insurance). Implements are sold at an ex-showroom or negotiated price, sometimes with transport added.
- Because subsidy is capped per machine, dealers often quote close to the portal's model price. Quotation and proforma documents matter.

### Gaps
- No reliable published dealer margin for implements specifically, and no OEM-vs-multi-brand distributor margin structure. You would need dealer interviews or OEM agreements.

## 2. How farmers pay

### Takeaway
Payment is a mix of cash/UPI, bank or NBFC farm-equipment loans (often seasonal, harvest-aligned repayment), KCC-linked investment credit, and informal dealer credit (udhaar) settled after harvest. For subsidy sales, the farmer usually pays the full price and the subsidy reaches the farmer's bank account later by DBT.

### Cited Findings
- KCC was extended in 2004 to investment credit, including equipment such as tractors — [Eicher Tractors blog](https://eichertractors.in/blog/?p=1481)
- The same vendor blog claims KCC-linked rates of 4-7% vs 9-15% standard, and repayment aligned to rabi/kharif harvest instead of monthly EMI. This is unverified — [Eicher Tractors blog](https://eichertractors.in/blog/?p=1481)
- Implement loans are asset-backed with harvest-cycle repayment. Lenders ask for a formal **quotation from an authorised dealer**, 6 months of bank statements or the KCC passbook, and a CIBIL score of about 650 or more — [TractorGyan](https://tractorgyan.com/tractor-industry-news-blogs/2359/agricultural-implement-loan-overview)
- NBFCs accept thinner credit files and disburse fast, at rates between bank and dealer levels, with flexible harvest-linked calendars — [The Credit People](https://www.thecreditpeople.com/loans/how-to-finance-a-mahindra-tractor)
- Mahindra Finance says approval takes 2 working days and no land mortgage is needed for a tractor loan — [Mahindra Finance](https://www.mahindrafinance.com/gu/faq/tractor-loan-emi-what-is-it)
- Banks with farm-machinery loan products include Canara Bank, Union Bank of India and RBL. L&T Finance has "Kisan Suvidha" implement and top-up loans — [Canara](https://www.canarabank.bank.in/pages/farm-machinery-loans); [L&T Finance](https://www.ltfs.com/our-products/farm-equipment-loan/kisan-suvidha-top-up-loan)
- Subsidy is paid by DBT to the farmer after verification. It is not deducted at the counter in the central and UP models — [Bajaj Finserv on UP DBT](https://www.bajajfinserv.in/dbt-agriculture-up); [agrimachinery DBT manual](https://www.agrimachinery.nic.in/Files/Product/DBT-FarmerManual----PDF.pdf)
- Odisha has used an e-RUPI voucher SOP for farm machinery, which is a variant where the subsidy goes as a voucher — [Odisha SOP e-RUPI](https://agri.odisha.gov.in/sites/default/files/2025-03/SOP%20e%20Rupi.pdf)

### Inferences
- The app should support split payment on one bill (cash + UPI + finance company + subsidy-receivable), a "financed by" field (lender, loan/DO number, disbursement pending), and a customer credit ledger with due dates tied to harvest (e.g. "after rabi, April"). It should also keep the subsidy amount expected vs received as a tracked receivable or memo.

### Gaps
- No hard data on what share of implement sales is cash vs financed vs dealer credit.

## 3. Government subsidy and dealer paperwork

### Takeaway
SMAM (now under PM-RKVY; revised operational guidelines dated 18 Dec 2025) gives individual farmers roughly 40-50% subsidy (higher for SC/ST/small/marginal/women/NE). It funds Custom Hiring Centres (CHCs) and Farm Machinery Banks. States run their own DBT portals. The dealer must be registered or empanelled on the portal, sell only listed (tested/approved) models, enter engine/chassis/serial numbers, and upload the invoice, receipt and a joint geo-tagged photo.

### Cited Findings
- SMAM revised operational guidelines dated 18-12-2025. Funding is 60:40 Centre:State (90:10 NE/Himalayan, 100% UTs). Tractors above 40 HP, combines and sugarcane harvesters are to be promoted only via CHCs or Farm Machinery Banks — [SMAM Revised Guidelines 2025 (HP copy)](https://agriculture.hp.gov.in/wp-content/uploads/2026/02/SMAM-Revised-Operational-Guidelines-dated-18-12-2025.pdf)
- Individual subsidy is 40-50%. CHCs get 40% of project cost up to INR 250 lakh, and Farm Machinery Banks get 80% up to INR 30 lakh. These are aggregator figures, and other sites differ — [govtschemes.in](https://www.govtschemes.in/node/143092); [Drishti IAS on CHC](https://www.drishtiias.com/state-pcs-current-affairs/custom-hiring-scheme-of-smam/print_manually)
- Central FMDBT flow: the manufacturer enters engine/chassis numbers online, the dealer selects them from that list when selling, and the dealer uploads the retail invoice/receipt from the dealer login. Engine no, serial no, chassis no, make and model are then verified. Physical verification follows, with a joint photograph (official + farmer + implement). The farmer gets SMS at each stage: registration, dealer selection, bill, manufacturer verification, physical verification, disbursement — [agrimachinery Initial Preparatory](https://agrimachinery.nic.in/Files/Product/Initial%20Preparatory.pdf); [agrimachinery DBT Farmer Manual](https://www.agrimachinery.nic.in/Files/Product/DBT-FarmerManual----PDF.pdf)
- Odisha: the dealer uploads a joint photo of farmer, implement and dealer, plus the bill, negotiated price and payment receipt — [Odisha DBT-FM modality 2024](https://agri.odisha.gov.in/sites/default/files/2025-03/OPERATIONAL%20MODALITY%20DBT-FM%20%282024%29.pdf)
- West Bengal 2025-26: the dealer must be listed on the portal, and purchase documents go to the ADA within 15 days (30 for solar pumps). Subsidy is released after geo-tagged verification — [WB FM notice](https://wbfms.wb.gov.in/documents/FM_Notice_in_English.pdf); [WB FMS guideline 2025-26](https://wbfms.wb.gov.in/documents/574-NAB-SEC_GUIDELINE_OF_FMS%202025-26.pdf)
- UP: the farmer registers on the agriculture DBT portal and books a token (INR 2,500 or 5,000 per reports). Oversubscription is settled by e-lottery. The farmer then buys from a dealer listed on the yantra tracking portal and uploads the bill, machine photo and serial number. Sources are aggregators, and the official portal was not checked — [Krishi Jagran](https://krishijagran.com/farm-mechanization/government-is-providing-50-subsidy-on-agriculture-machinery-equipment-through-token-system); [sarkariyojana](https://sarkariyojana.com/?p=123093)
- Buying from a dealer not registered under the scheme forfeits the subsidy. This is a secondary source — [TractorJunction](https://www.tractorjunction.com/tractor-news/smam-subsidy-for-farmers-eligibility-benefits-and-how-to-apply)
- Testing: FMTTIs and CFMTTI Budni issue test reports through a portal workflow (draft report, comments, final report) — [FMTTI flowchart](https://www.agrimachinery.nic.in/FMTTI_Doc/FlowChart/FMTTI%20Flowchart.pdf); [List of FMTTIs](https://agrimachinery.nic.in/FMTTI/Management/ListofFMTTI)
- An FMTTC test report (CSIR-CMERI) is explicitly not BIS certification, so the maker cannot use the ISI mark on its strength. Example report validity runs to 31 Mar 2031 — [CMERI knapsack sprayer report](https://cmeri.res.in/sites/default/files/Greenfarm%20Machineries%20GF-16%20Knapsack%20Sprayer.pdf)
- BIS presented that the Omnibus Technical Regulation for machinery would come into force from 01-Sep-2026. This is from a Sept 2025 deck, and the current status is unverified — [MHI BIS webinar](https://heavyindustries.gov.in/sites/default/files/2025-09/20250902_webinar-otr-machinerysafey.pdf)

### Inferences
- Per sale, the app should capture: model as listed on the portal, serial/chassis/engine number, farmer name/Aadhaar-linked registration/token number (store minimally), scheme name, quotation, proforma, tax invoice, payment receipt, photo attachment (geo-tag), and subsidy status (applied, verified, disbursed).
- Test-report number and validity per model are manufacturer data, but dealers are often asked for a copy, so the app should store them per product.

### Gaps
- Could not read state-specific checklists for MP, Rajasthan, Haryana, Punjab or MahaDBT within the time budget. FPO-specific scheme mechanics were not verified.

## 4. GST rates, HSN and e-way bill

### Takeaway
From **22 Sep 2025** (56th GST Council), most agricultural machinery moved from 12% to **5%**: 8432 soil preparation (ploughs, harrows, cultivators, rotavators, seed drills, levellers), 8433 harvesting/threshing/balers, and 8424 sprayers/sprinklers/drip. Tractors under 1800 cc and many tractor parts moved to 5%. Treatment of manual hand tools (8201) conflicts across sources.

### Cited Findings
- GST on agri machinery (8432/8433), tractors and parts cut to 5% from 22-Sep-2025 — [PIB factsheet](https://www.pib.gov.in/FactsheetDetails.aspx?Id=149269); [GST Council press release](https://gstcouncil.gov.in/sites/default/files/2025-09/press_release_press_information_bureau.pdf); [Shriram Finance](https://www.shriramfinance.in/gst/gst-on-farm-equipments)
- 8424 sprayers, sprinklers and drip went from 12% to 5% — [TractorJunction](https://www.tractorjunction.com/tractor-news/gst-reform-2025-tractors-and-agri-machinery-tax-cut-to-5-percent/); [NewsOnAir](https://www.newsonair.gov.in/pm-modis-vision-realised-as-gst-council-slashes-tax-on-agricultural-equipment)
- Tractors above 1800 cc stay at 18%. Tractor tyres/tubes went from 18% to 5%. Some parts depend on their own HSN — [Bajaj Finserv](https://www.bajajfinserv.in/gst-rate-on-tractors-in-india); [Autocar Pro](https://www.autocarpro.in/news/gst-on-tractors-and-tractor-parts-cut-to-5-128423)
- Trolleys and related items should be checked separately by HSN — [Shriram Finance](https://www.shriramfinance.in/gst/gst-on-farm-equipments)
- HSN 8201 hand tools (spades, hoes, rakes): sources conflict. One lists them as nil, another as a higher rate — [tax2win](https://tax2win.in/guide/agricultural-tools-cutlery-razors-and-knives-gst-rate-hsn-code); [Khatabook (2022)](https://khatabook.com/blog/chapter-82-tools-implements-cutlery-spoons-forks-gst-rate-hsn-code)
- E-way bill exemptions follow Rule 138(14) and state rules. No exemption specific to agri machinery was found — [Tally](https://tallysolutions.com/gst/eway-bill-exemption-list/)

### Inferences
- Default implement tax is 5% with an HSN master (8432, 8433, 8424, 8436, 8716 trolleys to be verified). The app must keep a per-item HSN and rate override, and an effective date for the rate change (old stock invoiced before 22-Sep-2025 was at 12%).
- Based on general GST rules (not specifically sourced here), an e-way bill is normally needed when consignment value exceeds INR 50,000. Most implements cross this, so dealers delivering or transferring stock need e-way bill support.

### Gaps
- Did not retrieve the CBIC notification text itself. Confirm the 8201 rate (widely understood to be nil for manually operated or animal-driven implements, unverified here) and the tractor-parts list.

## 5. Seasonality, customers, rental

### Takeaway
Demand tracks the monsoon and the two crop seasons. Peaks fall ahead of kharif sowing (May-July: rotavators, cultivators, seed drills, puddlers) and rabi sowing (Oct-Dec: rotavators, seed drills, harrows), plus harvest (Mar-May and Oct-Nov: threshers, reapers, balers). Customers include individual farmers, CHC operators, FPOs, and contractors doing custom hiring.

### Cited Findings
- Tractor wholesales were +45% YoY in Sept 2025 on monsoon, festive demand and the GST cut. Rabi sowing was +3% YoY by 9 Jan 2026. A weaker 2026 monsoon (El Nino) is flagged as a risk — [ICRA reports](https://www.icra.in/Rating/DownloadResearchSummaryReport?id=6869); [Autocar Pro ICRA](https://www.autocarpro.in/news/icra-report-tractor-industry-posts-strong-growth-amid-favorable-monsoon-conditions-128856)
- CRISIL says the GST cut, good rains and crop prices supported demand, and tractor-mounted equipment demand is rising — [CRISIL via Autocar Pro](https://www.autocarpro.in/analysis/crisil-analysis-gst-cuts-higher-crop-price-good-rains-boost-tractor-prospects-130491)
- SMAM channels expensive machines to CHCs and Farm Machinery Banks, which means a CHC/FPO buyer segment — [SMAM 2025 guidelines](https://agriculture.hp.gov.in/wp-content/uploads/2026/02/SMAM-Revised-Operational-Guidelines-dated-18-12-2025.pdf)
- Subsidy windows (e.g. UP token booking in October) create demand spikes tied to the portal calendar — [Krishi Jagran](https://krishijagran.com/agriculture-world/government-is-providing-50-subsidy-on-more-than-30000-agri-machines-apply-before-november-18/)

### Inferences
- The specific crop-month mapping above comes from general agronomy, not from a cited implement study. The app would benefit from season-wise sales reports and a rental (per hour/acre/day) billing mode for dealers who run custom hiring.

### Gaps
- No implement-specific seasonal sales data was found. Rental rates per acre were not researched.

## 6. Serial tracking, warranty, records

### Takeaway
Serial, chassis and engine numbers are central. Subsidy portals verify them against manufacturer-entered lists, so the dealer must record the exact serial on each invoice and keep invoice, photo and verification records.

### Cited Findings
- The manufacturer pre-enters engine/chassis numbers, and the dealer selects the matching number at sale. Officials verify engine, serial and chassis numbers along with make and model — [agrimachinery Initial Preparatory](https://agrimachinery.nic.in/Files/Product/Initial%20Preparatory.pdf)
- Joint photographs and verification reports are retained in the portal workflow — [Odisha DBT-FM 2024](https://agri.odisha.gov.in/sites/default/files/2025-03/OPERATIONAL%20MODALITY%20DBT-FM%20%282024%29.pdf)

### Inferences
- Stock should be held as serialized units (inward with serial at receipt, then sold, then delivered), with a warranty start date set at the invoice/delivery date and a printed warranty card/registration. OEM warranty registration usually happens on OEM dealer portals (not verified).

### Gaps
- No source found on standard implement warranty periods or legal record-retention specific to dealers. The general GST rule of keeping records for about 6 years applies, but it was not sourced here.
