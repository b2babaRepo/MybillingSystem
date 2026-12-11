# Make every admin action visible, reasoned, reversible

Big platforms do not trust their own staff blindly. They ask the customer before staff look inside an account. They make that access expire. They make staff give a reason. They keep a log the staff cannot change, and they show that log to the customer. Shopify, Zendesk, Freshworks, Salesforce, Razorpay and Google Cloud all work this way. Apna Kaarobar already has strong bones: ten permission codes, roles checked against the database on every request, and an automatic log of every admin change. But accountability stops at "it is written down, and a super admin can read it." Admins sign in with no second factor. Most actions need no reason. Shops cannot see who looked at their data. One super admin can refund, give free plans, delete accounts and read the only log, all alone. The fix is not a big new system. It is about ten small steps, and the first four (two-step sign-in, a reason on every change, a shop-visible "who accessed my shop" page, and a locked log kept for one year) cover most of the risk. These also match Indian rules: CERT-In wants logs kept 180 days in India, and the DPDP Rules 2025 want access logs kept one year, from about 13 May 2027.

## Rival platforms let the customer hold the key

The clearest pattern across big platforms is simple. **The customer grants access, and the access runs out.** Shopify partners cannot enter a store without a 4-digit code that the merchant makes. The merchant gets an email, can trim the permissions, and can make a new code at any time, which kills the old one ([Shopify Help](https://help.shopify.com/manual/your-account/staff-accounts/collaborator-accounts)). This has been the default for all merchants since December 2023 ([Shopify changelog](https://shopify.dev/changelog/collaborator-request-code-now-required-to-initiate-request-for-store-access)). Zendesk lets the customer turn on "account assumption" for a set time and turn it off at will ([Zendesk](https://support.zendesk.com/hc/en-us/articles/4408824477082)). Freshworks caps staff access at **30 days**, and only the customer's admin can grant it ([Freshdesk](https://support.freshdesk.com/support/solutions/articles/50000010614-configure-freshworks-access)). In India, Razorpay partners can switch into a sub-merchant's dashboard only after that merchant gives consent ([Razorpay](https://razorpay.com/docs/partners/technology-partners/onboard-businesses/add-on-features/switch-dashboard)). Salesforce users pick how many days support may log in as them, and actions taken during that time are audited, according to third-party help pages ([Veeva support](https://support.veeva.com/hc/en-us/articles/360005884093-How-to-Grant-Login-Access-in-Salesforce)).

Google Cloud goes furthest. Every staff access is logged with **a reason code and a ticket number**, and the customer can read that log ([Google Cloud](https://cloud.google.com/logging/docs/audit/reading-access-transparency-logs?authuser=3)). With Access Approval, the customer can approve or deny each request first ([Google Cloud](https://docs.cloud.google.com/assured-workloads/access-transparency/docs/overview)). Stripe lets the owner force two-step sign-in on every team member, and some risky roles, like moving funds, only work when that is on ([Stripe](https://support.stripe.com/questions/require-two-step-authentication-for-your-team)). GitHub keeps audit events up to six months and lets you stream them to outside storage ([GitHub Docs](https://docs.github.com/en/enterprise-cloud@latest/admin/monitoring-activity-in-your-enterprise/reviewing-audit-logs-for-your-enterprise/streaming-the-audit-log-for-your-enterprise)).

Freezing a shop is also done in steps, with a way back. Stripe can pause payments or payouts separately, and lift the pause any time ([Stripe](https://docs.stripe.com/connect/pausing-payments-or-payouts-on-connected-accounts)). In 2026 it added an "unreject" option ([Stripe changelog](https://docs.stripe.com/changelog/dahlia/2026-07-29/unreject-connected-account-endpoint)). Stripe also warns that when the platform freezes an account, the platform must tell the merchant itself. Square sends a deactivation notice with an appeal path and says it usually reviews appeals **within 48 hours** ([Square Help](https://squareup.com/help/us/en/article/8648-appeal-a-compliance-deactivation-of-your-square-account)). Its community forum shows how angry sellers get when the reason is vague ([Square Community](https://community.squareup.com/t5/Deposits-Refunds-Account/Pending-Deactivation-Notice-from-Square/m-p/723548)).

On "log in as the shop owner" (impersonation), opinion is split. Guides say that if you have it, it must be time-limited, fully logged, and behind 2FA ([AppMaster](https://appmaster.io/blog/secure-admin-impersonation-guardrails)). Others call it "insecure by design" and prefer read-only viewing tools ([DEV](https://dev.to/wparad/the-risks-of-user-impersonation-58nf)). It also causes side effects, such as emails and reports firing as the wrong user ([WorkOS](https://workos.com/blog/user-impersonation-side-effects)). Apna Kaarobar has no impersonation today. That is the right call. Keep it that way.

One honest gap: Khatabook, Vyapar, OkCredit and Petpooja do not publish how their staff back office works. So we cannot say what Indian khata rivals do inside. The patterns above come from global platforms and Razorpay.

## Indian law already asks for most of this

**CERT-In** rules from 2022 say: turn on logs for all ICT systems, keep them **180 days on a rolling basis in India**, and report incidents **within 6 hours** ([Linklaters](https://www.linklaters.com/en/insights/blogs/digilinks/2022/may/india-new-and-onerous-cyber-security-framework-and-breach-reporting-obligations); [Khaitan](https://khaitanco.com/sites/default/files/2022-04/Ergo_30042022.pdf)). This already applies today.

The **DPDP Rules 2025**, Rule 6, list minimum safeguards. They include access control, logging and monitoring of who accessed data, and keeping those logs for **one year** ([dpdpa.com Rule 6](https://dpdpa.com/dpdparules/rule6.html); [Cyril Amarchand Mangaldas](https://www.cyrilshroff.com/wp-content/uploads/2025/11/Client-Alert-DPDP-Rules-Nov-2025.pdf)). Rule 7 says that after any personal data breach you must tell affected people and the Data Protection Board without delay, and send a full report **within 72 hours**. The fine can go up to **Rs 200 crore** ([dpdpa.com Rule 7](https://www.dpdpa.com/dpdparules/rule7.html)). Most of these rules start around **13 May 2027**, about six months from now ([Mondaq](https://www.mondaq.com/india/data-protection/1706890/a-closer-look-at-the-dpdp-rules-2025)).

What does this mean for you? Three things. First, keep admin logs for at least one year, stored in India, or with a copy in India. That meets both rules at once. Second, an admin who looks at a shop's customer phone numbers without good reason could itself be a "breach." That is a legal reason to hide numbers by default and log every reveal. Third, each shop owner is responsible for their own customers' data, and you handle it for them. A page that shows them every staff access helps them prove they are careful. Note that these readings come from law-firm summaries, not the Gazette text itself. RBI rules were not checked; they matter only if you handle payments directly.

## Today's admin panel records actions but nobody checks them

A code audit of the app (commit 3b9e152) found good foundations. About **50 admin endpoints** sit behind 10 permission codes. Permissions are re-read from the database on each request, so removing an admin works at once. Every successful change is written to a platform activity log. Opening a shop's detail page writes a "view" row into that shop's own audit log.

But there are eleven gaps. The most serious ones are below.

| Gap found in the code | Why it matters |
|---|---|
| No two-step sign-in for admins; refresh tokens last 90 days | A stolen phone or session gives full admin power for months |
| A reason is required only for blocking a shop and rejecting or blocking agents. The suspend reason goes only to server logs | Nobody can later tell why a refund, free plan or deletion happened |
| Reads of personal data are not logged, except shop detail. Phone and email are never masked | Silent browsing of customer data, a DPDP risk |
| Shops cannot see admin access. The backend has rows for 5 actions but no screen shows them. Changes to people, billing, holds, free plans and plan never reach the shop's log | The shop owner cannot trust you, and cannot prove care to their own customers |
| Logs can be changed at database level, are saved after the action (not together), have no hash chain, no retention rule, and show only the newest 200 rows | A bad actor can erase tracks; a failed log write leaves an action unrecorded |
| One super admin can do refunds, free plans, account removal and role changes alone | No second pair of eyes on money or deletions |
| Shops are not told about unblock, trade changes, plan or billing actions, payment confirmation or rejection, or suspension | Surprise changes damage trust |
| The `catalogue` permission is defined but never checked; menu edits use `shops.open` | The roles screen misleads you |
| Two route groups (agent performance, registrations) have no group-level admin guard | A future endpoint there could be open by mistake |

Removing an admin or changing their role may not cut off their sessions. The audit did not find a token-revoke call there, so that needs checking.

## The build plan, ranked by value

The plan below is sized for 1 to 5 admins. The big platforms' ideas are copied in small, cheap form. Many details (exact hour limits, alert rules) are good practice, not legal rules. No published case study sizes these controls for very small teams, so treat the numbers as sensible starting points.

**Step 1: Two-step sign-in for every admin (about 2–3 days).** Add an authenticator-app code (TOTP) or passkey for anyone with an admin role. Ask for it again before risky actions. Cut admin sessions to 30 minutes idle and 8 hours max, instead of 90 days. Revoke all of an admin's sessions when their role changes or they are removed. Stripe ties risky actions to 2FA for the same reason ([Stripe](https://docs.stripe.com/get-started/account/teams/roles)). This is first because it is cheap and blocks the biggest danger: a stolen phone.

**Step 2: A reason on every admin change (1–2 days).** Every POST, PUT and DELETE in the admin panel gets a required reason. Use a short pick-list (shop asked for help, payment issue, fraud check, legal request, other) plus a note or ticket number. Save the reason in the log row. This copies Google's reason codes. Also save the suspend reason properly, not only in server logs.

**Step 3: Lock the log and keep it one year (2–3 days).** Make the log insert-only: the app's database user may add rows but not edit or delete them. Write the log in the same transaction as the action, so both happen or neither does. Have each row store a fingerprint (hash) of the row before, so any tampering shows. Copy the log off the server each day to storage in India. Keep it at least one year. Add paging and date filters in place of the 200-row cap. NIST says logs must be protected even from admins ([UpGuard on NIST AU-9](https://www.upguard.com/compliance/nist-sp-800-53/au/au-9)).

**Step 4: "Who accessed my shop" page for owners (3–4 days).** Send every admin action and view that touches a shop into that shop's own log, including people, billing, holds, free plans and plan changes. Then build the screen the owner sees: date, which admin (by name or staff ID), what they did, and the reason. The backend endpoint already exists; only the screen and the missing rows are needed. This is your biggest trust win, and it helps shops meet DPDP.

**Step 5: Tell the shop when you change something (2 days).** Send an in-app notice, and SMS or email for big ones, on block, unblock, trade change, plan change, free plan, payment confirmed or rejected, refund and suspension. Give a clear reason and, for blocks, an appeal path with a promised reply time, like Square's 48 hours.

**Step 6: Hide phone numbers by default (2 days).** Show numbers as XXXXXX1234 in admin lists. A "reveal" button asks for a reason, writes a log row, and is rate-limited. Start logging reads of the user list and user detail too. This closes the silent-browsing gap that DPDP cares about.

**Step 7: Support access that the shop owner switches on (4–5 days).** Add a "Let support help me" switch in shop settings. The owner picks 1 to 24 hours. Access is read-only by default; editing needs a second tick. The owner sees each action and can switch it off at once. Without it, admins see only basic shop info. This is the Shopify, Zendesk and Freshworks model in small form. It replaces any need for impersonation.

**Step 8: A second pair of eyes on money and deletions (3 days).** Cover refunds, free plans, account removal, admin and role changes, and menu edits that hit every shop of a trade. With 3 to 5 admins: a second admin must approve. With 1 to 2 admins: the action waits 24 hours, the shop and the other admin get notified, and either can cancel. Also add type-to-confirm for deletions. Vendor documents on this were not found; it is standard practice.

**Step 9: Alerts and a monthly review (1–2 days).** Alert all admins (WhatsApp or email) on bulk reads or exports, out-of-hours access, an admin changing roles, and break-glass use. OWASP now lists missing alerts as a top-10 risk ([OWASP A09:2025](https://owasp.org/Top10/2025/A09%5F2025-Security%5FLogging%5Fand%5FAlerting%5FFailures/)). Once a month, read the log summary. Once a quarter, check who has which role and remove what is not needed.

**Step 10: Clean-up fixes (1 day).** Make menu edits check the `catalogue` permission. Add a group-level admin guard to the agent-performance and registrations routes. Keep one sealed "break-glass" super-admin login for emergencies, which alerts everyone when used and needs a written note afterwards. Write a one-page incident plan: who reports to CERT-In within 6 hours, and who tells shops and the Board under DPDP.

| Rank | Step | Rough effort | Main win |
|---|---|---|---|
| 1 | Two-step sign-in, short sessions | 2–3 days | Stops account takeover |
| 2 | Reason on every change | 1–2 days | Every action explainable |
| 3 | Locked log, 1 year, copy in India | 2–3 days | CERT-In and DPDP log rules |
| 4 | Owner's "who accessed my shop" page | 3–4 days | Trust; helps shops with DPDP |
| 5 | Notify shops of changes | 2 days | No surprises; fair appeals |
| 6 | Mask phone numbers, log reveals | 2 days | Stops silent browsing |
| 7 | Owner-granted support access | 4–5 days | Consent, like Shopify and Zendesk |
| 8 | Second approval or 24-hour delay | 3 days | No lone money or delete moves |
| 9 | Alerts, monthly review | 1–2 days | Catch misuse early |
| 10 | Clean-up and incident plan | 1 day | Close small holes |

All ten add up to about four to five weeks for one developer. Steps 1 to 4 take about two weeks and should be finished well before May 2027.

## Conclusion

The real shift is from "admins can see everything" to "the shop owner can see everything admins do." Big platforms earn trust not by having fewer staff powers, but by making those powers visible to the customer, tied to a reason, and short-lived. For Apna Kaarobar, this is also a selling point. No Indian khata rival publicly shows shop owners a staff-access log. Being first to say "you can see every time our team opens your shop" turns a DPDP duty into a reason to choose you.

A small team is not a reason to skip these controls. It is a reason to need them more. With one or two admins, no one else is watching, so the log, the shop's own view and the 24-hour delay do the watching. Build the cheap locks first, then the consent and approval steps, and you will be ahead of the May 2027 DPDP deadline with room to spare.
