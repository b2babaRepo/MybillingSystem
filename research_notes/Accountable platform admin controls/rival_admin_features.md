# Platform-operator (back office / super admin) controls at established SaaS, POS and payments platforms

Note: a short search pass (about 8 searches, no full page fetches). Details come from search-result summaries of vendor help pages. Check the linked pages before quoting exact wording.

## Which concrete features do these platforms' operators have for managing merchants/tenants?

### Takeaway
The most clearly documented operator controls are (1) staff support access that the tenant grants, limited in time and scope, rather than silent access, (2) freezing a tenant step by step (pause payouts, pause payments, reject or deactivate) with a way to reverse it, (3) plan, licence and add-on changes made by a partner or operator for a customer, and (4) "switch into the tenant's dashboard" access gated by consent. Internal tools such as feature flags, impersonation logs and health dashboards are seldom documented publicly. They come from engineering and admin-panel design guidance.

### Cited Findings
**Support access that the tenant controls**
- Shopify collaborator accounts: a partner requests access using a collaborator request code. Only the store owner, or staff with "Manage collaborator requests" permission, can grant it. The merchant chooses or edits the permission sections, can make a new code (old codes stop working), and collaborators do not count against the staff limit. A partner must verify identity before sending a request. — [Shopify Help: Collaborator accounts](https://help.shopify.com/en/manual/your-account/staff-accounts/collaborator-accounts); [Shopify Partners: working on client stores](https://help.shopify.com/en/partners/getting-started/working-on-client-stores)
- Zendesk "Account assumption": the customer admin lets Zendesk support act inside their account for a set period or indefinitely, and can turn it off at any time (Admin Center > Security > Advanced). It does not use an agent seat. On trial accounts it is always on. — [Zendesk support article](https://support.zendesk.com/hc/en-us/articles/4408824477082)
- Freshworks Access: only the customer's admin can grant temporary access to Freshworks staff, for at most 30 days, and can extend or turn it off. This replaced the old practice of adding vendor staff as permanent agents. — [Freshdesk: Configure Freshworks access](https://support.freshdesk.com/support/solutions/articles/50000010614-configure-freshworks-access)
- Razorpay Partner dashboard: aggregator partners use "Switch Merchant" to get owner-level access to a sub-merchant's dashboard, but only after the sub-merchant gives OAuth consent. Service partners can do KYC for a sub-merchant only after the sub-merchant approves. — [Razorpay: switch dashboard](https://razorpay.com/docs/partners/technology-partners/onboard-businesses/add-on-features/switch-dashboard); [Razorpay: service partners add sub-merchants](https://razorpay.com/docs/partners/service-partners/add-submerchants/)
- Zoho Mail Partner Console: the partner opens "Manage" on a customer card, which opens that client's Admin Console so the partner can run it for them. — [Zoho Mail partner portal: manage client account](https://zoho.com/mail/help/partnerportal/manage-organization.html)

**Tenant lifecycle: onboard, freeze, reject, reverse, delete**
- Razorpay: sub-merchants are invited by email or referral link and appear with an activation status ("Not Submitted" by default). Partners manage credentials and webhooks for each sub-merchant. An Accounts API (India) handles onboarding and management in code. — [Razorpay: add sub-merchants](https://razorpay.com/docs/partners/aggregators/add-submerchants); [Razorpay Accounts API](https://razorpay.com/docs/api/partners/accounts.md)
- Stripe Connect: a platform can pause payments or payouts on a connected account from the account's details page, whatever its balance. A paused payout stays "pending" for up to 10 days. Pauses can be lifted at any time. — [Stripe: pausing payments or payouts](https://docs.stripe.com/connect/pausing-payments-or-payouts-on-connected-accounts)
- Stripe Connect "reject" turns off payments, and optionally payouts. A 2026-07-29 API change allows rejecting accounts that still hold a balance (`payouts_action` = pause by default, or none) and adds an "unreject" endpoint. An older Radar doc says un-rejecting needs Stripe Support, so the two sources conflict depending on API version. Stripe also has an account delete API. — [Stripe changelog: reject with non-zero balances](https://docs.stripe.com/changelog/dahlia/2026-07-29/reject-connected-accounts-with-non-zero-balances); [Stripe changelog: unreject](https://docs.stripe.com/changelog/dahlia/2026-07-29/unreject-connected-account-endpoint); [Stripe Radar for platforms](https://docs.stripe.com/radar/account-fraud-prevention); [Stripe API: delete account](https://docs.stripe.com/api/accounts/delete?lang=curl)
- Stripe has a dashboard page to review accounts that have had action taken on them (reject, pause or resume payouts). — [Stripe: review actioned accounts](https://stripe.com/docs/connect/dashboard/review-actioned-accounts)
- Square deactivates seller accounts for compliance reasons, holds funds, and offers an appeal flow. — [Square Help 8648](https://squareup.com/help/us/en/article/8648-appeal-a-compliance-deactivation-of-your-square-account)

**Plan, billing and licence overrides**
- Zoho Developer Console (Reseller Purchase mode): the partner can change a customer's plan, raise or lower licence count and storage, and buy add-ons (Manage Upgrades > Manage Customers). — [Zoho: Subscription management](https://help.zoho.com/portal/en/kb/zoho-crm-platform/vertical-applications/developer-guide/price-your-crm/articles/subscription-management)
- Zoho Partner Store: upgrade, downgrade or cancel customer subscriptions. A licence activates as soon as payment succeeds, and a partner-paid charge is tagged "Reseller Card". — [Zoho Partner Store: managing customers](https://www.zoho.com/store/partner/help/manage-customer.html)

**Internal admin-panel patterns (design guidance, not vendor-specific)**
- AWS SaaS Lens: provide one central place that links feature flags to tenants. — [AWS Well-Architected SaaS Lens OPS 4](https://wa.aws.amazon.com/saas.question.OPS_4.en.html)
- Impersonation side effects: it can leak into analytics, lifecycle emails, feature flags, webhooks and jobs that run as the wrong user. — [WorkOS blog](https://workos.com/blog/user-impersonation-side-effects)
- Guardrails: impersonation should be time-limited and fully logged, admins need 2FA, and an immutable admin audit log is expected. — [AppMaster: secure admin impersonation](https://appmaster.io/blog/secure-admin-impersonation-guardrails); [Aikido/DEV: secure admin panel](https://dev.to/aikidosecurity/how-to-build-a-secure-admin-panel-for-your-saas-app-5874)
- One argument holds that impersonation is "insecure by design" and recommends read-only visibility tools instead. — [DEV: risks of user impersonation](https://dev.to/wparad/the-risks-of-user-impersonation-58nf)
- Admin starter kits include tenant suspend/ban (with a reason required), session revoke and blocks on impersonating admins. — [MakerKit admin overview](https://makerkit.dev/docs/nextjs-drizzle/admin/overview); [Penguinmails platform admin spec](https://penguinmails.github.io/docs/design/routes/platform-admin)

### Inferences
- The common industry pattern is that the tenant grants access and it expires (Shopify, Zendesk, Freshworks, Razorpay OAuth). Silent "god mode" access is not shown to customers. For a khata app, the tenant-facing equivalent would be "Allow support access for N days".
- Freezes come in steps (pause payouts, pause payments, reject or deactivate), can be reversed, and need a reason. Stripe's 2026 unreject endpoint shows reversibility is being added.

### Gaps
- No public docs found for the internal back offices of Khatabook, Vyapar, OkCredit or Petpooja (merchant approval, suspension, plan overrides). Searches returned only third-party or unofficial pages.
- Square's and Shopify's internal staff tools (for example, Shopify support access to stores) are not publicly documented beyond the merchant-side flows.
- Feature flags per tenant and bulk actions at named vendors: no vendor-specific source found.

## What do merchants see from the platform (status page, notices, support tickets)?

### Takeaway
Merchants see access requests and grants, deactivation or action notices with appeal paths, and activation or KYC status. Where a merchant has no hosted dashboard, the platform has to send these notices itself.

### Cited Findings
- Shopify merchants see pending collaborator requests and the request code under Settings > Users and permissions > Collaborators. — [Shopify Help](https://help.shopify.com/en/manual/your-account/staff-accounts/collaborator-accounts)
- Square: sellers get a deactivation notice by email or dashboard. If they qualify, they appeal from the Dashboard, the POS app or the email link. Square says appeals are usually reviewed within 48 hours, and an approved appeal releases held funds. Community threads complain of vague reasons and 30-day shutdown notices. — [Square Help 8648](https://squareup.com/help/us/en/article/8648-appeal-a-compliance-deactivation-of-your-square-account); [Square Community thread](https://community.squareup.com/t5/Deposits-Refunds-Account/Pending-Deactivation-Notice-from-Square/m-p/723548)
- Stripe: connected accounts without a Stripe-hosted dashboard (Custom) get no message from Stripe when paused or rejected, so the platform must tell them. — [Stripe: pausing payments or payouts](https://docs.stripe.com/connect/pausing-payments-or-payouts-on-connected-accounts)
- Razorpay sub-merchants show an activation status (for example "Not Submitted") during KYC. — [Razorpay: add sub-merchants](https://razorpay.com/docs/partners/aggregators/add-submerchants)
- Zendesk and Freshworks show customers a support-access toggle and its expiry in their admin settings. — [Zendesk](https://support.zendesk.com/hc/en-us/articles/4408824477082); [Freshdesk](https://support.freshdesk.com/support/solutions/articles/50000010614-configure-freshworks-access)
- Account deletion: one unofficial Vyapar-titled policy page says users can ask for deletion in the app or through support, which permanently removes their cloud records. It may not be Vyapar's official page. Zoho Books advises taking a backup before deleting. — [Vyapar tracker policy (unofficial?)](https://sites.google.com/view/vyapartracker-termsprivacy); [Zoho Books: delete account](https://www.zoho.com/in/books/kb/general/delete-account.html)

### Inferences
- Merchants trust the platform more when a freeze comes with a stated reason, an appeal path and an expected time (Square's 48 hours). Square's community complaints show the cost of vague reasons.

### Gaps
- Not researched: status pages (status.shopify.com, status.razorpay.com and so on) and in-app announcement banners. Both exist widely, but no source was gathered in this pass.
- Data export before offboarding at Indian khata apps: no official source found.

## What is common across platforms vs. what is rare/advanced?

### Takeaway
Common: role-based staff permissions, onboarding with activation or KYC status, suspension or deactivation with appeal, and plan changes made by a partner. Rarer or more advanced: tenant-granted support access that expires (Zendesk, Freshworks, Shopify codes), step-by-step and reversible freezes that keep the balance safe (Stripe 2026), and a review page for actioned accounts.

### Cited Findings
- Common: activation/KYC status and plan or licence changes made for the customer — [Razorpay](https://razorpay.com/docs/partners/aggregators/add-submerchants); [Zoho](https://www.zoho.com/store/partner/help/manage-customer.html)
- Common: deactivation plus appeal — [Square](https://squareup.com/help/us/en/article/8648-appeal-a-compliance-deactivation-of-your-square-account)
- Advanced: time-limited support access granted by the customer (30-day maximum at Freshworks) — [Freshdesk](https://support.freshdesk.com/support/solutions/articles/50000010614-configure-freshworks-access); [Zendesk](https://support.zendesk.com/hc/en-us/articles/4408824477082)
- Advanced: request codes that can be rotated, plus identity verification for anyone asking for access — [Shopify](https://help.shopify.com/en/manual/your-account/staff-accounts/collaborator-accounts)
- Advanced: separate pause-payments and pause-payouts actions, reject while a balance is held, and unreject — [Stripe changelog](https://docs.stripe.com/changelog/dahlia/2026-07-29/unreject-connected-account-endpoint)
- Advanced: per-tenant feature flags from one central place — [AWS SaaS Lens](https://wa.aws.amazon.com/saas.question.OPS_4.en.html)

### Inferences
- For an Indian small-shop khata platform, the realistic baseline is: approve, suspend or reactivate with a reason; a plan or trial override; consent-based support access with an expiry and an audit log; and data export before deletion. Per-tenant flags and bulk actions would be useful additions.

### Gaps
- No usage or health dashboards, broadcast announcements or bulk actions found in public vendor docs. They are probably internal-only.
