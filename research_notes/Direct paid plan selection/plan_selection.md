# Direct paid plan selection: file:line design

Scope: code read on 2026-11-01, branch `feature/phase1-walking-skeleton`, working tree including uncommitted changes (line numbers may move). Nothing was run; production settings and data were not checked. Abbreviations: `API` = `backend/src/GroceryKhata.Api`, `FE` = `frontend/src`. Sources are repo files, cited as `file:line`. The screenshot was not available to me; its message text was matched to `FE/i18n/admin.ts:155`.

## Where can a plan be chosen today, and where is it missing?

### Takeaway
Three of the four surfaces already have a paid-only picker. Self-signup is the only one with none. The real gaps are that the agent "pay later" choice is lost, and that My plan does not start from any earlier choice.

### Cited Findings

| Surface | Today | Evidence | Gap |
|---|---|---|---|
| Self-signup | No plan. Always a 30-day Gold trial | `FE/screens/AuthScreen.tsx:12, 30`; `API/Identity/AuthService.cs:29-68` | No picker, no route to payment |
| Admin Open Shop | Optional plan, term and method; blank means "Free trial". Billing roles only (`canBill`). Free is filtered out | `FE/screens/PlatformScreen.tsx:332-348` | Terms are 1/3/5 year; methods cash and UPI only |
| Agent registration | Plan and term are required; Free refused on server and absent from list | `API/Agents/ShopRegistrations.cs:171, 296-298`; `FE/screens/AgentShops.tsx:17, 74, 165-167` | `later` loses the plan after approval |
| My plan | All on-sale plans shown; the Free card is a disabled button; default selection is Basic | `FE/screens/MyPlanScreen.tsx:23, 87-103` | Ignores any earlier choice; owner-only claim |
| Admin Take payment | Paid plans only | `FE/screens/PlatformBilling.tsx:172, 239-303` | None |

- Open Shop makes two calls: create the shop, then record the payment. The server's `CreateShopAsync` knows nothing about plans; the comment accepts that a failed payment is re-recorded from the billing panel. — `FE/screens/PlatformScreen.tsx:303-312`; `API/Shops/PlatformEndpoints.cs:131-188`
- Open Shop has no visible reference input in the plan block, although the state has `reference` and the Take payment wizard demands a reference for UPI. — `FE/screens/PlatformScreen.tsx:287, 339-348`; `FE/screens/PlatformBilling.tsx:289`
- Open Shop adds people before the payment is recorded, so limits are checked against the trial's Gold, not the plan bought. A shop bought on Basic can start with more helpers than Basic allows. — `API/Shops/PlatformEndpoints.cs:176-185`; `API/Shops/ShopPeople.cs:30-35`
- Agent approval opens the shop "on the usual trial until the payment is confirmed". Only `Received` payments can be confirmed; `Later` is status `None`, so it can never be confirmed. — `API/Agents/ShopRegistrations.cs:326-327, 364-368, 434`
- The API accepts Monthly on agent submit, while the FE offers yearly terms only. — `API/Agents/ShopRegistrations.cs:296-298`; `FE/screens/AgentShops.tsx:17`

### Inferences
- The picker can reuse `usePlans`-style data and `priceFor`, but signup is unauthenticated and `/v1/subscription` needs a shop member, so a public plans endpoint or a post-signup step is needed. A post-signup step is simpler and matches "account first, money second" from the earlier report.

### Gaps
- Whether a public plan list endpoint already exists was not searched exhaustively; none appeared in the billing routes (`API/Billing/BillingEndpoints.cs:77-100`).

## What happens to Trial and Free when a paid plan is active, and on expiry, refund, hold and complimentary end? Can a shop move to Free?

### Takeaway
No admin or owner can choose Free today: My plan disables it, Move to plan omits it, and the server refuses it. Free is reached only by falling through dates or by hold. So "disable Free" is mainly about what shows and what a lapsed shop gets, not about closing a selection path.

### Cited Findings
Status comes from dates, in this order: hold, complimentary, paid, grace (7 days), trial, Free. — `API/Billing/Subscriptions.cs:314-338`

| Event | Result today | Evidence |
|---|---|---|
| Paid active | Active. Trial is ignored while paid; remaining trial days are not credited | `Subscriptions.cs:324-329`; `BillingService.cs:56` |
| Paid expiry | Grace 7 days on full plan, then trial if `TrialEndsAt` is still ahead, else Free | `Subscriptions.cs:331-338` |
| Refund | `PaidUntil` shortened by the period; `PlanCode` stays | `BillingService.cs:121-123` |
| Hold | OnHold with Free plan features, overriding everything; the paid clock keeps running | `Subscriptions.cs:314-317`; `BillingEndpoints.cs:297-320` |
| Release | Dates re-evaluated; no days given back | `BillingEndpoints.cs:315-320` |
| Comp end or expiry | Falls to paid, grace, trial or Free. End-free clears comp fields only | `Subscriptions.cs:319-338`; `BillingEndpoints.cs:290-295` |
| Move to plan | Refuses `free` | `BillingEndpoints.cs:400-403, 429-430`; list filter `FE/screens/PlatformBilling.tsx:172, 331` |

Where Free appears:
- My plan card with ₹0 and `plan2.freeIncludes` — `FE/screens/MyPlanScreen.tsx:87-103`; status style line 11.
- Copy: `plan2.status.free`, `alwaysFree`, `banner.free` — `FE/i18n/en.ts:581, 586, 618`. The last still says "Basic and Pro" although Pro is shown as Gold.
- Home banner — `FE/screens/HomeScreen.tsx:198`.
- Admin: status list, plan tiles, shop filter, plans editor — `FE/screens/PlatformBilling.tsx:16, 483-518`; `FE/screens/PlatformScreen.tsx:68, 139`. Daily briefing count — `API/Billing/SubscriptionWatch.cs:52, 253`.
- Plans API returns Free to shops; a test expects it — `BillingEndpoints.cs:491-494`; `backend/tests/GroceryKhata.Api.Tests/BillingTests.cs:21`.
- Server fallback: `Compute` and `PlanActiveAsync` depend on the Free row; Free cannot be taken off sale — `Subscriptions.cs:309-316`; `BillingEndpoints.cs:384-387`.
- Team kharcha uses a paid-or-comp status to size teams, and maps `free` — `API/Teams/TeamKharcha.cs:235-238`.

Date-logic edge cases found:
- A refund of a shop's first payment leaves `PaidUntil` near the payment time, so the shop shows Grace with the refunded plan for up to 7 days, then returns to Trial if days remain. — `BillingService.cs:123`; `Subscriptions.cs:331-338`
- A referral bonus is not removed on refund, so a referred shop can stay Active for 30 days after a full refund. — `BillingService.cs:86-91, 121-123`
- `QuoteAsync` treats a refunded shop as never paid, so `WELCOME299` can be reused, while `RecordAsync` counts refunded rows for first-payment. — `BillingService.cs:34, 70`
- `GiveBonusAsync` gives a shop with no paid period a Basic comp, and comp is evaluated before trial, so a referrer still on its Gold trial is pushed down to Basic for 30 days. — `BillingService.cs:133-142`; `Subscriptions.cs:319-338`
- Hold does not stop `ClaimAsync` or `RecordAsync`, so a held shop can pay and stay held. — `BillingEndpoints.cs:134-163`; `BillingService.cs:51-96`
- A shop with comp plus paid time: the comp wins, so paid days burn during the comp. — `Subscriptions.cs:319-329`

### Inferences
Recommended meaning of "free disabled" (needs the owner's confirmation):
1. **Free is never an option to choose.** Hide the card for all shops, not only paid ones, because it was never selectable. Server rules stay as they are.
2. **Free survives as an internal floor.** Keep the `free` plan row, `SubscriptionStatus.Free` and `Compute`. Show it to owners as "Plan khatam / Limited mode", never as a plan they are on.
3. **A shop that has ever paid gets a renew-first screen** when lapsed: last plan preselected, one button to renew. It keeps the floor rather than a lockout.
4. **Trial is one-time.** A shop that has paid never returns to Trial. Fix: in `Compute`, skip the trial branch when a paid period existed (`s.PaidUntil is not null`), or end `TrialEndsAt` in `RecordAsync`. Both need the refund case decided: a full refund in the 7-day window should probably restore neither Gold trial nor grace.

### Gaps
- The owner's phrase could mean something stricter, such as "paid shops can never fall to limited features". That needs his answer; see the lockout section.

## What is the smallest change?

### Takeaway
No new subscription status is needed. Add a post-signup plan step that opens My plan preselected, keep the trial underneath as the safety net, and store the chosen plan in two or three columns so agent and admin flows share it. "Pending payment" should be derived from the existing Pending claim plus the stored choice.

### Cited Findings
- `pendingClaim` is already returned and displayed. — `API/Billing/BillingEndpoints.cs:116-118`; `FE/screens/MyPlanScreen.tsx:79-83`
- `RecordAsync` is the single activation path. — `API/Billing/BillingService.cs:51-96`
- The API allows several pending claims; only the FE stops it. — `FE/screens/MyPlanScreen.tsx:147`; `API/Billing/BillingEndpoints.cs:134-163`

### Inferences
Design, smallest first. Lines are insertion points in today's tree.

**Phase A, no gateway and no migration**
1. `FE/screens/AuthScreen.tsx:30`: after shop sign-up, route to a new `ChoosePlanScreen` (or `/plan?pick=1`) with Basic, Silver, Gold and a smaller "30 din free try karein". The session already exists at that point (`AuthService.cs:67`).
2. `FE/screens/MyPlanScreen.tsx:23-24`: read `plan` and `term` from the route instead of the hard-coded `basic` and `year1`.
3. `FE/screens/MyPlanScreen.tsx:87`: filter out `free` from cards, and remove the `free` branches at 93, 100 and 106. Default selection: last paid plan when lapsed. `BillingEndpoints.cs:124`: optionally filter in the API too, then update `BillingTests.cs:21`.
4. `FE/i18n/en.ts:581, 586, 618` and the `hi.ts` twins: new wording. Keep the promise that khata and data stay open.
5. `API/Billing/BillingEndpoints.cs:138-153`: refuse a second Pending claim for a shop.
6. Signup choosing a paid plan must not imply payment is done: until a gateway exists the path ends at UPI plus UTR plus admin confirmation, and `plan2.noUpi` if `Billing:UpiId` is blank (`FE/screens/MyPlanScreen.tsx:139-141`).

**Phase B, one migration: a remembered choice**
7. `API/Billing/Subscriptions.cs:83-120`: add `ChosenPlanCode`, `ChosenTerm`. Nullable, no status change.
8. `API/Identity/AuthModels.cs:7` and `AuthService.cs:56-64`: accept the choice at sign-up and create the row. Note this needs `TrialEndsAt` set; today that line is hard-coded to 30 days inside the referral branch only (`AuthService.cs:62`). Use `FindOrNewAsync(track: true)` semantics.
9. `API/Agents/ShopRegistrations.cs:393-396`: on approve, copy `PlanCode` and `Term` to the chosen fields. This fixes the `later` loss.
10. `BillingEndpoints.cs:23-27, 121-125`: expose the choice in `SubscriptionView`; My plan and the Home banner (`HomeScreen.tsx:198`) show "Silver chuna hai, payment baaki". Admin panel shows it in `FE/screens/PlatformBilling.tsx:210-216`.
11. `PlatformScreen.tsx:335`: keep Trial as the empty option or relabel it; add the reference input after line 346.
12. `PlatformEndpoints.cs:176-185`: move people-adding after payment, or accept the plan in `CreateShopRequest`.

**Phase C, gateway:** per the earlier report, `Gateway` flows call `RecordAsync`. Not designed here.

**Paying mid-trial:** `BillingService.cs:56` should start at `max(now, TrialEndsAt)` for a shop in trial, else a Basic buyer loses Gold at once. This is a pricing decision. A smaller alternative is a warning on the pay step.

**If the owner wants no trial at all for anyone:** that is a much larger change: `Compute` returns limited mode from day one and signup must take money before the shop is useful. Not recommended before a gateway exists, because activation waits on an admin.

### Gaps
- `ChoosePlanScreen` routing in `FE/App.tsx` was not read in detail.
- Migration cost and whether `.Designer` snapshots conflict with the uncommitted `BillGstinAndCancel` migration were not checked. Apply that first.

## Risk of data loss or lockout if Free is disabled at expiry

### Takeaway
Removing the floor would be the dangerous reading: it would lock shopkeepers out of a ledger of money owed to them. Data is not deleted at lapse today, and the design should keep that.

### Cited Findings
- `Compute` always returns an entitlement, and the fallback is the Free row. Hold depends on it too. — `API/Billing/Subscriptions.cs:309-317`
- Core ledger is ungated: only 7 `RequireFeature` uses were found, in `Reports.cs` (2), `Trades.cs` (4) and `BillPhotos.cs` (1), plus any other gate styles not counted. — grep of `API`; a sample is `API/Ledger/Trades.cs:82-84`
- Customer cap blocks adding only; the message promises existing customers and khata stay. — `API/Ledger/LedgerEndpoints.cs:17`; `API/Billing/BillingEndpoints.cs:564-576`
- Data export has no feature gate on the route seen. — `API/Shops/ShopDataEndpoints.cs:29, 34`
- A test confirms khata stays open after trial. — `backend/tests/GroceryKhata.Api.Tests/BillingTests.cs:59-60`
- App copy promises the same. — `FE/i18n/en.ts:586`; `API/Billing/Subscriptions.cs:111`
- GSTIN on bills depends on the `gst` feature, so a lapsed Gold shop's bills lose it. — `API/Ledger/LedgerService.cs:614`
- Helper limits are checked only when adding. — `API/Shops/ShopPeople.cs:30-35`
- No automatic reminder reaches shops. — `API/Billing/SubscriptionWatch.cs:55-60`
- `ExtendTrial` suggestions rely on the Free status and never-paid shops. — `API/Billing/SubscriptionWatch.cs:126-129`

### Inferences
- Do not delete Free, make it inactive, or return 402 on ledger routes. Doing so would block recording dues, block customers' khata links, and make the export promise false.
- Silent lapse is the practical risk: paid features vanish with no message beyond the banner. Add reminders before tightening anything.
- Trial shops that never pay and lapse are the biggest group affected by a stricter rule. If the owner wants them gated, gate new paid features, not read access or existing dues.
- A lapse while a claim is pending leaves a paying shop limited until an admin acts. A small optional fix is to treat a Pending claim as extra grace, capped at a few days. It is abusable by a fake UTR, but the cost is small.
- A hidden Free card must not hide the shop's actual state. `planName` in the admin panel looks up a list with Free filtered out, so a Free shop displays raw `free`, and an off-sale plan its raw code. — `FE/screens/PlatformBilling.tsx:172, 182, 212`

### Gaps
- Whether staff logins above the limit keep working after lapse was not traced beyond the add check.
- The export route's group-level authorisation and any plan filter were not read. The number of shops in each state is unknown.

## Does Move to plan keep dates and skip payment?

### Takeaway
Yes on both. It changes only the plan code, takes no money, writes no payment or invoice, and is available to billing admins. It should stay as a correction tool, not a way to upgrade.

### Cited Findings
- It sets `PlanCode` (or `CompPlanCode`) and leaves dates untouched; the doc comment says so. — `API/Billing/BillingEndpoints.cs:394-427`
- The message is exactly as seen on screen. — `FE/i18n/admin.ts:155`
- Tests show it is refused with no paid period and succeeds afterwards. — `backend/tests/GroceryKhata.Api.Tests/BillingTests.cs:191, 201`
- Policy: `PlatformBilling`. Group has `RecordsActivity`. — `BillingEndpoints.cs:82, 97`
- There is no reason field. — `BillingEndpoints.cs:41`
- **UI and server disagree in Grace.** The panel treats `grace` as paid and shows Move (`FE/screens/PlatformBilling.tsx:185, 328`), but the server requires `PaidUntil > now`, so it returns 409 (`BillingEndpoints.cs:416-423`).
- The comp branch is unreachable from the UI, since `paid` excludes complimentary. — `PlatformBilling.tsx:185, 328`; `BillingEndpoints.cs:412-415`
- A Year5 lock is tied to `PlanCode`, so moving drops the locked renewal price. Moving back restores it if still in date. — `BillingService.cs:22-25`
- Invoices keep the old plan after a move, so the invoice and live plan can differ. — `BillingService.cs:74-79`; `BillingEndpoints.cs:418`
- `RecordAsync` on a different plan during a paid period also changes the plan and stacks time, with no proration: remaining paid days silently take on the new plan. — `BillingService.cs:56, 71-73`

### Inferences
- A Basic ₹499 shop can be moved to Gold for free for its whole term, with only the activity log as a trail. Recommended: require a reason (like hold and comp), and add a confirm that says no money is taken. Super-only for upgrades is optional.
- Direct plan selection needs a real upgrade path. Today an owner in My plan buying a higher plan gets stacking without proration. Smallest rule: a higher plan replaces from today with no credit is unfair, so either charge a pro-rata difference through `RecordAsync` or have admins handle upgrades by hand first.
- Fix the Grace mismatch either way: change the UI check to `active`, or allow grace on the server.

### Gaps
- Whether the activity log records the plan moved to and from was not read.
- Who should approve free upgrades is a policy decision for the owner.
