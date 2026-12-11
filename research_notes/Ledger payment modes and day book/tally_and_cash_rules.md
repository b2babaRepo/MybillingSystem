# Tally / Indian accounting practice: ledgers, payment modes, cash rules (researched 2026-11-09)

Note: this was a quick pass of about 8 tool calls. Statements marked [practice, unsourced] are standard Indian or Tally bookkeeping convention that I did not verify against a page this session.

## 1. Ledger structure and formulas (Tally / double entry)

### Takeaway
In Tally, Receipt, Payment and Contra vouchers move money. Every receipt goes to either a Cash or a Bank ledger, and a credit sale goes to a party ledger. Reports like the Day Book and Cash/Bank Book are views over those vouchers, not separate data.

### Cited Findings
- TallyPrime records money coming in with a Receipt voucher. For a cheque or bank receipt you pick the Bank ledger as the Account. Bill-wise referencing (matching a receipt to a sale) has to be turned on with F11 > Enable Bill-wise Entry. — [Tally help: Cheque payments](https://help.tallysolutions.com/banking-cheque-printing-tally/); [Banking in TallyPrime](https://tallysolutions.com/tally/banking-in-tallyprime)
- Post-dated cheques: pressing Ctrl+T in a Payment, Receipt or Contra voucher marks it post-dated. It only hits the books on the cheque date, and the Post-Dated Summary report tracks these entries. — [Tally PDC management](https://help.tallysolutions.com/tally-prime/banking-utilities/post-dated-cheque-managment-tally); [Reports with post-dated transactions](https://help.tallysolutions.com/docs/te9rel53/Banking/Reports_with_Post-dated_Transactions.htm)
- Tally has bank reconciliation, where the bank's clearing date is entered against each voucher. — [Tally banking FAQ](https://help.tallysolutions.com/faq-banking-tally/)
- [practice, unsourced] These are Tally's standard predefined groups: Cash-in-Hand, Bank Accounts, Sundry Debtors (customers), Sundry Creditors (suppliers), Sales Accounts and Purchase Accounts.
- [practice, unsourced] Contra vouchers cover cash/bank movements only, such as depositing cash into the bank or withdrawing it.
- [practice, unsourced] The running balance formula is: opening balance + Dr − Cr. For assets and debtors the result is shown as Dr if positive and Cr if negative. Closing balance = opening + total Dr − total Cr for the period.
- [practice, unsourced] How each kind of sale is entered:
  - Cash sale: Dr Cash, Cr Sales.
  - Credit sale: Dr Party (Sundry Debtor), Cr Sales. A later receipt is Dr Cash/Bank, Cr Party.
  - UPI sale: Dr the Bank ledger linked to the UPI account, Cr Sales (or Cr Party).
- [practice, unsourced] A Cash Book is just the Cash ledger shown in vouchers order, and a Bank Book is the same for a Bank ledger. The Day Book lists every voucher for a date.

### Inferences
- Many accountants record UPI straight into the bank ledger because settlement is usually T+0 or T+1. A clearing ledger called "UPI collections" (Dr on the sale, Cr when settled) is optional. It is only worth having when a gateway or aggregator settles net of MDR or in batches.
- In the app, a payment mode should map to a money account: Cash maps to Cash-in-Hand, and UPI, card and bank transfer map to Bank or a clearing account. A cheque should sit as "pending" until it clears.

### Gaps
- I found no official Tally article on recording UPI specifically, or on entering a cheque bounce. My understanding of practice, not verified, is that you pass a reversing Payment voucher (Dr Party, Cr Bank) and book the bank's bounce charges to Bank Charges or recover them from the party.

## 2. How billing apps record bills by payment mode

### Takeaway
Indian billing apps put a payment mode on each sale or payment-in. They allow split payments, and the Day Book shows the mode of each entry. Cheque status (pending, cleared, bounced) is common, but I could not confirm it for Vyapar or myBillBook.

### Cited Findings
- Vyapar's Daybook is a chronological list of every entry, showing the transaction type and payment mode. It can be filtered by date, firm or godown. — [Vyapar transaction reports guide](https://vyaparapp.in/guides/how-to-check-transaction-reports-in-vyapar-app)
- Vyapar offers cash, UPI, card and bank transfer as payment modes and lets you split one payment across several modes. — [Vyapar payment integrations](https://vyaparapp.in/use-cases/payment-integrations)
- On a sale bill, Vyapar lets you choose a linked PhonePe QR as the payment type. The bill shows as "unlinked" until it is matched to the actual PhonePe payment. — [Vyapar PhonePe SQR guide](https://vyaparapp.in/guides/how-to-add-and-link-phonepe-sqr-in-vyapar-app)
- Vyapar reports show paid, unpaid and partially paid status, and its Sale Aging report shows how many days a bill is overdue. — [Vyapar transaction reports](https://vyaparapp.in/use-cases/transaction-reports)
- myBillBook vouchers (Sales Invoice, Payment In) offer these modes: Cash, UPI, Card, Net Banking, Bank Transfer, Cheque. — [myBillBook KB](https://knowledge.mybillbook.in/articles/7055186-enhanced-payment-mode-options-in-vouchers-for-mybillbook-users)
- Zoho Books handles a bounced cheque like this:
  1. Delete the payment that was recorded, so the invoice goes back to Overdue.
  2. Alternatively, route the amount through a "Dishonored Payments" account set up as an Other Current Liability.
  — [Zoho Books KB](https://www.zoho.com/books/kb/banking/bounced-check.html)
- Typical cheque reports in other software use the statuses Pending, Cleared, Bounced and Cancelled. — [Batuly cheque report](https://batuly-docs.pages.dev/reports/cheque-reports)

### Inferences
- A good design records a split payment as one bill plus several payment lines, each with its own mode and reference (UPI ref, or cheque number, bank and date).
- A cheque that has not cleared should not count as collected cash.
- On a bounce, reopen the bill and optionally add a bounce charge.

### Gaps
- I did not verify whether Vyapar or myBillBook have a cheque-status report or a payment-mode-wise sales report. Khatabook, Marg and Zoho's payment-mode reports were not checked.

## 3. Indian cash rules and the new Income-tax Act 2025

### Takeaway
The cash limits carry over into the Income-tax Act 2025, which applies from 1 April 2026 (FY 2026-27), under new section numbers. For a shop, the key rules are:
- Do not take ₹2 lakh or more in cash from one person.
- Do not pay a business expense of more than ₹10,000 in cash to one person in a day.
- Keep cash receipts at or below 5% of total receipts if you want the higher 44AD turnover limit.

### Cited Findings
- The Act received assent on 21 Aug 2025 and takes effect from 1 Apr 2026. Mapping of old to new sections:

  | 1961 Act | 2025 Act | Subject |
  |---|---|---|
  | 269SS | 185 | Taking loans/deposits |
  | 269ST | 186 | Cash receipt of ₹2 lakh or more |
  | 269T | 188 | Repaying loans/deposits |
  | 271DA | 451 | Penalty for breaching the 269ST rule |

  The source cautions that the new sections are not always identical to the old ones. — [TaxClue mapping](https://www.taxclue.in/blog/section-269ss-269st-income-tax-act-2025-mapping/)
- CONFLICT: one source says 269ST becomes section 221, not 186. — [incorpx](https://www.incorpx.io/blog/cash-transaction-limits-small-business-2026). Most sources say 186, so treat 186 as likely but unverified against the Act text.
- 40A(3) is said to map to section 34(3) of the 2025 Act, but only one source says so. Treat this as UNVERIFIED. — [incorpx](https://www.incorpx.io/blog/cash-transaction-limits-small-business-2026)
- 269ST covers cash receipts of ₹2 lakh or more from one person in a day, in one transaction, or for one event/occasion. The penalty equals the amount received. — [Income Tax Dept 269ST page](https://www.incometaxindia.gov.in/w/section-269st-8) (the page itself returned only a header); [TaxGarden](https://taxgarden.in/blog/cash-transaction-limits-269ss-269t-269st-penalty-india)
- 44AD presumptive scheme:
  - Profit is taken as 6% of digital receipts (bank, UPI, card) and 8% of cash receipts.
  - The turnover limit is ₹3 crore if cash receipts are at most 5% of the total, and ₹2 crore otherwise (Finance Act 2023, from AY 2024-25).
  - Bearer cheques count as cash, not digital.
  — [ClearTax 44AD](https://cleartax.in/s/section-44ad-presumptive-scheme)
- [practice, unsourced]
  - 40A(3) disallows any cash expense payment over ₹10,000 to one person in a day (₹35,000 for transporters).
  - 269SS and 269T cover cash loans/deposits of ₹20,000 or more.
  - GST e-invoicing only applies above ₹5 crore AATO, so it does not matter for small shops.

### Inferences
- The app should flag:
  - Any single customer's cash for a day, bill or occasion approaching ₹2 lakh.
  - Any cash supplier or expense payment over ₹10,000 per person per day.
  - The share of cash in total receipts, for the 44AD 5% test and the 6% vs 8% rate.
- These checks are only possible if the reports split totals by mode: cash vs digital.

### Gaps
- I could not open official CBDT pages (403), so the new section numbers for 40A(3) and 44AD are unverified.
- The 40A(3), 269SS/269T thresholds and the e-invoicing ₹5 crore limit were not re-confirmed this session.
- I found no source specifically on what makes customer statements build trust. The best-practice recommendations (a receipt for each payment showing mode and UPI/cheque reference, WhatsApp confirmation, statements that show the mode) are inferences drawn from how the apps above behave.
