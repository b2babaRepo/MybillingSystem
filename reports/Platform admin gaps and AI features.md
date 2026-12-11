# Fix the cracks, then add AI

Steps 1–7 work for the honest admin who clicks inside the admin panel. Every admin change now needs a reason. It is logged before it runs, and it shows on the owner's page when it touches a shop. But three kinds of gap remain. First, about ten real bugs. For example, the 6-digit admin code can be guessed with no limit, and a failed request can be logged as a success and email the owner about a change that never happened. Second, the bigger risk now sits below the panel. One database role owns the log and its locks. Root on the one shared server holds every key. Deploys can quietly remove checks. So an insider can still rewrite history, and the in-app check will still say "all clean". Third, 12 data-heavy screens are read without any log, and about 30 changes never reach the shop owner. Big platforms close these gaps with four habits. Staff ask and the customer approves. Every access carries a fixed reason code and a ticket number. Proof of the log is kept off the server. And the back office runs on one case queue. Indian law already binds you today: CERT-In wants 180 days of logs from **all** systems, and the host and web logs miss that now. Most DPDP duties start on **13 May 2027**, about five and a half months away. Claude can make a 1–5 person admin team feel much bigger: checking payment claims, writing a morning brief, drafting Hindi and Gujarati notices. That costs about **$45–70 a month**, as long as Claude only reads and writes and never decides. The plan at the end takes about **42 developer-days**. Fix the bugs first (about 4.5 days). Then close the insider gaps and meet the law (about 13 days). Then organise the back office (about 14.5 days). Then add AI (about 10 days).

## Ten bugs weaken steps 1–7 today

A code review of the working tree (commit 3b9e152 plus the uncommitted steps 1–7 work) found the design sound but the edges loose. These are real faults, not missing features. They should be fixed before anything new is built.

The worst is the admin code. **`/two-step/verify` has no attempt limit and no lockout.** A wrong code only writes a line to the server log ([AdminTwoStep.cs:107-140](../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)). Each guess is checked against three time windows, so about 3 in a million guesses succeed. At the global limit of 600 requests a minute per address, that is about 9 hours from one address, or under an hour from ten. That is the reviewers' own sum, not a measured test. US government guidance says a verifier "SHALL limit consecutive failed authentication attempts on a single account to no more than 100" ([NIST SP 800-63B](https://raw.githubusercontent.com/usnistgov/800-63-3/nist-pages/sp800-63b/sec5_authenticators.md)). Razorpay locks after 9 wrong codes ([Razorpay](https://razorpay.com/docs/payments/dashboard/account-settings/security-sign-in.md)). Set-up is also first-come. Whoever first holds a new or reset admin's password can enrol their own phone, and nobody else is told. Code set-up, verify and reset events never reach the chained log.

The other bugs, in plain words:

| # | Bug | What goes wrong | Fix size |
|---|---|---|---|
| 1 | No attempt limit on the admin code; first-come set-up | Stolen password plus guessing gives full admin | 0.5 day |
| 2 | Sign-out and password change don't end admin powers | The live token keeps admin power for up to 30 minutes, because the check skips `RevokedAt` ([AdminTwoStep.cs:52](../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)) | 0.25 day |
| 3 | A bad request is logged as success | A block with an empty body writes "started" and no "failed" row. The owner can get a "Your shop has been paused" email for a change that never happened ([PlatformActivity.cs:183](../backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs)). Probable; needs a test | 0.5 day |
| 4 | Cross-shop leak | An admin signed in with a shop token copies other shops' notes, block reasons and trades into **their own** shop's audit log, where that shop's accountant can read them ([Audit.cs:41-55](../backend/src/GroceryKhata.Api/Persistence/Audit.cs)). Probable; needs a test | 0.5 day |
| 5 | The log forgets key facts | Name and email edits, the suspend reason, plan prices and on/off flags are never saved. Claim and payment ids are dropped, so a refund row doesn't say which payment ([PlatformActivity.cs:139-155](../backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs)) | 1 day (with 6) |
| 6 | Photos stored forever in a log that can't be cleaned | Menu and item pictures up to 5.6 MB are copied into the insert-only log and the daily CSV. Phones, addresses and UPI IDs typed into forms also stay readable there | (with 5) |
| 7 | Half-done changes look "failed" | A block can be in force while the log says "failed", so the owner gets no notice ([PlatformEndpoints.cs:557-566](../backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs)) | 0.5 day |
| 8 | Notice bar mistakes | It picks 20 rows before dropping failed ones. "Seen" is stored per shop, so one co-owner's OK hides notices from the others. And the admin's free-text note reaches the owner even for fraud or legal checks, which can tip off the person being checked ([ShopNotices.cs:24-45](../backend/src/GroceryKhata.Api/Shops/ShopNotices.cs)) | 0.5 day |
| 9 | Browser leftovers | Revealed phone numbers stay cached after sign-out, so the next admin on a shared browser sees them with no log row ([reveal.ts:10-18](../frontend/src/lib/reveal.ts)). The last reason is pre-filled, so admins click through stale reasons. Editing part of a masked email is silently ignored | 0.25 day |
| 10 | Tests run with the locks off | All other tests run with two-step and reasons switched off ([ApiFactory.cs:64-66](../backend/tests/GroceryKhata.Api.Tests/ApiFactory.cs)). Each step 1–7 feature has only one or two tests | 0.5 day |

Two settings make some of the new features silent in production. The production config template has **no email settings at all**. So owner emails about blocks, refunds and plan changes fail quietly, with only a warning in the server log ([ShopNotices.cs:93-98](../backend/src/GroceryKhata.Api/Shops/ShopNotices.cs)). The appeal line in notices appears only if `Email:SupportAddress` is set, and it is set nowhere ([EmailCodes.cs:52](../backend/src/GroceryKhata.Api/Identity/EmailCodes.cs)). Check both on the live server, because the review could not read it. One small cleanup belongs here too. A demo-logins file sits in the repo folder and is not covered by `.gitignore`.

## The real danger moved below the admin panel

The insider review ranked every way someone could read or change shop data without leaving a record the shop can trust. The admin panel came out fairly well. The layers under it did not.

**The database role that owns the log can switch off its locks.** The app signs in as the database owner. It runs its own migrations at start-up. So it owns the log table, the hash function and the triggers that block edits ([init-db.sh:6-7](../deploy/production/grocery-khata/init-db.sh); [AdminLogLocked.cs:44-82](../backend/src/GroceryKhata.Api/Persistence/Migrations/20261129120719_AdminLogLocked.cs)). PostgreSQL says table owners "normally bypass" row security ([PostgreSQL docs](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)). So anyone with that password can turn off a trigger, delete or edit rows, and re-run the migration's own re-chain loop. The "check the chain" button would then still report no break. Cutting off the newest rows is even easier, because a shorter chain is still a valid chain. The same role can also edit any shop's data directly in SQL, with no audit row, because auditing happens in app code, not in the database. Research on tamper-evident logs agrees: a hash chain only proves something when outside parties hold copies of its head ([Crosby & Wallach, USENIX 2009](https://www.usenix.org/conference/usenixsecurity09/technical-sessions/presentation/efficient-data-structures-tamper-evident)).

**Root on the shared server holds every key.** Setup runs as root. SSH is open to the internet, with no fail2ban (the older setup script had it). Deploys log in as `root@SERVER` ([server-setup.sh](../deploy/production/server-setup.sh); [deploy.sh:4](../deploy/production/deploy.sh)). One `.env` file holds the database passwords, the login-token signing key, the Aadhaar key and the AI and SMS keys. The whole file is passed into the app container. The keys that protect admins' authenticator secrets are stored without encryption, as Microsoft's docs confirm for this set-up ([Microsoft Learn](https://learn.microsoft.com/en-us/aspnet/core/security/data-protection/implementation/key-encryption-at-rest?view=aspnetcore-9.0)). They are not backed up either. Lose that folder, and no admin can pass two-step. The only way back is then an unlogged config switch. Anyone holding the signing key can create a login token for any owner. The shop's audit page would then blame the owner. The developer PC has an SSH shortcut to production as root. So does any AI coding agent running on it. Today only a written note ("ask before deploying") holds that agent back.

**A deploy or a config edit can remove checks without a trace.** `deploy.sh` refuses uncommitted changes but ships any local commit, even one never pushed or reviewed ([deploy.sh:17-25](../deploy/production/deploy.sh)). Migrations run on their own at start-up. Flipping `Auth__AdminTwoStep=false` or `Auth__AdminReasonRequired=false` in `.env` and restarting turns off two-step or reasons. The start-up safety check doesn't look at either switch ([Hardening.cs:49-99](../backend/src/GroceryKhata.Api/Common/Hardening.cs)). Adding a phone to `Platform:AdminPhones` creates a new **super admin** at start-up, with only a server-log line and no admin-log row ([PlatformEndpoints.cs:603-626](../backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs)). Setting the environment to Development skips the safety check entirely.

**Backups are one big copy with no record.** Every night a full database dump is written, compressed but **not encrypted**, onto the same server. The README even suggests copying dumps to a laptop ([backup.sh](../deploy/production/grocery-khata/backup.sh); [README.md:68-71](../deploy/production/README.md)). The older setup encrypted backups, sent them off-site and had a heartbeat. The Docker setup dropped all three. This is the biggest hole in the "who opened my shop" promise. One more weak spot: the Aadhaar pseudonym can be reversed. The last four digits are stored, and the key sits in `.env`, so an insider can rebuild a full number in minutes.

The honest summary is short. Today the hash chain proves only that no middle row was changed by someone careless. It cannot prove that nothing is missing. It cannot prove who acted or when. It cannot prove that the database owner didn't rewrite it. So with shops, say: "Every change our team makes through the admin panel is recorded, with a reason, before it happens, and you can see the ones that touch your shop." **Do not say "tamper-proof" yet.** Two things will make "any change to past records would be detectable" true. Split the database roles, and send the chain head off the server every day.

The cheap fixes come straight from the review. Make a separate owner role that only the deploy step uses, so the app role can add log rows but not edit them (about 1 day). Every day, send the chain head (sequence number plus hash) by email to all admins and one personal inbox. Also write it to write-once storage. In AWS S3 Object Lock compliance mode, a locked file "can't be overwritten or deleted by any user, including the root user" ([AWS](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html)). Backblaze B2 offers the same lock, with the first 10 GB free ([Backblaze](https://www.backblaze.com/cloud-storage/pricing)). A year of admin log fits easily. Put each shop's latest "receipt number" in its notices, so every owner holds their own copy. Give each person a named server login and turn off root SSH. Ship server logs off the box. Encrypt backups to an offline key. Deploy only from protected `main` through GitHub. And write every deploy and every start-up security setting into the chain as a "system" row, emailed to all admins.

## Silent reads and hidden changes still escape the owner

Only 5 of 29 admin read screens are logged. **Twelve unlogged reads return shop or personal data** ([admin route audit](../research_notes/Platform%20admin%20gaps%20and%20AI%20features/admin_route_coverage.md)):

- the admin log itself, which keeps phones and UPI IDs typed into forms
- the admins list (full phones)
- field agents and agent performance (phone, home address, UPI ID)
- registrations (owner phone, alternate phone and the owner's own photo)
- billing claims, referrals and shop photos

The shops list search matches any member's phone on 4 digits, and it isn't logged. Masking shows the last 4 digits. So about 60 searches can recover a masked number one digit at a time, with no reveal and no limit ([PlatformEndpoints.cs:420-423](../backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs)). Reveal itself needs no special permission. Any admin can reveal 20 numbers an hour.

On the change side, 63 of 65 admin changes are logged with a reason. That is good. But **only 16 carry a shop id**, so only those reach the owner. These never show on any owner's page:

- opening a shop and approving a field-agent registration
- confirming a registration payment
- an AI-agent "extend trial" approval, which changes the shop's plan ([SubscriptionWatch.cs:191-218](../backend/src/GroceryKhata.Api/Billing/SubscriptionWatch.cs))
- every action on a shop's people: suspend, sign-out, remove, edit, reveal
- edits that hit every shop at once: plan prices, offers, menus and master items

Menu and item edits still check `shops.open`, not the `catalogue` permission that the roles screen promises. The registrations and agent-performance routes still have no group-level admin guard. The daily rules agent reads every shop with no actor name and files suggestions that are not in the chain. It has no off switch.

The fix is mostly plumbing, about 2 days. Log every admin read, with its search text. Count digit searches as reveals. Mask admin, agent and registration phones. Add a small "which shop does this touch?" lookup for proposals, registrations and users. Send a broadcast notice when an edit changes a whole trade or plan. Give the background agent a "system" name and a daily summary row.

Owners also lack tools that Indian rivals offer for their **own** staff. A backend log of staff edits already exists, but no screen shows it ([Audit.cs:115-138](../backend/src/GroceryKhata.Api/Persistence/Audit.cs)). Vyapar shows owners each user's activity ([Vyapar](https://vyaparapp.in/blog/user-roles-permissions-vyapar/)). Petpooja's "leakage panel" links every cancelled or edited bill to the biller ([Petpooja](https://blog.petpooja.com/operations-workflows/read-your-pos-leakage-panel-cancels-waivers-reprints/)). BUSY keeps an audit trail that can't be turned off for GST-registered firms ([BUSY](https://busy.in/accounting-software/audit-trail/)). Zoho lists active sessions and emails on new sign-ins ([Zoho](https://help.zoho.com/portal/en/kb/accounts/manage-your-zoho-account/articles/sessions-zohoaccounts)). A "who changed what" screen, plus a devices page with "log out everywhere", would match them cheaply. One weakness remains: a shared counter PIN proves only which PIN was typed, not who typed it.

## Big platforms add four habits you don't have yet

Your plan already matches the core of the big platforms. Your 1–24 hour owner-granted view is stricter than most. Zendesk allows up to "indefinitely" ([Zendesk](https://support.zendesk.com/hc/en-us/articles/4408824477082)). Salesforce allows up to a year ([Salesforce](https://help.salesforce.com/apex/HTViewHelpDoc?id=sf.granting_login_access.htm&language=en_US)). Your one-year log beats the defaults at Google Workspace (6 months), GitHub (180 days) and Stripe (6 months) ([Google](https://knowledge.workspace.google.com/admin/reports/data-retention-and-lag-times); [Stripe](https://docs.stripe.com/activity-logs)). No Indian khata or billing rival publicly documents a staff-access log for merchants, owner-granted support access, or masked numbers in staff tools ([india trust notes](../research_notes/Platform%20admin%20gaps%20and%20AI%20features/india_merchant_trust_and_rules.md)). Zoho comes closest. It says support access is "logged, monitored and time-limited", but doesn't say customers can see the log ([Zoho Cliq](https://www.zoho.com/cliq/data-privacy.html)). Note that "not documented" doesn't prove rivals lack it.

The mature platforms add four habits on top.

**Staff ask, the customer approves, and the request runs out.** Microsoft 365 Customer Lockbox makes a Microsoft manager approve first. The customer must then approve **within 12 hours**, and access lasts **at most 4 hours** ([Microsoft](https://learn.microsoft.com/en-us/purview/customer-lockbox-requests)). GitHub gives the owner 20 days to answer, then 5 days of access, unlocked 2 hours at a time ([GitHub](https://docs.github.com/en/enterprise-cloud@latest/support/learning-about-github-support/about-github-support)). Stripe sends an access-request link the user approves, and the user can change its expiry ([Stripe](https://support.stripe.com/questions/grant-stripe-employees-access-to-your-dashboard)). Your view works only if the owner thinks to switch it on first. A staff "request access" button, with a ticket number and an expiry, would cover the common case where the owner phones for help.

**Fixed reason codes with a ticket number, and AI marked as its own actor.** Google logs every staff access with one of five justification codes. These include customer-initiated support, legal request and fraud or abuse review. Each entry also carries a case number, the accessor's country and job family, and a link to the approval ([Google Cloud](https://docs.cloud.google.com/assured-workloads/access-transparency/docs/reading-logs)). Google now marks AI support agents as their own accessor type. Salesforce added an "AI Agent" column to its audit trail ([Salesforce](https://help.salesforce.com/apex/HTViewHelpDoc?id=sf.admin_monitorsetup.htm&language=en_US)). Your pick-list plus free text is about half of this. Add a case ID and an actor type (human, system, AI) before any AI feature ships.

**Proof kept off the box.** AWS CloudTrail signs an hourly digest. Each digest includes the signature of the one before, and a public tool checks the chain ([AWS](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-intro.html)). Free OpenTimestamps can stamp a daily hash with no sign-up ([OpenTimestamps](https://opentimestamps.org/)). This is the same "outside anchor" fix as above. It costs almost nothing.

**Approvals and break-glass done carefully.** Microsoft's Intune makes a different admin approve. The requester can't approve their own request, and requests expire after 3 days ([Microsoft Intune](https://learn.microsoft.com/en-us/intune/intune-service/fundamentals/multi-admin-approval)). Google requires multi-party approval for role changes and data exports ([Google Workspace](https://knowledge.workspace.google.com/admin/security/multi-party-approval-for-sensitive-actions)). For emergency logins, Microsoft says keep at least 2 accounts with hardware keys, alert on **every** use, review each use, and run a drill at least every 90 days ([Microsoft Entra](https://learn.microsoft.com/en-us/entra/identity/role-based-access-control/security-emergency-access)). Razorpay's "Pseudo Owner" is a good model for continuity. There are at most 2 per account, assigning one needs OTP, the owner is emailed, and every action is labelled ([Razorpay](https://razorpay.com/docs/payments/dashboard/account-settings/manage-team.md)). Your two-person rule (step 8) is still unbuilt. The review found **19 routes** that need it: admin and role changes, code resets, account removal, payments, claim confirms, refunds, free plans, plan-price changes, ₹0 offers, agent payouts and trade-wide menu edits. Today one super admin can do all of these alone. With 1–2 admins, use a 24-hour delay that the owner and the other admin can cancel. No vendor documents such a delay; it is a sensible stand-in.

Two ideas no vendor offers would suit you: a monthly email to each owner listing every staff access with its reason, and a CSV export of the owner's access log. Shopify's log "can't be exported" ([Shopify](https://help.shopify.com/en/manual/shopify-admin/activity-logs)). Offering one is an easy edge.

## Indian law binds you now, and more from 13 May 2027

These texts were read in full: the CERT-In Directions, the DPDP Act and Rules Gazette texts, and the SPDI Rules. Here is what they mean for you.

| Duty | Source | When | Status today |
|---|---|---|---|
| Keep logs of **all** systems for 180 days, in India or quickly producible | CERT-In Directions (iv); FAQ Q35 | Since 27 Jun 2022 | **Not met** for server, web and auth logs (50 MB rotation, no web log, all on one box). Admin log CSV kept 400 days, but on the same box |
| Report incidents within **6 hours**; register a Point of Contact; sync clocks | CERT-In (i)–(iii) | Now | Unknown; no runbook found |
| Named grievance officer, redress within one month, privacy policy | SPDI Rule 5(9) | Now, until 13 May 2027 | Draft privacy policy exists |
| Logs, access control, masking, backups; keep logs **one year** | DPDP Rule 6 | 13 May 2027 | Admin log yes; host logs no |
| Breach notice to users without delay, to the Board within **72 hours** | DPDP Rule 7 | 13 May 2027 | No runbook |
| Keep processing logs a year even after an account is deleted | DPDP Rule 8(3) | 13 May 2027 | Not designed |
| Publish contact person, rights-request route, response time ≤90 days | DPDP Rules 9, 14 | 13 May 2027 | Not built |
| Processors only under a valid contract (hosting, SMS, Anthropic) | DPDP s.8(2) | 13 May 2027 | Lawyer note open |

Sources: [CERT-In Directions](https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf); [CERT-In FAQs](https://www.cert-in.org.in/PDF/FAQs_on_CyberSecurityDirections_May2022.pdf); [DPDP Rules 2025](https://dpdpa.com/DPDP_Rules_2025_English_only.pdf); [DPDP Act](https://prsindia.org/files/bills_acts/acts_parliament/2023/Digital_Personal_Data_Protection_Act,_2023.pdf); [SPDI Rules](https://prsindia.org/files/bills_acts/bills_parliament/2011/IT_Rules_2011.pdf).

The DPDP fines go up to **₹250 crore** for weak security and ₹200 crore for not reporting a breach ([DPDP Act](https://prsindia.org/files/bills_acts/acts_parliament/2023/Digital_Personal_Data_Protection_Act,_2023.pdf)). The government consulted in January 2026 on cutting the 18-month wait to 12 months. No change had been notified by late October 2026, so 13 May 2027 stands ([Business Standard](https://www.business-standard.com/technology/tech-news/meity-may-cut-compliance-timeline-for-key-dpdp-rules-to-12-months-126012201293_1.html)). The Data Protection Board exists on paper but had no members as of November 2026 ([India Data Law](https://indiadatalaw.org/is-the-board-operational/)). One open item needs checking: a MeitY release on a "simplified compliance framework for start-ups" exists, but its content could not be read ([Digital India](https://www.digitalindia.gov.in/press_release/simplified-compliance-framework-for-start-ups-and-certain-data-fiduciaries-under-dpdp-act-and-rules/)).

Three points matter most. First, **no law requires your specific admin features.** Two-step, reason codes, the chained log and masking are your evidence for Rule 6's "logs, monitoring and review". So market them as "DPDP-ready", not "legally required". Second, the IT Rules 2021 (24-hour acknowledgement, 15-day resolution) apply only if a khata SaaS counts as an "intermediary". No ruling settles that. A 24-hour and 15-day promise meets every regime anyway. It also beats Khatabook (no time stated, policy dated 2020) and Vyapar (no officer named) ([Khatabook](https://khatabook.com/en/privacy/); [Vyapar](https://vyaparapp.in/terms)). Third, RBI payment-aggregator rules don't apply while UPI money goes straight to the shop ([RBI](https://www.rbi.org.in/scripts/BS_ViewMasDirections.aspx?id=12896)). That changes if you ever collect money at an online-store checkout. One "Grievance and privacy contact" screen, dated and in English, Hindi and Gujarati, with a form that gives a reference number, covers the display duties in one go. These readings come from the texts, not from a lawyer. Have counsel confirm before May.

## A tidy back office runs on one case queue

Today the console has many separate screens: shops, accounts, registrations, claims, trade requests and agent suggestions. A team of 1–5 can't watch six screens. Every mature tool studied puts "what needs doing, and by when" first ([back-office notes](../research_notes/Platform%20admin%20gaps%20and%20AI%20features/back_office_organisation.md)). Stripe opens each connected account with an **"Actions required"** list, sorted by urgency, with due dates ([Stripe](https://docs.stripe.com/connect/dashboard/managing-individual-accounts)). Its account list has tabs like "Restricted soon" and saved personal views ([Stripe](https://docs.stripe.com/connect/dashboard/review-actionable-accounts)). Freshdesk sets reply and resolve targets by priority, reminds before a breach and escalates after it, with a separate target for WhatsApp ([Freshdesk](https://support.freshdesk.com/support/solutions/articles/37626)). Intercom links every back-office ticket to the customer's conversation. It shows customers just four states, each with a friendly label ([Intercom](https://www.intercom.com/help/en/articles/9730130-how-ticket-states-work)). Google and Microsoft go furthest. Staff can't open customer data without naming a support case they own, and that case number appears in the log the customer reads ([Google Cloud](https://docs.cloud.google.com/support/docs/privacy-best-practices)).

So the spine you are missing is **one case record**. Each case has a number, a shop, a type, a status, an owner, a due time, a channel and a language. Types include support, registration review, trade or plan change, payment claim, data export or delete, and AI suggestion. Fold the existing trade requests, registrations and claims into it. Make every admin action carry a case number plus a fixed reason code. If no case exists, the action creates one. Then build on top:

- **One queue page**, sorted by due time, with a reminder before the due time and one escalation after it.
- **A shop page that opens with an actions-required strip** (pending approval, overdue payment, open request, data request near its deadline), then one merged timeline of log rows, payments, plan changes, cases and notes. Keep two kinds of notes, as Zendesk does: lasting facts on the shop ("owner prefers Gujarati, calls after 8 pm") and notes on this case only ([Zendesk](https://support.zendesk.com/hc/en-us/articles/4408829170458)).
- **Saved views** such as "trial ends in 7 days", "payment overdue" and "no bills for 14 days".
- **Reply templates in English, Hindi and Gujarati**, marked as WhatsApp "Utility" templates. Meta allows only approved templates outside the 24-hour reply window ([Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization)).
- **A "My requests" screen for owners**, with four plain statuses (Received, Being worked on, Waiting for you, Solved) and a reply-time promise. Razorpay shows merchants only the last three open tickets, so this would beat it ([Razorpay](https://razorpay.com/docs/payments/dashboard/account-settings/support-tickets)).
- **Data export and delete requests as a case type**, due within 30 days, which is Shopify's rule for apps ([Shopify](https://shopify.dev/docs/apps/build/compliance/privacy-law-compliance)). Add a "legal hold" flag for records that must be kept a year under Rule 8(3).

Leave health scores, multi-level approval chains and big analytics for later. With 1–5 people, one second approver for money and deletions is enough. Bulk actions, if added, should show a count preview, cap at about 100 items as Zendesk does, and need a case and a reason ([Zendesk](https://support.zendesk.com/hc/en-us/articles/4408886890906)).

## Claude should read and write, never decide

The leading consoles use AI to **summarise, turn questions into searches, explain risk and draft text**. Almost none let it change anything on its own. Shopify Sidekick prepares drafts: "Your live store doesn't change until you review the draft changes and publish them". It can't touch payouts or account holds ([Shopify](https://help.shopify.com/en/manual/ai-powered-tools/sidekick/help-and-guidance)). Microsoft's Defender shows a plan to "Approve or Reject" before acting. Its query helper shows the generated query so the analyst can edit it ([Microsoft](https://learn.microsoft.com/en-us/defender-xdr/security-copilot-in-microsoft-365-defender)). Microsoft's Entra agents get their own identity, with fixed permissions and "reasoning and activity history" ([Microsoft Entra](https://learn.microsoft.com/en-us/entra/security-copilot/entra-agents)). Stripe lets you "Test rule" against past payments before "Add rule" ([Stripe](https://docs.stripe.com/radar/rules)). No product tells the end customer that an AI looked at their account. Extending your "who opened my shop" page to AI reads would be a first.

Your current "AI agent" is not an LLM. It is a rules job that files suggestions an admin approves under their own role. That shape is sound. But its own filings never reach the chained log, and approving a trial extension through it is hidden from the owner. The log can't name an AI actor either, because every row must point to a real user. Fix these before adding Claude.

**The foundation (about 2 days)** comes first:

- Give each AI feature its own actor in the log. The quickest way is a non-login "AI assistant (Claude)" user with no roles.
- Write one log row per AI run. The row holds the model, prompt version, input and output hashes, cost and the shop id. The owner then sees "AI checked your payment claim".
- Keep the full masked input and output in a separate table that is deleted after about 90 days. The permanent log can never be erased, so it must hold only ids and hashes.
- Mask names, phones, UPI IDs, PAN and Aadhaar-like numbers before any call. Never send owner photos.
- Add a per-feature off switch, a separate AI budget (today shops and admins share one 5,000-call daily cap), two to four weeks of silent "shadow mode" on past cases, and thumbs up/down.

Anthropic's own advice: put untrusted text only in tool results, JSON-encode it, keep tools least-privilege, and remember that model behaviour "is not a security control" ([Anthropic](https://platform.claude.com/docs/en/test-and-evaluate/strengthen-guardrails/mitigate-jailbreaks.md)).

The current models are **Haiku 5.5 at $0.10/$0.50**, Sonnet 5.5 at $2/$10 and Opus 5.5 at $4/$20 per million tokens in/out. Batch jobs cost half ([Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing.md)). Hindi scores 98.5% of English on Sonnet 5.5. Gujarati is not benchmarked, so test it ([Anthropic](https://platform.claude.com/docs/en/build-with-claude/multilingual-support.md)). No Claude option keeps current-model processing inside India. The Anthropic API offers only "global" or "us". Bedrock Mumbai routes globally. Google's regional endpoints serve only older models ([Anthropic](https://platform.claude.com/docs/en/manage-claude/data-residency.md); [Bedrock](https://platform.claude.com/docs/en/build-with-claude/claude-in-amazon-bedrock.md)). That is lawful today, because India has notified no restricted country. Transfer rules are expected around May 2027 ([Bar & Bench](https://www.barandbench.com/columns/the-dpdp-cross-border-transfer-rules-arent-live-yet-so-why-are-contracts-being-redrafted-as-if-they-are)). So send little, mask it, and say so in your notices. Avoid Fable 5.2: it costs twice as much as Opus and must keep data for 30 days.

The ranked features, for a 1–5 admin team:

| Rank | Feature | What Claude does | What stays human or in code | Model | Cost/month |
|---|---|---|---|---|---|
| 1 | Payment-claim check | Reads PDF statements or an optional UPI screenshot, pulls out UTR, amount and date | Code matches UTR and amount against the bank statement. A billing admin confirms. A screenshot is never proof | Haiku / Sonnet | $1–18 |
| 2 | Morning brief + alert explanations | Groups yesterday's log and explains alerts in two lines | Code finds the odd things and sets severity. AI can't hide an alert | Sonnet / Haiku | under $8 |
| 3 | Registration check | Compares signboard and inside photos with the typed shop name and type | Code checks duplicates, GPS and GSTIN. Admin approves. AI can't reject | Sonnet | $1–24 |
| 4 | Hindi/Gujarati notice drafts | Drafts the owner notice with an English back-translation | Code inserts dates, amounts and plans. Admin edits and sends | Sonnet | $2–35 |
| 5 | Plain-language log search | Turns "refunds by Admin-2 after 9 pm" into editable filter chips | The server runs a fixed, safe query | Haiku | $1–3 |
| 6 | Support-call brief | Five-line summary of the owner-granted view | Runs only while the owner's grant is on; customer names replaced | Haiku | $1–14 |
| 7 | Monthly access review | Writes the story and suggestions | SQL lists the facts word for word above it; a super admin signs off | Opus / Sonnet | under $1 |
| Later | Trade-request triage, suggestion drafts, risk explanations, read-only "ask the console" | — | No write tools, ever | Haiku / Sonnet | $5–90 |

The fraud warning behind rank 1 comes from Razorpay: "A logo, timestamp, transaction ID or notification sound does not authenticate a screenshot". It says to verify in a system you control and record the check ([Razorpay](https://razorpay.com/learn/fake-payment-screenshot-scam/)). Anthropic adds that Claude can't detect fake images ([Anthropic](https://platform.claude.com/docs/en/build-with-claude/vision.md)). At about 5,000 shops, the lean mix costs about **$45–70 a month** (about ₹4,000–6,300). Putting Sonnet everywhere at top volumes costs about $200. These are the researchers' estimates, not measurements, so measure real volumes for a month first. Pick a legal basis for each feature. Watching admins fits DPDP's employment purpose. Checking an owner's own claim fits "voluntarily provided for a purpose", if the claim screen says so. Anything touching a shop's customers should run only under the owner's support grant. Do not reuse the household AI-consent flag for admin features. Watch the approval rate. If admins approve nearly 100% of AI suggestions, they are rubber-stamping.

## One ranked build plan, about 42 developer-days

Sizes are rough estimates for one developer who knows the code. They come from the reviewers' figures, not from measured work. Phases A and B together take about 17.5 days and should finish **well before 13 May 2027**. The server-log part of B3 is already a CERT-In duty today.

| Rank | Work | What it fixes | Days |
|---|---|---|---|
| **A. Fix bugs first** | | | **~4.5** |
| A1 | Code lockout (5 wrong → 15-min lock + email), rate limit, chain set-up/verify/reset | Code guessing, enrolment race | 0.5 |
| A2 | Check `RevokedAt`; clear the code on sign-out and password change | Admin power after sign-out | 0.25 |
| A3 | Treat a non-status result as success only below 400; add test | False "paused" emails | 0.5 |
| A4 | Skip the shop audit on platform routes | Cross-shop leak | 0.5 |
| A5 | Capture all bodies, scalars and claim/payment ids; replace pictures with size+hash; mask phones/UPI in Detail and the CSV | Log forgets facts, keeps PII and MB photos | 1 |
| A6 | Handle half-done changes and failed-row write errors | Wrong "failed" status | 0.5 |
| A7 | Fix notice bar (filter before Take, per-owner seen, no notes on fraud/legal codes) | Missed or tipping-off notices | 0.5 |
| A8 | Clear reveal cache on sign-out; drop stale reason pre-fill; fix masked-email edit; ignore demo-logins file | Shared-browser leaks | 0.25 |
| A9 | Run the test suite with two-step and reasons on | Untested locks | 0.5 |
| **B. Close insider gaps and meet the law** | | | **~13** |
| B1 | Split database roles; app role can only add log rows; migrate at deploy; backup role; pass only needed settings | Log rewrite by the owner role | 1 |
| B2 | Set up production email + support address; daily chain head emailed and written to write-once storage; per-shop receipt number; heartbeat alert | Proof off the box; silent owner emails | 1 |
| B3 | Named server logins, no root SSH, fail2ban, panel 2FA; web log on; ship server logs off-box for 180+ days with an India copy; encrypted backups; stop laptop copies | Root insider; CERT-In 180-day duty | 1.5 |
| B4 | Deploy only from protected `main`; chained "deploy" row + email | Silent deploys | 0.5 |
| B5 | Tie tokens to live sessions; recovery codes; 2+ super admins; chained break-glass with alert; refuse unsafe switches and Development in production; log config-seeded admins | Config back doors | 1 |
| B6 | Log all admin reads; digit search counts as a reveal; reveal needs a permission; mask admins, agents, registrations, home address | Silent reads | 1 |
| B7 | "Which shop" lookup for proposals, registrations and users; trade-wide notices; enforce `catalogue`; route guards; chain support grant/revoke; name the rules agent and add its off switch | Changes hidden from owners | 1 |
| B8 | Second approval (3+ admins) or 24-hour cancellable delay (1–2 admins) on the 19 risky routes; type-to-confirm deletes | One admin acting alone | 3 |
| B9 | Alerts to all admins (out of hours, reveal bursts, role changes, break-glass); monthly 30-minute review | Nobody watching | 1.5 |
| B10 | CERT-In contact + 6-hour runbook; DPDP 72-hour breach runbook; grievance and privacy screen (En/Hi/Gu); processor contracts; one-year retention plan | Legal duties | 1.5 |
| **C. Organise the back office** | | | **~14.5** |
| C1 | Case record, fixed reason codes and case number on every action; fold in requests, registrations, claims | No spine | 3 |
| C2 | One queue with due times, reminders, one escalation | Six screens to watch | 1.5 |
| C3 | Shop page: actions-required strip, merged timeline, two kinds of notes | Scattered context | 2 |
| C4 | Saved views on the shops list | Repeated filtering | 0.5 |
| C5 | Reply templates in En/Hi/Gu, WhatsApp Utility marked | Slow replies | 1 |
| C6 | Owner "My requests" screen with 4 statuses | Owners in the dark | 1.5 |
| C7 | Owner screens: "who changed what" (own staff), devices and "log out everywhere", access-log CSV export, monthly access email | Gaps against rivals | 2 |
| C8 | Staff "request access" that the owner approves, with expiry | Owner must pre-grant | 2 |
| C9 | Data export and delete requests as a case type, 30-day due, legal hold | DPDP rights | 1 |
| **D. Add Claude** | | | **~10** |
| D0 | AI actor, run log, masking, off switches, separate budget, shadow mode, feedback | Accountable AI | 2 |
| D1 | Payment-claim check | Money and fraud toil | 2 |
| D2 | Morning brief + alert explanations | Oversight for a tiny team | 1.5 |
| D3 | Registration check | Field-agent fraud | 1.5 |
| D4 | Hindi/Gujarati notice drafts | Clear owner notices | 1 |
| D5 | Plain-language log search | Faster investigations | 1 |
| D6 | Support-call brief | Faster calls | 0.5 |
| D7 | Monthly access review | Supports B9 | 0.5 |

That is about eight to nine weeks for one developer. With two developers, A and B can run side by side and finish in about two and a half weeks.

## Conclusion

The lesson of this review is that accountability is a chain, and it breaks at its weakest layer, not its best one. Steps 1–7 made the admin panel strong. That strength now draws a careful insider toward the database, the server and the deploy script, where nothing is watched. The cheapest, highest-value work left is not new features. It is about four days of role splitting, off-box proof and server hygiene. Those few days turn "we log everything" from a claim into something you can prove. Until then, choose your words with shops carefully.

The same pattern points the way for AI. The platforms that use AI well don't trust it more. They record it better: its own name in the log, narrow powers, a human signature on every decision. Build the AI actor and the case number before the first Claude call. Then every AI feature inherits the accountability you have already paid for. Being first in India to tell a shop owner "our AI looked at your claim, here is when and why" is a trust advantage. No rival documents anything like it.
