# Warranty, AMC and repair ticketing for serial-numbered equipment (Indian dealer of cash counters, gold testers, POS, safes)

## Warranty: auto start from invoice + serial, lookup, extended warranty

### Takeaway
Indian accounting tools (BUSY) attach the warranty period to the serial at purchase/sale time, with separate purchase, sale and installation warranties. ERPNext keeps Warranty Expiry and AMC Expiry dates on the Serial No record, and a claim pulls them in automatically. Core Odoo only has an "Under Warranty" checkbox on the repair order. Serial-based warranty durations need a paid add-on there.

### Cited Findings
- BUSY tracks Purchase Warranty, Sale Warranty and Installation Warranty per serial-numbered item. The warranty period is set when the item is bought or sold. — [BUSY serial warranty](https://busy.in/accounting-software/serial-number-warranty-tracking/); [BUSY search summary](https://busy.in/faqs/how-can-i-track-item-warranty-using-serial-numbers-answerid-63066.md)
- BUSY links each serial to its sales voucher, which shows which customer got the unit. It has a Serial No.-wise Stock report, and AMC/Warranty Details reports under "Call Management". It has no dedicated phone-number lookup. Paid plans start at ₹5,000/year. — [BUSY](https://busy.in/accounting-software/serial-number-warranty-tracking/)
- ERPNext Warranty Claim: pick Customer, then Serial No. The system fetches item details and a Warranty/AMC Status (Under Warranty / Out of Warranty / Under AMC / Out of AMC). Warranty Expiry Date and AMC Expiry Date come from the Serial No record. — [ERPNext Warranty Claim](https://docs.frappe.io/erpnext/user/manual/en/support/warranty-claim)
- Odoo core: the repair order has a Lot/Serial field and an "Under Warranty" checkbox. When ticked, the customer is not charged for parts. — [Odoo Repairs docs](https://www.odoo.com/documentation/master/applications/inventory_and_mrp/repairs/repair_orders.html)
- Odoo has no automated warranty-duration management by serial. A paid third-party app ("Serial Number Guarantee Management") fills that gap. — [Odoo Apps: fal_sn_guarantee_management](https://apps.odoo.com/apps/modules/19.0/fal_sn_guarantee_management)
- Zoho FSM assets are recorded with serial number, install date and warranty term. Assets are available only in the Professional plan and above. One Capterra user noted there is no per-customer "parts sold with warranty" inventory. — [Zoho FSM plan comparison](https://zoho.com/fsm/plan-comparison.html); [Capterra review](https://www.capterra.in/reviews/1056173/zoho-fsm)
- Zoho forum users describe OEM warranty claims as a separate step after the repair. The dealer files with the manufacturer for parts and labour credit. — [Zoho community](https://help.zoho.com/portal/ja/community/topic/warranty-service-and-repair-in-zoho-fsm?page=1)
- GoFrugal: serviceable items billed at POS automatically become customer assets. — [GoFrugal Service Module](https://www.gofrugal.com/service-module.html)

### Inferences
- Best-fit model: when a sale invoice line carries a serial, create a SerialUnit/Asset with customer, invoice date, warranty_start (invoice date or installation date), warranty_months and warranty_end. Also store the dealer's purchase warranty (from the OEM) separately. That supports back-to-back claims.
- Extended warranty is best modelled as a sold contract (same as an AMC record with type = extended warranty) that pushes the coverage end date out.
- Lookup by phone resolves customer → assets. Lookup by serial resolves the asset directly. Both are cheap if the asset table exists.

### Gaps
- No source documented a vendor's "extended warranty" product flow specifically.
- I found no documentation for Marg ERP's warranty or service features.

## AMC: comprehensive vs non-comprehensive, PM schedules, renewal, GST

### Takeaway
Indian AMC tools centre on a contract list (active, expiring, expired, renewed) with reminders before expiry. Comprehensive contracts cover parts, while non-comprehensive ones cover labour or visits only. The common GST treatment is SAC 9987 (998717 for commercial machinery) at 18%, but sources disagree, so verify against CBIC.

### Cited Findings
- EbizIndia AMC software handles comprehensive or non-comprehensive contracts, with a dashboard of active, expiring, expired and renewed contracts. It sends automated daily email reminders, with configurable reminder days and a weekly digest. — [EbizIndia AMC software](https://www.ebizindia.com/amc-management-software.php); [EbizIndia guide](https://www.ebizindia.com/blog/?p=2336)
- Zoho FSM "Scheduled Maintenance" plans create recurring preventive work. Limits: 500 active plans on Professional, 1,000 on Premium, none on Free or Standard. Forum users have reported problems with the feature. — [Zoho FSM plan comparison](https://zoho.com/fsm/plan-comparison.html); [Zoho FSM assets](https://zoho.com/fsm/assets.html?src=ft)
- ERPNext links Warranty Claim → Maintenance Visit when an on-site visit is needed. AMC expiry is held per serial. — [ERPNext](https://docs.frappe.io/erpnext/user/manual/en/support/warranty-claim)
- GoFrugal job cards can be marked as under warranty or within an AMC period. — [GoFrugal](https://www.gofrugal.com/service-module.html)
- GST rates conflict across sources:
  - 18% for SAC 998717 (maintenance and repair of commercial and industrial machinery). — [BUSY SAC 998717](https://busy.in/sac-code-998717/)
  - Cleartax and Gimbooks list a 5%/18% slab for heading 9987, where 5% applies without ITC. — [Cleartax](https://cleartax.in/s/maintenance-services-gst-rates-sac-code-9987); [Gimbooks](https://www.gimbooks.com/blog/maintenance-repair-installation-services-9987-hsn-code-gst-rate/amp/)
  - A UP AAR treated an AMC with parts as a composite supply taxed at 18%. A Maharashtra AAR found services to be the principal supply. — [TaxGuru](https://taxguru.in/?p=704780); [TMI](https://taxmanagementindia.com/visitor/Detail_Case_Laws.asp?ID=371005)

### Inferences
- Data model: AmcContract has customer, type (comprehensive / non-comprehensive / extended warranty), start and end dates, price, billing (upfront or quarterly) and visits_per_year. It holds a list of covered serials, and generates PmVisit rows (due dates spread across the term, status). Renewal reminders go out at 30/15/7 days, ideally on WhatsApp. Renewal creates a new contract plus a service invoice at SAC 998717, 18%.
- Coverage logic on a ticket: comprehensive AMC or warranty means parts and labour are free. Non-comprehensive AMC means labour is free and parts are chargeable. No coverage means everything is chargeable.

### Gaps
- No primary CBIC notification was fetched. Confirm the 18% rate for 998717 and how parts in a comprehensive AMC are treated.
- No source gave specific renewal-billing UI flows.

## Service tickets: walk-in vs on-site, serial link, assignment, status, mobile app, OTP/signature, photos

### Takeaway
All the products examined use the same core pattern. A ticket, repair order or job card links to customer + serial, has an assignee, moves through a short status workflow, and closes with a signed report. Odoo separates bench repair (Repairs) from on-site work (Field Service, raised from Helpdesk tickets).

### Cited Findings
- Odoo Repair Order: Customer, Product, Lot/Serial, Under Warranty, Scheduled Date, Responsible, Tags. Statuses are Draft → Confirmed (parts reserved) → Under Repair → Repaired, or Cancelled. It has Parts, Services and Repair Notes tabs. — [Odoo Repairs](https://www.odoo.com/documentation/master/applications/inventory_and_mrp/repairs/repair_orders.html)
- Odoo Field Service: tasks can be created from email, web form, sales order or helpdesk ticket. The customer signs the worksheet report on mobile, and the report is emailed. — [Odoo Field Service](https://www.odoo.com/documentation/master/applications/services/planning/field_service.html); [Odoo FSM helpdesk](https://www.odoo.com/documentation/saas-15.1/applications/services/fsm/helpdesk.html)
- ERPNext Warranty Claim statuses are Open → Work In Progress → Closed or Cancelled. Closing auto-fills the Resolution Date, and the claim records Resolved By and Resolution Details. Images can be attached. — [ERPNext](https://docs.frappe.io/erpnext/user/manual/en/support/warranty-claim)
- Zoho FSM service report: the customer signature is drawn or uploaded, and the technician signs separately. A work order completes automatically when all its services and appointments are done, and can also be force-completed. — [Zoho FSM Service Reports](https://help.zoho.com/portal/en/kb/fsm/work-order-management/articles/service-report); [Zoho complete WO](https://help.zoho.com/portal/en/kb/fsm/faqs/work-orders/articles/how-do-i-complete-a-work-order-in-zoho-fsm)
- GoFrugal job card: with or without asset, priority, customer approval, multiple assets per card, assignment to one or more employees, one-click conversion to invoice, and customer advance adjusted on the bill. — [GoFrugal](https://www.gofrugal.com/service-module.html)
- Fieldproxy: a case study mentions OTP-based notifications, geofencing and GPS. — [Cuspera case study](https://www.cuspera.com/products/fieldproxy-x-18872/customer-story); [Capterra](https://www.capterra.in/software/213024/fieldproxy)
- FieldEZ offers warranty checks per part or equipment, e-signature and invoicing. One G2 user reported data loss on a bad connection. — [SourceForge FieldEZ](https://sourceforge.net/software/product/FieldEZ/); [G2](https://www.g2.com/products/FieldEZ/reviews)
- Effy (TechnoPurple) lists e-signature, contract management and service history tracking. — [SourceForge Effy](https://sourceforge.net/software/product/Effy/)

### Inferences
- Suggested ticket model: type (walk-in bench / on-site / PM visit / installation), serial, problem and photos, coverage snapshot (computed at intake), assignee and status. Proposed statuses: New → Assigned → In progress → Waiting parts → Ready / Completed → Delivered / Closed, plus Cancelled.
- Close on-site jobs with a customer OTP (SMS or WhatsApp) or signature, plus photos. Use a printed job-card slip for walk-ins.
- Offline tolerance matters, given the FieldEZ complaint about data loss on bad connections.

### Gaps
- I found no vendor docs confirming OTP-on-closure in a specific Indian product. The Fieldproxy mention is only "OTP-based notifications".

## Spare parts on tickets: stock deduction, van stock, chargeable vs free, service invoice

### Takeaway
Odoo is the clearest model. Part lines are Add / Remove / Recycle with real stock moves, warranty sets the price to zero, and a quotation or invoice is generated from the lines. GoFrugal keeps a separate spares inventory, with returns and combined or separate service and parts invoices.

### Cited Findings
- Odoo: confirming the repair reserves parts. Ending it consumes them, with a consumption warning if quantities differ from demand. Product Moves can be traced. If the item isn't under warranty, a quotation is created pre-filled with parts and total. — [Odoo Repairs](https://www.odoo.com/documentation/master/applications/inventory_and_mrp/repairs/repair_orders.html); [Odoo search summary of docs](https://www.odoo.com/documentation/master/applications/inventory_and_mrp/repairs/repair_orders.html)
- In Odoo's repair source code, the warranty flag sets the sale price to zero. — [Debian repair.py](https://sources.debian.org/src/odoo/18.0.0%2Bdfsg-2/addons/repair/models/repair.py)
- Odoo Field Service: marking a task done validates the stock picking. Tasks can be invoiced, including in bulk. — [Odoo Field Service](https://www.odoo.com/documentation/master/applications/services/planning/field_service.html)
- GoFrugal: separate spares inventory, parts tracked per job card, unused spares returned, and service and spares billed separately or combined. — [GoFrugal](https://www.gofrugal.com/service-module.html)
- Zoho FSM: parts are line items on the work order (10/20/30/50 per work order by plan). Stock across warehouses comes from the Zoho Inventory integration. I found no documentation confirming that completing a work order auto-deducts stock. — [Zoho FSM plans](https://zoho.com/fsm/plan-comparison.html)

### Inferences
- Model a technician's van or bag as a stock location (a per-technician warehouse). Issue parts to it by transfer and consume from it on the ticket. Use a daily reconciliation report.
- The service invoice is a normal GST invoice. Labour goes under SAC 998717 and parts under their own HSN codes, with the price set to zero where coverage applies. Keep zero-value lines for traceability.

### Gaps
- I found no primary docs for van-stock handling in FieldEZ, Effy or Fieldproxy.

## Technician roles, performance reports, serial lifecycle

### Takeaway
Reports in these products are mostly per-employee job counts, pending-job ageing and estimate-vs-actual variance. Serial history is built by linking the purchase, sale, contract and ticket records to one serial.

### Cited Findings
- GoFrugal reports: pending job cards, estimate vs actual amount and delivery-time variance, employee-wise job cards, job and complaint status. — [GoFrugal](https://www.gofrugal.com/service-module.html)
- Odoo Field Service timesheets per appointment drive labour billing and productivity tracking. — [Odoo Field Service](https://www.odoo.com/documentation/master/applications/services/planning/field_service.html)
- BUSY: a serial links to both its purchase and sales vouchers. — [BUSY](https://busy.in/accounting-software/serial-number-warranty-tracking/)
- Remindi advertises technician tracking and productivity monitoring. — [Techjockey Remindi](https://www.techjockey.com/detail/remindi)

### Inferences
- Technician role: sees only assigned tickets and own van stock, cannot edit prices or coverage, and closes jobs only with OTP or signature.
- Suggested reports: tickets closed, average TAT, first-time-fix rate, repeat-visit rate within 30 days, parts used, and PM visits done vs due.
- Serial timeline: purchase from supplier → stock → sale invoice (warranty start) → AMC contracts → each ticket, with parts swapped.

### Gaps
- I found no source documenting granular technician permission matrices.

## Pricing for small businesses

### Takeaway
Paid options for a small Indian dealer run from about ₹5,000/year (BUSY desktop) to about ₹1,000–1,800 per user per month (Zoho FSM, per a reseller). Asset and PM features sit in the higher tiers.

### Cited Findings
- Zoho FSM pricing:
  - Zoho's own help page lists Free and Standard editions; the snippet showed Standard at 30 USD per month base. — [Zoho FSM pricing KB](https://help.zoho.com/portal/en/kb/fsm/getting-started/articles/fsm-pricing)
  - An Indian reseller (unofficial) quotes Free (2 users), Standard ₹1,000 per user per month and Professional ₹1,800 per user per month. — [PrecisionTech](https://precisiontech.in/software/zoho/zoho-fsm/)
- BUSY paid plans start at ₹5,000/year, with a 15-day trial. — [BUSY](https://busy.in/accounting-software/serial-number-warranty-tracking/)
- Fieldproxy pricing conflicts across sources: "₹720/month" on SoftwareSuggest versus ₹4,999/month on an unofficial page, and custom pricing per Capterra. — [SoftwareSuggest](https://www.softwaresuggest.com/fieldproxy); [Capterra](https://www.capterra.in/software/213024/fieldproxy)
- One vendor comparison puts the Indian FSM category at roughly ₹500–3,000 per user per month. — [Capterra IN alternatives](https://www.capterra.in/alternatives/213024/fieldproxy)
- FieldEZ pricing is also inconsistent: a free first month per Capterra, and $8 for a 31–50 user tier per TrustRadius. — [Capterra](https://www.capterra.com/p/134327/FieldEZ/); [TrustRadius](https://trustradius.com/products/fieldez/reviews)
- IndiaMART AMC software listings range from about ₹699 per user to about ₹10,000 per piece. These are seller asking prices. — [IndiaMART](https://m.indiamart.com/impcat/amc-software.html)

### Inferences
- Bundling warranty, AMC and tickets into a billing app at no or low extra cost would undercut Zoho FSM Professional, which is the tier needed for assets and PM.

### Gaps
- I did not fetch official Odoo India pricing.
- I found no service or AMC module for Vyapar or Marg in my searches.
- I did not research ServiceMax or Salesforce Field Service directly. The van-stock-as-location pattern in this note is an inference.
