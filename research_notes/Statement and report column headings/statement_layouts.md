# Party statement (ledger statement) layouts for Indian small shops

Research date: 8 Nov 2026. About 19 searches and fetches. Vendor help pages describe how to open and share statements, but they rarely list the actual column headings. Many column details below come from secondary or third-party sources, and they are marked as such. No code was changed.

## 1. How do Tally, Vyapar, myBillBook, Khatabook, Marg and Busy lay out a party statement?

### Takeaway
The accounting-grade tools (Tally, Marg, Busy) and Tally's own guidance all use separate **Debit** and **Credit** columns. Each has a running **Balance** marked **Dr/Cr**, an **Opening Balance** row at the top, and an **Opening / Current Total / Closing Balance** block at the bottom. No source showed a single signed-amount column with minus signs as the convention for a party statement.

### Cited Findings
- Tally Solutions' guide to a statement of account lists these columns: **Date, Reference (invoice or receipt number), Description, Debit, Credit, Running balance**. It puts the opening balance as the first figure in the balance column, then a closing balance, a total amount due with a totals row, and an optional ageing summary. — [Tally Solutions: How to format a statement of account](https://tallysolutions.com/accounting/how-can-i-format-a-statement-of-account-in-excel-or-another-tool-for-my-business/)
- TallyPrime's Ledger Vouchers report "shows the Opening Balance, Current Total and Closing Balance for the selected ledger." The running balance is optional (F12 Configure > Show Running Balance = Yes). — [TallyHelp search results / Ledger Vouchers](https://help.tallysolutions.com/ledger-vouchers/)
- Tally's ledger-voucher style reports show **Date, Particulars, Vch Type, Vch No.** and the transaction value (verification variant). Ctrl+B filters "Credit Entries Only (e.g. Sales or Receipts)" or "Debit Entries Only (e.g. Purchases or Payments)". — [TallyHelp Ledger Vouchers](https://help.tallysolutions.com/ledger-vouchers/); [TallyHelp Verification of Vouchers](https://help.tallysolutions.com/verification-of-vouchers-tally/)
- A Tally tutorial shows a ledger closing balance written as "₹20,000 (Dr)", with a Dr/Cr suffix and no minus sign. — [learnwithrk: Statement of Accounts](https://learnwithrk.github.io/accounting-software/statement-of-accounts.html)
- Tally's data-import convention uses a negative number internally to mean a Debit balance, so signs are a storage detail. Reports show Dr/Cr. — [TallyHelp: map nett amount values](https://help.tallysolutions.com/map-nett-amount-values/)
- Marg: a "Party Ledger Customer" report export (on Scribd, Marg-style, origin not confirmed) has these columns: **Date (Miti), Particulars, Debit, Credit, Balance, Dr/Cr**. Each row's balance carries "Dr." or "Cr.", and the period totals show the net balance. — [Scribd sample party ledger](https://www.scribd.com/document/918282437/P-R-1). Marg's own help confirms that debit balances go in a Debit column and credit balances in a Credit column (trial balance) and covers printing party ledgers. — [Marg Care](https://care.margcompusoft.com/Question.aspx/170920/9/trai); [Marg Care: generate particular ledger](https://care.margcompusoft.com/margerp/all-ledgers/1906/1/How-to-generate-particular-ledger)
- Busy: the party statement is Display > Account Books > **Account Ledger** (Alt+L). It supports Custom Columns, and an FAQ covers ledgers that show both debit and credit balances. — [Busy FAQs, Account Books](https://busy.in/faqs/accounting-reports/account-books/8/)
- myBillBook: the party page has a **"Ledger (Statement)"** tab. It "includes all transactions, including payments, credits, and outstanding balances", can't be customised, and is shared as a PDF via SMS or WhatsApp. The help page does not list column headings. — [myBillBook: View and share party statements](https://knowledge.mybillbook.in/articles/1989927-how-to-view-and-share-party-statements-on-mybillbook). Party opening balance is entered with a balance type ("you owe" vs "owed to you"). — [myBillBook: opening balance](https://knowledge.mybillbook.in/articles/3220409-how-to-add-opening-balance-details-of-a-party)
- Vyapar: has a "Party Statement" report (all transactions with one customer or supplier). Official pages found do not list its columns. — [Vyapar features](https://vyaparapp.in/blog/vyapar-app-complete-feature-list-all-about-your-favorite-billing-software/)
- Khatabook: the customer report is a PDF that you can print or email. It lists all transactions "with the net balance". — [Khatabook blog: app features](https://khatabook.com/blog/khatabook-app-features)
- Hisaabo, a smaller Indian app with public docs, uses the columns **Date, Document (no.), Type (Opening Balance / Invoice / Payment), Debit, Credit, Balance**. The opening balance is always the first row, even when a date filter is applied. — [Hisaabo docs: Party Ledger](https://hisaabo-docs.pages.dev/parties/party-ledger/)

### Inferences
- The accountant's convention in India is a two-column Debit/Credit layout with a running balance marked Dr/Cr. Grocery Khata's single signed "Amount" column with minus signs departs from what CAs see in Tally/Marg/Busy. That likely explains why the owner found it unclear.
- Voucher type and number (Sale / Payment In / Purchase / Payment Out + bill no.) are standard in the "Particulars / Vch Type / Vch No" area. Merging them into one "Details" cell is acceptable for phones as long as the type and number both appear.

### Gaps
- I found no official screenshot or help text listing the exact column headings of the Vyapar Party Statement, myBillBook Ledger PDF, Khatabook PDF or Busy Account Ledger print. From memory, not verified this session: Vyapar's party statement shows Date, Txn Type, Ref No, Total, Received/Paid, Txn Balance and Receivable/Payable Balance columns. Check this in the app before relying on it.
- The Marg sample on Scribd is not confirmed as Marg output.

## 2. Which side are bills and payments on for suppliers and customers? How do khata apps word it?

### Takeaway
**Customer (debtor):** sale bills are **Debit**, payments received are **Credit**, and a balance the customer owes is **Dr** ("lena hai"). **Supplier (creditor):** purchase bills are **Credit**, payments you make are **Debit**, and a balance you owe is **Cr** ("dena hai"). Khata apps avoid Dr/Cr and use "You Gave / You Got" (Khatabook) or Udhar/Jama (others).

### Cited Findings
- Customers: "Debit means the customer owes you… Sale invoices are debits. Payments received… are credits." Suppliers: "Purchase invoices are credits. Payments you make… are debits, which reduce what you owe." — [Hisaabo docs: Party Ledger](https://hisaabo-docs.pages.dev/parties/party-ledger/)
- Tally's own filter examples pair "Credit Entries (e.g. Sales or Receipts)" and "Debit Entries (e.g. Purchases or Payments)". These are from the perspective of the ledger being viewed, so in a customer ledger a receipt is a credit and in a supplier ledger a payment is a debit. — [TallyHelp Ledger Vouchers](https://help.tallysolutions.com/ledger-vouchers/)
- Tally separates "Receivables" (sundry debtors' bill-wise balance) from "Payables" (sundry creditors). — [TallyHelp: Statements of Accounts](https://help.tallysolutions.com/article/te9rel51/Reports/Display_Registers_Ledgers/Statements_of_Accounts.htm)
- Khatabook's entry buttons are **"You Gave"** (red, money going out or credit given) and **"You Got"** (green, money coming in). The app keeps a running balance per customer. — [Khatabook: cash register](https://khatabook.com/blog/cash-register-by-khatabook); [Khatabook: features](https://khatabook.com/blog/khatabook-app-features)
- Udaari Ledger uses colour-coded "Udhar (red) / Jama (green)" balance badges. — [Google Play: Udaari Ledger](https://play.google.com/store/apps/details?id=g.p.cbb)
- OkCredit describes "credit and payment entries, a running balance" per customer and defines *hisaab* as "a single customer's net balance — how much is owed, and to whom." — [OkCredit: Bahi Khata app](https://okcredit.in/bahi-khata-app)

### Inferences
- Owners think "who owes whom", not debit/credit. A statement should print the closing balance as words plus an amount, for example "Balance: ₹4,250 to receive (लेना है)" or "₹4,250 to pay (देना है)". For CAs it can also show Dr/Cr (Dr = to receive from customer, Cr = to pay supplier).
- Showing "Dr/Cr" next to each running balance removes the need for minus signs entirely.

### Gaps
- I could not find an authoritative source for Khatabook's exact balance wording (believed to be "You will get" / "You will give" in English). I also found no source for the specific Hindi strings "लेने हैं / देने हैं" in a named app. These are common shop-register phrases, but they are unverified this session.

## 3. What must a statement show to be useful to send to the other party?

### Takeaway
The header should carry the shop name, address and GSTIN, the party name, address and ledger reference (party GSTIN for B2B), the statement date and the period covered. The body should start with an opening balance brought forward and end with a closing balance or total due. Payment instructions are optional.

### Cited Findings
- Tally's recommended header: "Seller's name, address, and GSTIN", "Customer's name, address, and ledger reference", "Statement date, period covered, and opening balance brought forward". Footer: closing balance, total amount due, ageing summary, plus optional bank or payment details. — [Tally Solutions: statement of account format](https://tallysolutions.com/accounting/how-can-i-format-a-statement-of-account-in-excel-or-another-tool-for-my-business/)
- myBillBook and Khatabook share statements as PDF over WhatsApp, SMS or email. Khatabook says the report is useful to share with customers and for audit and tax purposes. — [myBillBook](https://knowledge.mybillbook.in/articles/1989927-how-to-view-and-share-party-statements-on-mybillbook); [Khatabook](https://khatabook.com/blog/khatabook-app-features)
- OkCredit's WhatsApp reminders "carry a UPI link". — [OkCredit](https://okcredit.in/khatabook-alternative)
- The opening balance row should stay at the top when a date filter is applied. — [Hisaabo docs](https://hisaabo-docs.pages.dev/parties/party-ledger/)

### Inferences
- Party GSTIN matters mainly for supplier and B2B customer statements used in reconciliation. It can be omitted when blank.
- A "Generated on <date time>" line and the period ("1 Apr 2026 to 8 Nov 2026") prevent confusion when an old PDF is forwarded.
- For customers, adding a UPI QR or ID in the footer matches what khata apps do with reminders.

### Gaps
- I found no source that sets a legal requirement for statement contents. GST rules cover invoices, not statements. The header list above is best practice from Tally.

## 4. Phone-width and 58 mm / 80 mm printing

### Takeaway
I found no vendor documentation on how khata apps fit a statement onto 58 mm or 80 mm rolls. A 58 mm roll prints about 48 mm wide at 203 dpi, roughly 32 characters in the standard font. 80 mm gives about 48 characters.

### Cited Findings
- 58 mm printers give a 48 mm print width at 203 dpi. — [Flipkart printer listing](https://www.flipkart.com/quepil-qpt588-thermal-receipt-printer/p/itmc54fecb65225a)
- Billing apps such as MoMo Bills support 58 mm and 80 mm Bluetooth/USB printers. — [AppFollow: MoMo Bills](https://appfollow.io/android/bluetooth-thermal-printer-invoice-maker-100k-users/com.momobills.btprinter?country=ng)
- myBillBook's statement layout is fixed and shared as a PDF, which suggests A4/PDF is the main format rather than thermal. — [myBillBook](https://knowledge.mybillbook.in/articles/1989927-how-to-view-and-share-party-statements-on-mybillbook)

### Inferences
- Five columns (Date, Details, Debit, Credit, Balance) do not fit in 32 characters. A practical pattern is a two-line row per entry: line 1 is the date and details (for example "08/11 Bill #123"), and line 2 has the right-aligned amount in its Debit or Credit position plus the balance with Dr/Cr. Another option is three columns: Date | Details | Amount (with a "Dr"/"Cr" or "+"/"−" marker) and the balance on a second line.
- On 80 mm (about 48 characters), four columns fit if the date is short (dd/mm), the amounts drop paise, and the headings are short, such as "Dr", "Cr", "Bal".
- On phone screens, a card per entry (details on the left, amount coloured red for "gave" and green for "got", running balance underneath) mirrors Khatabook's red/green convention.

### Gaps
- I found no source showing actual thermal statement printouts from Vyapar, myBillBook, Khatabook or Marg.

## 5. Recommended layout (synthesis)

### Takeaway
Use two amount columns with words the owner understands and Dr/Cr in brackets for the CA. Print an Opening Balance row, a Totals row and a Closing Balance line stating who owes whom. Drop minus signs.

### Cited Findings
- The pattern is based on Tally's recommended columns (Date, Ref, Description, Debit, Credit, Running balance, plus opening, closing and totals) — [Tally Solutions](https://tallysolutions.com/accounting/how-can-i-format-a-statement-of-account-in-excel-or-another-tool-for-my-business/). The Dr/Cr suffix comes from Tally/Marg — [learnwithrk](https://learnwithrk.github.io/accounting-software/statement-of-accounts.html), [Scribd Marg-style sample](https://www.scribd.com/document/918282437/P-R-1). The plain-language "gave/got" framing comes from Khatabook — [Khatabook](https://khatabook.com/blog/khatabook-app-features).

### Inferences (recommendation; Hindi wording is my proposal, not sourced)

**Header (both statements):** shop name, address, phone, GSTIN · "Customer Statement / ग्राहक खाता विवरण" or "Supplier Statement / सप्लायर खाता विवरण" · party name, phone, GSTIN (if any) · Period: from–to · Generated on: date and time.

**Customer statement (debtor):**

| Date / तारीख | Details / विवरण (type + bill no.) | Bill / Udhaar — उधार (Dr) | Received / जमा (Cr) | Balance / बाकी |
|---|---|---|---|---|
| 01/04 | Opening balance / पिछला बाकी | | | 1,200 Dr |
| 05/04 | Sale Bill #45 | 850 | | 2,050 Dr |
| 10/04 | Payment received (UPI) | | 1,000 | 1,050 Dr |
| | **Total / कुल** | 850 | 1,000 | |

Closing line: **"Balance to receive / लेना है: ₹1,050 (Dr)"**. If it is in credit: "Advance with us / अग्रिम जमा: ₹X (Cr)".

**Supplier statement (creditor):**

| Date / तारीख | Details / विवरण (type + bill no.) | Paid / दिया (Dr) | Purchase Bill / खरीद (Cr) | Balance / बाकी |
|---|---|---|---|---|
| 01/04 | Opening balance / पिछला बाकी | | | 5,000 Cr |
| 03/04 | Purchase Bill #S-88 | | 3,200 | 8,200 Cr |
| 07/04 | Payment made (Cash) | 4,000 | | 4,200 Cr |
| | **Total / कुल** | 4,000 | 3,200 | |

Closing line: **"Balance to pay / देना है: ₹4,200 (Cr)"**. If it is debit: "Advance paid / अग्रिम दिया: ₹X (Dr)". Returns and debit notes go in the Paid/Dr column.

- Keep the column order Debit then Credit (Tally order) on both statements, so CAs read them the same way. Only the friendly labels change per party type.
- Show all amounts as positive numbers. The column and the Dr/Cr suffix carry the direction.
- Narrow phone or 58 mm layout: the row is "Date · Details" on line 1. Line 2 shows the amount right-aligned with "Udhaar/Bill" or "Jama/Paid" as a short tag, then "Bal 1,050 Dr". Opening, totals and closing lines stay the same.

### Gaps
- The Hindi headings above are proposed, not taken from a named app. Ask a Hindi-speaking shop owner or CA to confirm them (for example "बाकी" vs "शेष", "जमा" vs "प्राप्त").
