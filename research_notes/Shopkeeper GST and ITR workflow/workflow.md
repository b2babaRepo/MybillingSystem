# Shopkeeper GST and ITR workflow and Grocery Khata mapping (as of 2 November 2026)

Education only, not tax advice. Most sources are secondary (labelled); incometax.gov.in was the only primary page read in full, and the incometaxindia.gov.in FAQ was seen only as search snippets (direct fetch returned 403). gst.gov.in and CBIC texts were not read. Worked-example figures are invented illustrations. Code was read, not run, on branch `feature/phase1-walking-skeleton`. Paths are under `backend/src/GroceryKhata.Api/` or `frontend/src/`.

## What month and year workflow does each kind of shop follow, with worked examples?

### Takeaway
Three tracks: unregistered (no GST returns, yearly ITR only), composition (quarterly CMP-08, annual GSTR-4, ITR) and regular (GSTR-1 plus GSTR-3B, monthly or QRMP, plus ITR). All three need the same year-end number: turnover excluding GST, split into digital and cash.

### Cited Findings
- Goods-only registration threshold is Rs 40 lakh in normal states, generally Rs 20 lakh in most special category states, with conflicts on some — [TaxGuru, secondary, via prior review](https://taxguru.in/goods-and-service-tax/threshold-limits-regular-composition-registration-gst-law.html).
- Composition traders pay 1% (0.5% CGST + 0.5% SGST); limit Rs 1.5 crore, or Rs 75 lakh in certain special category states — [ICMAI deck, secondary](https://icmai.in/upload/Taxation/Courses/ACCGST_14_PPT_1308_2025.pdf).
- The 1% base is taxable supplies only, exempt goods excluded — [Masters India, secondary](https://www.mastersindia.co/blog/composition-scheme-for-suppliers-of-goods-under-gst/); the eligibility limit counts taxable and exempt supplies — same search set, Rule 7 text not checked.
- CMP-08 is quarterly, due the 18th after the quarter, and a nil statement is still required — [TaxGuru, secondary](https://taxguru.in/goods-and-service-tax/composition-dealers-including-applicable-returns.html); [TaxAJ, secondary](https://www.taxaj.com/learn/?p=548).
- GSTR-4 is annual: 30 June 2026 for FY 2025-26 per [Kanakkupillai calendar, secondary](https://www.kanakkupillai.com/learn/gst-due-dates-calendar/); an older 2019 item says 30 April per [TaxGuru](https://taxguru.in/goods-and-service-tax/furnishing-return-composition-dealer-section-392-cgst-act-2017.html). 30 June appears current. It opens only after all CMP-08s are filed — [Logitax, secondary](https://dev-website.logitax.in/resources/returns_under_composition_scheme).
- Composition dealers issue a bill of supply marked "composition taxable person", cannot collect GST and get no ITC — [TaxAJ, secondary](https://www.taxaj.com/learn/?p=719); [Zoho](https://www.zoho.com/in/books/gst/gst-composition-scheme.html). They must stay intra-state; the e-commerce restriction has conflicting sources, with a reported amendment allowing goods — [TaxNinja, secondary](https://taxninja.in/blog/budget-2023-composition-scheme-benefit-to-e-commerce-goods-suppliers).
- Monthly GSTR-1 is due the 11th — [Registerkaro, secondary](https://www.registerkaro.in/post/gst-compliance-calendar-due-dates). QRMP (up to Rs 5 crore): PMT-06 by the 25th for months 1 and 2; quarterly GSTR-3B on the 22nd (Category X) or 24th (Category Y) — [Patron, secondary](https://www.patronaccounting.com/tools/gst-return-due-date-tracker); [TaxAJ, secondary](https://www.taxaj.com/learn/?p=758). Quarterly GSTR-1 is due the 13th — [ClearTax, via prior review](https://cleartax.in/s/steps-tax-payments-under-qrmp-scheme).
- Since the July 2025 period, auto-populated GSTR-3B liability is locked, with corrections through GSTR-1A — [ClearTax, via prior review](https://cleartax.in/s/gst-return-filing-rule-changes-from-july-2025). FY 2025-26 credit notes and section 16(4) ITC close on 30 November 2026 — [ThetaxCorp, via prior review](https://thetaxcorp.in/article/gst-year-end-compliance-action-points-for-fy-2025-26-itc-credit-notes-rcm).
- GSTR-9 for FY 2025-26 is listed for 31 December 2026; the calendar's wording on a Rs 2 crore limit is garbled ("exempt turnover") — [Kanakkupillai, secondary](https://www.kanakkupillai.com/learn/gst-due-dates-calendar/). A 57th Council proposal (annual return, quarterly payment for B2C small businesses) had no confirmed rules — [India Briefing, via prior review](https://www.india-briefing.com/news/india-gst-reforms-2026-gst-council-recommendations-47313.html/).
- Records are generally kept 72 months from the annual return due date — [Busy, secondary](https://busy.in/gst/gst-documents-list-records-every-small-business-should-maintain/).

### Inferences

Step-by-step calendar (live dates from 2 November 2026):

| When | Unregistered | Composition | Regular |
|---|---|---|---|
| Daily | Bill, cash count, kharcha | Bill of supply, no tax shown | Tax invoice; keep purchase bills |
| Monthly | Watch 12-month turnover against Rs 40 lakh | Watch Rs 1.5 crore | Check supplier invoices (GSTR-2B). Monthly: GSTR-1 on 11 Nov, GSTR-3B on 20 Nov for October. QRMP: PMT-06 on 25 Nov, 25 Dec |
| Quarterly | None | CMP-08: 18 Jan 2027 for Oct-Dec | QRMP: GSTR-1 on 13 Jan, GSTR-3B on 22 or 24 Jan 2027 |
| 30 Nov 2026 | None | None | FY 2025-26 credit notes and ITC close |
| 31 Dec 2026 | Belated ITR limit | Belated ITR limit | Belated ITR limit; GSTR-9 if applicable |
| 15 Mar 2027 | Advance tax if payable | Same | Same |
| 30 Jun 2027 | None | GSTR-4 for FY 2026-27 | None |
| 31 Aug 2027 | ITR for FY 2026-27 | Same | Same (assumes the rule carries over) |

Worked examples, FY 2025-26, all individuals under the new regime with no other income. Digital means UPI or bank.

| | A. Unregistered | B. Composition | C. Regular |
|---|---|---|---|
| Turnover excl. GST | Rs 30 lakh | Rs 96 lakh (60 taxable, 36 nil) | Rs 1.68 crore |
| GST returns | None | 4 CMP-08 + GSTR-4 | 12 GSTR-1 + 12 GSTR-3B (or QRMP) |
| GST for a period | None | Quarter: 24 lakh sales, 15 lakh taxable; 1% = Rs 15,000 (7,500 + 7,500) | See October below |
| Digital / cash | 12 lakh / 18 lakh | 56 lakh / 40 lakh | 1 crore / 68 lakh |
| 6% + 8% income | 72,000 + 1,44,000 = Rs 2,16,000 | 3,36,000 + 3,20,000 = Rs 6,56,000 | 6,00,000 + 5,44,000 = Rs 11,44,000 |
| Slab tax | Nil (under Rs 4 lakh) | Rs 12,800 | Rs 54,400 |
| After Rs 12 lakh rebate | Nil | Nil | Nil |

Regular shop, October 2026, GST-inclusive sales of Rs 14,58,000:

| Rate | Sales incl. | Taxable | Tax |
|---|---|---|---|
| Nil | 5,00,000 | 5,00,000 | 0 |
| 5% | 8,40,000 | 8,00,000 | 40,000 |
| 18% | 1,18,000 | 1,00,000 | 18,000 |
| Total | 14,58,000 | 14,00,000 | 58,000 (29,000 + 29,000) |

ITC on purchases: 5% on Rs 6,00,000 = 30,000, plus 18% on Rs 80,000 = 14,400, total 44,400. Cash payable: 58,000 less 44,400 = Rs 13,600. Note that Rs 14.58 lakh, the app's "Sales", is Rs 58,000 above turnover.

### Gaps
- GSTR-3B monthly date of the 20th was not directly confirmed by a source this run (standard rule, background knowledge). Late extensions for October 2026 were not checked on gst.gov.in.
- Category X and Y state lists were not retrieved.
- GSTR-9 exemption limit for FY 2025-26 needs the CBIC notification.
- Whether example A must file at all (income below Rs 4 lakh) was not sourced.
- Consolidated daily B2C invoice rules and treatment of khata sales timing were not confirmed.

## How do ITR-4, Section 44AD, ITR-3 and the 2025 Act work now?

### Takeaway
Current return is AY 2026-27 (FY 2025-26), still under the 1961 Act. Income from 1 April 2026 falls under the Income-tax Act 2025, with 44AD moved to section 58 at reportedly unchanged rates. The non-audit business due date of 31 August 2026 has passed, so a late filer has until 31 December 2026 as a belated return.

### Cited Findings
- 44AD: 8% of turnover, or 6% of digital receipts; higher declaration allowed; limit Rs 2 crore, or Rs 3 crore if cash is at most 5%; a non-account-payee cheque counts as cash — [Taxscan, secondary](https://www.taxscan.in/top-stories/section-58-vs-section-44ad-what-changes-for-small-businesses-under-new-income-tax-act-1448084). Official FAQ snippet gives the Rs 2 crore base limit and residents-only eligibility, excluding LLPs — [Income Tax Dept](https://www.incometaxindia.gov.in/w/can-a-person-whose-total-turnover-or-gross-receipts-for-the-year-exceed-threshold-limit-adopt-the-presumptive-taxation-scheme-of-section-44ad-).
- ITR-4 covers resident individuals, HUFs and non-LLP firms on presumptive income, with total income up to Rs 50 lakh. It excludes directors, unlisted share holders, foreign assets, short-term gains, and those with brought-forward losses. ITR-3 covers those ineligible for ITR-1, 2 or 4 — [incometax.gov.in, primary](https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1).
- Finance Act 2026 reportedly moved non-audit ITR-3 and ITR-4 from 31 July to 31 August, permanently — [Winvesta, secondary, itself advising CA confirmation](https://www.winvesta.in/blog/freelancers/itr-3-itr-4-due-date-31-august-freelancers); [Calcguru](https://calcguru.in/?p=5373); [Daily Pioneer](https://www.dailypioneer.com/news/non-audit-taxpayers-asked-to-file-itr-by-august-31). Contradicted by [TaxAJ](https://www.taxaj.com/learn/?p=538) (31 July) and a [TaxAJ cost page](https://www.taxaj.com/learn/gst-and-income-tax-compliance-cost-for-a-small-business-in-india-2026/) (31 October); the 31 August sources are more numerous and specific.
- CBDT moved audit-case dates: audit report to 21 October, return to 21 November 2026 — [StaffNews](https://www.staffnews.in/2026/10/filing-of-various-reports-of-audit-and-income-tax-returns.html).
- Belated return: 31 December 2026; revised: 31 March 2027 per [Winvesta](https://www.winvesta.in/blog/freelancers/itr-3-itr-4-due-date-31-august-freelancers), but 31 December per [TaxAJ](https://www.taxaj.com/learn/?p=538). Late fee Rs 5,000, or Rs 1,000 if income is up to Rs 5 lakh, none below the exemption limit; ITR-U runs up to 48 months — [TaxAJ](https://www.taxaj.com/learn/?p=538).
- 44AD advance tax: whole amount by 15 March; 1% monthly 234C interest on shortfall — [Income Tax Dept FAQ snippet](https://www.incometaxindia.gov.in/w/if-a-person-adopts-the-presumptive-taxation-scheme-of-section-44ad-then-is-he-liable-to-pay-advance-tax-in-respect-of-income-from-business-covered-under-section-44ad-); [Scripbox](https://scripbox.com/tax/section-234c-of-income-tax-act/).
- Presumptive filers are relieved from maintaining books — [Taxmanagementindia FAQ, secondary](https://www.taxmanagementindia.com/visitor/Manuals.asp?ID=244). A five-year lock-in is claimed and said to carry forward — [TheLegalSchool](https://thelegalschool.in/blog/section-44ad-income-tax-act); [TaxAJ](https://www.taxaj.com/learn/section-44ad-presumptive-taxation-fy-2026-27-turnover-limit-and-opt-ou/).
- New regime FY 2025-26: nil to Rs 4 lakh, 5% to Rs 8 lakh, 10% to Rs 12 lakh; rebate up to Rs 60,000 makes income to Rs 12 lakh tax-free — [Legalwiz](https://www.legalwiz.in/blog/new-income-tax-regime-2025-26); [1 Finance](https://1finance.co.in/blog/new-tax-regime-slbabs-fy-2025-26-rates-rebate-amp-examples-ay-2026-27/). Business filers choosing the old regime file Form 10-IEA before the due date — [Tata Capital](https://www.tatacapital.com/blog/?p=49537).
- The 2025 Act replaced the 1961 Act on 1 April 2026, with a single "tax year" and Income-tax Rules 2026; pending matters stay under the old Act — [ClearTax](https://cleartax.in/s/income-tax-act-2025); [TaxGuru](https://taxguru.in/?p=1091620). One source wrongly-looking claim says it applies from AY 2026-27; detailed guides say FY 2025-26 income stays under 1961 — [Winvesta](https://www.winvesta.in/blog/freelancers/itr-3-itr-4-due-date-31-august-freelancers).

### Inferences
- A shop with no ITR yet for FY 2025-26 likely faces the Rs 1,000 or Rs 5,000 fee and should act before 31 December.
- FY 2026-27 advance tax falls on 15 March 2027 and the return would be due 31 August 2027, if section 58 and the amended date carry over.
- Only example shops above Rs 12 lakh income, or with other income, are likely to owe tax. The rebate means the ITR's value for many kiranas is compliance rather than payment.
- ITR-3 suits a shop declaring below the presumptive rate, or one barred from ITR-4; grocery margins are often thin, so a CA may compare actual profit against 6-8%.

### Gaps
- Not confirmed from any source this run, so background only: digital receipts must arrive by the return due date to earn 6%; 44AB(e) audit if declaring below presumptive income after opting out with income above the exemption; 44AA book thresholds (Rs 2.5 lakh income or Rs 25 lakh turnover in the current-law understanding); tax audit limit of Rs 1 crore, or Rs 10 crore at low cash.
- Finance Act 2026 text and section 139(1) as amended were not read.
- New-Act equivalents of 44AA, 44AB, 139 were not found. Section 58 detail beyond its heading was paywalled.
- Marginal relief above Rs 12 lakh and how presumptive income interacts with regime choice were not sourced.

## Must GST turnover match the ITR, and what do Form 26AS and AIS do?

### Takeaway
Not identical by law, as far as found, but reconcilable: differences need an explanation. Exempt sales belong in the ITR yet not in GST output tax, and GST itself must be removed.

### Cited Findings
- 44AD income is on turnover excluding GST; separate it out of inclusive bills — [A2Z Taxcorp, secondary](https://a2ztaxcorp.net/?p=37324).
- Exempt sales must be in ITR turnover though absent from GSTR-3B taxable lines — [TaxBuddy, secondary](https://www.taxbuddy.com/blog/gst-vs-income-tax-turnover-notice-taxbuddy).
- Tax departments can spot GST turnover above ITR turnover by data matching; reconcile monthly or quarterly with GSTR-1, 3B and 9, and check 26AS and AIS before filing — [A2Z Taxcorp](https://a2ztaxcorp.net/?p=37324); [TaxBuddy](https://www.taxbuddy.com/blog/business-income-gst-mismatch-income-tax-notice-taxbuddy).
- AIS and ITR differences can produce a 143(1) intimation, with a reported 15-30 day response window — [TaxGuru, secondary](https://taxguru.in/income-tax/commonly-observed-ais-mismatches-trigger-income-tax-notice.html). Excess TDS or TCS credit claims can draw notices — [same search set, TaxBuddy](https://www.taxbuddy.com/blog/business-income-gst-mismatch-income-tax-notice-taxbuddy).

### Inferences
- Reconciliation for example C: ITR turnover of Rs 1.68 crore = GST-return taxable + nil supplies, less timing items. A shopkeeper should keep this one-page bridge.
- For an unregistered or composition shop, AIS and bank credits are the likely cross-checks instead of GSTR-1.

### Gaps
- No source on how 194Q or 206C items reach a kirana's 26AS, whether UPI collections appear in AIS, or how ITR-4 fields capture GSTIN and GST turnover. No official statement of a required tolerance.
- Whether composition tax paid changes 44AD turnover was not found.

## What does a CA or practitioner receive and charge, and how do shopkeepers really do it?

### Takeaway
Published prices cluster at Rs 500-1,500 a month for GST and Rs 3,000-15,000 yearly for ITR, from firms selling these services. Evidence on real kirana behaviour is thin and largely vendor-written.

### Cited Findings
- Small proprietorship GST filing Rs 500-1,500 monthly; ITR-3 or 4 Rs 3,000-15,000 yearly; reconciliation Rs 2,000-15,000 yearly; bookkeeping Rs 1,000-3,000 monthly to 100 transactions, Rs 3,000-8,000 to 500 — [TaxAJ, vendor](https://www.taxaj.com/learn/gst-and-income-tax-compliance-cost-for-a-small-business-in-india-2026/).
- One firm lists ITR-3 or 4 at Rs 2,599 plus GST — [Qwikfilings, vendor](https://qwikfilings.com/?p=278955). Portal filing is free — same search set.
- Accountant inputs include sales and purchase registers, GSTR-2B and books — [TaxAJ](https://www.taxaj.com/learn/gst-and-income-tax-compliance-cost-for-a-small-business-in-india-2026/); tax-period invoices, turnover and debit and credit notes — [Setindiabiz](https://setindiabiz.com/blog/gst-return-filing-documents).
- An authorised practitioner may furnish returns but the registered person stays responsible — [KnowYourGST, via prior review](https://www.knowyourgst.com/gstlaw/cgst-act/48-goods-and-services-tax-practitioners-48/). myBillBook plans include a CA seat — [myBillBook, via prior review](https://mybillbook.in/pricing).
- WhatsApp PDF billing is common, per vendors, who warn of gaps — [QueueBuster, vendor opinion](https://blog.queuebuster.co/?p=5403).

### Inferences
- Likely handoff: monthly or quarterly sales summary, purchase bills, bank statement; yearly turnover and digital split, bank statements, AIS. In example C the fee of about Rs 6,000-18,000 a year plus ITR compares with the app's plan price, so a CA-ready pack could plausibly reduce work rather than replace the CA.

### Gaps
- No survey of how many kiranas use a CA, a local tax consultant, or nothing. No independent fee data by city. A short survey of existing shops would settle this.

## What does the app support or lack at each step?

### Takeaway
The app gives good raw material for 44AD (cash and UPI receipts, sales, kharcha) but only month by month and GST-inclusive. Several print defects in the prior review are now fixed, yet no tax figure is stored, there is no scheme setting, and no GST or ITR report exists.

### Cited Findings (all code)
- Month report: Sales, Bills, Cash, Upi, UdhaarGiven, KhataCollected, Outstanding, EstimatedProfit, Expenses, StockPurchases, TakenHome, top items, days; cancelled bills excluded (`Ledger/Reports.cs:34-49, 165-216`). Behind the Reports plan feature (`:114, 118`).
- `month.csv` has only Date, Sales, Received (`Ledger/Reports.cs:231-247`). Only `dues.csv` and `month.csv` exist; cash book and expense month are JSON or screen only (`Ledger/CashBook.cs:43`, `Ledger/Expenses.cs:93`).
- Cash book is one day: cash, UPI, spent, lines (`Ledger/CashBook.cs:63-100`). Expenses have ten headings with no supplier, GSTIN, tax or invoice number (`Ledger/Expenses.cs:12-52`).
- Print now uses a per-bill GSTIN snapshot, hides tax when none, shows 0% rows and unset amounts (`screens/PrintScreen.tsx:94, 109-110`, `Ledger/LedgerEntities.cs:137`, `lib/gst.ts:11-27`). Bills can be cancelled with a reason (`Ledger/LedgerService.cs:444-445`). UI rates are 0, 5, 18, 40 (`lib/gst.ts:4`). These supersede prior review items.
- Tax is still browser-calculated and always CGST and SGST (`lib/gst.ts:7-21`); a search of `Ledger/` found no taxable or scheme field.

| Step | Figure needed | App source | Status |
|---|---|---|---|
| Registration watch | 12-month turnover | Month report, one month at a time | Lacks rolling total and Rs 40 lakh or Rs 1.5 crore alert |
| Scheme choice | None, composition, regular | GSTIN only | Lacks; composition shop gets a tax table |
| Bill | Correct document title and wording | Print screen | Partial; no bill of supply or "composition taxable person" wording found (verify print strings) |
| CMP-08 | Quarterly taxable vs nil turnover | Line rates exist | Lacks report; unset-rate lines block accuracy |
| GSTR-1 | Rate-wise B2C, HSN, doc series | Lines and bill numbers | Lacks report; no buyer GSTIN |
| Cancelled docs | Count for Table 13 | CancelledAt stored | Data exists, no report; no credit note |
| GSTR-3B ITC | Supplier invoices, GSTR-2B match | Purchase kharcha is a total | Lacks |
| Reconciliation | Turnover excl. GST, nil, tax | Sales is inclusive | Lacks |
| 44AD split | Yearly digital and cash receipts | Cash and Upi by month | Partial; 12 manual sums, and CSV merges them |
| Actual profit (ITR-3) | P&L, stock, depreciation | Estimated profit, stock | Partial; estimate only |
| Advance tax, ITR dates | Reminders, income estimate | None seen | Lacks |
| CA handoff | Pack, read access | CSV, JSON backup | Lacks scoped CA access |

### Inferences
- Do not feed `Sales` into a return: for a regular shop it includes GST (Rs 14.58 lakh vs 14 lakh in the October example).
- `Cash + Upi` is receipts, not turnover: it includes old khata collections and excludes unpaid udhaar. That suits a 6% test only as a first estimate. Year-end udhaar needs separate handling.
- Possible turnover gaps to test: khata entries without a bill raise UdhaarGiven but not Sales (`Reports.cs:184-190`), and a late cancellation changes a past month's figures after a return may be filed.
- `Outstanding` is today's balance, not period-end, so old month reports do not show year-end dues.
- Smallest useful build order: a year report (turnover, cash, digital, nil vs taxable, expenses) with CSV for unregistered and composition shops; a scheme setting; then a stored tax ledger per the prior review. A year-end "CA pack" serves all three tracks and depends little on form changes.

### Gaps
- Whether bank or cheque modes exist beyond Cash and Upi was not fully traced; only those two appear in reports. No full read of print wording, `Expenses.cs` beyond line 110, or `ReportsScreen.tsx`. Stock-side rate list (`Catalogue/StockService.cs`) was not rechecked after the 12% and 28% removal in the UI.
