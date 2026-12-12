# Admin "All User Accounts" Screen: Best Practices (multi-tenant SaaS for Indian shops, late 2026)

Scope note: covers platform staff (super admin, support, field agent) AND tenant accounts (shop owner, shop staff, customer), plus a role/permission module, per coordinator update.

## 1. What login details to show, and why passwords are never viewable

### Takeaway
Show identity and account-state metadata (name, masked phone/email, roles per shop, created, last sign-in, sessions, status); never show passwords, because they should be stored only as one-way hashes. Admins trigger resets; they never see or set a known password.

### Cited Findings
- OWASP Password Storage Cheat Sheet: passwords must be hashed (slow adaptive algorithms such as Argon2id/bcrypt), optionally peppered, with the pepper kept in a secrets vault/HSM — so plaintext cannot be recovered or displayed. — [OWASP Password Storage](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- Reset tokens: cryptographically random, long, tied to one user, single-use, expire, stored securely; rate-limited; reset URL must not be built from the Host header; no-referrer policy on reset page. — [OWASP Forgot Password](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
- After reset: do not auto-login; offer or force invalidation of all sessions; after a suspected compromise invalidate sessions and outstanding reset links. — [OWASP Forgot Password](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
- Same response whether or not account exists; uniform timing; do not lock accounts on forgot-password activity. — [OWASP Forgot Password](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
- Users must always have a recovery path, even if via support proving identity to staff. — [OWASP Forgot Password](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)
- Account recovery is effectively another authentication path and must be no weaker than normal login. — [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)

### Inferences
- Recommended columns: name, phone (masked, e.g. +91 98xxxx1234; full on click with audit), email (masked), role(s) per shop, shop(s) linked, created at, last sign-in at, active sessions/devices count, status (active / suspended / pending-verification / deleted), verification flags (phone/email verified), 2FA on/off.
- Admin actions instead of password view: "Send reset link" (to the user's verified email/phone), "Force password change at next login", optionally "Generate one-time temporary password" shown once, short-lived, must be changed at first login — and logged. Prefer reset link over temp password because the admin never knows the secret.
- Reset (admin-triggered) should revoke all sessions/refresh tokens.

### Gaps
- OWASP does not specifically address admin-initiated resets or temporary passwords; the temp-password guidance above is inference from general principles.
- Firebase/Supabase/Clerk/Stripe console column layouts were not verified from vendor docs in this session (search did not return them). From general knowledge (unverified here): Firebase Auth console lists identifier, providers, created, signed in, UID, with disable/delete/reset-password actions and no password view.

## 2. Edit/update patterns (phone/email change, roles, block/suspend, sign-out-everywhere)

### Takeaway
Treat identifier changes as security events requiring re-verification; prefer suspend over delete; any role or status change should revoke sessions/tokens so it takes effect immediately.

### Cited Findings
- Roles carried in session tokens can go stale — Clerk names "stale tokens" as a key risk of tenant-scoped RBAC. — [Clerk RBAC for B2B SaaS Part 2](https://clerk.com/articles/role-based-access-control-rbac-for-b2b-saas-2)
- Session invalidation after credential change/compromise is recommended. — [OWASP Forgot Password](https://cheatsheetseries.owasp.org/cheatsheets/Forgot_Password_Cheat_Sheet.html)

### Inferences
- Changing phone/email: admin enters new value -> OTP/link sent to the NEW identifier; old identifier gets a notification; change applies only after verification; check uniqueness across platform.
- Suspend/block: reversible flag that blocks login and revokes sessions; require a reason field; show banner on profile. Suspending a shop owner should prompt about the shop (staff logins, customer-facing storefront).
- "Sign out everywhere": revoke refresh tokens / bump a per-user token version or security stamp (ASP.NET Identity's SecurityStamp fits this backend).
- Keep short access-token lifetimes so role/suspend changes propagate quickly.

### Gaps
- No vendor docs fetched on exact re-verification flows.

## 3. Remove: soft delete vs hard delete vs anonymise; DPDP and GST retention

### Takeaway
Use soft delete then anonymise personal data, while retaining business/tax records (invoices, ledgers) required by GST law for 72 months from the annual-return due date (longer if disputes pending). DPDP allows retention where another law requires it; the fixed 3-year auto-erasure rule applies only to large e-commerce/gaming/social platforms.

### Cited Findings
- CGST Act s.36: registered persons must retain accounts/records until 72 months after the due date for the annual return of that year; extended if party to appeal/revision/proceedings (until final disposal; one guide says one further year after). Example: FY 2020-21 records with annual return due 31.12.2021 kept till 31.12.2027. — [Taxguru s.35/36](https://taxguru.in/goods-and-service-tax/accounts-records-maintained-gst-sec-35-36-rules-56-58-cgst-act.html); [ICMAI material](https://icmai.in/upload/Taxation/Courses/ACCGST_Accounts_Records_GST.pdf); [CGGST s.36 PDF](https://www.cggst.com/uploads/document/1753689053-section-36.pdf)
- Electronic records permitted but must be backed up and producible on demand. — [Taxguru](https://taxguru.in/goods-and-service-tax/accounts-records-maintained-gst-sec-35-36-rules-56-58-cgst-act.html)
- DPDP Rules 2025 notified 13 Nov 2025; Rules 1, 2, 17–21 immediate; Rule 4 (consent managers) after 1 year; Rules 3, 5–16, 22, 23 (main obligations: notice, security, breach, retention, rights) after 18 months, i.e. ~13/14 May 2027 (sources differ by a day). — [India Briefing](https://www.india-briefing.com/news/dpdp-rules-2025-india-data-protection-law-compliance-40769.html); [PIB doc](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf); [Khaitan ERGO](https://www.khaitanco.com/sites/default/files/2025-11/ERGO%20-%20Digital%20Personal%20%20Data%20Protection%20Rules%20-%2015%20November%202025.pdf)
- Third Schedule fixed erasure: e-commerce entities, online gaming and social media intermediaries with >= 2 crore users must erase 3 years after the user last approached them/exercised rights (or Rules commencement, whichever later), with 48-hour prior notice; exceptions for account access, virtual tokens, legal retention. — [Taxmann retention analysis](https://www.taxmann.com/post/blog/data-retention-erasure-dpdp-act); [DSCI FAQ](https://www.dsci.in/files/content/documents/2025/faq-on-data-retention-and-data-erasure-v2.pdf)
- Other fiduciaries must erase once the specified purpose is no longer served (Act s.8(7)) and set retention policies; sector laws requiring retention take priority. — [Taxmann](https://www.taxmann.com/post/blog/data-retention-erasure-dpdp-act)
- Breach: intimate the Data Protection Board without delay, detailed report within 72 hours of awareness; inform affected Data Principals. — [India Briefing](https://www.india-briefing.com/news/dpdp-rules-2025-india-data-protection-law-compliance-40769.html); [Bar & Bench](https://www.barandbench.com/view-point/meity-notifies-final-digital-personal-data-protection-rules-2025) (rule numbering cited inconsistently across sources: Rule 7 vs 10)

### Inferences
- Role split under DPDP: for customer data in a shop's khata, the shop is likely the Data Fiduciary and the platform a Data Processor; for shop-owner accounts and platform customer-app accounts, the platform is the fiduciary. Erasure requests about a shop's customers may need routing to/through the shop. (Legal interpretation — confirm with counsel.)
- Recommended remove flow: (1) Deactivate/soft-delete (login blocked, sessions revoked, hidden from lists, restorable for e.g. 30 days); (2) Anonymise: replace name/phone/email with placeholders, drop devices, photos, addresses; keep invoice/ledger rows with GSTIN and amounts as legally required; (3) Hard delete only data with no retention basis, after retention expiry (scheduled job tracking per-FY 72-month expiry).
- Shop owner deletion: cannot simply wipe the shop; offer data export first, close the shop (stop sales), retain GST invoices/ledgers for statutory period, transfer ownership if another owner exists. Block deletion of the last owner of an active shop.
- Grocery Khata is unlikely to hit the 2-crore threshold, so the 3-year rule probably does not apply; purpose-based erasure + retention policy does.

### Gaps
- Did not fetch the official gazette text; rule numbers should be confirmed.
- Income Tax Act / Companies Act retention for small traders (often cited 6-8 years) not researched.

## 4. Safeguards: role-based admin permissions, audit logs, confirmations, impersonation, search/pagination — and the role module (RBAC)

### Takeaway
Separate platform roles from per-shop (tenant) roles, back roles with a permission matrix, log every admin action immutably, require step-up confirmation for destructive actions, and avoid or tightly constrain impersonation.

### Cited Findings
- Multi-tenant roles must be tenant-scoped: the same person can be Admin in one workspace and Member in another; a global-only role model is "the most common early architectural mistake". Risks: role explosion, stale tokens, audit difficulty. — [Clerk RBAC for B2B SaaS Part 2](https://clerk.com/articles/role-based-access-control-rbac-for-b2b-saas-2)
- Auth0 two-tier model: tenant (global) roles apply across all Organizations; Organization roles scoped to one org; token permissions combine both; without org context only global roles apply. — [Auth0 Organization Roles](https://auth0.com/docs/manage-users/organizations/organization-roles)
- Clerk: one identity, many org memberships; default org:admin and org:member plus custom roles; active org is a session property. — [Clerk multi-tenant article](https://clerk.com/articles/multi-tenant-b2b-auth-clerk-or-auth0); [Clerk RBAC](https://clerk.com/articles/role-based-access-control-rbac-for-b2b-saas)
- Auth0 deprecated its impersonation feature for security reasons (not available to new tenants, not on roadmap); staff recommend alternatives because impersonation is "too difficult to do securely". (Community forum, not official docs.) — [Auth0 community: alternatives to impersonation](https://community.auth0.com/t/recommended-alternatives-to-impersonation/101118); [Auth0 community: user impersonation](https://community.auth0.com/t/user-impersonation/38744)

### Inferences — RBAC design for this app
- Tables: `Permissions(code, description)` e.g. users.view, users.edit, users.suspend, users.delete, users.reset_password, users.view_pii, roles.manage, shops.manage, impersonate, billing.view, audit.view; `Roles(id, name, scope: Platform|Shop, is_system)`; `RolePermissions(role_id, permission_code)`; `UserPlatformRoles(user_id, role_id)`; `ShopMemberships(user_id, shop_id, role_id, status)`. Customers can be a membership with role Customer per shop, or a global "Customer" identity linked to shops.
- Platform roles: Super Admin (everything incl. roles.manage, delete, impersonate); Support (view, reset link, suspend/unsuspend, no delete, PII masked by default); Field Agent (onboard shops, view own assigned shops only); optionally Finance/Billing read-only.
- Shop roles: Owner (manage shop staff, billing, delete shop), Staff/Cashier (billing, stock; no staff management), Customer (own orders/khata only).
- Permission matrix UI: grid of roles x permissions with checkboxes; system roles locked; custom roles editable by super admin only.
- Guardrails: nobody can grant a permission they don't hold; can't edit/demote own role; must always be >=1 super admin and >=1 owner per active shop; role changes revoke sessions; enforce checks server-side (policy-based authorization in ASP.NET), never only in UI.
- Audit log: append-only table (actor, actor role, action, target user/shop, before/after diff with PII redacted, reason, IP, user-agent, timestamp); viewable by super admin; retained per policy; include PII-reveal events.
- Confirmations: type-to-confirm (e.g. phone or "DELETE") for delete; reason required for suspend/delete/role change; optional step-up re-auth (OTP) for super-admin destructive actions; undo window for soft delete.
- Impersonation: if built, prefer read-only "view as" with explicit user consent or ticket reference, time-boxed, visible banner, all actions tagged with real admin id, blocked for super-admin targets and for payments/password changes. Otherwise skip it.
- Search/pagination: server-side search by name/phone/email/shop/GSTIN, filters (role, status, shop, created range, last-login range), cursor or page-based pagination (25-50 rows), sorting by created/last sign-in; rate-limit and audit bulk exports.

### Gaps
- Stripe dashboard team-role presentation and Supabase/Firebase user-table UI not verified from docs in this session.
- No source found on Indian regulatory requirements specific to admin audit-log retention (CERT-In 2022 directions require 180-day log retention for ICT systems — not verified here).
