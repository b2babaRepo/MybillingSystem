# GST, income-tax and record-keeping rules: walk-in sale later attached to a named customer or khata (India, 2026)

Note: research was short (5 tool calls). Most sources are secondary (TaxGuru, StudyCafe, Taxbuddy, CA sites). Before relying on any of this for compliance, check the official CBIC text at taxinformation.cbic.gov.in.

## What buyer details does GST need on a B2C invoice, and at what value thresholds?

### Takeaway
For an unregistered (B2C) buyer, Rule 46 needs the buyer's name, address, delivery address and state only when the invoice value is ₹50,000 or more. Below that, these details are needed only if the buyer asks for them. The standard items are always required: supplier details, serial number, date, HSN, value, tax rate and amount, and a signature.

### Cited Findings
- Rule 46 of the CGST Rules lists what a tax invoice must contain: supplier name, address and GSTIN; a unique serial number for the financial year; date; recipient details; HSN; description; quantity; taxable value; tax rate and amount by CGST, SGST/UTGST and IGST; place of supply; and signature — [CBIC Rule 46](https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/rules/cgst_rules/active/chapter6/rule46_v1.00.html)
- Unregistered recipient, value of ₹50,000 or more: the invoice must show the recipient's name and address, the delivery address, and the state name (and code in older text) — [GSTZen Rule 46](https://gstzen.in/a/tax-invoice-cgst-rule-46.html); [Taxheal](https://www.taxheal.com/rule-46-cgst-rules-2017.html)
- Value below ₹50,000: the same details are required only where the recipient asks for them to be recorded — [GSTZen](https://gstzen.in/a/tax-invoice-cgst-rule-46.html)
- Notification 38/2023 (from 4 August 2023) changed the proviso's wording. Sources describe it differently, so check the current CBIC text — [GSTZen](https://gstzen.in/a/tax-invoice-cgst-rule-46.html)
- For services sold through e-commerce operators or OIDAR suppliers to unregistered buyers, the state name is required whatever the value — [GSTZen](https://gstzen.in/a/tax-invoice-cgst-rule-46.html)

### Inferences
- The app can issue anonymous B2C bills below ₹50,000. At ₹50,000 or more, it should require the buyer's name, address and state before the bill is issued, not afterwards.
- If a walk-in buyer later asks for their name on the bill, a fresh document is the safer route (see the next question), even though the rule lets the name be recorded at the buyer's request.

### Gaps
- I did not verify the Rule 46 proviso that allows no invoice, or a consolidated daily invoice, for unregistered buyers when a bill is under ₹200. Check it on the CBIC page.
- I did not find whether the e-invoicing (IRN) B2C dynamic-QR rules apply to this shop's turnover.

## Can an issued invoice be edited to add or change the buyer, and how is it reported in GSTR-1?

### Takeaway
GST has no provision for editing an issued invoice. A buyer or GSTIN change is handled by a credit note against the original bill plus a new invoice. Credit notes must be reported by 30 November after the end of the financial year, or by the annual return date if earlier. Sources disagree on whether the GSTR-1 amendment screens can turn a B2C entry into B2B. The consistent, cautious answer is to cancel and reissue.

### Cited Findings
- Taxbuddy says the invoice type cannot be changed: a B2B invoice wrongly reported as B2C must be cancelled and a new invoice issued — [Taxbuddy](https://www.taxbuddy.com/blog/amend-gstr1-invoices)
- StudyCafe (2018) describes converting B2C invoices to B2B using the Table 10 "Amended B2C (Others)" option in GSTR-1. This conflicts with the source above — [StudyCafe](https://studycafe.in/how-to-amend-b2c-invoice-to-b2b-in-gstr1-35021.html)
- A wrong recipient GSTIN cannot be amended; a fresh invoice is needed — [TheMunim](https://themunim.com/blog/how-to-amend-gstr-1-and-time-limit/)
- GSTR-1A does not allow changes to the recipient's GSTIN and is generally not used for B2C supplies — [Tally](https://tallysolutions.com/gst/how-to-file-gstr-1a-invoice-corrections/); [IndiaFilings](https://www.indiafilings.com/gst-return-filing/gstr-1a-explained)
- Section 34 credit notes must be declared by 30 November after the financial year of the supply, or by the annual return filing date if earlier. After that a credit note can still be issued, but tax cannot be adjusted — [TaxGuru s.34](https://taxguru.in/goods-and-service-tax/section-34-understanding-credit-notes-gst.html)
- One forum view holds that moving a supply from B2C to B2B should not create a fresh tax demand when total tax is unchanged — [TaxTMI forum](https://www.taxtmi.com/forum/issue?id=120274)

### Inferences
- The app should treat issued bills as fixed. To attach a buyer, it should either:
  - (a) keep the bill unchanged and link it to a customer only in the app's own khata or receivable records, with no change to the GST document. This is fine for an unregistered buyer under ₹50,000.
  - (b) issue a credit note against the original bill, then issue a new invoice naming the buyer. This is needed when the buyer wants a B2B invoice with their GSTIN for input tax credit, or when the bill is ₹50,000 or more.
- Option (a) does not change any GST document, so it is the low-risk default for khata use.

### Gaps
- I found no CBIC circular that directly addresses changing the buyer after an invoice is issued. The rules above are inferred from practice sources.
- I did not verify any Finance Act 2026 changes to section 34.

## How should udhaar given to an unknown person be recorded so the books stay accurate?

### Takeaway
I found no authoritative source on this. Normal accounting practice is to record the sale as revenue when made and the unpaid amount as a receivable. Unidentified balances go to a clearly labelled suspense or placeholder debtor that is cleared later, with every reclassification logged.

### Cited Findings
- No sourced guidance found on placeholder versus suspense accounts for unknown khata customers.
- Rule 56 of the CGST Rules (and Rule 56(15) for electronic records) requires accounts that keep an audit log of any edit or deletion — [TaxGuru on audit trail](https://taxguru.in/company-law/demystifying-audit-trail-edit-log.html)

### Inferences
- Suggested approach: post the sale under a "Walk-in / Unidentified" debtor. When the buyer is identified, make a transfer entry from that debtor to the named customer's khata, with a date, user and reason, and leave the original sale untouched.
- Any balance still in the walk-in debtor at month-end should be reviewed.

### Gaps
- No ICAI or CA source was located. A CA should confirm the approach.

## What fraud and accuracy risks come with editable bills, party changes and backdating?

### Takeaway
The main legal controls are mandatory audit trails and the cash-receipt limit under s.269ST. Editable bills and party changes enable several kinds of misuse:
- suppressing sales by deleting bills
- moving a cash sale onto a khata to hide where cash went, or to load debt onto someone
- splitting bills to stay under the ₹50,000 or ₹2 lakh thresholds
- backdating

### Cited Findings
- Section 269ST bars receiving ₹2 lakh or more in cash from one person in a day, for a single transaction, or for one event or occasion. Splitting the amount into smaller payments does not avoid it — [TaxGuru](https://taxguru.in/income-tax/cash-transaction-limits-income-tax-law.html); [ClearTax](https://cleartax.in/s/update-sec-269st-clarification-repayment-loan-instalments-cash)
- The penalty under s.271DA equals the amount received and falls on the person receiving the cash — [TaxGuru](https://taxguru.in/income-tax/cash-transaction-limits-income-tax-law.html); [Business Today 2025](https://www.businesstoday.in/personal-finance/tax/story/payments-with-upi-neft-violating-cash-limits-can-trigger-heavy-tax-penalties-warn-experts-495306-2025-09-23)
- The penalty is not automatic: a tribunal deleted one where there was no bill or receipt evidence — [TaxGuru](https://taxguru.in/income-tax/cash-transaction-limits-income-tax-law.html); see also [WIRC-ICAI on 269ST/271DA](https://old.wirc-icai.org/images/material/CONTROVERSIES-IN-269ST-271DA.pdf)
- Companies must use accounting software whose audit trail records each change with its date, cannot be disabled, and is kept for 8 years. This is the proviso to Rule 3(1) of the Companies (Accounts) Rules 2014, from 1 April 2023, with auditors reporting on it under Rule 11(g) — [ICAI CA Journal](https://cajournal.icai.org/article-details/audit-trail-requirements-responsibilities); [TaxGuru](https://taxguru.in/company-law/audit-trail-compliance-rule-3-1-rule-11-practitioners-guide.html)
- Proprietorships fall outside the Companies rule but are still covered by the CGST edit-log requirement — [TaxGuru](https://taxguru.in/company-law/demystifying-audit-trail-edit-log.html)

### Inferences
- Design implications:
  - Never hard-delete or overwrite a bill. Log the user, time and reason for every party change, and keep the original sale date.
  - Block or flag cash bills of ₹2 lakh or more, and check the daily cash total per customer once a buyer is attached.
  - Warn when several anonymous bills to the same buyer look split to stay under thresholds.
  - Require owner approval to move a sale onto someone else's khata, and give that customer a statement or SMS so a wrongly assigned debt can be disputed.
- Re-attaching a cash sale as credit changes the cash book. The cash count and drawer reconciliation must be reversed with it, or a cash shortage gets hidden.

### Gaps
- I found no specific CA or auditor article on khata-reassignment fraud in kirana shops. These risks are inferred from the general audit-trail and s.269ST material.
- The income-tax rules for small proprietors keeping books (s.44AA, s.44AD) were not researched.
