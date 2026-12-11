# Let shops pick paid, keep the floor

Grocery Khata should add a plan-choice step straight after signup showing Basic, Silver and Gold, with a smaller "30 din free try karein" link, and it should remove Free as a visible option for every shop, not only paid ones. Free should not be deleted: it should stay as a hidden internal floor, shown to owners as "Plan khatam / Limited mode", because the billing logic and hold both depend on it and removing it could lock shopkeepers out of ledgers of money owed to them. This is a smaller job than it sounds. No admin or owner can select Free today, so "disable Free" mostly means changing what shops see and what a lapsed shop gets. Three of the four plan surfaces already offer paid plans only, and self-signup is the one with no picker. No new subscription status is needed: a first release needs no migration, and a second adds two nullable columns to remember the choice. Until a gateway exists, choosing a paid plan still ends at UPI, a typed UTR and admin confirmation, so the screen must not imply the plan has started. Two questions need your decision: whether "disable Free" means anything stricter than this, and whether paying mid-trial keeps the trial days. All findings come from reading the code on 1 November 2026 with uncommitted changes included; nothing was run, line numbers may move, and production settings and shop counts were not checked.

## Self-signup is the only surface without a plan picker

The gap is narrower than "add plan selection". Citations below are repo paths, with `API` for `backend/src/GroceryKhata.Api` and `FE` for `frontend/src`.

| Surface | Today | Gap |
|---|---|---|
| Self-signup | No plan, always a 30-day Gold trial (`FE/screens/AuthScreen.tsx:12, 30`; `API/Identity/AuthService.cs:29-68`) | No picker and no route to payment |
| My plan | All on-sale plans shown, Free is a disabled card, Basic is the default (`FE/screens/MyPlanScreen.tsx:23, 87-103`) | Ignores any earlier choice |
| Agent registration | Plan and term required, Free refused (`API/Agents/ShopRegistrations.cs:171, 296-298`) | A "later" payment loses the plan after approval |
| Admin Open Shop | Optional paid plan, blank means trial (`FE/screens/PlatformScreen.tsx:332-348`) | No reference input visible; people are added before payment |
| Admin Take payment | Paid plans only (`FE/screens/PlatformBilling.tsx:172, 239-303`) | None |

The agent gap is a real bug. Approval opens the shop on the usual trial, and only `Received` payments can be confirmed. A `Later` registration has status `None`, so it can never be confirmed (`API/Agents/ShopRegistrations.cs:326-327, 364-368, 434`). Open Shop has a smaller version: people are added while the shop is still on trial Gold, so a shop bought on Basic can start with more helpers than Basic allows (`API/Shops/PlatformEndpoints.cs:176-185`; `API/Shops/ShopPeople.cs:30-35`).

The picker belongs after signup, not on the signup form. `/v1/subscription` needs a shop member, and no public plans endpoint appeared in the billing routes, though that search was not exhaustive. The session already exists once signup finishes (`API/Identity/AuthService.cs:67`), so a post-signup step needs no new public API. It also creates the account before taking money, which means a payment always has a shop to attach to. The market gives little guidance. myBillBook shows priced plans beside "Sign up for free" with a 7-day money-back guarantee ([myBillBook](https://mybillbook.in/pricing)), but I found no vendor offering the two as an explicit choice at signup, so this flow is untested here.

## "Disable Free" should mean hidden, never deleted

Free is reached today only by dates running out or by hold. My plan disables the card, Move to plan omits it and the server refuses it (`API/Billing/BillingEndpoints.cs:400-403, 429-430`). Status is computed in a fixed order: hold, complimentary, paid, 7-day grace, trial, Free (`API/Billing/Subscriptions.cs:314-338`). `Compute` always returns an entitlement, its fallback is the Free row, and hold uses that row too (`API/Billing/Subscriptions.cs:309-317`).

I recommend four rules, which need your confirmation. First, Free is never a choice: remove the card for all shops, since it was never selectable, and leave the server rules alone. Second, Free survives as the floor: keep the `free` row, `SubscriptionStatus.Free` and `Compute`, but never tell an owner they are "on Free". Third, a lapsed shop that has paid sees a renew-first screen with its last plan preselected and one button, while keeping floor access. Fourth, trial is one-time: a shop that has paid must not return to it. Today it can, because after grace a paid shop drops back to Trial if `TrialEndsAt` is still ahead (`API/Billing/Subscriptions.cs:331-338`). Fix this by skipping the trial branch when `PaidUntil` is set, or by ending `TrialEndsAt` in `RecordAsync`.

Removing the floor is the reading to avoid. The core ledger is largely ungated: only seven `RequireFeature` uses were found, in `Reports.cs`, `Trades.cs` and `BillPhotos.cs`, though other gate styles were not counted. The customer cap blocks adding only, and existing khata stays open (`API/Billing/BillingEndpoints.cs:564-576`). A test and the app's own copy both promise this (`backend/tests/GroceryKhata.Api.Tests/BillingTests.cs:59-60`; `FE/i18n/en.ts:586`). Returning 402 on ledger routes would block recording dues and break customers' khata links, and it would make the data-access promise false. Vendor practice at expiry is undocumented, so no competitor norm argues for a lockout. myBillBook keeps a discretionary limited-access free plan, and its terms do not address data after expiry ([myBillBook](https://mybillbook.in/web/cancelation-policy)).

If you want a harder line, gate new paid features rather than read access or existing dues. Trial shops that never pay would be the largest group affected, though the count is unknown. The more immediate risk is silent lapse: no automatic reminder reaches shops (`API/Billing/SubscriptionWatch.cs:55-60`), and a lapsed Gold shop's bills lose GSTIN because that depends on the `gst` feature (`API/Ledger/LedgerService.cs:614`). Add reminders before tightening anything.

Hiding Free must not hide a shop's real state from admins. Admin status lists, filters, the plans editor and the briefing count should keep Free. The admin `planName` lookup already uses a list with Free filtered out, so a Free shop displays the raw code `free` (`FE/screens/PlatformBilling.tsx:172, 182, 212`). The Plans API can keep returning Free with the filter in the client, or filter it and update `BillingTests.cs:21`.

## Three small phases deliver this without a new status

Phase A needs no gateway and no migration. After sign-up, `AuthScreen.tsx:30` routes to a new `ChoosePlanScreen` or `/plan?pick=1`. `MyPlanScreen.tsx:23-24` then reads plan and term from the route instead of hard-coded `basic` and `year1`. Cards at line 87 filter out `free`, with the Free branches at lines 93, 100 and 106 removed, and a lapsed shop defaults to its last paid plan. Copy changes at `en.ts:581, 586, 618` and their `hi.ts` twins, keeping the promise that khata and data stay open; line 618 also still says "Basic and Pro" where the app says Gold. The API should refuse a second Pending claim, a rule only the client enforces today (`BillingEndpoints.cs:134-163`). `ChoosePlanScreen` routing in `FE/App.tsx` still needs reading.

Phase B adds one migration: nullable `ChosenPlanCode` and `ChosenTerm` on `Subscription` (`API/Billing/Subscriptions.cs:83-120`). Signup accepts the choice and creates the row, which must set `TrialEndsAt`, since that line is hard-coded to 30 days inside the referral branch only (`AuthService.cs:62`). Agent approval copies plan and term into the chosen fields, fixing the "later" loss (`ShopRegistrations.cs:393-396`). `SubscriptionView` exposes the choice, so My plan, the Home banner and the admin panel can say "Silver chuna hai, payment baaki". "Pending payment" is then derived from the stored choice plus the existing Pending claim, so no status is added. Open Shop gets its reference input, and people-adding moves after payment or the plan joins `CreateShopRequest`. Apply the uncommitted `BillGstinAndCancel` migration first; conflicts with it were not checked.

Phase C is gateway checkout, in which a verified webhook calls `RecordAsync`, the single activation path. Prepaid yearly plans suit this: one-time gateway cost is about 2.3% at list rates ([Razorpay](https://razorpay.com/pricing/)), and myBillBook applies auto-renew only to monthly and quarterly plans ([myBillBook](https://mybillbook.in/web/cancelation-policy)). Vendor choice should wait for written quotes that cover UPI one-time and Autopay rates, because no gateway code exists yet. Phases A and B ship usefully first, but activation time still depends on admin availability. So keep the trial underneath as the safety net: a shop that picks Silver and pays by UPI keeps working while its claim waits.

A no-trial model is a much larger change and I do not recommend it before a gateway exists. `Compute` would return limited mode from day one, and new shops would wait on an admin before the app was useful.

## Choosing a plan exposes date and upgrade bugs to fix first

Direct selection sends more shops through paths that were rarely used, so several edge cases become more visible.

| Problem | Evidence | Recommended fix |
|---|---|---|
| Paying mid-trial on a lower plan ends Gold at once and loses trial days | `BillingService.cs:56` | Start at `max(now, TrialEndsAt)`, or at least warn on the pay step |
| A higher plan bought during a paid period stacks time with no proration, so remaining days take on the new plan | `BillingService.cs:56, 71-73` | Charge a pro-rata difference, or handle upgrades by admin first |
| A refund of the first payment shows Grace on the refunded plan for up to 7 days, then Trial if days remain | `BillingService.cs:123`; `Subscriptions.cs:331-338` | Decide the refund state; I suggest neither Gold trial nor grace |
| `WELCOME299` is reusable after a refund | `BillingService.cs:34, 70` | Count refunded rows the same way in both paths |
| A referral bonus survives a refund, so a shop can stay Active 30 days | `BillingService.cs:86-91, 121-123` | Reverse the bonus |
| A referrer on Gold trial is pushed down to a Basic comp for 30 days | `BillingService.cs:133-142` | Skip or defer the comp during trial |
| A held shop can pay and stay held | `BillingEndpoints.cs:134-163`; `BillingService.cs:51-96` | Refuse payment, or warn |
| Paid days burn during a comp | `Subscriptions.cs:319-329` | Decide policy |

Move to plan should stay a correction tool, not become an upgrade path. It changes only the plan code, keeps dates, takes no money, writes no payment or invoice and has no reason field (`API/Billing/BillingEndpoints.cs:394-427, 41`). A billing admin can therefore move a Basic ₹499 shop to Gold for its whole term, with the activity log as the only trail, and whether that log records the from and to plans was not read. Require a reason and a confirmation stating that no money is taken. Who may grant free upgrades is your policy call.

Move also has a bug. The panel treats `grace` as paid and shows the button (`FE/screens/PlatformBilling.tsx:185, 328`), while the server requires `PaidUntil > now` and returns 409 (`BillingEndpoints.cs:416-423`). Moving also drops a Year5 locked renewal price, and invoices keep the old plan (`BillingService.cs:22-25, 74-79`).

One small kindness is worth considering: treat a Pending claim as a few days of extra grace, so a paying shop does not go limited while waiting for an admin. A fake UTR could abuse it, but the cost of a few days is small.

## Conclusion

The request sounds like a pricing change, but the decision underneath is about what a shop is owed when it stops paying. Separating "Free as a product" from "Free as a safety floor" resolves most of it: the product can vanish from view, while the floor protects the trust a ledger depends on. A practical order is to answer the two open questions, ship Phase A alongside the mid-trial and second-claim fixes, then add Phase B. Reminders should land before any stricter gating.

The picker changes what shops see, but it does not change who activates a plan. Until Phase C, more shops choosing paid means more claims for admins to check by hand, so watch claim wait times once Phase A ships. No India-specific data shows how many owners will pick paid over the trial link, since only global vendor-relayed SaaS benchmarks exist ([Visionary Marketing](https://visionary-marketing.co.uk/blog/saas-free-trial-conversion-statistics-2026)). Log which option each new shop chooses from day one, because that number will settle whether the trial link deserves to stay.
