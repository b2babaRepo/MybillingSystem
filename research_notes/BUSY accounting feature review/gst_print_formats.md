# BUSY Accounting (Busy Infotech): GST Compliance and Invoice Print Formats

Note: nearly all sources are BUSY's own website and support FAQs (vendor docs). Menu labels differ a little between FAQs and releases. I did not check them against a live BUSY 21 install.

## What appears on a standard BUSY GST invoice and how customisable is it?

### Takeaway
BUSY has two print modes, both under Administration > Configuration > Invoice/Document Printing. "Standard" is an A4 layout where you turn each field on or off with Y/N. "Advance" is a template editor with header/body/footer sections, presets for A5, 3-inch and 4-inch slips, and trade presets. Heavily custom layouts are often done by BUSY or a dealer as a paid service.

### Cited Findings
- Menu path: Administration > Configuration > Invoice/Document Printing > Standard or Advance. Advance continues to Advance Format > Select Invoice Types — [BUSY invoice format](https://busy.in/busy-invoice-format/)
- Standard format is for A4. You pick the voucher type (sale, purchase and so on) and set each field to Y to show it or N to hide it. Take a backup before changing formats — [BUSY FAQ 48446](https://busy.in/faqs/how-do-i-configure-taxes-for-invoices-and-customize-invoice-templates-in-busy-answerid-48446/)
- Built-in formats: Standard (A4), A5 (half page), Slip 3 Inch (GST), Slip 4 Inch (GST). One FAQ also lists a 4-inch VAT slip — [BUSY FAQ list](https://busy.in/faqs/printing-problems/invoice-designing-modification/49/)
- The Advance format also has trade presets: Export, POS, pharma, retail — [BUSY invoice format](https://busy.in/busy-invoice-format/)
- Standard format holds company details, party billing and shipping details (can be turned off), voucher number and date, item columns, terms and bank details. You can add columns (discount, item extra info) or remove or adjust CGST/SGST columns. There is a live preview — [BUSY invoice format](https://busy.in/busy-invoice-format/)
- The company GSTIN prints by default on the standard format. "Print GST Separately With Items" = Y shows tax for each line. "Print Tax Summary" makes the bill GST-compliant — [BUSY FAQ list](https://busy.in/faqs/printing-problems/invoice-designing-modification/49/)
- HSN summary: set the print tax summary option to "with HSN". Lines with the same HSN but different GST rates are shown separately — [BUSY standard config FAQs](https://busy.in/faqs/printing-problems/standard-configuration/33/)
- Bank details (bank name, account number, IFSC) and terms and conditions are entered in the same printing configuration. There is also a print-title/copy option (for example Original/Duplicate) — [BUSY standard config FAQs](https://busy.in/faqs/printing-problems/standard-configuration/33/)
- Logo: set "print logo" = Y for each invoice type, give a JPEG path and adjust position and size. On a network, keep the file on the server PC. Signature: set the image path in the user image/signature configuration and turn it on in the standard printing config — [BUSY standard config FAQs](https://busy.in/faqs/printing-problems/standard-configuration/37/)
- E-invoice on print: Administration > Invoice/Document Printing > Standard > Sale Invoice, then turn on "Print E-invoice QR code" and "Print E-invoice IRN/Ack No./Ack Date". In Advance/custom formats you add the QR code or IRN field yourself — [BUSY e-invoice QR FAQ](https://busy.in/faqs/print-invoices-from-busy-qr-code-invoice-copy-included-what-options-should-enable-answerid-31002/)
- Advance format: header (company info, invoice number/date), body (items) and footer (bank details, signature, terms). Fonts (condensed, CPI, font15/font18), bold/italic via F4, alignment, lines, colours. Static fields (free text) and dynamic fields (data from BUSY, such as party GSTIN/PAN and rates). Portrait or landscape, any page size, several styles. Any QR, including UPI, can be printed. Images can be JPG or PNG — [BUSY invoice format](https://busy.in/busy-invoice-format/)
- One FAQ says the Advance header/body/footer are set with HTML coding — [BUSY FAQ list](https://busy.in/faqs/printing-problems/invoice-designing-modification/49/)
- Custom designs are a paid service through an authorised dealer, or by emailing support a sample. One FAQ quotes a fee of Rs 1,062 incl. GST — [BUSY FAQ list](https://busy.in/faqs/printing-problems/invoice-designing-modification/49/)
- PDF: open the sale voucher in modify mode and use the Print tab. Export > PDF is mentioned for BUSY Online — [BUSY invoice format](https://busy.in/busy-invoice-format/)
- Email: Administration > Configuration > Email Configuration > "Send Directly". Gmail and Yahoo need an app password. Export formats are PDF, Excel, HTML and CSV — [BUSY email FAQ](https://busy.in/faqs/to-send-sales-quotations-directly-via-email-or-whatsapp-from-busy-what-configuration-is-needed-answerid-41857); [TDS/TCS report FAQ](https://busy.in/faqs/taxation/tds-tcs-data-feeding-and-report/2/)
- WhatsApp sends an invoice PDF link, not an attachment. Turn on "Sent PDF Link for Invoice", turn on Send SMS in the voucher series, and turn on the prompt after save — [BUSY WhatsApp billing](https://busy.in/accounting-software/whatsapp-billing/). You add a WhatsApp format under SMS API Configuration and tick Upload PDF — [WhatsApp FAQ 3](https://busy.in/faqs/notification-tools/whatsapp/3/). Sending the PDF itself directly needs a paid integration through a partner — [WhatsApp FAQ 2](https://busy.in/faqs/notification-tools/whatsapp/2/). The manual workaround is to save the PDF and attach it in WhatsApp Desktop — [WhatsApp FAQ 8](https://busy.in/faqs/notification-tools/whatsapp/8/)

### Inferences
- Combining these, a standard BUSY GST tax invoice can show: logo and company header with GSTIN; title and copy label; invoice number and date; party bill-to/ship-to with GSTIN; item lines with HSN, qty, rate, discount and CGST/SGST/IGST columns; tax summary (optionally by HSN); totals; bank details; terms; signature; e-invoice QR plus IRN/Ack No/Date. In the Advance format you can also add a UPI QR.
- The Standard format is a fixed layout with on/off switches. Real layout changes need the Advance format or paid design help. That is a gap a simpler self-serve designer could fill.

### Gaps
- No source confirms a drag-and-drop "Invoice Designer" in BUSY 21. The docs only describe the Standard and Advance (field/HTML-based) formats.
- No source gives per-template field lists for the 3-inch and 4-inch thermal slips (for example whether the HSN summary or QR fits on them).
- SMS invoice content and DLT setup were not researched in depth.

## How are e-invoice and e-way bill done step by step?

### Takeaway
Both are generated from the sales voucher through GSP/API integration. E-invoice: tick "Einvoice Reqd" on the voucher, then BUSY gets the IRN, Ack and signed QR. E-way bill: turn on transport input in the voucher series, fill the transport window on save, then generate. Bulk generation runs through GST Misc. Utilities.

### Cited Findings
- First enable e-invoicing on the government e-invoice portal: Registration > E-invoice enablement, then GSTIN, captcha and previous-year turnover — [BUSY e-invoice FAQs](https://busy.in/faqs/taxation/e-invoice-generation/53/)
- Generating from a voucher: Transactions > Sales > Add/Modify, enter items and GST, save, turn on "Einvoice Reqd". In the IRN Generation window, optionally turn on "Treat taxable Amt & Tax Amt as Invoice Value", then generate — [BUSY e-invoice FAQs](https://busy.in/faqs/taxation/e-invoice-generation/53/)
- BUSY sends the invoice to the IRP directly. The IRP returns the IRN, Ack No and signed QR — [BUSY e-invoice page](https://busy.in/accounting-software/e-invoice.md); [QR generation](https://busy.in/gst/generation-of-qr-code-for-an-e-invoice)
- Rules and checks: generate within 30 days of the invoice date. Voucher number up to 16 characters with no special characters. GSTINs must be valid. HSN/SAC must be valid. UQC must be set in the unit master. BUSY checks these. Common rejections: e-invoicing not enabled, invalid GSP credentials, UQC or address errors, a cancelled GSTIN, a missing HSN — [BUSY e-invoice FAQs](https://busy.in/faqs/taxation/e-invoice-generation/53/)
- Fixing errors: correct the party master Location/Pincode (Alt+M). Do not change a voucher after its IRN. To correct one, cancel the voucher and its e-invoice (within 24 hours on the portal) and enter a new voucher. After 24 hours, use a credit or debit note — [BUSY e-invoice FAQs](https://busy.in/faqs/taxation/e-invoice-generation/53/); [BUSY e-invoice guide](https://busy.in/gst/step-by-step-process-for-e-invoice-and-irn-generation/)
- B2C invoices do not need an e-invoice — [BUSY QR FAQ](https://busy.in/faqs/taxation/e-invoice-print/11/)
- QR contents (per the GST schema): supplier/recipient GSTIN, invoice number and date, value, main item HSN, IRN — [BUSY e-invoice guide](https://busy.in/gst/step-by-step-process-for-e-invoice-and-irn-generation/)
- E-way bill setup: the company GSTIN must be configured. In Voucher Series Configuration (sales, purchase, sales return and so on), turn on "Input Transport Details" and "Generate E-way Bill After Saving" — [BUSY e-way bill FAQs](https://busy.in/faqs/taxation/e-way-bill-generation/22/)
- E-way bill per invoice: enter ship-to in the Billing/Shipping window. On save, the transport window opens: transporter, vehicle number (needed for Part B; it can replace transporter ID), place, pincode. Confirm the prompt or click "Generate E-Way Bill". The EWB number and date are written back into Transport Details — [BUSY e-way bill guide](https://busy.in/gst/how-to-generate-an-e-way-bill-in-india/); [BUSY auto e-way bill](https://busy.in/accounting-software/auto-e-way-bill/)
- Bulk e-way bills: Transaction > GST Misc. Utilities > E-way Bill Management > Generate/Print E-way > Automatic, then choose the voucher type and invoices. Transport details can be added later — [BUSY e-invoice FAQs](https://busy.in/faqs/taxation/e-invoice-generation/53/); [BUSY auto e-way bill](https://busy.in/accounting-software/auto-e-way-bill/)
- Changing an invoice after its e-way bill: cancel the voucher with its EWB and re-enter it — [BUSY e-way bill FAQs](https://busy.in/faqs/taxation/e-way-bill-generation/22/)
- The Standard edition lists automatic e-invoice and e-way bill / road challan generation — [BUSY Standard](https://busy.in/standard/)

### Inferences
- The flow is one click once the masters are clean (GSTIN, pincode, HSN, UQC). Most support questions are about bad master data, so validating fields before upload is the main way to help users.

### Gaps
- The exact screen for GSP/API credentials (e-invoice and EWB API user setup) was not found. The FAQs only say "valid GSP credentials".
- Which BUSY editions or plans include e-invoice/EWB, and any per-transaction cost, was not confirmed.

## What GST returns/reports exist? (plus GST setup and TDS/TCS)

### Takeaway
BUSY prepares GSTR-1 (and IFF) and GSTR-3B, and reconciles purchases against GSTR-2A/2B. Its marketing also lists 1/2A/2B/3B/9 reconciliation and GSTR-9. Filing is "Direct, JSON & Template". TDS and TCS are switched on in Features & Options and in the party master.

### Cited Findings
- GST setup: turn on GST when creating the company, set Sale/Purchase Types and Tax Categories, and create items with GST details — [BUSY FAQ 48446](https://busy.in/faqs/how-do-i-configure-taxes-for-invoices-and-customize-invoice-templates-in-busy-answerid-48446/)
- Returns: GSTR-1 and GSTR-3B preparation, e-invoicing, e-way bill, ITC reconciliation — [BUSY GST software](https://busy.in/gst-accounting-software). The Standard edition can upload GSTR-1/IFF directly — [BUSY Standard](https://busy.in/standard/)
- Reconciliation: purchases are auto-matched against GSTR-2B. Side-by-side 2A vs 2B comparison. Supplier-wise and invoice-wise views with mismatch-type filters. Value and tax mismatches flagged, rounding tolerance, month-wise ITC comparison, exportable reports, supplier filing-status check, GSTR-9. Filing is "Direct, JSON & Template" — [BUSY GSTR reconciliation](https://busy.in/gstr-reconciliation/)
- How to reconcile: turn on API access on the GST portal, download the GSTR JSON via GST Misc. Utilities, then run Reconcile — [BUSY reconciliation FAQ](https://busy.in/faqs/taxation/gst-reconciliation/19/)
- A third-party comparison notes final GSTR-3B filing may still need the GST portal — [BUSY comparison blog](https://busy.in/gst/best-gst-compliance-software-for-small-businesses-in-india-top-5-compared/) (this is BUSY's own blog, so not independent)
- TDS/TCS: Administration > Configuration > Features & Options > TDS/TCS to turn it on. Auto TCS on sales also needs TCS turned on in the party master. Auto TDS needs the TDS option under GST/VAT configuration — [TDS/TCS FAQ 24](https://busy.in/faqs/taxation/tds-tcs-data-feeding-and-report/24.md); [TCS FAQ 3](https://busy.in/faqs/taxation/tds-tcs-data-feeding-and-report/3/); [TDS/TCS latest norms FAQ](https://busy.in/faqs/how-do-i-configure-tds-and-tcs-in-busy-as-per-latest-norms-answerid-48470/). TDS/TCS reports can be exported and emailed — [FAQ 2](https://busy.in/faqs/taxation/tds-tcs-data-feeding-and-report/2/)

### Inferences
- For a small retail app, the parts users value most are probably GSTR-1 JSON export, a 3B summary, and a 2B match of purchases. GSTR-9 and TDS/TCS matter less for small shops.

### Gaps
- No source confirms CMP-08 (composition), ITC-04, or GSTR-4 reports in BUSY.
- No source was found on how the company GSTIN, item HSN, or party registration type (regular, composition, unregistered) are set up screen by screen.
- No independent review of reconciliation accuracy was found. BUSY 21 specifics such as release dates and 2026 changes were not confirmed. The sources are undated FAQs.
