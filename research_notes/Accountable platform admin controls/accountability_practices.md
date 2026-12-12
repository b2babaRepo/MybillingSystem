# Accountability and safety controls for internal platform admins (multi-tenant SaaS)

## Which controls do major SaaS vendors actually implement, and how?

### Takeaway
Big vendors combine three things: customer-visible logs of staff access that carry a justification (Google Access Transparency), access that the customer must approve and that expires (Google Access Approval, Salesforce Grant Login Access, Shopify collaborator codes), and audit logs that can be streamed out with defined retention (GitHub). Enforced MFA and fine-grained roles (Stripe) are standard.

### Cited Findings
- Google Access Transparency: each log entry records the resource and action, the time, the **reason** (justification codes such as CUSTOMER_INITIATED_SUPPORT, with a case number), and who did it. Accesses under the same justification share one event_id — [Google Cloud: Reading Access Transparency logs](https://cloud.google.com/logging/docs/audit/reading-access-transparency-logs?authuser=3); [Access Transparency overview](https://docs.cloud.google.com/assured-workloads/access-transparency/docs/overview)
- Google Access Approval lets customers approve or deny staff access requests. Together with Access Transparency it gives an auditable chain from support ticket to request, approval and access. Customers can allow only CUSTOMER_INITIATED_SUPPORT requests — [Access Transparency overview](https://docs.cloud.google.com/assured-workloads/access-transparency/docs/overview)
- Access Transparency requires a paid support tier (Standard, Enhanced or Premium) and the Private Logs Viewer role to see the logs — [Access Transparency overview](https://docs.cloud.google.com/assured-workloads/access-transparency/docs/overview)
- Salesforce "Grant Account Login Access": the customer user chooses an access duration (a number of days) for the support team. Access can be revoked early, and actions taken while logged in as the user are audited. You cannot grant login access while you are yourself logged in as someone else — [Veeva support](https://support.veeva.com/hc/en-us/articles/360005884093-How-to-Grant-Login-Access-in-Salesforce); [Webkul](https://webkul.com/blog/grant-login-access-salesforce/); [CloudAnswers](https://intercom.help/cloudanswers/en/articles/3223557-salesforce-grant-login-access) (secondary sources, not Salesforce's own docs)
- Shopify collaborator access: a partner must enter a 4-digit code that the merchant generates (default for all merchants since 4 Dec 2023). The merchant gets an email and a Home notification, can change permissions before accepting, and can generate a new code at any time, which cancels the old one. Only the owner, or staff with "Manage collaborator requests", can approve — [Shopify Help: Collaborator accounts](https://help.shopify.com/manual/your-account/staff-accounts/collaborator-accounts); [Shopify changelog](https://shopify.dev/changelog/collaborator-request-code-now-required-to-initiate-request-for-store-access)
- GitHub Enterprise keeps most audit events for a configurable period of up to 6 months (Git events for 7 days). The log can be streamed to S3, Azure, Datadog or GCS for longer retention. A paused stream loses no data for up to 7 days — [GitHub Docs: Streaming the audit log](https://docs.github.com/en/enterprise-cloud@latest/admin/monitoring-activity-in-your-enterprise/reviewing-audit-logs-for-your-enterprise/streaming-the-audit-log-for-your-enterprise); [GitHub Resources](https://resources.github.com/learn/pathways/administration-governance/essentials/access-capture-consume-audit-logs)
- Stripe: an Administrator or Super Administrator can require 2FA for every team member, and invitees must set it up before joining. Some risky roles, such as Transfer Analyst moving funds, only work when the account requires 2FA, which ties a risky action to stronger authentication — [Stripe: Require two-step authentication](https://support.stripe.com/questions/require-two-step-authentication-for-your-team); [Stripe User roles](https://docs.stripe.com/get-started/account/teams/roles)
- NIST SP 800-53 AU-9 (Protection of Audit Information) protects logs and logging tools against unauthorised access, change and deletion, and is in the LOW, MODERATE and HIGH baselines. AC-6 (least privilege) limits who can reach the logs — [UpGuard summary of AU-9](https://www.upguard.com/compliance/nist-sp-800-53/au/au-9) (vendor summary)
- OWASP Top 10 2025 includes A09 "Security Logging & Alerting Failures", so alerting is now named next to logging — [OWASP Top 10 2025 A09](https://owasp.org/Top10/2025/A09%5F2025-Security%5FLogging%5Fand%5FAlerting%5FFailures/). OWASP's Logging Cheat Sheet and Logging Vocabulary give the event types and names to log (authz failures, session events, admin actions) — [OWASP Logging Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html); [Logging Vocabulary](https://cheatsheetseries.owasp.org/cheatsheets/Logging_Vocabulary_Cheat_Sheet.html)

### Inferences
- A pattern a small SaaS can copy: the merchant generates a code or toggle → an admin requests access with a reason and ticket → access lasts N hours and is read-only by default → every action is logged and shown to the merchant in an "Access by support" page → the merchant can revoke at any time.
- Requiring a reason code on every privileged access follows Google's justification model.

### Gaps
- I did not fetch Atlassian's or Salesforce's own docs. The Salesforce details above come from third-party support pages.
- Searches found no vendor docs on four-eyes approval for refunds or plan comps, on break-glass procedures, or on masking PII in staff consoles. Those recommendations rest on general practice, not on citations.
- I did not check Google Workspace's version of Access Transparency, only Google Cloud's.

## What do Indian law and standards require (DPDP Act 2023 / Rules 2025, CERT-In 2022, RBI, ISO 27001 / SOC 2)?

### Takeaway
CERT-In already requires logs of all ICT systems to be kept for a rolling 180 days in India, and incidents to be reported within 6 hours. DPDP Rules 2025 (Rule 6) require access control, logging and keeping logs for one year, and Rule 7 requires breach notice to the Board and to affected people. Most of the DPDP Rules take effect around 13 May 2027.

### Cited Findings
- CERT-In Directions (28 Apr 2022, under IT Act s.70B(6), in force 27 Jun 2022): enable logs of all ICT systems and keep them securely for a **rolling 180 days within India**. Give them to CERT-In with an incident report or on request. Report incidents **within 6 hours** of noticing them — [Linklaters](https://www.linklaters.com/en/insights/blogs/digilinks/2022/may/india-new-and-onerous-cyber-security-framework-and-breach-reporting-obligations); [Khaitan ERGO](https://khaitanco.com/sites/default/files/2022-04/Ergo_30042022.pdf); [Internet Society brief](https://www.internetsociety.org/wp-content/uploads/2022/06/IIB-India-CERT-In-Directions-2022.pdf)
- The CERT-In FAQs reportedly allow logs to be stored outside India if a copy is kept in India. The Directions do not list exactly which logs to keep — [ManageEngine](https://www.manageengine.com/log-management/cyber-security/cert-in-compliance-for-indian-enterprises.html) (vendor; check against the FAQ text)
- DPDP Rules 2025 (G.S.R. 846(E), 13 Nov 2025), Rule 6 minimum safeguards: encryption, obfuscation or tokenisation; access control; logging and monitoring of access; backups; keeping logs and personal data for **one year** to detect and investigate breaches (unless another law requires otherwise); and contracts with processors. Commentary maps this to ISO 27001 Annex A.8.15 (Logging) — [dpdpa.com Rule 6](https://dpdpa.com/dpdparules/rule6.html); [Cyril Amarchand/Shroff alert](https://www.cyrilshroff.com/wp-content/uploads/2025/11/Client-Alert-DPDP-Rules-Nov-2025.pdf); [Khaitan ERGO Nov 2025](https://www.khaitanco.com/sites/default/files/2025-11/ERGO%20-%20Digital%20Personal%20%20Data%20Protection%20Rules%20-%2015%20November%202025.pdf)
- Some commentary also describes a one-year duty to keep personal data, traffic data and logs under Rule 8(3), which mainly covers erasure for specified classes of fiduciaries — [Mondaq](https://www.mondaq.com/india/data-protection/1706890/a-closer-look-at-the-dpdp-rules-2025) (check against the Gazette text)
- Breach notice: DPDP Act s.8(6) and Rule 7. Tell each affected Data Principal and the Board **without delay**, then send the Board a detailed report **within 72 hours** (longer if the Board allows). The duty applies to any personal data breach, whether or not it is likely to cause harm. The penalty ceiling is up to Rs 200 crore — [dpdpa.com Rule 7](https://www.dpdpa.com/dpdparules/rule7.html); [Taxmann](https://www.taxmann.com/post/blog/personal-data-breach-intimation-rule-7-dpdp); [KS&K](https://ksandk.com/data-protection-and-data-privacy/dpdp-data-breach-notification-timeline/)
- Phasing: Rules 3, 5–16 and 22–23 apply 18 months after notification, around **13 May 2027**. As of Nov 2026 they are not yet in force, but the deadline is about 6 months away — [Mondaq](https://www.mondaq.com/india/data-protection/1706890/a-closer-look-at-the-dpdp-rules-2025); [India Briefing](https://www.india-briefing.com/news/dpdp-rules-2025-india-data-protection-law-compliance-40769.html)

### Inferences
- Keeping admin audit logs for at least 1 year satisfies both CERT-In (180 days) and DPDP Rule 6 (1 year). Keep the logs in India, or keep a copy there.
- An admin's unauthorised viewing of a merchant's customer phone numbers could itself count as a "personal data breach" under DPDP. That gives a legal reason for masking PII, logging every read of it, and alerting on unusual reads.
- Merchants are Data Fiduciaries for their customers' data, and the platform is likely their processor. Rule 6 safeguards flow to the platform through contracts, so a customer-visible access log helps merchants show they are complying.

### Gaps
- RBI: not researched. It matters only if the app handles payments (payment aggregator rules, the 2018 storage localisation circular). Not verified here.
- I did not get primary text for ISO 27001:2022 A.8.2 (privileged access rights), A.5.18 (access rights review) or SOC 2 CC6.1–6.3. Only the A.8.15 mapping above is cited.
- I did not read the Gazette text itself; the clause numbering comes from law-firm summaries.
- I did not check the DPDP rights of Data Principals (access, correction, erasure, grievance within 90 days) in detail.

## What is practical for a small team (1–5 admins)?

### Takeaway
Use low-cost controls that build on each other: an append-only, hash-chained audit table with a required reason; enforced MFA; merchant-approved, time-limited, read-only "support access" shown to the merchant; masked phone numbers; a self-approval rule or delay for destructive actions; and a simple alert and monthly review.

### Cited Findings
- Vendors already show these controls at small scale: approval by code (Shopify), a duration picked by the customer (Salesforce), reason codes (Google), required 2FA (Stripe), and streaming logs to outside storage (GitHub) — see the sources in section 1.
- Logs must be protected from change and deletion, including by admins (AU-9) — [UpGuard AU-9](https://www.upguard.com/compliance/nist-sp-800-53/au/au-9)
- Missing alerting is now an OWASP Top 10 category — [OWASP A09:2025](https://owasp.org/Top10/2025/A09%5F2025-Security%5FLogging%5Fand%5FAlerting%5FFailures/)

### Inferences (recommendations, not sourced mandates)
- Audit log: admin ID, action, target tenant or record, timestamp, IP, reason code with free text or ticket, and JSON of the values before and after. Make it insert-only (the app's database user cannot UPDATE or DELETE). Chain hashes (each row stores the hash of the previous row) and ship a daily copy off the server. Keep it for at least 1 year, with a copy in India.
- Merchant-facing "Support access" page: the merchant turns access on for 1–24 hours, read-only by default; write access needs a separate opt-in. The merchant sees every admin action and can revoke instantly.
- Two-person rule: with 1–2 admins, use a delay plus notification instead (for example, a deletion or plan comp runs after 24 hours, and the merchant and the other admin are notified and can cancel). With 3–5 admins, require a second admin to approve deletions, refunds and plan comps.
- Break-glass: a sealed, separate super-admin credential. Using it triggers an alert to all admins and a mandatory written review afterwards.
- Login security: TOTP or passkey MFA for every admin, re-authentication before risky actions, short admin sessions (for example 30 minutes idle, 8 hours maximum), and optionally an IP allowlist or VPN for the admin console.
- Masking: show phone numbers as XXXXXX1234 by default. Revealing the full number requires a reason, is logged, and has a rate limit.
- Alerts: on bulk reads or exports, out-of-hours access, break-glass use, and an admin changing their own roles. Review all admin accounts and roles each quarter.

### Gaps
- I found no published benchmark or case study that sizes these controls for 1–5-person teams. The recommendations come from synthesis.
