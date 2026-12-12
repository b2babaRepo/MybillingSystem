# Salary, electricity and running expenses in monthly profit (Grocery Khata)

Research date: 7 November 2026. Code was read, not run, on branch `feature/phase1-walking-skeleton`. No code was changed. File paths are relative to `backend/src/GroceryKhata.Api/` or `frontend/src/`. Tax points are working notes for product design, not tax advice. Many tax sources are commentary sites. Where only a search extract was seen and the page was not opened, the finding says so.

**Short answer for the owner:**
- **Profit:** yes. Salary, rent, electricity and other running headings reduce net profit in the month report and the yearly profit and loss.
- **Spend by heading:** shown only on the Kharcha month page, not in the monthly report, the P&L or their CSV files.
- **GST:** no. Expense lines hold no GST data and do not reach GST figures.
- **Tally:** no. Expenses are not in the Tally files.
- **Income tax:** under presumptive 44AD, expenses do not change the taxable figure. They matter to shops on regular books.
- **Number problems:** several figures can mislead today. The main ones are a Kharcha total that does not match the report, and composition shop profit.

## What the app does today: the trace from kharcha line to report

### Takeaway
The profit flow is sound for the basic case: running headings are deducted, while stock bought and money taken home stay out. But the headings are collapsed into one number before they reach any report, and the Kharcha month page uses a different definition of "shop kharcha" from the report.

### Cited Findings
Entry and storage:
- There are ten headings: Tea, Transport, Rent, Electricity, Salary, Purchase, Packaging, Repair, Home, Other — `Ledger/Expenses.cs:12-26`.
- A line holds date, amount, heading, note, mode and strike details. It has no GST amount, supplier, GSTIN, invoice number or "for which month" field — `Ledger/Expenses.cs:32-55`.
- Mode can only be Cash or UPI, so a bank transfer or cheque has no mode of its own — `Ledger/Expenses.cs:191-194`.
- Lines are never deleted, only struck. Helpers can strike within 15 minutes, after that only the owner — `Ledger/Expenses.cs:29-31`, `:90`, `:231-237`. There is no edit: a wrong line is struck and rewritten.
- Past dates are allowed and future dates are not — `Ledger/Expenses.cs:210`. The screen pages back through days and saves at noon of that day — `screens/ExpensesScreen.tsx:189`, `:239-241`.
- Other modules also write lines:

| Source | Heading used | Code |
|---|---|---|
| Supplier payments | Purchase | `Ledger/Suppliers.cs:371` |
| Dairy farmer payouts and advances | Purchase | `Ledger/Dairy.cs:555-557` |
| Job labour | Salary | `Ledger/Jobs.cs:423-425` |
| Stylist commission | Salary | `Ledger/StylistPay.cs:169-171` |
| Trip travel / other trip spending | Transport / Other | `Ledger/Trips.cs:276-278` |
| Booking site commission | Other | `Ledger/Stays.cs:480-482` |
| Refunds | Other | `Ledger/CreditNotes.cs:194`, `Ledger/LedgerService.cs:481` |

Into profit:
- `BuildMonthAsync` sums non-struck lines by heading and skips notes starting "Refund CN/", because those are already counted as returns — `Ledger/Reports.cs:301-305`. Exchange refunds match too, since note numbers start `CN/` — `Ledger/CreditNotes.cs:26`.
- Running expenses = all headings less Purchase and less Home — `Ledger/Reports.cs:313`.
- So **in profit:** Tea, Transport, Rent, Electricity, Salary, Packaging, Repair, Other. **Out of profit:** Purchase (goods count at cost when sold) and Home (owner's drawing) — `Ledger/Reports.cs:90-91`, `Ledger/Expenses.cs:19`, `:23`.
- `NetProfit = EstimatedProfit - Expenses` — `Ledger/Reports.cs:91`. `EstimatedProfit` is sale value without GST, less cost, on costed lines only, less returns and stock loss — `Ledger/Reports.cs:258-261`, `:283`.
- The year P&L sums the 12 months and also takes off machine wear: `profit - expenses - wear` — `Ledger/Reports.cs:478-482`. The month figure does not take wear off — `Ledger/Reports.cs:91`.
- Tests exist for the month flow — `backend/tests/GroceryKhata.Api.Tests/ExpenseTests.cs:59`, `:87`.

On screen and in files:
- The month report shows profit on goods, then one "running expenses" line and net profit, and these two lines appear only when expenses are above zero — `screens/ReportsScreen.tsx:73-83`. A note beside it says stock bought and taken home were not counted — `:84-86`.
- The year P&L has one expenses line — `screens/ProfitLossScreen.tsx:63-65`. Its CSV has one "Running expenses" row — `Ledger/Reports.cs:424`. The month CSV has one too — `Ledger/Reports.cs:595-597`.
- **Per-heading detail exists only on the Kharcha month page:** totals, a bar per heading, a by-day list, a print view and WhatsApp share — `screens/KharchaMonth.tsx:49`, `:96-101`, `:150-154`; built at `Ledger/Expenses.cs:138-139`.
- `BuildMonthAsync` already holds the heading totals in `spent`, then discards all but three sums — `Ledger/Reports.cs:301-313`. So a breakdown in the report needs little new calculation.

GST and Tally:
- `GstExport.cs` has no reference to `db.Expenses` or to purchases. Its only expense-type item is the Round Off ledger — `Ledger/GstExport.cs:258`. The ledger map holds sales, tax, round off, cash and UPI only — `:55-59`.
- The export covers bills, credit notes and khata receipts — `Ledger/GstExport.cs:124`, `:129-144`.
- So the CA's Tally has no salary, rent, electricity or purchases from the app. The repo's Tally report already lists this as not yet built: "Purchase, expense | Purchase or Payment voucher | No ITC: supplier GSTIN and tax are missing" — `reports/Tally export for paid shops.md:26`.
- The Shopkeeper GST report records the same missing fields — `reports/Shopkeeper GST and ITR workflow.md:94`.
- Input GST on stock is stored on supplier bills — `Ledger/Suppliers.cs:65-70`, `:256`. The month summary that uses it is the pharmacy one — `Ledger/PharmacyMonth.cs:46-48`.

### Inferences
- The core rule (running costs in, stock bought and drawings out) is correct. It should be kept and explained, not redesigned.
- The owner's question "how much did we spend and what profit did we really make?" takes two screens to answer today.

### Gaps
- `CashBook.cs` was read only around its expense lines. Trip-line treatment there was not traced.
- No live data was checked, so how often shops use "Other" is unknown.

## Gaps and errors found in the code

### Takeaway
Fix the wrong or conflicting numbers before adding new report lines. Four matter most: the Kharcha total conflicts with the report; composition shops get wrong profit; helpers can read salary and drawings; and non-expenses have nowhere to go except "Other", which lowers profit.

### Cited Findings
1. **Two different "kharcha" totals.** The Kharcha month headline is `ShopKharcha = total - home` — `Ledger/Expenses.cs:136-137`, `:152`; shown at `screens/KharchaMonth.tsx:78`. It still includes Purchase lines and credit-note refunds. The report takes both out — `Ledger/Reports.cs:303`, `:313`. "Last month" has the same flaw — `Ledger/Expenses.cs:146`. Illustration: rent ₹10,000, salary ₹15,000 and supplier payments ₹2,00,000 show as ₹2,25,000 "Shop kharcha" but ₹25,000 running expenses.
2. **Composition bills treated as if GST were inside.** Line GST rates are set whatever the scheme — `Ledger/LedgerService.cs:370`. Tax splitting stops for composition — `Ledger/LedgerService.cs:812`, `:818-821`. But the month report strips GST on any bill with a GSTIN and a rate, without checking `BillOfSupply` — `Ledger/Reports.cs:259-261`. The year report does the same, and falls through to its rate-based estimate — `Ledger/Reports.cs:566-570`. The item margin report repeats it — `:367-368`. `GstExport` and `PharmacyMonth` do check — `Ledger/GstExport.cs:148`, `:178`; `Ledger/PharmacyMonth.cs:41`. Result, from reading only: a composition shop's sales and profit are understated, and its turnover and "GST in sales" are wrong. This should be confirmed with a test.
3. **Cost excludes GST for every shop.** Unit cost is taken before GST because "the GST comes back as input credit" — `Ledger/Suppliers.cs:240-241`. Composition and unregistered shops get no credit, as `Ledger/PharmacyMonth.cs:46` itself notes. Their real cost is higher, so profit is overstated. This partly offsets item 2 but does not cancel it.
4. **Helpers can read salary, rent and drawings.** The month report zeroes these for helpers because "Profit shows what goods cost: for the owner, not helpers" — `Ledger/Reports.cs:227-230` — and hides them on screen — `screens/ReportsScreen.tsx:72`. But `GET /expenses/month` is open to any shop member — `Ledger/Expenses.cs:94`, `:96`. It returns every heading, every line and Taken Home with no role check — `:119-152`. The screen has no owner prop and the side link is shown to all — `App.tsx:248`, `:333-336`. Helpers do **not** see profit: `/reports/pnl` and the CSVs are owner-only — `Ledger/Reports.cs:165-169`.
5. **No heading for money that is not a cost.** GST or composition tax paid, income tax, loan repayments, a new fridge or computer, bank deposits and staff advances have no heading. They land in Other (or Salary), and Other counts as a running expense — `Ledger/Reports.cs:313`, `Ledger/Expenses.cs:374`. A regular shop paying GST this way loses twice, since GST is already out of sales. Composition tax, which is a real cost, also has no heading.
6. **Uncosted lines.** Goods profit counts only lines with a cost, yet expenses come off in full, so net profit reads low or negative — `Ledger/Reports.cs:258`, `:283`; already noted in `reports/Shop inventory and profit tracking.md:44`. The coverage note sits above the net line — `screens/ReportsScreen.tsx:76`.
7. **The month report does not show the sum.** It shows sales with GST and then "profit". Sales without GST and cost of goods are not fields of `MonthReport` — `Ledger/Reports.cs:69-88`. So the reader cannot check how sales became profit. The year P&L also gives profit on goods but no cost of goods line — `screens/ProfitLossScreen.tsx:57-65`.
8. **Month and year nets disagree for workshops,** because wear is only in the year — `Ledger/Reports.cs:91`, `:482`.
9. **Nothing flags a missing entry.** If rent or salary is not written, profit silently looks better. No check for this was found in the code read.

Plan gates:

| Item | Free | Basic | Silver | Gold | Who |
|---|---|---|---|---|---|
| Kharcha day and month pages | Yes | Yes | Yes | Yes | All members — `Ledger/Expenses.cs:94` (no feature gate) |
| Month report | No | Yes | Yes | Yes | Members; costs zeroed for helpers — `Ledger/Reports.cs:153` |
| Year P&L, month and year CSV | No | Yes | Yes | Yes | Owner — `Ledger/Reports.cs:165-169` |
| Tally zip | No | No | No | Yes | Owner — `Ledger/GstExport.cs:46-48` |

Plan contents: `Billing/Subscriptions.cs:371`, `:375`, `:389`, `:78`. The trial opens Gold — `Billing/Subscriptions.cs:365`.

### Inferences
- A Free shop can write salary and rent, and see kharcha totals, but cannot see profit. That is a reasonable paid-plan boundary. It should be stated plainly in the upgrade message.
- Item 4 is a privacy gap more than a tax gap. Salary totals may be sensitive between staff. Helpers need the day page to write lines, so the month view is the part to restrict. This is an owner decision.

### Gaps
- Items 2 and 3 come from reading the code. No test was run and no real composition shop's data was checked. Whether a composition shop's bill always carries a GSTIN depends on `BillGstinAsync` (`Ledger/LedgerService.cs:836`), which was not read in full.

## GST treatment: which expenses carry input credit

### Takeaway
Most of a small shop's running costs carry no GST credit. Salary is outside GST and electricity is exempt. The useful cases are rent from a GST-registered landlord and business bills such as repairs, packaging and services, and only for regular-scheme shops. Unregistered and composition shops never need GST fields, because for them the full amount paid is the cost.

### Cited Findings
- Salary: services by an employee to the employer are outside GST under Schedule III, entry 1 — [TaxGuru](https://taxguru.in/goods-and-service-tax/gst-implications-employer-employee-transactions.html) (search extract).
- Electricity supply is exempt (HSN 2716, Notification 02/2017-CT(Rate)), so a power bill gives no input credit — [ClearTax](https://cleartax.in/s/gst-on-supply-of-electricity) (search extract).
- Food and beverages are blocked under section 17(5)(b), subject to narrow exceptions. Passenger vehicles and their repairs are blocked. Personal use, and gifts or free samples, are blocked. Building construction and capitalised renovation are blocked, while plant and machinery are not — [ClearTax](https://cleartax.in/s/section-175-of-cgst-act).
- So the Tea heading is normally no credit, and Repair depends on what was repaired.
- Composition shops cannot collect tax or take any input credit, under section 10(4) — [KnowYourGST](https://www.knowyourgst.com/gstlaw/cgst-act/10-composition-levy-10/).
- Rent from a **registered** landlord stays under forward charge, so the landlord's invoice shows GST at 18% — [search extract, TaxGuru](https://taxguru.in/goods-and-service-tax/reverse-charge-commercial-property-rent-unregistered-persons.html).
- Rent from an **unregistered** landlord to a registered tenant moved to reverse charge from 10 October 2024, by Notification 09/2024-CT(Rate) — [StudyCafe](https://studycafe.in/gst-on-rcm-on-renting-of-commercial-property-exemption-to-composition-taxpayer-on-as-is-where-is-basis-read-circular-363806.html).
- Composition tenants were taken out of that reverse charge entry from 16 January 2025, by Notification 07/2025-CT(Rate). Circular 245/02/2025-GST regularised 10 October 2024 to 15 January 2025 "as is where is" — [StudyCafe](https://studycafe.in/gst-on-rcm-on-renting-of-commercial-property-exemption-to-composition-taxpayer-on-as-is-where-is-basis-read-circular-363806.html). A forum thread and some older pages still say composition tenants pay; these appear out of date. See also [TaxScan](https://www.taxscan.in/cbic-clarification-regularizing-payment-gst-reverse-charge-basis-on-renting-commercial-property-under-composition-levy/483785).
- Vyapar's approach: a GST toggle on an expense needs a party and state of supply. With it off, the expense is recorded but the tax does not enter the ITC balance. It tells users to leave it off for local transport or staff tea — [Vyapar guide](https://vyaparapp.in/guides/how-to-add-and-manage-expenses-in-vyapar-app).
- In Grocery Khata, credit claims depend on supplier invoices matched in GSTR-2B, and expense lines cannot support that — `reports/Shopkeeper GST and ITR workflow.md:94`.

Working map for the app:

| Heading | GST position | Regular shop | Composition / unregistered |
|---|---|---|---|
| Salary, wages | Outside GST | No GST field | Full cost |
| Electricity | Exempt | No GST field | Full cost |
| Rent, registered landlord | GST on invoice, 18% | Credit possible with invoice | Full amount is the cost |
| Rent, unregistered landlord | Reverse charge for regular tenant | Tell the CA | No reverse charge (composition) |
| Tea, snacks | Credit blocked | No GST field | Full cost |
| Transport | Varies; petrol and small autos usually no GST bill | Optional | Full cost |
| Packaging, repair, other business bills | GST if supplier is registered | Optional GST bill | Full cost |

### Inferences
- Add an optional "GST bill" section (supplier GSTIN, invoice number, taxable value, GST) only for regular-scheme shops, off by default, and only on the headings that can carry it. Never show it for Salary, Electricity or Tea. This matches the earlier view in `research_notes/Other shop types and expense notebook/expense_notebook.md:51`.
- When a credit-eligible GST bill is recorded, profit should count the amount without GST, in line with how stock cost is treated. Otherwise a regular shop overstates its costs.
- An expense should not reduce the GST payable shown in the app until the CA has checked GSTR-2B. Wording should say "GST on your bills, for your CA".
- A rent line could note "landlord has GST number?" once, in shop settings, rather than per payment.

### Gaps
- Sources do not cover how a tenant is treated when the landlord recharges a sub-metered electricity bill. A CA should decide.
- That a regular tenant can take credit for reverse-charge tax it paid on rent was not confirmed from a source.
- Whether rent sits outside 17(5) rests on it not being listed there, not on a direct ruling.

## Cash or accrual, staff pay and thresholds

### Takeaway
Keep the paid date as the real date, and add one optional "for month" on salary, rent and electricity. Profit can then use the month the cost belongs to, while the cash book stays true to the day money left. Do not split bills across months. Payroll, TDS and PF need only a small note at most.

### Cited Findings
- Income tax computes business income on cash or mercantile accounting, as regularly employed. A hybrid method is not allowed after the 1997 change — [Section 145, Income Tax Dept](https://www.incometaxindia.gov.in/hi/w/section-145-63) (search extract). The matching section under the 2025 Act was not checked.
- The app stores one date only — `Ledger/Expenses.cs:36`. Back-dating October salary to 31 October corrects profit but makes the 31 October cash book wrong, since the cash book reads the same date — `Ledger/CashBook.cs:88-91`.
- A staff advance has no heading of its own. The notebook research found staff advances are a common shop entry — [Accountune](https://accountune.com/cash-book-format). In the app, a line written as Salary reduces profit at once.
- PF applies to establishments with 20 or more employees — [Wikipedia, EPFO](https://en.wikipedia.org/wiki/Employees%27_Provident_Fund_Organisation).
- The mandatory PF wage ceiling rose from ₹15,000 to ₹25,000 from 17 September 2026 (S.O. 5109(E)). Rates stay at 12% each — [National Law Review](https://natlawreview.com/article/raising-epfo-bar-central-government-increases-wage-ceiling-inr-25000); [Keka](https://www.keka.com/pf-wage-ceiling-raised-to-25000).
- ESI generally covers establishments with 10 or more employees, though one source says 20 in some states. The wage ceiling remains ₹21,000 a month, with 3.25% employer and 0.75% employee — [IndianHRM](https://www.indianhrm.com/payroll-compliance-updates/esi-ceiling-holds-21000); [Empxtrack](https://empxtrack.com/blog/esi-pf-statutory-compliance/). ESI wages are now tested on the Code definition, so some staff near the limit may cross it — [key4comply](https://www.key4comply.com/blogposts/the-%E2%82%B921000-ceiling-and-the-50-wages-rule-esi-applicability-after-labour-codes). These are secondary sources.
- TDS on rent from FY 2025-26: threshold ₹50,000 a month. Individuals and HUFs above ₹1 crore / ₹50 lakh prior-year turnover deduct at 10% on land or building. Those below deduct 2% with no TAN. Firms and companies deduct 10% — [StudyCafe](https://studycafe.in/tds-on-rent-to-be-deducted-if-monthly-rent-payment-exceeds-rs-50000-from-fy-25-26-onwards-373493.html). One calculator page still gives ₹2.4 lakh a year, which looks out of date. The rules sit in section 393 of the 2025 Act from 1 April 2026 — [CalcGuru](https://calcguru.in/?p=7487) (search extract).

### Inferences
Simple rules for a shop:
- **Salary:** date = day paid. Optional "for October". Profit uses the "for" month when given.
- **Electricity:** put the whole bill in one month, the month of the bill. Do not split it. The monthly swing is small and a shopkeeper will not keep a split.
- **Rent:** same "for month". Advance or deposit is not a cost and should not use the Rent heading.
- **Staff advance:** a separate heading that stays out of profit, and is cleared when salary is paid. Showing advances given and still due per person is a later step.
- **Year end:** list lines paid after 31 March that are "for" March so the CA can see them.
- The "for month" view is for the owner's own month profit. It is not a tax method: the CA picks cash or mercantile for the return. The report should say so.
- A shop below the 10 and 20 employee lines has no general PF or ESI duty, subject to state rules. No PF, ESI or TDS logic is needed. A small owner-facing tip at 10 and at 20 staff (or a rent over ₹50,000 tip) is the most that is justified.

### Gaps
- No source was found on salary TDS for a small shop. It is left out of the recommendations, except to tell owners to ask their CA if a staff member's pay is high.
- Whether a shop is covered by ESI under state rules varies. State-wise checks were not done.

## Income tax: presumptive 44AD against books, and what the CA needs

### Takeaway
Under presumptive tax, expenses are not claimed one by one, so the kharcha book does not lower tax. It is still valuable to the owner, and it is what tells them whether 6 to 8% is a fair figure. A shop declaring less than the presumptive rate, or on regular books, needs the heading-wise totals.

### Cited Findings
- 44AD: 8% of turnover, or 6% of digital receipts, or a higher declared amount. Limit ₹2 crore, or ₹3 crore where cash is 5% or less. Section 58 of the 2025 Act keeps these per an article that is partly paywalled — [Taxscan](https://www.taxscan.in/top-stories/section-58-vs-section-44ad-what-changes-for-small-businesses-under-new-income-tax-act-1448084). The app's P&L already shows this, with the same limits — `Ledger/Reports.cs:452-457`, `screens/ProfitLossScreen.tsx:80-83`.
- The enacted section 58 text was not read. The ₹3 crore limit was not confirmed from an official page.
- Those declaring at 6% or 8% need not keep books under 44AA and are free of 44AB audit — [Income Tax Dept FAQ](https://www.incometaxindia.gov.in/w/if-a-person-adopts-the-presumptive-taxation-scheme-of-section-44ad-then-is-he-required-to-maintain-books-of-account-as-per-section-44aa-) (search extract).
- Declaring below the rate with income over the exemption limit means books and audit. Leaving the scheme bars re-entry for five years — [Income Tax Dept](https://wm.incometaxindia.gov.in/w/if-a-person-adopts-the-presumptive-taxation-scheme-but-he-opts-out-from-the-scheme-in-any-of-the-subsequent-five-years-then-what-are-the-consequences-) (search extract).
- Sections 28 to 43C do not apply under 44AD, so salary and rent are not separately deductible and 40A(3) disallowance does not arise — [TaxGuru](https://taxguru.in/?p=719550) (search extract).
- For a shop on regular books, cash expense above ₹10,000 to one person in a day is disallowed under 40A(3) — [TaxGuru](https://taxguru.in/income-tax/disallowance-cash-payment-section-40a3.html). The matching section of the 2025 Act was not checked.
- Earlier repo research: thin grocery margins may lead a CA to compare actual profit with 6 to 8% — `reports/Shopkeeper GST and ITR workflow.md:61`.
- The P&L states it is "A working statement for you and your CA, not an audited account" — `i18n/enMore.ts:342`.

### Inferences
What the CA needs from the app:
- Turnover without GST, with cash and digital receipts (already there).
- Yearly heading totals, including Salary, Rent and Electricity, with each line available.
- Stock bought and supplier bills, opening and closing stock (already in the P&L).
- Taken home total (already there).
- Bill photos on request, and a list of cash lines over ₹10,000.
- Showing "Your real profit ₹X (Y% of turnover) against presumed ₹Z" is the one new comparison a kirana owner would value. It must say the choice has lock-in effects and is the CA's call.
- If the shop's real profit is lower than presumed, the app should not suggest declaring less. It should only say to talk to the CA.

### Gaps
- The ₹2.5 lakh / ₹25 lakh 44AA thresholds, as the older rule, were not confirmed: the official page returned 403. The app should not state them.

## How rival apps handle expenses and profit

### Takeaway
Vyapar is the benchmark: categories marked Direct or Indirect, an optional GST toggle, category reports and a P&L from gross to net. myBillBook offers a similar voucher and P&L. Khatabook is a lighter cash record. Marg is full accounting by ledger group. Grocery Khata's edge is notebook-style entry, and it should keep that while matching the report layout.

### Cited Findings
- **Vyapar:** custom categories set as Direct or Indirect to separate gross margin and net profit; reports by expense, category and item — [Vyapar guide](https://vyaparapp.in/guides/how-to-add-and-manage-expenses-in-vyapar-app).
- **Vyapar P&L:** (Sale − Purchase) − (Closing stock − Opening stock) = gross profit, then plus other income and less expenses gives net profit. The guide also shows Indirect Expenses separately — [Vyapar P&L guide](https://vyaparapp.in/guides/how-to-check-profit-and-loss-report-in-vyapar) (search extract).
- **Vyapar recurring:** that guide does not mention recurring expenses — [Vyapar guide](https://vyaparapp.in/guides/how-to-add-and-manage-expenses-in-vyapar-app).
- **myBillBook:** an expense voucher with a category dropdown, an add-category option and a GST toggle — [myBillBook help](https://knowledge.mybillbook.in/articles/8511360-how-to-create-an-expense-entry-in-mybillbook). Its P&L shows "total revenue, expenses, gross profit, and net profit" by period, and can be shared — [myBillBook help](https://knowledge.mybillbook.in/articles/9707273-comprehensive-financial-reporting-daily-summary-balance-sheet-and-pandl-statement). Whether that P&L breaks out each category was not stated.
- **Khatabook:** Khatabook's Cashbook app is a cash book with sale and expense reports, and its listing looked stale — `research_notes/Other shop types and expense notebook/expense_notebook.md:43`. No Khatabook P&L by category was found. A Khatabook blog explains that indirect expenses go on the P&L debit side and reduce net profit — [Khatabook](https://khatabook.com/blog/difference-between-direct-and-indirect-expenses/).
- **Marg:** ledgers sit under groups, including Direct and Indirect Expenses, and the group decides where a balance appears — [Geekchamp Q&A on Marg](https://geekchamp.com/?p=248206) (search extract, weak source). Marg Books has a GST expense entry guide — [Marg Care](https://care.margcompusoft.com/marg-book/journal/174192/9/how-to-pass-gst-expense-entry-in-marg-books) (not opened).
- **Tally** places expense ledgers under groups such as Indirect Expenses, which the app already uses for Round Off — `Ledger/GstExport.cs:258`.

### Inferences
- Grocery Khata's fixed headings are simpler than custom Direct/Indirect categories and suit a kirana. It does not need the Direct/Indirect choice from users. It can map headings to Tally groups behind the scenes.
- Most rivals show a P&L with expenses. A visible heading list in the monthly report is table stakes, not a differentiator.
- A differentiator could be the plain "what you really earned" statement, the missing-entry nudge, and voice or notebook input.

### Gaps
- None of the apps were tested hands-on. Default category lists for Vyapar and myBillBook were not found. Marg evidence is thin.

## Recommended report changes, in priority order

### Takeaway
First make the existing numbers trustworthy, then put one clear statement in the month report and year P&L, then build the CA and GST export. Skip payroll, TDS and bill-splitting.

### Cited Findings
Priority 1: correct the numbers.
1. **One meaning of kharcha.** Split the Kharcha month headline into Running expenses (same as the report), Stock paid, Refunds and Taken home — `Ledger/Expenses.cs:136-152`, `screens/KharchaMonth.tsx:78`, `:49`, `:153`.
2. **Composition and unregistered profit.** Check `BillOfSupply` in `Ledger/Reports.cs:259-261`, `:367-368`, `:566-570`. Include GST in cost where no credit is possible — `Ledger/Suppliers.cs:240-241`. Add tests first.
3. **New headings that stay out of profit:** GST/tax paid, Loan repayment, Equipment bought, Bank deposit or transfer, Staff advance. Composition tax needs to count as a cost, so handle it as a separate case. Extend `ExpenseCategory` and the word list — `Ledger/Expenses.cs:12-26`, `:257-268`.
4. **Helper access.** Make `/expenses/month` owner-only, or give helpers totals without Salary and Home — `Ledger/Expenses.cs:94-96`. Owner to confirm.

Priority 2: the monthly statement. Use `spent` from `Ledger/Reports.cs:301-306`, add `ExpensesByHeading`, sales without GST and cost of goods to `MonthReport`, and show this order (figures are illustrative):

| Line | ₹ |
|---|---|
| Sales with GST | 3,15,000 |
| Less GST in sales | 15,000 |
| **Sales** | **3,00,000** |
| Cost of goods sold | 2,40,000 |
| Returns and stock lost | 3,000 |
| **Gross profit** | **57,000** |
| Salary | 15,000 |
| Rent | 10,000 |
| Electricity | 3,500 |
| Other headings, one line each | 4,500 |
| **Total running expenses** | **33,000** |
| Machine wear, where used | 0 |
| **Net profit** | **24,000** |
| Not in profit: stock paid for, taken home, loans, tax | shown below |

5. Show the same statement on the screen, in `month.csv`, the P&L and `pnl.csv` — `Ledger/Reports.cs:424`, `:595-597`, `screens/ReportsScreen.tsx:78-83`, `screens/ProfitLossScreen.tsx:63`. Each heading links to its lines.
6. Always show net profit, even with no expenses, with "no kharcha written yet" — `screens/ReportsScreen.tsx:78`.
7. Place the cost-coverage warning next to net profit — `screens/ReportsScreen.tsx:76`. Say "Costs missing on X% of sales: profit may be higher."
8. Take wear off monthly too, or label the month as "before machine wear" — `Ledger/Reports.cs:91`.
9. Compare each heading with last month. The data is already partly fetched — `Ledger/Expenses.cs:144-147`.

Priority 3: complete and honest months.
10. **Missing-entry nudge:** "No rent or salary written for October" based on prior months. This is the cheapest accuracy gain of all.
11. **"For month"** on Salary, Rent and Electricity. Cash book keeps the paid date.
12. **Repeat last month:** one tap to add rent and salary. Vyapar's guide does not mention recurring expenses, so this may be a small edge.

Priority 4: CA and GST.
13. Year heading schedule and an all-lines expense CSV for the CA, owner-only, on Basic and up.
14. Expenses in the Tally zip as Payment vouchers, with ledgers under Indirect Expenses and drawings to Capital. Add to `LedgerDefaults` — `Ledger/GstExport.cs:55-59`. Ship purchases with it, since they are also missing. Gold only.
15. Real profit against presumed 44AD on the P&L, with the CA note.
16. Optional GST bill fields for regular-scheme shops only, net-of-GST expense where credit is expected, and a "GST on bills" list for the CA.
17. A Bank mode, and a soft note on cash lines above ₹10,000 for shops not on 44AD.

Do not build: payroll, salary slips, PF/ESI/TDS calculations, splitting bills across months, or user-defined Direct/Indirect categories.

### Inferences
- Items 1, 4, 5 and 6 are small changes with the highest trust value. Item 2 needs care, because it changes figures shops have already seen, so it should come with a note to users.
- The order puts "the owner's question answered on one page" ahead of Tally, because the owner asked to see it.

### Gaps
- Effort estimates were not made.
- No shop owner or CA was interviewed on the proposed layout. A CA should review items 2, 3 and 14 before build.
- How composition tax should be entered (a heading or a calculated line) needs a CA's view.
