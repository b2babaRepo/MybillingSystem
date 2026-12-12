# TallyPrime GST handling and import formats (as of Nov 2026)

## How TallyPrime does GST (ledgers, vouchers, GSTR-1, GSTR-3B, HSN, e-invoice, CMP-08) and which releases matter

### Takeaway
TallyPrime handles GST through ledgers under Duties & Taxes (Output and Input CGST/SGST/IGST), the standard Sales, Purchase, Receipt, Payment, Credit Note and Debit Note voucher types, and GST rates and HSN codes stored on stock items or ledgers. Since 5.0 (Sep 2024) it can upload and file GSTR-1, GSTR-3B and CMP-08 straight to the GST portal ("Connected GST"). The current release is 7.1 (Jun 2026).

### Cited Findings
- Release timeline from Tally's What's New page — [Tally What's New](https://tallysolutions.com/whats-new/):
  - 4.0, 12 Dec 2023: Excel import of masters and transactions with field mapping, and quarterly GSTR-3B in a single JSON for QRMP dealers.
  - 4.1, 12 Mar 2024: e-Commerce summary for GSTR-1.
  - 5.0, 10 Sep 2024: Connected GST, which can upload and file GSTR-1, GSTR-3B and CMP-08 from inside TallyPrime, plus real-time party validation against the GST portal.
  - 5.1, 2 Dec 2024: resolves GST conflicts between masters and transactions, and exports multi-period GSTR-1 to one Excel file.
  - 6.0, 23 Mar 2025: Connected Banking and the Phase III HSN Summary.
  - 6.1, 16 Jun 2025: IMS with GSTR-2B recomputation.
  - 6.2, 18 Jul 2025: Tax Invoice Format 2 becomes the default.
  - 7.0, 19 Dec 2025: "JSON Data Exchange" (named only, no details), IMS ITC reduction, and cancelling an e-Way Bill, e-Invoice and voucher together.
  - 7.1, 23 Jun 2026: IMS reconciliation with Books View, and GSTIN lookup from the portal.
- Conflict: a search summary of Tally's own marketing pages credits 6.0 with the GSTR-1/3B/CMP-08 filing, while the What's New page lists that feature under 5.0. The What's New page is treated as authoritative here — [Tally What's New](https://tallysolutions.com/whats-new/)
- Bulk e-invoice generation and offline JSON for exigency situations are supported, and e-invoice details flow into GSTR-1 — [Tally e-invoice help](https://help.tallysolutions.com/tally-prime/e-invoice-tallyprime/); [Tally GST software page](https://tallysolutions.com/gst-software) (vendor marketing)
- Composition scheme: TallyPrime is described as covering bill of supply through CMP-08 filing — [Tally ERP for small traders](https://tallysolutions.com/gst/erp-software-for-small-traders/) (vendor marketing)
- Tax ledgers: Output CGST/SGST/IGST must exist under Duties & Taxes and must be kept separate from the Input ledgers — [tally-write-mcp, PyPI](https://pypi.org/project/tally-write-mcp/) (secondary, third-party)

### Inferences
- Grocery Khata does not need to produce GSTR JSON for a CA who uses Tally. Once vouchers are in Tally with correct GST ledgers, party GSTIN/state and HSN, Tally builds GSTR-1, GSTR-3B, the HSN summary and CMP-08 itself.
- Composition shops (bills of supply) should be exported as Sales vouchers with no tax ledgers. The CA's Tally company would be set up as a composition dealer.

### Gaps
- I did not fetch the official per-return help pages (GSTR-1 tables, HSN summary rules).
- I found no details on 7.0 "JSON Data Exchange", so I could not confirm whether it is a new general-purpose import format.

## Import formats: XML, Excel templates, JSON and the HTTP gateway on port 9000

### Takeaway
There are three practical routes:
1. XML files imported through Alt+O > Import > Masters/Vouchers. This is what Vyapar, myBillBook and Zoho all produce.
2. Excel import with a mapping template (4.0 and later).
3. XML POSTed to TallyPrime's HTTP server, which listens on port 9000 by default.

XML has the best compatibility across versions and is the recommended primary export. Excel is a good secondary option for a CA on 4.0 or later.

### Cited Findings
- HTTP gateway: enable it under F1 Help > Settings > Advanced Configuration. The default port is 9000. Send a POST with content-type text/xml to localhost:9000. The company must be loaded in TallyPrime — [Tally developer: TallyPrime as server](https://help.tallysolutions.com/tallyprime-as-server/); [Integration with TallyPrime](https://help.tallysolutions.com/integration-with-tallyprime)
- Official envelope: `<ENVELOPE><HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER><BODY><IMPORTDATA><REQUESTDESC><REPORTNAME>Vouchers</REPORTNAME>...` A minimal voucher looks like `<VOUCHER VCHTYPE="Sales" ACTION="Create"><DATE>20240617</DATE><PARTYLEDGERNAME>...`. The response carries STATUS 1 for success and 0 for failure — [Tally XML integration](https://help.tallysolutions.com/xml-integration/); [XML interface](https://help.tallysolutions.com/xml-interface/)
- ALLLEDGERENTRIES.LIST holds ledger lines, each with LEDGERNAME and ISDEEMEDPOSITIVE. Tally's own sample, imported as an item invoice, uses LEDGERENTRIES.LIST. The party line is ISDEEMEDPOSITIVE=Yes, and the sales and tax lines are No — [Understanding Integration – Transactions](https://help.tallysolutions.com/developer-reference/introduction/understanding-integration-reports/) (search summary)
- In Invoice voucher view, ledger blocks must use LEDGERENTRIES.LIST, because Tally silently ignores ALLLEDGERENTRIES and saves an empty voucher. In accounting view, the party line goes first — [Termo Tally skill](https://termo.ai/skills/tally-skill) (secondary, unverified)
- The tallyprime-sdk example builds the party line as LEDGERENTRIES.LIST with ISDEEMEDPOSITIVE=Yes and a BILLALLOCATIONS.LIST — [docs.rs tallyprime-sdk](https://docs.rs/crate/tallyprime-sdk/latest/source/examples/create_ledger_entry.rs) (secondary)
- Excel import (4.0 and later) — [Import Data into TallyPrime](https://help.tallysolutions.com/import-data-in-tally); [Import FAQ](https://help.tallysolutions.com/tally-prime/data-exchange-tally-prime/import-data-faq/); [Sample Excel files](https://help.tallysolutions.com/tally-prime/download-sample-excel-files-with-data-for-import//); [Map top and bottom voucher entries](https://help.tallysolutions.com/map-top-and-bottom-voucher-entries/):
  - Columns are mapped to fields in a mapping template, which can be saved as a .tsf file and reused across companies if the file and sheet names match.
  - Required sales fields: Voucher Type Name, Voucher Date, Ledger Name, Ledger Amount.
  - "Ledger Details from multiple rows" handles several sales or tax ledgers on one voucher.
  - Rows are grouped into vouchers by the unique combination of type, date and number.
  - The Voucher Number column can be omitted.
  - Batches of 50,000 to 100,000 rows are recommended.
  - Bank transactions cannot be imported from Excel.
  - Tally publishes sample files for GST, e-way bill and e-invoice, bill allocation and multi-column layouts.

### Standard voucher XML (built from the cited conventions plus well-known Tally XML practice; check against a live TallyPrime before shipping)
The sign rule: debit lines carry ISDEEMEDPOSITIVE=Yes and a negative AMOUNT, and credit lines carry No and a positive AMOUNT. The lines of a voucher must sum to 0. DATE is YYYYMMDD.

```xml
<ENVELOPE>
 <HEADER><TALLYREQUEST>Import Data</TALLYREQUEST></HEADER>
 <BODY><IMPORTDATA>
  <REQUESTDESC><REPORTNAME>All Masters</REPORTNAME>
   <STATICVARIABLES><SVCURRENTCOMPANY>Shop Co</SVCURRENTCOMPANY></STATICVARIABLES>
  </REQUESTDESC>
  <REQUESTDATA>
   <TALLYMESSAGE xmlns:UDF="TallyUDF">
    <LEDGER NAME="Ramesh Traders" ACTION="Create">
     <NAME.LIST><NAME>Ramesh Traders</NAME></NAME.LIST>
     <PARENT>Sundry Debtors</PARENT>
     <ISBILLWISEON>Yes</ISBILLWISEON>
     <LEDSTATENAME>Uttar Pradesh</LEDSTATENAME>
     <COUNTRYNAME>India</COUNTRYNAME>
     <GSTREGISTRATIONTYPE>Regular</GSTREGISTRATIONTYPE>
     <PARTYGSTIN>09ABCDE1234F1Z5</PARTYGSTIN>
    </LEDGER>
   </TALLYMESSAGE>
  </REQUESTDATA>
 </IMPORTDATA></BODY>
</ENVELOPE>
```
In TallyPrime 3.0 and later, GSTIN and state are stored in dated sub-lists (LEDGSTREGDETAILS.LIST and LEDMAILINGDETAILS.LIST). Older flat tags are generally still accepted, but this is unverified. A safer approach is to export one ledger from the CA's own Tally and copy its tags.

The sales voucher below is intra-state, Rs 1000 plus 9% CGST and 9% SGST, for a total of 1180. Use REPORTNAME "Vouchers".
```xml
<TALLYMESSAGE xmlns:UDF="TallyUDF">
 <VOUCHER VCHTYPE="Sales" ACTION="Create" OBJVIEW="Accounting Voucher View">
  <DATE>20261101</DATE>
  <VOUCHERTYPENAME>Sales</VOUCHERTYPENAME>
  <VOUCHERNUMBER>GK/26-27/0001</VOUCHERNUMBER>
  <PARTYLEDGERNAME>Ramesh Traders</PARTYLEDGERNAME>
  <PARTYGSTIN>09ABCDE1234F1Z5</PARTYGSTIN>
  <STATENAME>Uttar Pradesh</STATENAME>
  <PLACEOFSUPPLY>Uttar Pradesh</PLACEOFSUPPLY>
  <PERSISTEDVIEW>Accounting Voucher View</PERSISTEDVIEW>
  <ALLLEDGERENTRIES.LIST>
   <LEDGERNAME>Ramesh Traders</LEDGERNAME>
   <ISDEEMEDPOSITIVE>Yes</ISDEEMEDPOSITIVE><ISPARTYLEDGER>Yes</ISPARTYLEDGER>
   <AMOUNT>-1180.00</AMOUNT>
   <BILLALLOCATIONS.LIST><NAME>GK/26-27/0001</NAME><BILLTYPE>New Ref</BILLTYPE><AMOUNT>-1180.00</AMOUNT></BILLALLOCATIONS.LIST>
  </ALLLEDGERENTRIES.LIST>
  <ALLLEDGERENTRIES.LIST><LEDGERNAME>Sales GST 18%</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>1000.00</AMOUNT></ALLLEDGERENTRIES.LIST>
  <ALLLEDGERENTRIES.LIST><LEDGERNAME>Output CGST</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>90.00</AMOUNT></ALLLEDGERENTRIES.LIST>
  <ALLLEDGERENTRIES.LIST><LEDGERNAME>Output SGST</LEDGERNAME><ISDEEMEDPOSITIVE>No</ISDEEMEDPOSITIVE><AMOUNT>90.00</AMOUNT></ALLLEDGERENTRIES.LIST>
  <!-- Round off line if needed, e.g. LEDGERNAME "Round Off", positive or negative paise. Inter-state: replace CGST+SGST with one Output IGST line of 180.00 -->
 </VOUCHER>
</TALLYMESSAGE>
```
- Purchase vouchers flip the signs. The supplier line is credit (No, positive), and the Purchase and Input CGST/SGST/IGST lines are debit (Yes, negative). The supplier's bill number goes in REFERENCE.
- A Receipt voucher has the cash or bank line as debit (Yes, negative) and the party line as credit (No, positive), with an Agst Ref BILLALLOCATIONS.LIST pointing to the invoice number.
- Masters must be imported before vouchers — [Vyapar guide](https://vyaparapp.in/guides/how-to-import-and-export-vyapar-app-data-into-tally)

### Inferences
- Recommended deliverable: two files, `masters.xml` (party ledgers, plus sales and tax ledgers if the CA wants them auto-created) and `vouchers.xml`, for a date range. This matches what competitors ship.
- The CA's ledger names should be configurable in Grocery Khata. The defaults would be "Sales GST 18%", "Output CGST" and similar.
- Accounting Voucher View avoids needing stock items in Tally. An item-invoice mode, using ALLINVENTORYENTRIES.LIST with stock items and HSN, can be added later.
- Use a stable GUID or REMOTEID per bill, so that re-exports overwrite the existing voucher instead of duplicating it. Vyapar's instructions set "Overwrite vouchers when same GUID exists" to Yes, which suggests this pattern.

### Gaps
- I could not fetch Tally's official full "Sample XML" page. The voucher XML above combines the cited conventions with prior knowledge, so test it on TallyPrime 5.x, 6.x and 7.x.
- I could not confirm the exact GST tag names in 7.x ledger masters, or the format of the 7.0 JSON Data Exchange.

## How Vyapar, myBillBook, Zoho and Marg export to Tally

### Takeaway
Vyapar, myBillBook and Zoho all export Tally XML as a master file plus a voucher file. None of them publish a separate price for the feature, and it is gated by plan. I found nothing on Marg.

### Cited Findings
- **Vyapar** — [Vyapar guide](https://vyaparapp.in/guides/how-to-import-and-export-vyapar-app-data-into-tally); [Vyapar video](https://vyaparapp.in/videos/how-to-export-vyapar-app-data-to-tally):
  - Export works from the desktop app only, under Utilities > Export to Tally, and needs the Gold license.
  - You pick a date range and transaction types: Sales, Purchase, Credit/Debit Notes, and cancelled sales.
  - It creates a "Tally Export" folder in Documents holding master.xml and voucher.xml.
  - Tally import settings to use: on 2.1, "Ignore errors during import" and "Overwrite vouchers with same GUID" set to Yes. On 3.0.1 and later, set the exception behaviour to ignore and import, and GUID overwrite to Yes.
  - Pirated Tally is not supported.
- **myBillBook** — [myBillBook help](https://mybillbook.in/s/data-export-to-tally/):
  - Path: Settings > Manage Business > Data Export to Tally.
  - You pick a date range and an email address, which can be the CA's, and the XML arrives by email. It is not real-time.
  - Covers parties, items, and product and service sales and purchases.
  - Availability may depend on plan, repeat requests may be rate-limited, and each business is exported separately.
- **Zoho Billing/Invoice** — [Zoho help](https://www.zoho.com/in/billing/help/marketplace-extensions/export-tally-xml-format.html):
  - Exports two files: master XML (items, accounts, customers) and transaction XML (invoices).
  - The feature is in early access and enabled through support.
  - In Tally, import the masters first. Records missing in Tally are auto-created.
- **Vyapar TaxOne**, a separate product, converts Excel or PDF to Tally XML — [TaxOne](https://taxone.vyapar.com/post/excel-to-tally-xml) (vendor blog)

### Inferences
- Emailing the export straight to the CA (the myBillBook pattern) suits Grocery Khata well, since it is mobile-first and has no desktop app.
- Include Receipts and Payments in the export, which neither competitor clearly covers, as a differentiator.

### Gaps
- I did not research Marg ERP's Tally export.
- I found no exact pricing for the feature from any vendor. Vyapar names only a "Gold license".

## Common import errors and how to avoid them

### Takeaway
Most failures come from four causes: missing masters, wrong import order, totals that do not balance (rounding), and bad dates or financial year. GSTIN and state mismatches cause GST classification problems rather than hard import errors.

### Cited Findings
- Official error list — [Import errors and resolutions](https://help.tallysolutions.com/?p=166250):
  - "Referenced master is missing" and "Parent group is missing".
  - "Name of voucher numbering series is not provided/invalid".
  - "No accounting or inventory entries are available".
  - "The date is out of Range! Can't import! Check Tally.imp for details".
  - Excel: "required fields are not set correctly in the mapping template" and "Worksheet Name is missing".
- Import errors are logged in Tally.imp, the runtime log lives in the install folder under /logs, and the Calculator pane helps validate fields — [Tally XML integration](https://help.tallysolutions.com/xml-integration/)
- Ledgers are matched by name, so the Sales, Output GST and party ledgers must already exist before import — [binaryic GST app](https://gstapp.binaryic.in/tally) (secondary)
- 5.1 added GST conflict resolution between masters and transactions — [Tally What's New](https://tallysolutions.com/whats-new/)
- The company must be open only once, and masters must be imported before vouchers — [Vyapar guide](https://vyaparapp.in/guides/how-to-import-and-export-vyapar-app-data-into-tally)

### Inferences (avoidance checklist for Grocery Khata)
- Always ship masters.xml, covering party ledgers under Sundry Debtors/Creditors and, optionally, the tax ledgers. Escape `&` and `<` in names, and keep names identical between the two files.
- Round every line to 2 decimals and add an explicit "Round Off" ledger line so that each voucher sums to exactly zero.
- Write dates as YYYYMMDD and check them against the financial year (April to March). Tell the CA that the Tally company's books must start on or before the earliest date.
- Use the full state names Tally uses (for example "Uttar Pradesh", "Delhi", "Jammu & Kashmir"), not codes. Validate each 15-character GSTIN and check that its first 2 digits match the state code.
- Pick CGST+SGST or IGST from the place of supply against the shop's state, which Grocery Khata already stores per bill.
- Use unique voucher numbers per FY series and stable GUIDs, so re-imports do not duplicate vouchers.

### Gaps
- I found no official message text for rounding mismatches or invalid GSTIN.
