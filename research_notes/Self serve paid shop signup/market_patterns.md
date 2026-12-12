# Paid-plan patterns in Indian shop billing and khata apps (as of 1 Nov 2026)

Evidence note: most sources are vendor pages, aggregators or search-result extracts. Google Play listings, the Vyapar pricing page body and the Dukaan help page could not be read in full (404, truncated or 403). No app was installed and no live checkout was observed, so in-app prompts, reminders and expiry screens are largely unverified. Vendor claims are labelled. Dated pages are dated; undated vendor pages were read on 1 Nov 2026.

## How do Vyapar, myBillBook, Khatabook, OkCredit and Dukaan handle trials, checkout, reminders and expiry?

### Takeaway
The two billing-first apps (Vyapar, myBillBook) publish short or unstated trials, annual-led pricing and assisted sales. The khata-first apps (Khatabook, OkCredit) publish no clear subscription and earn elsewhere or do not disclose how. Reminder and expiry behaviour is almost entirely undocumented publicly.

### Cited Findings
**Vyapar**
- Vendor: 7-day free trial with all premium features — [Vyapar FAQ](https://vyaparapp.in:443/faq) (search extract). The search extract of the pricing material also says the Android app is free and ties the trial to the Windows desktop app — [Vyapar accounting pricing](https://vyaparapp.in/accounting-pricing).
- Conflict: PricingSaaS records no free tier and no trial on its tracked page — [PricingSaaS](https://pricingsaas.com/companies/vyapar); Capterra lists a trial, no free version and no card required — [Capterra](https://www.capterra.com/p/180579/Vyapar/pricing/).
- Vyapar's pricing page metadata carries the call to action "Download Free Trial Pack!" — [Vyapar pricing](https://vyaparapp.in/pricing).
- Plans are Gold and Platinum across Mobile, Desktop and Desktop + Mobile, all billed annually, tracked at $2.92 to $11.67 per month on 26 Oct 2026 with listed annual discounts of about 33-48% — [PricingSaaS](https://pricingsaas.com/companies/vyapar). Prices were cut about 10% on 22 Jun 2026 and restored on 6 Jul 2026, per the same tracker. This looks like a time-limited sale, but that is my reading.
- Rupee prices are not verified. One third-party source says about ₹3,399 per year for desktop and ₹4,010 for desktop + mobile — [search results via itforsme/accountune; unverified](https://accountune.com/vyapar-vs-accountune-vs-mybillbook).

**myBillBook**
- Vendor: first-time users get a free trial by downloading the mobile app; length is not stated. Plus ₹3,490 per year, Pro ₹3,990 per year, Pro Max from ₹570 per month billed annually. Monthly-equivalent prices are shown beside higher struck-style prices (₹291 next to ₹403; ₹333 next to ₹665). Multi-year plans are advertised as saving up to 65%. All plans carry a "7 days money back guarantee". Payment by card, net banking, UPI and wallets — [myBillBook pricing](https://mybillbook.in/pricing).
- G2 gives a 14-day trial — [G2 discussion](https://g2.com/products/mybillbook/discuss). This is unconfirmed by the vendor. Trial eligibility is tied to an unused mobile number — [myBillBook blog](https://mybillbook.in/blog/?p=738).
- Vendor terms: a discretionary "no-cost, limited-access" free plan exists; monthly and quarterly plans auto-renew unless cancelled; annual and multi-year plans stay valid until the stated expiry date; refunds are 7 days on Base Subscriptions only, excluding monthly, quarterly, add-ons and renewals; requests go through the helpline and may take up to 20 working days. Data after expiry is not addressed — [cancellation policy, undated](https://mybillbook.in/web/cancelation-policy).

**Khatabook**
- No vendor price found. G2 says no pricing is provided — [G2](https://www.g2.com/products/khatabook/pricing); SoftwareSuggest's $1 per month listing is doubtful — [SoftwareSuggest](https://www.softwaresuggest.com/khatabook/pricing).
- Entrackr (2023) said the firm had found the limits of paid services to its target users and was betting on lending. This comes from a search extract; the article could not be reopened — [Entrackr](https://entrackr.com/?p=100698).
- Biz Analyst, its acquired Tally companion, had 80,000 paid users in 2021 and reported FY25 revenue of ₹14.4 Cr — [Business Standard](https://business-standard.com/amp/article/companies/fintech-start-up-khatabook-acquires-biz-analyst-for-10-million-121032500070_1.html); [Inc42](https://inc42.com/company/biz-analyst/financials/). So part of its paid base came through a different, more accountant-like product.
- FY24 revenue: about ₹103-114 Cr, sources differ — [YourStory](https://cwv.yourstory.com/2024/11/ms-dhoni-backed-khatabook-clocks-rs-1027-cr-revenue-cuts-losses-7-in-fy24); [Inc42](https://inc42.com/company/khatabook/financials/).

**OkCredit**
- No subscription, trial or pricing found. FY25 operating revenue ₹23.3 Cr, up 64%, net loss ₹23.2 Cr — [Inc42](https://inc42.com/buzz/tiger-global-backed-okcredit-narrows-fy25-loss-by-34-to-inr-23-cr/?login=1). The revenue mix was not seen.
- Merchants often first meet the product through a payment reminder, with two organic merchants per paid acquisition (2019 investor write-up) — [Lightspeed](https://lsvp.com/stories/empowering-indias-60m-offline-merchants/).

**Dukaan** (online-store builder, not a billing or khata app, so a weak comparator)
- Header call to action is "Start free"; monthly/yearly toggle labelled "UPTO 60% OFF" — [Dukaan pricing](https://mydukaan.io/pricing). Plan prices could not be read.
- Trial: 7 days per one comparison site — [ecomm.design](https://ecomm.design/?p=37456). Listed prices conflict widely — [SoftwareSuggest](https://www.softwaresuggest.com/dukaan/pricing); [Techjockey](https://techjockey.com/detail/dukaan).

### Inferences
- Annual prepaid is the anchor price for billing apps, with the discount as the main sales device. Prepaid annual also avoids mandates, since myBillBook applies auto-renew language only to monthly and quarterly plans.
- A phone-number-keyed trial is a simple anti-abuse pattern that suits OTP signup.
- Khatabook and OkCredit suggest that a pure ledger is hard to sell as a subscription. Paid value sits closer to GST billing, multi-user and desktop. This is directional, not proven.

### Gaps
- Reminder cadence and channels (push, SMS, WhatsApp, calls) for all five: no public documentation found.
- What happens to data and features at expiry for Vyapar, myBillBook and Dukaan. Reviews searched showed no clear lockout evidence, only general data-loss and support complaints — [Capterra](https://www.capterra.com/p/180579/Vyapar/reviews/). A hands-on test with a real device is needed.
- Current Khatabook paid offering, and whether OkCredit has any paid plan.

## Is there a choice between a free trial and paying at signup? What upgrade prompts are used?

### Takeaway
Both paths are publicly available at myBillBook (trial via app, direct purchase on the web) and appear available at Vyapar, but I found no vendor presenting them as an explicit choice at signup. Visible prompts are discount-led.

### Cited Findings
- myBillBook shows priced plans beside "Sign up for free", with "Talk to Sales" on Pro and Pro Max and a "Book Free Demo" header button — [myBillBook pricing](https://mybillbook.in/pricing).
- Tailor-made plans via the sales team are offered, per the same page.
- Observed public prompt types: annual discount, higher reference price, multi-year saving, money-back guarantee — [myBillBook pricing](https://mybillbook.in/pricing); yearly "UPTO 60% OFF" — [Dukaan pricing](https://mydukaan.io/pricing); listed annual discounts — [PricingSaaS on Vyapar](https://pricingsaas.com/companies/vyapar).
- Feature gating by tier is visible: printing themes, desktop, godowns, e-way bills, users — [myBillBook pricing](https://mybillbook.in/pricing).

### Inferences
- A money-back guarantee can serve as the bridge for buyers wanting to pay immediately: pay now, with reassurance, rather than choose between two abstract options.
- Offering "try free" and "buy now" side by side would be a small differentiator, but is untested in this market on the evidence found.

### Gaps
- In-app paywalls, feature-lock moments and countdown banners were not observed. Install-based screen capture is needed.

## What evidence exists on trial length, card-less trials, conversion in India, and agents versus self-serve?

### Takeaway
No India-specific or shop-owner conversion data was found. Global SaaS benchmarks say card-required trials convert roughly 2-4x better per trial but draw far fewer signups. They come from vendors and do not transfer cleanly. Hiring evidence shows Vyapar relies on people, not only self-serve.

### Cited Findings
- First Page Sage (86 SaaS companies, Q1 2022-Q3 2025, as relayed): no-card trials 18.2% to paid, card-required 48.8%; visitor-to-trial 8.5% vs 2.5% — [Visionary Marketing roundup](https://visionary-marketing.co.uk/blog/saas-free-trial-conversion-statistics-2026). Search extract; attribution of the sub-figures among roundup pages was not rechecked.
- Softletter via Userpilot: about 25% no-card vs about 50% card-required — [Userpilot](https://userpilot.com/blog/?p=1723).
- Secondary posts give 8.9% vs 31.4%, with attribution split between ChartMogul and Adapty; treat as unverified — [mean.ceo](https://blog.mean.ceo/?p=11198).
- One worked example has no-card trials giving 27% more customers from the same traffic; another source calls net pipeline comparable — [LeadSync](https://leadsync.me/blog/ditching-credit-card-requirements-for-free-trials/). Exact page attribution is approximate.
- Observed trial lengths: Vyapar 7 days (vendor); myBillBook 14 days (G2, unconfirmed); Dukaan 7 days (third party) — sources above. All card-less on available evidence, but only Capterra states this, for Vyapar.
- Vyapar job posts cover field sales to retailers, wholesalers and distributors, channel partners, and telesales demos — [field sales](https://vyaparapp.keka.com/careers/jobdetails/28490); [inside sales partner](https://vyaparapp.keka.com/careers/jobdetails/110165); [Field Partner role, entity unconfirmed](https://jobs.theindiajobs.com/c/Simply-Vyapar-Apps-Pvt-Ltd/jobs/field-partner-executive-vyp8hmm4v1). It also acquired NeoDove, a SaaS startup — [Bar and Bench](https://www.barandbench.com/dealstreet/vertices-acts-on-vyapar-acquiring-saas-startup-neodove).
- Scale and cost context: Vyapar FY25 operating revenue about ₹69 Cr, cash down 93% to ₹6 Cr, loss ₹63 Cr per headline (filings-based) — [Entrackr](https://entrackr.com/fintrackr/vyapar-posts-rs-63-cr-loss-in-fy25-cash-reserve-fades-93-10819211); Inc42 says ₹77.1 Cr — [Inc42](https://inc42.com/company/vyapar-app/financials/). Over 1 lakh paying customers (2022) — [Business Standard](https://www.business-standard.com/article/news-cm/indiamart-participates-in-series-b-investment-round-of-vyapar-122012500264_1.html); 1 crore+ users is a vendor marketing claim — [Vyapar blog](https://vyaparapp.in/blog/author/sumit-agarwal/).
- FloBiz offline share of 30% in 2024 is from an unverifiable template site — [Canvas Business Model](https://canvasbusinessmodel.com/products/flobiz-bcg-matrix). Do not rely on it.

### Inferences
- "Card-required" barely translates here: a card is uncommon friction for this audience, and the nearest equivalent is a UPI mandate at trial start. No evidence on that variant was found, so global opt-out figures should not be used as forecasts.
- The Vyapar figures imply that a large free or trial base yields a small paid share, and that assisted selling is costly. Its revenue divided by customers cannot be computed reliably because the dates differ.
- Assisted sales look like the incumbent norm, but no source separates self-serve from agent-led conversion or renewal. So "agents are necessary" is not proven.

### Gaps
- India trial-to-paid rates, renewal rates, optimal trial length, agent vs self-serve split: no reliable source. A small in-app A/B test would beat anything public.
- UPI Autopay mandate success rates: only vendor claims, such as 92%+ ([RocketPay](https://www.rocketpay.co.in/blog/what-is-upi-autopay-mandate)) and 35% higher ([Cashfree](https://cashfree.com/upi-autopay)), neither with a method.

## What are Hindi-first checkout practices?

### Takeaway
Payment gateways sell Hindi and vernacular checkout, but evidence of uplift is thin and vendor-sourced. Recurring-payment rules matter as much, since the mandate flow and bank notices are part of the experience.

### Cited Findings
- Vendor: Razorpay's Hindi checkout reported "up to Rs.50,000" more revenue on Hindi payments, an unexplained early figure — [Razorpay](https://razorpay.com/blog/vernacular-checkout-by-razorpay-accept-payments-from-your-customers-in-their-language/).
- Vendor: PayU's checkout detects language and translates the page, including error messages; no figures published — [PayU](https://payu.in/blog/bharat-checkout-easiest-way-to-grow-your-business-in-india/).
- Snapdeal (own data, date unclear): about 35% of users used vernacular options; an engagement result, not checkout — [MediaNews4U](https://www.medianews4u.com/nearly-35-users-on-snapdeal-now-use-vernacular-interfaces-to-search-and-buy/).
- RBI e-mandate rule as relayed: pre-debit notice at least 24 hours before charge, naming merchant, amount, date and time, reference and reason — [Zoho summary](https://www.zoho.com/payments/academy/payment-processing/upi-autopay-mandates-and-recurring-debits.html); the RBI PDF URL redirected and was not read. If notice delivery fails, the debit is not initiated — [Juspay docs](https://docs.juspay.io/mandates/docs/mandates/description).
- Recurring limit without extra authentication is reported as ₹15,000, with ₹1 lakh for select categories; sources were not reconciled against RBI — [Analytics Insight](https://www.analyticsinsight.net/amp/story/news/upi-autopay-explained-how-rs-1-lakh-recurring-payments-work).
- Google Play added UPI Autopay for subscriptions in India in Nov 2022 — [Google](https://blog.google/intl/en-in/products/platforms/now-pay-for-subscriptions-via-upi-on-google-play/). An undated Android Central headline says Play paused free trials in India — [Android Central](https://androidcentral.com/google-play-pressing-pause-free-trials-india-heres-why); body unread and current status unknown, so check before planning Play Billing trials.

### Inferences (design suggestions, not evidenced outcomes)
- Translate failure and error states, not only the main page; PayU's emphasis supports this.
- Show the plain rupee total, the expiry date and "no auto-deduction" (if prepaid) in Hindi before the UPI hand-off.
- Bank and UPI app screens may stay outside the app's language control. Warn the user what they will see.
- Prepaid annual via UPI avoids mandate and pre-debit complexity, at the cost of a manual renewal that needs reminders.

### Gaps
- No controlled Hindi vs English checkout test, and no study on low-literacy UPI payment behaviour, was found. Voice or assisted-checkout evidence was not found either. Hindi usage shares for the five vendors were not retrieved.
