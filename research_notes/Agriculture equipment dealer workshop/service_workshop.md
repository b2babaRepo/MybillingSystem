# Agricultural Equipment Service Workshop (India)

Note: This was a short research pass of about 10 tool calls, and most sources are vendor or aggregator pages. No official India-specific OEM workshop manual was retrieved. Anything not cited is listed under Gaps or Inferences.

## Workshop workflow (intake -> job card -> estimate -> parts/labour -> QC -> delivery -> invoice -> payment)

### Takeaway
Indian garage and tractor-dealer software follows the same basic flow: customer and machine intake, job card, estimate, digital approval, technician assignment, live job status, and a GST invoice with separate parts and labour lines, shared on WhatsApp. Since GST 2.0 (22 Sep 2025), tractor parts and most implements are taxed at 5%. Service charges are probably 18%, but that was not verified.

### Cited Findings
- Tractor DMS modules cover pre-sales, sales, spares and service. The service side has a job card and an invoice, and the system works online or offline — [DMS Tractors blog](https://dmstractors.blogspot.com/)
- Autowheel, a tractor dealer billing product, offers job card management (past service records, job status) plus GSTR-1/3B and HSN sales reports — [Techjockey: Autowheel](https://www.techjockey.com/detail/autowheel)
- GarageBox's workflow: initial estimate, digital authorization, technician task assignment, real-time job card updates, final invoice — [Capterra: GarageBox](https://www.capterra.in/software/1081068/GarageBox)
- MyBillbook's repair billing: pick a customer, add parts and labour items, create an estimate and convert it to an invoice. GST, discount and rounding are automatic, and sharing is over WhatsApp — [MyBillbook auto repair](https://mybillbook.in/free/invoicing-software/auto-repair/)
- Garage software listings advertise online estimate approvals and WhatsApp job updates and payment reminders — [Capterra: Garage Management System](https://www.capterra.in/software/1111203/Garage-Management-System); [AllWheels](https://www.capterra.in/software/1105545/AllWheels); [TTN Garage](https://www.getapp.co.uk/software/2099711/ttn-garage)
- GST 2.0 from 22 Sep 2025: tractor parts (tyres, tubes, hydraulic pumps, gearboxes, axles, clutches and so on) cut from 18% to 5%. Tractors under 1800cc are at 5% — [PIB doc](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/sep/doc202598630601.pdf); [Autocar Pro](https://www.autocarpro.in/news/gst-on-tractors-and-tractor-parts-cut-to-5-128423)
- Implements such as rotavators, harrows and seeders are said to be at 5%. One source warns that rates vary by HSN code — [TractorJunction](https://www.tractorjunction.com/tractor-news/gst-reform-2025-tractors-and-agri-machinery-tax-cut-to-5-percent/); [Busy](https://busy.in/gst-rates/tractor/)
- Installation and servicing charges are listed at 18% under GST 2.0 for farm equipment. This comes from a single, loosely formatted source — [Shriram Finance](https://www.shriramfinance.in/gst/gst-on-farm-equipments)

### Inferences
- Invoice lines need GST set per line (parts 5%, labour/service probably 18%, some consumables like oils possibly 18%) and HSN for parts, SAC for services. Do not hardcode a single rate.
- Job card fields: customer, mobile, village; machine type, brand, model, serial or chassis number, tractor it is used with, hour meter if any; complaint; an inspection checklist; before and after photos; estimate; approval (signature or WhatsApp OK); mechanic; status (Received -> Inspected -> Awaiting approval -> Awaiting parts -> In progress -> QC -> Ready -> Delivered); parts issued (deducted from stock); labour lines (flat rate per job or hours x rate); final invoice; payment or credit (khata).
- For farmers, credit sales and harvest-time settlement fit naturally with the app's existing khata ledger.

### Gaps
- No primary source on how Indian implement dealers' workshops actually do QC or delivery sign-off.
- The 18% GST on labour for farm machinery repair is not confirmed against a CBIC notification. A CA should check the SAC code (9987 maintenance/repair).

## PDI, first/free services, warranty claims, AMC, field service, pick-up

### Takeaway
Free services in India usually mean free labour, with oil, filters and consumables charged. The first service is around 50 hours. Implement warranty claims go through the selling dealer, the factory may inspect the part, and the customer often pays travel or transport costs.

### Cited Findings
- Eicher: the first service is at 50 hours and is labour-free, then every 250 hours or yearly — [Eicher blog](https://eichertractors.in/blog/?p=1730)
- In free services, labour is free but materials, filters and lubricants are chargeable. This is from a TAFE-related document and is a single source — [Scribd doc via search](https://www.scribd.com/document/479867782/Maintenace-of-Tractor)
- New Holland warranty includes 9 free service coupons within 36 months or 2,400 hours — [New Holland India](https://agriculture.newholland.com/apac/en-in/tools/warranty-term)
- Mahindra says it has 1000+ dealerships and 300+ authorised service centres in India — [Mahindra services](https://mahindratractor.com/services)
- Fieldking rotary tiller manual: warranty work goes through the authorised dealer it was bought from; the factory may inspect parts before honouring claims; the customer bears dealer travel and transport costs for warranty inspection; the dealer's delivery report must be signed and returned at purchase — [Fieldking manual (third-party host)](https://manualmachine.com/fieldking/fkdrhd7/23031457-operator-manual)
- Mahindra USA (not India): warranty parts and labour are free, but the customer pays for service calls and transport. Forum users say pick-up is a dealer courtesy — [Mahindra USA warranty PDF](https://www.mahindrausa.com/wp-content/uploads/2024/04/2024-Warranty-to-Purchaser-Statement-Tractors.docx.pdf); [TractorByNet](https://www.tractorbynet.com/forums/threads/cost-and-availibility-of-service-calls.84678)
- TAFE runs seasonal service camps with discounts ("Massey Service Utsav") — [Krishi Jagran](https://krishijagran.com/industry-news/tafe-launches-massey-service-utsav-with-attractive-offers-discounts/)

### Inferences
- The app needs to:
  - store a PDI or delivery report (checklist plus signature) tied to the serial number at sale
  - generate a free-service coupon schedule at sale (by date and hours)
  - mark a job as "free service", with labour at zero and parts charged
  - mark a job as "warranty", with lines claimable from the OEM
  - track warranty claims (claim number, failed part photo, part returned, status, credit note received)
  - track AMC contracts (period, visits included, visits used)
  - record field visits (km, travel charge line, van)
- Reminders for next service due, sent over WhatsApp or SMS, plus pre-season service camps would drive repeat visits.

### Gaps
- No official Indian Shaktiman, Fieldking or Mahindra implement free-service schedule or claim-form process was found.
- No data on AMC prevalence for implements, which is likely low and more common for laser levellers and harvesters, but this is unverified.

## Common repairs per implement

### Takeaway
Routine implement work is gearbox oil changes, blade or tine replacement, bearings and seals, and pre-season checks. Specialist jobs are laser leveller calibration and sprayer pump repair.

### Cited Findings
- Rotavator gearbox oil: SAE 80 changed every 60 hours (Apache), or GL5 80W/90 every 100 hours or 12 months with the first filter change at 30 hours (Camon) — [Apache manual](https://www.manualslib.com/manual/1888223/Apache-Euro.html?page=12); [Tracmaster FAQ](https://www.tracmaster.co.uk/apps/help-center)
- Replace tines when about 1/4" of tip remains, and torque the bolts as specified — [Honda tiller manual](https://www.manualslib.com/manual/719337/Honda-Tl6552.html?page=14)
- Blade-shaft bearing cleaning and oil seal replacement are standard maintenance — [Tarmo manual](https://www.manualslib.com/manual/3082103/Tarmo-Tar102.html?page=20)
- Laser levellers come with transmitter, receiver and control box parts. Some have field self-calibration — [Apogee Precision](https://m.indiamart.com/apogee-precision/profile.html); [Celec](https://www.agriculture-xprt.com/products/laser-guided-land-leveler-819118)
- Pre-season (Kharif) maintenance checklists are promoted by OEMs — [Eicher Kharif 2026](https://eichertractors.in/blog/?p=1730)

### Inferences
- Preload a "service catalogue" of flat-rate jobs per implement type:
  - Rotavator: blade set replacement (36/42/48 blades), gearbox oil, side gear/chain, bearings and seals
  - Plough: share sharpening or replacement
  - Disc harrow: disc and bearing replacement
  - Cultivator: tyne and point replacement
  - General: welding and fabrication by the hour
  - Laser leveller: calibration
  - Sprayer: pump seal and valve kit
  - Seed drill: tube and metering
  - Pre-season service package
- Each catalogue job should carry a default labour price and a linked parts kit.

### Gaps
- No sources found for Indian plough share, harrow disc or sprayer pump repair procedures or prices.

## Spare parts management

### Takeaway
Spares are the profit core: fast movers like rotavator blades, bolts, bearings, seals, oil and discs need minimum stock levels and OEM ordering. Shaktiman reportedly runs about 105 parts distributors.

### Cited Findings
- Shaktiman: about 64 distributors and 105 parts distributors, with 850-1000+ dealers. Figures vary by source — [TractorForEveryone](https://www.tractorforeveryone.com/knowledge-center/shaktiman-farm-equipment-indias-trusted-brand-for-affordable-and-durable-agricultural-implements); [TractorKarvan](https://tractorkarvan.com/shaktiman-implements)
- A claim of 48-hour spares delivery in major zones. This is marketing copy and unverified — [TractorForEveryone](https://www.tractorforeveryone.com/knowledge-center/shaktiman-farm-equipment-indias-trusted-brand-for-affordable-and-durable-agricultural-implements)
- Garage software bundles real-time inventory with job cards — [TTN Garage](https://www.getapp.co.uk/software/2099711/ttn-garage)

### Inferences
- Needed: part number plus OEM and compatible models, HSN at 5%, minimum stock and reorder alerts, purchase orders to an OEM or distributor, counter sale and workshop issue from the same stock, and warranty-returned part tracking.

### Gaps
- No data on actual fast-mover lists or turnover from Indian dealers.

## Workshop setup, staff, labour rates, seasonality

### Takeaway
No reliable published Indian labour rates were found. Rates are set by each dealer. Seasonal peaks come before Kharif (May-June) and Rabi (Oct-Nov).

### Cited Findings
- No hourly mechanic rate was published by any brand. Dealers set their own — [Mahindra services](https://mahindratractor.com/services) (no rates listed)
- Pre-monsoon (Kharif) service checklists point to a seasonal peak — [Eicher](https://eichertractors.in/blog/?p=1730)

### Inferences
- Likely tools: arc/MIG welding, angle grinder, bench grinder, hydraulic press, bearing puller, lathe (often outsourced), compressor, torque wrenches. Likely roles: service advisor/job-card writer, mechanics, welder/fabricator, parts counter clerk, field mechanic with van. All of this is unverified and comes from general knowledge.
- The app should support both flat-rate labour (common in rural shops) and hours x rate, plus per-mechanic job counts for incentives.

### Gaps
- Labour rates, space norms and staffing were not found in any source. FMTTI material was not retrieved.

## Existing DMS/workshop software features worth copying

### Takeaway
Features worth copying from Indian garage and tractor DMS products: job card with status, estimate to digital approval to invoice, technician assignment, service history by machine, inventory linkage, GST reports, and WhatsApp updates and reminders.

### Cited Findings
- Autowheel (tractor): job cards, service history, GST returns reports — [Techjockey](https://www.techjockey.com/detail/autowheel)
- GarageBox: estimate, digital authorization, technician assignment, live job card, invoice — [Capterra](https://www.capterra.in/software/1081068/GarageBox)
- TTN Garage, AllWheels: job cards, GST invoices, inventory, WhatsApp service reminders and automation — [GetApp](https://www.getapp.co.uk/software/2099711/ttn-garage); [Capterra](https://www.capterra.in/software/1105545/AllWheels)
- MyBillbook: estimate to invoice with parts and labour, WhatsApp share — [MyBillbook](https://mybillbook.in/free/invoicing-software/auto-repair/)
- Garage software is priced at roughly Rs 5,000-35,000 on IndiaMART (vendor listings) — [IndiaMART](https://m.indiamart.com/impcat/garage-software.html)
- Mahindra dealers use an OEM system (MSS) — [PCQuest](https://www.pcquest.com/mahindra-mahindra-instant-digital-enquiry-access/)

### Inferences
- The WhatsApp messages to automate:
  - job received, with the job card PDF
  - estimate, with an approve link or reply
  - ready for pickup
  - invoice and payment link
  - next-service-due reminder
  - free-service coupon expiry reminder

### Gaps
- Vyapar, Marg, Autorox and Tally add-on job card specifics were not checked.
- The Aftersale CRM tractor page redirected to an unrelated domain, so it was not used.
