# Current app audit: platform admin controls (code audit, 2026-11-29)

Paths are relative to `backend/src/GroceryKhata.Api/` unless they start with `frontend/` or `reports/`. Sources are file:line in the repo at commit 3b9e152 plus the uncommitted working tree.

## 1. Inventory of admin actions

### Takeaway
There are about 50 platform endpoints across 7 route groups. Every successful POST/PUT/DELETE in those groups is written to the platform activity log automatically. Only 5 shop actions (approve, block, unblock, trades, viewing shop detail) also write to the shop's own audit log. A reason is required only for blocking a shop and rejecting or blocking a field agent. Account suspension takes a reason, but it goes only to the server logs. The only action a shop is actively told about is a block, and only when it next signs in.

### Cited Findings
Authorization model:
- Permissions: 10 codes: shops.approve, shops.open, shops.review, support, billing, agents.manage, agents.money, catalogue, accounts.remove, admins.manage — [Shops/PlatformRoles.cs:12-26](Shops/PlatformRoles.cs)
- Built-in roles: Super=all; Approver=approve/open/review/catalogue; Support=support; Billing=billing/open/agents.money/catalogue; AgentManager=agents.manage/agents.money/review/catalogue; Custom roles may get any permission except admins.manage — [Shops/PlatformRoles.cs:28-41](Shops/PlatformRoles.cs)
- Policies map 1:1 to permissions; `PlatformAdminHandler` requires the `platform_admin=true` JWT claim, then re-reads permissions from the DB on every request (so revocation is immediate). It refuses PIN-only sessions — [Identity/AuthSetup.cs:72-101](Identity/AuthSetup.cs); [Shops/PlatformEndpoints.cs:59-80](Shops/PlatformEndpoints.cs); [Shops/PlatformRoles.cs:44-58](Shops/PlatformRoles.cs)
- The frontend mirrors these permissions only to hide buttons (`usePlatformCan` reads `/v1/platform/me`); enforcement is server-side — [frontend/src/lib/platformAccess.ts:1-27](frontend/src/lib/platformAccess.ts)

Action table (L = written to PlatformActivity; S = also written to the shop's AuditEntry; R = reason required; T = shop told):

| Endpoint | Permission | L | S | R | T |
|---|---|---|---|---|---|
| GET /platform/activity | admins.manage | n/a (GET) | – | – | – | 
| GET /overview, /shops, /shops/{id}/photo | any admin | no (GETs not logged) | – | – | – |
| GET /shops/{id} (detail incl. owner phone, people, customer counts, balance check) | any admin | no | yes, "view" ([PlatformEndpoints.cs:451-453](Shops/PlatformEndpoints.cs)) | no | only via audit row |
| POST /shops (open shop for owner) | shops.open | yes | no | no | no |
| POST /shops/{id}/people; POST .../people/{m}/active | shops.open | yes | staff change goes through the AuditInterceptor only if a tenant is set (not set here, see Gaps) | no | no |
| POST /shops/{id}/approve | shops.approve | yes | yes | no | indirectly (shop works) |
| POST /shops/{id}/block | shops.approve | yes | yes (reason) | yes, 3-300 chars ([PlatformEndpoints.cs:474-488](Shops/PlatformEndpoints.cs)) | yes, reason shown at sign-in ([Identity/AuthService.cs:397-399](Identity/AuthService.cs)) |
| POST /shops/{id}/unblock | shops.approve | yes | yes | no | no |
| PUT /shops/{id}/note (internal admin note, 2000 chars) | support | yes | no | – | no (internal) ([PlatformEndpoints.cs:514-515](Shops/PlatformEndpoints.cs)) |
| PUT /shops/{id}/trades (assign trades, close owner request) | shops.approve | yes | yes | no | only through the changed screens; request is cleared ([PlatformEndpoints.cs:499-511](Shops/PlatformEndpoints.cs)) |
| POST /users/{id}/unlock | support | yes | no | no | no ([PlatformEndpoints.cs:518-530](Shops/PlatformEndpoints.cs)) |
| GET/POST/PUT/DELETE /admins | admins.manage | yes (mutations) | – | no | – ([PlatformEndpoints.cs:152-155](Shops/PlatformEndpoints.cs)) |
| GET/POST/PUT/DELETE /platform/roles | admins.manage | yes | – | no | – ([Shops/PlatformRoles.cs:83-87](Shops/PlatformRoles.cs)) |
| GET /platform/users, /users/{id} (name, phone, email, sessions) | any admin | no | – | – | – ([Shops/PlatformUsers.cs:37-39](Shops/PlatformUsers.cs)) |
| PUT /users/{id} (edit name/email/language; email change clears verification) | support | yes | no | no | no ([PlatformUsers.cs:40,106-118](Shops/PlatformUsers.cs)) |
| POST /users/{id}/suspend | support | yes | no | body takes a reason (`AccountReason`), not enforced as required, written only to ILogger | no ([PlatformUsers.cs:128-142](Shops/PlatformUsers.cs)) |
| POST /users/{id}/activate, /sign-out (revokes refresh tokens) | support | yes | no | no | no ([PlatformUsers.cs:41-43,222-223](Shops/PlatformUsers.cs)) |
| POST /users/{id}/send-reset (code to the verified email only) | support | yes | no | no | user gets the email ([PlatformUsers.cs:157-170](Shops/PlatformUsers.cs)) |
| DELETE /users/{id} (anonymise: name, phone, email, address, GSTIN, password wiped; bills kept) | accounts.remove | yes | no | no | no ([PlatformUsers.cs:175-204](Shops/PlatformUsers.cs)) |
| GET /billing, /offers | billing | no | – | – | – |
| GET /shops/{id}/billing, /plans | any admin | no | – | – | – ([Billing/BillingEndpoints.cs:97,106](Billing/BillingEndpoints.cs)) |
| POST /shops/{id}/payments, /claims/{id}/confirm and /reject, /payments/{id}/refund, plans add/update/active, /shops/{id}/plan, offers add/active | billing | yes | no | not checked | not checked in this audit ([BillingEndpoints.cs:98-113](Billing/BillingEndpoints.cs)) |
| POST/DELETE /shops/{id}/complimentary, POST /shops/{id}/hold and /release | shops.approve | yes | no | – | – ([BillingEndpoints.cs:102-105](Billing/BillingEndpoints.cs)) |
| GET /platform/agent-performance | agents.money | – | – | – | – |
| POST /agent-performance/{agentId}/payouts | billing | yes | – | – | – ([Agents/AgentPerformance.cs:83-86](Agents/AgentPerformance.cs)) |
| /platform/agents list/add/approve/reject/block/unblock/market | agents.manage | yes | – | reject and block take `AgentReasonRequest` | – ([Agents/FieldAgents.cs:148-155](Agents/FieldAgents.cs)) |
| /platform/registrations list/photos/approve/reject | shops.review | yes (mutations) | – | not checked | – ([Agents/ShopRegistrations.cs:174-178](Agents/ShopRegistrations.cs)) |
| POST /registrations/{id}/confirm-payment | billing | yes | – | – | – ([ShopRegistrations.cs:179](Agents/ShopRegistrations.cs)) |
| PUT/DELETE /platform/menu/{trade}/{key} (+ /picture, up to 5.6 MB) | shops.open (the `catalogue` permission is NOT used) | yes | – | – | affects every shop of that trade ([Catalogue/MenuNodes.cs:73-78](Catalogue/MenuNodes.cs)) |

### Inferences
- The `catalogue` permission is defined and granted to roles, but no endpoint checks it (grep found no `Permissions.Catalogue` or policy using it). Menu editing needs `shops.open` instead, so the roles grid is misleading for that permission.
- The agent-performance and registrations groups have no group-level `PlatformAdmin` requirement. Every endpoint in them carries its own platform policy, so they are safe today, but a new endpoint added to those groups would get only the default "signed-in" policy ([Identity/AuthSetup.cs:58](Identity/AuthSetup.cs)).

### Gaps
- I did not inspect the handler bodies for the billing, registration and agent actions, so I have not checked whether they require reasons, notify shops or enforce limits (for example refund caps).

## 2. What is logged where; visibility; immutability; retention

### Takeaway
There are two logs. The platform-wide `PlatformActivity` log records successful mutations, and only super admins can read it. The shop-scoped `AuditEntry` log receives "platform_admin" rows for view, approve, block, unblock and trades. Shops cannot see admin access in the UI today: the `/api/v1/audit` endpoint exists, but no frontend calls it. Both logs are append-only only by convention. Nothing enforces that, and there is no retention policy.

### Cited Findings
- `RecordsActivity` endpoint filter: after the handler runs, it skips GETs and responses with status >= 300. It stores the admin id, "METHOD /route", the shop id (when the route has `/shops/{id`), the route values and the `*Request` body as JSON — [Shops/PlatformActivity.cs:33-82](Shops/PlatformActivity.cs)
- Redaction removes only the keys aadhaar, password, pin and tempPassword. Phones, emails, names and amounts are stored in clear — [Shops/PlatformActivity.cs:84-104](Shops/PlatformActivity.cs)
- Reading the log: super admins only, newest 200, filter by shop or admin, with no paging or date range — [PlatformActivity.cs:113-124](Shops/PlatformActivity.cs); [PlatformEndpoints.cs:133-134](Shops/PlatformEndpoints.cs)
- The class comment says the log is "Never edited or deleted". No endpoint edits or deletes it, but no DB trigger or permission revoke enforces this. The migrations contain triggers only on products — [PlatformActivity.cs:9-13](Shops/PlatformActivity.cs); Persistence/Migrations (grep for TRIGGER/REVOKE)
- The log row is saved in a separate `SaveChangesAsync` after the action has already committed. If the log write fails, the action stays done and is unlogged (it is not atomic) — [PlatformActivity.cs:37,72-79](Shops/PlatformActivity.cs)
- Shop audit entries from admins use `Table="platform_admin"`, `Action` = view/approve/block/unblock/trades, and `Changes={"reason":...}` (the reason is filled only for block) — [PlatformEndpoints.cs:533-553](Shops/PlatformEndpoints.cs)
- Shop detail view: "every look at a shop leaves a row in that shop's own audit log" — [PlatformEndpoints.cs:451-453](Shops/PlatformEndpoints.cs)
- The `AuditInterceptor` writes only when a tenant shop is set (`tenant.ShopId == Guid.Empty` → return). Platform handlers run without a tenant, so admin edits to shops, staff and so on through the main DbContext are not captured by it — [Persistence/Audit.cs:80-84](Persistence/Audit.cs)
- The shop audit API is owner-only (accountant read-only), newest 200 — [Persistence/Audit.cs:117,121-138](Persistence/Audit.cs). No frontend code calls `/v1/audit` or mentions `platform_admin` (grep on frontend/src returned nothing)
- Server `ILogger` lines also record approve, block, unblock, unlock, suspend (with reason) and remove — [PlatformEndpoints.cs:470,486,495,528](Shops/PlatformEndpoints.cs); [PlatformUsers.cs:142](Shops/PlatformUsers.cs)

### Inferences
- These reads are not logged anywhere: the users list and user detail (PII), the shops list, shop billing, registration photos and the platform activity log itself. Shop detail is the only read that is logged.
- Admins can change a shop's people, note, plan, payments, complimentary access and holds without any trace in that shop's own log.
- Retention: no purge job and no policy were found, so both tables grow without limit. GST record-keeping (72 months) is cited in the earlier report ([reports/Email password reset and admin accounts.md:29](reports/Email%20password%20reset%20and%20admin%20accounts.md)).

### Gaps
- I did not verify whether the DB role used by the app could delete these rows (Postgres grants and RLS policies on `platform_activities` were not inspected).

## 3. Admin authentication and checks on super admins

### Takeaway
Admins sign in the same way as everyone else: phone OTP or password, with no MFA and no step-up. The access token lasts 30 minutes and the refresh token 90 days. There is no impersonation. There is no two-person approval. Super admins act alone, with only a "last super" guard and a "can't change own role" guard. PII is never masked for admins.

### Cited Findings
- JWT HS256. Access token 30 min, refresh token 90 days (config and defaults) — [Identity/Tokens.cs:96,105,146](Identity/Tokens.cs); [appsettings.json:17,20](appsettings.json); [Identity/AuthService.cs:427](Identity/AuthService.cs)
- No TOTP/MFA/2FA/impersonation code in the backend. The frontend matches for "two factor"-like terms only in AuthScreen and PayPage (grep), and the backend has no MFA enforcement for admins
- Admins can also be seeded from the `Platform:AdminPhones` config at start-up — [PlatformEndpoints.cs:568-601](Shops/PlatformEndpoints.cs)
- Adding an admin requires an active user whose phone is verified (the check is skipped in Development) — [PlatformEndpoints.cs:273-287](Shops/PlatformEndpoints.cs)
- Guards: a super admin can't change their own role ([PlatformEndpoints.cs:321-323](Shops/PlatformEndpoints.cs)); the last super admin can't be demoted or removed ([PlatformEndpoints.cs:326-370](Shops/PlatformEndpoints.cs)); account actions can't target yourself or another admin ([PlatformUsers.cs:209-218](Shops/PlatformUsers.cs))
- Admin lists return full phone numbers (AdminDto, PlatformPerson, AccountRow, PlatformShopRow.OwnerPhone) — [PlatformEndpoints.cs:83,95,97](Shops/PlatformEndpoints.cs); [PlatformUsers.cs:15,248](Shops/PlatformUsers.cs)
- The earlier plan recommended masked PII with logged reveal, a required reason, type-to-confirm for destructive actions, no impersonation, and "no one can grant a permission they do not hold" — [reports/Email password reset and admin accounts.md:25,37,39](reports/Email%20password%20reset%20and%20admin%20accounts.md)

### Inferences
- A single super admin can create a custom role, grant it, refund payments, give complimentary plans, anonymise accounts and read the only admin log, all alone. The log records this, but only other super admins can read it, and nothing prevents a DB-level purge.
- With 90-day refresh tokens and no MFA, a stolen admin phone or session is high-impact. Re-reading permissions on every request at least means demotion takes effect at once.

### Gaps
- I did not check whether removing an admin or changing their role revokes that admin's refresh tokens. The earlier plan asked for this, and I saw no revoke call in the admin-change code I read.

## 4. What the shop owner sees from the platform

### Takeaway
The owner sees very little: a blocked-shop reason at sign-in, a trade-change request that they file themselves and that is silently cleared when an admin acts, and their subscription status. There are no platform notices, no support ticket channel and no in-app admin-access history.

### Cited Findings
- At sign-in, a blocked-shop list with the reason is returned for active members of inactive shops — [Identity/AuthService.cs:397-399](Identity/AuthService.cs)
- Owners request trades (`RequestedTypes`) in settings. They can withdraw the request, and an admin's trade assignment clears it — [Shops/ShopSettingsEndpoints.cs:15,43,59,78](Shops/ShopSettingsEndpoints.cs); [PlatformEndpoints.cs:509](Shops/PlatformEndpoints.cs)
- An owner closing their own shop sets `BlockedReason="Closed by its owner."` — [Shops/ShopDataEndpoints.cs:108](Shops/ShopDataEndpoints.cs)
- Subscription view, quote, payment claim and plan choice are shop-side — [Billing/BillingEndpoints.cs:89-93](Billing/BillingEndpoints.cs)
- `AdminNote` is internal and never sent to shop endpoints (it appears only in platform DTOs) — [Shops/Shop.cs:175](Shops/Shop.cs); [PlatformEndpoints.cs:100](Shops/PlatformEndpoints.cs)

### Gaps
- There is no notice/announcement entity and no support-ticket entity (grep for "notice" found only unrelated girvi/ledger uses).

## 5. Concrete gaps and risks (summary)

### Takeaway
The foundations are good: permission-based roles checked live, a log written automatically for every mutation, and a logged shop view. Accountability stops at "it is recorded, and a super admin can read it".

### Inferences (each grounded in the findings above)
1. There is no MFA or step-up for admins; refresh tokens last 90 days.
2. There is no reason field except on block and agent reject/block. The suspend reason goes only to the server logs and is never persisted.
3. Read access to PII is unlogged, except for shop detail. The users list and user detail show full phone and email numbers, with no masking.
4. Shops can't see admin access. The backend has rows for 5 actions, but there is no UI for them, and most admin changes to a shop (people, billing, holds, comp, plan) never reach the shop log.
5. Logs are mutable at the DB level, are not atomic with the action, have no hash chain, have no retention or export policy, and are capped at 200 rows in the UI.
6. Super admins have unchecked power. There is no two-person approval for refunds, comp grants, account removal, admin or role changes, or bulk-impact menu edits.
7. There is no impersonation. This is good, and it is consistent with the earlier plan.
8. The `catalogue` permission is unused; menu edits are gated by `shops.open`.
9. Shops are not notified of unblock, trade changes, plan or billing actions, payment confirmation or rejection, or account suspension, at least in the code I checked.
10. Two groups (agent-performance, registrations) lack a group-level admin policy, so a future endpoint added to them would be exposed by default.
11. The admin-presence check relies on a JWT `platform_admin` claim plus a DB row. A newly added admin needs a fresh token. A removed admin is refused at once because of the DB check.
