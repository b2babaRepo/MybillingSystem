# Indian small-business apps: merchant trust features, and the legal duties of a SaaS platform for small shops (India, as of 29 Nov 2026)

Method note: legal duties were checked against primary texts wherever possible. These were read in full: the DPDP Rules 2025 Gazette text (G.S.R. 846(E)), the DPDP Act 2023 Gazette text, the CERT-In Directions of 28 Apr 2022 and the CERT-In FAQs of May 2022, the SPDI Rules 2011 (G.S.R. 313(E)), the IT (Intermediary Guidelines) Rules 2021 as first notified, the Consumer Protection (E-Commerce) Rules 2020 (G.S.R. 462(E)), and the RBI Payment Aggregator Directions 2025. Rival features come from official help pages, policies and grievance pages. Google Play listing pages could not be read with the fetch tool (see Gaps). In these notes "the platform" means an Indian khata/billing app for small shops whose company admins already have: authenticator 2FA, a reason on every change, an insert-only admin log, an owner page showing who from the company opened the shop, notices or emails about company changes, masked numbers, and owner-granted temporary read-only support access.

## 1. What do Indian rivals offer merchants that a platform with these features lacks?

### Takeaway
Indian rivals point their trust features at the merchant's own security and staff, not at the vendor's staff. That means: 2FA and sign-in controls for merchants (Razorpay, Zoho); staff roles with activity logs or audit trails the owner can see (Vyapar, BUSY, Marg, Zoho Books, Petpooja, Swipe, PhonePe/Paytm/Razorpay team roles); backup, export and self-serve deletion (Vyapar, Khatabook, Zoho); and alerts on sensitive account changes (Razorpay bank-change emails, Zoho new-sign-in emails). Payment apps also publish multi-level escalation with named officers, reference numbers and response times (PhonePe, Razorpay POS). Pure khata apps (Khatabook, OkCredit, Vyapar) have weak, out-of-date grievance and privacy disclosures.

### Cited Findings
**Merchant sign-in security, devices and sessions**
- Razorpay Dashboard: merchants can sign in with a 6-digit code from an authenticator app instead of SMS OTP (being rolled out in phases in India), with SMS OTP kept as backup. A browser can skip OTP for 30 days. Sensitive actions such as generating API keys or inviting team members need verification again, after which the user is not asked again for 30 minutes. The account locks after 9 wrong codes. Authenticator sign-in works on the web Dashboard only, and there is no account-wide setting to force it on everyone. — [Razorpay Docs: Security & sign-in](https://razorpay.com/docs/payments/dashboard/account-settings/security-sign-in.md)
- RazorpayX: the owner can enforce OTP-based 2FA for all team members. — [RazorpayX: Two-Factor Authentication](https://razorpay.com/docs/x/manage-teams/2fa/) (search-result summary, not fetched)
- The Razorpay security page does not mention an active-sessions list, log-out-of-all-devices, or login history. — [Razorpay Docs: Security & sign-in](https://razorpay.com/docs/payments/dashboard/account-settings/security-sign-in.md)
- Zoho: an Active Sessions page lets users end individual sessions. Users get an email alert on sign-in from a new device, browser or location, which can be turned off in Preferences. Zoho One admins can "clear all other sessions" for a user, which can take up to an hour. — [Zoho Accounts: Sessions](https://help.zoho.com/portal/en/kb/accounts/manage-your-zoho-account/articles/sessions-zohoaccounts); [Zoho: new sign-in alert](https://help.zoho.com/portal/en/kb/accounts/faqs-troubleshooting/faqs/security/articles/new-sign-in-to-your-zoho-account-alert); [Zoho One: account activity](https://help.zoho.com/portal/en/kb/one/admin-guide/users/managing-users/articles/zohoone-account-activity) (search-result summaries)
- Paytm consumer app: Security & Privacy > "Manage Accounts on All Devices" lists active logins, with a Logout button for each. I could not confirm the same for the Paytm for Business app. — [Paytm help](https://paytm.com/support/paytm-help/how-to-log-out-of-all-devices-linked-to-your-paytm-app)
- Vyapar: each user has a username and a 4-digit passcode, and the app asks for login every time it opens. The admin removes a user's access with a delete icon. No remote device logout is described. — [Vyapar blog: user roles & permissions](https://vyaparapp.in/blog/user-roles-permissions-vyapar/)
- Khatabook's App Store listing advertises one account on multiple phones, "100% Safe & Secure" (the vendor's own claim) and automatic online backup. I found no Khatabook source for an app lock, a device list or remote logout. — [Khatabook on the App Store](https://apps.apple.com/in/app/id1488204139) (search-result summary)

**Staff roles and activity logs the owner can see**
- Vyapar: a primary Admin plus roles such as secondary admin and salesperson. Staff can be blocked from editing or deleting transactions, taking backups and seeing purchase prices. The owner can see all users' activity (logins, transactions created, reports per user). The article does not say whether edits and deletes by staff are logged. — [Vyapar blog](https://vyaparapp.in/blog/user-roles-permissions-vyapar/)
- Vyapar TaxOne, a separate accounting product, has an activity log with an ID, timestamp, user, company, module and action. — [Vyapar TaxOne: activity log](https://taxone.vyapar.com/help/articles/user-activity-log) (search-result summary)
- myBillBook: predefined roles are Admin, Salesman (with or without edit rights), Stock Manager, Delivery Boy and Partner. A user's feature request says staff often share the Admin login. — [myBillBook feature board](https://mybillbook.featurebase.app/p/suggestion-for-user-role-based-access-control-for-e-invoice) (a user post, not official docs)
- Petpooja: a "leakage panel" collects cancelled or modified KOTs, waived or modified bills and reprints, each linked to the biller who did it. A biller without the "After Settlement Modification" right cannot cancel a settled bill. KOT cancellations record the time, reason and approver. — [Petpooja: leakage panel](https://blog.petpooja.com/operations-workflows/read-your-pos-leakage-panel-cancels-waivers-reprints/); [Petpooja: KOT cancellation](https://blog.petpooja.com/glossary/kot-cancellation/) (vendor content). Inc42 reported that tax authorities were probing whether bulk bill edits or deletions were enabled on Petpooja for restaurants under scrutiny. — [Inc42](https://inc42.com/?p=555954)
- Marg ERP: an Audit Trail covering bill value changes, a per-user audit trail and random stock checks, plus an Operator Logbook. Marg says it updated the audit trail for India's MCA rule from 1 Apr 2023 and that users cannot turn it off. Another Marg help article explains how to turn it off, so the two conflict. — [Marg: user-wise audit trail](https://care.margcompusoft.com/margerp/audit-trail/185258/1/how-to-view-user-wise-audit-trail-report-in-marg-erp-software); [Marg: audit trail & MCA](https://margcompusoft.com/m/?p=6696); [Marg: disable audit trail](https://care.margcompusoft.com/margerp/international/181979/1/how-to-disable-audit-trail-in-marg-software)
- BUSY: the Audit Trail (adds, changes and deletes of transactions and masters) and the User Activity Log are separate features. For companies with a GSTIN, the audit trail is switched on automatically and cannot be turned off "as per the government law". User rights cover transactions, report export and email, and menus. The audit report shows the computer name and username. — [BUSY: audit trail](https://busy.in/accounting-software/audit-trail/); [BUSY: user access](https://busy.in/accounting-software/user-access/); [BUSY FAQ](https://busy.in/faqs/can-i-track-user-activity-and-mistakes-made-in-the-software-such-as-deleted-vouchers-answerid-41924/) (search-result summaries)
- Zoho Books: the audit trail shows who changed a transaction, when and how, and keeps every version. — [Zoho community: audit trail in Zoho Books](https://help.zoho.com/portal/en/community/topic/use-of-audit-trail-in-zoho-books?page=1) (community posts)
- Swipe: Roles & Permissions with a toggle for each permission, and permissions limited by warehouse. Only third-party listings mention a "User Activity" or "Activity Dashboard". — [Swipe help: roles (web)](https://intercom.help/swipebilling/en/articles/8430902-how-to-assign-roles-on-the-web); [Swipe help: roles (Android)](https://intercom.help/swipebilling/en/articles/8430959-how-to-assign-roles-on-android); [Software Advice listing](https://www.softwareadvice.com/accounting/swipe-profile)
- Razorpay team roles: Owner, Admin, Manager, Operations, Finance and Support, one role per email address. — [Razorpay: Manage team](https://razorpay.com/docs/payments/dashboard/account-settings/manage-team) (search-result summary)
- PhonePe Business: only the administrator can add, edit or delete staff. In the dashboard roles, a Supervisor cannot start refunds and a Finance Manager cannot change permissions. — [PhonePe merchant help (Mexico site)](https://cms.phonepe.com/en/mx/merchant-help/my-profile-and-bank-account/managing-user-access/how-do-i-add-staff-member); [PhonePe developer docs: Manage users](https://developer.phonepe.com/docs/business-dashboard/manage-users)
- Paytm for Business: Users > Add new users by mobile number or email. — [Paytm Business support](https://business.paytm.com/support/can-i-have-multiple-user-who-can-access-my-merchant-dashboard-)

**Backup, export and deletion**
- Vyapar: Auto Backup to the user's own Google Drive (a "Vyapar" folder, at a frequency the user picks), restored from a .vyb file. — [Vyapar: auto backup](https://vyaparapp.in/videos/how-to-take-auto-backup); [Vyapar: restore backup](https://vyaparapp.in/videos/how-to-restore-backup) (search-result summaries)
- Even so, Vyapar's terms put backups solely on the user. They offer a link to request deletion, and the published retention is: events data 1 year, account details kept until the user asks for deletion, usage logs 3 months, transaction logs 6 months. Security is described as "best effort", the company disclaims responsibility for data leaks, no grievance officer is named and no update date is given. — [Vyapar terms & privacy](https://vyaparapp.in/terms)
- Khatabook's privacy policy says it periodically backs up user data to its cloud database. It describes no self-serve deletion or timeline, and says copies may stay in backups for a while after deletion. — [Khatabook privacy policy](https://khatabook.com/en/privacy/)
- Zoho Books: data backup is in settings, and Zoho advises taking a backup before deleting an account. — [Zoho Books: backup](https://www.zoho.com/books/help/settings/backup.html); [Zoho Books: delete account](https://www.zoho.com/in/books/kb/general/delete-account.html) (search-result summaries)
- Petpooja's UAE privacy policy (updated 25 Aug 2026): at the end of the contract, or when the outlet asks, Petpooja erases or returns the outlet's customer data unless the law requires keeping it. — [Petpooja UAE privacy](https://www.petpooja.com/ae/privacy-and-policy) (search-result summary)

**Alerts when something changes on the account**
- Razorpay emails the merchant when a change to the settlement bank account is requested and again when it is done. The change needs an OTP to the registered mobile and proof of the bank account. — [Razorpay: bank account details](https://razorpay.com/docs/payments/dashboard/account-settings/bank-account-details) (search-result summary)
- Zoho sends new-sign-in alerts (see above).

**Support channels, ticket IDs, response times, grievance officers**
- PhonePe (merchants): Level 1 support around the clock through in-app "Chat with Us" and phone, with a first response within 24 hours and resolution within 15 business days (30 where a visit is needed). Level 2 Grievance Desk: 7 business days. Level 3: a named Nodal Officer and Principal Nodal Officer, phone and webform, Mon–Fri 10am–7pm, 7 business days. The page does not say whether ticket IDs are given. — [PhonePe grievance policy](https://www.phonepe.com/grievance-policy/)
- Razorpay POS: a ticket portal and email. Acknowledgement within 24 hours with a customer reference number, first response within 2 working days, resolution in 10 business days at Level 1, 20 at Level 2 (Assistant Nodal Officer) and 30 at Level 3 (Nodal Officer, named, with a postal address). — [Razorpay POS grievance redressal](https://razorpay.com/grievance-redressal/pos)
- RBI requires payment aggregators to appoint an officer for merchant issues and to show that officer and an escalation matrix prominently on their website (para 8(d)). This is why payment apps publish these pages. — [RBI (Regulation of Payment Aggregators) Directions, 2025](https://www.rbi.org.in/scripts/BS_ViewMasDirections.aspx?id=12896)
- PayU gives a grievance tracking number with 6 business days at Level 1. Google Pay for Business sends merchants to its nodal officer if Level 2 has not resolved the issue within 15 days. — [PayU grievance policy](https://payu.in/grievance-policy/); [Google Pay for Business help](https://support.google.com/pay/business/answer/13452000?hl=en) (search-result summaries)
- OkCredit: a named grievance officer (Customer Support) with email, phone and a Bengaluru address. Resolution in 7 working days, though the page also says "fourteen (7)", which contradicts itself. Complaints are acknowledged "on receipt" with no set time. No ticket ID is mentioned, the page has no date, and RBI's Sachet portal is the final escalation. The policy covers the platform as well as lending. — [OkCredit grievance redressal policy](https://okcredit.in/grievance-redressal-policy). OkCredit's privacy policy was last updated 3 June 2022. — [OkCredit privacy](https://okcredit.in/privacy) (search-result summary)
- Khatabook: an unnamed "Grievance Officer" reached at a feedback email address (the policy body and the site footer show different domains) and an HSR Layout, Bengaluru address. No response time is given, and the policy is dated "[2 April 2020]". It promises to tell users about a breach without unreasonable delay and says server access is password-protected and strictly limited. — [Khatabook privacy policy](https://khatabook.com/en/privacy/)
- Vyapar names no grievance officer, only general support contacts. — [Vyapar terms](https://vyaparapp.in/terms)
- Zoho has a Data Protection Officer listed in its privacy policy and a privacy email for removal requests. Zoho Payments India publishes a grievance or nodal officer. — [Zoho privacy FAQ](https://www.zoho.com/privacy/privacy-faq.html); [Zoho Payments grievance policy](https://zoho.com/in/payments/grievance-redressal-policy/) (search-result summaries)
- BharatPe publishes an escalation matrix with a Grievance Redressal/Nodal Officer. I could not read the officer details or timelines from the official page. — [BharatPe grievance policy](https://bharatpe.com/?p=1752) (snippet only)

### Inferences
- If the platform has only the admin-accountability features listed in the method note, rivals have these that it may lack:
  1. 2FA for merchant users, ideally with an authenticator app (Razorpay).
  2. A list of the merchant's active devices or sessions with "log out all devices" (Zoho, Paytm consumer app).
  3. Alerts on new logins and on sensitive merchant-side changes, such as phone, password, UPI or bank details, and staff added (Razorpay, Zoho).
  4. Staff roles plus an activity log the owner can see, covering edits and deletes, with a reason on cancellations (Vyapar, BUSY, Marg, Petpooja).
  5. Backup to the merchant's own Google Drive or a one-tap export (Vyapar).
  6. Self-serve deletion with a stated retention schedule (Vyapar).
  7. Support with a reference number, published response times and escalation to a named officer (PhonePe, Razorpay POS).
- Payment apps have strong grievance pages because RBI requires them. Khata apps have weak ones: Khatabook's policy dates from 2020, Vyapar names no officer, and OkCredit's page contradicts itself. A dated grievance page ready for DPDP would therefore stand out against khata rivals.

### Gaps
- Google Play listing text and the "Data safety" panels (encryption in transit, whether users can ask for deletion) could not be read because the fetch tool did not render Play pages. No Play listing text is cited.
- Dukaan: no official source found for any trust feature or grievance officer.
- BharatPe and Paytm for Business: merchant staff roles, device controls and merchant response times are not confirmed.
- myBillBook: the official privacy or grievance page was not found. A "myBillBook" legal page on a pages.dev host, naming a sole proprietor as grievance officer, looks unofficial and should not be used.
- The PhonePe staff-role details come from its Mexico help site and developer docs, so the Indian app may use different labels.
- I found no rival source showing DPDP-style consent screens.

## 2. What does no Indian rival offer (possible differentiators)?

### Takeaway
In this set of Indian khata, billing and payment apps, none publicly documents any of these: a log the merchant can see of which company staff opened their account; support access the owner grants that is time-limited and read-only; a required reason on company-admin changes; masked customer numbers in staff tools; or 2FA for the vendor's own admins. Zoho comes closest. It says staff cannot view data unless the customer explicitly authorises it for support, and that such access is logged, monitored and time-limited. Even Zoho does not say customers can see that log. Not being documented does not prove a practice is absent.

### Cited Findings
- Zoho Cliq says Zoho employees cannot view customer data without explicit authorisation for support purposes, and that such access is logged, monitored and time-limited. The page does not say customers can see the access log. — [Zoho Cliq: data privacy](https://www.zoho.com/cliq/data-privacy.html)
- Zoho's company-wide privacy FAQ limits access to a small number of employees on a need-to-know basis for technical support, reviewed periodically, with occasional access by staff of its Indian entity. It does not say every access needs the customer's permission. — [Zoho privacy FAQ](https://www.zoho.com/privacy/privacy-faq.html) (search-result summary)
- Khatabook says nothing on employee access beyond limited, password-protected server access. — [Khatabook privacy policy](https://khatabook.com/en/privacy/)
- Vyapar says nothing on employee or support access and reserves the right to use user content for internal purposes. — [Vyapar terms](https://vyaparapp.in/terms)
- Razorpay's "Switch Merchant" (partner access to a sub-merchant dashboard) needs the sub-merchant's OAuth consent. That is consent for partners, not for Razorpay's own staff. — [Razorpay: switch dashboard](https://razorpay.com/docs/partners/technology-partners/onboard-businesses/add-on-features/switch-dashboard)
- The closest merchant-side features control the merchant's own staff, not the vendor's: a reason recorded on KOT cancellations (Petpooja), and audit trails that cannot be turned off (BUSY for GSTIN companies; Marg claims the same but contradicts itself). — sources in section 1
- An earlier pass also found no public documentation of the back offices of Khatabook, Vyapar, OkCredit or Petpooja. — local notes: research_notes/Accountable platform admin controls/rival_admin_features.md

### Inferences
- Likely differentiators to market:
  1. The owner page showing who from the company opened the shop.
  2. Read-only support access that the owner grants, which expires and can be revoked.
  3. A reason recorded on every company change, plus a notice or email to the owner.
  4. Masked customer numbers in staff tools.
  5. An admin log that can only be added to.
  6. Authenticator 2FA for company admins.
- These match DPDP Rule 6(1)'s wording almost exactly: masking (a), access control (b), and "visibility on the accessing of such personal data, through appropriate logs, monitoring and review" (c). They can be presented as "DPDP-ready", but not as legally required features (see section 3).
- Admin 2FA and an insert-only log are invisible to merchants unless disclosed. A short public page such as "How we protect your shop" would turn them into a trust signal, the way Zoho's Cliq page does.

### Gaps
- Rivals' internal admin practices could not be checked; the absence is only in public documents.
- I did not check whether Zoho Books (as opposed to Cliq) has a customer-facing support-access switch.

## 3. Exactly what must we do by law, by when, and what is only good practice?

### Takeaway
As of 29 Nov 2026 these duties already bind the platform:
- **CERT-In Directions (since 27 Jun 2022):** sync clocks to NTP, report incidents within 6 hours, register a Point of Contact, and keep 180 days of logs from all ICT systems.
- **IT Act s.43A and SPDI Rules 2011 (until 13 May 2027):** a privacy policy, a named grievance officer, redress within one month, and reasonable security. They bite if the platform stores passwords or payment-instrument details.
- **IT Rules 2021, if the platform counts as an "intermediary":** a named grievance officer, acknowledgement in 24 hours, resolution in 15 days, and keeping registration data for 180 days after an account closes.

Most DPDP duties start on 13 May 2027:
- notice and consent (Rule 3)
- minimum security safeguards, including keeping logs for one year (Rule 6)
- breach notice to users without delay and to the Board within 72 hours (Rule 7)
- keeping processing logs for one year even after an account is deleted (Rule 8(3))
- publishing contact, rights and grievance details, with a response time of at most 90 days (Rules 9 and 14)

Conditional rules:
- **E-Commerce Rules:** only if the platform runs an online store or marketplace.
- **RBI payment-aggregator rules:** do not apply while UPI money goes straight to the shop.
- **Significant Data Fiduciary duties:** only if the government notifies the platform as one.

The company-admin controls in the method note are good practice that supports Rule 6; no text found requires them as specific features.

### Cited Findings
**DPDP: dates and status**
- The Rules were notified as G.S.R. 846(E), dated New Delhi, 13 November 2025. Rule 1(2): Rules 1, 2 and 17–21 apply from publication. Rule 1(3): Rule 4 applies one year later. Rule 1(4): Rules 3, 5–16, 22 and 23 apply eighteen months later. That gives 13 Nov 2025, 13 Nov 2026 and 13 May 2027. — [DPDP Rules 2025, Gazette text (copy hosted by dpdpa.com)](https://dpdpa.com/DPDP_Rules_2025_English_only.pdf). Some sources give 14 Nov 2025 as the publication date. — [SCC Online](https://www.scconline.com/blog/post/2025/11/14/meity-notified-digital-personal-data-protection-rules-2025/)
- Act commencement: ss.1(2), 2, 18–26, 35, 38–43 and 44(1),(3) applied at once. s.6(9) and s.27(1)(d) apply after one year. Sections 3–17 (including ss.8, 10–14), 27–34, 36–37 and 44(2) apply after 18 months. — [Mondaq: key timelines](https://webiis10.mondaq.com/india/privacy-protection/1710998/notification-of-digital-personal-data-protection-law-in-india-certain-key-timelines) (search-result summary); [Taxmann](https://www.taxmann.com/post/blog/govt-notifies-commencement-dates-for-dpdp-act/) (Taxmann cites the instrument as G.S.R. 843(E); I could not verify this)
- In January 2026 MeitY consulted on cutting the 18-month window to 12 months (comments were due by 4 Feb 2026). As of late October 2026 no amendment had been notified, so 13 May 2027 still stands. — [Business Standard](https://www.business-standard.com/technology/tech-news/meity-may-cut-compliance-timeline-for-key-dpdp-rules-to-12-months-126012201293_1.html); [CorpBridge DPDP tracker](https://corpbridge.in/compliance/dpdp-updates) (secondary)
- The DPDP (Removal of Difficulties) Order, 2026 (S.O. 5458(E), dated 5 Oct 2026) changes wording in s.9(1) and s.10(2)(c)(ii), where "audit" becomes "data audit". Law firms call it clarificatory: no new duties and no date change. — [SCC Online](https://www.scconline.com/blog/post/2026/10/15/dpdp-removal-of-difficulties-order-2026/); [S.S. Rana](https://ssrana.in/articles/dpdp-removal-of-difficulties-order-2026-what-has-been-changed-for-childrens-data-and-sdf-audits/) (search-result summaries)
- The Data Protection Board exists in law but has no Chairperson or Members as of November 2026, so it cannot take complaints. On 7 Oct 2026 the Centre told the Kerala High Court the Board was constituted but not yet functional. Recruitment was advertised on 6 Jun 2026. — [India Data Law: Is the Board operational?](https://indiadatalaw.org/is-the-board-operational/) (secondary tracker)
- s.17(3) lets the government exempt notified Data Fiduciaries, including startups, from s.5 (notice), s.8(3) (accuracy), s.8(7) (erasure), s.10 and s.11. — [DPDP Act 2023 (Gazette copy, PRS)](https://prsindia.org/files/bills_acts/acts_parliament/2023/Digital_Personal_Data_Protection_Act,_2023.pdf). No such notification had been found as of Oct 2026. — [siriusstar.in](https://siriusstar.in/dpdp-act-startups-india-section-17-exemption/); [dpdpactindia.in](https://dpdpactindia.in/dpdp-act/section-17/) (secondary)

**DPDP: duties from 13 May 2027 (from the primary texts)**
- s.8(1): a Data Fiduciary is responsible for processing done by its Data Processor. s.8(2): a processor may be used only under a valid contract. — [DPDP Act](https://prsindia.org/files/bills_acts/acts_parliament/2023/Digital_Personal_Data_Protection_Act,_2023.pdf)
- s.8(5): reasonable security safeguards. s.8(6): notify the Board and each affected Data Principal of a breach. s.8(7): erase data when consent is withdrawn or the purpose is served, and make the processor erase it too. s.8(9): publish business contact details of a DPO, or of a person who can answer questions. s.8(10): an effective grievance mechanism. — [DPDP Act](https://prsindia.org/files/bills_acts/acts_parliament/2023/Digital_Personal_Data_Protection_Act,_2023.pdf)
- s.13: a right to readily available grievance redress, a response within the prescribed period, and the Data Principal must use this route before going to the Board (s.13(3)). s.5(3): the notice must be available in English or any Eighth Schedule language. — [DPDP Act](https://prsindia.org/files/bills_acts/acts_parliament/2023/Digital_Personal_Data_Protection_Act,_2023.pdf)
- Rule 3 (notice): it must stand alone and use clear, plain language. It must list the personal data item by item and state the purpose and the goods or services, with a link or means to withdraw consent (as easily as it was given), use one's rights, and complain to the Board. — [DPDP Rules](https://dpdpa.com/DPDP_Rules_2025_English_only.pdf)
- Rule 6(1) minimum safeguards, which also cover processing by a Data Processor:
  - (a) encryption, obfuscation, masking or virtual tokens
  - (b) access control to computer resources
  - (c) visibility of access through appropriate logs, monitoring and review
  - (d) measures such as backups so processing can continue after a compromise
  - (e) keeping those logs and personal data for one year, unless another law says otherwise
  - (f) security clauses in contracts with processors
  - (g) technical and organisational measures

  — [DPDP Rules](https://dpdpa.com/DPDP_Rules_2025_English_only.pdf)
- Rule 7(1) (telling users): inform each affected user without delay, through their account or a registered contact channel. The notice must give a description (nature, extent, timing), the likely consequences, the mitigation done, safety steps the user can take, and business contact details. Rule 7(2) (telling the Board): send a description without delay (nature, extent, timing, location, likely impact). Within 72 hours, or longer if the Board agrees on written request, send updated details: facts and reasons, mitigation, findings about who caused the breach, remedial measures, and a report on the notices given to users. — [DPDP Rules](https://dpdpa.com/DPDP_Rules_2025_English_only.pdf)
- Rule 8(3): keep personal data, related traffic data and processing logs for at least one year from the date of processing, for the purposes in the Seventh Schedule, then erase them unless another law requires longer. Its illustration says the order and payment logs must be kept a year even if the user deletes the account. It also says a cloud provider acting as processor must keep them a year. — [DPDP Rules](https://dpdpa.com/DPDP_Rules_2025_English_only.pdf)
- Rule 8(1)–(2) with the Third Schedule: erasure after 3 years of inactivity, with a notice 48 hours before. This applies only to e-commerce entities with at least 2 crore registered users in India, online gaming intermediaries with at least 50 lakh, and social media intermediaries with at least 2 crore. — [DPDP Rules](https://dpdpa.com/DPDP_Rules_2025_English_only.pdf)
- Rule 9: publish prominently on the website or app the business contact details of the DPO (if any) or of a person who can answer questions, and repeat them in every reply to a rights request. — [DPDP Rules](https://dpdpa.com/DPDP_Rules_2025_English_only.pdf)
- Rule 14(1): publish how to make a rights request and what identifier is needed (e.g., mobile number or username). Rule 14(3): publish the grievance response period, "within a reasonable period not exceeding ninety days", and put measures in place to meet it (the Gazette sentence is badly worded). Rule 14(4): nomination. — [DPDP Rules](https://dpdpa.com/DPDP_Rules_2025_English_only.pdf)
- Significant Data Fiduciary (SDF): under s.10(1) the government designates SDFs by assessing factors (volume and sensitivity of data, risk to rights, sovereignty, electoral democracy, security of the State, public order). There is no numeric threshold. s.10(2) requires a DPO based in India, an independent data auditor, and periodic DPIAs and audits. Rule 13 requires a DPIA and audit every 12 months with a report to the Board, checks that algorithms do not harm users' rights, and keeping specified data in India. — [DPDP Act](https://prsindia.org/files/bills_acts/acts_parliament/2023/Digital_Personal_Data_Protection_Act,_2023.pdf); [DPDP Rules](https://dpdpa.com/DPDP_Rules_2025_English_only.pdf)
- Maximum penalties (Schedule):
  - Rs 250 crore for failing to take security safeguards (s.8(5))
  - Rs 200 crore for failing to notify a breach (s.8(6))
  - Rs 200 crore for breaches of the children's provisions
  - Rs 150 crore for breaches of SDF duties
  - Rs 50 crore for any other breach

  — [DPDP Act](https://prsindia.org/files/bills_acts/acts_parliament/2023/Digital_Personal_Data_Protection_Act,_2023.pdf)
- s.44(2)(a) removes s.43A from the IT Act, and with it the legal basis of the SPDI Rules. This is in the 18-month tranche (13 May 2027). — [DPDP Act](https://prsindia.org/files/bills_acts/acts_parliament/2023/Digital_Personal_Data_Protection_Act,_2023.pdf); [Taxmann: SPDI vs DPDP](https://www.taxmann.com/post/blog/spdi-rules-vs-dpdp-act)

**CERT-In Directions (in force now)**
- Issued 28 Apr 2022 under IT Act s.70B(6), in force 60 days later (27 Jun 2022). — [CERT-In Directions](https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf)
- What they require:
  - (i) sync all ICT clocks to NIC or NPL time servers, or servers traceable to them
  - (ii) report the incidents listed in Annexure I within 6 hours of noticing them, by email (incident@cert-in.org.in), phone 1800-11-4949 or fax 1800-11-6969
  - (iii) appoint a Point of Contact and email the Annexure II details (name, designation, organisation, address, email, mobile, office phone, fax) to info@cert-in.org.in, keeping them up to date
  - (iv) enable logs of all ICT systems and keep them securely for a rolling 180 days within Indian jurisdiction, handing them over with an incident report or on order
  - (v) data centres, VPS, cloud service and VPN providers must keep validated subscriber records for 5 years

  — [CERT-In Directions](https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf)
- Annexure I includes unauthorised access to IT systems or data, data breach, data leak, attacks on applications such as e-commerce, attacks on cloud systems, phishing, and malicious or fake mobile apps. — [CERT-In Directions](https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf)
- What the FAQs clarify:
  - Q25: "body corporate" includes a firm or sole proprietorship in business.
  - Q29: entities serving users in India must name a Point of Contact even with no office in India.
  - Q30: report what is known within 6 hours and add details later; data breaches and leaks meet the 6-hour criteria.
  - Q35: logs may be stored outside India if they can be produced to CERT-In in reasonable time.
  - Q37: examples include web, database and application logs, with both successful and failed events.
  - Q23: non-compliance can attract s.70B(7) penalties, used when non-compliance is deliberate.

  — [CERT-In FAQs (May 2022)](https://www.cert-in.org.in/PDF/FAQs_on_CyberSecurityDirections_May2022.pdf)

**IT Act s.43A and SPDI Rules 2011 (in force until 13 May 2027)**
- G.S.R. 313(E), 11 Apr 2011. Rule 3: sensitive personal data includes (i) passwords and (ii) financial information such as bank account, credit card, debit card or other payment instrument details. — [SPDI Rules (PRS copy)](https://prsindia.org/files/bills_acts/bills_parliament/2011/IT_Rules_2011.pdf)
- Rule 5(9): appoint a Grievance Officer, publish their name and contact details on the website, and redress grievances within one month of receipt. — [SPDI Rules](https://prsindia.org/files/bills_acts/bills_parliament/2011/IT_Rules_2011.pdf)
- Rule 8: a documented information security programme and policies. IS/ISO/IEC 27001 is one recognised standard. Compliance is deemed only if an independent auditor certifies or audits at least once a year, or after a significant upgrade. — [SPDI Rules](https://prsindia.org/files/bills_acts/bills_parliament/2011/IT_Rules_2011.pdf)

**IT (Intermediary Guidelines) Rules 2021 (only if the platform is an "intermediary")**
- Rule 3(1):
  - (f) tell users about the rules and privacy policy at least once a year
  - (h) keep a user's registration information for 180 days after the account is cancelled
  - (i) reasonable security under the SPDI Rules
  - (j) give information to an authorised agency within 72 hours of a written order
  - (l) report cyber incidents to CERT-In

  — [IT Rules 2021 as first notified (PRS copy)](https://prsindia.org/files/bills_acts/bills_parliament/2021/Intermediary_Guidelines_and_Digital_Media_Ethics_Code_Rules-2021.pdf)
- Rule 3(2) requires publishing the Grievance Officer's name, contact details and complaint mechanism prominently on the website or app, and acknowledging complaints within 24 hours. — [IT Rules 2021 as first notified (PRS copy)](https://prsindia.org/files/bills_acts/bills_parliament/2021/Intermediary_Guidelines_and_Digital_Media_Ethics_Code_Rules-2021.pdf)
- The 2022 amendment (published 28 Oct 2022) requires resolution within 15 days, and within 72 hours for certain content complaints under Rule 3(1)(b). Users can appeal to a Grievance Appellate Committee within 30 days. — [AZB & Partners](https://www.azbpartners.com/bank/amendments-to-the-information-technology-intermediary-guidelines-and-digital-media-ethics-code-rules-2021/)
- IT Act s.2(1)(w) defines an intermediary as anyone who receives, stores or transmits an electronic record on another's behalf, or provides any service for it. No authority was found deciding whether a SaaS provider is one. — [S.S. Rana: internet intermediaries](https://ssrana.in/ufaqs/internet-intermediaries-in-india/) (search-result summary)

**Consumer Protection (E-Commerce) Rules 2020 (only if the platform runs an online store or marketplace)**
- G.S.R. 462(E), 23 Jul 2020. They apply to all goods and services sold online and to all models, marketplace and inventory alike. — [E-Commerce Rules 2020 (Gazette copy on taxguru)](https://taxguru.in/wp-content/uploads/2020/07/Consumer-Protection-E-Commerce-Rules-2020.pdf)
- An "e-commerce entity" owns, operates or manages a digital platform for e-commerce, excluding a seller on a marketplace. A "marketplace e-commerce entity" provides an IT platform that facilitates transactions between buyers and sellers. — [E-Commerce Rules 2020](https://taxguru.in/wp-content/uploads/2020/07/Consumer-Protection-E-Commerce-Rules-2020.pdf)
- Grievance rules for the entity:
  - Rule 4(2): show prominently the legal name, headquarters and branch addresses, website, and contact details of customer care and the grievance officer.
  - Rule 4(4): a grievance mechanism and officer, with name, contact details and designation shown on the platform.
  - Rule 4(5): acknowledge complaints within 48 hours and resolve them within one month.

  — [E-Commerce Rules 2020](https://taxguru.in/wp-content/uploads/2020/07/Consumer-Protection-E-Commerce-Rules-2020.pdf)
- Rule 4(1), as printed, also requires an e-commerce entity to be an incorporated company (or a covered foreign company or office) and to appoint a nodal person resident in India. The printed copy shows two clauses both labelled "(a)". — [E-Commerce Rules 2020](https://taxguru.in/wp-content/uploads/2020/07/Consumer-Protection-E-Commerce-Rules-2020.pdf)
- Rule 5(3)(a): a marketplace must show seller details, including business name, address, customer care number and ratings. — [E-Commerce Rules 2020](https://taxguru.in/wp-content/uploads/2020/07/Consumer-Protection-E-Commerce-Rules-2020.pdf)
- Rule 6(4)(b): a seller on a marketplace must appoint its own grievance officer with the same 48-hour and one-month timelines. Rule 6(5)(e): the seller gives the officer's details for display. — [E-Commerce Rules 2020](https://taxguru.in/wp-content/uploads/2020/07/Consumer-Protection-E-Commerce-Rules-2020.pdf)

**RBI payment-aggregator rules**
- The Directions (RBI/DPSS/2025-26/141, 15 Sep 2025) apply to entities undertaking payment-aggregator business. A payment aggregator is defined as an entity that aggregates customers' payments to merchants and *then settles the collected funds* to them. A Payment Gateway is technology that routes payments "without any involvement in handling of funds", and para 10(g) puts it outside the Directions. There is no explicit exclusion for "merchant receives funds directly". — [RBI Master Direction](https://www.rbi.org.in/scripts/BS_ViewMasDirections.aspx?id=12896)

**MCA audit trail (only for shops that are companies)**
- From financial years starting 1 Apr 2023, companies keeping books in accounting software must use software with an audit trail and edit log (with dates) that cannot be turned off. This comes from vendor summaries; I did not read the primary MCA text. — [Marg](https://margcompusoft.com/m/?p=6696); [BUSY](https://busy.in/accounting-software/audit-trail/)

**Google Play (store policy, not law)**
- Apps that allow account creation must offer an in-app path to delete the account and its data, plus a web link to request deletion. Any data kept for security, fraud or regulatory reasons must be disclosed. The Data safety deletion questions were due 7 Dec 2023 (extendable to 31 May 2024), and non-compliant apps may face enforcement. — [Google Play Console Help](https://support.google.com/googleplay/android-developer/answer/13327111)

### Inferences
**Must do now (legal duty in force)**
1. **CERT-In** (applies to any "body corporate", including a proprietorship):
   - Register a Point of Contact with CERT-In.
   - Keep a 6-hour incident-reporting runbook that covers data breaches, leaks and unauthorised access.
   - Sync clocks to NTP.
   - Keep 180 days of logs (application, authentication, admin, web server, database) stored securely. Keep them in India, or make sure they can be produced quickly.
2. **SPDI Rules**, if the platform stores passwords (including admin passwords) or bank, card or other payment-instrument details:
   - a privacy policy
   - a named Grievance Officer on the website who resolves grievances within one month
   - a documented security programme (ISO 27001 only gives a "deemed compliance" safe harbour)
3. **IT Rules 2021**, if the platform is treated as an intermediary. The definition is wide enough that a SaaS storing shops' records on their behalf arguably qualifies, but there is no ruling.
   - Acknowledge grievances in 24 hours and resolve them in 15 days.
   - Keep registration data for 180 days after an account closes.
   - Remind users of the policies once a year.
   - Answer lawful orders within 72 hours.

**Must do by 13 May 2027 (DPDP)**

For the platform's own users (shop owners and staff):
- Rule 3 notices with a link to withdraw consent, offered in English or an Eighth Schedule language (Hindi and Gujarati both qualify).
- Rule 6 safeguards: masking or encryption, access control, logs with monitoring and review, backups, logs kept for one year, and security clauses in contracts with its own processors (hosting, SMS and email providers).
- A breach runbook: tell users without delay, tell the Board without delay and again within 72 hours, alongside the 6-hour CERT-In report.
- Rule 8(3): deleting an account must not erase processing logs and related records until one year after processing; erase them afterwards.
- Rules 9 and 14: publish a contact person, a rights-request route and a grievance response period of at most 90 days.
- s.8(7): erase data when the purpose ends, and make processors erase it too.

As processor for the shops (each shop is the Data Fiduciary for its own customers' khata data):
- Offer shops processor or DPA terms (s.8(2), Rule 6(1)(f)).
- Help shops meet their duties: erasing or exporting a customer's records, and passing on breach notices.

**Not required, or only conditional**
- RBI PA authorisation: not required while customers pay the shop's own UPI ID or QR. The platform neither collects nor settles funds, so it is outside the PA definition and at most a gateway-like technology provider. This changes if the platform ever pools collections, for example at an online-store checkout.
- E-Commerce Rules: apply only if the platform offers online ordering or a store. If so, grievance officer details must be shown, with 48-hour acknowledgement and one-month resolution, and a marketplace operator may need to be an incorporated company.
- SDF duties (DPO, DPIA, audits): only if the government notifies the platform as an SDF, which is unlikely for a small platform.
- Third Schedule auto-erasure: only at 2 crore or more registered users.
- CERT-In 5-year subscriber records: aimed at data centre, VPS, cloud and VPN providers; probably not a shop SaaS (not settled).

**Good practice only (no text requires the specific feature)**
- Authenticator 2FA for admins, a reason code on every admin change, an insert-only or hash-chained admin log, the owner page showing company access, owner-granted support access, emails about company changes, ticket IDs, and masked numbers.
- These are the platform's evidence for Rule 6(1)(a)–(c) and SPDI Rule 8, but the law sets outcomes, not features. Masking is listed only as one example ("such as").
- Keeping logs for at least one year in India meets both CERT-In (180 days in Indian jurisdiction) and DPDP (one year).

### Gaps
- I did not see the primary commencement notification for the Act itself (number and section list) and relied on law-firm summaries. Taxmann's "G.S.R. 843(E)" is unverified.
- A Digital India (MeitY) release titled "Simplified compliance framework for start-ups and certain data fiduciaries under DPDP Act and Rules" exists ([digitalindia.gov.in](https://www.digitalindia.gov.in/press_release/simplified-compliance-framework-for-start-ups-and-certain-data-fiduciaries-under-dpdp-act-and-rules/)), but the site blocked fetching, so its content (date, whether it is an s.17(3) notification) is unknown. Secondary trackers say no s.17(3) notification existed as of Oct 2026. **Check this release before finalising.**
- Whether a khata SaaS is an IT Act "intermediary": no authority found.
- Whether CERT-In direction (v) ("Cloud Service providers") covers SaaS: the FAQs do not define the term.
- The amount of the s.70B(7) penalty was not verified.
- I did not read the 2022 IT Rules amendment directly (relied on AZB's summary), the primary MCA audit-trail rule, or any amendments to the E-Commerce Rules after 2020. The taxguru PDF is a copy of the Gazette.
- NPCI or UPI rules for apps that only generate a merchant's UPI QR or intent were not researched.

## 4. What grievance/contact details and response times must be shown in the app?

### Takeaway
Today, the SPDI Rules require a named Grievance Officer with contact details on the website and resolution within one month. If the platform is an intermediary, the IT Rules 2021 also require the officer's name, contact details and complaint mechanism prominently on the website or app, acknowledgement within 24 hours and resolution within 15 days. From 13 May 2027 the DPDP Rules add:
- a contact person's business details, shown prominently on the website or app and repeated in every reply to a rights request (Rule 9)
- how to make rights requests and what identifier is needed (Rule 14(1))
- a published grievance response period of at most 90 days (Rule 14(3))
- consent notices that link to withdrawal, rights and a complaint to the Board (Rule 3)

An online store adds a display of the grievance officer's name, contact details and designation, with 48-hour acknowledgement and one-month resolution.

### Cited Findings
- SPDI Rule 5(9): the Grievance Officer's name and contact details on the website; resolution within one month of receipt. — [SPDI Rules](https://prsindia.org/files/bills_acts/bills_parliament/2011/IT_Rules_2011.pdf)
- IT Rules 2021 Rule 3(2): the Grievance Officer's name, contact details and complaint mechanism published prominently on the website or app; acknowledgement within 24 hours. — [IT Rules 2021 (PRS copy)](https://prsindia.org/files/bills_acts/bills_parliament/2021/Intermediary_Guidelines_and_Digital_Media_Ethics_Code_Rules-2021.pdf)
- 2022 amendment: resolution within 15 days, and appeal to a Grievance Appellate Committee within 30 days. — [AZB & Partners](https://www.azbpartners.com/bank/amendments-to-the-information-technology-intermediary-guidelines-and-digital-media-ethics-code-rules-2021/)
- DPDP s.8(9) and Rule 9: a contact person's business details shown prominently on the website or app and in every reply to a rights request. — [DPDP Act](https://prsindia.org/files/bills_acts/acts_parliament/2023/Digital_Personal_Data_Protection_Act,_2023.pdf); [DPDP Rules](https://dpdpa.com/DPDP_Rules_2025_English_only.pdf)
- DPDP Rule 14(1) and (3): publish the means for rights requests and the identifiers needed, and the grievance response period (at most 90 days). Under s.13(3), users must use this route before going to the Board. — [DPDP Rules](https://dpdpa.com/DPDP_Rules_2025_English_only.pdf); [DPDP Act](https://prsindia.org/files/bills_acts/acts_parliament/2023/Digital_Personal_Data_Protection_Act,_2023.pdf)
- DPDP Rule 3(c): the notice must give the link or means to withdraw consent, use one's rights and complain to the Board. Rule 7(1)(e): breach notices must give business contact details. s.5(3): the notice must be available in English or an Eighth Schedule language. — [DPDP Rules](https://dpdpa.com/DPDP_Rules_2025_English_only.pdf); [DPDP Act](https://prsindia.org/files/bills_acts/acts_parliament/2023/Digital_Personal_Data_Protection_Act,_2023.pdf)
- E-Commerce Rules 4(2), 4(4) and 4(5): legal name, address, website, customer care and grievance-officer contacts; the officer's name, contact details and designation on the platform; acknowledgement within 48 hours and resolution within one month. For marketplace sellers, Rule 6(4)(b) and 6(5)(e) apply. — [E-Commerce Rules 2020](https://taxguru.in/wp-content/uploads/2020/07/Consumer-Protection-E-Commerce-Rules-2020.pdf)
- The CERT-In Point of Contact is sent to CERT-In (Annexure II, info@cert-in.org.in), not shown to users. — [CERT-In Directions](https://www.cert-in.org.in/PDF/CERT-In_Directions_70B_28.04.2022.pdf)
- Rival benchmarks:
  - PhonePe: first response within 24 hours, resolution within 15 business days, then 7 business days at each of two escalation levels with named officers. — [PhonePe](https://www.phonepe.com/grievance-policy/)
  - Razorpay POS: acknowledgement within 24 hours with a reference number, then 10, 20 and 30 business days across three levels. — [Razorpay POS](https://razorpay.com/grievance-redressal/pos)
  - OkCredit: 7 working days. — [OkCredit](https://okcredit.in/grievance-redressal-policy)
  - Khatabook: no time stated, and the policy dates from 2020. — [Khatabook](https://khatabook.com/en/privacy/)
  - Vyapar: no grievance officer named. — [Vyapar](https://vyaparapp.in/terms)

### Inferences
- One "Grievance & privacy contact" screen, linked from in-app Settings and the website footer and showing its date of last update, can meet every regime:
  - the Grievance Officer's name, designation, email, phone and postal address (the same person can be the DPDP Rule 9 contact)
  - complaint channels: an in-app form that gives a reference ID, plus email and post
  - acknowledgement within 24 hours and resolution within 15 days. This meets the IT Rules and is stricter than SPDI (one month), the E-Commerce Rules (one month) and DPDP (at most 90 days).
  - the escalation path: Grievance Officer, then the Grievance Appellate Committee for IT Rules matters, the Data Protection Board once it works (after the in-app route is used), or a consumer commission
  - a rights-request form (access, correction, erasure, nomination) that asks for the registered mobile number as identifier
  - English plus Hindi and Gujarati, since DPDP s.5(3) gives a right to the notice in an Eighth Schedule language
- Reference or ticket IDs are not legally required anywhere I checked. Payment rivals use them (Razorpay POS, PayU), and they make the 24-hour and 15-day clocks provable.
- The shops themselves are fiduciaries for their customers' data. A good, optional extra would be a ready-made contact and grievance block shops can add to bills and khata reminders.

### Gaps
- No primary text fixes the exact screen layout or wording.
- Whether the IT Rules' 24-hour and 15-day timelines legally bind this platform depends on the unresolved question of whether it is an intermediary.
- The DPDP Rule 14(3) sentence is badly drafted in the Gazette. Its reading as "publish the response period, of at most 90 days" follows the common law-firm interpretation, not an official clarification.
