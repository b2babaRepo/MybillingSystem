# How rival Indian billing and khata apps handle walk-in sales and assigning a customer later

Scope note: I ran a short pass (about 10 tool calls). The official help sites mostly cover creating a sale. They rarely cover editing the party on a saved bill, so most "change later" questions remain gaps.

## Vyapar: cash-sale default and changing the party later

### Takeaway
Vyapar has a setting that preselects "Cash Sale" on new sales, and a sale can be left as "Cash Sale" without picking a party. I found no official documentation on changing a saved invoice's party, or on what that does to the party ledger.

### Cited Findings
- Under Settings > Transaction > Transaction Header, a "Cash Sale by default" option preselects cash sale on new sale transactions. — [Vyapar feature list](https://vyaparapp.in/blog/vyapar-app-complete-feature-list-all-about-your-favorite-billing-software/)
- Under Cash & Bank, a "Cash in hand" view lists all cash sales by date. This suggests cash sales are pooled in cash rather than kept under a party. — [Vyapar feature list](https://vyaparapp.in/blog/vyapar-app-complete-feature-list-all-about-your-favorite-billing-software/)
- On the Sale screen you either pick a party or leave the bill as "Cash Sale". — [Vyapar non-GST invoice guide](https://vyaparapp.in/guides/how-to-create-a-non-gst-invoice-in-vyapar-app)
- The bookkeeping guide describes a sale as having a party name, items, received amount and payment mode (Cash/Bank/Cheque). — [Vyapar automated bookkeeping](https://vyaparapp.in/guides/how-does-automated-bookkeeping-work-in-vyapar)
- The Vyapar FAQ does not cover editing a party or walk-in customers. — [Vyapar FAQ](https://vyaparapp.in/index.php/faq)

### Inferences
- Vyapar's walk-in model has two modes: a cash sale with no ledger, or a sale against a named party. Credit (an unpaid balance) needs a named party to have a ledger to sit in.

### Gaps
- Whether a saved Cash Sale can be edited to a named party, and whether the party's balance then updates. Not documented online. Needs a hands-on check in the app.
- Whether the name or phone typed on a cash sale creates a party. Not found.

## myBillBook: cash sale, editing the party, B2C bills

### Takeaway
In myBillBook, a "cash sale" is defined by payment status: you mark the invoice fully paid. A party is part of the normal flow ("choose existing or add new"). Editing is allowed only while the invoice is not finalised or linked to a payment. For wrong invoices, myBillBook now recommends cancelling rather than deleting.

### Cited Findings
- Selecting "Mark as fully paid" makes the invoice a cash sale invoice. The "Amount Received" field is not available on Cash Sale invoices. — [myBillBook: create sales invoice](https://knowledge.mybillbook.in/articles/4281361-how-to-create-a-sales-invoice-on-mybillbook)
- In the daily-sales flow, the party step reads "choose an existing or add a new one". Payment modes are Cash, UPI, Bank Transfer, or "Mark as Credit (Udhaar)". — [myBillBook: record daily sales](https://knowledge.mybillbook.in/articles/4059064-how-to-record-your-daily-sales-seamlessly-on-mybillbook)
- Item prices and other details can be edited "as long as the invoice is not finalised or linked to a payment". — [myBillBook: change item prices](https://knowledge.mybillbook.in/articles/2512045-how-to-change-item-prices-and-units-on-an-invoice)
- A user feature request complains about being unable to edit the invoice amount after recording a payment. — [myBillBook featurebase](https://mybillbook.featurebase.app/p/subject-unable-to-edit-invoice-amount-after-recording-payment)
- Cancelling is the recommended route for wrong invoices instead of deleting them. E-invoice changes must be made on the GST portal. — [myBillBook: cancel invoice](https://knowledge.mybillbook.in/articles/5125143-how-to-cancel-an-invoice-in-mybillbook)

### Inferences
- Changing the party probably follows the same lock as other edits: possible before payment is linked or the invoice is finalised, otherwise cancel and re-issue. This is not confirmed for the party field specifically.

### Gaps
- Whether the party field is optional on a B2C bill. Not explicitly stated.
- Whether an explicit "Cash Sale" party exists. Not found.

## Khatabook / OkCredit: udhaar without a name or phone

### Takeaway
On Khatabook (per a 2020 blog post), a customer needs a name but the phone number is optional. OkCredit's flow is built around phone contacts and SMS balances. I found no documentation on either app for moving entries between customers.

### Cited Findings
- Khatabook: to add a customer you enter a name, then a phone number. The phone number is optional but recommended for SMS and WhatsApp reminders. You can also add customers from your contacts. — [Khatabook blog, Oct 2020](https://khatabook.com/blog/khatabook-app-features)
- OkCredit: you add customers from phone contacts. They don't need the app because they receive their balance by SMS. — [OkCredit Khatabook-alternative page](https://okcredit.in/khatabook-alternative)
- The OkCredit FAQ does not cover adding a customer without a number, editing a customer, or moving transactions. — [OkCredit FAQ](https://okcredit.in/faq)
- Related pattern in another product: GoFrugal ServeEasy has a setting that applies a default phone number to walk-in "Quick Add" customers who won't share one. — [GoFrugal KB](https://community.gofrugal.com/portal/en/kb/articles/how-to-apply-default-phone-number-for-quick-add-customers-in-serveeasy)
- Evital (pharmacy software) allows adding customers without a mobile number for sales bills. — [Evital help](https://evital.freshdesk.com/support/solutions/articles/82000893083-different-ways-of-adding-a-new-customer-or-patient)

### Inferences
- The likely shopkeeper workaround is a placeholder name such as "Red shirt uncle", renamed later once the person is known. Renaming a contact keeps its entries, but merging two khatas is not documented.

### Gaps
- Current (2024–2026) Khatabook behaviour, OkCredit's phone requirement, and any merge or move-entry feature. Not found.

## Tally: cash sales to the Cash ledger, reassigned later

### Takeaway
Tally records a cash sale with "Cash" (or Bank) as the party ledger. The buyer's name can still be printed through Party Details without creating a ledger. I found no official guide on moving such a sale to a party afterwards.

### Cited Findings
- In TallyPrime, you select Cash or Bank as the party for cash sales and the party name for credit sales. "Provide Buyer details" (F12) shows the Party Details screen, where you enter the buyer's name and address. — [TallyPrime: sales of goods and services](https://help.tallysolutions.com/tally-prime/sales-process/sales-of-goods-services/)
- Customer name and address entered there print on the invoice instead of "Cash", which helps identify the customer on a cash sale. — [Tally: Accounting Cash Sales](https://help.tallysolutions.com/article/te9rel49/Service_Tax_New/Accounting_Cash_Sales.htm)

### Inferences
- Standard accounting practice offers two fixes. One is to alter the voucher's party from Cash to the debtor. The other is to pass a journal entry (Dr Party, Cr Cash) when the "cash" was actually credit. The second keeps the original voucher intact. I found no source for either, so treat this as general practice, not a Tally-documented flow.

### Gaps
- No official Tally article on reassigning a cash sale to a party.

## "Add customer later", "unknown customer", "hold bill", and complaints

### Takeaway
None of the official sources I searched mention an "add customer later" or "unknown customer" feature. The walk-in pattern across apps is a cash-sale default or a Cash party, plus optional buyer details printed on the bill. The one user complaint I found is myBillBook's lock on editing after payment.

### Cited Findings
- Vyapar's "Cash Sale by default" setting. — [Vyapar feature list](https://vyaparapp.in/blog/vyapar-app-complete-feature-list-all-about-your-favorite-billing-software/)
- Tally's buyer details on a Cash-ledger sale. — [Tally help](https://help.tallysolutions.com/tally-prime/sales-process/sales-of-goods-services/)
- myBillBook complaint about editing after payment. — [featurebase](https://mybillbook.featurebase.app/p/subject-unable-to-edit-invoice-amount-after-recording-payment)

### Inferences
- An explicit "unnamed credit, assign later" flow looks unaddressed by these rivals, which makes it a potential differentiator. Absence of documentation is not proof the feature is absent.

### Gaps
- Hold or park bill features in Vyapar or myBillBook, Marg/Busy behaviour, and YouTube walkthroughs. Not searched, because of the time budget.
