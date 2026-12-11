# Indian rules shaping a local shop's customer app: orders, bills, udhaar and profile (as of Nov 2026)

Note: research done by web search (search-result summaries and law-firm/explainer pages), not full reading of gazette text. Items marked "[statute, not fetched]" are from general knowledge of the bare Act and should be checked against India Code / CBIC before relying on them. Not legal advice.

## GST: tax invoice vs bill of supply vs cash memo; Rs 200 rule; fields; dynamic QR; retention

### Takeaway
A GST-registered retailer must issue a tax invoice (regular dealer) or bill of supply (composition dealer / exempt goods) for every sale, except that for a sale under Rs 200 to an unregistered customer who does not ask for one, a single consolidated daily invoice is allowed. Dynamic UPI QR on B2C invoices applies only above Rs 500 crore turnover, so it is irrelevant for kirana shops (good practice only). Records must be kept 72 months from the annual-return due date. Unregistered shops (below threshold) have no GST invoice obligation; a plain cash memo/estimate is fine but must not show GST.

### Cited Findings
- Rule 46 CGST Rules (tax invoice contents) official text on CBIC — [CBIC Rule 46](https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/rules/cgst_rules/active/chapter6/rule46_v1.00.html)
- Sub-Rs 200 relaxation: invoice may be skipped per supply if value does not exceed Rs 200, recipient is unregistered, and recipient does not require an invoice; a consolidated invoice is then issued for the day; lost if customer asks — [TaxBuddy](https://www.taxbuddy.com/blog/b2b-and-b2c-large-and-small-invoices-in-gst); [gstgyaan Sec 31](https://gstgyaan.com/section-31-Tax-invoice-Bill-of-supply-E-invoice-Revised-invoice-Consolidated-invoice-Voucher-etc)
- Dynamic QR on B2C invoices: mandatory for registered persons with aggregate turnover above Rs 500 crore in any FY since 2017-18, effective 1 Dec 2020 (Notification 14/2020-CT, amending 72/2019-CT) — [Tally](https://tallysolutions.com/gst/upi-based-dynamic-qr-code-on-b2c-invoices); [Cygnet](https://www.cygnet.one/blog/dynamic-qr-code-for-b2c-invoices/)
- Retention (Sec 36 CGST): books/records kept 72 months from the due date of the annual return for the year; if appeal/investigation pending, one year after final disposal or 72 months, whichever later — [TaxTMI](https://www.taxtmi.com/article/detailed?id=8760); [TaxClue](https://www.taxclue.in/blog/section-36-cgst-act-2017-retention-of-accounts)
- Invoices, bills of supply, credit/debit notes are among records under Rule 56 — [TaxGuru](https://taxguru.in/?p=655148)
- [statute, not fetched] B2C tax invoice key fields (Rule 46): supplier name, address, GSTIN; consecutive unique serial number (max 16 chars, per FY); date; HSN code (4-digit mandatory for B2B where turnover > Rs 5 cr; B2C relaxed); description, quantity, unit; value, discount, taxable value; rate and amount of CGST/SGST or IGST; place of supply; signature or digital signature. For unregistered recipients with taxable value Rs 50,000 or more, recipient name, address, and state/place of supply must also be shown.
- [statute, not fetched] Bill of supply (Rule 49): issued by composition dealers and for exempt goods; no tax charged; composition dealer must print "composition taxable person, not eligible to collect tax on supplies". Composition limit for traders is Rs 1.5 crore (Rs 75 lakh in special-category states).
- [statute, not fetched] E-invoicing (IRN) applies only to B2B invoices above Rs 5 crore turnover; B2C retail invoices are excluded.
- [statute, not fetched] GST registration threshold for goods traders: Rs 40 lakh (Rs 20 lakh in some states); many kiranas are unregistered.

### Inferences
- App should support three bill modes per shop: GST tax invoice, bill of supply (composition), and non-GST cash memo; never print GST lines for unregistered or composition shops.
- Invoice numbers must be sequential per FY and immutable; edits should be credit/debit notes, not overwrites.
- Keep bills at least ~8 years from sale (72 months from annual-return due date, which is Dec of the following year) regardless of customer account deletion.
- Dynamic QR on bills is optional good practice for "pay this bill".

### Gaps
- Did not fetch Rule 46/49 full text to confirm current HSN-on-B2C rules and the Rs 50,000 unregistered-recipient threshold.
- Whether the consolidated sub-Rs 200 invoice must be shown to customers digitally: not covered by sources.

## Udhaar: is it money lending? limitation, acknowledgement, interest, disputes

### Takeaway
Selling goods on credit is trade credit, not money-lending, so state Money-Lenders Acts and RBI NBFC rules generally do not apply if the shop is not advancing cash; charging interest on overdue goods dues is still risky (some state acts specifically address interest on goods sold) and is best avoided or kept to a clearly agreed late fee. Recovery period is 3 years (Limitation Act), restarted by a written signed acknowledgement before expiry; electronic acknowledgements have been accepted by courts when clearly attributable.

### Cited Findings
- Court: amount due was "the price of goods sold and delivered on credit", and selling goods on credit is "obviously not money-lending" — [Indian Kanoon doc 885078](https://future.indiankanoon.org/doc/885078/)
- Telangana Money Lenders Act appears to treat sums payable to a trader for articles sold, on which interest is charged for non-payment, as a distinct category (exact operative clause unconfirmed) — [India Code act 5 of 1349 F](https://indiacode.nic.in/bitstream/123456789/8481/1/act_5_of_1349_f.pdf)
- State acts exist e.g. Gujarat Money Lenders Act 2011, Karnataka Money-Lenders Act 1961 — [Gujarat Act](https://home.gujarat.gov.in/Upload/Gujarat%20Money%20Lenders%20Act%202011_new_home_1_1_221015.pdf); [Karnataka Act](https://www.casemine.com/act/in/5a9ccceb4a93265347812698)
- Electronic acknowledgement: Karnataka HC accepted an email admitting liability, traceable to debtor, relying on IT Act Sec 4 — [BCAJ](https://bcajonline.org/journal/limitation-acknowledgement-of-debt-by-email-constitutes-valid-and-legal-acknowledgement-information-technology-act-section-4/)
- Later view: acknowledgement must be clear, unambiguous and authenticated; unsigned attachment/cryptic email did not suffice — [SCC Online blog](https://www.scconline.com/blog/?p=400951); acknowledgement must admit subsisting liability — [Lawfoyer](https://lawfoyer.in/acknowledgment-in-writing-and-its-impact-on-limitation/); [Mondaq](https://mondaq.com/india/contracts-and-commercial-law/607742/acknowledgement-of-debt)
- WhatsApp admissions discussed — [SupremeToday](https://supremetoday.ai/issue/whatsapp-liability-admission-debt-acknowledgment)
- [statute, not fetched] Limitation Act 1963: Art. 14 (price of goods sold and delivered, no fixed credit period) 3 years from delivery; Art. 1 (balance of mutual, open and current account) 3 years from close of year of last entry; Sec 18 written signed acknowledgement before expiry starts a fresh period; Sec 19 part-payment acknowledged in writing in the payer's handwriting/signature also restarts.
- [statute, not fetched] Small disputes go to civil court / Lok Adalat; Commercial Courts Act covers only Rs 3 lakh+ commercial disputes. Consumer Protection Act protects the buyer (customer) against the shop, not the shop's recovery.

### Inferences
- A customer tapping "I confirm my balance Rs X is due" in an OTP-verified account, with timestamp, is good evidence and plausibly a Sec 18 acknowledgement; store it immutably with the device/phone used.
- Do not ship an "interest" feature by default; if offered, label it as an agreed late charge and warn about state laws. Never let shops lend cash through the app.
- Show customers each entry with date, items/bill link, and let them flag "dispute" on an entry; keep disputed entries, do not delete.
- Track "last acknowledgement/payment date" and warn shop as 3-year mark approaches.

### Gaps
- No source found confirming a Sec 18 ruling specifically on in-app ledger confirmations.
- State-by-state treatment of interest on goods credit not verified.

## Consumer Protection Act 2019, E-commerce Rules 2020, Dark Patterns Guidelines 2023

### Takeaway
A shop taking orders through an app is an e-commerce seller/entity: it must show seller identity and contact details, a grievance officer (acknowledge in 48 hours, resolve in one month), total price with break-up, return/refund/exchange, delivery and payment terms; and avoid the 13 dark patterns (e.g. drip pricing, basket sneaking, false urgency).

### Cited Findings
- E-commerce Rules in force 23 July 2020; grievance officer must acknowledge within 48 hours and redress within one month (Rule 4(5)); officer name, contact, designation displayed — [Nyaaya](https://nyaaya.org/legal-explainer/consumer-complaints-against-e-commerce-platforms/); [Deccan Herald](https://www.deccanherald.com/business/uttar-pradesh-tops-list-as-ecommerce-complaints-record-300-spike-in-last-5-years-1137963.html)
- Rules cover marketplace and inventory models; seller undertaking on accuracy of info — [Khaitan](https://khaitanco.com/thought-leaderships/Stricter-Regulations-on-E-Commerce-The-Consumer-Protection-E-Commerce-Rules-2020); [LKS](https://www.lkslaw.com/insights/news/e-commerce-consumer-protection-e-commerce-rules-2020-notified)
- Dark Patterns Guidelines notified 30 Nov 2023, 13 practices incl. false urgency, basket sneaking, subscription trap, drip pricing; CCPA advisory 5 June 2025 asking platforms to self-audit within 3 months and self-declare — [Fox Mandal](https://foxmandal.in/news/dark-patterns-back-in-spotlight-as-new-advisory-calls-for-self-audits/); [TaxGuru](https://taxguru.in/corporate-law/ccpa-mandates-e-commerce-self-audits-dark-patterns.html); [Mondaq](https://www.mondaq.com/ccpas-guidelines-on-dark-patterns-an-overview/1844140)
- [statute, not fetched] Rule 6 (sellers): legal name, geographic address, customer care number, GSTIN, return/refund/exchange/warranty/delivery policies, total price with breakup, no refusal of return for defective goods, no false reviews; refunds within reasonable time. Rule 4: no hidden charges; consent must be explicit (no pre-ticked boxes); MRP and country of origin shown where applicable (Legal Metrology packaged commodities).

### Inferences
- Shop page/order screen: shop legal name, address, phone, GSTIN (if registered), grievance contact, return/refund policy, delivery charge shown before order, itemised total; no pre-added items or hidden fees; easy cancellation.

### Gaps
- Exact text of Rules 4–6 not fetched; applicability to tiny single-shop apps vs platform operator split (the app developer may be the "e-commerce entity" as marketplace) not resolved.

## DPDP Act 2023 and DPDP Rules 2025

### Takeaway
DPDP Rules notified 13/14 Nov 2025 with phased rollout; most operative duties (notice, consent, security, rights, erasure, grievance) apply from ~14 May 2027, so currently a preparation period. Rights: access, correction/completion/updating, erasure, grievance, nomination. Grievances answered within max 90 days. Erasure is subject to retention required by law (e.g. GST 72 months), so deleting an account means erasing profile/marketing data while keeping legally required bills/ledger.

### Cited Findings
- Rules notified Nov 2025 (13 or 14 Nov per source), 18-month phased compliance; dates 14 Nov 2025, 14 Nov 2026, 14 May 2027; Rules 3, 5–16, 22, 23 tied to May 2027 — [PIB document](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf); [Legal500/Saga Legal](https://www.legal500.com/firms/237811-saga-legal/c-india/news-and-developments/the-privacy-timer-starts-now-analysing-the-dpdp-rules-and-its-18-month-countdown); [Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/)
- Rule 14(3): grievance response within a reasonable period not exceeding 90 days — [SCC Online](https://www.scconline.com/blog/post/2025/12/26/digital-personal-data-protection-rules-2025-key-highlights/)
- Third Schedule: e-commerce entities with 2 crore+ registered users (and gaming 50 lakh+, social media 2 crore+) must erase after 3 years of inactivity, with 48-hour prior notice (Rule 8(2)); one-year minimum retention of certain data/logs; exceptions for account access — [TaxClue Rule 8](https://www.taxclue.in/blog/rule-8-dpdp-rules-2025-erasure-of-personal-data-after-three-years-and-third-schedule/); [Storyboard18](https://www.storyboard18.com/digital/breaking-dpdp-final-rules-out-consent-managers-face-tight-eligibility-e-commerce-social-platforms-get-3-year-data-limitbreaking-dpdp-final-rules-out-consent-managers-face-tight-eligibility-e-comm-84204.htm); [DSCI FAQ](https://www.dsci.in/files/content/documents/2025/faq-on-data-retention-and-data-erasure-v2.pdf); [Sansa Legal](https://www.sansalegal.com/post/how-to-build-a-data-retention-and-erasure-schedule-under-the-dpdp-rules-2025)
- [statute, not fetched] Act: Sec 5 notice (itemised data, purpose, how to withdraw/complain); Sec 6 consent free, specific, withdrawable as easily as given; Sec 7 legitimate uses (e.g. data voluntarily provided for a specified purpose, compliance with law); Sec 8(7) erase when purpose served unless retention required by law; Sec 9 verifiable parental consent for under-18s, no tracking/targeted ads at children; Secs 11–14 rights to access summary, correction/erasure, grievance, nominate; Sec 8(10) publish contact of DPO or person who answers queries; penalties up to Rs 250 crore (security breach). Rule 7 breach intimation to the Board within 72 hours and to affected persons without delay.

### Inferences
- Both the app operator and each shop may be data fiduciaries (shop for its customer ledger; app operator possibly fiduciary or processor). Define roles in shop T&Cs.
- Account deletion flow: delete profile, addresses, preferences, marketing consent, device tokens; pseudonymise/retain bills and khata entries for GST/limitation periods with a stated reason ("kept as required by GST law until <date>"); block deletion while dues are outstanding? Not required by law; better to allow deletion but retain the ledger.
- Phone-number change: re-verify via OTP on both old (if available) and new number; keep history of number changes for audit; treat as correction right.
- Children: require 18+ self-declaration at signup (orders/credit need adult contracts anyway under Indian Contract Act).
- Provide in-app: privacy notice in English plus a vernacular language (Act allows 22 scheduled languages), consent toggles, "download my data", "correct", "delete", grievance contact.

### Gaps
- Exact full-text wording of Rule 3 notice contents, Rule 10 parental verification, and whether small shops get any exemption (Sec 17(3) allows government to exempt classes such as startups) not confirmed.

## RBI/NPCI rules on UPI receipts and collect requests for "pay your khata"

### Takeaway
P2P UPI collect requests were stopped from 1 Oct 2025; merchant collect still works. A "pay khata" feature should use intent/QR (customer pushes payment) or a merchant collect via a PSP, and record the UPI reference (RRN/UTR) against the ledger entry.

### Cited Findings
- NPCI circular dated 29 July 2025: P2P collect not processed from 1 Oct 2025; merchant collect unaffected; fraud cited — [Business Today](https://www.businesstoday.in/personal-finance/banking/story/npci-to-tighten-upi-rules-peer-to-peer-collect-feature-to-end-in-october-489244-2025-08-13); [YourStory](https://yourstory.com/2025/08/npci-to-ends-p2p-collect-requests-on-upi-by-october-amid-fraud-concerns)
- Dynamic QR (with UPI ID, amount, invoice number) is the GST-sanctioned B2C payment link format — [Razorpay](https://razorpay.com/blog/how-to-generate-gst-dynamic-qr-codes-with-razorpay/)

### Inferences
- Shops on personal (P2P) UPI IDs can't send collect requests; use upi:// intent links with amount and note (khata ref) instead. Mark payment as "customer says paid, ref X" until shop confirms, since the app cannot verify P2P payments without a PSP.
- Store the 12-digit UPI ref, amount, time, and payer VPA (data minimisation: VPA reveals phone often).

### Gaps
- No primary NPCI circular fetched; no specific RBI rule found requiring merchants to issue receipts with UTR (good practice only). Post-Oct-2025 enforcement not verified.
