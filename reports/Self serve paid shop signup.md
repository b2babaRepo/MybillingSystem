# Sell yearly plans first, Autopay later

Grocery Khata should add gateway checkout for prepaid yearly-type plans (1, 3 and 5 years), use that one flow for both trial conversion and buying at signup, and hold monthly UPI Autopay until a vendor gives a written fee quote. Today no shop can complete a purchase alone: an owner can send a UPI reference, but nothing activates until a billing admin checks the bank statement, and self-signup has no plan or payment step at all. No gateway, webhook or mandate code exists. Prepaid yearly suits this audience: one-time gateway cost is about 2.3% at list rates (about ₹12 on ₹500), annual pricing is the norm at Vyapar and myBillBook, and there is no mandate to manage. Monthly is the risky part, because one published Autopay fee could take 8.5% to 21% of a ₹59 plan before GST. Keep the 30-day trial and Free tier, make "Buy now" an optional path beside "Try free", and keep UPI claims as a reviewed fallback. No India-specific conversion data exists publicly, so every conversion assumption here needs testing on your own shops. This report is not tax or legal advice, and the code findings come from reading the code, not running it.

## Today's flow stops at an admin, but the core is reusable

The owner path works up to the last step. In My plan, an owner picks a plan and term, optionally applies an offer, taps a `upi://` link, types the UTR by hand and waits (`MyPlanScreen.tsx:86-147`). **"Nothing changes until confirmed"** (`Subscriptions.cs:168-171`), so activation time depends entirely on admin availability. The pay button appears only if `Billing:UpiId` is set; `deploy/env.example:18` leaves it blank, and the production value was not checked. Self-signup always lands on a 30-day Gold trial, and `SignUpRequest` carries only an optional referral code (`AuthModels.cs:7`). The only way to join with a plan is a field agent's visit, which needs GPS, a photo, a consent code, admin approval and separate payment confirmation (`ShopRegistrations.cs:236-333, 364-450`).

The failure handling is thin because the app never sees the money. Claims are only Pending, Confirmed or Rejected. A rejected claim vanishes from the owner's screen with no reason, the 7-day grace and expiry happen silently, and the daily job "sends nothing to shops by itself" (`SubscriptionWatch.cs:55-60`). Turning on `AutoPayEnabled` would only show "coming soon" text (`MyPlanScreen.tsx:135-136`).

The foundation is still good. `QuoteAsync` prices on the server, and `RecordAsync` already sets the plan and paid-until date, adds an invoice number, and counts offers and referrals (`BillingService.cs:12-96`). A gateway should therefore add a new way of reaching `RecordAsync`, not a parallel billing system. The WhatsApp webhook's HMAC check is a ready pattern for payment webhooks (`WhatsAppOrders.cs:93, 228`).

## Choose the gateway on the Autopay quote, not the 2% rate

One-time list rates are nearly identical, so they should not decide this. Differences on a ₹500 payment are under ₹1, and these figures assume the listed rate applies to UPI, which no vendor page clearly confirms.

| Vendor | One-time list rate | Cost on ₹500 with GST on the fee | Recurring UPI price published? | .NET support | Webhook signature |
|---|---|---|---|---|---|
| Razorpay | 2% ([Pricing](https://razorpay.com/pricing/)) | ₹11.80 | No, on request | Official multi-target SDK ([GitHub](https://github.com/razorpay/razorpay-dot-net)) | Confirm in official docs; the page tried returned 404 |
| Cashfree | 1.95% ([Pricing](https://www.cashfree.com/payment-gateway-charges/)) | ₹11.51 | Yes, ₹7.5 + ₹5 under ₹1,000 | No SDK found; no NuGet status confirmed | HMAC-SHA256, format varies by product ([Docs](https://www.cashfree.com/docs/payments/subscription/webhook-signature)) |
| PhonePe | 1.99% and a "FREE*" offer with unclear terms ([Autopay](https://business.phonepe.com/upi-autopay)) | ₹11.74 | No | SDK, .NET 8 or later ([Docs](https://developer.phonepe.com/payment-gateway/backend-sdk/net-backend-sdk/integration-steps)) | SHA-256 Basic auth or HMAC ([Docs](https://developer.phonepe.com/payment-gateway/backend-sdk/net-backend-sdk/net-sdk-reference/webhook-handling)) |
| Paytm | 1.99% ([Pricing](https://www.paytmpayments.com/pricing)) | ₹11.74 | No | C# checksum sample in 2020-23 docs ([Docs](https://business.paytm.com/docs/subscription-status-webhook/)) | Form-style `CHECKSUMHASH` |

**My pick is Razorpay as the working default**, because it has the clearest .NET story, Payment Links are listed as included, and it has documented subscription states and events ([Razorpay states](https://razorpay.com/docs/us/payments/subscriptions/states/)). This is a provisional choice. Ask Razorpay, Cashfree and PhonePe in writing for the UPI one-time rate at or under ₹2,000, the UPI Autopay fee on ₹59 and ₹199 debits, and any fee on failed debits. Choose the vendor with the best recurring price, so you do not integrate twice.

Cashfree deserves a real look for another reason. New merchants get 0% on up to ₹20 lakh of cumulative sales until 31 March 2027, excluding subscriptions, though GST is still deducted at the standard rate ([Cashfree](https://www.cashfree.com/payment-gateway-charges/)). By my arithmetic, the full allowance saves ₹39,000 in fees, less than the cost of a wrong recurring choice if monthly becomes your main plan.

The new UPI MDR affects pricing directly. Secondary sources report 0.4% on P2M UPI payments above ₹2,000 from 15 October 2026, nil at or below ₹2,000, and 0% on Autopay; merchants cannot pass it on ([SCC Online](https://www.scconline.com/blog/?p=396374); [Motilal Oswal](https://www.motilaloswal.com/learning-centre/2026/9/upi-mdr-charges-from-october-15-rules-rates-and-impact-on-users)). The 1-year plans sit below that line if the charged total stays under ₹2,000. Gold at ₹1,999 crosses it if 18% GST is added on top (₹2,358.82), and the 3- and 5-year Silver and Gold plans exceed it regardless. The added cost is small, under ₹30 even on ₹6,999, and whether it stacks on a vendor's 2% is unconfirmed. The NPCI primary document was not retrieved, so confirm this in the quote.

## One checkout should serve conversion and direct signup

Build trial conversion first, because it exercises the same order, webhook and activation path with shops you already have. In My plan, replace the UTR step with "Pay ₹X" when the gateway is on. The server creates an order from `QuoteAsync`, the gateway checkout collects payment, and a verified webhook calls `RecordAsync`. The gateway checkout must also work on desktop, since the `upi://` link probably does nothing there and the app has no QR code (untested).

Add a small plan step after signup: **"30 din free try karein"** as the default, and **"Abhi plan lein"** beside it. Create the account first and take payment second, so that money is never received without a shop to attach it to; self-signup already issues a session immediately (`AuthService.cs:29-68`). myBillBook shows priced plans beside "Sign up for free" with a [7-day money-back guarantee](https://mybillbook.in/pricing), and I found no vendor offering the two as an explicit choice at signup, so this is untested in the market. Grocery Khata's 7-day admin refund (`BillingService.cs:102-126`) can back the same promise.

Do not require a UPI mandate to start a trial. The global card-required figures (48.8% against 18.2% trial-to-paid, on far fewer signups at 2.5% against 8.5% of visitors) come from vendor-relayed SaaS data ([Visionary Marketing](https://visionary-marketing.co.uk/blog/saas-free-trial-conversion-statistics-2026)). They do not transfer to kirana owners, and no evidence covers a mandate at trial start. Trial length should also stay at 30 days for now. Competitors publish [7 days](https://vyaparapp.in:443/faq) or a [14-day figure unconfirmed by the vendor](https://g2.com/products/mybillbook/discuss), but nothing shows a shorter trial converts better, and Grocery Khata's ledger needs time to build a shop's habit. Note that the 30 and 7 day values are hard-coded in several places (`AuthService.cs:62`; `SubscriptionWatch.cs:109-110, 228`), so fix that before any test.

Three product fixes matter as much as the gateway. **Early payment currently penalises the buyer:** a mid-trial purchase of a lower plan ends Gold access and the remaining trial days at confirmation (`BillingService.cs:56`). Start the paid period at trial end instead, and keep Gold until then, so "pay now" never costs anything. **`WELCOME299` should appear automatically** at the signup offer instead of being typed in My plan. **The signup form needs a referral field**, because the app tells owners to share a code that the form cannot accept (`en.ts:609-610`; `AuthScreen.tsx:12, 30`).

Field agents should stay. Vyapar's job posts show it uses [field sales](https://vyaparapp.keka.com/careers/jobdetails/28490) and [inside sales](https://vyaparapp.keka.com/careers/jobdetails/110165), but no source separates assisted from self-serve results. Its FY25 loss of about ₹63 Cr ([Entrackr](https://entrackr.com/fintrackr/vyapar-posts-rs-63-cr-loss-in-fy25-cash-reserve-fades-93-10819211)) also warns against assuming that people-led selling is cheap. One easy link: an agent's "pay later" shop currently loses its chosen plan (`ShopRegistrations.cs:123, 326-327`), so send those owners a gateway payment link for that plan, after tracing the commission logic in `AgentPerformance.cs`.

## Money handling must survive duplicates, delays and refunds

Automation turns today's small gaps into real money problems. Add a payment-order record with states for created, paid, failed and expired, keyed by shop, plan, term, offer, server-set amount and gateway order ID. Make `RecordAsync` idempotent and put unique indexes on the payment reference and UTR, since neither has one today (`AppDbContext.cs:292-293, 304`) and PhonePe warns that [webhook duplicates can occur](https://developer.phonepe.com/payment-gateway/website-integration/standard-checkout/api-integration/api-reference/webhook). Verify signatures on the raw body before model binding. Fix invoice numbering, which counts rows and would throw errors under concurrent payments (`BillingService.cs:146-153`). I also recommend a scheduled job that asks the gateway about unresolved orders, so that a missed webhook never strands a paid shop.

Change the state rule for pending money too: a payment the gateway has confirmed activates immediately, and a claim still under review should not leave a shop on Free. Re-check offer validity at payment time, because confirmation does not do so now (`BillingEndpoints.cs:237`). Connect `RefundAsync` to the gateway, and decide how refunds treat referral bonuses and offer use, which it ignores today. The code also allows Year5 refunds although its comment says 1- or 3-year only (`BillingService.cs:98-114`).

Keep the UPI claim as a fallback, but do not let it activate automatically. A typed reference [is not proof](https://gridlines.io/blogs/?p=4893) unless checked against the statement, and sources on this are vendor blogs with no fraud-rate data. Close the known holes: enforce one pending claim in the API, expire old claims, match amounts exactly, and show the rejection reason to the owner.

Renewal is prepaid plans' weak point, because nothing renews by itself and no reminder reaches the shop today. Send automatic reminders with a pay link, by WhatsApp or SMS plus the in-app banner, before expiry and during grace. Competitors' reminder cadences are undocumented, so measure your own: I would start at 15, 7 and 1 days before expiry. The Hindi screen should show the rupee total, expiry date and "no auto-deduction" before payment, and translate failure messages too. Evidence for Hindi uplift is [thin and vendor-sourced](https://razorpay.com/blog/vernacular-checkout-by-razorpay-accept-payments-from-your-customers-in-their-language/), but the cost is small.

## Monthly Autopay is a second project with a price problem

The rules are workable. All plans are under the ₹15,000 limit, so renewals need no PIN after setup, per a summary of the [RBI E-mandate Framework, 2026](https://www.scconline.com/blog/post/2026/04/24/rbi-issues-digital-payments-e-mandate-framework-2026/). That framework also requires a pre-debit notice at least 24 hours ahead, and customers can withdraw at any time. NPCI limits execution to non-peak hours with [one attempt and three retries](https://www.scconline.com/blog/post/2025/07/30/upi-changes-starting-august-1-ncpi-guidelines-upi-api-usage-2025/). So let the gateway run retries, keep entitlement through a grace window, treat revocation as a webhook-driven state, and fall back to a one-time link. Read the full RBI text before building; only a summary was reviewed. Sources also conflict on who sends the notice ([RBI's earlier text](https://www.rbi.org.in/Scripts/NotificationUser.aspx?Id=12341) says the issuer, [Razorpay's blog](https://razorpay.com/blog/master-recurring-payments-upi-autopay-guide/) says the merchant).

The economics decide whether to sell it. Cashfree's page does not settle whether ₹7.5 + ₹5 both apply per debit, which gives this range before GST:

| Monthly price | If ₹5 per debit | If ₹12.5 per debit |
|---|---|---|
| ₹59 | 8.5% | 21% |
| ₹199 | 2.5% | 6.3% |

If the higher reading holds, I would not offer Basic at ₹59 by Autopay. Sell monthly from ₹99 or ₹199 only, or raise the Basic monthly price. Monthly also needs mandate and customer fields, event handling and a renewal path, none of which exist (`Subscriptions.cs:83-120`). Vendor Autopay success claims such as [92%+](https://www.rocketpay.co.in/blog/what-is-upi-autopay-mandate) have no stated method, so run a pilot before relying on them.

## Merchant and compliance setup comes before code

Gateway onboarding is the first dependency. Razorpay's sole-proprietor document set is PAN, address proof, bank details and two business proofs, and GST is not a universal requirement ([Razorpay docs](https://razorpay.com/docs/payments/business-types-kyc-documents/)), though [its blog](https://razorpay.com/blog/documents-required-for-payment-gateway) says some proprietors may need it. Registration appears optional up to ₹20 lakh of all-India turnover for inter-state service suppliers ([Notification 10/2017](https://taxheal.com/notification-no-102017-integrated-tax.html)), and SaaS is [taxed at 18%](https://india-briefing.com/news/gst-compliance-for-saas-and-cloud-computing-in-india-explained-39021.html/) once registered. Confirm this with a CA, including the SAC code, where sources conflict.

Decide on GST-inclusive pricing now. An all-in number suits kirana owners and keeps 1-year plans under ₹2,000, but it cuts net revenue: inclusive ₹1,999 yields ₹1,694.07 before gateway fees. Capture an optional GSTIN at checkout if registered. Publish refund and grievance details on the site, following the [E-Commerce Rules 2020](https://www.scconline.com/blog/post/2020/07/24/consumer-protection-e-commerce-rules-2020-comes-into-force-no-cancellation-charges-on-consumers-cancelling-after-confirming-purchase-read-notification/) disclosure expectations, even if shops may not count as consumers.

| Phase | Scope | Done when |
|---|---|---|
| 0 | Quotes, KYC, CA advice on GST, refund policy | Vendor chosen, prices decided |
| 1 | Gateway checkout in My plan, order states, webhook, idempotency, claim fixes | Shop converts with no admin action |
| 2 | Post-signup plan choice, trial credit, automatic offer, referral field, agent pay links | New shop can pay on day one |
| 3 | Renewal reminders with pay links | Renewal rate measured |
| 4 | Autopay pilot on selected monthly plans | Net margin after failed debits is known |

## Conclusion

The hard part is not payment technology. Phases 1 and 2 mostly reuse existing billing logic, while the real decisions are commercial: whether prices include GST, whether paying early keeps trial days, and whether ₹59 monthly can exist at all. A practical order is to start phase 0 this week, since written quotes alone can reshape the plan.

The largest unknown is shop behaviour, not vendor fees. Khatabook and OkCredit publish no clear subscription, and a 2023 report said [Khatabook hit limits in paid services](https://entrackr.com/?p=100698), so a ledger alone is a directional warning sign for paid demand. Instrument every step from day one (plan viewed, order created, paid, failed, renewed), and then A/B test the "Buy now" option and pricing. Those numbers will soon be worth more than anything public.
