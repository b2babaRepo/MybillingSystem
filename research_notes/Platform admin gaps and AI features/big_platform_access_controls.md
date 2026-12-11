# How large SaaS and cloud platforms make their own staff's access to customer data accountable and visible (as of 29 Nov 2026)

Note on sources: I fetched vendor pages directly unless a bullet says "(search result, page not fetched)" or "(from earlier notes)". Google moved its docs during 2026. cloud.google.com/assured-workloads/... now returns 301 to docs.cloud.google.com/..., and support.google.com/a/answer/... returns 301 to knowledge.workspace.google.com/... (I saw these redirects on 29 Nov 2026). This file builds on research_notes/Accountable platform admin controls/ and avoids repeating it.

## 1. Mechanism by mechanism: trigger, approval, duration, what the customer sees, retention, export

### Takeaway
Mature platforms stack four layers. First, their own staff have no standing access; elevation is time-boxed and a second person inside the vendor approves it (Microsoft's internal Lockbox, Google-style privileged access managers). Second, for access to customer content the customer gives the final approval, with a short window to answer and a hard cap on how long access lasts. Microsoft 365 Customer Lockbox gives the customer 12 h to respond and caps access at 4 h. Azure leaves requests in the customer's queue for 4 days. Workspace grants 5, 15 or 30 days. GitHub gives the owner 20 days to respond and Support 5 days of access. Third, every staff access goes into a log the customer can see. Each entry carries an enumerated justification code, the ticket number, where the accessor is located, who employs them, their job family, and a link to the approval. Google now also marks accesses by AI support agents as their own accessor type. Fourth, the exceptions are published: auto-approval during outages, legal requests, inadvertent exposure and "break glass". Where possible these are logged too.

### Cited Findings

#### Google Cloud: Access Transparency (AxT)
- **What it records:** the affected resource and action, the time, the reason, and the accessor's physical location, employer and job category. Cloud Audit Logs cover the customer's own users; AxT covers Google personnel — [AxT overview](https://docs.cloud.google.com/assured-workloads/access-transparency/docs/overview)
- **Log fields:**
  - `principalOfficeCountry`: the country of the accessor's permanent desk (ISO 3166-1 alpha-2). It shows `??` when unknown and a continent code for low-population countries.
  - `principalPhysicalLocationCountry`: the country the access was made from.
  - `principalEmployingEntity`, for example `Google LLC`.
  - `principalJobTitle`: the job family. **A value of `Support Agent` means an AI support agent, and its location fields are `??`.**
  - `product`, `reason.type`, `reason.detail` (for example "Case number: bar123").
  - `permissionDetails.permissionType`: up to two values, such as `DATA_READ` or `ADMIN_READ`. `permissionDetails.logAccessed` is true when only logging data was touched.
  - `accesses.methodName` (for example `GoogleInternal.Read`) and `accesses.resourceName`.
  - `eventId`: shared by all accesses made under one justification.
  - `accessApprovals`: the names of the Access Approval requests that allowed the access. It is filled only when Access Approval is on, and logs from before **24 March 2021** don't have it.
  - Log name `.../logs/cloudaudit.googleapis.com%2Faccess_transparency`, severity `NOTICE`.
  - Source: [Reading AxT logs](https://docs.cloud.google.com/assured-workloads/access-transparency/docs/reading-logs)
- **The five justification codes** — [Reading AxT logs](https://docs.cloud.google.com/assured-workloads/access-transparency/docs/reading-logs):
  - CUSTOMER_INITIATED_SUPPORT: the customer asked for it, for example through a support case.
  - GOOGLE_INITIATED_SERVICE: system management and troubleshooting; may be tagged "TAM Support".
  - THIRD_PARTY_DATA_REQUEST: a legal request or process, including legal process from the customer.
  - GOOGLE_INITIATED_REVIEW: security, fraud, abuse or compliance.
  - GOOGLE_RESPONSE_TO_PRODUCTION_ALERT: keeping systems reliable, such as checking whether an outage affects the customer or ensuring backup and recovery.
- **How customers watch it:** a Logs Explorer filter on `logName`, a SIEM, the Cloud Monitoring API or Cloud Run functions, and logs-based metrics with alerting policies. The Private Logs Viewer role restricts who can read the logs — [Reading AxT logs](https://docs.cloud.google.com/assured-workloads/access-transparency/docs/reading-logs)
- **Gaps are listed per service rather than as one general exclusion list:**
  - Agent Search, Gemini Enterprise Agent Platform and Vector Search: access by Google personnel "isn't always logged".
  - BigQuery: when Customer Care views query text, table names, dataset names or dataset ACLs, a log entry "might not" be created. Viewing data or query results does create one.
  - Cloud Armor: global policies produce no logs.
  - Source: [AxT supported services](https://docs.cloud.google.com/assured-workloads/access-transparency/docs/supported-services)
- **Enablement may have changed:** the current enable page says "Access Transparency is a default security control for every Google Cloud organization". If AxT is turned off, the Access Approval UI may be unavailable — [Enable AxT](https://docs.cloud.google.com/assured-workloads/access-transparency/docs/enable). This conflicts with the earlier notes, which said a paid support tier was needed (from earlier notes; [AxT overview](https://docs.cloud.google.com/assured-workloads/access-transparency/docs/overview)). Treat it as a change in 2025–26 whose exact date I couldn't find.

#### Google Cloud: Access Approval (the customer approves staff access before it happens)
- **Trigger:** Google administrators, "including Cloud Customer Care and engineering teams", must request access to Customer Data in enrolled services.
- **Notification:** a preconfigured email or a Pub/Sub message.
- **Approval:** an authorized customer administrator approves in the console or through the API. "Access is granted only after the Access Approval request is approved." Support response times grow by the time Care waits for approval.
- **Signing:** each request is signed, by default with a Google-managed key. The customer can instead use its own asymmetric Cloud KMS key or a Cloud EKM key.
- **Revocation and history:** active approvals "may be revoked at any time". The history shows approved, dismissed, revoked and expired requests.
- **Outage exception:** in time-sensitive outages a request "may be automatically approved without the customer's action". Such requests are logged in an `auto approved` state. Auto-approval is turned off for EU Data Boundary with Access Justifications and for Sovereign Controls by Partners.
- **Setup:** AxT must be on. Enrolment can be at project, folder or org level, for all services (including Preview and future services), GA services only, or chosen services.
- Source: [Access Approval overview](https://docs.cloud.google.com/assured-workloads/access-approval/docs/overview)
- **Approver and expiry details:**
  - The approver role is `roles/accessapproval.approver`, which can go to users, service accounts or groups.
  - The approver picks an expiry date and time. **Bulk approval can't set an expiry.**
  - An approval lets any Google staff whose request matches its scope (same justification, location or desk location) access the resource until it expires, or until the justification stops being valid, for example when the support case closes. **An approval gives no IAM role.**
  - Unapproved requests are dismissed automatically "within 14 days or before the request expires". Dismissing a request only removes it from the pending list.
  - Source: [Approve requests](https://docs.cloud.google.com/assured-workloads/access-approval/docs/approve-requests)

#### Google Cloud: Key Access Justifications (KAJ)
- **Trigger:** every cryptographic operation on an enrolled Cloud KMS or external key returns a justification. Most key use comes from automated systems serving the customer's own workloads. Google personnel may use keys for backup, support, troubleshooting, reliability and compliance or abuse investigations.
- **Policy:** a Cloud KMS policy approves or denies use based on the justification code. With some external key managers, the policy is "exclusively enforced by the external key manager".
- **Timing:** existing keys start receiving justifications within 24 h of enrolment.
- **Link to Access Approval:** with a custom signing key, an Access Approval request goes ahead only if the KAJ policy also allows its justification.
- **Availability:** only inside Assured Workloads data boundaries.
- Source: [KAJ overview](https://docs.cloud.google.com/assured-workloads/key-access-justifications/docs/overview)

#### Google Cloud: Privileged Access Manager (just-in-time access for the customer's own admins; shows the vendor-grade pattern)
- **Entitlements** set who may request access, whether a justification is required, which roles are granted, the longest a grant may last, and the approvers.
- **Approvals:** up to **two sequential approval levels, with up to five approvals per level** (Preview; needs Security Command Center Enterprise or Premium). Approvers can be required to justify their decision.
- **Notifications:** email to requesters, approvers and entitlement admins.
- **Expiry and revocation:** a grant expires if nobody approves or denies it **within 24 hours** or by its scheduled start. Roles are removed automatically when the grant ends, using time-based IAM Conditions.
- **Retention:** grants are deleted from PAM **30 days** after they end; the audit logs stay.
- **Emergency use case:** "Allow select emergency responders to perform critical tasks without having to wait for approval", with a justification required.
- Source: [PAM overview](https://docs.cloud.google.com/iam/docs/pam-overview)

#### Google Workspace
- **Access Transparency editions:** Frontline Plus, Enterprise Plus, Education Standard and Plus, and Enterprise Essentials Plus.
- **Workspace AxT entry fields:**
  - Resource name, product (Gmail, Drive and so on) and owner email.
  - The action, "Resource accessed", and the date.
  - The reason, such as "Customer Initiated Support - Case Number: 12345678", plus tickets.
  - Actor home office (a country or continent code, or `??`), actor organizational unit, and any "on behalf of" users.
  - Log ID, IP ASN, **agent details for AI-agent actions**, and the Access Management policy, if one is set.
- **Gap for legal requests:** logs "might not be available" if Google can't legally tell you.
- **Viewing and alerting:** in the security investigation tool (needs the Security center admin privilege), by forwarding to Cloud Logging, or through the Reports API. **Email alerts can be set on chosen filters or on all AxT logs.**
- Source: [Workspace AxT log events](https://knowledge.workspace.google.com/admin/reports/access-transparency-log-events)
- **Retention and lag:**
  - Admin log events and AxT log events: near real time ("couple of minutes"), kept **6 months**.
  - Vault log events: kept indefinitely. Email log search: 30 days.
  - "Administrators cannot delete log event data or change how long it is available."
  - In rare cases events "might not be reported".
  - Source: [Data retention and lag times](https://knowledge.workspace.google.com/admin/reports/data-retention-and-lag-times)
- **Access Approvals (Workspace):**
  - Needs the Assured Controls or Assured Controls Plus add-on.
  - Requests arrive in the Alert center under the "Access Approvals request" type, with optional email.
  - Each request shows the scope, resource type, access region, **duration of 5, 15 or 30 days**, end date, status (Pending, Approved, Denied, Approval Revoked or Expired) and request ID.
  - An admin approves for 5, 15 or 30 days or declines, with an explanation saved in Alert history. This needs the "Manage Access Approvals requests" privilege.
  - An active approval can be revoked. **Declining a new request doesn't cancel earlier approvals.**
  - **Bypass:** "single-customer outage remediation and legal requests". Events appear in the AxT logs and as the "Access Approvals admin action" audit event. Support takes longer to respond while it waits.
  - Source: [Workspace Access Approvals](https://knowledge.workspace.google.com/admin/security/access-approvals-require-google-staff-to-request-approval-before-viewing-support-data)
- **Alert center:**
  - "User granted Admin privilege" and "User's Admin privilege revoked" show the affected user and the admin who made the change.
  - "Admin password reset" is "limited to 25 events every 2 hours".
  - Other alerts: "Primary admin changed", SSO profile added, updated or deleted, suspicious login, and government-backed attacks.
  - **Google mandatory service announcements (Product, Security, Billing, Legal) go to primary admins, and "Admins can't opt-out".**
  - Source: [Alert details](https://knowledge.workspace.google.com/admin/security/view-alert-details)
- **Security investigation tool:** "Administrator queries and actions in the investigation tool can be reviewed in Admin log event data" — so investigators are themselves audited. The navigation also lists "Require reviewers for bulk actions" — [About the security investigation tool](https://knowledge.workspace.google.com/admin/security/about-the-security-investigation-tool)
- **Multi-party approval (MPA) for sensitive admin actions:**
  - **Covered actions:** 2-Step Verification, account recovery, session control, Advanced Protection, login challenges, passwordless, domain-wide delegation, SSO with a third-party IdP (in the UI and through the API), Context-Aware Access, adding or removing domains or changing the primary domain, Calendar and Groups sharing, **Vault export**, and **role assignment and role-privilege updates (in the UI and through the API)**.
  - **Approvers:** super admins, or admins holding the "Multi Party Approval > Review…" privileges.
  - **Not stated on the page:** how long a request lasts, and whether you can approve your own request. The page was last updated 2026-11-10.
  - Source: [MPA for sensitive actions](https://knowledge.workspace.google.com/admin/security/multi-party-approval-for-sensitive-actions)
  - Launched **April 2024**; domain-wide delegation was added **August 2024** and per-action controls **June 2025**. Sources disagree on whether it is on by default — [Workspace Updates, Apr 2024](https://workspaceupdates.googleblog.com/2024/04/multi-party-approvals-for-sensitive-admin-actions.html); [Jun 2025](https://workspaceupdates.googleblog.com/2025/06/more-granular-controls-for-multi-party-approvals-for-sensitive-admin-actions.html) (search result, page not fetched)

#### Microsoft 365: Customer Lockbox
- **Services covered:** Exchange Online, SharePoint, OneDrive, Teams and Windows 365. **"All Microsoft 365 Copilot interactions are covered by Customer Lockbox"** through Exchange Online.
- **Flow:**
  1. The user opens a support request.
  2. The engineer files a Lockbox request with the tenant name, **service request number**, start time, **estimated duration** and service.
  3. **A Microsoft Support manager approves first.**
  4. The customer's approvers are emailed. These are holders of the Customer Lockbox access approver role, and Global Admins are notified too.
  5. The customer approves in the admin center (Support > Customer Lockbox Requests) or with `Set-AccessToCustomerDataRequest`.
- **Limits:** if the request is rejected or **not approved within 12 hours**, it expires. **Access lasts at most 4 hours**; the engineer can ask for less. Access is then revoked automatically.
- **Audit trail:**
  - Approvals and denials are logged as `Set-AccessToCustomerDataRequest`, with the date, the approver's IP, user `BOXServiceAccount@…`, item = the request GUID, and `ApprovalDecision`.
  - **The engineer's actions are logged with User = "Microsoft Operator"** and the name of each activity. All fall within 4 hours of approval.
  - Records can be exported to CSV or found with `Search-UnifiedAuditLog -UserIds "Microsoft Operator"`.
- **Other behaviour:**
  - "There is no built-in option to alert administrators"; Microsoft points customers to Defender for Cloud Apps.
  - Customer Lockbox does **not** cover law-enforcement or third-party requests.
  - Lockbox emails contain no sign-in links.
  - It is included in E5 and G5, or as an add-on.
  - Customers can check emails against the request history. Lockbox is covered by the SOC 1 report.
- **Microsoft's internal Lockbox:** the second person "can't be the requestor".
- Source for all of the above: [Customer Lockbox requests](https://learn.microsoft.com/en-us/purview/customer-lockbox-requests) (updated 2026-06-01)

#### Microsoft: internal zero standing access for service engineers
- **Lockbox criteria:** "Lockbox brokers all access to Microsoft 365 systems and customer data" (just-in-time, just-enough access). A request is approved only when all of these hold:
  - The engineer is eligible.
  - The engineer is in the right Lockbox role.
  - The time requested is within the maximum.
  - There is a legitimate justification.
  - The resource is within the engineer's scope.
  - A manager approves.
- **Logging:** all requests and actions are logged and exposed through the **Office 365 Management Activity API**.
- **Admin access path:**
  - Engineers connect only from Secure Admin Workstations: USB disabled, strict application allow-lists, no email.
  - Connections go through a Terminal Service Gateway using FIPS 140-2 encryption. **Sessions disconnect after 15 min idle and sign out after 24 h.** MFA uses a separate physical smart card.
  - Each server allows one session per admin.
  - Remote PowerShell exposes only the cmdlets the Lockbox grant allows — "Get-Mailbox… might be available, but… Set-Mailbox… wouldn't".
- Source: [M365 service engineer access control](https://learn.microsoft.com/en-us/compliance/assurance/assurance-microsoft-365-service-engineer-access-control)

#### Microsoft Azure: Customer Lockbox
- **Prerequisite:** at least a Developer support plan.
- **Services:** 40+ services, including Azure SQL, Storage, AKS, VMs, Log Analytics and OpenAI.
- **Internal checks:** the engineer's just-in-time request is assessed on scope, whether the identity is isolated or uses MFA, and internal approvers.
- **Customer approvers:**
  - Subscription scope: Owner or Azure Customer Lockbox Approver for Subscription.
  - Tenant scope: Global Admin.
  - **Roles granted after a request starts are ignored**, so a PIM-eligible role must be activated before the request.
- **Request handling:**
  - Notification by email, or an alternate email for service principals.
  - The approver can open the linked **support ticket** for context.
  - **A request stays in the queue for four days**, then expires.
  - If approved, access lasts the duration stated in the request.
- **Logs:**
  - Activity Log operations "Create Lockbox Request", "Approve Lockbox Request", "Deny Lockbox Request" and "Lockbox Request Expiry".
  - Tenant-scoped requests go to the Entra audit log (Service = Access Reviews).
  - The portal's History tab has been removed.
- **Exclusions:** "break glass" emergencies; inadvertent exposure, such as a packet capture during network troubleshooting; and external legal demands.
- Source: [Azure Customer Lockbox](https://learn.microsoft.com/en-us/azure/security/fundamentals/customer-lockbox-overview) (dated 2026-07-21)

#### Microsoft: privileged access management and the unified audit log
- **Purview Privileged Access Management** gives just-in-time approval for individual tasks:
  - The policy, the request, the approval email to the approver group, and the requester's notice of approval or denial are each logged in the audit log.
  - Limit of 30 policies; it covers Exchange.
  - Microsoft describes it as giving "zero standing privileges".
  - Source: [Purview PAM](https://learn.microsoft.com/en-us/purview/privileged-access-management)
- **Audit retention:**
  - Audit (Standard) was **raised from 90 to 180 days** for records created **on or after 17 Oct 2023**.
  - With Audit (Premium), an unmodifiable default policy keeps Exchange, SharePoint, OneDrive and Entra records for **1 year** for E5-licensed users.
  - Custom policies offer 7 days, 30 days, 6 months, 9 months, or 1, 3, 5 or 7 years, and **10 years** with an add-on. Up to 50 policies are allowed.
  - Source: [Audit log retention policies](https://learn.microsoft.com/en-us/purview/audit-log-retention-policies)

#### AWS
- **CloudTrail Event history:** on by default; "viewable, searchable, downloadable, and immutable" record of the **past 90 days** of management events per Region; free to view; up to 200,000 events per download file. Longer records need a trail or a CloudTrail Lake event data store — [Event history](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/view-cloudtrail-events.html)
- **Log file integrity validation:**
  - Each log file gets a SHA-256 hash.
  - **Every hour a digest file** lists the past hour's files and their hashes. It is **signed with SHA-256 with RSA**, using a different key pair per Region.
  - **"Each digest file also contains the digital signature of the previous digest file"**, so the digests form a chain. They are stored in a separate folder of the same bucket.
  - `aws cloudtrail validate-logs` checks the files. Validation can show that files were modified or deleted, or "assert positively that no log files were delivered" in a period.
  - AWS recommends S3 MFA Delete for the digests.
  - Source: [Log file validation](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-intro.html)
- **S3 Object Lock (WORM storage):**
  - Requires versioning. Retention can be fixed or variable (with an event hold), and legal holds are also available.
  - **Compliance mode:** no user, "including the root user", can overwrite or delete a locked version, and its retention can't be shortened. "The only way to delete an object under the compliance mode before its retention date expires is to delete the associated AWS account."
  - **Governance mode:** can be overridden with `s3:BypassGovernanceRetention` plus a header, which **the console sends by default**.
  - A delete request without a version ID just adds a delete marker.
  - Assessed by Cohasset for SEC 17a-4, CFTC and FINRA.
  - Source: [S3 Object Lock](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html)
- **How AWS Support touches customer accounts:**
  - Support uses the service-linked role `AWSServiceRoleForSupport`, which gives "access to resource metadata, not customer data".
  - Fields that could contain customer data are redacted, for example Step Functions `Input`/`Output`.
  - **Every Support API call appears in the customer's CloudTrail.**
  - The policy updates automatically each month.
  - The role can't be deleted, except by customers on Enterprise Support who use Organizations, through their TAM.
  - Source: [Service-linked role for Support](https://docs.aws.amazon.com/awssupport/latest/user/using-service-linked-roles-sup.html)
- **Nitro "no operator access":** "There is no mechanism for any system or person to log in to EC2 Nitro hosts, access the memory of EC2 instances, or access any customer data." Operators can use only limited, logged, audited APIs. The trade-off: hard bugs have to be reproduced with the customer on non-production hardware — [Nitro whitepaper](https://docs.aws.amazon.com/whitepapers/latest/security-design-of-aws-nitro-system/no-aws-operator-access.html)
- **Policy commitments:** "We do not access or use your content for any purpose without your agreement." AWS redirects government demands to the customer, gives "reasonable notice" unless prohibited, and publishes a regular information-requests report — [AWS data privacy FAQ](https://aws.amazon.com/compliance/data-privacy-faq/)
- **Multi-party approval:**
  - Part of AWS Organizations, built on approval teams of IAM Identity Center users.
  - A team becomes active only when **every invited approver accepts**, and **an admin's changes to a team need the team's approval**.
  - Approvers get an email and vote in an approval portal that keeps an operation history.
  - Protected operations today: restoring access to an AWS Backup logically air-gapped vault, and AWS Payment Cryptography root-certificate import.
  - AWS says it is not the right choice for "operations that require immediate execution without delay".
  - Source: [AWS MPA](https://docs.aws.amazon.com/mpa/latest/userguide/what-is.html)

#### Atlassian
- **Statuspage:**
  - Contacting Support counts as **consent for 7 days**, unless the email says otherwise.
  - A support-generated access grant to view a specific page **lasts 24 hours**.
  - Creating a grant triggers an **email to the person who contacted Support, an email to the account Owner, and an Activity log entry**.
  - Source: [Customer data access grants](https://support.atlassian.com/statuspage/docs/customer-data-access-grants-information/)
- **Jira and Confluence Cloud:**
  - Support data access needs an open ticket and admin consent. The approver must hold a role on the product named in the ticket.
  - Access can be revoked at any time and is **revoked automatically when the ticket closes**.
  - With Atlassian Guard "support access restrictions", each grant also waits for a **Guard admin's approval**, sent by email and set per site.
  - Support engineers' actions are logged in the organization audit log and can be filtered by the engineer's username.
  - Sources: [Support data access request FAQ](https://support.atlassian.com/atlassian-cloud/kb/atlassian-cloud-support-data-access-request-faq/) (search result; the page body didn't render for my fetch)
- **Reported audit gaps:** a public bug report says the org audit log did not record a support agent being added as org admin. A follow-up asks for the engineer's name and ticket number in those events — [ACCESS-2164](https://jira.atlassian.com/browse/ACCESS-2164); [AX-1450](https://jira.atlassian.com/browse/AX-1450) (search results, current status not checked)
- **Org audit log of user-generated content:** for example, viewing or creating a Confluence page. It needs Guard Premium or Cloud Enterprise, isn't available in Government Cloud, and the audit log has no data residency — [Audit log settings](https://support.atlassian.com/security-and-access-policies/docs/track-organization-activities-from-the-audit-log/)

#### GitHub
- **Support access to a private repository:**
  - "GitHub Support will never access your private repositories without your explicit consent."
  - The owner gets an email to accept or decline and has **20 days** to answer.
  - Once accepted, **Support has 5 days of access and can unlock the repo for up to 2 hours at a time**, relocking early if done.
  - **"All GitHub Support staff access generates audit log events."** The repo's visibility never changes.
  - Source: [About GitHub Support](https://docs.github.com/en/enterprise-cloud@latest/support/learning-about-github-support/about-github-support)
- **Enterprise audit log:**
  - **180 days**, and **7 days** for Git events. The default view shows 3 months.
  - Fields: actor, affected user, repo, action, country, time, SAML/SCIM identity, authentication method, and optionally source IP.
  - Available through an API and streaming.
  - Source: [About the enterprise audit log](https://docs.github.com/en/enterprise-cloud@latest/admin/monitoring-activity-in-your-enterprise/reviewing-audit-logs-for-your-enterprise/about-the-audit-log-for-your-enterprise)
  - Streaming goes to S3, Azure, Datadog or GCS, and a paused stream loses no data for up to 7 days (from earlier notes; [Streaming the audit log](https://docs.github.com/en/enterprise-cloud@latest/admin/monitoring-activity-in-your-enterprise/reviewing-audit-logs-for-your-enterprise/streaming-the-audit-log-for-your-enterprise))
- **Personal security log:** **90 days**, exportable as JSON or CSV — [Reviewing your security log](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/reviewing-your-security-log)

#### Salesforce
- **Grant Login Access:** the user grants login access to an admin or a support representative, choosing a duration from a picklist. The **maximum is 1 year**. Admins can block certain support organizations. Setup changes made while logged in as the user appear in Setup Audit Trail with the username, and some orgs also record that admin's clicks — [Grant Login Access](https://help.salesforce.com/apex/HTViewHelpDoc?id=sf.granting_login_access.htm&language=en_US)
- **Setup Audit Trail:**
  - "After 180 days, setup entity records are deleted." The page shows the 20 most recent changes; the download covers 180 days.
  - **The Delegate User column holds the username of whoever acted as the user**, for example an admin using granted login access.
  - **An AI Agent column shows the agent's name and ID** for changes made with Setup with Agentforce (Beta).
  - Source: [Setup Audit Trail](https://help.salesforce.com/apex/HTViewHelpDoc?id=sf.admin_monitorsetup.htm&language=en_US)
- **Event Monitoring:**
  - Free orgs get login, logout, API total usage and a few other events, **kept 1 day**. Shield offers 70+ event types, including ReportExport and API, kept **up to 30 days**. Extended storage keeps "up to 10 years for certain events".
  - Event log files are daily, or hourly with Shield. Event Log Objects are 25–45 min fresh.
  - Real-time streaming and Transaction Security policies need add-ons or Shield.
  - Source: [Trailhead: Event Monitoring core concepts](https://trailhead.salesforce.com/content/learn/modules/event-monitoring-basics/learn-the-core-concepts-of-event-monitoring)
  - Developer docs say files are kept 30 days by default and that customers can "download up to one year" ([REST: Using Event Monitoring](https://developer.salesforce.com/docs/atlas.en-us.api_rest.meta/api/using_resources_event_log_files.htm), search result, page returned 403)
- **Field Audit Trail:** older docs say 60 fields per object and up to 10 years; newer docs say up to 200 fields and keep data "indefinitely". The sources conflict — [FAT v234](https://developer.salesforce.com/docs/atlas.en-us.234.0.field_history_retention.meta/field_history_retention/field_audit_trail.htm); [FAT current guide](https://developer.salesforce.com/docs/platform/field-history-retention/guide) (search results; both returned 403 to my fetch)

#### Shopify
- **Store activity log:**
  - The Actor column shows a staff or collaborator name, an app, or **"Shopify" — "Shopify staff made the change, for example through Shopify Support."**
  - Entries show the date, actor, surface, action, resource, and "**the fields that changed and their values**" where available.
  - **18 months** of entries, paged through the first 10,000 matches. **"Entries can't be exported."**
  - Full view: owner, organization owner and Administrators. Other staff see only their own changes.
  - Source: [Activity logs](https://help.shopify.com/en/manual/shopify-admin/activity-logs)
- **User management activity log:** records users and roles being created, edited or deleted, with Event, Resource, Date (with timezone) and User — [User management activity log](https://help.shopify.com/en/manual/your-account/users/security/user-management-activity-log)
- **Recent access:** "Recent access to store" lists the **5 most recent sessions** with date, IP, ISP and location. The Devices page lets you log out devices — [Shopify Help: log out staff](https://help.shopify.com/en/manual/your-account/staff-accounts/log-out-staff-account) (search result summary, page not fetched)
- **Collaborator access:** needs a 4-digit request code the merchant generates (the default since 4 Dec 2023), and the merchant edits permissions before accepting (from earlier notes; [Collaborator accounts](https://help.shopify.com/manual/your-account/staff-accounts/collaborator-accounts); [changelog](https://shopify.dev/changelog/collaborator-request-code-now-required-to-initiate-request-for-store-access))

#### Stripe
- **Stripe employee access:**
  - Stripe employees may ask for "temporary access to view your Dashboard" by sending an **access request link that the user approves**.
  - Requests are listed at Settings > Security > **Access requests**. "Manage access" **changes the expiry**; "Remove user" revokes.
  - "All access to your Dashboard by Stripe employees is logged." Approvals appear in **Security history**.
  - "Stripe will never ask for your login credentials or two-step authentication device codes."
  - Source: [Grant Stripe employees access](https://support.stripe.com/questions/grant-stripe-employees-access-to-your-dashboard)
- **Activity Logs API (public preview, `Stripe-Version: 2026-11-18.preview`):**
  - **API keys** (since 1 Apr 2026). **`api_key_viewed` fires when a user reveals a live secret key.**
  - **User invites and roles** (since 1 Apr 2026). Role changes made through SCIM or SSO are covered since 12 Aug 2026.
  - **`user_access_started`** (since 15 Oct 2026).
  - **SSO, SCIM, account security and authentication** (since 5 Oct 2026). Examples: a 2FA mandate turned on or off, a backup code used, an admin asking to reset another user's 2FA.
  - **Issuing** (since 9 Oct 2026), including **`issuing_card_sensitive_details_viewed`**.
  - **Payouts, apps, Connect, data export and event destinations** (since 23 Nov 2026).
  - **Retention is six months.** Events take at least **10 minutes** to appear, and `next_page_url` can be polled for up to 10 days.
  - Source: [Activity logs](https://docs.stripe.com/activity-logs)
- **Security log streaming (private preview):** gzip JSONL files delivered to the customer's S3 or GCS bucket. Deduplicate by ID. Earlier logs are not backfilled, and the stream includes neither API request logs nor Stripe's own alerts — [Security logs and alerts](https://docs.stripe.com/security/logs-and-alerts)
- **Security history:** keeps team members' activity for the **past 180 days** — [Stripe teams](https://docs.stripe.com/get-started/account/teams) (search result snippet, page not fetched)

#### Razorpay
- **Pseudo Owner:**
  - Has the Owner's permissions except deleting the primary owner. **At most 2 per account.**
  - Assigning one "requires additional authentication (OTP/2FA)", and the **"Owner receives email confirmation"**.
  - Meant for when the owner is "on leave, travel or emergencies". **"All actions are logged with 'Pseudo Owner' designation."**
- **View-Only (Auditor):** read-only, with no downloads, and **"All page views are logged"**.
- **Team-level 2FA:** an account locks after **9 wrong OTPs**, and the owner can "Invalidate 2FA" for a member.
- **No general team activity log is documented.**
- Source for Razorpay: [Manage Team](https://razorpay.com/docs/payments/dashboard/account-settings/manage-team.md)

#### Support tools: Zendesk and Freshworks
- **Zendesk account assumption:**
  - **Off by default**; only Support or Chat admins can turn it on.
  - Durations: **1 day, 1 week, 1 month, 1 year or indefinitely**, then it turns off automatically.
  - **Trial accounts always have it on.**
  - Zendesk may assume an agent role **without prior notice** in "emergency situations to prevent serious harm to you or others" or when it suspects a breach of the agreement.
  - It doesn't use a seat.
  - The article doesn't say how Zendesk's actions are logged.
  - Source: [Zendesk account assumption](https://support.zendesk.com/hc/en-us/articles/4408824477082)
- **Freshworks Access:**
  - Only Admins can grant it, for **at most 30 days**.
  - The Admin picks a role, but Freshworks staff **can never export Account, Ticket, Contact, Solutions or Forum data, add, edit or delete Admins, or edit Freshworks Access**.
  - Freshworks agents are deactivated at the end date.
  - You get a notification when a Freshworks team member is added.
  - **Only the Enterprise plan shows all Freshworks agent activity in the Activity Log.**
  - Source: [Configure Freshworks access](https://support.freshdesk.com/support/solutions/articles/50000010614-configure-freshworks-access)

#### Tamper-evident logging designs
- **Certificate Transparency:**
  - Logs are append-only, with "no deletion, modification, or retroactive insertion".
  - A Signed Certificate Timestamp promises inclusion within the Maximum Merge Delay, "usually 24 hours".
  - The log signs each Merkle tree root as a Signed Tree Head.
  - Monitors check consistency proofs and inclusion ("audit") proofs.
  - Chrome and Safari require at least 2 SCTs.
  - Source: [How CT works](https://certificate.transparency.dev/howctworks/)
- **Transparent logs (Russ Cox, 2019):**
  - Proofs take O(lg N) hashes: at most 2 lg N for a record and 3 lg N between two tree sizes.
  - A signed tree head makes it "impossible for the server to disavow the inconsistency".
  - Clients cache the last head and refuse to move forward without a consistency proof, and "fail loudly" when a check fails.
  - **A server that lies to one victim must keep that false view forever.**
  - Tiling: a height-8 SHA-256 tile is 8 kB. A proof in a log of 100 million records needs about 3 tiles.
  - Source: [Transparent Logs for Skeptical Clients](https://research.swtch.com/tlog)
- **C2SP checkpoint format:**
  - The body is three lines: the origin, the tree size, and the base64 RFC 6962 root hash. It is signed with Ed25519 in the signed-note format.
  - Cosignatures carry a timestamp. ML-DSA-44 is the recommended cosignature type.
  - **"Must never sign a checkpoint that is inconsistent with one it already signed."**
  - Source: [tlog-checkpoint](https://c2sp.org/tlog-checkpoint)
- **C2SP witnesses:**
  - The log POSTs `add-checkpoint` with the old size, a consistency proof and the new checkpoint.
  - The witness checks the proof against its stored state, saves the result, and returns a timestamped cosignature. It answers 409 on a size mismatch and 422 on a bad proof.
  - The aim is that clients can't be "partition[ed]… from monitors".
  - Source: [tlog-witness](https://c2sp.org/tlog-witness)
- **Tessera** succeeds Trillian v1 as a library for tile-based logs. It has GCP, AWS and **POSIX-filesystem** drivers; the POSIX one "needs little in the way of extra infrastructure". A witness policy controls whether a checkpoint is published. It has been production-ready since v0.2.0 and was introduced in October 2024 — [Tessera](https://github.com/transparency-dev/tessera)
- **Sigsum** makes the use of signing keys transparent. It aims to hold up against an attacker who controls the signer's key, the log, and a threshold of witnesses — [Sigsum](https://www.sigsum.org/)
- **OpenTimestamps** anchors a hash in Bitcoin to prove "data existed prior to some point in time". Its calendar servers are "free to use" with no registration, the hash is computed client-side, and proofs are stored as `.ots` files that pass through a "Pending" state — [OpenTimestamps](https://opentimestamps.org/)
- **Managed ledger databases can disappear:** AWS ended support for **Amazon QLDB on 31 July 2025** and pointed users to Aurora PostgreSQL — [AWS migration blog](https://aws.amazon.com/blogs/database/migrate-an-amazon-qldb-ledger-to-amazon-aurora-postgresql/); [QLDB docs notice](https://docs.aws.amazon.com/de_de/qldb/latest/developerguide/getting-started-next-steps.html) (search results; the English what-is page now returns 404)

#### Trust features customers can see
- **Status page:** the free Statuspage plan includes 100 subscribers, 25 components, 2 team members, and email, Slack and Teams notifications. The Hobby plan costs $29/month — [Statuspage pricing](https://www.atlassian.com/software/statuspage/pricing)
- **security.txt (RFC 9116):** a file at `/.well-known/security.txt` with required `Contact` and `Expires` fields. Optional fields are `Encryption`, `Policy`, `Acknowledgments`, `Preferred-Languages`, `Canonical` and `Hiring`. It can be signed with OpenPGP — [securitytxt.org](https://securitytxt.org/)
- **Transparency reports and audit reports:**
  - Microsoft publishes law-enforcement request reports and shows its SOC reports (which cover Customer Lockbox) on the Service Trust Portal — [Customer Lockbox requests](https://learn.microsoft.com/en-us/purview/customer-lockbox-requests)
  - AWS publishes a regular information-requests report — [AWS data privacy FAQ](https://aws.amazon.com/compliance/data-privacy-faq/)
- **Notices that can't be turned off:** Workspace mandatory service announcements — [Alert details](https://knowledge.workspace.google.com/admin/security/view-alert-details)
- **Sign-in and device pages:** GitHub's security log (90 days, JSON/CSV) and Shopify's recent access and devices pages (see above)

#### Comparison: approval windows and access limits
| Mechanism | Who approves | If nobody acts | Longest access | What the customer sees | Source |
|---|---|---|---|---|---|
| M365 Customer Lockbox | MS manager, then a customer approver | expires after 12 h | 4 h | `Set-AccessToCustomerDataRequest` and "Microsoft Operator" actions in the audit log | [MS](https://learn.microsoft.com/en-us/purview/customer-lockbox-requests) |
| Azure Customer Lockbox | MS internal approvers, then Owner, Lockbox Approver or Global Admin | expires after 4 days | the duration in the request | Activity Log: Create, Approve, Deny, Expiry | [MS](https://learn.microsoft.com/en-us/azure/security/fundamentals/customer-lockbox-overview) |
| GCP Access Approval | `accessapproval.approver` | dismissed within 14 days | an expiry the approver picks; ends early when the case closes | AxT entry with the `accessApprovals` link | [Google](https://docs.cloud.google.com/assured-workloads/access-approval/docs/approve-requests) |
| Workspace Access Approvals | admin with the Manage AA privilege | not stated | 5, 15 or 30 days | Alert center entry plus AxT log | [Google](https://knowledge.workspace.google.com/admin/security/access-approvals-require-google-staff-to-request-approval-before-viewing-support-data) |
| GitHub repo access | repo owner, via an email link | expires after 20 days | 5 days, unlocked 2 h at a time | audit log events | [GitHub](https://docs.github.com/en/enterprise-cloud@latest/support/learning-about-github-support/about-github-support) |
| Stripe employee access | the user, via a link | not stated | expiry the user can change | Security history | [Stripe](https://support.stripe.com/questions/grant-stripe-employees-access-to-your-dashboard) |
| Salesforce Grant Login Access | the user | n/a | up to 1 year | Setup Audit Trail (Delegate User), 180 days | [SF](https://help.salesforce.com/apex/HTViewHelpDoc?id=sf.granting_login_access.htm&language=en_US) |
| Zendesk account assumption | an admin turns it on | n/a | 1 day up to indefinitely | not documented | [Zendesk](https://support.zendesk.com/hc/en-us/articles/4408824477082) |
| Freshworks Access | an admin | n/a | 30 days | Activity Log (Enterprise plan only) | [Freshworks](https://support.freshdesk.com/support/solutions/articles/50000010614-configure-freshworks-access) |
| Atlassian Statuspage | implied by contacting Support | consent lapses after 7 days | a page grant lasts 24 h | email to the contact and the Owner, plus Activity log entry | [Atlassian](https://support.atlassian.com/statuspage/docs/customer-data-access-grants-information/) |

#### Default retention for comparison
- Workspace: 6 months — [Google](https://knowledge.workspace.google.com/admin/reports/data-retention-and-lag-times)
- GitHub enterprise audit log: 180 days — [GitHub](https://docs.github.com/en/enterprise-cloud@latest/admin/monitoring-activity-in-your-enterprise/reviewing-audit-logs-for-your-enterprise/about-the-audit-log-for-your-enterprise)
- Purview Audit (Standard): 180 days. Premium: 1 year, or up to 10 years with an add-on — [MS](https://learn.microsoft.com/en-us/purview/audit-log-retention-policies)
- Salesforce Setup Audit Trail: 180 days — [SF](https://help.salesforce.com/apex/HTViewHelpDoc?id=sf.admin_monitorsetup.htm&language=en_US)
- Shopify store activity log: 18 months — [Shopify](https://help.shopify.com/en/manual/shopify-admin/activity-logs)
- Stripe activity logs: 6 months — [Stripe](https://docs.stripe.com/activity-logs)
- CloudTrail Event history: 90 days — [AWS](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/view-cloudtrail-events.html)

### Inferences
- The richest model is the Google pairing of Access Transparency with Access Approval. Every staff touch carries an **enumerated reason, a ticket ID, the accessor's location, employer and job family, and a link to the approval**, and the customer can alert on it. An "admin log plus reason text" design captures maybe half of that.
- The vendors split on who starts the process.
  - **Staff request, customer approves:** Lockbox, Access Approval, GitHub, Stripe.
  - **Customer pre-grants a window:** Zendesk, Freshworks, Salesforce, Shopify collaborators.
  - The more security-mature vendors prefer the request-and-approve model. It is tied to a ticket, the window to respond is short, and the access cap is hard.
- Short windows are the norm at the high end: 12 h to respond and 4 h of access for M365, and 2-hour unlocks at GitHub. The long grants (indefinite at Zendesk, a year at Salesforce) belong to customer-support tools, not to the security-mature vendors.
- AI accessors are now treated as their own kind of actor: `principalJobTitle: Support Agent` in Google Cloud, "agent details for AI-agent actions" in Workspace, and the AI Agent column in Salesforce. Any app that adds AI features should log AI-made changes and reads as a separate actor type from day one.
- Vendors document their exceptions openly. When an exception happens, Google records it in a distinct state such as `auto approved`. That gives the customer a record even when they couldn't approve in advance.

### Gaps
- **Atlassian:** the Cloud support data access FAQ and Guard "support access restrictions" pages didn't render for my fetcher. Those details come from search summaries of Atlassian pages.
- **Salesforce:** the help pages for Field Audit Trail and Event Monitoring didn't render or returned 403. Event Monitoring figures come from Trailhead, and the Field Audit Trail sources conflict.
- **Google Cloud:** the AxT pages give no official latency figure. Workspace gives "couple of minutes".
- **Google Workspace MPA:** request expiry and self-approval rules aren't on the page.
- **Stripe:** I couldn't find which roles can approve employee access requests, or the default expiry.
- **Shopify:** its internal support-access process isn't documented beyond the "Shopify" actor in the store activity log.
- **Razorpay:** I found no public documentation of how its staff access merchant dashboards.
- **AWS MPA:** the page I fetched doesn't give its launch date.

## 2. What a company with 1–5 admins on a single VPS can realistically copy, and what it costs

### Takeaway
Nearly all of the customer-visible accountability can be copied for under US$1 a month in infrastructure. The work is engineering time, not spend. The main steps:
- Google-style access records with fixed reason codes.
- A Lockbox-style request-and-approve queue.
- Signed daily checkpoints of the admin log, stored in a WORM bucket in compliance mode, timestamped with OpenTimestamps and emailed to owners.
- Owners receiving a periodic access digest.
- A free status page and a security.txt file.

The weakness to design around: on one VPS, anyone with root can rewrite a local hash chain end to end. Only copies held **off the box** make tampering detectable: emails already sent, WORM objects in a separate account, and Bitcoin-anchored timestamps.

### Cited Findings
- **CloudTrail's design as a template:** an hourly digest of file hashes, signed with RSA, where each digest includes the previous digest's signature, plus a public validator CLI — [CloudTrail validation](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-intro.html)
- **A standard checkpoint format:** origin, size and root hash, Ed25519-signed, with the rule that the operator never signs two inconsistent checkpoints — [C2SP tlog-checkpoint](https://c2sp.org/tlog-checkpoint)
- **Tessera on a single machine:** its POSIX-filesystem driver writes files a plain HTTP server can serve, and witness policies can gate publication — [Tessera](https://github.com/transparency-dev/tessera)
- **Owners can check their own entries:** Merkle inclusion proofs are O(lg N) hashes, so an owner can verify their entries without seeing other tenants' rows — [Russ Cox, tlog](https://research.swtch.com/tlog)
- **Witness protocol:** a witness won't cosign a view that is inconsistent with what it has seen — [C2SP tlog-witness](https://c2sp.org/tlog-witness)
- **Free timestamping:** OpenTimestamps calendars are free with no registration and send only the hash — [OpenTimestamps](https://opentimestamps.org/)
- **Backblaze B2:**
  - **Price:** $6.95/TB/month, the **first 10 GB free**, no minimum storage duration, and Class A, B and C calls free — [B2 pricing](https://www.backblaze.com/cloud-storage/pricing)
  - **Object Lock:** compliance-mode locks "cannot be removed by any user". Retention can be 1–3,000 days, Object Lock can be turned on for an existing bucket but **can't be turned off**, and it works through the S3-compatible API — [B2 Object Lock](https://www.backblaze.com/docs/cloud-storage-object-lock)
- **Cloudflare R2:**
  - **Price:** $0.015/GB-month, a **10 GB-month free tier**, 1M Class A operations free, and free egress — [R2 pricing](https://developers.cloudflare.com/r2/pricing/)
  - **Bucket locks:** these block deletes and overwrites, but **anyone with a token that can edit bucket config can remove the rules**, and no compliance mode is documented — [R2 bucket locks](https://developers.cloudflare.com/r2/buckets/bucket-locks/)
- **AWS S3 Object Lock compliance mode:** even the root user can't delete; only deleting the account can — [S3 Object Lock](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html)
- **Status page:** the free Statuspage tier covers 100 subscribers — [Statuspage pricing](https://www.atlassian.com/software/statuspage/pricing)
- **security.txt:** two required fields — [securitytxt.org](https://securitytxt.org/)
- **Approval workflow (Intune Multi Admin Approval):** needs at least 2 admins. The requester writes a business justification, a different admin approves (the requester can't approve their own request), and the requester then clicks "Complete". Requests expire after **3 days**. Intune sends **no notifications**. Changes to the access policies themselves also need a second admin — [Intune MAA](https://learn.microsoft.com/en-us/intune/intune-service/fundamentals/multi-admin-approval)
- **Who AWS says approval workflows don't suit:** operations "that require immediate execution without delay", or where "the overhead… isn't justified by the risk" — [AWS MPA](https://docs.aws.amazon.com/mpa/latest/userguide/what-is.html)
- **Alerting precedent:** Workspace lets admins set email alerts on all AxT logs, and Lockbox emails approvers about each request — [Workspace AxT](https://knowledge.workspace.google.com/admin/reports/access-transparency-log-events); [Customer Lockbox](https://learn.microsoft.com/en-us/purview/customer-lockbox-requests)

### Inferences (my designs and arithmetic, not vendor statements)
- **Daily signed checkpoint, about $0/month:**
  1. Once a day, compute a C2SP-style checkpoint (origin, entry count, root) over the admin log and sign it with an Ed25519 key kept off the main DB. This can be a Merkle root via Tessera's POSIX driver, or the head of the current chain.
  2. Put the checkpoint and a gzip of that day's log rows into **B2 with Object Lock in compliance mode, for example 400 days**, in an account whose login is held by someone other than the day-to-day admins (the founder or accountant).
  3. Stamp the checkpoint with OpenTimestamps.
  4. At an illustrative 1,000 admin events a day of about 2 KB, the log is about 0.73 GB a year, inside B2's free 10 GB. At 10 times that volume, the excess costs about $0.05/month.
  5. Avoid R2 bucket locks for this. A compromised Cloudflare admin token can remove them.
- **Emailing the checkpoint to owners:** each owner's copy of a signed head acts as a free, spread-out witness, because the operator can't later show an owner a rewritten history without a consistency-proof failure. Add a "verify" link on the owner page that shows inclusion proofs for that shop's entries. Owners see proofs of their own entries, never other shops' data.
- **Per-shop Access Transparency record:** copy Google's fields:
  - timestamp
  - staff ID, role or job family, and location
  - an enumerated reason
  - ticket or complaint ID
  - resource and action
  - permission type (read or write)
  - event ID to group one session
  - approval ID, if any
  - an actor type of human, automation or AI agent

  Map today's free-text reasons onto codes modelled on Google's five: owner-initiated support, platform service or maintenance, legal or third-party request, fraud, abuse or compliance review, and incident or production alert.
- **Lockbox-style request queue on top of the existing owner-granted view:**
  1. Staff file a request with the ticket number, reason code, scope (read-only by default) and duration.
  2. The owner gets an in-app notice and an email, and approves or denies.
  3. The request expires if not answered (12–24 h is in line with Lockbox).
  4. Access is capped at a few hours (Lockbox's maximum is 4 h).
  5. The owner can shorten or revoke it at any time, as with Stripe's "Manage access".
- **Monthly access digest:** no vendor I found sends one. It is cheap to build because the data already exists: a per-shop email listing each staff access with its reason and ticket, plus that month's checkpoint.
- **Two-person rule at 1–2 admins:** use Intune's flow with a delay as fallback. A request with a justification waits for a different admin; with only one admin, the change runs after 24 h, the owner is notified and can cancel, and the change is logged. Protect the rules themselves the same way, as Intune and AWS MPA do. Expect the deadlock Intune warns about with role policies, and keep a break-glass path.

### Gaps
- I found no vendor that emails customers a daily log hash or a monthly access report. Both ideas extrapolate from CT, Go-style transparent logs and Lockbox email notices.
- I didn't check whether any public C2SP witness network will cosign a small private company log.
- Email delivery costs per message weren't researched, since they depend on the provider.
- Backblaze's docs don't say outright whether Backblaze itself, or closing the account, can delete compliance-locked files early. Its docs only say a too-long lock means "you need to close your Backblaze B2 account".

## 3. How platforms handle break-glass access and review it afterwards

### Takeaway
Vendors handle emergencies in two ways. They **exclude emergencies from customer approval but still log them**, either in a distinct state such as `auto approved` or under a documented bypass, and then rely on external audits (SOC 2, NIST 800-53). And for administrator break-glass accounts they follow a standard recipe:
- at least 2 cloud-only accounts that aren't tied to one person
- phishing-resistant MFA that differs from normal admin MFA
- credentials kept in separate safes
- an alert on **every** use
- a post-mortem after each use
- a drill at least every 90 days

### Cited Findings
- **Azure Customer Lockbox:** it doesn't trigger in "emergency scenarios that fall outside of standard operating procedures", such as a major outage or a security incident. These "break glass" events are "rare and, in most cases, don't require access to customer data". The controls "align with NIST 800-53 and are validated through SOC 2 audits". Inadvertent exposure and legal demands are also excluded — [Azure Customer Lockbox](https://learn.microsoft.com/en-us/azure/security/fundamentals/customer-lockbox-overview)
- **Google Cloud Access Approval:** time-sensitive outage access may be approved automatically and is logged in the `auto approved` state. This is turned off in some sovereign configurations — [Access Approval overview](https://docs.cloud.google.com/assured-workloads/access-approval/docs/overview)
- **Workspace Access Approvals:** may be bypassed for "single-customer outage remediation and legal requests" — [Workspace Access Approvals](https://knowledge.workspace.google.com/admin/security/access-approvals-require-google-staff-to-request-approval-before-viewing-support-data)
- **Workspace legal requests:** AxT logs "might not be available" when Google can't legally tell the customer — [Workspace AxT](https://knowledge.workspace.google.com/admin/reports/access-transparency-log-events)
- **Zendesk:** may assume access without prior notice in emergencies "to prevent serious harm" — [Zendesk](https://support.zendesk.com/hc/en-us/articles/4408824477082)
- **Google Cloud PAM:** an entitlement for emergency responders can skip approval but can still require a justification — [PAM overview](https://docs.cloud.google.com/iam/docs/pam-overview)
- **Microsoft Entra emergency access accounts:**
  - **Setup:**
    - **At least 2** cloud-only accounts on `*.onmicrosoft.com`, not federated.
    - Passkey (FIDO2), which is recommended, or certificate-based authentication. Both meet the mandatory MFA requirements.
    - MFA **different from normal admin accounts**.
    - Credentials that never expire, kept in "secure, fireproof safes… in secure, separate locations".
    - Excluded from Conditional Access policies that block sign-in.
    - Global Admin assigned as **permanent active** in PIM, not eligible.
    - Used only from a privileged access workstation.
    - **Don't tie the accounts to one person**, or create a separate account for each admin, which gives better accountability.
  - **Monitoring:** alert on **every** sign-in. Microsoft's sample Log Analytics rule fires when the count is above 0 and uses **severity "0 – Critical"**, sent to admins by email, SMS or voice.
  - **Post-mortem after each use:** keep the logs, decide whether it was a drill, a real emergency or misuse, and check each action against authorized use.
  - **Drills:** "at least every 90 days" and after staff changes. Test that alerts fire, review who is authorized, keep the procedure documented and the people trained, and change safe combinations when someone leaves. Test Conditional Access quarterly.
  - Source: [Entra emergency access](https://learn.microsoft.com/en-us/entra/identity/role-based-access-control/security-emergency-access)
- **AWS break-glass guidance:**
  - Break-glass roles and users can "bypass established controls" and are configured with **hardware-based MFA**. AWS says to "establish alerts and alarms triggered by the use of these break-glass roles", tied to incident response — [AWS Well-Architected AG.SAD.5](https://docs.aws.amazon.com/wellarchitected/latest/devops-guidance/ag.sad.5-implement-break-glass-procedures.html)
  - Set up emergency access *before* a disruption, because "you cannot create the configuration if your access… is also disrupted", and test it regularly — [IAM Identity Center emergency access](https://docs.aws.amazon.com/singlesignon/latest/userguide/emergency-access.html)
- **Razorpay Pseudo Owner:** a continuity role for when the owner is away. Assigning it needs OTP or 2FA, the owner is emailed, there are at most 2, and its actions are labelled "Pseudo Owner" — [Razorpay Manage Team](https://razorpay.com/docs/payments/dashboard/account-settings/manage-team.md)
- **Microsoft's normal access path also has hard session limits:** 15-min idle disconnect and 24-h sign-out — [M365 service engineer access](https://learn.microsoft.com/en-us/compliance/assurance/assurance-microsoft-365-service-engineer-access-control)

### Inferences
- **A break-glass design for 1–5 admins on a VPS:**
  - Two sealed accounts, or one per admin for accountability, using a **hardware security key** rather than the authenticator app normal admins use.
  - The key and recovery codes in two separate physical locations.
  - Every use writes a `BREAK_GLASS` entry to the hash-chained log *before* the session starts.
  - The same entry immediately alerts all admins and the business owner, and the owners of any shops touched.
  - The session ends on its own after a short cap; Lockbox's 4 h is a reasonable upper bound.
  - A written review is attached to the log entry within, say, 72 h. The review records whether it was a drill, an emergency or misuse, lists every action, and notes the rotation done afterwards.
- **Drills:** run one at least every 90 days, as Entra recommends, and confirm the alert actually reaches people.
- **Root access on the server is the real break-glass path:** server root (SSH) can bypass any app-level control. Log SSH sessions to the same off-box destination and anchor them the same way, or the break-glass path won't be auditable.
- **Publish an exceptions policy:** which emergencies skip owner approval (outage or data-loss prevention, security incidents, legal orders) and how those accesses still appear on the owner's page, after the fact if need be. This mirrors Azure and Workspace. A legal-order code also leaves room for cases where notice is legally barred, which Workspace acknowledges.

### Gaps
- I found no vendor that publishes how its *internal* break-glass reviews are run; Microsoft and Google point to SOC 2. Only customer-side recipes (Entra, AWS) are detailed.
- The AWS "Break glass access" whitepaper page didn't render for my fetcher, so the specific AWS steps come from the Well-Architected and Identity Center pages only.

## 4. Mature-platform features missing from the app's current or planned list

The app has or plans these: authenticator 2FA for admins; a reason on every admin change; an insert-only, hash-chained admin log written before each action; an owner page showing "who opened my shop"; in-app notices and emails about admin changes; masked phones and emails with logged, rate-limited reveal; an owner-granted 1–24 h read-only support view. Planned: two-person approval or a 24 h delay for refunds, free plans, deletions and role changes; alerts and a monthly review; a break-glass account; an incident plan.

### Takeaway
The plan already matches the core of Lockbox, Access Transparency and Freshworks, and its 1–24 h window is stricter than most vendors. What's missing:
- a **staff-request, owner-approval queue** that requests expire from
- **enumerated reason codes** with ticket IDs and accessor metadata, including an **AI-agent actor type**
- **zero standing access**, so admins get time-boxed elevation even for reads
- **phishing-resistant MFA** and short session caps for admins
- **verifiable signed checkpoints anchored off-box**
- **owner-side export, alerting rules and session pages**
- **protection of the approval rules themselves**
- a **published exceptions and legal-request policy** with transparency reporting

### Cited Findings
1. **Staff request, owner approves, with an expiry.** The app's support view is granted by the owner. The mature pattern lets staff ask, with ticket, reason, scope and duration, and lets the owner approve, deny or revoke:
   - Lockbox: 12 h to respond, 4 h access — [M365 Lockbox](https://learn.microsoft.com/en-us/purview/customer-lockbox-requests)
   - Azure: 4 days in the queue, with a link to the ticket — [Azure Lockbox](https://learn.microsoft.com/en-us/azure/security/fundamentals/customer-lockbox-overview)
   - Google: auto-dismissed within 14 days, signed requests — [Access Approval](https://docs.cloud.google.com/assured-workloads/access-approval/docs/approve-requests)
   - GitHub: 20 days to respond, 5 days of access — [GitHub Support](https://docs.github.com/en/enterprise-cloud@latest/support/learning-about-github-support/about-github-support)
   - Stripe: request link, expiry the owner can change — [Stripe](https://support.stripe.com/questions/grant-stripe-employees-access-to-your-dashboard)
2. **Enumerated justification codes, a ticket ID and grouping.**
   - Google's five codes, the `eventId` shared across one justification, and the `accessApprovals` link back to the approval — [AxT reading logs](https://docs.cloud.google.com/assured-workloads/access-transparency/docs/reading-logs)
   - Workspace shows "Customer Initiated Support - Case Number: …" — [Workspace AxT](https://knowledge.workspace.google.com/admin/reports/access-transparency-log-events)
3. **Accessor metadata and AI actors.** The log records the office country, physical location country, employer, job family, and whether the read or write touched data or admin settings — [AxT reading logs](https://docs.cloud.google.com/assured-workloads/access-transparency/docs/reading-logs). **AI support agents are recorded as their own accessor type:**
   - Google Cloud: `Support Agent` — [AxT reading logs](https://docs.cloud.google.com/assured-workloads/access-transparency/docs/reading-logs)
   - Workspace: agent details — [Workspace AxT](https://knowledge.workspace.google.com/admin/reports/access-transparency-log-events)
   - Salesforce: AI Agent column in Setup Audit Trail — [Setup Audit Trail](https://help.salesforce.com/apex/HTViewHelpDoc?id=sf.admin_monitorsetup.htm&language=en_US)
4. **Zero standing access for staff themselves.** Even reads need just-in-time elevation with a maximum duration and a second person's approval, and the requester can't approve their own request:
   - Microsoft's internal Lockbox — [M365 engineer access](https://learn.microsoft.com/en-us/compliance/assurance/assurance-microsoft-365-service-engineer-access-control); [Lockbox FAQ](https://learn.microsoft.com/en-us/purview/customer-lockbox-requests)
   - Google Cloud PAM: grants expire if not approved within 24 h — [PAM](https://docs.cloud.google.com/iam/docs/pam-overview)
   - Purview PAM — [Purview PAM](https://learn.microsoft.com/en-us/purview/privileged-access-management)

   The app's planned two-person rule covers only certain write actions.
5. **Constrained admin tools and sessions.** Microsoft's tooling exposes read cmdlets but not write ones ("Get-Mailbox… but… Set-Mailbox… wouldn't"). Sessions disconnect after 15 min idle and end after 24 h, and MFA uses a smart card — [M365 engineer access](https://learn.microsoft.com/en-us/compliance/assurance/assurance-microsoft-365-service-engineer-access-control). For privileged accounts, phishing-resistant FIDO2 passkeys are recommended over app-based codes — [Entra emergency access](https://learn.microsoft.com/en-us/entra/identity/role-based-access-control/security-emergency-access)
6. **Customers can export or stream the logs, or reach them by API.**
   - Stripe: Activity Logs API, and JSONL delivered to the customer's S3 or GCS bucket — [Stripe activity logs](https://docs.stripe.com/activity-logs); [Stripe log streaming](https://docs.stripe.com/security/logs-and-alerts)
   - GitHub: streaming, and JSON/CSV export of the security log — [GitHub audit log](https://docs.github.com/en/enterprise-cloud@latest/admin/monitoring-activity-in-your-enterprise/reviewing-audit-logs-for-your-enterprise/about-the-audit-log-for-your-enterprise); [security log](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/reviewing-your-security-log)
   - Microsoft: CSV export of Lockbox records — [Lockbox](https://learn.microsoft.com/en-us/purview/customer-lockbox-requests)
   - Counter-example: Shopify's log "can't be exported" — [Shopify](https://help.shopify.com/en/manual/shopify-admin/activity-logs)
7. **Logs anyone can verify.** Signed, chained digests come with a public validator — [CloudTrail](https://docs.aws.amazon.com/awscloudtrail/latest/userguide/cloudtrail-log-file-validation-intro.html). The checkpoint, witness and Merkle-proof ecosystem — [C2SP checkpoint](https://c2sp.org/tlog-checkpoint); [C2SP witness](https://c2sp.org/tlog-witness); [tlog](https://research.swtch.com/tlog)
8. **Customers set their own alert rules on staff-access events** — [Workspace AxT](https://knowledge.workspace.google.com/admin/reports/access-transparency-log-events); [AxT reading logs](https://docs.cloud.google.com/assured-workloads/access-transparency/docs/reading-logs). Prebuilt alerts cover admin rights granted or revoked, admin password resets, primary admin changes and SSO changes — [Alert center](https://knowledge.workspace.google.com/admin/security/view-alert-details)
9. **Protecting the approval rules and the approval flow.**
   - Changing an access policy needs a second admin. The requester can't approve their own request, enters a justification, and gets the approver's notes back. Requests expire after 3 days, and only one request per object can be pending — [Intune MAA](https://learn.microsoft.com/en-us/intune/intune-service/fundamentals/multi-admin-approval)
   - The admin's changes to an approval team need the team's approval — [AWS MPA](https://docs.aws.amazon.com/mpa/latest/userguide/what-is.html)
   - Google's list of sensitive actions that need approval includes role assignment and data exports (Vault export) — [Workspace MPA](https://knowledge.workspace.google.com/admin/security/multi-party-approval-for-sensitive-actions)
10. **Published exceptions and legal-request handling.**
    - Exclusions for break-glass, inadvertent exposure and legal demands — [Azure Lockbox](https://learn.microsoft.com/en-us/azure/security/fundamentals/customer-lockbox-overview)
    - A `THIRD_PARTY_DATA_REQUEST` code — [AxT reading logs](https://docs.cloud.google.com/assured-workloads/access-transparency/docs/reading-logs)
    - AWS redirects requests to the customer, gives notice unless barred, and publishes a regular report — [AWS FAQ](https://aws.amazon.com/compliance/data-privacy-faq/)
11. **Signed approvals and gating by customer-held keys.** Access Approval can sign with the customer's own KMS key, and KAJ can deny key use by reason. This is high-end and probably out of scope for the app — [Access Approval](https://docs.cloud.google.com/assured-workloads/access-approval/docs/overview); [KAJ](https://docs.cloud.google.com/assured-workloads/key-access-justifications/docs/overview)
12. **Owner-side session and device pages with remote logout and recent-access details** (IP, ISP, location; 5 sessions at Shopify; 90-day security log at GitHub) — [Shopify](https://help.shopify.com/en/manual/your-account/staff-accounts/log-out-staff-account) (search result summary); [GitHub security log](https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/reviewing-your-security-log)
13. **One store-wide change log** that covers the owner's own staff, apps and platform staff (actor "Shopify"), with the fields changed and their values, kept 18 months — [Shopify activity log](https://help.shopify.com/en/manual/shopify-admin/activity-logs)
14. **Owner continuity and auditor roles:** a Pseudo Owner (at most 2, needs OTP to assign, owner emailed, actions labelled) and a View-Only auditor whose page views are logged — [Razorpay](https://razorpay.com/docs/payments/dashboard/account-settings/manage-team.md)
15. **Default limits on what support can reach:** AWS Support's role sees metadata, not customer data, with redaction — [AWS Support SLR](https://docs.aws.amazon.com/awssupport/latest/user/using-service-linked-roles-sup.html). Freshworks staff can never export data or touch admins or the access setting itself — [Freshworks](https://support.freshdesk.com/support/solutions/articles/50000010614-configure-freshworks-access)
16. **Security notices owners can't opt out of** — [Workspace MSA](https://knowledge.workspace.google.com/admin/security/view-alert-details). **Reveal events as named actions in the log** (the app already does this): Stripe's `api_key_viewed` and `issuing_card_sensitive_details_viewed` — [Stripe](https://docs.stripe.com/activity-logs)
17. **Outside assurance and trust pages:** Lockbox is in the SOC 1 report, and customers can compare approval emails with the request history — [Lockbox](https://learn.microsoft.com/en-us/purview/customer-lockbox-requests). A status page and security.txt are cheap — [Statuspage](https://www.atlassian.com/software/statuspage/pricing); [securitytxt.org](https://securitytxt.org/)

### Inferences (prioritised for a small Indian khata app)
- **High value, low cost — do first:**
  - (a) Turn free-text reasons into enumerated codes plus a ticket ID, and show them on the "who opened my shop" page.
  - (b) Add an actor type (staff, automation, AI agent) and the accessor's role and location to each entry.
  - (c) Add the staff-request, owner-approval queue with request expiry and owner revoke, alongside the existing owner-granted view.
  - (d) Publish signed daily checkpoints to B2 compliance-mode WORM storage plus OpenTimestamps, and email them to owners.
  - (e) Let owners export their shop's access log as CSV or JSON.
  - (f) Send owners a monthly access digest.
- **Medium:**
  - (g) Just-in-time elevation for admins, so even reads of shop data need an active grant capped at a few hours. Admins self-approve with a reason when there's only one, and get a second approver when there are two or more.
  - (h) FIDO2 passkeys or a hardware key for admins, with TOTP kept as fallback, plus 15-min idle and 8–24 h maximum admin sessions.
  - (i) Protect approval settings and role policies with the same two-person or delay rule.
  - (j) Publish an exceptions and legal-request policy page, a security.txt file and a status page.
  - (k) A sessions and devices page for owners, with remote logout.
- **Low or not needed now:** signed approvals with customer-held keys (KAJ-style), public witness networks, outside SOC audits.
- **Retention:** the app's planned 1 year, driven by DPDP Rule 6 (from earlier notes), already beats the defaults at Workspace (6 months), GitHub, Purview Standard and Salesforce (180 days), and Stripe (6 months). Only Shopify (18 months) and paid tiers (1–10 years) go longer.

### Gaps
- No vendor document found for a fixed 24 h delay before money-moving or destructive staff actions such as refunds or free plans. Intune's 3-day limit is how long a request may wait, not a delay before it takes effect, and AWS MPA warns against using approvals for operations that must run immediately.
- No vendor document found on PII masking with rate-limited reveal in vendor staff consoles. The closest are AWS Support's metadata-only role and redaction, and Stripe's reveal events. The app's design looks ahead of the public documentation here.
- Incident plans: vendors point to SOC 2, NIST and the break-glass recipes above; I found no vendor-published incident runbook for staff-access misuse.
