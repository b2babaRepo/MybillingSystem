# How Indian small-shop billing apps deliver GST filing, and options for Grocery Khata (as of 1 November 2026)

Evidence caveats: all prices were seen on 1 Nov 2026 unless another date is given. Most vendor statements are marketing claims. Many search-result details came from summarised snippets, not full pages. Only the myBillBook pricing page, Sandbox pricing and docs pages, and the GSTR-1 gist were fetched directly. The Vyapar pricing page returned no usable content.

## What do Vyapar, Khatabook, myBillBook, Marg and similar offer for GST reports, GSTR JSON export and direct filing, and at what prices?

### Takeaway
The confirmed pattern among the mass-market apps is "prepare and export"; myBillBook explicitly claims GSTR-1 JSON export, and no source here confirms direct return filing in Vyapar, Khatabook or myBillBook. Prices for entry GST-capable plans sit at roughly ₹3,400-4,000 a year, but Vyapar, Khatabook and Marg need confirmation from the vendors.

### Cited Findings
**myBillBook**
- Vendor pricing page, seen 1 Nov 2026: Plus ₹291/month (₹3,490/year), Pro ₹333/month (₹3,990/year), both 1 business, 1 user + 1 CA; Pro Max from ₹570/month, billed annually, 2 businesses, 3 users + 1 CA. Prices shown are discounted — [myBillBook pricing](https://mybillbook.in/pricing)
- The same page lists unlimited e-way bills and e-invoicing under Pro Max only; it does not mention GSTR reports, JSON or filing. Its FAQ says the basic plan starts at ₹349/month, which conflicts with the ₹291 table price — [myBillBook pricing](https://mybillbook.in/pricing)
- Vendor claim: GSTR-1 data can be exported as JSON to file returns — [myBillBook](https://mybillbook.in). Vendor landing pages tie JSON GSTR reports to a "Diamond" plan, at conflicting prices of about ₹217 or ₹250/month — [landing page](https://freetrial.mybillbook.in/best-gst-accounting-software.html). These plan names differ from the current pricing page, so the page may be stale.
- A competitor reports Diamond at ₹3,490/year and an Enterprise tier from about ₹6,840/year, as of July 2026 — [Accountune](https://www.accountune.com/mybillbook-alternatives)

**Vyapar**
- Third-party listing: free mobile plan; desktop Silver from about ₹3,399/year, Gold higher (date unclear) — [IT for SME](https://www.itforsme.in/pricing/vyapar-india). A tracker lists Gold Desktop at $7.5/month for 2026 — [PricingSaaS](https://pricingsaas.com/companies/vyapar)
- Vyapar's TaxOne product for CA firms is described as preparing GSTR-3B datasets in Excel/JSON; this is not evidence for the shop app — [TaxOne](https://taxone.vyapar.com/post/150-client-gst-deadline-mgmt)
- A low-quality third-party blog says invoices export as PDF, Excel or JSON — [CodeGenes](https://www.codegenes.net/blog/vyapar-download/). Not corroborated.

**Khatabook**
- Competitor claim: Khatabook costs ₹156/month and lacks e-invoicing and e-way bills (undated, competitor marketing) — [myBillBook comparison](https://freetrial.mybillbook.in/billing-alternative-khatabook.html)
- eKhatabook is a separate brand; do not merge its features with Khatabook's — [Techjockey](https://www.techjockey.com/detail/ekhatabook)

**Marg**
- Third-party descriptions: Marg ERP 9+ handles GST invoices, e-way bills and ITC reconciliation — [Webtel](https://webtel.in/Blog/Top-5-GST-Filing-Software-in-India/3387); return filing is listed as a feature without mechanism — [SaaSCounter](https://www.saascounter.com/products/marg-gst). Webtel is itself a compliance vendor.

**Comparators with documented export**
- Zoho publishes help on exporting GSTR-1 details and JSON — [Zoho Books](https://www.zoho.com/in/books/kb/gst/export-gstr1-details.html), [Zoho ERP](https://www.zoho.com/en-in/erp/kb/filing-and-compliance/export-json.html)
- Tally says its exports are compatible with version 2.0 of the validation APIs used in the offline tool — [Tally](https://help.tallysolutions.com/docs/te9rel60/Tax_India/gst/exporting_gstr-1.htm)

### Inferences
- A CA seat appears to be a standard feature at the low end (myBillBook includes one on every plan). This is a cheap feature for Grocery Khata to match.
- JSON export alone is table stakes, not a premium differentiator, if the myBillBook claim holds on its entry plan.
- e-Invoice and e-way bill are upsell features, and most kirana shops will not need e-invoice (see threshold under offline export).

### Gaps
- Current official Vyapar, Khatabook and Marg prices were not obtained. Check pricing pages manually or with sales.
- Whether Vyapar exports portal-valid GSTR-1 JSON, and on which plan.
- Whether any of these four files directly through a GSP. No reliable source was found, in either direction.
- Khatabook's GST feature set from a non-competitor source.
- Which myBillBook current plan carries JSON export.

## GSP/ASP routes: who qualifies, providers such as ClearTax, Masters India, Sandbox; pricing and onboarding

### Takeaway
Grocery Khata should not try to become a GSP; the realistic route is an ASP tie-up with an existing GSP or an API layer. Sandbox's documented path is onboarding as an ASP with Quicko GSP, while filing-API prices are not public at any of the three named vendors.

### Cited Findings
- Historic GSP criteria (2016-17, current validity unconfirmed): Indian company or PSU — [BankBazaar](https://www.bankbazaar.com/tax/gsp-gst-suvidha-provider.html); first phase reportedly needed three years in existence and ₹10 crore average turnover, lowered to ₹5 crore in phase two — [Medianama](https://www.medianama.com/2016/10/223-gst-network-apis-eligibility-criteria/), [Inc42](https://inc42.com/buzz/flipkart-gstn-gsp-gst)
- Applicants needed at least 60% in a software demonstration test — [KnowYourGST](https://www.knowyourgst.com/article/procedure-to-apply-and-become-a-gstn-suvidha-providers-gsp-for-gst-returns-and-invoice-filings-and-list-of-gsp-6/). Infrastructure is tested before production API access — [Tax2Win](https://tax2win.in/guide/role-of-gst-suvidha-providers)
- An ASP needs no separate GSTN empanelment but must tie up with a GSP — [Tally](https://tallysolutions.com/gst/what-is-asp-in-gst-understanding-application-service-providers-and-their-role/)
- Sandbox docs: Sandbox is a TSP integrated with Quicko GSP and others, and users must onboard as an ASP with Quicko GSP. Covers taxpayer-authenticated compliance APIs, e-invoice, e-way bill, IMS, GSTR-2A/2B reconciliation; public verification and filing-status lookups need no taxpayer authentication — [Sandbox docs](https://developer.sandbox.co.in/docs/gst)
- Sandbox pricing page, seen 1 Nov 2026: free trial, custom enterprise pricing, cost calculator; no GST rates shown — [Sandbox pricing](https://sandbox.co.in/pricing)
- A community project (not official) describes the Sandbox flow as taxpayer session (6-hour token), then EVC OTP, then GSTR-1 submit — [MCP listing](https://claudemarket.ai/mcp/vishnu27597/sandbox-gstr1-mcp)
- API access on the GST portal can be enabled by the taxpayer with a 6-hour or 30-day session (vendor explainer) — [IRIS GST](https://irisgst.com/?p=19438)
- Masters India: covers GSTR-1, 3B, 9, 6, 9C, ITC-04, 7 — [docs](https://docs.mastersindia.co/masters-india-gst-software). Vendor calls API pricing "minimal" but gives no figure — [Masters India](https://www.mastersindia.co/goods-and-services-tax-gst-api/). Review site reports a callback-only route — [FitGap](https://us.fitgap.com/products/044698/masters-india)
- ClearTax: docs list a GST 2.0 API and a GST GSP API; no prices seen — [ClearTax Docs](https://docs.cleartax.in/cleartax-docs/gst-api/gst-api-reference/resources-and-masters)

### Inferences
- Likely shop-side friction with direct filing: each taxpayer must enable API access on the portal, grant an OTP-based session, and complete EVC. This is my reading from the sources above, and needs a pilot to measure.
- Direct filing adds a dependency, a per-call cost and more sensitive data flow; JSON export avoids all three. Start with export.
- Sandbox looks like the fastest technical trial because it has public docs and a free trial; Masters India and ClearTax require sales conversations.

### Gaps
- Current GSP eligibility from GSTN. The developer portal was not checked; the figures above are 2016-17 and should not be relied upon.
- Actual per-call or per-GSTIN pricing, minimum commitments and onboarding timelines for all three vendors. Request written quotes.
- Whether Quicko onboarding has entity, audit or security conditions. Whether a small company or sole proprietor can qualify as an ASP.
- Whether a 30-day session is available through each vendor.

## GSTR-1 offline-tool JSON format and CSV templates: how an app can export without GSP access

### Takeaway
An app can generate an upload-ready JSON file without GSP access, because the user uploads it to the portal. The main risk is format drift: no official public schema was found, so test every release with real portal uploads, especially Table 12 HSN.

### Cited Findings
- The offline tool generates a JSON file that is uploaded on the GST portal — [Tally](https://help.tallysolutions.com/docs/te9rel66/Tax_India/gst/filing_gstr1.htm)
- A community spec states GSTN has not published an official JSON schema and that it was reverse-engineered through portal testing — [gist](https://gist.github.com/the-solipsist/d60d4ec9dea279406916b604555ac21e). It has internal inconsistencies, such as a trailing comma in the schema and an example that does not match it, so treat it as a starting point.
- Per that spec: required top-level keys are `gstin`, `fp` (MMYYYY), `hsn`, `doc_issue`; optional sections include `b2b`, `b2cl`, `b2cs`, `nil`, `cdnr`, `cdnur`, `exp`, `at`, `txpd` and amendments. Dates are DD-MM-YYYY — [gist](https://gist.github.com/the-solipsist/d60d4ec9dea279406916b604555ac21e)
- `b2cs` is a flat array of `pos`, `rt`, `txval`, `sply_ty` and tax fields; `b2b` nests `ctin`, `inv`, `itms`, `itm_det`; `hsn` uses `hsn_b2b`, optional `hsn_b2c`; `doc_issue.doc_det` records serial ranges and cancellations. Including fields such as `chksum` reportedly causes a "Technical Error" — [gist](https://gist.github.com/the-solipsist/d60d4ec9dea279406916b604555ac21e)
- Open-source CLI `onyb/gst` claims portal-ready JSON from Excel/CSV across 30 GSTR-1 worksheets, including HSN and documents issued; a work in progress — [GitHub](https://github.com/onyb/gst)
- Known failure: negative HSN quantity breaks JSON upload — [Tally](https://help.tallysolutions.com/article/te9rel60/Tax_India/gst/exporting_gstr-1.htm)
- Table 12 is split into B2B and B2C tabs, HSN comes from a dropdown, and cross-table validations started as warnings. Advisory is dated 11 Apr 2025 for the April 2025 period, though other sources give Feb or May 2025 — [TaxGuru](https://taxguru.in/goods-and-service-tax/hsn-code-gstr-1-table-12-april-2025.html), [Taxmann](https://www.taxmann.com/post/blog/phase-3-of-reporting-of-hsn-codes-in-table-12-of-gstr-1-1a-to-be-implemented-gstn/)
- One source says HSN is mandatory on B2B lines and optional on B2C below ₹5 crore — [invoicedataextraction](https://invoicedataextraction.com/blog/gstr1-hsn-summary-from-sales-invoices-india). Single non-official source.
- GSTR-3B outward liability auto-populated from GSTR-1/IFF became non-editable from the July 2025 period; corrections go through GSTR-1A before filing 3B — [ClearTax](https://cleartax.in/s/gst-return-filing-rule-changes-from-july-2025), [GSTN advisory copy](https://www.mahagst.gov.in/public/uploads/gstnadvisory/1760597577_326%20Attention%20%E2%80%93%20Hard%20-%20Locking%20of%20auto-populated%20liability%20in%20GSTR-3B.pdf). Table 3.2 timing conflicts across sources — [Lakshmikumaran](https://lakshmisri.com/insights/articles/hard-locking-gstr-3b-a-new-compliance-milestone-and-its-pitfalls), [Computax](https://www.computaxonline.com/blog/post/2026/07/09/gst-itc-auto-restriction-gstr-2b-gstr-3b-hard-locking)
- e-Invoice threshold is reported as ₹5 crore AATO, unchanged as of June 2026; lower-limit claims are unconfirmed — [Accountune](https://www.accountune.com/e-invoicing-compulsory-india-small-business-2026), [GimBooks](https://www.gimbooks.com/blog/5-crore-e-invoice-turnover-rule-2026/amp/)
- Composition dealers: ₹1.5 crore limit for traders (₹75 lakh in some special category states), with quarterly CMP-08 and annual GSTR-4 — [Accountune](https://accountune.com/how-to-file-gstr-4-composition-scheme), [Busy](https://busy.in/gst/guide-to-gstr-4.md). Blog sources disagree on the GSTR-4 due date (30 April vs 30 June) — [TaxBuddy](https://www.taxbuddy.com/gstr-4), [EZTax](https://EZTax.in/gst/gstr4-explained)

### Inferences
- Because 3B outward liability now follows GSTR-1, an error in the app's export flows straight into tax payable. This raises the value of pre-export checks and a CA review step.
- Suggested data needed: GSTIN and state of the shop, buyer GSTIN (B2B), place of supply, HSN and UQC per item, rate, gross/net values, and continuous invoice series with cancellations.
- Suggested order: (1) GSTR-1 summary and JSON for B2C-heavy regular shops, plus a CA-friendly Excel, (2) composition-dealer quarterly turnover report, since many kiranas may be on that scheme or unregistered. The share is not sourced.
- Billing apps that assume GSTR-1 for all shops would miss composition dealers, who do not use it, based on the CMP-08/GSTR-4 sources above.

### Gaps
- The latest official offline-tool version and Excel/CSV templates were not retrieved from gst.gov.in. Download them directly; confirm section names and the current `version` value.
- Whether the CSV templates accept the current Table 12 split. Nothing found.
- GSTN developer portal schema access terms were not checked.
- Whether Table 12 warnings have since become hard blocks. Nothing dated 2026 was found.
- The current composition tax rate for traders, and the FY 2026-27 threshold.
- GST registration threshold and QRMP/IFF rules: the search did not return usable results.

## Is there a filing role for accountants, and what are the liability and data-privacy (DPDP Act) implications?

### Takeaway
Yes. A CA or GST practitioner can file for the shop, but the shop stays responsible for correctness under Section 48(3). The likely safest product position is "app prepares, accountant reviews, taxpayer approves," with DPDP duties from May 2027 planned for now.

### Cited Findings
- Section 48(2) allows an authorised practitioner to furnish outward-supply details and returns under sections 39, 44 and 45 — [KnowYourGST](https://www.knowyourgst.com/gstlaw/cgst-act/48-goods-and-services-tax-practitioners-48/)
- Section 48(3): responsibility for correctness stays with the registered person — [CAClub](https://caclub.in/section-48-of-cgst-act-2017-gst-practitioners-eligibility-approval-obligations-etc/). A Taxmann article suggests otherwise for practitioners; the statute controls — [Taxmann](https://www.taxmann.com/post/?p=666)
- Rule 83 governs enrolment and permitted activities — [TaxGuru](https://taxguru.in/?p=1057902). Misconduct can lead to disqualification via Form PCT-04 — [Taxheal](https://www.taxheal.com/?p=26065)
- Commentary treats the practitioner as the taxpayer's agent, not an independent filer — [GSTGyaan](https://gstgyaan.com/section-48-of-the-cgst-act-goods-and-services-tax-practitioners)
- DPDP Rules were notified 13 Nov 2025. Rules 1, 2 and 17-21 apply immediately; Rule 4 after one year; Rules 3, 5-16, 22 and 23 after 18 months, around 13 May 2027 (a source says 14 May) — [SCC Online](https://www.scconline.com/blog/post/2025/12/26/digital-personal-data-protection-rules-2025-key-highlights/), [EY](https://www.ey.com/content/dam/ey-unified-site/ey-com/en-in/alerts-hub/2025/11/digital-data-protection-act-rules-notified-by-meity.pdf), [Bar and Bench](https://www.barandbench.com/view-point/meity-notifies-final-digital-personal-data-protection-rules-2025)
- A processor handles personal data on a fiduciary's behalf; law-firm commentary says vendor contracts need updating — [Mondaq](https://www.mondaq.com/india/data-protection/1708164/digital-personal-data-protection-rules-2025-notified), [AMLEGALS](https://amlegals.com/dpdp-rules-notified-immediate-actions/)

### Inferences (not legal advice)
- Grocery Khata is probably a processor for the shop's customer and ledger data, and a fiduciary for its own account data. Any GSP or API vendor, and possibly the CA, would sit downstream. Confirm the roles with counsel.
- The "file for me" promise moves commercial and reputational risk to the app, even though Section 48(3) leaves statutory responsibility with the taxpayer. The app is not a GST practitioner unless someone there is enrolled, so avoid implying it is.
- Minimum controls: scoped, revocable, logged CA access; export minimisation (B2C returns need no customer names); no storing portal passwords; written approval before any filing; encrypted exports; expiry for share links.
- A CA partner referral model can add value with less regulatory exposure than a filing service. Team kharcha link patterns in the app may be reusable, but this was not checked in the code.

### Gaps
- Civil liability of a software vendor for a wrong filing: no case law or guidance was found. Requires counsel and contract wording review.
- Whether an app itself may file without an enrolled practitioner, beyond acting as a technical channel.
- Specific DPDP relief for startups or small entities, and the exact processor obligations: searches did not address these.
- How the GST portal's practitioner engagement and authorisation flow works today: the search did not cover it.
- The primary CGST Act and Rules text on CBIC was not reviewed; the citations are reproductions.
