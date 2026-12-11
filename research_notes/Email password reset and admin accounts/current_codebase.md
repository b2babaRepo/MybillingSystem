# Current codebase: accounts, sign-in, passwords, roles (Grocery Khata)

Paths are relative to `backend/src/GroceryKhata.Api/` unless they start with `frontend/` or `deploy/`. Read-only survey; no secrets copied.

## How users are stored, and is there an email field?

### Takeaway
There is one `User` table for everyone, keyed by a unique phone number. An optional `Email` column exists but is only a profile field: it is not verified, not unique and not used for sign-in. Roles live in separate tables (`Membership`, `PlatformAdmin`, `FieldAgent`).

### Cited Findings
- `User` (table `users`) has Phone (E.164, unique, used for sign-in), PasswordHash (nullable), FullName, Email (nullable, max 160), Address/City/Pincode, Gstin, PreferredLanguage, IsActive, FailedSignInCount, LockoutEndsAt, LockoutCount, LastLockedAt, AiConsentAt, PhoneVerifiedAt, OrderWhatsApp — [Identity/IdentityEntities.cs:6-68](Identity/IdentityEntities.cs); table mapping at [Persistence/AppDbContext.Accounts.cs:114-118](Persistence/AppDbContext.Accounts.cs)
- The User entity's doc comment says it is "not tenant-owned" (it is not under shop row-level security) — [Identity/IdentityEntities.cs:5](Identity/IdentityEntities.cs)
- The only email check is in the profile update: it must contain '@', no spaces, at most 160 characters. Nothing checks uniqueness or verifies ownership — [Identity/Profile.cs:113-135](Identity/Profile.cs); returned in ProfileDto [Identity/Profile.cs:7,84](Identity/Profile.cs)
- Passwords use ASP.NET Core Identity `PasswordHasher<User>` (PBKDF2), registered as a singleton — [Identity/AuthSetup.cs:28](Identity/AuthSetup.cs). PasswordHash can be null for accounts made by OTP only or by agent-registered shops — [Agents/ShopRegistrations.cs:392-398](Agents/ShopRegistrations.cs)
- `Membership` links a user to a shop: (UserId, ShopId) is unique, with Role (enum `ShopRole` Owner/Staff/Accountant), IsActive, CommissionPercent, PinHash (staff counter PIN, 4-6 digits), IsSupervisor, and Blocked (string[] of staff limits) — [Identity/IdentityEntities.cs:70-104](Identity/IdentityEntities.cs)
- `PlatformAdmin` has UserId, Role (`AdminRole`) and AddedByUserId — [Shops/PlatformEndpoints.cs:13-21](Shops/PlatformEndpoints.cs)
- `FieldAgent` has UserId, Code ("GKA-0042"), FullName, Address, Market and Status (`FieldAgentStatus`: Applied/…/Rejected/Blocked) with StatusReason — [Agents/FieldAgents.cs:18-64](Agents/FieldAgents.cs)
- Customers (shopping-app buyers) are plain `User` rows with no membership. Their shop-side customer records are a separate, tenant-owned table — inferred from the User comment on Gstin [Identity/IdentityEntities.cs:27-29](Identity/IdentityEntities.cs)

### Inferences
- One person can be a customer, an owner of several shops, staff somewhere else, an agent and a platform admin all at once. An "accounts list" therefore has to be one row per User, with that user's roles collected from several tables.
- Before email can be used for password reset, it needs a uniqueness rule (or a "verified email" flag plus a unique index on lower(email) where verified), and EmailVerifiedAt.

### Gaps
- I did not check whether an existing DB index on email exists (none was seen in the Accounts mapping excerpt).

## Auth endpoints, tokens and revocation

### Takeaway
Users sign in with phone and password, or with an SMS OTP. Password reset already exists, but it runs by SMS OTP to the phone. Refresh tokens are stored as hashes and rotated on each use, and reuse detection revokes them all. Nothing is email-based.

### Cited Findings
- Endpoints under `/api/v1/auth`: sign-up, register, sign-in, refresh, sign-out, select-shop and me. All are rate-limited per IP — [Identity/AuthEndpoints.cs:17-23](Identity/AuthEndpoints.cs)
- OTP endpoints `/api/v1/auth/otp/send`, `/verify` and `/reset-password`, with a separate per-hour send limit — [Identity/Otp.cs:163-169](Identity/Otp.cs)
- reset-password checks the SMS code, revokes all of the user's active refresh tokens, signs them in, then sets the new hashed password (min length = SignUpRequest.MinPasswordLength, max 128) — [Identity/Otp.cs:281-312](Identity/Otp.cs)
- Change password while signed in: `PUT /api/v1/profile/password` checks the current password when one exists — [Identity/Profile.cs:29,41-77](Identity/Profile.cs)
- Phone-number change needs the old-number code or the password — [Identity/PhoneChange.cs:26-27,61-90](Identity/PhoneChange.cs)
- RefreshToken has TokenHash, ExpiresAt, RevokedAt, ReplacedById, MembershipId and PinOnly. Its comment says it is rotated on every use and that reusing a revoked token revokes them all — [Identity/IdentityEntities.cs:105-127](Identity/IdentityEntities.cs); RevokeAllAsync at [Identity/AuthService.cs:161,206,434](Identity/AuthService.cs)
- Sign-in, refresh and select-shop refuse a user whose IsActive is false — [Identity/AuthService.cs:105,147,174,216](Identity/AuthService.cs)
- Access JWT claims: subject (user id); shop_id, membership_id and role when a shop is selected; pin_only; and a platform_admin flag — [Identity/Tokens.cs (claim building ~145-160)](Identity/Tokens.cs)
- Lockout doubles each time, with a timing-safe dummy hash check for unknown users — [Identity/IdentityEntities.cs:38-51](Identity/IdentityEntities.cs), [Identity/AuthService.cs:24-25,107](Identity/AuthService.cs)

### Inferences
- An email reset can follow the OTP reset flow: single-use hashed token, revoke all refresh tokens, then set the hash. The OtpCode table and its pattern (hash of phone:code, UsedAt) are a template — [Identity/Otp.cs:316](Identity/Otp.cs)
- Accounts with no password (OTP-only, or agent-registered shops) would also gain a password through email reset. Decide whether that is wanted.

### Gaps
- I did not read the sign-up flow fully, so it is unknown whether sign-up collects an email.

## Email / SMS / WhatsApp sending

### Takeaway
SMS is wired through MSG91, with a dev logger sender. WhatsApp is used for orders. No email sender exists: no SMTP, SendGrid or Resend, in code or in deploy config.

### Cited Findings
- `ISmsSender` with `Msg91SmsSender` (HttpClient, 15 s timeout) and `DevSmsSender` (logs codes in Development/Testing). Production without MSG91 settings registers no sender, and OTP send then returns 503 — [Identity/Otp.cs:69,110,125,150-159](Identity/Otp.cs)
- MSG91 env keys appear in [deploy/env.example:26-30](../../deploy/env.example), [deploy/production/grocery-khata/.env.example:32-36](../../deploy/production/grocery-khata/.env.example) and [deploy/grocery-khata.service:16](../../deploy/grocery-khata.service)
- The only "mail" hits in deploy/ are an ACME/Caddy contact email (`MAIL` var in [deploy/production/proxy/Caddyfile:1-3](../../deploy/production/proxy/Caddyfile), [deploy/setup-server.sh:10-12,117](../../deploy/setup-server.sh)). That is not an outbound mail service.
- A grep for Smtp, SendGrid, Resend and EmailSender across the backend found no matches — search over `backend/src` (this survey)

### Inferences
- Email reset needs a new `IEmailSender` (provider such as SMTP, Resend, SES or SendGrid), env config, an SPF/DKIM setup on the domain, and a dev logging sender that mirrors DevSmsSender.

### Gaps
- MSG91 settings in appsettings.Development.json were deliberately not inspected.

## Role concepts and authorization policies (added scope)

### Takeaway
There are three separate role systems: shop roles (Owner/Staff/Accountant plus per-staff "Blocked" limits, supervisor and PIN), platform admin roles (Super/Approver/Support/Billing/AgentManager), and field agents (a status, not a role). Customers have no role. Policies are hard-coded in AuthSetup. Each platform policy is a fixed list of AdminRoles, checked live against the DB.

### Cited Findings
- `ShopRole` enum: Owner, Staff, and Accountant ("sees what the owner sees… changes nothing") — [Identity/IdentityEntities.cs:96-104](Identity/IdentityEntities.cs)
- Staff limits are string constants: udhaar, reports, purchases, items, expenses, among others. Owners set them via SetLimits, and `/api/v1/shop/my-limits` returns them — [Identity/StaffLimits.cs:9-24](Identity/StaffLimits.cs), [Shops/StaffEndpoints.cs:11-14,43,115-118](Shops/StaffEndpoints.cs)
- `AdminRole` enum: Super (everything, including managing admins), Approver (approve/block shops), Support (notes, unlocking), Billing (plans, payments, offers, refunds), AgentManager (field agents) — [Shops/PlatformEndpoints.cs:24-42](Shops/PlatformEndpoints.cs)
- Fallback/default policy: an authenticated user and not a PIN-only session. The policies are AnySession, ShopMember (needs shop_id and membership_id claims), and ShopOwner (Owner, or Accountant on read methods only) — [Identity/AuthSetup.cs:52-72](Identity/AuthSetup.cs)
- Platform policies and their roles: PlatformAdmin (any role), PlatformApprover (Super/Approver), PlatformSupport (Super/Support), PlatformBilling (Super/Billing), PlatformOpenShop (Super/Approver/Billing), PlatformAgentMoney (Super/AgentManager/Billing), PlatformShopReview (Super/Approver/AgentManager), PlatformAgents (Super/AgentManager), PlatformSuper (Super) — [Identity/AuthSetup.cs:73-98](Identity/AuthSetup.cs); names in [Identity/Tokens.cs:32-57](Identity/Tokens.cs)
- PlatformAdminHandler re-reads platform_admins on every request, so a role change or removal takes effect at once. It refuses PIN sessions — [Shops/PlatformEndpoints.cs:44-60](Shops/PlatformEndpoints.cs)
- Some role checks also happen inline. Example: a non-Super admin's comp months are capped — [Billing/BillingEndpoints.cs:319](Billing/BillingEndpoints.cs), [Billing/SubscriptionWatch.cs:204](Billing/SubscriptionWatch.cs)
- Platform admins are seeded from config at start-up (`PlatformAdminSeeder`, `PlatformOptions`). Becoming an admin needs PhoneVerifiedAt — [Identity/AuthSetup.cs:31-33](Identity/AuthSetup.cs), [Identity/IdentityEntities.cs:57-61](Identity/IdentityEntities.cs)
- The frontend gates nav sections by role. Example: the 'admins' section shows only for super — [frontend/src/screens/PlatformScreen.tsx:51,141](../../frontend/src/screens/PlatformScreen.tsx)

### Inferences
- A configurable "role module" (custom roles with permission sets) would mean replacing the fixed `AdminRole[]` lists in policies with permission claims or a permission lookup in PlatformAdminHandler. The live DB check is already there, so the change is contained. The shop side already has a permission-deny list (Blocked), which is a model for platform permissions.
- Today one admin has one role (a single Role column), so multiple roles per admin would need a schema change.

### Gaps
- I did not read every endpoint's inline role checks.

## What the platform admin panel can do with shops and users today

### Takeaway
Admins can list and see shops, open shops, add people to a shop, activate or deactivate a membership, approve/block/unblock shops, write support notes, unlock a locked-out user, and manage platform admins (Super only). They cannot list all accounts, edit a user's name, phone or email, deactivate a User globally, reset a password, or delete a user.

### Cited Findings
- Routes: GET activity, overview, shops, shops/{id}, photo; POST shops; POST shops/{id}/people; POST shops/{id}/people/{membershipId}/active; approve/block/unblock; PUT note; POST users/{userId}/unlock; GET/POST/PUT/DELETE admins — [Shops/PlatformEndpoints.cs:121-142](Shops/PlatformEndpoints.cs)
- Frontend sections: shops, plans, markets, items, menu, agents, referrals, ai, admins. The unlock button appears for locked-out people when the admin can support. The admins section is ManageAdmins plus ActivityPanel — [frontend/src/screens/PlatformScreen.tsx:51,141,293,391,516-529](../../frontend/src/screens/PlatformScreen.tsx)
- AdminDto has UserId, Name, Phone, Role, AddedAt, AddedBy — [Shops/PlatformEndpoints.cs:76](Shops/PlatformEndpoints.cs)
- Agents: AgentManager can approve, reject and block agents — [Agents/FieldAgents.cs:152-153,215-247](Agents/FieldAgents.cs). Adding an agent creates a user with a temporary password — [Agents/FieldAgents.cs:247](Agents/FieldAgents.cs)

### Inferences
- There is no endpoint that lists `users`, and no endpoint that sets `User.IsActive`, even though sign-in already honours it. A "deactivate account" action is therefore cheap: set IsActive = false and revoke refresh tokens.

## Audit and deletion

### Takeaway
There are two audit logs. PlatformActivity records every successful platform POST/PUT/DELETE and is never edited. AuditEntry is a per-shop, RLS-scoped log of updates and deletes. Deletion is mostly soft (IsActive flags). Customers can delete their own account.

### Cited Findings
- PlatformActivity (AdminUserId, Action "METHOD route", ShopId, Detail JSON), written by an endpoint filter on the platform group — [Shops/PlatformActivity.cs:9-45](Shops/PlatformActivity.cs); listed at [Shops/PlatformEndpoints.cs:121](Shops/PlatformEndpoints.cs)
- AuditEntry is ITenantOwned (ShopId, UserId, Table, RecordId, Action update/delete, Changes JSON), written by AuditInterceptor — [Persistence/Audit.cs:18-40](Persistence/Audit.cs)
- RLS is enabled per tenant table through a migration helper, plus EF query filters on ShopId — [Persistence/MigrationExtensions.cs:16](Persistence/MigrationExtensions.cs), [Persistence/AppDbContext.cs:386-390](Persistence/AppDbContext.cs)
- Customer self-delete: `POST /me/delete-account` — [Planner/CustomerExtras.cs:46](Planner/CustomerExtras.cs)
- No `db.Users.Remove` or hard delete of users was found (grep).

### Inferences
- The AuditEntry Detail JSON may include request bodies. A new admin edit/reset endpoint must make sure passwords and reset tokens never land in PlatformActivity.Detail.
- Hard-deleting a User would orphan rows across RLS-protected shop tables (AuditEntry.UserId, bills by user, memberships). Soft deactivate or anonymise (as customer self-delete likely does) is safer.

### Gaps
- I did not read the body of the customer DeleteAsync, so whether it anonymises or deletes is unconfirmed.
- I did not check whether PlatformActivity redacts sensitive fields.

## Gaps and risks for the planned features (summary)
- Email is unverified and non-unique ([Identity/Profile.cs:113-135](Identity/Profile.cs)), so an email reset needs verification first. Otherwise anyone could put a victim's email on their own account, or reset would send to an unproven address.
- There is no email sender, so a provider, config and dev stub are needed.
- Admin "reset password" should send a reset link or code, not set a password, and must revoke tokens (pattern at [Identity/Otp.cs:300](Identity/Otp.cs)).
- A list of every account needs a new `GET /platform/users` endpoint that joins User with Membership, PlatformAdmin and FieldAgent. User is not under RLS, but reading memberships across shops must bypass the tenant filter (as the platform shops endpoints already do).
- Editing a phone number affects sign-in identity, so it must keep the unique constraint and should probably clear PhoneVerifiedAt.
- Policy: who may do what. A Support admin can already unlock. Edit, deactivate and remove probably need Super or a new permission. A Super must not be able to remove the last Super.
