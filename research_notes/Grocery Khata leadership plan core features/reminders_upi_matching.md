# Automatic payment reminders and automatic UPI matching to the khata

Research date: 7 November 2026. Status tags: **[PRIMARY]** means read on the regulator's, Meta's, Google's or the vendor's own page. **[SECONDARY]** means blog, law-firm or press coverage only, not confirmed from a primary source. **[VENDOR CLAIM]** means marketing wording with no method behind it. All rupee sums marked "my calculation" are arithmetic on the cited rates, not quoted prices.

Fetch caveat: pricing and policy pages were read through a summarising fetch tool, so exact wording should be rechecked before it is quoted to a customer. Meta's India rate card CSV itself was not opened.

## What exists in the repo today

### Takeaway
Reminders are manual `wa.me` links and UPI payments are typed in by hand. The pieces to build on are real (a WhatsApp Cloud API client, a signed Razorpay webhook, MSG91, background services, a UTR field), but one ledger rule directly blocks safe auto-matching: a payment with a UTR can never be reversed.

### Cited Findings
- Reminder text is built on the client from a shop-editable template, then sent by the shopkeeper through a `wa.me` link — [frontend/src/lib/reports.ts](../../frontend/src/lib/reports.ts) lines 102-111; [frontend/src/lib/format.ts](../../frontend/src/lib/format.ts) line 18.
- The reminder carries a pay-page link because WhatsApp does not open `upi://` links; the pay page uses the shop's UPI ID, and the `upi://pay` address sets `pa`, `pn`, `am`, `cu`, `tn` — [reports.ts](../../frontend/src/lib/reports.ts) lines 98-110; [StoreEndpoints.cs](../../backend/src/GroceryKhata.Api/Planner/StoreEndpoints.cs) line 53.
- The only reminder record is `Customer.LastRemindedAt`, set by a direct update with no log, no consent field and no delivery status — [LedgerEntities.cs](../../backend/src/GroceryKhata.Api/Ledger/LedgerEntities.cs) line 24; [Reports.cs](../../backend/src/GroceryKhata.Api/Ledger/Reports.cs) line 205.
- `Customer.Phone` is optional because "many khata customers are known by name only", so automatic reminders can never reach every debtor — [LedgerEntities.cs](../../backend/src/GroceryKhata.Api/Ledger/LedgerEntities.cs).
- The WhatsApp client can download media and send free-form text only. It has no template send and it serves the household order bot. Graph version defaults to v23.0 — [WhatsAppOrders.cs](../../backend/src/GroceryKhata.Api/Planner/WhatsAppOrders.cs) lines 15-70.
- Razorpay is used only for GK's own subscription money. The webhook checks the signature on the raw body, handles only `payment.captured`, and matches on a stored order — [RazorpayCheckout.cs](../../backend/src/GroceryKhata.Api/Billing/RazorpayCheckout.cs) lines 124-150.
- A manual claim flow already exists for subscriptions: the shop types a UTR, duplicates are refused, an admin confirms — [BillingEndpoints.cs](../../backend/src/GroceryKhata.Api/Billing/BillingEndpoints.cs) lines 150-175. This is the pattern to reuse for customer "I paid" claims.
- The khata is append-only with reversals. A UTR is stored on the ledger entry, must be unique per shop, and **a payment with a UTR cannot be reversed**: "A UPI payment with a bank reference can't be removed" — [LedgerService.cs](../../backend/src/GroceryKhata.Api/Ledger/LedgerService.cs) line 172; [AppDbContext.cs](../../backend/src/GroceryKhata.Api/Persistence/AppDbContext.cs) line 1306.
- MSG91 is wired for sign-in codes with a DLT-approved OTP template; live keys are empty in the example config — [deploy/env.example](../../deploy/env.example); [Otp.cs](../../backend/src/GroceryKhata.Api/Identity/Otp.cs).
- The frontend is a PWA (`vite-plugin-pwa`) with no `android` folder, so there is no native app to host a notification listener or SMS reader — [frontend/package.json](../../frontend/package.json) line 35.
- Earlier work rated reminders and UPI as "Behind" OkCredit, and listed scheduled reminders and automatic UPI matching among five basics to close, with DLT, Meta and Razorpay paperwork to start early — [competitive strategy report](../../reports/Grocery%20Khata%20competitive%20winning%20strategy.md). The automation report asked that bulk WhatsApp reminders be approved per batch — [automation report](../../reports/Agents%20and%20automation%20options.md).

### Inferences
- The UTR rule was right for hand-typed references, where a person vouched for the customer. It is wrong for machine matching: a wrong match would be permanent, and the unique index would also stop the same UTR being posted to the right customer. The UTR must move to a separate receipt record (design below).
- The shop-editable `ReminderTemplate` cannot be used for automatic WhatsApp sends, since those need pre-approved templates. Custom wording can stay on the manual path only.

### Gaps
- None of this was run; the code was only read. Whether the pay-page link works on real phones is untested.

## Reminders: WhatsApp, SMS and RCS costs, approvals and rules

### Takeaway
A WhatsApp utility template is the clear first channel at about ₹0.136 with GST, roughly half the cost of low-volume SMS, and needs no BSP because the repo already calls the Cloud API. The main risk is not price: Meta does not name payment reminders as utility, and recategorisation would raise the cost about 7.5 times.

### Cited Findings
**WhatsApp pricing and rules**
- Meta bills per delivered message by category and country. Templates can be sent any time; service messages only inside the 24-hour window — [Meta pricing](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing) **[PRIMARY]**.
- From 1 October 2026, utility templates inside an open window are charged again, and service messages are charged beyond 1,000 free per business number per month. Businesses with no payment method lost service delivery — [Meta pricing](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing) **[PRIMARY]**.
- India is not in the 1 October rate changes. Eligible India accounts must move to INR billing by 31 December 2026, or non-INR messages stop on 1 January 2027 — [Meta pricing](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing) **[PRIMARY]**.
- India rates from 1 July 2026: marketing ₹0.8631, utility ₹0.1150, authentication ₹0.1150, and service at the utility rate after the free tier — [DEV article citing Meta's INR card](https://dev.to/preciousky_45d956626d31c3/whatsapp-business-platform-pricing-in-rupees-and-the-two-things-that-change-on-1-october-2026-4ko0) **[SECONDARY]**; agreed by [ChatMaxima](https://chatmaxima.com/whatsapp-api-pricing/india/) and [MyOperator](https://myoperator.com/blog/whatsapp-business-api-pricing-india-2026). Older figures of ₹0.13 and ₹0.88 at [2factor](https://2factor.in/v3/lp/whatsapp-business-api-pricing.php) appear out of date.
- GST of 18% on top was reported in the repo's earlier report, citing [Whautomate](https://whautomate.com/whatsapp-business-api-pricing-india) **[SECONDARY]**.
- Utility must be non-promotional and specific to the user's order, account, service or transaction. Mixed or unclear content counts as marketing. An offer or discount makes it marketing — [Meta template guidelines](https://developers.facebook.com/docs/whatsapp/updates-to-pricing/new-template-guidelines) **[PRIMARY]**.
- The guidelines do not name payment reminders or statements. The nearest utility examples are a monthly billing notice and a top-up-by-date request — [Meta template guidelines](https://developers.facebook.com/docs/whatsapp/updates-to-pricing/new-template-guidelines) **[PRIMARY]**.
- Repeat misuse brings utility rate limits (at least 7 days), template restrictions (7 or 30 days) and portfolio restriction (30 days). A category review can be requested within 60 days — [Meta template guidelines](https://developers.facebook.com/docs/whatsapp/updates-to-pricing/new-template-guidelines) **[PRIMARY]**.
- Opt-in may be general rather than WhatsApp-specific, but the person must give their number and agree to messages from that particular business, which must be clearly named. Paper or in-person opt-in is allowed. Sustained low quality leads to rate limits — [Meta opt-in](https://developers.facebook.com/docs/whatsapp/overview/getting-opt-in) **[PRIMARY]**.

**BSP markups**
- A search across BSP comparison blogs reported markups of 10-40% and per-message add-ons of about ₹0.08 (AiSensy) and ₹0.07 (Interakt). The exact page for each figure was not pinned down, so treat them as indicative only; candidates are [Wappblaster](https://www.wappblaster.com/blog/whatsapp-business-api-conversation-pricing-india/) and [go4whatsup](https://go4whatsup.com/blog/aisensy-vs-wati-vs-interakt-pricing-showdown-2026/) **[SECONDARY, unverified]**. WATI's real monthly cost is put at ₹2,499-₹16,999 — [Codingclave](https://codingclave.com/blog/wati-pricing-india-2026) **[SECONDARY, vendor-affiliated]**.

**SMS and DLT**
- Three registrations are needed: entity, header and each template. Entity registration is on one operator's portal; headers and templates are reviewed per operator; the entity is then bound to the SMS provider's telemarketer chain — [Telerivet](https://www.telerivet.com/blog/india-sms-compliance-trai-dlt-registration-and-tcccpr-guide) **[SECONDARY]**.
- Jio entity registration is reported at ₹5,900 including GST, annual; template registration generally free; other guides add ₹2,500-₹3,500 yearly upkeep — [EnableX](https://www.enablex.io/insights/a-step-by-step-guide-to-dlt-registration/); [SMSGatewayHub](https://crm.smsgatewayhub.com/knowledge-base/article/jio-dlt-registration-process-2026-complete-step-by-step-guide) **[SECONDARY, sources disagree]**.
- Timelines conflict: entity 3-7 business days and header or template 1-3 days each, against 15 minutes to 72 hours (entity), up to 24 hours (header) and 24-48 hours (template) — [EnableX](https://www.enablex.io/insights/a-step-by-step-guide-to-dlt-registration/); [SMSGatewayHub](https://crm.smsgatewayhub.com/knowledge-base/article/jio-dlt-registration-process-2026-complete-step-by-step-guide) **[SECONDARY]**.
- MSG91 lists ₹0.25 per SMS at 5,000 messages, ₹0.20 at 16,500 and ₹0.18 at 30,000, plus 18% GST; custom pricing as low as ₹0.13 — [MSG91](https://msg91.com/in/pricing/sms) **[PRIMARY]**. The page does not say whether this is transactional or promotional.
- Links in SMS must be whitelisted; messages with non-whitelisted URLs have been blocked since 1 October 2024 — [SMSGatewayHub](https://www.smsgatewayhub.com/trai-regulations) **[SECONDARY]**.

**RCS**
- Airtel is reported at about ₹0.11 per message on Google's platform, with an 80:20 revenue share. This came from a search summary and the page was not opened; the likely source is [Angel One](https://www.angelone.in/news/market-updates/airtel-and-google-partner-to-bring-rcs-messaging-to-india) **[SECONDARY, unverified]**.
- Jio moved to tiered pricing in September 2026: marketing ₹0.27-0.30, transactional ₹0.25, OTP ₹0.11-0.16. One report ties this to iPhone traffic — [Inc42](https://inc42.com/buzz/jio-introduces-new-rcs-business-messaging-rates-for-iphone-users-in-india/); [Angel One](https://www.angelone.in/news/market-updates/reliance-jio-apple-start-new-rcs-pricing-for-business-messages-in-india) **[SECONDARY, scope conflicts]**.
- Reseller quotes run ₹0.32-₹0.65 — [vendor ranking](https://dmsv2.nxccontrols.in/blog/top-10-rcs-api-providers-in-india-for-business-messaging-2026) **[SECONDARY, weak source]**.

### Inferences
- My calculation: utility with GST is ₹0.1357; marketing with GST is ₹1.0185; MSG91 SMS at ₹0.25 with GST is ₹0.295.
- A reported ₹0.07 add-on would raise a ₹0.115 utility message by about 61%. Staying on direct Cloud API is worth it, since the client already exists.
- A single GK number with the shop's name in the template is the only practical start. One shop per number would need its own number and Meta setup, which a tiny shop will not do. The cost is shared risk: blocks by one shop's customers affect GK's quality rating.
- The opt-in must name the shop, and the wording should also say messages arrive through Grocery Khata. This is my reading of Meta's rule, which is silent on third parties.
- RCS should wait. Its price is unsettled, it is no cheaper than WhatsApp utility, and it adds a new approval path.
- A free `sms:` link from the shopkeeper's own phone avoids DLT, as OkCredit's free tier appears to do with the phone's SIM. It is still manual.

### Gaps
- Meta's INR rate card CSV was not opened, so the rates rest on secondary sources that cite it. GST on Meta's INR invoices is not confirmed from Meta.
- Whether a platform can send one DLT template on behalf of many shops under its own entity, or each shop must be a Principal Entity, was not confirmed. This needs a question to MSG91 or a DLT operator before SMS is promised.
- No primary tariff from the operator DLT portals was read.
- Whether Meta will actually accept a khata dues template as utility can only be settled by submitting it.

## Who should pay, what cadence and wording, and evidence on recovery

### Takeaway
GK should absorb a capped WhatsApp allowance inside paid plans and sell SMS as a top-up. Evidence supports small on-time gains from reminders and suggests personal naming of the sender matters more than clever timing. No credible Indian khata recovery figure was found; rivals' "3x" claims have no method.

### Cited Findings
- Uganda field experiment: monthly SMS three days before due date, among three treatments, gave a 7-9% rise in the probability of paying on time and about 2 fewer days late per month; younger customers responded most — [Cadena and Schoar, NBER w17020](https://www.nber.org/papers/w17020) **[PRIMARY paper abstract via search; unit (percent or percentage points) not confirmed]**. J-PAL lists 1,121 loan recipients — [J-PAL](https://www.povertyactionlab.org/print/pdf/node/1576?lang=en).
- Philippines experiment, about 1,259 new borrowers: no average repayment effect from text reminders. Messages robustly helped only when they carried the loan officer's name, and only for clients that officer had served before. Timing and gain-versus-loss framing showed no strong effect — [Karlan, Morten and Zinman](https://behavioralpolicy.org/wp-content/uploads/2017/05/BSP_vol1is2_-Karlan.pdf); [summary](https://causalclaims.trfetzer.com/paper/w17952.html) **[PRIMARY paper, read through search extract]**.
- OkCredit says automatic reminders "get you paid 3× faster", with no method, baseline or sample — [OkCredit](https://okcredit.in/en/) **[VENDOR CLAIM]**.
- Vyapar says "Recover cash 3x faster", with a calculator built on an assumed 65% efficiency gain — [Vyapar](https://api1.vyaparapp.in/free/invoice-reminder-software) **[VENDOR CLAIM]**.
- myBillBook makes no measured claim — [myBillBook](https://mybillbook.in/s/features/payment-reminders/).
- Plan prices from earlier work: Silver ₹999 and Gold ₹1,999 a year — [competitive strategy report](../../reports/Grocery%20Khata%20competitive%20winning%20strategy.md).

### Inferences
- **Who pays.** My calculation: 40 debtors at 3 reminders a month is 120 messages, ₹16.28 a month, about ₹195 a year, or roughly 20% of Silver. A 60-message monthly allowance costs about ₹98 a year, about 10% of Silver. Proposal: free plan stays manual `wa.me`; Silver includes about 60 automatic messages a month; Gold about 200; SMS is a prepaid pack. These numbers are a starting proposal. The customer of the shop never pays.
- **Sender identity.** Karlan's result argues for the shopkeeper's own name first, with Grocery Khata only as the channel. An existing relationship is exactly what a khata has.
- **Cadence** (design judgement, not evidence; khata credit has no contractual due date and these studies were on microloans):
  - Let the shop set a settle day per customer, such as salary date or weekly. With none set, use the age of the oldest unpaid entry.
  - Message 1: a polite statement one to three days before the settle day, or at 7 days of age.
  - Message 2: 7 days later if nothing was paid.
  - Message 3: 14 days after that, only after the owner taps approve.
  - Then stop automatic sends and show a "call them" task. The DuesScreen script already supports this.
  - Hard limits: at most 3 in 30 days per customer, none after a payment for 7 days, daytime only.
- **Automatic stops**, which is where GK can differ most: stop at zero balance, on an open dispute, after any part payment, on "Stop", on a shop snooze, for balances below a floor such as ₹100, and while an unmatched receipt of similar size waits in the tray. Sending "you still owe" to someone who just paid is the worst way to damage trust.
- **Weekly batch approval.** The shop sees "12 reminders ready, ₹18,400" and approves once, which matches the earlier automation report. A later "send automatically" switch can follow.
- **Wording principles:** greeting by name, the shop's name first, exact amount and date, a link to the statement so the customer can check it, a clear way to query it, no words like defaulter, no deadlines or consequences, no offers (which also breaks utility status). Hindi and English need separate templates.
- Draft utility template, untested with Meta: "Namaste {{1}}, {{2}} ke khate mein {{3}} tak aapka ₹{{4}} baaki hai. Hisab dekhne ya chukane ke liye neeche dabayein. Kuch galat lage to is sandesh ka jawab dein." Buttons: "Hisab dekhein" and "Band karein".
- **Measure it ourselves.** Hold back a random share of eligible customers per shop, and report days-to-payment and recovered rupees. A real measured number would be stronger than any rival's claim, and it needs only the reminder log.

### Gaps
- No Indian study of kirana or shop-credit reminders was found. The two trials above are microfinance instalments, so transfer to udhaar is uncertain.
- No evidence was found on how reminders affect shop-customer relationships or customer churn. This is the question most worth measuring.
- The J-PAL PDF for the Karlan study could not be decoded; figures come from the paper's extracted text and the search summary.

## Legal limits: TRAI and DPDP

### Takeaway
SMS is tightly regulated through DLT, consent and whitelisted links. DPDP's main duties begin on 13 May 2027, so consent records should be built now rather than retrofitted. Who is the fiduciary for customer numbers, the shop or GK, needs a lawyer's answer.

### Cited Findings
- The TCCCPR Second Amendment was notified on 12 February 2025. It reserves 140-series numbers for promotional calls and 1600-series for service and transactional calls, and bars ordinary 10-digit numbers for telemarketing — [TRAI press release](https://trai.gov.in/sites/default/files/2025-02/PR_No.11of2025.pdf) **[PRIMARY]**; [TRAI regulation](https://www.trai.gov.in/sites/default/files/2025-02/Regulation_12022025.pdf) **[PRIMARY, not read in full]**.
- Consent for completing an ongoing transaction lasts 7 days. Implied consent for service or transactional messages lasts only as long as the contract. A sender cannot seek fresh consent for 90 days after an opt-out — [PIB](https://www.pib.gov.in/PressReleasePage.aspx?PRID=2102413&reg=48&lang=2) **[PRIMARY]**; [Saikrishna](https://www.saikrishnaassociates.com/strengthening-consumer-protection-by-trai-amendment-to-the-tcccpr/) **[SECONDARY]**.
- The amendment refers to a ₹2 lakh financial disincentive for a first offence plus suspension and blacklisting; the full schedule was not confirmed — [TRAI press release](https://trai.gov.in/sites/default/files/2025-02/PR_No.11of2025.pdf).
- Headers carry -P, -S, -T or -G suffixes — [SMSGatewayHub](https://www.smsgatewayhub.com/trai-regulations) **[SECONDARY]**.
- A 2026 "Third Amendment" on AI detection appears in one blog with no official source found — [Punjab Exams](https://punjabexams.com/articles/trai-spam-rules-2026-update/) **[UNVERIFIED]**.
- DPDP Rules were notified on 13-14 November 2025 with an 18-month path. Notice, security safeguards, breach intimation and data-principal rights apply from 13 May 2027 — [JSA](https://www.jsalaw.com/wp-content/uploads/2025/11/JSA-Prism-InfoTech-November-2025-DPDP-Rules.Final_.pdf) **[SECONDARY, law firm]**; [Rules on PIB](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf) **[PRIMARY, not read in full]**.
- Notice must be standalone, in plain language, and give the data, purpose, and how to withdraw or complain — [SCC Online](https://www.scconline.com/blog/post/2025/12/26/digital-personal-data-protection-rules-2025-key-highlights/) **[SECONDARY]**.

### Inferences
- An unpaid khata balance plausibly fits "service" messaging, but the TRAI consent limits show that a reminder to a lapsed customer with a long-stale balance is the weakest case. Keep an explicit recorded consent for every automatic send, on every channel.
- A per-customer consent record (who, when, how, which shop, wording version, withdrawn when) satisfies Meta, helps with TRAI and prepares for DPDP. "Stop" should be honoured across all channels at once, with a 90-day no-re-ask rule.
- The shop likely decides why and when to contact the customer, which points to the shop as fiduciary and GK as processor, but GK's own number and scheduler blur this. Terms and privacy documents will need updating.
- Do not let reminders turn into offers. That would change both the Meta category and the TRAI class.

### Gaps
- Whether DPDP's "legitimate uses" cover a shop reminding a debtor was not confirmed; my search did not reach that text.
- Whether TRAI's rules reach WhatsApp at all was not confirmed from a primary source. Treat WhatsApp consent as required anyway, because Meta requires it.
- No research was done on harassment or debt-collection law for non-lender small creditors. RBI recovery rules for lenders were not checked for relevance.

## UPI matching: the routes compared

### Takeaway
No official route gives all of zero fee, the shop's existing QR and a machine-grade feed. Gateways give certainty but cost far more than the plan price on everyday amounts. Reading payment-app notifications on a shop's Android phone is the only route that keeps the existing QR at no fee, but needs a native app and carries unresolved Play policy risk.

### Cited Findings

**The fee backdrop changed in September 2026**
- A UPI MDR framework was issued: zero up to ₹2,000, up to 0.4% on person-to-merchant payments above ₹2,000, capped at ₹300 from ₹75,000 — [Medianama](https://www.medianama.com/2026/11/223-npci-defends-upi-mdr-charges-supreme-court/); [SCC Online on NPCI's FAQ](https://www.scconline.com/blog/post/2026/09/16/npci-released-upi-mdr-faqs-explained/) **[SECONDARY; the NPCI circular itself was not found]**.
- It was due on 15 October 2026 and has been postponed, with no new date in NPCI's 3 November affidavit. A Supreme Court petition challenges the framework and the Section 10A amendment — [Medianama](https://www.medianama.com/2026/11/223-npci-defends-upi-mdr-charges-supreme-court/) **[SECONDARY]**. PayU says it was deferred on 13 October to "immediately post Diwali" — [PayU](https://payu.in/blog/upi-mdr-2026-what-the-new-charge-means-for-businesses/) **[SECONDARY]**. Some explainers still state the old date as live — [Insights](https://www.insightsonindia.com/2026/09/16/upi-merchant-discount-rate-mdr-framework-2026/).
- Small merchants under P2PM receiving up to ₹1 lakh a month pay zero; GST registration is not required — [Medianama](https://www.medianama.com/2026/11/223-npci-defends-upi-mdr-charges-supreme-court/); [SCC Online](https://www.scconline.com/blog/post/2026/09/16/npci-released-upi-mdr-faqs-explained/). Sources differ on "UPI credits" or "UPI QR receipts". PayU alone says the move to P2M follows three consecutive months over the limit — [PayU](https://payu.in/blog/upi-mdr-2026-what-the-new-charge-means-for-businesses/).
- Merchants cannot pass MDR to consumers, and NPCI says UPI app providers may not levy platform fees — [Medianama](https://www.medianama.com/2026/11/223-npci-defends-upi-mdr-charges-supreme-court/). Existing QR codes keep working — [SCC Online](https://www.scconline.com/blog/post/2026/09/16/npci-released-upi-mdr-faqs-explained/).

**Route comparison**

| Route | Fee to shop | Shop KYC | Settlement | Keeps existing QR? | Identifies the customer? | GK touches funds? | Verdict |
|---|---|---|---|---|---|---|---|
| Gateway link or dynamic QR per reminder (Razorpay, Cashfree, Paytm, PhonePe) | Razorpay: UPI "Zero MDR" but 2% platform fee; UPI QR 0.99%; 18% GST on fee; no setup or AMC ([Razorpay](https://razorpay.com/pricing/)). Cashfree: 1.95% block that appears to include UPI, unclear ([Cashfree](https://www.cashfree.com/payment-gateway-charges/)) | Full merchant onboarding; see RBI section | Cashfree festive terms T+1 by 8 pm; instant at 0.30% ([Cashfree](https://www.cashfree.com/payment-gateway-charges/)). Razorpay not confirmed | No: new VPA, runs beside the old QR | Yes, per link | No, if each shop is its own merchant | Paid option only |
| Per-customer virtual UPI ID (Razorpay Smart Collect, Cashfree Auto Collect) | Razorpay: lower of 1% or ₹10 ([Razorpay](https://razorpay.com/pricing/)). Cashfree: not listed, ask sales ([Cashfree](https://www.cashfree.com/payment-gateway-charges/)) | Same | Same | No, but one fixed ID per customer | Yes, by design; `customer_id`, `payer_vpa` ([Razorpay docs](https://razorpay.com/docs/api/payments/smart-collect-2/fetch-payments-upi/)); auto-mapped with `AMOUNT_COLLECTED` webhook ([Cashfree](https://docs.cashfree.com/docs/collect-reconcile-payment)) | No, same condition | Best paid option, strongest on large tickets |
| Merchant PSP or soundbox feed | PhonePe fee not published ([PhonePe](https://developer.phonepe.com/offline-integration/integration-guide)) | Via PSP | Via PSP | Unclear. PhonePe QR needs store and terminal onboarding; nothing confirms an existing QR can be attached ([PhonePe FAQ](https://developer.phonepe.com/offline-integration/faqs/integrated-static-qr-faqs)) | Only by amount and time; UTR and bank details can be enabled; payer name and VPA not confirmed | No | Partnership, one PSP at a time |
| Bank statement import (shop uploads) | None | None | Not applicable | Yes | Weak; narration varies by bank | No | Good daily safety net |
| Account Aggregator feed | No public price found | Consent per shop | Not real time | Yes | Weak | No, but a regulated FIU is needed | Rejected for now |
| Android notification listener | None | None | Near real time when the phone is on | Yes | Partly: payer name where the app shows it | No | Best free automation, after a native app |
| Android SMS reading | None | None | Near real time | Yes | Weak; bank SMS rarely names payer clearly | No | Fallback, policy-heavy |
| Screenshot read by AI | AI cost only | None | Manual | Yes | Customer self-identifies | No | Evidence for a claim, never proof |

**Gateway details**
- Razorpay's QR API supports `single_use` or `multiple_use`, fixed or open amounts, and up to 15 notes. Partners act for a sub-merchant through the `X-Razorpay-Account` header — [Razorpay partner QR docs](https://razorpay.com/docs/partners/aggregators/partner-auth/qr-codes.md) **[PRIMARY]**.
- Razorpay's older virtual-account QR FAQ says one QR cannot take payments from different customers, a payment succeeds only at the full expected amount, and extra payments are refunded — [Razorpay FAQ](https://razorpay.com/docs/payments/payment-methods/upi-qr/faqs.md) **[PRIMARY]**. This differs from the open-amount QR above; test which applies.
- `virtual_account.credited` signals credit into a customer identifier. Docs show a bank-transfer sample only, so the UPI payload needs a sandbox check — [Razorpay webhooks](https://razorpay.com/docs/webhooks/smart-collect/) **[PRIMARY]**.
- Razorpay's pricing page lists Payment Links and Smart Collect as included yet also lists fees, so the page is internally inconsistent — [Razorpay](https://razorpay.com/pricing/).
- Paytm documents webhook and status API for dynamic QR. Static QR needs the customer to type the amount, and no static-QR or soundbox feed for third parties was found — [Paytm](https://business.paytm.com/docs/dynamic-qr-code-payments) **[PRIMARY]**.

**PhonePe provider route**
- PhonePe has a "Provider or Aggregator" model for POS and billing providers using a Provider ID. Onboarding runs through an account manager, not self-serve — [PhonePe](https://developer.phonepe.com/offline-integration/integration-guide) **[PRIMARY]**.
- Static QR callbacks arrive within 5 seconds with three retries — [PhonePe callback](https://developer.phonepe.com/offline-integration/integrated-static-qr/staticqr-s2s-callback-api) **[PRIMARY]**. The list API returns up to 10 successful transactions per window, and each terminal maps one-to-one to a QR ID — [PhonePe FAQ](https://developer.phonepe.com/offline-integration/faqs/integrated-static-qr-faqs) **[PRIMARY]**.

**Account Aggregator**
- Only entities regulated by financial-sector regulators can be FIUs. A fintech without a licence must get one or partner with a regulated entity — [Fold](https://docs.fold.money/introduction-to-aa-for-fintechs) (April 2023); [ecorpit](https://ecorpit.com/account-aggregator-integration-fintech-builders-2026/) **[SECONDARY]**. RBI's FIU direction is at [RBI](https://www.rbi.org.in/Scripts/BS_ViewMasDirections.aspx?id=12558) (not read in full).

**Android and Play limits**
- Play's SMS exceptions list "SMS-based financial transactions" (UPI, verification) and "SMS-based money management" (budget tracking), with READ_SMS and RECEIVE_SMS eligible, subject to review. Exceptions may be temporary and need core functionality with no alternative — [Play Help](https://support.google.com/googleplay/android-developer/answer/10208820?hl=en) **[PRIMARY]**. Budget apps must not take non-financial SMS data — same page.
- Apps must declare these in Play Console; ineligible apps must remove the permissions — [Play Help](https://support.google.com/googleplay/android-developer/answer/9047303) **[PRIMARY]**. A newer page is marked as a policy preview — [Play Help](https://support.google.com/googleplay/android-developer/answer/17225965).
- A notification listener needs a manifest-declared service with `BIND_NOTIFICATION_LISTENER_SERVICE` — [Android reference](https://developer.android.com/reference/android/service/notification/NotificationListenerService) **[PRIMARY]**.
- Android may restrict settings for some installs until the user allows them; Google's page gives accessibility as the example and does not mention notification access — [Android Help](https://support.google.com/android/answer/12623953) **[PRIMARY]**.

**UPI protocol limits**
- P2P collect requests ended on 1 October 2025, while merchant collect continues — [Outlook Business](https://www.outlookbusiness.com/news/npci-to-stop-upi-p2p-collect-requests-from-oct-1-to-combat-fraud) **[SECONDARY reporting NPCI's 29 July 2025 circular]**.
- Developers report `upi://` links to personal VPAs failing or showing risk warnings, and conclude that the payee must be a merchant VPA — [Kodular forum](https://community.kodular.io/t/problem-in-accepting-payments-via-upi/189810); [archived Stack Overflow](https://kiwix.lema.org/stackoverflow.com_en_all_2023-11/questions/67167943/upi-deeplink-not-working-as-hyperlink-but-works-as-a-qr-code) **[SECONDARY, forum reports, some dated]**.

### Inferences
- My fee calculation including 18% GST on the fee, using Razorpay's listed rates:

| Payment | Standard UPI (2%) | UPI QR (0.99%) | Smart Collect (lower of 1%, ₹10) | Shop's own QR |
|---|---|---|---|---|
| ₹500 | ₹11.80 | ₹5.84 | ₹5.90 | ₹0 |
| ₹2,000 | ₹47.20 | ₹23.36 | ₹11.80 | ₹0 |
| ₹5,000 | ₹118.00 | ₹58.41 | ₹11.80 | ₹0 today; up to ₹20 if MDR starts and the shop is not exempt |

- ₹1 lakh a month collected in ₹500 payments would cost about ₹1,170-₹1,180 a month by QR or Smart Collect, about 14 times the monthly value of a ₹999 yearly plan. A gateway cannot be the default for a tiny shop. These are list rates; negotiated partner pricing may be lower.
- The ₹10 cap makes Smart Collect attractive for hardware and paint, GK's chosen lead trade: it is about 0.24% with GST at ₹5,000.
- Per-customer IDs have a hidden benefit: a customer can save "Sharma Store khata" in their app, and every later payment self-identifies.
- If MDR starts, the gap narrows for shops above the exempt limit, because large khata settlements often exceed ₹2,000. GK must not add a surcharge option or a feature that splits payments to dodge the threshold. Diwali falls on about 8 November 2026 by my calendar knowledge, so a start date could come soon; check before finalising.
- `upi://` links to personal IDs may be why reminders fail silently. The pay page should always show the QR and a copy button too, and should prefer a shop's merchant VPA. Paying someone from the same phone by QR needs "scan from gallery", so an image save is useful.
- Paise tagging is a cheap identifier for the free route: a pay page could prefill ₹1,320.07 for one customer and ₹1,320.03 for another, so the amount itself points to the customer in a notification or statement. The ledger records what was actually paid. This is my idea and is untested; customers may find it odd, and it only works when the amount is not retyped.
- Reading notifications on-device and sending only amount, time, reference and payer name to GK is the most defensible form. Limit it to an allow-list of payment apps and state this in the Play listing and consent screen.
- Notification route reliability depends on battery savers killing services, app wording changes, and more than one phone receiving alerts. So the daily statement import remains the check that nothing was missed.
- Screenshots can be edited, so they should support a claim only. They should never post money on their own; this matches the repo's stance that "the bank holds the proof".

### Gaps
- **Most important unknown:** I found no Play policy text on notification access for reading payment alerts. Real approval odds must be tested with a small internal or closed-track release, or asked of Google.
- Whether Razorpay's 2% "platform fee" on UPI squares with NPCI's stance on platform fees is unresolved. NPCI's statement names UPI app providers, not payment aggregators. Whether gateway fees sit on top of MDR is also unknown.
- The NPCI circular, its number, and the formal P2PM definition were not found.
- Razorpay's standard settlement cycle, partner revenue terms and any minimum volume were not confirmed.
- Whether a shop's existing PhonePe, Paytm or BharatPe QR can be attached to a provider feed was not answered. Ask each PSP directly. BharatPe, Pine Labs and Google Pay for Business were not researched.
- Whether Paytm or PhonePe gives payer name in their merchant app notifications was not verified on a device.
- Direct bank APIs for small current accounts were not researched. AA per-fetch pricing was not found.
- Cashfree's UPI rate and virtual UPI ID pricing need a sales quote.

## RBI payment aggregator rules and touching funds

### Takeaway
GK should never receive or hold customer money. Each shop must be its own merchant of a licensed aggregator, with GK only sending API calls and reading webhooks.

### Cited Findings
- A PA aggregates customer payments for merchants and settles collected funds to them. Non-bank PAs need RBI authorisation, must be companies, and need ₹15 crore net worth at application, rising to ₹25 crore by the end of the third financial year — [RBI Master Direction, 15 Sept 2025](https://rbi.org.in/scripts/BS_ViewMasDirections.aspx?id=12896) paras 4(i), 5, 6(a) **[PRIMARY]**.
- Payment gateways that provide technology only are outside scope — [RBI](https://rbi.org.in/scripts/BS_ViewMasDirections.aspx?id=12896) para 10(g) **[PRIMARY]**.
- For merchants with annual turnover up to ₹40 lakh, an alternative due-diligence route applies: PAN or Form 60 verified, Contact Point Verification (physical check of address or place of business), and a certified copy of one officially valid document — [RBI](https://rbi.org.in/scripts/BS_ViewMasDirections.aspx?id=12896) paras 13(b), 4(b) **[PRIMARY]**.
- Non-bank PAs may use agents only for digital KYC and assisted V-CIP, and keep final responsibility — [RBI](https://rbi.org.in/scripts/BS_ViewMasDirections.aspx?id=12896) para 15 **[PRIMARY]**.
- Non-bank PAs hold collected funds in a separate escrow account — [RBI](https://rbi.org.in/scripts/BS_ViewMasDirections.aspx?id=12896) para 16 **[PRIMARY]**.
- Non-bank firms had to apply by 31 December 2025 — [Mondaq](https://www.mondaq.com/india/financial-services/1706010/rbi-master-direction-2025-compliance-mandate-for-payment-aggregators-and-pa-p-deadline) **[SECONDARY]**.
- Razorpay Route puts linked accounts under a platform's control. Linked accounts have a 24-hour cooling period and 2-working-day settlement, and must themselves serve customers — [Razorpay Route](https://razorpay.com/docs/payments/route/linked-account/?preferred-country=IN) **[PRIMARY]**.

### Inferences
- Under Route, money would enter GK's account before transfer to shops. That looks like aggregation, so it should be avoided even if technically offered. Use the sub-merchant route with `X-Razorpay-Account`. This needs legal review.
- GK's field agents could help with paperwork, but para 15 limits the PA's use of agents to digital KYC and V-CIP. Any agent help must be under Razorpay's process, not GK's own KYC.
- Free routes (notifications, statements, claims) never touch funds, because GK only reads evidence the shop provides.
- The CPV step means gateway onboarding may be slow for a tiny shop. This is another reason not to make it a prerequisite for matching.

### Gaps
- How long real sub-merchant onboarding takes for a tiny proprietor, and whether Razorpay accepts unregistered shops under GK's partner account, was not confirmed.
- The Direction text as fetched does not mention UPI or QR specifically, so its reach over P2PM QR providers was not settled.

## How rivals collect today, and their weaknesses

### Takeaway
OkCredit is the one to beat on the headline claim, and it claims automatic reminders plus automatic posting. No rival publicly explains matching for money that arrives outside their own link or QR, an unknown-payer tray, or undo. That is the opening, though none of this was tested hands-on.

### Cited Findings
| Rival | Reminders | Collection and posting | Visible weakness |
|---|---|---|---|
| OkCredit | Automatic SMS; one-tap WhatsApp with link ([OkCredit](https://okcredit.in/en/)). Timing, frequency and wording undisclosed ([OkCredit](https://okcredit.in/payment-reminder-app)). Free tier SMS uses the phone's SIM; ₹99 per 30 days adds "unlimited transaction SMS" ([pricing](https://okcredit.in/pricing)) | QR in reminder, posts "automatically" to the khata; mechanism, fees and settlement undisclosed ([OkCredit](https://okcredit.in/en/)) **[VENDOR CLAIM]** | Claims cover payments from the reminder only. A user review cites needing internet in weak networks ([Techjockey](https://www.techjockey.com/detail/okcredit)) |
| Khatabook | Links by SMS or WhatsApp ([Play listing](https://play.google.com/store/apps/details?id=com.vaibhavkalpe.android.khatabook&hl=en)) | Own QR after KYC and a linked bank; physical QR takes 7-8 days ([Khatabook](https://khatabook.com/blog/get-your-free-khatabook-qr-code-delivery-at-home/)). Blog says no charges ([Khatabook](https://khatabook.com/blog/khatabook-app-features/)). Ledger update known only from a third party ([Barcoder](https://docs.barcoder.ai/docs/wallets/khatabook)) | Needs its own QR at the counter; reviews conflict on who can collect ([G2](https://www.g2.com/products/khatabook/reviews)) |
| Vyapar | Per-party schedule, bulk send, polite or strict tone, WhatsApp "from your own number", SMS through its gateway ([Vyapar](https://api1.vyaparapp.in/free/invoice-reminder-software)) | Links and dynamic QR; "Collect Online" described as auto-reconciling (Vyapar marketing page seen in search, likely [this one](https://vyaparapp.in/invoicing-software), not opened) **[VENDOR CLAIM]** | Invoice-centred; tone escalation is manual; plan and cost not stated |
| myBillBook | SMS 3 days before or on due date; WhatsApp manual and web only ([myBillBook](https://mybillbook.in/s/features/payment-reminders/)) | QR on invoices from a linked UPI ID ([myBillBook](https://knowledge.mybillbook.in/articles/2485225-how-to-display-qr-code-on-invoice-and-collect-payments)). Status changes only when a payment is recorded | No automatic matching found; needs due dates on invoices |
| PhonePe Khata, Paytm Business Khata | Paytm: due dates and automated reminders, undated report ([Inc42](https://inc42.com/buzz/not-concerned-with-paytms-business-khata-says-khatabook-as-paytm-launches-ledger-product)) | PhonePe requires a merchant invite, and customers settle in the Stores section ([PhonePe](https://cms.phonepe.com/en/myhelp/local-stores-and-shops/khata/how-does-khata-work-phonepe)) | Locked to one app, though they own the payment data, which makes them the larger long-term threat |

### Inferences
- OkCredit's reminder shows a UPI ID, which suggests the shop's own ID, but that alone could not post automatically. There may be a gateway or a partner behind it. This is speculation; a test account is the way to learn.
- The realistic daily case is a customer scanning the shop's counter QR, not tapping a link. Rival pages do not address this. Winning that case is GK's strongest technical claim.
- Trust features that rivals do not advertise and GK can offer: receipt shown to the customer, wrong-match undo with a visible trail, reminder pause when money may have arrived, and disputes already built into the customer view.

### Gaps
- No rival app was installed or tested. Play Store review searches returned nothing useful on failed auto-posting, so the actual reliability of rival automation is unknown.
- OkCredit's collection-explainer page returned 404.
- Vyapar's "own number" WhatsApp mechanism is not explained.

## Recommended route for a tiny shop, and the matching design

### Takeaway
Build one evidence-and-matching engine with several feeds, not one payment integration. Default tiny shops to their existing QR at no fee, using pay-page claims and statement import first, then an Android notification reader. Offer per-customer gateway IDs as a paid "certain match" option, mainly for larger-ticket trades.

### Cited Findings
- Supporting facts are cited above: gateway fees ([Razorpay](https://razorpay.com/pricing/)), virtual IDs ([Cashfree](https://docs.cashfree.com/docs/collect-reconcile-payment)), PA limits ([RBI](https://rbi.org.in/scripts/BS_ViewMasDirections.aspx?id=12896)), the UTR reversal block ([LedgerService.cs](../../backend/src/GroceryKhata.Api/Ledger/LedgerService.cs)), and the claim pattern ([BillingEndpoints.cs](../../backend/src/GroceryKhata.Api/Billing/BillingEndpoints.cs)).
- Razorpay advises validating signatures against the raw body, which the repo already does — [Razorpay webhooks](https://razorpay.com/docs/webhooks/smart-collect/); [RazorpayCheckout.cs](../../backend/src/GroceryKhata.Api/Billing/RazorpayCheckout.cs).
- PhonePe recommends cross-checking amount and using its list API when a callback is missing — [PhonePe troubleshooting](https://developer.phonepe.com/offline-integration/response-capturing-api/troubleshooting-callback-payment-status) **[PRIMARY]**.

### Inferences
Everything in this subsection is my proposed design and sequencing. The thresholds are starting points to tune on real shop data.

**Phased route**

| Phase | Feed | Approvals | Result |
|---|---|---|---|
| 1. No vendors | Pay page with QR, copy ID, prefilled amount and an "I have paid" claim with optional UTR; bank or UPI statement CSV or PDF import; screenshot as attachment | None | Tray, matching, undo and reminder pause all work; proves the engine |
| 1 in parallel | WhatsApp template reminders with batch approval | Meta business verification, templates, INR billing by 31 Dec 2026 | Automatic reminders go live |
| 2. Native Android | Notification reader, allow-listed apps, on-device parsing | Play review; test early on a closed track | Free near-real-time match on the existing QR |
| 3. Paid | Razorpay partner sub-merchant with per-customer virtual ID or reusable QR | Razorpay partner terms; shop KYC and CPV | Certain match for shops that accept the fee |
| 4. Partnership | PhonePe provider, others if offered | Account manager deal | Official feed, if existing QRs can attach |

SMS DLT should follow only after confirming the multi-shop sender question, because the OTP route already needs an entity and may share it. AA and RCS stay out for now.

**Data model: separate evidence from money**
- `IncomingReceipt` is append-only evidence: shop, source (gateway, notification, statement, claim, screenshot), amount, time, UTR, payer name or hashed VPA, raw hash, trust level. Unique on shop plus UTR when a UTR exists, and on a source fingerprint otherwise, so the same payment arriving by notification and statement merges into one receipt.
- `ReceiptAllocation` is append-only: receipt, customer, amount, ledger entry, method (auto, tapped, manual), confidence, user, reason. Several allocations can split one receipt.
- `LedgerEntry` stays the only source of balances. It gains a receipt link. The unique `UpiRef` rule moves to the receipt, and the hard block on reversing UTR entries is replaced with "may be reversed only to move or return a receipt, with a reason". The money stays provably received; only its owner in the books changes.
- `PayerAlias` maps a hashed VPA, phone or name to a customer, learned only from a shop's confirmed match, and stays private to that shop.
- `ReminderLog` and `CustomerConsent` replace the single `LastRemindedAt` as the source of truth.

**Confidence levels**

| Level | Evidence | Action |
|---|---|---|
| Certain | Signed gateway webhook on a customer-specific ID or link | Post automatically; undo available |
| High | Known alias, or unique paise tag, plus a live feed, and the amount does not exceed balance | Post automatically only if the owner opts in; otherwise one tap |
| Medium | Amount equals balance or the pay-link amount within 72 hours, one candidate only | Suggest; one tap |
| Low | Several candidates or name only | Show ranked options |
| None | No candidate | Unknown tray |
| Claim or screenshot alone | Customer's word | Shop confirms; never automatic |

**Cases**
- **Partial payment:** post what was received, against the customer, oldest entries first in display only. The balance falls, a receipt goes out, and a reminder pause applies. No "invoice settled" logic is needed, since the khata is a running balance.
- **Overpayment:** post it in full and show an advance. Check whether the ledger and credit logic accept a negative balance before building.
- **One payment for two customers**, such as a family: split allocation.
- **Unknown payer:** the receipt sits in a tray with a daily nudge. Options: match, create new customer, mark as a counter sale so it is not chased, or mark as not khata. Most UPI receipts will be ordinary sales, so the feed must never push everything into the khata; the tray should default to quiet handling for amounts with no candidate.
- **Double recording:** a cashier may already have typed the payment by hand or offline. Before posting, look for a manual UPI entry with the same amount within a set window, then link the receipt to it rather than adding a second entry.
- **Undo:** within the existing 15-minute window, staff may undo; later, the owner must give a reason, as now. Undo adds a reversal and frees the receipt back to the tray. A move adds a reversal and a new payment entry, both linked to the receipt. Because a reversal cannot be reversed, a second correction is a fresh allocation.
- **Refund or failed payment:** gateway refund events add a reversal automatically. A receipt seen in a feed and later reversed by the bank gets the same treatment, and it alerts the owner.
- **Customer visibility:** the customer's khata view shows the receipt and any move with the reason. Corrections stay honest, and existing disputes can be raised against them.
- **Links to reminders:** any receipt in the tray whose amount is near a customer's balance pauses that customer's next reminder for 48 hours.

**Webhook and job safety:** verify signature on the raw body, store the raw event first, process idempotently, keep per-shop routing by account ID, and run a daily pull to catch missed webhooks. A daily reconcile compares receipts to allocations and flags gaps, extending the nightly balance check.

**Claims GK could safely make once proven:** "Works with your existing QR." "No fee on the free route." "Every automatic entry can be traced and undone." Avoid "100% automatic" and any recovery multiple until measured.

**Actions to start now:** Meta business verification and templates; confirm INR billing; submit one Hindi and one English dues template to learn the category; ask MSG91 about multi-shop DLT; ask Razorpay for partner pricing and sub-merchant KYC steps; ask PhonePe about the provider route and existing QRs; test `upi://` links on real phones with personal and merchant IDs; take legal advice on the DPDP roles and the Route risk; watch for the MDR date.

### Gaps
- The share of a tiny shop's UPI receipts that are khata payments rather than sales is unknown, and it decides how noisy the tray will be. Pilot data is needed.
- Match accuracy for each feed is unknown until tested on real statements and notifications. Thresholds above are untested.
- The wording of bank statements and app notifications was not sampled. Parser effort cannot be sized yet.
- Whether the ledger permits a negative balance for advances was not checked in this review.
