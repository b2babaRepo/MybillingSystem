# Three shop tracks, one missing year-end number

A shopkeeper today follows one of three tracks. An unregistered shop files no GST returns and one yearly ITR. A composition shop files a quarterly CMP-08, an annual GSTR-4 and an ITR. A regular shop files GSTR-1 and GSTR-3B, monthly or under QRMP, plus an ITR. All three need the same year-end figure: **turnover excluding GST, split into digital and cash receipts**. Grocery Khata holds much of the raw material, because it records sales, cash, UPI, expenses and bill lines, but it delivers none of that as a usable figure. Its reports run one month at a time, its `Sales` figure includes GST, it stores no tax amounts, and it has no scheme setting, GST report or ITR report. Under the new-regime rebate, income up to ₹12 lakh carries no tax, so all three worked examples here owe nil income tax; for many kiranas the ITR is a compliance task rather than a payment. The most useful next build is therefore a year report with a CSV and a scheme setting, followed by the stored tax ledger. The worked figures are invented illustrations and this is education, not tax advice. Most legal sources are secondary, gst.gov.in and CBIC texts were not read, and a CA must confirm the rules before release. Code was read, not run, on branch `feature/phase1-walking-skeleton`.

## Three tracks share a calendar, and the next deadlines fall in November

The track depends on turnover and choice. Goods-only shops must register above **₹40 lakh** in normal states and generally ₹20 lakh in most special category states, though sources conflict on some of those states ([TaxGuru](https://taxguru.in/goods-and-service-tax/threshold-limits-regular-composition-registration-gst-law.html)). Below that line a shop stays out of GST. Composition is open up to **₹1.5 crore**, or ₹75 lakh in certain special category states, at 1% for traders, split 0.5% CGST and 0.5% SGST ([ICMAI](https://icmai.in/upload/Taxation/Courses/ACCGST_14_PPT_1308_2025.pdf)). The price is that the shop issues a bill of supply marked "composition taxable person", cannot collect GST and gets no input tax credit ([TaxAJ](https://www.taxaj.com/learn/?p=719); [Zoho](https://www.zoho.com/in/books/gst/gst-composition-scheme.html)). Every other registered shop is regular, and it can use QRMP up to ₹5 crore ([Patron](https://www.patronaccounting.com/tools/gst-return-due-date-tracker)).

The table shows the live calendar from 2 November 2026. The dates after June 2027 assume the current rules carry over.

| When | Unregistered | Composition | Regular |
|---|---|---|---|
| Daily | Bill, cash count, kharcha | Bill of supply, no tax shown | Tax invoice; keep purchase bills |
| Monthly | Watch 12-month turnover against ₹40 lakh | Watch ₹1.5 crore | Check GSTR-2B. Monthly filer: GSTR-1 on 11 Nov, GSTR-3B on 20 Nov for October. QRMP: PMT-06 on 25 Nov and 25 Dec |
| Quarterly | None | CMP-08: 18 Jan 2027 for Oct-Dec | QRMP: GSTR-1 on 13 Jan, GSTR-3B on 22 or 24 Jan 2027 |
| 30 Nov 2026 | None | None | FY 2025-26 credit notes and ITC close |
| 31 Dec 2026 | Belated ITR limit | Belated ITR limit | Belated ITR limit; GSTR-9 if applicable |
| 15 Mar 2027 | Advance tax if payable | Same | Same |
| 30 Jun 2027 | None | GSTR-4 for FY 2026-27 | None |
| 31 Aug 2027 | ITR for FY 2026-27 | Same | Same |

The sources behind the dates vary in strength. CMP-08 is due on the 18th after the quarter, and a nil statement is still required ([TaxGuru](https://taxguru.in/goods-and-service-tax/composition-dealers-including-applicable-returns.html); [TaxAJ](https://www.taxaj.com/learn/?p=548)). GSTR-4 for FY 2025-26 appears as 30 June 2026 in a current calendar, against 30 April in an older item, so 30 June looks current ([Kanakkupillai](https://www.kanakkupillai.com/learn/gst-due-dates-calendar/); [TaxGuru](https://taxguru.in/goods-and-service-tax/furnishing-return-composition-dealer-section-392-cgst-act-2017.html)). It opens only after all CMP-08s are filed ([Logitax](https://dev-website.logitax.in/resources/returns_under_composition_scheme)). Monthly GSTR-1 is due on the 11th ([Registerkaro](https://www.registerkaro.in/post/gst-compliance-calendar-due-dates)), quarterly GSTR-1 on the 13th ([ClearTax](https://cleartax.in/s/steps-tax-payments-under-qrmp-scheme)), and QRMP GSTR-3B on the 22nd or 24th by state ([TaxAJ](https://www.taxaj.com/learn/?p=758)). The state lists were not retrieved. The monthly GSTR-3B date of the 20th is background knowledge, not confirmed by a source here, and no October 2026 extension was checked. GSTR-9 for FY 2025-26 is listed for 31 December 2026, but the source's wording on the ₹2 crore limit is garbled, so the exemption needs the CBIC notification ([Kanakkupillai](https://www.kanakkupillai.com/learn/gst-due-dates-calendar/)).

Two rules raise the cost of errors for regular shops. Since the July 2025 period, auto-populated GSTR-3B liability is locked, and corrections go through GSTR-1A ([ClearTax](https://cleartax.in/s/gst-return-filing-rule-changes-from-july-2025)). FY 2025-26 credit notes and section 16(4) credit close on **30 November 2026** ([ThetaxCorp](https://thetaxcorp.in/article/gst-year-end-compliance-action-points-for-fy-2025-26-itc-credit-notes-rcm)). Records are generally kept for 72 months from the annual return due date ([Busy](https://busy.in/gst/gst-documents-list-records-every-small-business-should-maintain/)). The 57th Council's proposed annual return with quarterly payment for B2C small businesses has no confirmed rules, so the calendar above stands for now ([India Briefing](https://www.india-briefing.com/news/india-gst-reforms-2026-gst-council-recommendations-47313.html/)).

## Worked examples: same method, nil income tax, very different GST work

The three shops below are invented, cover FY 2025-26, and belong to individuals under the new regime with no other income. Digital means UPI or bank.

| Step | A. Unregistered | B. Composition | C. Regular |
|---|---|---|---|
| 1. Turnover excluding GST | ₹30 lakh | ₹96 lakh (60 taxable, 36 nil) | ₹1.68 crore |
| 2. GST returns in the year | None | 4 CMP-08 + GSTR-4 | 12 GSTR-1 + 12 GSTR-3B, or QRMP |
| 3. GST for one period | None | Quarter: ₹24 lakh sales, ₹15 lakh taxable; 1% = ₹15,000 (7,500 + 7,500) | October: ₹13,600 cash (below) |
| 4. Digital / cash receipts | ₹12 lakh / ₹18 lakh | ₹56 lakh / ₹40 lakh | ₹1 crore / ₹68 lakh |
| 5. Income at 6% + 8% | 72,000 + 1,44,000 = ₹2,16,000 | 3,36,000 + 3,20,000 = ₹6,56,000 | 6,00,000 + 5,44,000 = ₹11,44,000 |
| 6. Slab tax | Nil (under ₹4 lakh) | ₹12,800 | ₹54,400 |
| 7. After ₹12 lakh rebate | Nil | Nil | Nil |

Shop B's 1% falls on taxable supplies only, not on exempt goods ([Masters India](https://www.mastersindia.co/blog/composition-scheme-for-suppliers-of-goods-under-gst/)). Its ₹36 lakh of nil sales still count toward turnover for the ITR, and they appear to count toward the eligibility limit, though Rule 7 was not checked. Because a composition shop cannot collect GST, the 1% comes out of its own margin. Across the year, that is ₹60,000 on ₹60 lakh of taxable sales.

Shop C's October 2026 return shows the regular mechanism. Its GST-inclusive sales are ₹14,58,000, and tax is backed out of each rate group.

| Rate | Sales incl. GST | Taxable value | Tax |
|---|---|---|---|
| Nil | 5,00,000 | 5,00,000 | 0 |
| 5% | 8,40,000 | 8,00,000 | 40,000 |
| 18% | 1,18,000 | 1,00,000 | 18,000 |
| Total | 14,58,000 | 14,00,000 | 58,000 (29,000 CGST + 29,000 SGST) |

GSTR-1 reports those sales, and they then feed GSTR-3B. Credit on purchases is 5% on ₹6,00,000, or ₹30,000, plus 18% on ₹80,000, or ₹14,400, for ₹44,400 in total. The example assumes all of it is eligible. The cash payable is 58,000 less 44,400, or **₹13,600**. Shop C sits above the composition limit, so the regular track is its only option in this example.

The income side rests on section 44AD. Income is presumed at 8% of turnover, or 6% of digital receipts, with a higher declaration allowed, up to ₹2 crore of turnover or ₹3 crore where cash is at most 5%. A non-account-payee cheque counts as cash ([Taxscan](https://www.taxscan.in/top-stories/section-58-vs-section-44ad-what-changes-for-small-businesses-under-new-income-tax-act-1448084)). The scheme is open to residents and excludes LLPs ([Income Tax Dept](https://www.incometaxindia.gov.in/w/can-a-person-whose-total-turnover-or-gross-receipts-for-the-year-exceed-threshold-limit-adopt-the-presumptive-taxation-scheme-of-section-44ad-)). New-regime slabs for FY 2025-26 are nil to ₹4 lakh, 5% to ₹8 lakh and 10% to ₹12 lakh, and the rebate of up to ₹60,000 clears income up to ₹12 lakh ([Legalwiz](https://www.legalwiz.in/blog/new-income-tax-regime-2025-26); [1 Finance](https://1finance.co.in/blog/new-tax-regime-slbabs-fy-2025-26-rates-rebate-amp-examples-ay-2026-27/)). Whether shop A must file at all, with income under ₹4 lakh, was not sourced, and marginal relief just above ₹12 lakh was not researched either.

## The ITR is a year-end form, and FY 2025-26 filers are already late

The current return is AY 2026-27 for FY 2025-26, still under the 1961 Act. The Income-tax Act 2025 took over on 1 April 2026 with a single "tax year" ([ClearTax](https://cleartax.in/s/income-tax-act-2025)). One guide implies a broader start, but the detailed guides keep FY 2025-26 income under the old Act. Section 44AD moved to section 58 at reportedly unchanged rates, though the detail beyond the heading was paywalled ([Taxscan](https://www.taxscan.in/top-stories/section-58-vs-section-44ad-what-changes-for-small-businesses-under-new-income-tax-act-1448084)).

The usual steps run as follows, with sources adding the detail. The shopkeeper fixes turnover excluding GST, because 44AD works on that base ([A2Z Taxcorp](https://a2ztaxcorp.net/?p=37324)). Digital and cash receipts are split, income is computed as in the table, and 26AS and AIS are checked before filing ([TaxBuddy](https://www.taxbuddy.com/blog/business-income-gst-mismatch-income-tax-notice-taxbuddy)). Any tax is paid as advance tax: the whole amount falls due by 15 March, with 1% monthly interest on a shortfall ([Income Tax Dept](https://www.incometaxindia.gov.in/w/if-a-person-adopts-the-presumptive-taxation-scheme-of-section-44ad-then-is-he-liable-to-pay-advance-tax-in-respect-of-income-from-business-covered-under-section-44ad-); [Scripbox](https://scripbox.com/tax/section-234c-of-income-tax-act/)). Then the shopkeeper files ITR-4, which covers resident individuals, HUFs and non-LLP firms on presumptive income with total income up to ₹50 lakh. It excludes directors, holders of unlisted shares, those with foreign assets or short-term gains, and those with brought-forward losses; such filers use ITR-3 ([incometax.gov.in](https://www.incometax.gov.in/iec/foportal/help/individual/return-applicable-1)).

Presumptive filers are relieved from maintaining books ([Taxmanagementindia](https://www.taxmanagementindia.com/visitor/Manuals.asp?ID=244)), and that relief is the scheme's main appeal for a kirana. Two cautions apply. Grocery margins are often thin, so a CA may compare actual profit with the 6-8% figure, and ITR-3 suits a shop that declares less. But opting out has consequences: a five-year lock-in is claimed ([TaxAJ](https://www.taxaj.com/learn/section-44ad-presumptive-taxation-fy-2026-27-turnover-limit-and-opt-ou/)), and audit and book-keeping rules may apply, on which this research found background knowledge only, not a source. Choosing the old regime requires Form 10-IEA before the due date ([Tata Capital](https://www.tatacapital.com/blog/?p=49537)).

The due date is the least settled fact here. Several sources say Finance Act 2026 moved non-audit ITR-3 and ITR-4 from 31 July to **31 August** ([Winvesta](https://www.winvesta.in/blog/freelancers/itr-3-itr-4-due-date-31-august-freelancers); [Daily Pioneer](https://www.dailypioneer.com/news/non-audit-taxpayers-asked-to-file-itr-by-august-31)), while one TaxAJ page says 31 July and another 31 October ([TaxAJ](https://www.taxaj.com/learn/?p=538)). The 31 August group is more numerous and specific, but the Act's text was not read. On that basis, a shop that has not yet filed for FY 2025-26 is filing a belated return, with a limit of **31 December 2026** and a late fee of ₹5,000, or ₹1,000 where income is up to ₹5 lakh, and none below the exemption limit ([TaxAJ](https://www.taxaj.com/learn/?p=538)). Shop B would likely owe ₹5,000 even with nil tax, which makes this the rare case where a kirana's ITR does cost cash. The revised-return date conflicts too: 31 March 2027 or 31 December 2026.

## GST and ITR turnover need a bridge, not an exact match

No source found requires identical figures, but differences need an explanation. Exempt sales belong in ITR turnover although they sit outside the taxable lines of GSTR-3B ([TaxBuddy](https://www.taxbuddy.com/blog/gst-vs-income-tax-turnover-notice-taxbuddy)). Departments can spot GST turnover above ITR turnover through data matching, so sources advise reconciling monthly or quarterly ([A2Z Taxcorp](https://a2ztaxcorp.net/?p=37324)). AIS differences can produce a 143(1) intimation, with a reported 15-30 day response window ([TaxGuru](https://taxguru.in/income-tax/commonly-observed-ais-mismatches-trigger-income-tax-notice.html)).

Assuming every month resembles shop C's October, the one-page bridge looks like this.

| Line | Amount |
|---|---|
| GST-return taxable value (₹9 lakh × 12) | ₹1.08 crore |
| Nil-rated supplies (₹5 lakh × 12) | ₹60 lakh |
| Timing and other items | Nil in this example |
| **ITR turnover** | **₹1.68 crore** |
| GST collected, not turnover (₹58,000 × 12) | ₹6.96 lakh |
| App `Sales` for the same year | ₹1,74,96,000 |

That ₹6.96 lakh gap is the concrete danger in the app's report. Used directly, it would inflate presumptive income by about ₹42,000-56,000. Unregistered and composition shops have no GSTR-1 to reconcile, so AIS and bank credits are their likely cross-checks. No source established whether UPI collections reach AIS, how 194Q or 206C items reach a kirana's 26AS, whether any tolerance exists, or whether composition tax changes 44AD turnover.

## The app supplies raw material but no return-ready figure

Several defects from the earlier GST review are now fixed. Print uses a per-bill GSTIN snapshot, hides tax when a shop has no GSTIN, and shows 0% rows and unset amounts (`screens/PrintScreen.tsx:94, 109-110`, `lib/gst.ts:11-27`). Bills can be cancelled with a reason (`Ledger/LedgerService.cs:444-445`), and UI rates are now 0, 5, 18 and 40 (`lib/gst.ts:4`); the server-side rate list was not rechecked. Tax is still calculated in the browser and is always CGST and SGST, and no taxable or scheme field exists in `Ledger/` (`lib/gst.ts:7-21`). Paths are under `backend/src/GroceryKhata.Api/` or `frontend/src/`.

| Workflow step | Figure needed | App today | Status |
|---|---|---|---|
| Registration watch | Rolling 12-month turnover | Month report, one month at a time | Missing total and alerts at ₹40 lakh and ₹1.5 crore |
| Scheme choice | None, composition, regular | GSTIN only | Missing; a composition shop gets a tax table |
| Daily bill | Correct title and wording | Print screen | Partial; no bill-of-supply or composition wording found, print strings not fully read |
| CMP-08 | Quarterly taxable and nil turnover | Line rates exist | No report; unset-rate lines block accuracy |
| GSTR-1 | Rate-wise B2C, HSN, document series | Lines and gap-free bill numbers | No report; no buyer GSTIN |
| Table 13 cancelled documents | Count | `CancelledAt` stored | Data exists, no report; no credit note |
| GSTR-3B credit | Supplier invoices, GSTR-2B match | Purchase kharcha is a total | Missing; expenses have no supplier, GSTIN, tax or invoice number (`Ledger/Expenses.cs:12-52`) |
| Reconciliation | Turnover excl. GST, nil, tax | `Sales` includes GST | Missing |
| 44AD split | Yearly digital and cash | `Cash` and `Upi` by month | Partial; 12 manual sums, and `month.csv` merges them (`Ledger/Reports.cs:231-247`) |
| ITR-3 profit | P&L, stock, depreciation | `EstimatedProfit`, stock | Partial; an estimate only |
| Advance tax, ITR dates | Reminders, income estimate | None seen | Missing |
| CA handoff | Pack, read access | CSV, JSON backup | No scoped CA access |

The month report does contain useful fields: Sales, Bills, Cash, Upi, UdhaarGiven, KhataCollected, Outstanding, EstimatedProfit, Expenses, StockPurchases and TakenHome, with cancelled bills excluded (`Ledger/Reports.cs:34-49, 165-216`). It sits behind the Reports plan feature (`:114, 118`). Four traps sit inside those numbers. `Sales` includes GST for a regular shop. `Cash + Upi` is receipts, not turnover, because it includes old khata collections and omits unpaid udhaar, so it gives only a first estimate of the 6% base. `Outstanding` is today's balance, so old month reports do not show year-end dues. And a late cancellation changes a past month after a return may have been filed. A further point needs testing: khata entries without a bill raise `UdhaarGiven` but not `Sales` (`Reports.cs:184-190`), which may understate turnover. Khata sales being taxed at invoice time remains unconfirmed by sources.

The smallest useful build follows from this table. First comes a year report with turnover, cash, digital, nil against taxable sales and expenses, plus a CSV, which serves unregistered and composition shops at once. Next comes a scheme setting that drives the bill title and wording. After that comes the stored tax ledger, with shop state and buyer GSTIN, followed by GST exports. The "CA pack" of the year report, bridge and bank-ready totals depends little on form changes, so it survives any move to the proposed annual return. Published fees are ₹500-1,500 a month for GST filing and ₹3,000-15,000 a year for ITR-3 or ITR-4 ([TaxAJ, vendor](https://www.taxaj.com/learn/gst-and-income-tax-compliance-cost-for-a-small-business-in-india-2026/)), though one firm lists ₹2,599 ([Qwikfilings, vendor](https://qwikfilings.com/?p=278955)). Accountants ask for sales and purchase registers, GSTR-2B and books ([TaxAJ](https://www.taxaj.com/learn/gst-and-income-tax-compliance-cost-for-a-small-business-in-india-2026/)), and also debit and credit notes ([Setindiabiz](https://setindiabiz.com/blog/gst-return-filing-documents)). The practitioner may furnish the return, but the registered person stays responsible ([KnowYourGST](https://www.knowyourgst.com/gstlaw/cgst-act/48-goods-and-services-tax-practitioners-48/)), so the pack should reduce a CA's work, not promise to replace it. Evidence on how kiranas really behave is thin and vendor-written, and no survey shows how many use a CA, a local consultant or nobody.

## Conclusion

The app's framing has been GST first, yet the ITR is the only obligation that every shop shares, including those with no GSTIN. Turning that view around changes the roadmap: a correct annual turnover figure helps every customer now, while GST exports help only regular shops and depend on the tax ledger. The same number also creates the registration alert, which is a compliance prompt a shopkeeper would see before any accountant does.

The rebate cuts both ways for pricing. A shop owing nil tax feels little fear of the ITR, so the sellable value is likely avoided late fees, a clean CA handoff and fewer notices, not tax savings. Before committing, confirm the 31 August date against the Act, have a CA review the scheme wording, and survey existing shops on their track and on who files for them. Those three checks could change the order of the build, and the survey is the cheapest of them.
