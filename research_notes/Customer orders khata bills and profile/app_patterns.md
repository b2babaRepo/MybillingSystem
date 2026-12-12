# Customer-side patterns in Indian apps: orders, bills, khata, payments, profile (2025-2026)

Note: Research was time-boxed (about 15 tool calls). Many official help centres (Flipkart, Swiggy, Blinkit, PhonePe account pages) did not come up in search or redirected, so a lot of the findings rely on secondary guides. Each finding below says how reliable its source is.

## Q1. My Orders screens and invoices (Flipkart, Amazon India, Instamart, Blinkit, BigBasket, JioMart)

### Takeaway
The standard pattern is a My Orders list. On Amazon it defaults to the last 3 months, with a time filter and a search box. Tapping an order opens a detail page with "Download Invoice" (a PDF that becomes available after shipping or dispatch) plus help, return and reorder actions. On marketplaces the GST tax invoice comes from the seller. Blinkit lets a buyer add a GSTIN to get a GST-compliant invoice for input tax credit.

### Cited Findings
- Flipkart: open My Orders, pick the order, then Download Invoice. On the website the option sits under "More actions". It saves a PDF and is generally available only after the order ships or is delivered (third-party guide, not Flipkart's own help) — [thegstco](https://thegstco.com/blogs/ecommerce/how-to-download-an-invoice-from-flipkart); [candid.technology](https://candid.technology/flipkart-invoice-download/)
- Flipkart also offers an "E-mail Invoice" option under My Account > Orders. The GST tax invoice is issued by the third-party seller, not by Flipkart — [gonukkad blog, Nov 2023 (older)](https://www.gonukkad.com/blog/how-to-download-invoice-from-flipkart)
- A user complaint about an invoice missing from an order was resolved by support emailing it, which shows a missing invoice turns into a support ticket — [consumercomplaints.in](https://www.consumercomplaints.in/flipkart-invoice-not-showing-for-my-order-c2607487)
- Amazon: Your Orders defaults to the past 3 months. A time filter switches to the last 6 months, past year or specific years. A search box finds orders by product name. The "Invoice" link sits under the order number, and the invoice becomes available once the order ships. Archived orders stay searchable. A full-history export goes through "Request your data" (third-party guides, mostly about global Amazon) — [alphr](https://www.alphr.com/view-order-history-amazon/); [technobezz](https://www.technobezz.com/how-to-view-previous-orders-on-amazon); [tailride](https://tailride.so/blog/how-to-get-an-amazon-invoice)
- Blinkit (Oct 2024): users can add a GSTIN in the app and get GST-compliant invoices to claim input tax credit (up to 28%) — [Inc42](https://inc42.com/buzz/blinkit-enables-businesses-to-add-gstin-while-making-purchases); [Business Today](https://www.businesstoday.in/technology/news/story/blinkit-launches-gst-invoicing-feature-for-businesses-offering-up-to-28-input-credit-449126-2024-10-07)
- Zepto: a forum user says quick-commerce apps don't send paper invoices (anecdotal) — [desidime](https://www.desidime.com/discussions/zepto-query-my-first-time-2119632)

### Inferences
- Grocery Khata should put invoice download (PDF) and share (WhatsApp) on the order detail page, show it only once the bill is final, offer an optional GSTIN on the profile and in checkout, and add a date filter that defaults to recent orders, plus search by item name.

### Gaps
- No official help-page detail was found for the status filters or reorder button layouts of Swiggy Instamart, BigBasket or JioMart. These should be checked by hand in the apps.

## Q2. What the customer sees in the khata apps (Khatabook, OkCredit, Vyapar, myBillBook)

### Takeaway
Customers mostly get no app. They receive an SMS or WhatsApp record of each entry and reminders that carry a UPI payment link. A payment made from a reminder is auto-posted to the ledger. On OkCredit, a customer who is registered can view the same ledger (view-only if the merchant blocks additions).

### Cited Findings
- OkCredit: customers don't need the app. They get the record of each entry and payment reminders over SMS and can pay with any UPI app. A payment made from a reminder is entered against their account automatically. Each customer has a running balance — [okcredit.in (vendor)](https://okcredit.in/en/); [payment reminder page](https://okcredit.in/payment-reminder-app)
- OkCredit: a customer registered on OkCredit can view the same ledger the merchant keeps. The merchant can stop the customer adding transactions, so the customer only views — [OkCredit blog](https://okcredit.in/blog/how-is-okcredit-helping-msmes-with-online-payment-collection)
- OkCredit has been covered as a credit-transaction ledger for small businesses — [YourStory, Dec 2021 (older)](https://yourstory.com/2021/12/okcredit-helping-small-businesses-maintain-credit-transactions/amp)
- Khatabook: an SMS reminder goes out automatically a day before the collection date, the reminder email carries a payment link, and the shopkeeper can send the report to the customer — [Khatabook blog, Oct 2020 (older)](https://khatabook.com/blog/khatabook-app-features)
- A G2 reviewer says Khatabook payment links expire after some time — [G2 reviews](https://www.g2.com/products/khatabook/reviews)

### Inferences
- The minimum for Grocery Khata: a per-shop ledger with balance, dated entries, a "Pay now" UPI deep link that auto-posts the payment, and statement download. A "dispute this entry" button would set it apart, because no source showed a customer dispute flow.

### Gaps
- No sources were found on what the customer sees in Vyapar or myBillBook, or on statement PDFs for a chosen period from the customer side. No dispute flow was documented for any khata app.

## Q3. Transaction history in PhonePe, Google Pay and Paytm

### Takeaway
History has search, filters (status, method, date, amount, type), a per-contact conversation view and a statement export for a chosen period (PDF that can be shared). PhonePe lets you pick months or a financial year.

### Cited Findings
- Google Pay India: has a search bar and filters for status (Completed, Failed, In progress), payment method, date (this month, last 30 days, last 90 days), amount range and type (cashback, received, self-transfer). Tapping a contact shows a chat-style history. More > "Get Statement" picks a period, then view, save or share. A single transaction can be shared — [Google Pay Help (official)](https://support.google.com/pay/india/answer/7430307?hl=en)
- PhonePe: History > Download Statement, pick months or a financial year, then Proceed. The wallet statement is emailed (last 6 months) and needs a verified email — [PhonePe help (official)](https://cms.phonepe.com/en/myhelp/bank-accounts-bhim-upi-debitcredit-cards/transaction-statement/how-do-i-get-statement-my-payments-phonepe); [wallet statement](https://cms.phonepe.com/en/myhelp/wallets-phonepe-gift-card/phonepe-wallet/using-phonepe-wallet/how-do-i-get-my-wallet-statement/)
- PhonePe filters by date, merchant and amount range (secondary source, not confirmed by PhonePe) — [The Hans India](https://www.thehansindia.com/business/tips-for-managing-finances-effectively-using-phonepe-transaction-history-850763)

### Inferences
- A unified history across shops should copy Google Pay: search, filter chips (shop, type: purchase / credit / payment, status, date range), a per-shop chat-like view and a "Get statement" for a period that can be shared.

### Gaps
- Paytm's history and its category or spend-analysis features were not researched (call budget ran out).

## Q4. Profile patterns (phone change, email, addresses, language, photo, delete account)

### Takeaway
Changing the phone number is the biggest pain point in Indian apps. Users report OTPs going to a dead old number, attempt limits, support that only accepts calls from the registered number, and a number "used in last 6 months" being blocked. Email verification is needed for emailed statements (PhonePe).

### Cited Findings
- Swiggy: the OTP goes to the old registered number, which locks out a user who lost the SIM. There is a limit on number-change attempts. Customer care only answers calls from the registered number. A number can be blocked as "used in last 6 months" (user complaints) — [consumercomplaints 1](https://www.consumercomplaints.in/swiggy-unable-to-login-old-phone-number-not-working-or-change-mobile-number-c3159007); [consumercomplaints 2](https://www.consumercomplaints.in/swiggy-no-response-for-an-issue-of-changing-my-phone-number-c1901503)
- Swiggy/Instamart: a user says deletion requests were ignored after their account was blocked (anecdotal) — [TechEnclave](https://techenclave.com/t/i-got-blocked-from-instamart-swiggy/448785)
- PhonePe requires a verified email before it will email a wallet statement — [PhonePe help](https://cms.phonepe.com/en/myhelp/wallets-phonepe-gift-card/phonepe-wallet/using-phonepe-wallet/how-do-i-get-my-wallet-statement/)
- Baymard (2026): OTP and passkeys are replacing passwords. 60% of participants appreciated 2FA. Optional 2FA and device management build trust but shouldn't block account management. Saved items need a real edit option, not only delete — [Baymard 2026](https://baymard.com/blog/accounts-and-self-service-ux-research-2026)

### Inferences
- Grocery Khata should offer: OTP on the new number, plus OTP on the old number or a fallback (verified email, or a shop-assisted check) when the old SIM is lost. In-app account deletion with a clear outcome (the khata stays with the shop for its records). Data download. Edit, not only delete, for addresses.

### Gaps
- Official flows for phone change and deletion at Flipkart, Amazon, Blinkit and PhonePe were not retrieved (the PhonePe page redirected to the help home). DPDP Act 2023 / 2025 Rules obligations were not researched here.

## Q5. UX research (Baymard / NN/g)

### Takeaway
Order tracking is the most valued self-service feature. Order history must show item details by default and serve many intents (returns, reorder, review). Reorder belongs on the home screen as well as in history.

### Cited Findings
- Order tracking ranked as the most important self-service feature (50%). Users check tracking at very different times — [Baymard self-service](https://baymard.com/research/self-service)
- Show key item and order details by default. Collapsing them tested as badly as leaving them out. Users reorder by spotting past items. Don't remove the "Start Return" button after the window closes; explain instead. Users need the ETA and delivery stages — [Baymard 2026](https://baymard.com/blog/accounts-and-self-service-ux-research-2026)
- The dashboard should link to every account feature, including full order history, not only recent orders — [Baymard articles](https://baymard.com/research-articles/new-research-accounts-self-service)
- Grocery: users look for reorder on the homepage as often as in order history. Use a "Buy it again" / "Order again" section above the fold with thumbnails, add to cart directly and adjust quantity in place — [Baymard grocery orders](https://baymard.com/research-articles/grocery-food-delivery-orders)

### Inferences
- Grocery Khata: an order card should show item thumbnails, total, shop, status and ETA without expanding. Add a home "Order again" row. When an action is unavailable, show a disabled button with the reason rather than hiding it.

### Gaps
- NN/g articles were not retrieved. Most Baymard guidelines are behind its paywall.
