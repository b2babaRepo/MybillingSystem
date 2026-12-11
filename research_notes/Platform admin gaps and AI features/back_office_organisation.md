# How commerce, payments and support SaaS companies organise their back office for thousands of small-business tenants

*Method: about 60 searches and page fetches, done in late November 2026. Findings without a tag come from pages that were opened and read. Findings tagged "(search summary)" come from a search tool's summary of the named vendor page, which was not opened, so check the wording before quoting. This pass builds on `research_notes/Accountable platform admin controls/rival_admin_features.md` (tenant-granted access, freezes, plan overrides) and does not repeat it, except where a point is needed for the argument.*

## Q1. What are the standard building blocks of a well-run SaaS back office, and which matter most for a team of 1–5 staff serving small Indian shops (phones, Hindi/Gujarati, WhatsApp)?

### Takeaway
The vendors studied share the same building blocks:
- one page per tenant, with an "actions required" strip at the top, a profile card, internal notes and an interaction timeline
- filterable work queues with status tabs and saved views
- SLA policies with reminders before a breach and escalations after it
- tickets that link customer work to internal back-office work
- macros (reply templates) with per-language variants
- bulk actions with hard caps and approvals
- per-tenant entitlement overrides
- segment-targeted banners and status-page notices
- formal data-request deadlines
- a few productivity metrics

For a team of 1–5 people, four matter most:
1. one combined queue with due times
2. a tenant page that shows "what needs doing" first
3. a case or ticket ID carried by every staff action
4. replies that work on WhatsApp, with Hindi and Gujarati templates

Health scoring, multi-level approval chains and big analytics suites can wait.

### Cited Findings

#### A. Tenant 360° page (one page per customer)
- **Stripe connected-account details page:**
  - An **Actions required** list at the top shows each open requirement or Stripe information request, with its due date, status and the capabilities it can affect.
  - It is ordered by urgency: Stripe information requests first, then `past_due`, `currently_due`, future and `eventually_due`.
  - Clicking a requirement opens remediation paths: submit the information for the account, send the account a remediation link, or open a prefilled Stripe Support form.
  - The page also has Profile, Personal details (owners), Capabilities, Balances/Money movement and a **Support cases** section.
  - The overflow menu offers **View Dashboard As** (see the dashboard as that account), pause/resume, and **Remove account**.
  - Sending or pulling funds needs Administrator role.
  - — [Stripe: Manage individual accounts](https://docs.stripe.com/connect/dashboard/managing-individual-accounts)
- Stripe accounts can be found by searching name, email or **metadata**. Stripe also puts verifications on hold for accounts with no activity in 540 days. — [Stripe: Manage individual accounts](https://docs.stripe.com/connect/dashboard/managing-individual-accounts)
- **Zendesk customer context panel:**
  - It sits beside each ticket. It shows a profile card (name, contacts, social identities, organisation, time zone, **preferred language**) and a user-notes editor. Text typed there belongs to the customer's profile, not to the ticket.
  - It also shows an **Interactions** list of recent tickets and events from integrated apps (filterable by app or event type), the 20 most recent help pages the customer viewed, and device information for chat/messaging.
  - Admins can add extra profile fields on Professional plans and above.
  - — [Zendesk: Viewing customer context](https://support.zendesk.com/hc/en-us/articles/4408829170458)
- **Zoho Desk:** a CRM icon beside the customer information on the Ticket Details page shows CRM data for the contact or account, for example subscription type, open opportunities and notes left by the account owner, with a link to open the record in Zoho CRM. — [Zoho Desk: Viewing Zoho CRM information inside tickets](https://help.zoho.com/portal/en/kb/desk/ticket-management/views-and-filters/articles/viewing-zoho-crm-information-inside-tickets)
- **Zoho CRM side:** tickets appear in a Zoho Desk related list on Accounts, Contacts and Deals, and a ticket can be linked to a deal so support can prioritise it (search summary). — [Zoho CRM: Zoho Desk integration](https://help.zoho.com/portal/en/kb/crm/integrations/zoho/zoho-desk/articles/zoho-desk-crm-integration)
- **Chargebee customer page:**
  - A "hero card" shows name, email and phone.
  - It lists subscriptions, billing info, payment methods and additional contacts.
  - Actions are Edit Customer, Update Billing Info, Create New Subscription, Record an offline payment, Delete Customer and **Clear Personal Data**.
  - — [Chargebee: Customers](https://www.chargebee.com/docs/billing/2.0/customers/customers)
- Chargebee **comments** can be added to customers, subscriptions and invoices. All staff on the site can see them, customers cannot. They cannot be edited (delete and re-add instead) and they can be exported. Chargebee also writes read-only "System" comments when a record changes. — [Chargebee: notes visible only to the business](https://support.chargebee.com/support/solutions/articles/255112) (search summary); [Chargebee API: Comments](https://apidocs.chargebee.com/docs/api/comments) (search summary)
- Chargebee Receivables has an **Activity** timeline per customer: reminders, issues, promises to pay and notes, with dates (search summary). — [Chargebee Receivables: customer details](https://www.chargebee.com/docs/receivables/customers/customer-details)
- **Recurly account notes:** internal notes on each account (for example refund reasons, requests, complaints) that customers never see, readable through a List Account Notes API (search summary). — [Recurly: Account management](https://docs.recurly.com/recurly-subscriptions/docs/account-management); [Recurly API: list account notes](https://docs.recurly.com/recurly-subscriptions/reference/listaccountnotes)

#### B. Work queues: onboarding/KYC review, disputes and claims, change requests
- **Stripe's Connected accounts list works as a queue.**
  - Status tabs: **All, Restricted, Restricted soon** (a capability will pause at the next due date), **In review, Rejected, Enabled, Accounts to review** (Restricted plus Restricted soon), and **Radar rule matches**.
  - It can be filtered and exported to CSV, optionally with remediation links to send to accounts.
  - The Rejected tab shows the date and reason, plus an appeal path where one exists.
  - — [Stripe: Review and take action on connected accounts](https://docs.stripe.com/connect/dashboard/review-actionable-accounts)
- Stripe flags inactive accounts by country: 180 days for European accounts with a Stripe-hosted dashboard, 240 days without one, and 540 days elsewhere. A **Last active** filter finds accounts close to the cut-off. **Mark as active** restarts paused verification. — [Stripe: Review and take action](https://docs.stripe.com/connect/dashboard/review-actionable-accounts)
- Stripe filters include:
  - **Next due date**, **Requirement status** (currently due / future / eventually due), Last active, Last payout, Payment balance and Volume
  - risk filters: **Lien**, **Rejected by / on / reason**, **Risk** (Radar level: not assessed, normal, elevated, highest) and **Rule currently matched**

  Example combination: the "Restricted soon" tab with balance greater than $1. — [Stripe: Connected account filters](https://docs.stripe.com/connect/dashboard/filters)
- Stripe lets platforms pause payments or payouts from the account page. Paused payouts stay pending for up to 10 days, then are cancelled back to the balance. The API shows `disabled_reason: platform_paused`, and the list can be filtered by risk action. — [Stripe: Pause payments and payouts](https://docs.stripe.com/connect/pausing-payments-or-payouts-on-connected-accounts)
- **Razorpay Partner dashboard (India), sub-merchant onboarding:**
  - Invite by email, by bulk XLSX/CSV upload (up to 50 MB and 5,000 rows; Razorpay emails a per-row success/failure report with error codes), or by a public referral link that can be shared on WhatsApp.
  - Tabs are **All Invites** (with resend) and **Accepted Invites** (check activation status, request KYC), plus **Switch** to open the sub-merchant's dashboard.
  - New sub-merchants start as **Not Submitted**.
  - — [Razorpay: Add sub-merchants from the dashboard](https://razorpay.com/docs/partners/technology-partners/onboard-businesses/add-on-features/add-submerchants-from-dashboard.md)
- **Razorpay KYC-access requests (service partners)** are tracked in an **Actions** tab. Statuses:
  - Request Merchant for KYC access
  - Waiting for Merchant approval
  - Request approved by Merchant
  - Request expired
  - Request rejected by Merchant once / twice / thrice

  A partner gets 3 tries. After the third rejection, only the merchant can finish KYC. — [Razorpay: Perform KYC (service partners)](https://razorpay.com/docs/partners/service-partners/perform-kyc.md)
- The Razorpay Accounts API uses statuses such as `activated`, `needs_clarification` and `rejected`, with webhooks on status changes (search summary). — [Razorpay: Account onboarding entity](https://razorpay.com/docs/api/partners/account-onboarding/entity)
- **Razorpay disputes:**
  - Each dispute has a respond-by date.
  - Accepting it deducts the amount and marks it lost; the API version cannot be undone.
  - Contesting means uploading evidence that goes to the customer's bank.
  - After the deadline, no action is allowed.
  - The exact number of days was not found.
  - (search summary) — [Razorpay: Disputes dashboard actions](https://razorpay.com/docs/payments/disputes/dashboard); [Razorpay API: accept dispute](https://razorpay.com/docs/api/disputes/accept)
- **Forest Admin Inbox** sends records to operators as tasks: a Todo/Doing list and a **Next ticket** button. An optional cap limits how many tasks one operator holds. An optional auto-unassign hands back tasks not done in time. Handling time is recorded per task, and managers see pending, in-progress and completed work across inboxes. No SLA timer feature was found. (search summary) — [Forest Admin: distribute tasks with inboxes](https://docs.forestadmin.com/user-guide/other-tabs/collaboration/distribute-tasks-with-inboxes); [Forest Admin: inbox dispatch](https://www.forestadmin.com/features/inbox-dispatch)
- **Forest Admin approvals:**
  - Approvals can sit on single actions, inbox tasks or workflow steps.
  - Rules can depend on the action, step, customer segment or jurisdiction. Examples are a refund above a threshold, an account freeze and a status override.
  - Chains can have several levels (reviewer, second reviewer, manager, compliance).
  - Overdue approvals can be escalated to another inbox or a manager.
  - Automated runs that fail, or that need a person, go to a fallback inbox flagged as escalated. An operator can restart them from the step where they stopped.
  - AI agents can pre-approve routine cases, but the page says approval authority is usually human.
  - — [Forest Admin: Approvals & Escalation](https://forest.app/features/approvals-escalation)
- **Intercom back-office tickets** hand work from the front line to teams such as finance. Each one is linked to the customer conversation so context is kept. Ownership is separate from the conversation. — [Intercom: When to use back-office tickets](https://www.intercom.com/help/en/articles/8300293-when-to-use-back-office-tickets); [Intercom: Tickets explained](https://www.intercom.com/help/en/articles/6436600-tickets-explained)

#### C. SLA policies, statuses and escalation
- **Freshdesk SLA policies:**
  - Targets for first response, every response and resolution, set for each priority (Urgent, High, Medium, Low).
  - Business hours or 24×7 calendar.
  - Conditions on company, group, product, source, type, contact or company segment, combined with AND/OR. The first matching policy wins, so VIP policies go at the top.
  - **Reminders** go out 5 minutes to 4 hours before a breach. **Escalations** cover first response, next response and resolution breaches, have multiple levels, go to the agent and/or managers, and fire from 5 minutes to 1 month after the breach.
  - Freshdesk Omni ships a separate default SLA for real-time channels, **including WhatsApp**.
  - Multiple policies, reminders and escalations need the Pro plan.
  - — [Freshdesk: SLA policies](https://support.freshdesk.com/support/solutions/articles/37626)
- **Zendesk SLA badges in views** show the next target. Hovering shows the other active targets and the exact breach time, and the badge disappears once the target is met (search summary). — [Zendesk: Viewing and understanding SLA targets](https://support.zendesk.com/hc/en-us/articles/4408832852122)
- Zendesk's pause behaviour is subtle: several targets keep running while a ticket is Pending (search summary). — [Zendesk: Troubleshooting common SLA issues](https://support.zendesk.com/hc/en-us/articles/4408885881498)
- **Intercom ticket states** have four categories: **Submitted, In progress, Waiting on customer, Resolved**.
  - States in the Waiting on customer category can pause SLAs, and a customer reply moves the ticket back to the first In-progress state.
  - A customer reply does not reopen a Resolved ticket unless a workflow is set up to do so.
  - Each custom state has an internal label and a customer-facing label.
  - — [Intercom: How ticket states work](https://www.intercom.com/help/en/articles/9730130-how-ticket-states-work)

#### D. Ticketing, macros, multilingual replies and WhatsApp
- **Zendesk macros:**
  - Shared macros (up to 5,000 per account) are made by admins; personal macros are visible only to their creator (and to admins).
  - Agents apply them from a menu or with a "/" shortcut.
  - A macro can add comment text, set fields, add or remove tags, change the assignee and add followers.
  - Field support is narrower than it looks: community answers say text and number fields can't be set.
  - (search summary) — [Zendesk: Creating macros](https://support.zendesk.com/hc/en-us/articles/4408844187034); [Zendesk API: Macros](https://developer.zendesk.com/api-reference/ticketing/business-rules/macros)
- **Freshdesk canned responses** support placeholders such as the requester's first name and ticket ID. Visibility is either "Myself" (personal folder) or "All agents", and admins organise them into folders (search summary). — [Freshdesk: Canned responses](https://support.freshdesk.com/support/solutions/articles/37577)
- **Zendesk dynamic content** gives one placeholder (`{{dc.name}}`) several language variants. Zendesk picks the variant that matches the customer's language, and macros can include these placeholders. Variants are flagged as possibly out of date when the default text changes. (search summary) — [Zendesk: Multiple-language support with dynamic content](https://support.zendesk.com/hc/en-us/articles/4408882999066); [Zendesk: Translating macros using dynamic content](https://support.zendesk.com/hc/en-us/articles/4776777747866)
- **Intercom AI Inbox Translations:**
  - Teammates read the conversation in their own language, and replies are translated back automatically.
  - Messages are labelled with the original language, and the original can be shown.
  - **Hindi is supported; Gujarati is not on the list.**
  - Unlimited use needs the Copilot add-on; otherwise each teammate gets 10 translated conversations a month.
  - — [Intercom: How to use AI Inbox Translations](https://www.intercom.com/help/en/articles/10545610-how-to-use-ai-inbox-translations)
- Intercom's AI agent Fin lists Hindi among its supported languages. Gujarati was not found. (search summary) — [Intercom: Fin AI Agent language support](https://www.intercom.com/help/en/articles/8322387-fin-ai-agent-language-support)
- **Zendesk intelligent triage:**
  - It classifies each ticket's topic (intent), sentiment (5 levels), language (about 150 languages) and entities, from the subject and first comment.
  - The results can drive triggers, automations, macros, SLAs, queues and views. A related Zendesk page gives the example of routing Spanish tickets to a Spanish-speaking team (that example is from a search summary).
  - It needs Suite or Support Professional, and the Copilot add-on to use the results in workflows.
  - The page does not say whether Hindi or Gujarati are covered.
  - — [Zendesk: Intelligent triage](https://support.zendesk.com/hc/en-us/articles/4550640560538)
- **WhatsApp in help desks:**
  - Outside the 24-hour customer-service window, a business may only send Meta-approved templates.
  - Before Meta verification, Freshdesk limits a business to 250 business-started conversations per rolling 24 hours.
  - WhatsApp tickets carry a channel icon and source name.
  - (search summary) — [Freshdesk: WhatsApp integration](https://support.freshdesk.com/support/solutions/articles/238137); [Freshdesk: Manage WhatsApp templates](https://support.freshdesk.com/support/solutions/articles/50000011591)
- Zendesk times the 24-hour window from when the customer sent the message, and each new customer message resets it. Zoho Desk also supports WhatsApp templates. (search summary) — [Zendesk: WhatsApp template messages](https://support.zendesk.com/hc/en-us/articles/5869718332954); [Zoho Desk: WhatsApp message templates](https://help.zoho.com/portal/en/kb/desk/for-administrators/multi-channel-support/im/articles/whatsapp-message-templates-user-guide)
- Meta has three template categories: **Marketing, Utility, Authentication**. Anything that isn't Utility or Authentication counts as Marketing, and Meta can re-label a template sent in as Utility as Marketing, which changes the price. Opt-in confirmation is a recognised utility use case. (search summary) — [Meta: Template categorization](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization)
- Indian khata/billing rivals appear to publish WhatsApp support lines alongside phone and email. The only source is a customer-care directory, not the companies' own pages, so this is weak evidence (search summary). — [Directory listing: Vyapar](https://www.indiacustomercare.com/vyapar-app-customer-care-no); [Directory listing: Khatabook](https://www.indiacustomercare.com/khatabook-customer-care-no-9606-800-800)

#### E. Internal notes, @mentions and edit history
- **Zendesk @mentions** in internal notes add the mentioned agent as a follower or CC, depending on settings, and show an in-app notification. Light agents can't mention, and customers can't be mentioned. Community posts say email notifications for mentions are unreliable. (search summary) — [Zendesk: Using mentions](https://support.zendesk.com/hc/en-us/articles/4928739064986)
- **Zendesk ticket events/audits** record every ticket update and say whether a person or a business rule (trigger or automation) made it. Each audit holds one or more events such as create, change, comment and redaction. (search summary) — [Zendesk API: Ticket audits](https://developer.zendesk.com/rest_api/docs/support/ticket_audits); [Zendesk: Ticket audit events reference](https://developer.zendesk.com/documentation/ticketing/reference-guides/ticket-audit-events-reference/)
- **Intercom back-office ticket notes** stay internal, but a teammate can cross-post one to the linked customer conversation. Changing the ticket's state posts an event to the conversation. — [Intercom: When to use back-office tickets](https://www.intercom.com/help/en/articles/8300293-when-to-use-back-office-tickets)
- Chargebee comments cannot be edited, which preserves history, and system comments record backend changes (search summary). Recurly notes are used for audit trails. One public example is a GitLab process asking Sales to note credited or cancelled invoices in Recurly so Finance keeps a trail (search summary). — [Chargebee API: Comments](https://apidocs.chargebee.com/docs/api/comments); [GitLab merge request](https://gitlab.com/gitlab-com/www-gitlab-com/-/merge_requests/914)

#### F. Saved views and segments
- Stripe's connected-accounts list lets a user change columns, filters and sort, then **Save list** as a named custom view. It appears as a tab, can be dragged, duplicated, renamed or deleted, and is personal to the user who made it. Filters are grouped into Suggested, Account, Properties, Requirements, Capability, Risk management, Tax and Metadata. — [Stripe: Review and take action](https://docs.stripe.com/connect/dashboard/review-actionable-accounts)
- LaunchDarkly's B2B guidance: target each account directly and build **segments of accounts per pricing plan** (search summary). — [LaunchDarkly: Contexts](https://launchdarkly.com/docs/home/flags/contexts/intro); [LaunchDarkly: managing entitlements](https://launchdarkly.com/blog/managing-entitlements-in-launchdarkly/)

#### G. Bulk actions and safeguards
- **Zendesk bulk edit** is capped at **100 tickets** at a time and cannot touch closed tickets. The Update Many API has the same 100-per-job limit. (search summary) — [Zendesk: Managing tickets in bulk](https://support.zendesk.com/hc/en-us/articles/4408886890906)
- **Chargebee:**
  - The bulk action on the customer list (delete, change auto-collection) is **admins only**.
  - Bulk operations go through a sample CSV that Chargebee **validates** before running (search summary).
  - The docs warn that leaving cancelled subscriptions in an "update subscriptions" file reactivates them (search summary).
  - — [Chargebee: Customers](https://www.chargebee.com/docs/billing/2.0/customers/customers); [Chargebee: Bulk operations](https://www.chargebee.com/docs/billing/2.0/data-operations/bulk-operations)
- Chargebee has **no built-in approval for bulk refunds**. It suggests separate "Refund Initiator" and "Refund Approver" roles, and admits that this is manual and depends on people following the process. — [Chargebee: bulk refunds with approval](https://www.chargebee.com/docs/billing/2.0/kb/data-operations/how-can-i-process-bulk-refunds-with-approval-in-chargebee)
- **Forest Admin four-eyes setup:** require approval for the action, give reviewers Approve permission and leave Self Approve off, so a requester can never approve their own request. Each decision records actor, time and reason. Decisions can be exported from History, and every approval is in the activity log, which is readable through the API. — [Forest Admin: Approvals & Escalation](https://forest.app/features/approvals-escalation)
- **Retool's own templates:** put every write behind a confirmation dialog, and log admin, change and timestamp to an audit table. Apply a discount only after approval, and log requester, approver, decision and time. (search summary) — [Retool: what operations teams build](https://retool.com/resources/what-operations-teams-build-in-retool)
- Razorpay's bulk sub-merchant upload has a hard limit (5,000 rows, 50 MB) and sends a per-row result report. — [Razorpay: Add sub-merchants from the dashboard](https://razorpay.com/docs/partners/technology-partners/onboard-businesses/add-on-features/add-submerchants-from-dashboard.md)
- Intercom tracker tickets let staff link many conversations and customer tickets to one issue, then send **one mass update** to every affected customer by Messenger and email. — [Intercom: Tickets explained](https://www.intercom.com/help/en/articles/6436600-tickets-explained)

#### H. Per-tenant feature flags and entitlements
- **Chargebee entitlement overrides** work per subscription:
  - grant a feature the plan doesn't include, raise a limit without changing the price, or hide a feature
  - a subscription-level override beats the plan's value
  - overrides can be **time-limited** from the subscription page

  (search summary) — [Chargebee API: Entitlement overrides](https://apidocs.chargebee.com/docs/api/entitlement_overrides); [Chargebee: Subscription entitlements](https://www.chargebee.com/docs/billing/2.0/entitlements/subscription-entitlements); [Chargebee: Scheduling entitlement overrides](https://www.chargebee.com/docs/billing/2.0/entitlements/scheduling-entitlements-overrides)
- **LaunchDarkly** supports custom "organization", "account" or "tenant" context kinds and multi-contexts (user plus organisation). An AWS partner post shows a tenant context carrying the subscription tier for plan-based flags. (search summary) — [LaunchDarkly: Contexts](https://launchdarkly.com/docs/home/flags/contexts/intro); [AWS APN blog: SaaS entitlement management with LaunchDarkly](https://aws.amazon.com/blogs/apn/simple-and-flexible-saas-entitlement-management-with-launchdarkly)
- Retool lists "toggle a feature flag for a specific user" and "refund a user's last payment" as typical admin-portal actions. Its rule of thumb: anything developers keep being asked to fix in the database should get a page in the admin portal. — [Retool: What makes a great admin portal](https://retool.com/blog/what-makes-a-great-admin-portal)
- AWS's SaaS Lens recommends one central place that maps feature flags to tenants (from the earlier notes; not re-checked). — [AWS Well-Architected SaaS Lens OPS 4](https://wa.aws.amazon.com/saas.question.OPS_4.en.html)

#### I. Announcements, in-app messages and maintenance/status pages
- **Intercom Banners** are code-free strips at the top or bottom of a site or app, used for promotions, announcements and service-outage notices, and targeted by customer criteria and behaviour. A June 2026 Banners API lets the same targeting appear on any surface (mobile apps included), and a dismissal syncs across surfaces. (search summary) — [Intercom: Announcing Banners](https://www.intercom.com/blog/announcing-banners); [Intercom changelog: Banners API](https://www.intercom.com/changes/en/147444-show-banners-on-any-surface-with-the-new-banners-api)
- **Atlassian Statuspage:**
  - Scheduled maintenance can notify email, SMS and webhook subscribers, with a reminder 60 minutes before the start.
  - SMS only goes out when an incident or maintenance is created, when it is resolved, and when maintenance begins.
  - Subscribers can follow only the components they care about.
  - Longer advance reminders aren't built in.
  - (search summary) — [Atlassian: Schedule maintenance](https://support.atlassian.com/statuspage/docs/schedule-maintenance); [Atlassian: Enable subscribers](https://support.atlassian.com/statuspage/docs/enable-subscribers/)
- Stripe tells a platform to notify its own connected accounts when it pauses them if those accounts have no Stripe-hosted dashboard, because Stripe sends them nothing. — [Stripe: Pause payments and payouts](https://docs.stripe.com/connect/pausing-payments-or-payouts-on-connected-accounts)

#### J. Data export and deletion requests
- **Shopify's three mandatory compliance webhooks:**
  - `customers/data_request`: give the data to the store owner.
  - `customers/redact`: sent 5 days after the deletion request.
  - `shop/redact`: sent **48 hours after a store uninstalls the app**; erase that store's data.
  - Apps must finish each action **within 30 days** and must not redact data they are legally required to keep.
  - — [Shopify: Privacy law compliance](https://shopify.dev/docs/apps/build/compliance/privacy-law-compliance)
- Chargebee has a one-click **Clear Personal Data** action on the customer page and an **Export Customers CSV** on the list. — [Chargebee: Customers](https://www.chargebee.com/docs/billing/2.0/customers/customers)
- **India, DPDP Rules 2025:**
  - Rule 14(3) requires a grievance system that answers within a reasonable period of **at most 90 days**, and a person must use it before going to the Data Protection Board.
  - Erasure is a right of the data principal, but no fixed erasure deadline was found; one analysis says only "without delay".
  - Sector laws that require keeping records override erasure.
  - Several analyses put the main compliance deadline around **May 2027** (an 18-month phase-in).
  - All of this comes from law-firm and government summaries, so check it with counsel. (search summary) — [PIB: DPDP Rules 2025 document](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf); [KPMG: DPDP compliance roadmap](https://assets.kpmg.com/content/dam/kpmgsites/in/pdf/2025/12/dpdp-act-and-rules-compliance-roadmap.pdf.coredownload.pdf); [Legal500/Saga Legal: 18-month countdown](https://www.legal500.com/firms/237811-saga-legal/c-india/news-and-developments/the-privacy-timer-starts-now-analysing-the-dpdp-rules-and-its-18-month-countdown)
- Google advises customers to leave sensitive data out of support cases (card numbers, passwords, health data, government IDs) and lets them ask for accidentally shared data to be removed from the case. — [Google Cloud: Privacy best practices with Customer Care](https://docs.cloud.google.com/support/docs/privacy-best-practices)

#### K. Churn and health dashboards
- **Health-score guides** agree on a weighted mix of:
  - usage (active users, feature breadth)
  - support (severity and trend matter more than raw counts; SLA breaches and reopens)
  - payment status
  - relationship/sentiment

  Weights vary. Freshworks' example puts usage at 40% and support tickets at 30%. One guide suggests keeping to 5–10 signals. Metabase suggests storing each score as a dated snapshot rather than overwriting it. (search summary) — [Freshworks: Customer health scoring guide](https://freshworks.com/explore-cx/customer-health-scoring-a-practical-guide); [ZoomInfo: Customer health score](https://pipeline.zoominfo.com/sales/customer-health-score); [Metabase: Health score](https://www.metabase.com/metrics/health-score); [LaunchRock: Customer health score](https://www.launchrock.com/library/expert-advice/customer-health-score)
- Gainsight has published ways to build a health score **without usage data**. The page was not opened. — [Gainsight blog](https://www.gainsight.com/blog/3-ways-to-structure-your-customer-health-score-no-usage-data-required/)
- **Chargebee RevenueStory churn reports:**
  - Churn by signup date: churn in the first 30 days is read as a product-fit warning.
  - Churn breakdown summary: days from activation to cancellation.
  - Voluntary vs involuntary churn, classified by `cancel_reason`.
  - Some reports are premium-only.
  - (search summary) — [Chargebee: Churn reports](https://www.chargebee.com/docs/billing/2.0/reports-and-analytics/churn); [Chargebee: churn by signup date](https://www.chargebee.com/docs/billing/2.0/kb/reports-and-analytics/what-is-churn-breakdown-by-signup-date-metric-in-revenuestory)
- Stripe's **Last active** filter is based on payouts, payments, transfers, top-ups and dashboard logins. In effect it is an inactivity signal that drives action. — [Stripe: Connected account filters](https://docs.stripe.com/connect/dashboard/filters)

#### L. Staff productivity metrics
- **Zendesk Explore:**
  - One-touch tickets = tickets solved after one agent reply (stricter for messaging: solved without going through Pending or On-hold).
  - First reply time is measured from ticket creation, or from when the ticket was offered to the agent on the productivity dashboard.
  - The agent view reports reply times, resolution times, one-touch count, satisfaction and tickets solved.
  - (search summary) — [Zendesk: Explore recipes reference](https://support.zendesk.com/hc/en-us/articles/4409149172890)
- Forest Admin records **handling time** per completed task, including approval time where an approval was needed (search summary). — [Forest Admin: distribute tasks with inboxes](https://docs.forestadmin.com/user-guide/other-tabs/collaboration/distribute-tasks-with-inboxes)

#### M. General guidance from internal-tools vendors
- **Retool:**
  - The main goal of an admin portal is to take routine support work off developers.
  - Give read-only vs edit access by job, and check permissions in the API too.
  - Keep audit logs so mistakes can be undone, and use SSO.
  - Smaller teams can skip SEO and de-prioritise mobile and page speed.
  - — [Retool: What makes a great admin portal](https://retool.com/blog/what-makes-a-great-admin-portal)
- **Basedash:** a support agent should be able to see account details without being able to change things like billing rates. A spreadsheet-like feel keeps training short. (search summary; vendor marketing) — [Basedash: Internal tools in 2026](https://www.basedash.com/blog/internal-tools-in-2026-admin-panels-ops-dashboards-and-back-office-automation)

### Inferences
- **Common shape:** all the mature tools put "what needs doing, and by when" first:
  - Stripe's ordered **Actions required** list and the Restricted soon / Accounts to review tabs
  - Freshdesk and Zendesk SLA badges and reminders
  - the Forest Admin inbox

  Plain record-editing screens come second.
- **For 1–5 staff,** the highest-value blocks, in order:
  1. One queue across every kind of pending work, each item with an owner, status, due time and age. A tiny team cannot watch six separate screens.
  2. A shop page that opens with an actions-required strip and a merged timeline.
  3. A case ID on every staff action.
  4. WhatsApp-native replies through Hindi/Gujarati/English templates.
  5. A simple request-status view for the shop owner (see Q3).
- **Can wait:**
  - multi-level approval chains: with 1–5 people, one second approver (often the founder) for money and destructive actions is enough
  - learned health scores
  - large analytics suites
  - LaunchDarkly-class flag systems: a per-shop override table with an expiry date covers the need
- **Language:** AI translation is uneven for this market. Intercom covers Hindi but not Gujarati, and Zendesk's language list was not confirmed. The safer approach is pre-written template variants per language, in the Zendesk dynamic-content style, with AI translation as a helper that staff check.
- **WhatsApp rules affect design:**
  - Replies after 24 hours, and any announcement, must use Meta-approved templates.
  - Service and outage notices should be written to qualify as Utility; promotions are Marketing and need opt-in.
- **Mobile:** Retool's advice to de-prioritise mobile assumes desk-based staff. A team serving phone-first shops may itself work from phones, so queue and shop-page views should at least work on a phone. This is a judgement, not a sourced fact.

### Gaps
- Shopify's internal merchant-support tools (what Shopify support staff see) are not public. Only merchant-facing flows were found (see Q3).
- No public source on how Indian khata/billing rivals (Khatabook, Vyapar, OkCredit) run their back office, queues or SLAs. Only directory listings of WhatsApp support numbers were found, and they are unreliable.
- The Zoho partner admin console showed no renewals or expiry pipeline. The Zoho Partner Store dashboard shows a customer retention rate (search summary — [Zoho Partner Store dashboard](https://www.zoho.com/store/partner/help/dashboard-sign-up.html)).
- The number of days Razorpay allows to answer a dispute was not found.
- No vendor documents a dry-run or preview step for bulk actions as such. Chargebee validates the CSV, and Razorpay reports per-row results afterwards. "Preview before apply" is inferred good practice.
- No published productivity benchmarks for very small support teams were found.

## Q2. How do these tools link each staff action to a ticket/case and to a customer?

### Takeaway
The strongest pattern comes from Google and Microsoft: staff cannot touch customer data without naming a valid support case, the system checks they own that case, and the case ID is written into the log the customer can read. SaaS help desks and admin tools do the lighter version:
- internal work items are always linked to the customer conversation (Intercom)
- every change records who did it, or which rule did, with a timestamp (Zendesk audits, Retool, Forest Admin)
- reasons are stored with approvals, rejections and escalations (Forest Admin)
- support cases appear on the tenant's own page (Stripe)

### Cited Findings
- **Google Cloud:**
  - Support staff must enter a valid business reason before accessing customer content, such as an active support case or bug number for a case they own.
  - Internal systems check things like case ownership.
  - Customers see the justification, for example `CUSTOMER_INITIATED_SUPPORT`, in Access Transparency logs.
  - — [Google Cloud: Privacy best practices with Customer Care](https://docs.cloud.google.com/support/docs/privacy-best-practices)
- Google's Access Transparency page says the logs give the reason for each access, citing specific support tickets where relevant. Combined with Access Approval, a customer can audit the whole chain: support ticket, access request, approval, access. (search summary) — [Google Cloud: Access Transparency](https://cloud.google.com/security/products/access-transparency)
- **Microsoft Customer Lockbox:**
  - The engineer's access request includes the tenant name, the **service request (ticket) number** and the estimated time needed.
  - The customer's approver can open the ticket from the request.
  - Requests expire if not answered: 12 hours by default in Microsoft 365, 4 days in Azure.
  - (search summary) — [Microsoft Purview: Customer Lockbox requests](https://learn.microsoft.com/purview/customer-lockbox-requests); [Azure: Customer Lockbox overview](https://learn.microsoft.com/azure/security/fundamentals/customer-lockbox-overview)
- **Stripe:**
  - Each connected account's page lists that account's support cases with Stripe from the last 90 days.
  - The platform can add context through a "Send Stripe Support an email" form, and the connected account does not see those emails.
  - Some remediation paths open a prefilled support form from the requirement itself, so the case starts from the specific account and requirement.
  - — [Stripe: Manage individual accounts](https://docs.stripe.com/connect/dashboard/managing-individual-accounts)
- **Stripe records risk actions on the account itself:**
  - a pause shows as `disabled_reason: platform_paused`
  - accounts can be filtered by risk action
  - rejected accounts show who rejected them (Stripe or the platform) and why

  — [Stripe: Pause payments and payouts](https://docs.stripe.com/connect/pausing-payments-or-payouts-on-connected-accounts); [Stripe: Connected account filters](https://docs.stripe.com/connect/dashboard/filters); [Stripe: Review and take action](https://docs.stripe.com/connect/dashboard/review-actionable-accounts)
- **Intercom:**
  - All back-office tickets are linked to a conversation.
  - A state change posts an event into the linked conversation, and notes can be cross-posted.
  - Tracker tickets link many customer tickets to one problem, and changing the tracker's state prompts changes to the linked tickets.
  - — [Intercom: When to use back-office tickets](https://www.intercom.com/help/en/articles/8300293-when-to-use-back-office-tickets); [Intercom: Tickets explained](https://www.intercom.com/help/en/articles/6436600-tickets-explained); [Intercom: back-office and tracker linking (search summary)](https://www.intercom.com/help/en/articles/8300306-how-to-manage-tracker-tickets)
- **Linking gaps at Intercom:** community requests from 2024 say back-office tickets could not be linked to tracker tickets, and creating a customer ticket and a back-office ticket through the API does not link them automatically. Whether this has changed is not confirmed. (search summary) — [Intercom Community: link back-office to tracker](https://community.intercom.com/ideas/link-back-office-tickets-to-tracker-ticket-7889); [Intercom Community: API linking](https://community.intercom.com/ideas/how-to-link-customer-and-back-office-tracker-tickets-via-api-8182)
- **Zendesk:** each ticket audit records who made each change, or which trigger or automation, and the customer context panel lists the customer's past interactions next to the current ticket (search summary for audits). — [Zendesk API: Ticket audits](https://developer.zendesk.com/rest_api/docs/support/ticket_audits); [Zendesk: Viewing customer context](https://support.zendesk.com/hc/en-us/articles/4408829170458)
- **Forest Admin:** approvals, rejections and escalations are stored with actor, time and reason as part of the case's audit trail, and appear in an activity log readable through the API. Inbox tasks are created from records, so each task is tied to the record. — [Forest Admin: Approvals & Escalation](https://forest.app/features/approvals-escalation)
- **Retool templates** log requester, approver, decision and timestamp for an approved discount, and admin, change and timestamp for every account edit (search summary). — [Retool: what operations teams build](https://retool.com/resources/what-operations-teams-build-in-retool)
- **Razorpay:**
  - A service partner can't do KYC for a sub-merchant until the sub-merchant approves a KYC-access request, and each request has a visible status.
  - Aggregator partners switch into a sub-merchant dashboard only after OAuth consent (earlier notes).
  - — [Razorpay: Perform KYC (service partners)](https://razorpay.com/docs/partners/service-partners/perform-kyc.md); [Razorpay: Switch dashboard](https://razorpay.com/docs/partners/technology-partners/onboard-businesses/add-on-features/switch-dashboard)
- **Shopify:** a partner needs the merchant's collaborator request code and chooses the permissions. Merchants approve, and can limit access to certain apps and channels. Collaborator access to managed stores lapses after 90 days with no login (search summary). — [Shopify Dev: Collaborations](https://shopify.dev/docs/apps/build/dev-dashboard/stores/collaborations); [Shopify Help: Collaborator accounts](https://help.shopify.com/en/manual/your-account/staff-accounts/collaborator-accounts)
- Recurly and Chargebee keep notes and comments on the customer record. Chargebee comments cannot be edited, and system comments log backend changes. Teams use them to record why money moved, for example a GitLab process asking that credited or cancelled invoices get a note. (search summary) — [Chargebee API: Comments](https://apidocs.chargebee.com/docs/api/comments); [Recurly: Account management](https://docs.recurly.com/recurly-subscriptions/docs/account-management); [GitLab merge request](https://gitlab.com/gitlab-com/www-gitlab-com/-/merge_requests/914)

### Inferences
- A practical design for a small platform:
  - Every admin action on a shop (approve, block, plan or trade change, refund, data export or delete, support access) carries a required case ID plus a short reason. Where no case exists, the action creates one.
  - The activity-log row stores admin, shop, case ID, reason, before/after values and time.
  - The case page then shows its own trail.
  - This copies the Google/Microsoft pattern without the heavy consent machinery.
- Keep notes on two levels, as Zendesk does: profile notes on the shop (lasting facts such as "owner prefers Gujarati, calls after 8pm") and case notes (this issue only).
- Make actions taken by an automation or AI agent show as such, the way Zendesk shows "system" actor events, so staff can tell human from automated actions.

### Gaps
- No public details on how Shopify, Stripe or Razorpay staff tools require a case ID before staff open a merchant's data internally. Only Google and Microsoft document this.
- Zendesk's and Freshworks' tenant-granted access ("account assumption", "Freshworks Access") is covered in the earlier notes. Whether those access logs record a ticket number was not found.

## Q3. What do customers see of the provider's support work (ticket status, SLA, history, who is handling it)?

### Takeaway
Customers usually see:
- a list of their requests, with ID, dates, last activity and a short, friendly status (often fewer states than staff use)
- notifications when the status changes
- an expected reply time
- for staff access, a request they approve or a log showing the reason and case number

Internal notes, back-office tickets and the provider's messages to third parties are hidden by default. Customers without a vendor-hosted dashboard see nothing unless the platform tells them.

### Cited Findings
- **Zendesk customer portal ("My activities > Requests"):**
  - By default it shows Subject, Ticket ID, Created, Last activity and Status.
  - Statuses are simplified: New, Open and On-hold show as Open; Pending shows as **"Awaiting your reply"**; Solved and Closed show as Solved.
  - Users can filter and search, see their organisation's requests, and admins can add ticket properties to the page template.
  - (search summary) — [Zendesk: customer portal ticket statuses](https://support.zendesk.com/hc/en-us/articles/4408825864858); [Zendesk: Submitting and tracking requests](https://support.zendesk.com/hc/en-us/articles/4408846805530)
- **Intercom:**
  - Each ticket state has a customer-facing label, shown in the Messenger, emails and the customer portal once the ticket is shared.
  - Editing a label updates the Messenger and future emails; old emails keep the old wording.
  - Customers can open tickets without starting a chat.
  - — [Intercom: How ticket states work](https://www.intercom.com/help/en/articles/9730130-how-ticket-states-work); [Intercom: Tickets explained](https://www.intercom.com/help/en/articles/6436600-tickets-explained)
- Each Intercom state has a "notify customer when a ticket moves to this state" switch, on by default (search summary). — [Intercom: Customize ticket states](https://intercom.com/help/en/articles/8687982-customize-ticket-states)
- Intercom back-office tickets are internal by default. Sharing is allowed or blocked per ticket type (a fraud-investigation type might never be shared), and at most one back-office ticket per conversation can be shared. — [Intercom: When to use back-office tickets](https://www.intercom.com/help/en/articles/8300293-when-to-use-back-office-tickets)
- **Intercom reply-time expectations:**
  - The Messenger shows office hours outside working hours, and a reply time inside them.
  - The reply time can be fixed ("in a few hours") or dynamic, using the team's median first reply time over the last 7 days. With fewer than 5 conversations it falls back to "replies as soon as they can".
  - Team-level hours override workspace settings.
  - (search summary) — [Intercom: Share your expected response time](https://www.intercom.com/help/en/articles/732436-share-your-expected-response-time); [Intercom: Set your default office hours](https://www.intercom.com/help/en/articles/732390-set-your-default-office-hours)
- **Razorpay merchant dashboard (India):**
  - **Support Tickets** shows the last three open tickets (closed ones are not shown); clicking a ticket ID opens its details.
  - Merchants can request an update, add information and attach screenshots.
  - Only Owner and Admin roles can raise tickets.
  - Only tickets raised from the dashboard are visible.
  - Razorpay asks merchants to reply on the existing ticket rather than open a new one.
  - — [Razorpay: Support tickets](https://razorpay.com/docs/payments/dashboard/account-settings/support-tickets)
- **Stripe:**
  - Express accounts see a notice that their platform paused payments or payouts, telling them to contact the platform.
  - Accounts without a Stripe-hosted dashboard get no message from Stripe.
  - The platform can see its connected accounts' Stripe support cases from the last 90 days. Exceptions include accounts that opted out of sharing, accounts linked to several platforms, and accounts that are platforms themselves. The platform's own notes to Stripe stay hidden from the account.
  - — [Stripe: Pause payments and payouts](https://docs.stripe.com/connect/pausing-payments-or-payouts-on-connected-accounts); [Stripe: Manage individual accounts](https://docs.stripe.com/connect/dashboard/managing-individual-accounts)
- **Staff access made visible to customers:**
  - Google customers read Access Transparency logs with the justification for each access.
  - Microsoft customers approve or deny Lockbox requests that show the ticket number (search summary).
  - Razorpay sub-merchants see a consent screen or email for a partner's KYC-access request.
  - — [Google Cloud: Privacy best practices](https://docs.cloud.google.com/support/docs/privacy-best-practices); [Microsoft Purview: Customer Lockbox requests](https://learn.microsoft.com/purview/customer-lockbox-requests); [Razorpay: Perform KYC](https://razorpay.com/docs/partners/service-partners/perform-kyc.md)
- **Shopify (July 30, 2026):** new collaborator requests show merchants:
  - how long the partner organisation has been on Shopify
  - the country it registered in
  - the country the request came from
  - an approximate range of stores it works with

  — [Shopify changelog: Partner details on collaborator requests](https://shopify.dev/changelog/partner-details-on-collaborator-requests.md)
- **Outages and maintenance:** Statuspage subscribers get notices by email, SMS or webhook, can follow chosen components only, and get a reminder 60 minutes before maintenance (search summary). — [Atlassian: Schedule maintenance](https://support.atlassian.com/statuspage/docs/schedule-maintenance)
- Intercom tracker tickets push one update to every affected customer. — [Intercom: Tickets explained](https://www.intercom.com/help/en/articles/6436600-tickets-explained)
- From the earlier notes: Square says compliance-deactivation appeals are usually reviewed within 48 hours. — [Square Help 8648](https://squareup.com/help/us/en/article/8648-appeal-a-compliance-deactivation-of-your-square-account)

### Inferences
- **Request list in the shop app:** a "My requests" screen showing ID, topic, created date, last update and one of four plain statuses:
  - Received
  - Being worked on
  - Waiting for you
  - Solved

  These mirror Intercom's categories and Zendesk's "Awaiting your reply". Add an expected reply time (Intercom style) and a WhatsApp message on each status change, sent as a Utility template. This gives shop owners more than Razorpay's last-three-open list.
- **Notices on blocks and freezes:** shops have no other dashboard, so the platform must notify them itself when it blocks, freezes or changes their plan (the Stripe lesson). Each notice should give a reason, a case ID and an appeal path (the Square lesson).
- **Staff-access log for owners:** a read-only list of when support staff opened their shop and against which case would match the Google/Microsoft transparency pattern, and builds trust.

### Gaps
- Not confirmed whether Zendesk's portal or Intercom's Messenger shows customers the name of the assigned agent. The pages read do not say.
- No source found on customer-visible SLA countdowns. Vendors show expected reply time, not a breach timer.
- Freshdesk's customer portal was not researched in detail.

## Q4. Which ideas are quick wins for an existing admin console that today has: a shops list with status/plan filters, a shop page (people, notes, billing, trades, support view, approve/block), accounts list, admins and roles, field agents and shop registrations, plans/offers/payments, an admin activity log, and an AI agent that suggests actions for approval?

### Takeaway
The console already has most of the raw parts. The quick wins connect them rather than adding new modules:
1. a single case/ticket record that every action and request hangs off
2. an "Actions required" strip and merged timeline on the shop page
3. saved views on the shops list
4. SLA due times and reminders on queues
5. language-aware reply templates usable on WhatsApp
6. guarded bulk actions, using the same approval queue the AI agent already feeds
7. a "My requests" status view for shop owners

### Cited Findings
These are the vendor patterns behind each quick win. All are cited above; repeated briefly here so this section can be read on its own.
- **Actions-required strip:** Stripe's ordered list of due items with dates and remediation paths at the top of each account page. — [Stripe: Manage individual accounts](https://docs.stripe.com/connect/dashboard/managing-individual-accounts)
- **Saved views:** Stripe's personal saved list views, editable columns and filter categories, including Last active, Next due date, balance and risk. — [Stripe: Review and take action](https://docs.stripe.com/connect/dashboard/review-actionable-accounts); [Stripe: Connected account filters](https://docs.stripe.com/connect/dashboard/filters)
- **SLA due times and reminders:** Freshdesk targets per priority with reminders and multi-level escalations; Zendesk SLA badges. — [Freshdesk: SLA policies](https://support.freshdesk.com/support/solutions/articles/37626); [Zendesk: SLA targets (search summary)](https://support.zendesk.com/hc/en-us/articles/4408832852122)
- **Case status model:** Intercom's four state categories with internal and customer-facing labels. — [Intercom: How ticket states work](https://www.intercom.com/help/en/articles/9730130-how-ticket-states-work)
- **Linked internal work:** Intercom back-office tickets linked to conversations, with events posted on state change. — [Intercom: When to use back-office tickets](https://www.intercom.com/help/en/articles/8300293-when-to-use-back-office-tickets)
- **Case ID as the reason for access:** Google's case-number justification and Microsoft Lockbox's service-request number. — [Google Cloud: Privacy best practices](https://docs.cloud.google.com/support/docs/privacy-best-practices); [Microsoft Purview: Customer Lockbox (search summary)](https://learn.microsoft.com/purview/customer-lockbox-requests)
- **Approvals:** Forest Admin threshold-based approvals, four-eyes without self-approval, reasons recorded, AI pre-approval only for routine cases; Chargebee's initiator/approver split. — [Forest Admin: Approvals & Escalation](https://forest.app/features/approvals-escalation); [Chargebee: bulk refunds with approval](https://www.chargebee.com/docs/billing/2.0/kb/data-operations/how-can-i-process-bulk-refunds-with-approval-in-chargebee)
- **Bulk caps:** Zendesk's 100-item cap; Razorpay's per-row result report; Chargebee's admin-only bulk actions and CSV validation. — [Zendesk: Managing tickets in bulk (search summary)](https://support.zendesk.com/hc/en-us/articles/4408886890906); [Razorpay: Add sub-merchants](https://razorpay.com/docs/partners/technology-partners/onboard-businesses/add-on-features/add-submerchants-from-dashboard.md); [Chargebee: Customers](https://www.chargebee.com/docs/billing/2.0/customers/customers)
- **Templates:** Zendesk macros, Freshdesk canned responses with placeholders, and Zendesk per-language dynamic content. — [Zendesk: Creating macros (search summary)](https://support.zendesk.com/hc/en-us/articles/4408844187034); [Freshdesk: Canned responses (search summary)](https://support.freshdesk.com/support/solutions/articles/37577); [Zendesk: Dynamic content (search summary)](https://support.zendesk.com/hc/en-us/articles/4408882999066)
- **WhatsApp template rules:** templates outside the 24-hour window; Utility vs Marketing categories. — [Freshdesk: WhatsApp (search summary)](https://support.freshdesk.com/support/solutions/articles/238137); [Meta: Template categorization (search summary)](https://developers.facebook.com/documentation/business-messaging/whatsapp/templates/template-categorization)
- **Per-shop entitlements:** Chargebee subscription-level, time-limited entitlement overrides. — [Chargebee: Entitlement overrides (search summary)](https://apidocs.chargebee.com/docs/api/entitlement_overrides)
- **Data requests:** Shopify's 48-hour and 30-day deadlines; DPDP's 90-day grievance cap. — [Shopify: Privacy law compliance](https://shopify.dev/docs/apps/build/compliance/privacy-law-compliance); [KPMG: DPDP roadmap (search summary)](https://assets.kpmg.com/content/dam/kpmgsites/in/pdf/2025/12/dpdp-act-and-rules-compliance-roadmap.pdf.coredownload.pdf)
- **Announcements:** Intercom segment-targeted banners for outage notices; Statuspage maintenance notice plus a 60-minute reminder. — [Intercom: Banners (search summary)](https://www.intercom.com/blog/announcing-banners); [Atlassian: Schedule maintenance (search summary)](https://support.atlassian.com/statuspage/docs/schedule-maintenance)
- **Productivity:** Zendesk one-touch rate, first reply time and tickets solved per agent; Forest Admin handling time. — [Zendesk: Explore recipes (search summary)](https://support.zendesk.com/hc/en-us/articles/4409149172890); [Forest Admin inboxes (search summary)](https://docs.forestadmin.com/user-guide/other-tabs/collaboration/distribute-tasks-with-inboxes)
- **Health:** a few dated signals (usage or last active, payment status, support severity). — [Metabase: Health score (search summary)](https://www.metabase.com/metrics/health-score); [Stripe: Connected account filters](https://docs.stripe.com/connect/dashboard/filters)

### Inferences
Ranked roughly by value for effort. This is a synthesis, not vendor fact. A quick search of the code by class name found no class named Ticket or Case. Migration names show that shop trade-change requests and admin action reasons already exist. That is a name check, not a code review.

1. **Case record as the spine.**
   - Fields: ID, shop, type (support, registration review, trade change, plan change, payment claim/dispute, data export, data deletion, AI suggestion), status (Received / In progress / Waiting on shop / Resolved), owner, priority, due-by, channel (WhatsApp, phone, app, field agent) and language.
   - Fold the existing trade-change requests and shop registrations into it as case types.
   - Require a case ID plus a reason on every activity-log write.
2. **Shop page header.**
   - An "Actions required" strip ordered by urgency: pending approval, overdue payment, trade or plan request, unanswered case, data request near its deadline.
   - Key facts: plan and payment status, last active, open cases, tags, a simple health badge.
   - A merged timeline of activity log, payments, plan changes, cases and notes.
3. **Saved views on the shops list**, for example:
   - Trial ends in 7 days
   - Payment overdue
   - Not active for 14 days
   - Registered by field agent and awaiting approval
   - Open case past due

   Use per-user views first, as Stripe does.
4. **One combined queue page** for all open cases, sorted by due time. Show a due/overdue badge, send a reminder to the owner before the due time, and escalate to the senior admin after it (Freshdesk-style, one level).
5. **Reply templates in English, Hindi and Gujarati** with placeholders (shop name, owner name, case ID). Mark which ones are approved WhatsApp Utility templates, so replies after 24 hours and status-change messages stay within Meta's rules.
6. **Bulk actions with guard rails:**
   - a count preview
   - a hard cap (around 100, as Zendesk does)
   - a required reason and case
   - per-row results
   - approval by a second admin for money, plan or block changes

   Send AI-agent suggestions through the same approval queue, and never let the agent approve its own work (Forest Admin's no-self-approval rule).
7. **"My requests" in the shop app**, with the four plain statuses, the expected reply time and a WhatsApp notice on each status change. Show a notice with reason, case ID and appeal path when a shop is blocked or changed.
8. **Data export and delete requests as a case type**, with a due date of 30 days or less (Shopify's bar; the DPDP grievance cap is 90 days) and a "legal hold" flag for records that must be kept. Check the retention duties with counsel.
9. **Per-shop feature overrides with an expiry date** (grant a feature or raise a limit until a date), shown on the shop page and logged with a case.
10. **Light announcements:**
    - an in-app banner targeted by plan, trade, city or language
    - a maintenance notice with a reminder about 1 hour before
    - the same text sent as a WhatsApp Utility template to opted-in owners
11. **Small metrics panel**, per staff member: first reply time, time to resolve, cases resolved, share solved in one reply, SLA misses. Plus churn signals: shops going inactive, failed renewals in the first 30 days.

### Gaps
- No evidence on which of these features measurably reduce churn or support load for Indian small-shop software. The ranking is judgement.
- Not checked: whether Meta would classify status-change and outage messages as Utility for this use case, or the per-message cost in India.
- Not checked: the console's actual data model. The quick-win mapping relies on the feature list in the brief plus a class-name search.
