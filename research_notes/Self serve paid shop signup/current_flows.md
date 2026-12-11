# Current paid-plan flows in Grocery Khata

Scope: code read on 2026-11-01, branch `feature/phase1-walking-skeleton`, working tree including uncommitted changes (`BillingEndpoints.cs` and `Subscriptions.cs` are modified, so line numbers may move after commit). Nothing was run: no app, tests or production settings were checked. Citations are repo-relative `file:line`. Abbreviations: `API` = `backend/src/GroceryKhata.Api`, `FE` = `frontend/src`.

## Can an owner buy a plan in the app today? What are the exact steps, and what is manual?

### Takeaway
Partly. An owner can choose a plan, get a price and send a UPI reference in the app, but no plan starts until a billing admin manually checks the bank statement and confirms. Only yearly-type terms (1, 3 or 5 year) can be claimed, and the pay button appears only if `Billing:UpiId` is configured.

### Cited Findings
**Entry points**
- My plan is at route `/plan`, and the menu item shows for owners only — `FE/App.tsx:229`, `FE/App.tsx:257-258`.
- A Home banner links to it in the trial's last 7 days and during grace, hold or Free — `FE/screens/HomeScreen.tsx:194-205`.
- A gated feature answers HTTP 402 with "Open My plan to upgrade" — `API/Billing/BillingEndpoints.cs:555-561`. No explicit `402` branch was found in `FE` (searched for `=== 402`, `PaymentRequired`).

**Owner steps (all in `FE/screens/MyPlanScreen.tsx`)**
1. Pick a plan; Free is disabled — lines 86-103.
2. Pick a term. Monthly is listed only if `monthlyAvailable` is true — line 33, lines 108-119.
3. Optionally apply an offer via `POST /v1/subscription/quote` — lines 52-56, 122-127.
4. Tap the `upi://pay` deep link with payee, amount and a note containing the plan code and shop slug — lines 36-38, 140. If no UPI ID is set, the app shows "Pay the Grocery Khata team (cash or UPI) and they will record it" — line 141; `FE/i18n/en.ts:604`.
5. Pay in the UPI app, then type the UTR by hand — lines 142-146.
6. Send the reference via `POST /v1/subscription/claims` — lines 58-63, 147.
7. Wait; a "pending" note is shown — lines 79-83.

**Server side of a claim**
- Claims are owner-only; viewing and quoting are open to any shop member — `API/Billing/BillingEndpoints.cs:77-80`.
- Validation: plan and term required, Monthly refused, UTR 6-30 ASCII letters/digits — `BillingEndpoints.cs:137-141`.
- Amount comes from the server quote, not the client — `BillingEndpoints.cs:143, 155-159`.
- A UTR already on a non-rejected claim or on any payment gets 409 — `BillingEndpoints.cs:149-153`.
- "Nothing changes until confirmed" — `API/Billing/Subscriptions.cs:168-171`.

**Manual steps**
- A billing admin sees pending claims with Confirm and Reject buttons — `FE/screens/PlatformBilling.tsx:116-125`; routes are at `BillingEndpoints.cs:86-87`.
- Confirm marks the claim and calls `BillingService.RecordAsync`, which sets plan, term and paid-until, adds a payment with invoice number, counts offer use and applies the referral bonus — `BillingEndpoints.cs:227-239`; `API/Billing/BillingService.cs:51-96`.
- The admin's check is against the bank statement, outside the app — `Subscriptions.cs:168-171`; `SubscriptionWatch.cs:239`. No bank-statement import was seen in the billing code.
- Admins can also record cash, UPI or bank money directly, with an override amount — `BillingEndpoints.cs:199-225`; `PlatformBilling.tsx:201`.

**Timing rules once confirmed**
- The paid period starts now, or at the current paid-until if renewing early — `BillingService.cs:56`.
- Trial is evaluated after paid status, so paid status wins from the moment of confirmation — `Subscriptions.cs:324-338`.

**Plans and prices (seed defaults; admins can change them, and live values were not checked)** — `Subscriptions.cs:342-368`

| Plan | Code | Monthly | 1 yr | 3 yr | 5 yr total |
|---|---|---|---|---|---|
| Basic | basic | 59 | 499 | 1099 | 1699 |
| Silver | silver | 99 | 999 | 2299 | 3499 |
| Gold | pro | 199 | 1999 | 4499 | 6999 |

The 5-year price is charged a fifth per year — `Subscriptions.cs:26, 50`.

### Inferences
- Time to activate depends entirely on admin availability, so a shop can pay and still be on the old plan for hours or days.
- A shop that pays mid-trial for a lower plan loses both Gold access and its remaining trial days as soon as it is confirmed, because `start` ignores `TrialEndsAt`. This could discourage early conversion.
- The `upi://` link probably does nothing useful on desktop browsers, and no QR code exists in `MyPlanScreen.tsx`. Not tested.
- The app cannot confirm that the UTR matches the money, the payer or the amount; that rests wholly on the admin.

### Gaps
- Whether `Billing__UpiId` is set in production. `deploy/env.example:18` leaves it blank, and blank means no pay button.
- Real volumes of claims and average confirmation time (no production data read).

## Can a brand-new shop choose a paid plan at signup?

### Takeaway
Not by itself. Self-signup has no plan, offer or payment step and always lands on a 30-day Gold trial. The only join-with-a-plan path is an approved field agent's visit, which then needs admin approval and separate payment confirmation.

### Cited Findings
**Self-signup**
- The form collects shop name, area, type, name, phone and password, and posts to `/v1/auth/sign-up` — `FE/screens/AuthScreen.tsx:12, 30, 85-95`.
- The server creates the shop and owner and issues a session immediately — `API/Identity/AuthService.cs:29-68`. A shop row needs no approval to start: `ApprovedAt` null means "not looked at yet" — `API/Shops/Shop.cs:55-56`; the README says the shop's own billing works from the start — `README.md:146`.
- The trial is computed from dates: no row means `TrialEndsAt = shop opened + TrialDays` (default 30) — `Subscriptions.cs:262, 287-303`. Trial runs on `pro` (Gold) — `Subscriptions.cs:337-338`.
- `SignUpRequest` has no plan or term field, only an optional `ReferralCode` — `API/Identity/AuthModels.cs:7`.
- **Referral mismatch:** the backend accepts a code (`AuthService.cs:56-64`), and My plan tells owners to share it ("Sign up karte waqt mera code daalo") — `FE/i18n/en.ts:609-610`. But the signup form has no referral field and does not send one — `AuthScreen.tsx:12, 30`; the only `FE` uses of `referralCode` are display and the UPI note.
- `WELCOME299` (Basic year one at 299, new shops only) is seeded — `Subscriptions.cs:365-368` — but is typed manually in My plan after signup; signup never mentions it.

**Agent registration**
- A person applies at `/agent` (`FieldAgents.cs:146`); admins approve (`FieldAgents.cs:151`). Only approved agents can register shops — `API/Agents/ShopRegistrations.cs:183-191`.
- The agent submits shop details, GPS, a front photo, owner details, plan, term and payment mode (cash, UPI + UTR, or later), plus an SMS consent code from the owner — `ShopRegistrations.cs:236-333`; `FE/screens/AgentShops.tsx:74, 182-191`.
- Amount is the plan's list price; registrations have no offer field — `ShopRegistrations.cs:142-145, 296-298`.
- A shop review admin approves. This creates the user, shop and owner membership, and the shop "starts on the usual trial until the payment is confirmed" — `ShopRegistrations.cs:364-399`.
- A billing admin then confirms the payment, which calls `RecordAsync` — `ShopRegistrations.cs:426-450`. Confirm requires status Approved plus payment Received — line 434.
- For `Later`, nothing links the chosen plan to the shop afterwards; it goes to My plan like any other shop — `ShopRegistrations.cs:123, 326-327, 369-399`.

**Admin-opened shops:** a test shows a billing admin opening a shop for a shopkeeper who signs in by one-time password — `backend/tests/GroceryKhata.Api.Tests/BillingTests.cs:144-145`. The endpoint itself was not read.

### Inferences
- The fastest self-serve path today is: sign up, then menu, My plan, pay UPI, enter UTR, wait for admin. Nothing guides a new owner there until the trial's last week unless they find the menu item.
- Agent cash and UPI flows already hold the data shape a paid signup would need (plan, term, amount, payment status), but they are tied to `AgentId`, GPS, photo and consent code, so they are not directly reusable for self-signup.

### Gaps
- Whether a public pricing page or marketing site links into signup with a plan. `marketing/` was excluded from this inventory.
- Whether the agent form hides Monthly. The backend does not refuse it (`ShopRegistrations.cs:264, 296-298`); the term list at `AgentShops.tsx` around line 172 was not read in full.

## What happens when payment fails, a claim is rejected, or a plan expires?

### Takeaway
There is no payment-failure handling because the app never sees the payment. A rejected claim disappears from the owner's screen with no reason shown. Expiry is date-driven: 7 days' grace, then Free features with data kept, and nobody at the shop is messaged automatically.

### Cited Findings
**Payment failure**
- The UPI link is a plain anchor with no callback or status polling — `MyPlanScreen.tsx:36-38, 140`.
- No failed or abandoned payment state exists: claim states are Pending, Confirmed, Rejected — `Subscriptions.cs:161-166`.
- If the money leaves but no UTR is sent, the app has no record of it.

**Claim rejected**
- Rejection stores status, decider and a note, default "Payment not found in the bank statement." — `BillingEndpoints.cs:241-254`.
- The shop's view loads only the Pending claim — `BillingEndpoints.cs:116-118`. `SubscriptionView` has no claim history — `BillingEndpoints.cs:23-27`. So the note reaches admins (`ShopBillingAsync`, line 196) but not the owner.
- No notification code exists in `RejectAsync` or `ConfirmAsync`.
- A rejected UTR can be resent, since the duplicate check excludes Rejected — `BillingEndpoints.cs:149`.

**Pending-claim behaviour**
- The one-pending-claim rule is UI-only (`MyPlanScreen.tsx:147`); the API does not refuse a second pending claim with a different UTR — `BillingEndpoints.cs:134-163`.
- UTR duplicates are checked in code only; the `UpiRef` index is not unique — `API/Persistence/AppDbContext.cs:304`.
- Pending claims have no expiry in the code read.
- Confirm does not re-check offer validity or limits — `BillingEndpoints.cs:237` passes the stored offer. `Uses` increases only at record time — `BillingService.cs:81-84`.

**Agent payment problems**
- Payment status has only None, Received, Confirmed; there is no rejected state — `ShopRegistrations.cs:127-136`. A reported payment that never arrives has no exit except staying Received.
- `RejectAsync` for a registration has no money handling — `ShopRegistrations.cs:401-423`.
- Agent UTRs get reviewer warnings only for repeats among registrations, and are not checked against claims or payments — `ShopRegistrations.cs:266, 487`.

**Expiry**
- Order of evaluation: hold, complimentary, paid, grace (paid-until + 7 days), trial, Free — `Subscriptions.cs:314-338`.
- Grace keeps full plan access — `Subscriptions.cs:226-227, 331-334`.
- Free keeps the shop's data; paid features answer 402 — `BillingEndpoints.cs:539-552`. The customer cap is 100 — `Subscriptions.cs:344`; `BillingEndpoints.cs:564-576` blocks new customers while existing ones stay.
- A test covers khata staying open after trial — `BillingTests.cs:59-60`.
- **Reminders:** the enum comment says "reminders go out" (`Subscriptions.cs:226`), but the daily 9:30 IST job only files suggestions for admins and "sends nothing to shops by itself" — `SubscriptionWatch.cs:55-60, 122-137`. The shop's only signal found is the in-app banner — `HomeScreen.tsx:198`.
- A busy expired-trial shop may get a suggested 14-day extension, approved by an approver or super admin — `SubscriptionWatch.cs:126-129, 195-206`.

**Refunds and holds**
- Refunds are admin-only, within 7 days, not for Monthly; they shorten paid-until — `BillingService.cs:102-126`.
- The doc comment says 1- or 3-year refunds, but the code excludes only Monthly, so a Year5 payment passes — `BillingService.cs:98-101, 111-114`.
- Refund does not undo a referral bonus or offer use (not present in `RefundAsync`), and it records no gateway reversal.
- Hold drops the shop to Free until released — `BillingEndpoints.cs:297-320`.

### Inferences
- An owner whose claim is rejected sees the pending note vanish with the plan unchanged. Expect support calls.
- A claim pending when a trial ends leaves the paying shop on Free features until confirmed.
- A concurrent double submit of one UTR could produce two claims, because the check is not backed by a unique index. Low likelihood, but real money.

### Gaps
- Whether any WhatsApp or SMS plan reminder exists outside the files read. `SubscriptionWatch.cs` says it sends none, and no plan-reminder sender was seen, but every messaging file was not read.
- Whether customers-page screens handle the 402 gracefully (generic error display not traced).

## What payment gateway or AutoPay code exists?

### Takeaway
None that works. There are only placeholders: a `Gateway` enum value, an `AutoPayEnabled` flag, and "coming soon" copy. No gateway SDK, order creation, payment webhook, mandate or subscription-charge code was found.

### Cited Findings
- A repo-wide search (excluding build output, migrations, `marketing/`, `research_notes/`, `reports/`, lockfiles) for Razorpay, PhonePe, Cashfree, Paytm, Stripe, webhook, mandate and `PaymentGateway` found no payment integration. Hits were UPI app names used to parse expense text (`FE/screens/ExpensesScreen.tsx:82-83`, `API/Ledger/Expenses.cs:267`), the WhatsApp webhook (`API/Planner/WhatsAppOrders.cs:77-93`) and an unrelated CSS constant.
- `PaymentMethod.Gateway` exists — `Subscriptions.cs:122-128`; the reference comment mentions "gateway ID" — line 143; a Hindi label exists — `FE/i18n/hi.ts:655`. No code found sets it.
- `AutoPayEnabled` defaults false — `Subscriptions.cs:259-260` — and is only passed to the client as `MonthlyAvailable` — `BillingEndpoints.cs:125`.
- It is not in `deploy/env.example`, which has only `UpiId`, `PayeeName` and `BillLinkKey` for billing — lines 10, 18-19.
- **Turning the flag on would not enable monthly:** the UI then offers Monthly but shows only "coming soon" text — `MyPlanScreen.tsx:33, 135-136`; `en.ts:602`. The claim API still refuses it — `BillingEndpoints.cs:138`. Monthly can only be recorded by an admin (`RecordAsync` handles it at `BillingService.cs:59`).
- `Subscription` has no mandate, customer or provider-subscription fields, and no renewal job — `Subscriptions.cs:83-120`. The only background job here is `SubscriptionWatch`.
- Useful existing webhook pattern: WhatsApp's HMAC body check — `WhatsAppOrders.cs:93, 228`.
- Reusable foundation: `QuoteAsync` for server-side pricing and `RecordAsync` for activation, invoice number, offers and referral — `BillingService.cs:12-96`.
- GST invoices are configurable, and bill links are HMAC tokens — `Subscriptions.cs:251-257`; `API/Billing/Invoices.cs:25`.

### Inferences
**Gaps blocking a shop from paying by itself to join or convert**
1. No gateway order, verification or webhook, so no instant activation (`ConfirmAsync` is the only claim route to `RecordAsync`).
2. No plan or payment step in self-signup (`AuthModels.cs:7`, `AuthScreen.tsx`).
3. No AutoPay or mandate model, so monthly plans cannot be sold self-serve.
4. No failed, pending-gateway or abandoned payment state; a gateway flow would need one, plus idempotency. `RecordAsync` has none itself, and `SubscriptionPayment.Reference` has no unique index (`AppDbContext.cs:292-293`).
5. No owner-facing rejection or failure message, and no automatic reminders.
6. No referral field in the signup form, despite in-app promises.
7. Trial remainder is not credited on an early purchase.
8. `RecordAsync` has no proration: a plan change during a paid period switches `PlanCode` and appends time (`BillingService.cs:56, 71`).
9. Invoice numbering counts rows (`BillingService.cs:146-153`). The unique index would turn a race into an error, which matters more with automated concurrent payments.
10. Hard-coded 30 and 7 days bypass config in referral signup and admin counts (`AuthService.cs:62`; `BillingEndpoints.cs:455`; `SubscriptionWatch.cs:109-110, 228`), so changing `TrialDays` or `GraceDays` gives inconsistent results.

Reuse points for a build: keep `RecordAsync` as the single activation path, add `PaymentMethod.Gateway` flows behind it, and keep UPI claims as a fallback.

### Gaps
- Which gateway suits this (pricing, UPI AutoPay limits, onboarding) was out of scope for this codebase inventory.
- Test coverage: `BillingTests.cs` has 7 test methods, including the UPI claim happy path (lines 26-27). No rejected-claim test was seen among its test names; `ShopRegistrationTests.cs` and `FieldAgentTests.cs` were not read.
- `AgentPerformance.cs` was sampled only. Commission depends on registration payment fields (line 103, line 157), so any change to payment confirmation should be traced there.
