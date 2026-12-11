# Compliance and trust claims check: Indian jewellery billing app (as of Nov 2026)

Research budget was limited (about 7 searches, no full-page fetches). Items marked **UNVERIFIED** come from background knowledge or secondary sources and need checking against the primary text before they appear in the product or in marketing.

## 1. "Customers scan a tag and verify the 6-digit HUID on BIS CARE at the counter"

### Takeaway
This is partly wrong. BIS CARE's "Verify HUID" asks the customer to **type** the HUID. The HUID is a 6-character **alphanumeric** code, not 6 digits. The QR scanner in the app is described only for BIS licence and registration documents. I found no published BIS URL or QR format for HUID lookup. A QR code on the tag can still show the HUID in large print so the customer can type it, but it cannot open BIS CARE with the HUID already filled in.

### Cited Findings
- To verify, the customer opens BIS CARE, taps "Verify HUID", enters the HUID and taps Search. The app then shows details such as purity, article type and the hallmarking centre. — [BIS blog: BIS CARE app](https://www.services.bis.gov.in/php/BIS_2.0/BISBlog/bis-care-app/); [Vikaspedia](https://en.vikaspedia.in/viewcontent/social-welfare/social-awareness/consumer-education/bis-care-mobile-app?lgn=en)
- The app's QR feature verifies licence and registration numbers from the QR on BIS-issued licence or registration documents. It does not read jewellery HUIDs. — [registrationwala explainer](https://www.registrationwala.com/knowledge-base/news-other-businesses/blog/bis-care-application); [BIS apps page](https://www.bis.gov.in/bis-apps/)
- The app is available on Android and iOS. — [App Store listing](https://apps.apple.com/in/app/bis-care-app/id6443724891)

### Inferences
- What the app should do: print the HUID clearly on the tag and invoice. Hallmark rules require the invoice to carry purity and hallmark details. Do not call it "6-digit". Wording such as "Check this HUID in the government BIS CARE app" is safe. "Scan to verify on BIS" is misleading unless the tag QR opens the jeweller's own page, and that page must say clearly that it is not BIS.
- A QR that opens the shop's own page showing the HUID, weight and purity is fine as a convenience. It must not copy BIS branding or look like a BIS verification result.
- Silver: from what I found, silver HUID under the revised silver standard (IS 2112:2025; voluntary hallmarking from 1 Sept 2025) is checked with the same "Verify HUID" entry. **UNVERIFIED.** No primary BIS page was retrieved that confirms silver HUIDs return results in BIS CARE.

### Gaps
- No official BIS document was found that defines a deep link or QR payload for HUID lookup. It was also not confirmed whether the app now scans HUIDs, because the current app version could not be inspected.

## 2. "Standalone old-gold (URD) vouchers with automatic s.269ST cash-limit checks"

### Takeaway
The claim mislabels the rule. **s.269ST restricts the person who RECEIVES cash of ₹2 lakh or more.** When a jeweller buys old gold and pays cash, the recipient is the customer selling the gold, so any 269ST penalty (s.271DA, equal to the amount) would fall on the customer, not the jeweller. The rule that hits the jeweller is **s.40A(3)**: a cash payment above ₹10,000 to one person in one day is disallowed as a deduction. That applies to stock purchases too, so in practice cash for URD purchases should stay at ₹10,000 or less per seller per day. 269ST still matters when the jeweller *receives* cash, for example when a customer pays for a sale or settles a girvi.

### Cited Findings
- 269ST: no person shall receive ₹2,00,000 or more in aggregate from one person in a day, for a single transaction, or for transactions relating to one event or occasion. The penalty under 271DA equals the amount received. A jeweller receiving ₹2.5 lakh cash for a sale is the standard example. — [incometaxindia s.269ST](https://www.incometaxindia.gov.in/w/section-269st-8); [taxguru cash limits](https://taxguru.in/income-tax/cash-transaction-limits-income-tax-law.html)
- 40A(3): cash payment of expenditure above ₹10,000 per person per day is disallowed. — [incometaxindia: mode of receipts and payments](https://www.incometaxindia.gov.in/w/mode-of-receipts-and-payments)
- New Act: the Income-tax Act 2025 (assent 21 Aug 2025) applies from 1 April 2026. Secondary sources map 269ST to **s.186** and 271DA to **s.451**. One source points to s.36 for business payments made other than by banking or electronic modes, which would be the 40A(3) equivalent; that mapping is **UNVERIFIED**. — [taxclue mapping](https://www.taxclue.in/blog/section-269ss-269st-income-tax-act-2025-mapping/); [taxconcept 2026](https://taxconcept.net/income-tax/prohibited-transaction-in-cash-limit-on-cash-transactions-as-per-income-tax-act-2026/)

### Inferences
- What the app should do on a URD purchase voucher:
  - Warn when the cash paid to one seller on one day goes above ₹10,000 (40A(3) disallowance; also check the Rule 6DD exceptions, which mostly do not cover this case).
  - Separately inform the seller that receiving ₹2 lakh or more in cash breaches 269ST/s.186 on their side.
  - On sales, block or warn when cash received reaches ₹2 lakh or more per customer per day or per bill, and aggregate split bills.
- 269SS/269T (s.185 under the 2025 Act per secondary sources, **UNVERIFIED**) cover loans and deposits, not URD purchases. They do matter for girvi: a borrower repaying ₹20,000 or more in cash is restricted under 269T. Whether this applies to pawn loans by licensed pawnbrokers needs CA confirmation. **UNVERIFIED.**
- Show section labels in both systems: "s.269ST (1961) / s.186 (2025)".

### Gaps
- The official concordance table for 40A(3) and 269T under the 2025 Act was not retrieved.

## 3. "PAN prompts above ₹2 lakh" when buying old gold

### Takeaway
This is broadly correct to implement, with one caveat. Old Rule 114B listed "purchase *or sale* of goods or services exceeding ₹2 lakh per transaction" and named jewellery/bullion. PAN is therefore needed above ₹2 lakh, and Form 60 was the fallback. From 1 April 2026, **Rule 159 of the Income-tax Rules 2026** replaces 114B, and **Form 97** replaces Form 60 with narrower use. Whether the 2026 rule still covers the jeweller's *purchase* of old gold, and at what threshold, could not be confirmed from the official text.

### Cited Findings
- Rule 114B: PAN must be quoted for purchase or sale of goods/services above ₹2 lakh per transaction, including jewellery and bullion, in any payment mode. — [incometaxindia Rule 114B](https://www.incometaxindia.gov.in/w/rule-114b); [Bajaj Finserv explainer](https://www.bajajfinserv.in/rule-114b)
- Rule 159 (2026 Rules) corresponds to 114B. Form 97 replaces Form 60. The scope of PAN transactions was revised and some thresholds were raised. — [Khaitan & Co ERGO, 13 Apr 2026](https://www.khaitanco.com/sites/default/files/2026-04/ERGO%20-%20Decoding%20PAN%20ammendments%20-%2013%20April%202026.pdf); [Business Today, Jun 2026](https://www.businesstoday.in/personal-finance/news/story/pan-rules-2026-property-deals-cash-deposits-insurance-payments-get-major-overhaul-536731-2026-06-14); [Outlook Money](https://www.outlookmoney.com/tax/pan-made-mandatory-for-key-transactions-as-form-97-replaces-form-60-under-new-tax-rules)
- An ITAT ruling held that buyer PAN is not required for cash jewellery sales below ₹2 lakh. — [Taxscan](https://www.taxscan.in/top-stories/buyer-pan-not-required-for-cash-jewellery-sales-below-rs-2l-itat-deletes-rs-1368cr-addition-says-suspicion-cannot-replace-evidence-read-order-1450350)

### Inferences
- The app should make the threshold a configurable setting, defaulting to ₹2 lakh on both sale and URD purchase. It should capture the seller's PAN, or a Form 97 declaration where allowed, and label the rule "Rule 114B (1962) / Rule 159 (2026)".
- Store KYC for URD sellers anyway. This supports PMLA obligations for dealers in precious metals and stones, and police and stolen-gold enquiries. **UNVERIFIED** detail.

### Gaps
- The official Rule 159 text was not reviewed, so it is unknown whether the jewellery/bullion threshold changed.

## 4. Girvi: state Pawnbrokers / Money-Lenders Acts

### Takeaway
Every target state requires a jeweller doing girvi to hold a **licence or registration** under a state pawnbrokers or money-lenders law, keep books, and issue a pledge receipt (pawn ticket). Interest caps are set by state notification. Auction needs prior notice. The app must therefore make the rate, ticket fields and notice period configurable per state. It should not hard-code them. Only Tamil Nadu, Karnataka and Kerala were confirmed from primary or near-primary text. The other rows are **UNVERIFIED** and come from background knowledge.

### Cited Findings
- **Tamil Nadu Pawnbrokers Act 1943:** licence required. Interest is capped at the rate the state notifies, which may not exceed the RBI bank rate plus 5% (1992 amendment). s.12 requires an advertised auction naming the pawnbroker and place. The Rules require catalogue copies to go to the police station. — [TN Act PDF (cra.tn.gov.in)](https://www.cra.tn.gov.in/tnscs/Files/act/003a_The%20Tamil%20Nadu%20Pawn%20Brokers%20Act%201943.pdf); [indiacode](https://www.indiacode.nic.in/bitstream/123456789/20521/1/1943tn23.pdf); [DT Next 2022](https://www.dtnext.in/city/2022/02/23/notice-issued-on-plea-accusing-pawnbrokers-of-violating-rules)
- **Karnataka Pawnbrokers Act 1961 (Act 13 of 1962):** licensing; licence validity extended from 1 to 5 years in 1998; amended again in 2016. — [indiacode](https://www.indiacode.nic.in/bitstream/123456789/7163/1/13_of_1962_%28e%29.pdf); [PRS](https://prsindia.org/files/bills_acts/acts_states/karnataka/1962/1962KR13.pdf)
- **Kerala Money-Lenders Act 1958:** licence required; covers pawnbrokers. s.9D requires books and receipts to the pawner. Taking a pledge from a minor or an intoxicated person is an offence (s.18A). — [PRS PDF](https://prsindia.org/files/bills_acts/acts_states/kerala/1958/1958KERALA35.pdf)
- The Supreme Court noted conflicting High Court views on whether state money-lender Acts (Kerala, Gujarat 2011) apply to RBI-regulated NBFCs. They do apply to private lenders such as jewellers. — [SC judgment 10 May 2022](https://api.sci.gov.in/supremecourt/2010/1744/1744_2010_10_1501_35747_Judgement_10-May-2022.pdf)

| State | Law | Licence | Interest cap | Ticket / books | Auction notice |
|---|---|---|---|---|---|
| Tamil Nadu | TN Pawnbrokers Act 1943 (verified) | Yes | Notified; at most RBI bank rate + 5% | Pawn ticket and books required | Public advertisement plus catalogue to police (s.12) |
| Karnataka | Karnataka Pawnbrokers Act 1961 (verified) + Money Lenders Act | Yes, 5-yr | Notified (rate UNVERIFIED) | Required | Required (period UNVERIFIED) |
| Kerala | Kerala Money-Lenders Act 1958 (verified) | Yes | Notified (UNVERIFIED rate) | Receipt and books (s.9D) | Required (UNVERIFIED period) |
| Maharashtra | Maharashtra Money-Lending (Regulation) Act 2014 | Yes | Govt-notified secured/unsecured rates (UNVERIFIED) | Required | UNVERIFIED |
| Gujarat | Gujarat Money Lenders Act 2011 | Yes | Notified (UNVERIFIED) | Required | UNVERIFIED |
| Rajasthan | Rajasthan Money Lenders Act 1963 | Registration/licence (UNVERIFIED) | Notified (UNVERIFIED) | UNVERIFIED | UNVERIFIED |
| Uttar Pradesh | UP Regulation of Money Lending Act 1976 | Registration (UNVERIFIED) | Notified (UNVERIFIED) | UNVERIFIED | UNVERIFIED |
| Delhi | Punjab Registration of Money-Lenders Act 1938 as extended to Delhi (UNVERIFIED) | Registration (UNVERIFIED) | UNVERIFIED | UNVERIFIED | UNVERIFIED |

### Inferences
- The app should keep a per-shop "girvi licence no. and state" setting and print it on the pawn ticket. It needs a configurable maximum interest rate that warns when exceeded, a configurable notice period plus a generated auction-notice letter, and a refusal or flag for minor pawners (Kerala s.18A).

### Gaps
- Current notified interest rates and auction notice periods were not found for any state. The rows for Maharashtra, Gujarat, Rajasthan, UP and Delhi were not checked against the Act text.

## 5. "Girvi loss warning" versus RBI LTV norms

### Takeaway
The warning is a sensible feature, but it should not be presented as RBI compliance. The RBI's Lending Against Gold and Silver Collateral Directions 2025 bind only **RBI-regulated entities**: banks, NBFCs, co-operative banks and HFCs. A private jeweller-pawnbroker is regulated under the state Acts. The RBI caps (85% up to ₹2.5 lakh, 80% for ₹2.5–5 lakh, 75% above ₹5 lakh, with interest counted for bullet loans) can serve as an optional *benchmark* default for the alert.

### Cited Findings
- The Directions apply to banks, NBFCs, co-op banks and HFCs. Tiered LTV is 85% / 80% / 75%. For bullet-repayment loans, LTV is computed on the total amount repayable at maturity, including interest, and must be maintained through the tenure. Compliance date was 1 April 2026. — [RBI Directions PDF](https://website.rbi.org.in/documents/d/rbi/lendinggoldsilvercollateraldirections2025_01102025-1-); [EY](https://ey.com/en_in/insights/strategy-transactions/rbi-gold-loan-guidelines-2025-impact-assessment-and-key-changes); [Business Standard](https://www.business-standard.com/amp/finance/personal-finance/rbi-tightens-gold-loan-rules-what-changes-in-repayment-valuation-auction-125100200506_1.html); [Mondaq](https://www.mondaq.com/india/commoditiesderivativesstock-exchanges/1636334/a-new-era-of-responsible-lending-rbis-lending-against-gold-and-silver-collateral-directions-2025)

### Inferences
- The app should alert when (principal + accrued interest) / current melt value of the pledge crosses a shop-set threshold, defaulting to the RBI tiers and labelled as an "RBI benchmark", not a legal limit. It should value the pledge at net fine weight times today's rate, not the gross weight.

### Gaps
- The Directions' scope clause was not fetched to confirm that unregulated pawnbrokers are expressly excluded. That conclusion rests on the regulated-entity definition.
