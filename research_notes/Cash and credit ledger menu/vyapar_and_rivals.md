# Vyapar vs myBillBook vs Khatabook: menu, cash ledger and party ledger

Note: I used about 12 search and fetch calls. Official help pages give menu names and short purposes, but few screen-level details (columns, colours, exact labels). Anything not backed by a source is listed under Gaps.

## 1. Vyapar's side menu and what each item does (incl. Cash & Bank)

### Takeaway
Vyapar's menu is a full accounting tree: Parties, Items, Sale (6+ sub-items), Purchase (4), Expense, Cash & Bank (Bank Accounts, Cash in hand, Cheques, Loan Accounts), My Online Store, Settings and Reports. Cash & Bank keeps a separate automated ledger for each bank account and one for the cash drawer.

### Cited Findings
- Parties: shows what you owe each party and what each party owes you — [Vyapar blog: app features](https://vyaparapp.in/blog/vyapar-app-features/)
- Items: inventory list with add/import, stock quantity and sale price — [Vyapar blog](https://vyaparapp.in/blog/vyapar-app-features/)
- Sale: Sale Invoices; Payment-In (record money received from parties); Sale Return (returned goods, issue credit note); Estimate/Quotation; Delivery Challan — [Vyapar blog](https://vyaparapp.in/blog/vyapar-app-features/)
- Purchase: Purchase Bills; Payment-Out (record money paid to suppliers); Purchase Return (creates debit note); Purchase Order (track open/closed orders) — [Vyapar blog](https://vyaparapp.in/blog/vyapar-app-features/)
- Expense: record and categorise expenses to get real profit — [Vyapar blog](https://vyaparapp.in/blog/vyapar-app-features/)
- Cash & Bank: Bank Account (bank and wallet transactions); Cash in hand (cash sales by date, plus cash deposits and withdrawals); Cheques (cheques received as payment, showing which are still open); Loan Accounts (loan transactions and EMIs) — [Vyapar blog](https://vyaparapp.in/blog/vyapar-app-features/); [Vyapar feature list](https://vyaparapp.in/blog/vyapar-app-complete-feature-list-all-about-your-favorite-billing-software/)
- Separate automated ledgers for each bank account and for the physical cash drawer; bank and cash balances should be set up first — [Vyapar guide: automated bookkeeping](https://vyaparapp.in/guides/how-does-automated-bookkeeping-work-in-vyapar)
- Cash-to-bank, bank-to-cash and bank-to-bank transfers are supported — [Vyapar feature list](https://vyaparapp.in/blog/vyapar-app-complete-feature-list-all-about-your-favorite-billing-software/)
- Cash adjustment for reconciliation: when counted cash doesn't match the book, the surplus or shortage is logged under adjustment types like "extra"/"less", with a remark per adjustment — [Vyapar petty cash page](https://vyaparapp.in/free/small-business-accounting-software/petty-cash)
- Journal entries are available only after turning on the accounting module and "Allow Journal entries" in Settings — [Vyapar guide: journal entries](https://api1.vyaparapp.in/guides/how-to-add-journal-entries-in-vyapar)
- My Online Store: publish items with price and image, share a catalogue link, take orders and convert them into sales — [Vyapar blog](https://vyaparapp.in/blog/vyapar-app-features/)
- Sync: multi-device sync with user-level access — [Vyapar blog](https://vyaparapp.in/blog/vyapar-app-features/)
- Settings groups: General (language, passcode, multi-firm, backup), Transaction, Invoice Print, Taxes & GST, User Management, Transaction SMS / Payment Reminder, Party and Item — [Vyapar blog](https://vyaparapp.in/blog/vyapar-app-features/)
- Reports: Transaction (sale, purchase, day book, cash flow, P&L, balance sheet), Party, GST (GSTR-1/2/3B/9), Item/Stock, Business Status (incl. bank statement), Expense, Order, Other Income, Loan statement — [Vyapar blog](https://vyaparapp.in/blog/vyapar-app-features/)

### Inferences
- About 25 entry points before Reports. Many are useful only to GST or wholesale users (challans, purchase orders, debit notes), which is a lot for a kirana owner.
- "Cash in hand" sits as a sibling of bank and cheque accounts, so cash is treated like just another account rather than the main daily book.

### Gaps
- No official source found for Sale Order, Mobile POS or Business Dashboard menu items, or for the exact screen path of "Adjust Cash" (add/reduce cash). Version differences are likely.

## 2. How Vyapar shows the cash-in-hand ledger and party statements

### Takeaway
Vyapar offers a Party Statement report (all transactions with one party), an All Parties report (each party's receivable or payable on a date) and an aging report. All of these export to Excel or print. I could not confirm exact running-balance columns or the "You'll Get / You'll Give" wording from official pages.

### Cited Findings
- Party Statement: every transaction with one customer or supplier — [Vyapar feature list](https://vyaparapp.in/blog/vyapar-app-complete-feature-list-all-about-your-favorite-billing-software/)
- All Parties Report: each party's dues (payable/receivable) on any chosen date; there are also Party-wise P&L and Party Report by Items — [Vyapar feature list](https://vyaparapp.in/blog/vyapar-app-complete-feature-list-all-about-your-favorite-billing-software/)
- Sale Aging report: party name, total pending amount and days-overdue buckets; reports export to Excel or print — [Vyapar guide: transaction reports](https://vyaparapp.in/guides/how-to-check-transaction-reports-in-vyapar-app)
- Cash in hand lists cash transactions by date — [Vyapar blog](https://vyaparapp.in/blog/vyapar-app-features/)

### Gaps
- Not confirmed: the column layout of the cash-in-hand screen, the running-balance display, the date filters, WhatsApp sharing of party statements, and the "You'll Get / You'll Give" labels on Vyapar's Parties list. These would need screenshots or YouTube walkthroughs, which I did not reach.

## 3. myBillBook and Khatabook menus and credit ledgers; which is simplest

### Takeaway
myBillBook mirrors Vyapar: Parties, Items, Payment In/Out and a Cash & Bank page, with a per-party "Ledger (Statement)" tab shared as a PDF. Khatabook is a single-purpose credit ledger: one entry per customer, each line marked "You Gave" or "You Got", plus a separate cashbook. Khatabook's model is the simplest for a first-time kirana owner.

### Cited Findings
- myBillBook party balance means the outstanding amount to collect from or pay to a party; Parties sits in the navigation bar — [myBillBook FAQs](https://mybillbook.in/s/faqs/)
- myBillBook statement: Parties → select party → Ledger (Statement) tab; includes payments, credits and outstanding balance; fixed format; Download PDF or share by SMS/WhatsApp, on mobile too — [myBillBook KB: party statements](https://knowledge.mybillbook.in/articles/1989927-how-to-view-and-share-party-statements-on-mybillbook)
- myBillBook records Payment In and Payment Out in cash, UPI, cheque or bank transfer; payment history appears in the Party Ledger — [myBillBook KB: payments](https://knowledge.mybillbook.in/articles/5969819-how-to-record-payments-on-mybillbook-payment-in-and-payment)
- myBillBook Cash & Bank: add multiple bank accounts (current, personal, loan); Transfer Money between accounts; deactivate accounts; up to 15 accounts depending on plan — [myBillBook KB: multiple banks](https://knowledge.mybillbook.in/articles/7502888-how-to-add-multiple-bank-accounts-in-mybillbook); [myBillBook help](https://mybillbook.featurebase.app/en/help/articles/5688220-how-to-manage-your-cash-and-bank-transactions-across-multiple)
- myBillBook can print the party balance on invoices — [myBillBook KB](https://knowledge.mybillbook.in/articles/6706446-how-to-display-party-balance-on-invoices)
- myBillBook SharedLedger: two myBillBook businesses with matching phone numbers see a linked, read-only ledger — [myBillBook KB: SharedLedger](https://knowledge.mybillbook.in/articles/6516909-how-to-use-the-sharedledger-portal-on-mybillbook)
- Khatabook entry flow: enter the amount, then choose "You Gave" or "You Got" — [Khatabook blog: features](https://khatabook.com/blog/khatabook-app-features)
- Meaning: "You Got" means the customer paid you; "You Gave" means you gave credit or money (e.g. goods on udhaar, a refund, an advance) — [Swipe community](https://community.getswipe.in/t/difference-between-you-gave-you-got/3258) (third-party)
- A third-party redesign write-up describes green for get/money-in and red for give/money-out, and says colour use had been inconsistent before — [Notion: Khatabook redesign](https://app.notion.com/p/Khatabook-App-Redesign-a1a010ff4f878248b10381340c5741d0) (unofficial)
- Khatabook: a running balance per customer ledger, payment reminders and a cashbook for expenses — [Khatabook App Store](https://apps.apple.com/us/app/id6633420817); [Guideflow demo](https://www.guideflow.com/demo-showcase/khatabook)
- Khatabook reports are basic (credit and customer-wise balance reports); free reminders are praised — [Techjockey](https://techjockey.com/detail/khatabook)

### Inferences
- Simplicity ranking for a first-time kirana owner: Khatabook (two verbs, one list) > myBillBook ≈ Vyapar (billing and GST trees). Vyapar and myBillBook are built around documents (invoice, payment-in), while Khatabook is built around people and their balance.

### Gaps
- No official source for myBillBook's dashboard "To Collect / To Pay" labels, its full side-menu order, or whether it has a cash-in-hand ledger screen.

## 4. User reviews and complaints about these menus

### Takeaway
I found no sourced 2024–2026 reviews specifically complaining that Vyapar has too many menu items or that terms like Payment-In/Out or Debit/Credit Note are confusing. On G2 and Capterra, reviewers mostly praise its ease of use and complain about missing features, sync or data problems, and WhatsApp bills.

### Cited Findings
- G2: "very easy to use", usable by non-tech people; reviewers want more customisation and online ordering — [G2 Vyapar reviews](https://g2.com/products/vyapar/reviews?page=2)
- 2025 Capterra: easy to use, attractive dashboard; complaints include WhatsApp invoices sent as blank files and lost or mismatched data — [Capterra Vyapar reviews](https://www.capterra.com/p/180579/Vyapar/reviews/)
- Khatabook users praise the free payment reminders — [Techjockey](https://techjockey.com/detail/khatabook)

### Inferences
- The need for a third-party explainer of You Gave/You Got ([Swipe community](https://community.getswipe.in/t/difference-between-you-gave-you-got/3258)) and the colour inconsistency noted in the redesign write-up suggest that direction labels confuse users even in the simplest app.

### Gaps
- Play Store review text was not reachable. YouTube tutorials and Reddit threads were not reviewed. Any claim about confusing jargon is unverified.
