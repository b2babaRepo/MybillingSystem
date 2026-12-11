# Warranty claim verification and replaced-parts tracking (Indian equipment dealer: note counters, gold testers, POS, e-safes)

## Verifying a claim is genuine (serial-to-invoice match, warranty start, void conditions, evidence)

### Takeaway
Mainstream software verifies a claim by looking up the unit's serial number. The serial record gives the customer, the sale or installation document, and the warranty and AMC expiry dates. Brand terms commonly void the warranty for a removed or altered serial sticker, an opened seal, accidents, misuse or physical abuse. For note counters, Godrej, Maxsell and Kores did not publish exact terms online; the warranty card in the box is where they appear.

### Cited Findings
- ERPNext Serial No holds Customer, Warranty Period (Days), Warranty Expiry Date, AMC Expiry Date and a Maintenance Status (under warranty or AMC) — [ERPNext Serial No](https://docs.frappe.io/erpnext/user/manual/en/serial-no)
- ERPNext Warranty Claim: picking the Serial No pulls the item and its warranty/AMC expiry. Status is one of Under Warranty / Out of Warranty / Under AMC / Out of AMC, and a user can set Out of Warranty when a unit was tampered with or the warranty is void under the dealer's terms. Resolution Date, Resolved By and Resolved Details (text plus images) are recorded — [ERPNext Warranty Claim](https://docs.frappe.io/erpnext/user/manual/en/warranty-claim)
- BUSY can track warranty separately for purchase, sale or installation at item level. This maps directly to the choice of warranty start: invoice date or installation date. Warranty cannot be kept without a serial number — [BUSY serial warranty tracking](https://busy.in/accounting-software/serial-number-warranty-tracking/); [BUSY FAQ](https://busy.in/faqs/how-can-i-track-item-warranty-using-serial-numbers-answerid-63066.md)
- BUSY's own pages conflict. The home-appliances page says warranty is held against sold units linked to the original invoice and serial, but an FAQ says claims cannot be linked to the original invoice — [BUSY home appliances](https://busy.in/accounting-software/retail-shop/home-appliances/); [BUSY FAQ list](https://busy.in/faqs/features/inventory-parameter-batch-serial-number/4/)
- Godrej appliance warranty terms void the warranty if the original serial-number sticker is removed, obliterated or altered. They exclude accidents, alterations, misuse, physical abuse and neglect — [Godrej front-load WM T&C (PDF)](https://godrejenterprises.com/Resources/Support/TCFORWARRANTYGODREJFULLYAUTOMATICFRONTLOADWASHINGMACHINES_30103227.pdf)
- A note-counter maker (Cassida, not Indian) excludes units whose seal portions were opened or tampered with, and units transported without the original packaging. Semacon excludes misuse or abuse — [Cassida manual](https://www.manualslib.com/manual/1498566/Cassida-C200.html?page=9); [Semacon warranty (PDF)](https://cdn.shopify.com/s/files/1/1147/6518/files/Semacon_One_Year_Warranty.pdf)
- Indian Godrej note-counter listings state a 1-year warranty, some "off-site" and some "onsite" — [IndiaMART Godrej listing](https://m.indiamart.com/proddetail/currency-counting-machine-mix-value-godrej-1-year-onsite-warranty-22936854755.html); [Flipkart Godrej Crusader](https://www.flipkart.com/godrej-crusader-lite-counting-machine-note/p/itmecb4c12a58bb7)
- Garage guidance: without a digital record and photos (including of the removed part), a shop has no objective evidence in a dispute — [GoClixy digital job cards](https://saas.goclixy.com/blog/auto-service-centre-digital-job-cards-india)
- GoFrugal job cards support a customer-approval step and recording complaints per asset — [GoFrugal Service Module](https://www.gofrugal.com/service-module.html)

### Inferences
- A practical check order:
  1. Look up the serial and confirm it exists in the dealer's sales.
  2. Match the invoice's customer and phone to the claimant.
  3. Compute the expiry from the start basis (invoice or installation date, per brand).
  4. Inspect the serial sticker and tamper seal.
  5. Take intake photos.
  6. Get the customer's signature on the job card listing the reported fault and condition.
  7. Record the diagnosis, then set the status to warranty, void (with reason) or chargeable.
- Void reasons should be a fixed list (physical damage, liquid, power surge/burnt PCB, unauthorised repair/seal broken, serial missing or altered), so that disputes and brand claims stay consistent. This is modelled on the Godrej and Cassida exclusions above.

### Gaps
- No published warranty terms were found for Godrej Security Solutions safes, Maxsell or Kores note counters, gold testers (XRF) or POS terminals. These are usually on the in-box warranty card.
- No source found specifically on power-surge or liquid exclusions for these categories. They are standard in electronics, but uncited here.

## Manufacturer warranty / RMA flow (dealer claims against brand, old part back, claim ageing)

### Takeaway
Little brand-dealer RMA process is public for these Indian brands. Generic OEM service practice is a separate indent for warranty parts, then a warranty invoice for the parts used, and a return document listing every item the engineer brings back. Brands reserve the right to refuse benefits on breach or misrepresentation.

### Cited Findings
- OEM-style (SAP-based, non-Indian) service manual: warranty parts go through a separate indent and a warranty invoice for the parts used. The return document must contain all items the service engineer returns, i.e. old part back — [DBMS Service User Manual (Scribd)](https://www.scribd.com/doc/280569336/DBMS-Service-User-Manual)
- Godrej reserves the right to refuse, discontinue or cancel warranty benefits on breach of terms or misrepresentation. Some offers require purchase from authorised dealers — [Godrej additional warranty T&C (PDF)](https://godrejenterprises.com/Resources/Support/AdditionalWarrantyTC_25121012.pdf)

### Inferences
- The dealer software should keep a "brand claim" record for each warranty job, with these fields:
  - brand
  - machine serial
  - part issued (new serial)
  - defective part (old serial)
  - date sent back
  - brand claim number
  - status (pending / approved / rejected / credited)
  - credit amount
- An ageing report (days since the part was used without a brand credit) shows how much dealer money is stuck with brands.

### Gaps
- No public dealer-portal or RMA documentation was found for Godrej, Maxsell or Kores. The time limits for returning defective parts are unknown.

## Recording parts replaced (SKU, part serial, old part serial, part warranty, chargeable vs free, machine timeline)

### Takeaway
Odoo and GoFrugal record parts consumed against the repair or job card and bill them only if the job is out of warranty. Odoo also records parts removed. No reviewed product documents a per-part warranty (for example 90 days on a replaced part) as a standard feature, so it would be a differentiator.

### Cited Findings
- Odoo Repair has Add (parts used), Remove (parts taken off the product) and Recycle lines, each with Demand, Done and Used. Ticking Under Warranty means the customer is not charged for parts. Out-of-warranty jobs create a quotation from the parts used plus a labour service product — [Odoo Repair orders](https://www.odoo.com/documentation/18.0/applications/inventory_and_mrp/repairs/repair_orders.html)
- GoFrugal tracks spares used on each job card from a separate spares inventory. Unused spares can be returned, service and spares can be billed on separate or combined invoices, and the job can be flagged as warranty or AMC. Assets are identified by manually defined customer asset IDs, with no serial tracking — [GoFrugal Service Module](https://www.gofrugal.com/service-module.html)
- Garage software links parts to job cards so stock is deducted automatically and the parts appear on the bill. Some tools track warranty on completed work and log re-jobs against the original card — [GoClixy buyer's guide](https://saas.goclixy.com/blog/best-auto-service-software-india-buyers-guide); [Alfa Decode](https://alfadecode.pages.dev/auto-repair-software)
- Customers often distrust whether parts were actually replaced (a "trust deficit") — [Autocar Pro](https://www.autocarpro.in/feature/can-a-garage-earn-more-by-showing-you-the-bill-135892)
- BUSY's serial tracking links each serial to its transactions, which gives the unit's history — [BUSY serial tracking FAQ](https://busy.in/faqs/how-can-i-track-products-using-serial-numbers-in-busy-answerid-59727/)

### Inferences
- A part line on a job should hold:
  - part SKU
  - quantity
  - new part serial (if serialised)
  - old part serial / condition
  - photo of the old part
  - chargeable or free (with reason: warranty, AMC or goodwill)
  - part warranty days, and the resulting part-warranty expiry
  - brand-claimable flag
- A machine timeline keyed by serial (sale, installation, each job, parts in and out, brand claims) lets a later claim on the same part be checked against that part's own warranty.

### Gaps
- Zoho FSM docs were not reviewed (tool budget). Its parts-on-work-order behaviour is unverified here.
- Odoo's page does not state how lot/serial numbers work on repair parts.

## Consumer law context (India)

### Takeaway
Under the Consumer Protection Act 2019 (in force July 2020), a product seller, not only the manufacturer, can be liable for harm from a defective product. This includes a product that does not conform to its express warranty. Misuse, alteration or modification at the time of harm is a defence for the seller, which is why intake evidence of tampering matters.

### Cited Findings
- Product liability (s.2(34)) covers a manufacturer, seller or service provider compensating for harm from a defective product or deficient service. Sections 82–87 are the product-liability chapter. Section 86 lists when a non-manufacturer seller is liable, including non-conformity with an express warranty. A seller is not liable if the product was misused, altered or modified. The Act took effect on 20/24 July 2020 — [Bar & Bench](https://www.barandbench.com/columns/product-liability-under-the-consumer-protection-act-2019-let-the-manufacturer-seller-beware); [Nishith Desai FAQ (PDF)](https://www.nishithdesai.com/fileadmin/user_upload/pdfs/NDA%20Hotline/FAQ-Consumer-Protection-Act-A4.pdf)

### Inferences
- A dealer who rejects a claim should keep the evidence: photos, the broken seal, the diagnostic report and the customer's signature. Misuse or alteration is the statutory defence.

### Gaps
- The exact statutory wording of s.86 and the limitation period for complaints were not verified from the statute text.
- Whether a business buyer (for example a bank or shop buying a note counter for commercial use) counts as a "consumer" was not researched.
