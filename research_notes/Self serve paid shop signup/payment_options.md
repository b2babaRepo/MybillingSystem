# Payment options for small-ticket self-serve SaaS subscriptions in India (as of 1 November 2026)

Source labels: [P] = primary (regulator, or vendor's own docs/pricing for its own product). [S] = secondary (news, law-firm or blog summary; a vendor writing about regulation counts as secondary). Prices were read on 1 Nov 2026 unless a page date is given. All fees below exclude 18% GST unless stated.

## Razorpay, Cashfree, PhonePe, Paytm: UPI, payment link and subscription fees, onboarding, and .NET webhook support

### Takeaway
Published list rates cluster around 2% for one-time collection, but UPI-specific and Autopay prices are unclear or unpublished at three of the four vendors; only Cashfree publishes an Autopay fee, and that flat fee is heavy on ₹59 to ₹199 debits. Yearly one-time checkout is cheap and simple. Monthly Autopay economics must be settled by written quote before pricing is fixed.

### Cited Findings
**Razorpay**
- Page "last updated May 2026": 2% platform fee, ₹0 setup, ₹0 AMC, ₹0 refund processing fee; 18% GST applies to the fee only. [P] — [Razorpay pricing](https://razorpay.com/pricing/)
- UPI is described as zero MDR with a 2% platform fee on the same page, while UPI QR is listed at 0.99% and POS UPI at 0%. The page does not reconcile these. [P] — [Razorpay pricing](https://razorpay.com/pricing/)
- Payment Links are listed as included at no extra cost, yet "No-Code Tools (Payment Pages and Buttons)" are 0.2% plus gateway fees. [P] — [Razorpay pricing](https://razorpay.com/pricing/)
- Subscriptions: cards 0.9% plus platform fees; UPI, NACH and e-mandate pricing on request. [P] — [Razorpay pricing](https://razorpay.com/pricing/)
- Instant refund: ₹7.99 up to ₹1,000. [P] — [Razorpay pricing](https://razorpay.com/pricing/)
- Onboarding: sole proprietor set is proprietor PAN, address proof, bank details and two business proofs (Udyam is accepted); GST is not a universal prerequisite. A Razorpay blog is more cautious and says some sole proprietors may need GST. These were read from search extracts of the pages, not full fetches. [P] — [Business types and KYC documents](https://razorpay.com/docs/payments/business-types-kyc-documents/); [Documents required, blog](https://razorpay.com/blog/documents-required-for-payment-gateway)
- .NET: repo in the razorpay GitHub org, NuGet package "Razorpay", targets .NET Standard 2.0 and .NET 6.0/8.0, with subscription and webhook docs linked. [P] — [razorpay-dot-net](https://github.com/razorpay/razorpay-dot-net)
- Webhook verification is HMAC-SHA256 over the raw body against `x-razorpay-signature`, per third-party material only; Razorpay's own validation page returned 404 at the URL tried. [S] — [Laravel package](https://packagist.org/packages/shasha1589/laravel-razorpay-billing); [Domain India guide](https://domainindia.com/support/kb/upi-payment-integration-phonepe-paytm-razorpay)

**Cashfree**
- Standard rate 1.95%; the table does not clearly label which rate is UPI, and the FAQ says UPI charges are "as per the applicable law". Zero setup fee. Payment Links free with the gateway. [P] — [Cashfree pricing](https://www.cashfree.com/payment-gateway-charges/)
- Subscriptions: UPI Autopay ₹7.5 + ₹5 for debits under ₹1,000, ₹7.5 + ₹15 for ₹1,000 and above; e-mandate/NACH and cards ₹7.5 + ₹7.5 per mandate creation/presentation (cards also pay platform fees). [P] — [Cashfree pricing](https://www.cashfree.com/payment-gateway-charges/)
- Festive offer: 0% on up to ₹20 lakh cumulative sales for new merchants signing up on or after 21 Jul 2026, till 31 Mar 2027. It excludes subscriptions, and GST is still deducted computed at the standard 1.95%. [P] — [Cashfree pricing](https://www.cashfree.com/payment-gateway-charges/)
- Webhooks: HMAC-SHA256 of timestamp + raw body, Base64, using `x-webhook-signature` and `x-webhook-timestamp`. Other product pages use a "." separator or hex, so the format is product-specific. [P] — [Subscription webhook signature](https://www.cashfree.com/docs/payments/subscription/webhook-signature); [BBPS webhooks](https://www.cashfree.com/docs/api-reference/other-apis/bbps-cou/webhooks)
- The Node SDK has `PGVerifyWebhookSignature`; no .NET equivalent was found. [P] — [Signature verification](https://www.cashfree.com/docs/payments/online/webhooks/signature-verification)

**PhonePe**
- Pricing surfaces show 1.99% and "FREE*" under a limited-period offer, zero setup and AMC; the terms and what "FREE" covers were not retrievable. Search extract read the Free as UPI, which I could not confirm on the page. [P] — [PhonePe UPI Autopay](https://business.phonepe.com/upi-autopay); [PhonePe pricing](https://www.phonepe.com/business-solutions/payment-gateway/pricing/)
- Autopay page: UPI PIN mandate setup registers in real time, merchants set custom retry schedules, and one testimonial claims live in 3 days. [P] — [PhonePe UPI Autopay](https://business.phonepe.com/upi-autopay)
- A PhonePe guide says Autopay merchants may pay a fixed charge on setup and redemption, or per-transaction MDR, varying by provider. Seen as a search extract; the URL now redirects. [P] — [PhonePe guide](https://www.phonepe.com/guides/payment-gateway/what-are-the-upi-payment-gateway-charges-in-india)
- .NET SDK exists and requires .NET 8 or later, with documented callback verification; a separate Autopay webhook guide exists. Webhooks support SHA-256 hashed Basic auth or HMAC, and duplicates can occur. [P] — [.NET SDK](https://developer.phonepe.com/payment-gateway/backend-sdk/net-backend-sdk/integration-steps); [.NET webhooks](https://developer.phonepe.com/payment-gateway/backend-sdk/net-backend-sdk/net-sdk-reference/webhook-handling); [Autopay webhooks](https://developer.phonepe.com/payment-gateway/autopay/standard-checkout/webhook-handling); [Webhook handling](https://developer.phonepe.com/payment-gateway/website-integration/standard-checkout/api-integration/api-reference/webhook)

**Paytm**
- Standard plan: 1.99% platform fee plus 18% GST "applicable on all transactions", zero setup, no AMC; no separate UPI, subscription or link rates, and no effective date. [P] — [Paytm pricing](https://www.paytmpayments.com/pricing)
- Subscription status webhook is form-style key/value with `CHECKSUMHASH`; docs show a C# `CheckSum.verifyCheckSum` sample. Doc examples date from 2020 to 2023. [P] — [Subscription status webhook](https://business.paytm.com/docs/subscription-status-webhook/); [JS checkout](https://www.paytmpayments.com/docs/subscription/js-checkout)

**Regulatory context affecting all four: UPI MDR since 15 Oct 2026**
- 0.4% MDR on specified P2M UPI payments above ₹2,000, capped at ₹300, from 15 Oct 2026; nil up to ₹2,000. [S] — [SCC Online](https://www.scconline.com/blog/?p=396374); [Inc42](https://inc42.com/buzz/npci-notifies-0-4-mdr-on-p2m-upi-transactions-over-%e2%82%b92000/)
- Above ₹2,000, MDR applies to the full amount; SaaS is named as a general-merchant category; UPI AutoPay and mandates are 0%. [S, vendor blog] — [Cashfree MDR guide](https://www.cashfree.com/blog/upi-mdr-merchants-guide/); AutoPay exemption also in [Motilal Oswal](https://www.motilaloswal.com/learning-centre/2026/9/upi-mdr-charges-from-october-15-rules-rates-and-impact-on-users)
- Merchants cannot recover MDR from customers. Small P2PM merchants receiving up to ₹1 lakh a month by QR into a personal account stay at 0%, moving to P2M after three consecutive months above it. [S] — [Motilal Oswal](https://www.motilaloswal.com/learning-centre/2026/9/upi-mdr-charges-from-october-15-rules-rates-and-impact-on-users)

### Inferences
- Calculated gateway cost of one-time payment at list rate, including 18% GST on the fee, assuming the rate applies to UPI (unconfirmed):

| Charge | Razorpay 2% (2.36%) | Cashfree 1.95% (2.30%) | Paytm or PhonePe 1.99% (2.35%) |
|---|---|---|---|
| ₹59 | ₹1.39 | ₹1.36 | ₹1.39 |
| ₹199 | ₹4.70 | ₹4.58 | ₹4.67 |
| ₹500 | ₹11.80 | ₹11.51 | ₹11.74 |
| ₹2,000 | ₹47.20 | ₹46.02 | ₹46.96 |

- Cashfree Autopay at ₹59: ₹5 per debit is 8.5% of the price (10% with GST). If ₹7.5 + ₹5 both apply per debit, it is ₹12.5, or 21% (25% with GST). At ₹199: 2.5% or 6.3% before GST. The page wording does not settle which reading applies, so this needs a quote. Whether a 1.95% fee stacks on top is also unstated.
- ₹59 monthly is the plan most at risk: flat per-debit fees plus failed-debit handling may consume much of it. A yearly plan or a ₹199 floor for Autopay is worth testing.
- If ₹2,000 is the pre-GST price, the charged ₹2,360 crosses the ₹2,000 line and attracts 0.4% (about ₹9.44) by one-time UPI. Keeping the GST-inclusive total at or under ₹2,000 avoids it.
- For this stack (ASP.NET Core), Razorpay and PhonePe have the clearest SDK stories. Razorpay's is multi-target; PhonePe needs .NET 8+. The repo's target framework was not checked here. HMAC verification in C# is small work for any vendor, and must read the raw body before model binding.

### Gaps
- Razorpay UPI Autopay subscription fee, and PhonePe and Paytm Autopay fees: not published. Ask for written quotes.
- Whether any vendor's platform fee on UPI up to ₹2,000 survives the new MDR regime: pages conflict and some may predate it. Razorpay's page is dated May 2026, before the framework.
- Cashfree, PhonePe and Paytm official KYC lists for sole proprietors: not found. The only Cashfree detail was a third-party blog, excluded here.
- NuGet package status for Cashfree and Paytm .NET: not confirmed.
- Current exact Razorpay webhook doc text: fetch failed at the URL tried.
- NPCI's primary MDR document was not retrieved; all MDR details are secondary. Coverage variously calls it an FAQ or a circular.

## UPI Autopay and e-mandate rules: RBI limits, pre-debit notices, and failure handling

### Takeaway
All plan prices sit well under the ₹15,000 no-AFA limit, so renewals need no PIN after setup. The design constraints are the 24-hour issuer notice, NPCI's non-peak execution windows, and a maximum of one attempt plus three retries.

### Cited Findings
- RBI notified the Digital Payments – E-mandate Framework, 2026 on 21 April 2026, effective immediately, consolidating and repealing earlier circulars, and covering cards, PPIs and UPI. [S] — [SCC Online](https://www.scconline.com/blog/post/2026/04/24/rbi-issues-digital-payments-e-mandate-framework-2026/)
- Under it: registering, modifying or withdrawing needs AFA; up to ₹15,000 per transaction needs no AFA; each mandate must state validity; fixed or variable amounts allowed, with a customer-set cap on variable; pre-debit notice at least 24 hours prior including opt-out; post-debit notice; customers can modify or withdraw at any time; no charges to customers for the facility; acquirers must ensure merchant compliance. [S] — [SCC Online](https://www.scconline.com/blog/post/2026/04/24/rbi-issues-digital-payments-e-mandate-framework-2026/)
- Earlier RBI text (now repealed per the above): the issuer sends the notice, containing merchant name, amount, date/time, reference and reason; the first transaction requires AFA. [P, historical] — [RBI notification 12341](https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=12341)
- NPCI rules effective 1 Aug 2025: Autopay executes only outside peak hours (10:00 to 13:00 and 17:00 to 21:30), with one attempt and up to three retries per mandate sequence. [S] — [SCC Online](https://www.scconline.com/blog/post/2025/07/30/upi-changes-starting-august-1-ncpi-guidelines-upi-api-usage-2025/); [Business Standard](https://www.business-standard.com/finance/personal-finance/upi-apps-to-limit-balance-checks-autopay-from-aug-1-how-changes-help-you-125072900572_1.html)
- One search-derived secondary claim says the mandate is auto-cancelled if all attempts fail; I could not trace it to a specific page or to NPCI. Treat as unverified.
- Razorpay failure flow: pending on failed charge, card retries at T+1 to T+3, then halted; events `subscription.pending`, `subscription.halted`, `subscription.activated`; missed charges are not re-attempted on return to active. Its test doc says four consecutive failures, a small conflict. [P] — [Payment retries](https://razorpay.com/docs/payments/subscriptions/payment-retries/); [States](https://razorpay.com/docs/us/payments/subscriptions/states/); [Test](https://razorpay.com/docs/us/payments/subscriptions/test)
- Razorpay's blog says the merchant or aggregator must send the 24-hour notice, whereas RBI text places it on the issuer. [P vendor blog, conflicts with RBI] — [Razorpay Autopay guide](https://razorpay.com/blog/master-recurring-payments-upi-autopay-guide/)
- Debit limit conflict: PhonePe states ₹1 lakh standard, while a Razorpay-hosted doc says debits above ₹15,000 need PIN for regular industries. Irrelevant at these prices. [P] — [PhonePe](https://business.phonepe.com/upi-autopay); [Razorpay-hosted doc](https://axisbank-docs.razorpay.com/payments/payment-gateway/s2s-integration/recurring-payments/upi/)

### Inferences
- Do not schedule entitlement expiry at the exact debit date. Allow a grace period of several days to cover the notice lead time and retries, then downgrade or lock and offer a one-time pay link.
- Treat retries as scarce (three) and let the gateway run them. Avoid your own retry loop.
- The app should still show its own "renewing on" reminder, because a shop owner may miss the bank SMS, but this does not replace the issuer notice.
- Handle customer-side mandate revocation as a webhook-driven state, since customers can withdraw at any time.

### Gaps
- Full text of the RBI 2026 framework was not read; only a summary. It should be read directly before build, especially on failure handling.
- NPCI's primary circular was not retrieved; window times are from secondary sources, which vary slightly.
- UPI-specific Razorpay retry and halted behaviour: official docs found cover cards. Retry rules for Cashfree and Paytm not researched in depth.
- Autopay success or failure rate benchmarks: no reliable data found.

## Manual UPI with reference claim versus a gateway: fraud and reconciliation

### Takeaway
A user-typed reference claim is not proof of payment; it only works if someone or something checks it against the bank or merchant statement. It may suit a short-lived pilot, but a gateway at 2.3% on ₹500 (about ₹12) is likely cheaper than manual checking of each payment.

### Cited Findings
- Screenshots are not valid proof; bank or UPI app confirmation is. [S, vendor blogs] — [Pine Labs](https://www.pinelabs.com/blog/fake-payment-screenshot-fraud-a-2026-guide-to-staying-safe-on-upi-apps); [Cashfree](https://cashfree.com/blog/fake-payment-screenshot-scams)
- Verify transaction ID (UTR), amount and status against the payment app. Fraud exploits notification delay, and staff may only find it at reconciliation. Dynamic QR and dashboards are recommended. [S, vendor blogs] — [Gridlines](https://gridlines.io/blogs/?p=4893); [Surepass](https://surepass.io/blog/identify-fake-payment-screenshot-scams/); [PayU](https://payu.in/blog/upi-fraud-prevention-ways-to-protect-your-business-from-scams/)
- A Maharashtra jeweller lost about ₹31,000 of goods on a fake screenshot, illustrating the pattern. [S] — [Moneylife](https://www.moneylife.in/article/fraud-alert-upi-is-fast-and-convenient-and-mdash-but-one-careless-tap-can-cost-you-dearly/81497.html)
- A P2PM QR into a personal account stays at 0% up to ₹1 lakh a month, then moves to P2M after three consecutive months above it. [S] — [Motilal Oswal](https://www.motilaloswal.com/learning-centre/2026/9/upi-mdr-charges-from-october-15-rules-rates-and-impact-on-users)

### Inferences
- SaaS fraud differs from shop fraud: the loss is a free plan period, not goods, so per-event damage is low, but false claims scale easily if activation is automatic.
- Risks in a manual flow: reused or guessed UTRs, wrong amounts, one UTR claimed by two shops, and no linkage between payer and shop. Controls: unique UTR constraint, exact amount match, provisional access until checked, and a unique paise amount per claim or dynamic QR with a transaction note.
- Reconciliation for manual means matching a bank statement export; gateways give signed webhooks, order IDs and settlement reports. Refunds and GST invoices must also be run by hand in the manual route.
- Manual cannot do Autopay. A personal UPI ID for business receipts also mixes funds and weakens tax records.
- The existing "manual claim" approach could stay as a fallback for failed gateway flows, gated by review.

### Gaps
- No primary (RBI, NPCI) or independent data on manual UTR-claim fraud rates for SaaS. All sources are vendor blogs with a commercial interest.
- Staff cost per manual verification depends on your volume and was not estimated.
- Static versus dynamic QR fraud comparison: no solid source.
- Bank terms on business use of personal UPI IDs: not researched.

## Requirements for the merchant: entity, GST on the subscription, refunds and invoices

### Takeaway
A sole proprietor appears able to start without a company, and GST registration looks optional below ₹20 lakh turnover for services, but check with a CA. Once registered, 18% applies and must be priced in; a refund policy and clear disclosure are needed regardless.

### Cited Findings
- SaaS is a supply of services at 18%: CGST + SGST within a state, IGST inter-state. [S] — [India Briefing](https://india-briefing.com/news/gst-compliance-for-saas-and-cloud-computing-in-india-explained-39021.html/)
- SAC code conflicts across sources: 9983, 998314/998315, with 998313 said to be for advisory/support. [S] — [India Briefing](https://india-briefing.com/news/gst-compliance-for-saas-and-cloud-computing-in-india-explained-39021.html/); [Kanakkupillai](https://www.kanakkupillai.com/learn/gst-for-saas-companies-in-india/)
- Notification 10/2017-Integrated Tax (13 Oct 2017) exempts inter-state taxable service suppliers from registration up to ₹20 lakh all-India turnover (₹10 lakh in specified special category states). [S, reproducing the notification] — [Taxheal](https://taxheal.com/notification-no-102017-integrated-tax.html); [GSTZen](https://www.gstzen.in/?p=3733)
- One guide says registration is mandatory if SaaS is supplied through an e-commerce marketplace. [S] — [Incorpx](https://www.incorpx.io/blog/saas-business-gst-guide-india)
- Gateways charge 18% GST on their fee, not on the amount collected. [P] — [Razorpay pricing](https://razorpay.com/pricing/)
- E-Commerce Rules 2020: grievance officer details on the website, acknowledgement within 48 hours and resolution within a month; refund, payment and grievance information must be disclosed; cancellation charges after confirmation are barred unless the entity bears similar charges. [S] — [SCC Online](https://www.scconline.com/blog/post/2020/07/24/consumer-protection-e-commerce-rules-2020-comes-into-force-no-cancellation-charges-on-consumers-cancelling-after-confirming-purchase-read-notification/); [Lakshmikumaran & Sridharan](https://www.lkslaw.com/insights/news/e-commerce-consumer-protection-e-commerce-rules-2020-notified)

### Inferences
- If registered, decide whether plan prices are GST-inclusive. Inclusive ₹59 yields ₹50 net of tax; inclusive ₹2,000 yields ₹1,694.92 net. A kirana owner will likely expect one all-in number.
- Capture an optional GSTIN at checkout so that registered shops can seek input credit, and issue a numbered invoice per payment. Below the threshold and unregistered, charge no GST and do not issue a tax invoice.
- Paying customers who buy for business use may not be "consumers" under consumer law; do not rely on that. Publish the refund policy anyway, because the disclosure is low cost.
- Keep a simple refund policy. Gateway refund fees are nil at Razorpay, but its fee on the original payment may not be returned; this was not confirmed.

### Gaps
- GST invoice content (Rule 46) and TCS rules were not retrieved. Confirm with a CA.
- GST treatment of refunds (credit notes) was not researched.
- The Applicability of the e-commerce-operator rule to a direct-sold web app was not resolved; the Incorpx claim concerns marketplaces.
- Refund timelines under RBI payment aggregator directions: search returned nothing. Whether a gateway returns its fee on refund was not confirmed for any vendor.
- This is research, not tax or legal advice.
