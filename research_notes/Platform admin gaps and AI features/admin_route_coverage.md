# Platform admin route coverage: accountability audit of the current working tree (2026-11-29)

This is a code audit of the working tree: commit 3b9e152 plus the large uncommitted "steps 1–7" changes. It reads the code only. Nothing was built, run or tested, and no live server was contacted. Sources are given as file:line. Paths are relative to `backend/src/GroceryKhata.Api/` unless they start with `frontend/`, `deploy/` or `backend/tests/`. No secret values are copied here.

**File abbreviations used in the matrix:**
- PE = [Shops/PlatformEndpoints.cs](backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs)
- PA = [Shops/PlatformActivity.cs](backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs)
- PU = [Shops/PlatformUsers.cs](backend/src/GroceryKhata.Api/Shops/PlatformUsers.cs)
- PR = [Shops/PlatformRoles.cs](backend/src/GroceryKhata.Api/Shops/PlatformRoles.cs)
- MK = [Shops/Markets.cs](backend/src/GroceryKhata.Api/Shops/Markets.cs)
- SA = [Shops/SupportAccess.cs](backend/src/GroceryKhata.Api/Shops/SupportAccess.cs)
- SN = [Shops/ShopNotices.cs](backend/src/GroceryKhata.Api/Shops/ShopNotices.cs)
- TS = [Identity/AdminTwoStep.cs](backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)
- BE = [Billing/BillingEndpoints.cs](backend/src/GroceryKhata.Api/Billing/BillingEndpoints.cs)
- SW = [Billing/SubscriptionWatch.cs](backend/src/GroceryKhata.Api/Billing/SubscriptionWatch.cs)
- FA = [Agents/FieldAgents.cs](backend/src/GroceryKhata.Api/Agents/FieldAgents.cs)
- SR = [Agents/ShopRegistrations.cs](backend/src/GroceryKhata.Api/Agents/ShopRegistrations.cs)
- AP = [Agents/AgentPerformance.cs](backend/src/GroceryKhata.Api/Agents/AgentPerformance.cs)
- MN = [Catalogue/MenuNodes.cs](backend/src/GroceryKhata.Api/Catalogue/MenuNodes.cs)
- MI = [Catalogue/MasterItems.cs](backend/src/GroceryKhata.Api/Catalogue/MasterItems.cs)
- MP = [Catalogue/MasterPhotos.cs](backend/src/GroceryKhata.Api/Catalogue/MasterPhotos.cs)

## 1. What changed since the earlier audit, and what is still open

### Takeaway
Steps 1–7 closed most of the "recorded but nobody can see it" gap:
- Admin powers now need an authenticator code on each sign-in.
- Every admin change in a RecordsActivity group needs a reason and is logged before it runs.
- The log is insert-only and hash-chained.
- Shop owners see every logged row that carries their shop id, as an access page, notices and emails.
- Phones and emails are masked on the users, shops and people screens, and a reveal is logged and limited.
- Support can open a read-only view only while the owner allows it.

What is still open:
- Two-person approval, alerts, break-glass and the step-10 clean-ups are not built.
- Several data-heavy GET routes are unlogged and return unmasked PII: admins, agents, agent performance, registrations, the activity log itself.
- Several changes that affect a shop never get a shop id, so the owner never sees them.
- The code check has no attempt limit.
- The log can still be rewritten by anyone with the database owner's rights.

### Cited Findings
| Earlier finding ([current_app_audit.md](research_notes/Accountable%20platform%20admin%20controls/current_app_audit.md)) | What the working tree does now | Still open |
|---|---|---|
| No MFA. Refresh tokens last 90 days (audit §3) | TOTP per sign-in (per refresh-token session): at most 8 h, and 30 min idle ([Identity/Tokens.cs AuthOptions, diff](backend/src/GroceryKhata.Api/Identity/Tokens.cs); TS:44-68). Enforced in the handler for every Platform* policy except `PlatformAdminBeforeCode` (PE:53-60, 84-87; [Identity/AuthSetup.cs:72-104](backend/src/GroceryKhata.Api/Identity/AuthSetup.cs)) | Refresh tokens still last 90 days ([appsettings.json:20](backend/src/GroceryKhata.Api/appsettings.json)). No step-up before risky actions (plan step 1). No attempt limit on `/two-step/verify` (TS:34-37, 125-131). Whoever enrols first gets the authenticator (TS:88-104) |
| A reason was needed only for block and for agent reject/block. The suspend reason went only to ILogger (audit §1) | Every POST/PUT/DELETE in a RecordsActivity group needs `X-Admin-Reason` (pick-list) and `X-Admin-Note`; refused with 400 `admin.reason_required` otherwise (PA:59-63, 114-121) | The suspend dialog's own reason (`AccountReason` body) still goes only to ILogger and is not captured in the log (PU:24, 168; PA:149-155). Two-step setup and verify need no reason (by design) |
| PII reads were not logged except shop detail. No masking (audit §2, §3) | Admin GETs of `/shops/{id…}` routes are logged as "viewed" with ShopId (PA:79-96). GETs of `/users…` are logged with the query (PA:97-110). Phones and emails are masked in the users list and detail, shop rows and shop people (PU:274; PE:458, 581; [Shops/Masking.cs:12-35](backend/src/GroceryKhata.Api/Shops/Masking.cs)). Reveal needs a reason, is logged, and is limited to 20 an hour (PU:83-105) | 12 data-bearing GET routes are still unlogged (§5). Unmasked PII remains in admins, agents, agent performance, registrations, the activity-log Detail and the user's home address (§4) |
| Shops could not see admin access; only 5 actions went into the shop's AuditEntry (audit §2) | Owner page `GET /api/v1/shop/admin-access` reads every platform_activities row with this ShopId (PA:276-294; [frontend/src/screens/AdminAccessScreen.tsx:15-21](frontend/src/screens/AdminAccessScreen.tsx)). ShopId is also looked up for `/claims/{id}` and `/payments/{id}` (PA:126-138) | Rows with no ShopId never reach any owner: opening a shop, registration approval and payment, agent trial extensions, account actions on shop people, trade-wide menu edits (§3). The old shop audit log (`GET /api/v1/audit`) still has no screen (grep of frontend/src for `v1/audit` finds nothing) |
| Logs could be changed at DB level, were not atomic, had no chain, no retention, and capped at 200 (audit §2) | BEFORE UPDATE/DELETE and BEFORE TRUNCATE triggers raise an error. A BEFORE INSERT trigger numbers and SHA-256-chains each row under an advisory lock ([Persistence/Migrations/20261129120719_AdminLogLocked.cs:45-81](backend/src/GroceryKhata.Api/Persistence/Migrations/20261129120719_AdminLogLocked.cs)). The row is written before the action and a later "failed" row is added (PA:157-187). Paging is 100 at a time with date filters (PA:254-274). A chain check exists (PA:296-309). A daily CSV is kept 400 days ([deploy/production/grocery-khata/backup.sh, diff](deploy/production/grocery-khata/backup.sh)) | Still not atomic with the action (§6c). The chain is unkeyed and has no outside anchor, so a rewritten or cut tail passes the check. The CSV stays in `/backups` on the same server ("Copy these off the server too" is only a comment). Detail can hold multi-MB data URLs forever (§6a) |
| One super admin can do refunds, free plans, deletions and role changes alone (audit §3) | Unchanged. Existing limits stay: free access over 3 months or for life needs a super admin (BE:318-323; [Billing/Subscriptions.cs:285](backend/src/GroceryKhata.Api/Billing/Subscriptions.cs)); you cannot change your own role; the last super admin is protected (PE:333-342, 366-369) | Two-person approval or a delay is not built anywhere: no approval entity or route exists (route inventory in §2) |
| `catalogue` permission is unused (audit §1) | Unchanged: defined at PR:21 and given to roles at PR:35-38. A grep for `Permissions.Catalogue` finds only the definition | Menu, master-item and master-photo edits still check `shops.open` (MN:73-74; MI:134-139; MP:41-42) |
| No group-level admin guard on agent-performance and registrations (audit §1) | Unchanged (AP:83; SR:174). The new `/platform/admins/{userId}/reset-two-step` group also has none and relies on its endpoint policy (TS:38-39) | Step 10 is not done |
| Removing an admin might not cut their sessions (audit §3 gap) | Role change, removal and authenticator reset clear the code on every session of that person (PE:352, 373; TS:153, 159-161), so admin powers stop at once | Refresh tokens are not revoked. That is not needed for admin powers, which need the code |
| Shops were not told about changes (audit §4) | In-app notices for every logged change with a ShopId (SN:24-38; [frontend/src/components/AdminNotices.tsx](frontend/src/components/AdminNotices.tsx)). Email for block, unblock, trades, refund, claim decisions and plan, payments, comp or hold changes (PA:198-208; SN:49-99) | No SMS or WhatsApp. Suspension, trial extension and registration approval are not notified. The appeal line appears only if `Email:SupportAddress` is set ([Identity/EmailCodes.cs:52](backend/src/GroceryKhata.Api/Identity/EmailCodes.cs) defaults it to empty; it is not set in appsettings.json or docker-compose.yml) |

### Inferences
- Steps 1–7 of the plan ([reports/Accountable platform admin controls.md:49-61](reports/Accountable%20platform%20admin%20controls.md)) are substantially implemented. Steps 8–10 are not.
- Plan items inside steps 1–7 that were dropped:
  - step-up before risky actions (step 1)
  - an off-server copy in India (step 3)
  - SMS for big changes (step 5)
  - "editing needs a second tick" (step 7: the view is read-only only)

### Gaps
- I did not read the production env file (it may hold secrets), so I cannot say whether `Email__SupportAddress` or any `Auth__*` override is set in production.

## 2. Route-by-route matrix: every route an admin, the platform agent or a field agent can call that touches other people's or shops' data

### Takeaway
94 routes sit under `/api/v1/platform` (65 changes, 29 reads), plus a daily background agent job.
- **Changes:** all but 2 (two-step setup and verify) go through RecordsActivity, so they need a reason, are logged before running and get failed rows. Only 16 of them write a ShopId, so only those reach the owner.
- **Reads:** only 5 are logged. 12 unlogged reads return shop or person data.
- **Two-person approval:** 19 routes fit the plan's list for approval. None has it.
- **Outside `/api/v1/platform`:** no admin power exists. The only inline permission check is in the agent's trial-extension approve (SW:203-207).

### Cited Findings

#### How each column is decided (rules cited once)
- **Code (authenticator check):** applies to every route whose policy is a `PlatformAdminRequirement` with `needsCode` true. That is every Platform* policy except `PlatformAdminBeforeCode` (PE:53-60, 62-91; [Identity/AuthSetup.cs:72-104](backend/src/GroceryKhata.Api/Identity/AuthSetup.cs)). PIN-only sessions are always refused (PE:66-70).
- **RecordsActivity (RA):**
  - For a change: a reason is required, a "started" row is written in its own scope before the handler, and a "failed" row is added on status ≥300 or an exception (PA:114-187).
  - Only arguments whose type name ends in `Request` are copied into Detail (PA:148-155).
  - Route values are copied, except `id` when a shop was resolved (PA:139-146).
- **Read logged:** a GET is logged only if its route contains `/shops/{id` and does not end in `/photo` (written with ShopId), or starts with `/api/v1/platform/users` (no ShopId). Either way only on status <300 (PA:79-112).
- **Owner sees:**
  - "page": the access page shows every row with that ShopId (PA:280-292).
  - "notice": rows with ShopId and Outcome null, minus failed ones (SN:24-38).
  - "email": `BigChange` actions (PA:188-192, 199-208), sent to the first owner with a verified email (SN:58-63).
  - "viewed" rows appear on the page but never as notices (SN:29).
- **2-person:** marked "Yes" when the route fits the plan's step-8 list (money moves, free plans, deletions, admin or role changes, edits that hit every shop of a trade) ([reports/Accountable platform admin controls.md:63](reports/Accountable%20platform%20admin%20controls.md)). None has approval today.

All routes below are under `/api/v1/platform`. "any admin" = group policy `PlatformAdmin`, with no permission code.

#### A. Shops/PlatformEndpoints.cs (group: PlatformAdmin + RA, PE:142)
| # | Route (source) | Policy (permission) | Code | RA | Read logged | Unmasked PII returned | Owner sees | 2-person |
|---|---|---|---|---|---|---|---|---|
| A1 | GET /activity (PE:143-145; PA:258-274) | PlatformSuper (admins.manage) | Y | group yes; GET not logged | No | Full Detail JSON: phones, addresses and UPI IDs typed into create-shop, add-person, add-admin and add-agent bodies. The screen prints the scalar body fields ([frontend/src/screens/PlatformBilling.tsx:473-477, 525](frontend/src/screens/PlatformBilling.tsx)) | n/a | No |
| A2 | GET /activity/check (PE:146-147) | PlatformSuper | Y | – | No | none | n/a | No |
| A3 | GET /overview (PE:148, 389-404) | any admin | Y | – | No | none (counts) | n/a | No |
| A4 | GET /shops?q,status,plan (PE:149, 407-442) | any admin | Y | – | **No** | Owner phone masked (PE:581). `q` matches any member's phone by ≥4 digits (PE:420-423), an unlogged lookup by phone | no | No |
| A5 | GET /shops/{id} (PE:150, 444-481) | any admin | Y | – | **Yes**, "viewed" with ShopId (PA:84-96), plus the shop AuditEntry "view" (PE:467-469) | Phones masked (PE:458, 581). Unmasked: shop address, GSTIN, GPS, the internal AdminNote, people's names, customer and bill counts, last balance check (PE:470-480) | page | No |
| A6 | GET /shops/{id}/photo (PE:151-154) | any admin | Y | – | No (excluded, PA:84) | shop-front photo | no | No |
| A7 | POST /shops (PE:155, 176-256) | PlatformOpenShop (shops.open) | Y | Yes. **ShopId null** (PA:125). Detail keeps the owner phone, people phones and the photo data URL; `pin` is redacted (PA:227) | – | Response returns a one-time password (PE:255) | **no**, the new shop never sees it | No |
| A8 | POST /shops/{id}/people (PE:156, 258-267) | shops.open | Y | Yes. Detail phone in clear; `pin` redacted ([Shops/ShopPeople.cs:9](backend/src/GroceryKhata.Api/Shops/ShopPeople.cs)) | – | – | page + notice | No |
| A9 | POST /shops/{id}/people/{membershipId}/active?active= (PE:157-158) | shops.open | Y | Yes. **`active` not captured** (PA:149-155) | – | – | page + notice | No |
| A10 | POST /shops/{id}/approve (PE:159, 483-488) | PlatformApprover (shops.approve) | Y | Yes | – | – | page + notice (no email) | No |
| A11 | POST /shops/{id}/block (PE:160, 490-504) | shops.approve | Y | Yes | – | – | page + notice + email "block" (SN:72, 87-89) | Not in plan list; consider a delay |
| A12 | POST /shops/{id}/unblock (PE:161, 506-512) | shops.approve | Y | Yes | – | – | page + notice + email | No |
| A13 | PUT /shops/{id}/note (PE:162, 530-531) | PlatformSupport (support) | Y | Yes | – | – | page + notice ("Wrote a support note" plus the admin's reason note; [frontend/src/lib/adminAccess.ts:6](frontend/src/lib/adminAccess.ts)) | No |
| A14 | PUT /shops/{id}/trades (PE:163, 514-528) | shops.approve | Y | Yes | – | – | page + notice + email "trades" | No |
| A15 | POST /users/{userId}/unlock (PE:164, 533-546) | support | Y | Yes; no ShopId | – | – | no | No |
| A16 | GET /admins (PE:165, 269-277) | PlatformSuper | Y | – | **No** | **Full phones of all admins** (PE:275) | n/a | No |
| A17 | POST /admins (PE:166, 283-317) | PlatformSuper | Y | Yes; Detail phone in clear | – | Full admin phones (returns the list) | n/a | **Yes** (admin change) |
| A18 | PUT /admins/{userId} (PE:167, 319-355) | PlatformSuper | Y | Yes; clears the person's code (PE:352) | – | Full admin phones | n/a | **Yes** |
| A19 | DELETE /admins/{userId} (PE:168, 358-376) | PlatformSuper | Y | Yes; clears code (PE:373) | – | Full admin phones | n/a | **Yes** |

#### B. Identity/AdminTwoStep.cs
| # | Route | Policy | Code | RA | Read logged | PII | Owner sees | 2-person |
|---|---|---|---|---|---|---|---|---|
| B1 | GET /two-step (TS:35, 70-85) | PlatformAdminBeforeCode | N | not in RA | No | own status | n/a | No |
| B2 | POST /two-step/setup (TS:36, 88-104) | BeforeCode | N | **not in RA**: no reason, no log row | – | own TOTP key (by design) | n/a | Consider (first enrolment) |
| B3 | POST /two-step/verify (TS:37, 107-140) | BeforeCode | N | **not in RA**; a wrong code goes only to ILogger (TS:128) | – | – | n/a | No; needs a lockout |
| B4 | POST /admins/{userId}/reset-two-step (TS:38-39, 143-156) | PlatformSuper (group has no PlatformAdmin guard) | Y | Yes | – | – | n/a | **Yes** (security control) |

#### C. Shops/PlatformUsers.cs (group: PlatformAdmin + RA, PU:37)
| # | Route | Policy | Code | RA | Read logged | Unmasked PII returned | Owner sees | 2-person |
|---|---|---|---|---|---|---|---|---|
| C1 | GET /users?q,role,status,page (PU:38, 50-81) | any admin | Y | – | **Yes**, "viewed" with the query, no ShopId (PA:97-110) | Masked (PU:274). `q` matches the phone by ≥3 digits (PU:57) | no | No |
| C2 | GET /users/{id} (PU:39, 107-119) | any admin | Y | – | **Yes** | **Home address, city, pincode** (PU:20, 118); shop memberships | no | No |
| C3 | PUT /users/{id} (PU:40, 122-151) | support | Y | Yes. **Body not captured** (`AccountEdit`, PU:22) | – | Returns the detail with address | no | No |
| C4 | POST /users/{id}/suspend (PU:41, 154-170) | support | Y | Yes. **`AccountReason` not captured**; the text goes only to ILogger (PU:168) | – | – | no (neither the person nor their shops are told) | Consider |
| C5 | POST /users/{id}/activate (PU:42, 172-173) | support | Y | Yes | – | – | no | No |
| C6 | POST /users/{id}/sign-out (PU:43, 175-179) | support | Y | Yes | – | – | no | No |
| C7 | POST /users/{id}/send-reset (PU:44, 182-198) | support | Y | Yes | – | – | The person gets the code email | No |
| C8 | DELETE /users/{id} (PU:45, 205-233) | PlatformRemoveAccounts (accounts.remove) | Y | Yes; no ShopId | – | – | no | **Yes** (irreversible anonymisation) |
| C9 | POST /users/{id}/reveal (PU:46, 90-105) | **any admin** (no permission code) | Y | Yes; reason; 20 an hour per admin (PU:84-100) | – | Full phone and email (by design) | no (neither the person nor the shop is told) | No; consider a permission |

#### D. Shops/PlatformRoles.cs
| # | Route | Policy | Code | RA | Read logged | PII | Owner sees | 2-person |
|---|---|---|---|---|---|---|---|---|
| D1 | GET /me (PR:82, 91-97) | PlatformAdmin | Y | not in RA | No | own | n/a | No |
| D2 | GET /roles (PR:84) | PlatformSuper | Y | – | No | none | n/a | No |
| D3 | POST /roles (PR:85, 109-125) | PlatformSuper | Y | Yes | – | – | n/a | **Yes** (role change) |
| D4 | PUT /roles/{id} (PR:86, 128-150) | PlatformSuper | Y | Yes; holders are not asked for the code again | – | – | n/a | **Yes** |
| D5 | DELETE /roles/{id} (PR:87, 152-161) | PlatformSuper | Y | Yes | – | – | n/a | **Yes** |

#### E. Shops/Markets.cs (group: PlatformAdmin + RA, MK:49)
| # | Route | Policy | Code | RA | Read logged | PII | Owner sees | 2-person |
|---|---|---|---|---|---|---|---|---|
| E1 | GET /markets (MK:50) | any admin | Y | – | No | none | n/a | No |
| E2 | GET /markets/place (MK:51) | shops.open | Y | – | No | none (the server sends the GPS point to an outside geocoder; MK class comment) | n/a | No |
| E3 | POST /markets (MK:52) | shops.open | Y | Yes | – | – | n/a | No |
| E4 | PUT /markets/{id} (MK:53) | shops.open | Y | Yes | – | – | no (shops in the market are not told) | No |

#### F. Shops/SupportAccess.cs
| # | Route | Policy | Code | RA | Read logged | Unmasked PII returned | Owner sees | 2-person |
|---|---|---|---|---|---|---|---|---|
| F1 | GET /shops/{id}/support-view (SA:50-51, 57-79) | PlatformSupport | Y | – | **Yes**, on success only. A 403 "not granted" is not logged (SA:59-64; PA:86) | Debtors' **customer names** (phones masked) and balances, 20 bills, 50 items (SA:70-77) | page ("looked at data", adminAccess.ts:5) | No |

#### G. Billing/BillingEndpoints.cs (group: PlatformAdmin + RA, BE:95)
| # | Route | Policy | Code | RA | Read logged | PII returned | Owner sees | 2-person |
|---|---|---|---|---|---|---|---|---|
| G1 | GET /billing (BE:96, 208-224) | PlatformBilling (billing) | Y | – | **No** | Every shop's pending claims: shop, amount, UTR, note (BE:221, 549-555) | no | No |
| G2 | GET /shops/{id}/billing (BE:97, 226-238) | **any admin** | Y | – | **Yes** | Payments (free-text reference), claims (UTR) | page ("viewed billing") | No |
| G3 | POST /shops/{id}/payments (BE:98, 241-266) | billing | Y | Yes | – | – | page + notice + email "plan" | **Yes**: money; any amount up to ₹1 crore (BE:254-262; [Common/Money.cs:6](backend/src/GroceryKhata.Api/Common/Money.cs)) |
| G4 | POST /claims/{id}/confirm (BE:99, 268-284) | billing | Y | Yes. ShopId looked up (PA:130-133); **claim id dropped from Detail** (PA:139-146) | – | – | page + notice + email | **Yes** (money) |
| G5 | POST /claims/{id}/reject (BE:100, 286-299) | billing | Y | Yes; claim id dropped | – | – | page + notice + email | No |
| G6 | POST /payments/{id}/refund (BE:101, 301-304) | billing | Y | Yes. ShopId looked up (PA:134-137); **payment id dropped**; no amount in Detail | – | – | page + notice + email "refund" | **Yes** (money). It only marks the payment refunded and shortens the paid period; gateway refunds are done in Razorpay ([Billing/BillingService.cs:120-146](backend/src/GroceryKhata.Api/Billing/BillingService.cs)) |
| G7 | POST /shops/{id}/complimentary (BE:102, 307-333) | shops.approve; over 3 months needs super (BE:318-323) | Y | Yes | – | – | page + notice + email | **Yes** (free plan) |
| G8 | DELETE /shops/{id}/complimentary (BE:103, 335-340) | shops.approve | Y | Yes. Returns 204 even when nothing changed | – | – | page + notice + email | No |
| G9 | POST /shops/{id}/hold (BE:104, 343-358) | shops.approve | Y | Yes | – | – | page + notice + email | No |
| G10 | POST /shops/{id}/release (BE:105, 360-365) | shops.approve | Y | Yes | – | – | page + notice + email | No |
| G11 | GET /plans (BE:106) | any admin | Y | – | No | none | n/a | No |
| G12 | POST /plans (BE:107, 392-415) | billing | Y | Yes. **`PlanUpdate` body not captured** (BE:46-48) | – | – | n/a | Consider |
| G13 | PUT /plans/{code} (BE:108, 367-389) | billing | Y | Yes. **New prices and limits not recorded** (PlanUpdate) | – | – | no (no shop on the plan is told) | **Yes** (hits every shop on the plan) |
| G14 | POST /plans/{code}/active?active= (BE:109, 421-437) | billing | Y | Yes. **`active` not captured** | – | – | no | Consider |
| G15 | POST /shops/{id}/plan (BE:110, 443-480) | billing | Y | Yes | – | – | page + notice + email | **Yes** (upgrade with no payment) |
| G16 | GET /offers (BE:111) | billing | Y | – | No | none | n/a | No |
| G17 | POST /offers (BE:112, 515-536) | billing | Y | Yes | – | – | n/a | **Yes**: an offer may cost ₹0 (BE:519), which is a free plan for anyone with the code |
| G18 | POST /offers/{code}/active?active= (BE:113, 538-542) | billing | Y | Yes. `active` not captured | – | – | n/a | Consider |

#### H. Other single routes (not in any RA group)
| # | Route | Policy | Code | RA | Read logged | PII | Owner sees | 2-person |
|---|---|---|---|---|---|---|---|---|
| H1 | GET /referrals ([Billing/Referrals.cs:21](backend/src/GroceryKhata.Api/Billing/Referrals.cs)) | any admin | Y | **not in RA** | **No** | Shop names and slugs, who referred whom, first-paid dates | no | No |
| H2 | GET /customer-usage ([Planner/UsageEvents.cs:51, 79-105](backend/src/GroceryKhata.Api/Planner/UsageEvents.cs)) | any admin | Y | not in RA | No | aggregates only | n/a | No |

#### I. The platform AI agent: Billing/SubscriptionWatch.cs (group: PlatformAdmin + RA, SW:171)
| # | Route | Policy | Code | RA | Read logged | PII | Owner sees | 2-person |
|---|---|---|---|---|---|---|---|---|
| I1 | GET /agent/suggestions (SW:172, 179-185) | any admin | Y | – | No | Shop names plus activity reasons | no | No |
| I2 | POST /agent/suggestions/{id}/approve (SW:173, 191-218) | any admin. An `ExtendTrial` needs shops.approve, checked in the handler (SW:203-207) | Y | Yes. **ShopId not resolved** (proposal id) | – | – | **no**: the trial extension is invisible to the owner | Consider (free days) |
| I3 | POST /agent/suggestions/{id}/reject (SW:174, 220-225) | any admin | Y | Yes | – | – | no | No |
| I4 | POST /agent/run (SW:175-176) | PlatformSuper | Y | Yes | – | – | n/a | No |
| I5 | GET /agent/briefing (SW:177) | any admin | Y | – | No | aggregates | n/a | No |
| I6 | Background job `RunAsync`, daily at 09:30 IST (SW:60-88, 91-150) | no user | – | no log row | – | Reads every open shop's bill counts inside that shop's RLS scope (SW:157-162). It "reads totals only… never customers or khata lines" and sends nothing to shops (SW:54-58) | no | No |

#### J. Agents/FieldAgents.cs (group: PlatformAgents + RA, FA:148)
| # | Route | Policy | Code | RA | Read logged | Unmasked PII returned | Owner sees | 2-person |
|---|---|---|---|---|---|---|---|---|
| J1 | GET /agents (FA:149) | PlatformAgents (agents.manage) | Y | – | **No** | **Agent phone, home address, UPI ID**, Aadhaar last 4 (FA:88-90, 385-391) | n/a | No |
| J2 | POST /agents (FA:150, 214-257) | agents.manage | Y | Yes. Detail redacts `aadhaar`; phone, address and UPI ID stay in clear (FA:80; PA:227) | – | One-time password (FA:93) | n/a | No |
| J3–J7 | POST /agents/{id}/approve, /reject, /block, /unblock; PUT /agents/{id}/market (FA:151-155, 262, 313, 326) | agents.manage | Y | Yes (all bodies are `*Request`) | – | not checked per route | n/a | No |

#### K. Agents/ShopRegistrations.cs (group: **RA only, no group policy**, SR:174)
| # | Route | Policy | Code | RA | Read logged | Unmasked PII returned | Owner sees | 2-person |
|---|---|---|---|---|---|---|---|---|
| K1 | GET /registrations (SR:175, 523) | PlatformShopReview (shops.review) | Y | – | **No** | **Owner phone, alternate phone**, GPS, GSTIN, payment reference (SR:149-153, 523) | no | No |
| K2 | GET /registrations/{id}/photos/{photoId} (SR:176, 359-362) | shops.review | Y | – | **No** | Shop front and inside photos and **the owner's own photo** (SR:160). No Aadhaar images exist | no | No |
| K3 | POST /registrations/{id}/approve (SR:177, 369-) | shops.review | Y | Yes. **ShopId null**; creates the owner account and the shop (SR:387-390) | – | – | no | No |
| K4 | POST /registrations/{id}/reject (SR:178, 424) | shops.review | Y | Yes | – | – | n/a | No |
| K5 | POST /registrations/{id}/confirm-payment (SR:179, 449) | billing | Y | Yes; ShopId null | – | – | no | **Yes** (money) |

#### L. Agents/AgentPerformance.cs (group: **RA only, no group policy**, AP:83)
| # | Route | Policy | Code | RA | Read logged | Unmasked PII returned | Owner sees | 2-person |
|---|---|---|---|---|---|---|---|---|
| L1 | GET /agent-performance?month= (AP:84-85) | PlatformAgentMoney (agents.money) | Y | – | **No** | **Agent phone, UPI ID** (AP:59-60, 207) | n/a | No |
| L2 | POST /agent-performance/{agentId}/payouts (AP:86, 213-235) | billing | Y | Yes | – | – | n/a | **Yes** (money). Capped at the amount due, with a row lock |

#### M–O. Catalogue: menus, master items, master photos
| # | Route | Policy | Code | RA | Read logged | PII | Owner sees | 2-person |
|---|---|---|---|---|---|---|---|---|
| M1 | PUT /menu/{trade}/{key} (MN:75, 98) | PlatformAdmin + shops.open (`catalogue` unused) (MN:73-74) | Y | Yes | – | – | no (every shop of the trade is affected) | **Yes** (trade-wide) |
| M2 | DELETE /menu/{trade}/{key} (MN:76, 118) | same | Y | Yes | – | – | no | **Yes** |
| M3 | PUT /menu/{trade}/{key}/picture (MN:77, 124) | same | Y | Yes. **A data URL of up to 5.6 MB is copied into Detail** (MN:60, 77) | – | – | no | Consider |
| M4 | DELETE /menu/{trade}/{key}/picture (MN:78, 151) | same | Y | Yes | – | – | no | Consider |
| N1 | GET /master-items (MI:133) | any admin | Y | – | No | none | n/a | No |
| N2 | POST /master-items (MI:134, 715) | shops.open | Y | Yes | – | – | n/a | No |
| N3 | PUT /master-items/{id} (MI:135, 734) | shops.open | Y | Yes | – | – | no. GST/HSN changes are offered to shops, which apply them themselves (MI:562) | Consider |
| N4 | POST /master-items/import (MI:136, 385) | shops.open | Y | Yes. The import text is copied into Detail (MI:116) | – | – | n/a | Consider |
| N5 | GET /master-items/suggestions (MI:137) | any admin | Y | – | No | Names of the suggesting shops (MI:97) | no | No |
| N6–N7 | POST /master-items/suggestions/{id}/approve, /reject (MI:138-139, 614, 633) | shops.open | Y | Yes; the suggesting shop is not linked | – | – | no | No |
| O1 | PUT /master-items/{id}/image (MP:43, 50) | PlatformAdmin + shops.open | Y | Yes. A data URL of up to 5.6 MB goes into Detail (MP:29, 43) | – | – | n/a | No |
| O2 | DELETE /master-items/{id}/image (MP:44, 79) | same | Y | Yes | – | – | n/a | No |

#### Field-agent and owner-side routes (not admin; listed so the inventory is complete)
- Field agents (default signed-in policy, no RA, no platform log):
  - `GET /api/v1/agents/me` and `POST /apply` (FA:144-146)
  - `POST /api/v1/agent/consent-code`, which sends an SMS to an owner's phone
  - `POST /api/v1/agent/shops`, which submits the owner phone and photos
  - `GET /api/v1/agent/shops`, the agent's own submissions with owner phones
  - `GET /api/v1/agent/plans` (SR:165-172) and `GET /api/v1/agent/summary` (AP:82)
- Owner side, policy `ShopOwner`, where an accountant may read:
  - `GET /api/v1/shop/admin-access` (PA:280-292)
  - `GET /api/v1/shop/admin-notices` and `POST /seen` (SN:21-46)
  - `GET/POST/DELETE /api/v1/shop/support-access` (SA:30-48)
  - `GET /api/v1/audit` ([Persistence/Audit.cs:115-118](backend/src/GroceryKhata.Api/Persistence/Audit.cs))
- No other code checks platform permissions, apart from the agent approve (grep for `AppClaims.PlatformAdmin`, `Permissions.ForUserAsync` and `IsPlatformAdmin`). The other `tenant.SetShop` callers are public or customer pages (CatalogueEndpoints, KhataViewEndpoints, image routes).

### Inferences
- Counts from the tables above:
  - 63 of 65 changes are covered by RecordsActivity. Only 16 write a ShopId: A8–A14 and G3–G10, G15. Three reads also write one: A5, F1, G2.
  - 19 routes meet the plan's two-person criteria: A17–A19, B4, C8, D3–D5, G3, G4, G6, G7, G13, G15, G17, K5, L2, M1, M2.
- The biggest owner-visibility hole is not the `/shops/{id}` routes, which are well covered. It is the routes that create or alter a shop indirectly:
  - opening a shop (A7)
  - approving a registration (K3)
  - confirming a registration payment (K5)
  - extending a trial (I2)
  - account actions on a shop's people (C3–C8, A15)
  - edits that change every shop at once (G13, M1–M4)

### Gaps
- I did not check every FieldAgents mutation response for PII (J3–J7). The list response (J1) is unmasked.
- I did not open the full body of `Markets.PlaceAsync`. The outside-geocoder claim comes from its comment block.

## 3. Admin and agent routes outside RecordsActivity, or whose log row never gets a ShopId

### Takeaway
Outside RecordsActivity:
- `two-step/setup` and `two-step/verify`, by design.
- `/referrals`, `/customer-usage` and `/me`, all reads.
- The background agent job.

Every other admin change is logged with a reason. But 30-plus changes that affect a shop or a shop's people log no ShopId, so no owner sees them.

### Cited Findings
- **Outside RA:**
  - TS:34-37 (BeforeCode group, no `.RecordsActivity()`)
  - [Billing/Referrals.cs:21](backend/src/GroceryKhata.Api/Billing/Referrals.cs) and [Planner/UsageEvents.cs:51](backend/src/GroceryKhata.Api/Planner/UsageEvents.cs) (single `MapGet`, no RA)
  - PR:82 (`/me`)
  - SW:60-150 (background job, no HTTP user)
- **ShopId comes from the route only.** It is set only when the pattern contains `/shops/{id`, or for `/claims/{id` and `/payments/{id` by lookup (PA:123-138).
- **Changes that affect a shop but get no ShopId:**
  - POST /shops (PE:155): the new shop.
  - POST /registrations/{id}/approve and /confirm-payment (SR:177, 179): the new shop.
  - POST /agent/suggestions/{id}/approve (SW:173; `AgentProposal.ShopId` exists at SW:31 but is not used).
  - POST /users/{userId}/unlock (PE:164).
  - PUT/POST/DELETE /users/{id}… (PU:40-46). These act on people who may own or work at shops; suspension and removal end their sessions (PU:162-167, 223-230).
  - POST /master-items/suggestions/{id}/approve and /reject (MI:138-139).
  - Trade-wide or all-shop edits: PUT /plans/{code}, /plans/{code}/active (BE:108-109); /offers (BE:112-113); /menu/{trade}/{key} (MN:75-78); PUT /markets/{id} (MK:53).
- **The lookup works for claims and payments.** `PaymentClaim` and `SubscriptionPayment` are not `ITenantOwned`, so no query filter hides them from an admin request ([Billing/Subscriptions.cs:142, 183](backend/src/GroceryKhata.Api/Billing/Subscriptions.cs); [Persistence/AppDbContext.cs:378-394](backend/src/GroceryKhata.Api/Persistence/AppDbContext.cs)).

### Inferences
- A per-route "affected shop" resolver would close most of the remaining owner-visibility gaps:
  - proposal → `ShopId`
  - registration → the `ShopId` it creates, written after success
  - user → their owner memberships
- Trade-wide edits need a broadcast notice instead of a ShopId.

### Gaps
- Whether the owners of shops where a suspended or removed person worked should be told is a product decision. The plan's step 5 lists suspension as a notice trigger ([reports/Accountable platform admin controls.md:57](reports/Accountable%20platform%20admin%20controls.md)).

## 4. Responses that still return unmasked PII

### Takeaway
Masking covers the users screens, shop rows, shop people and support-view dues. It does not cover:
- the admins list
- field agents and agent performance (phone, home address, UPI ID)
- registrations (owner and alternate phones, the owner's photo)
- a user's home address
- the activity log's Detail bodies, which also go into the daily CSV

Full Aadhaar numbers are never stored, and no Aadhaar images exist.

### Cited Findings
- **Admins:** `AdminDto.Phone` is `u.Phone` unmasked (PE:93, 275). Returned by GET/POST/PUT/DELETE /admins (PE:165-168, 316, 354, 375).
- **Field agents:**
  - `FieldAgentDto` carries `Phone`, `Address` and `UpiId` unmasked (FA:88-90, 385-391).
  - `AgentPerformanceRow` carries `Phone` and `UpiId` (AP:59-60, 207).
  - Only the last 4 Aadhaar digits plus a keyed hash are stored (FA:33-39, 354-356). The hash key's development default lives in FA:75 and must be overridden in production.
- **Registrations:**
  - `RegistrationDto` carries `OwnerPhone`, `AltPhone`, GPS, GSTIN and `PaymentRef` (SR:149-153, 523).
  - Photo kinds are "front", "inside" and "owner" (SR:160). The photo route serves the bytes (SR:359-362).
  - A grep for "Aadhaar" in ShopRegistrations.cs finds nothing.
- **User detail:** `AccountDetail` returns `Address`, `City` and `Pincode` unmasked (PU:20, 118). The screen shows them ([frontend/src/screens/PlatformAccounts.tsx:132](frontend/src/screens/PlatformAccounts.tsx)).
- **Activity log:**
  - `ListAsync` returns the raw Detail (PA:258-274).
  - Redaction removes only the keys `aadhaar`, `password`, `pin` and `tempPassword` (PA:227-247). So phones, addresses and UPI IDs from these bodies stay in clear: `CreateShopRequest.Phone` (PE:122-125), `AddPersonRequest.Phone` ([Shops/ShopPeople.cs:9](backend/src/GroceryKhata.Api/Shops/ShopPeople.cs)), `AddAdminRequest.Phone` (PE:96), and `AddAgentRequest` Phone, Address and UpiId (FA:80).
  - The admin screen prints every scalar body field (frontend/src/screens/PlatformBilling.tsx:473-477).
- **Daily CSV:** it exports `detail` in full and is kept 400 days in `/backups` (backup.sh diff).
- **Support view:** debtors' customer names are unmasked; phones are masked (SA:75-77).
- **Billing:** claims show the UTR and payments a free-text `Reference` (BE:15-20). GET /billing lists every shop's pending claims (BE:221). These are payment references, not identity PII. But `Reference` is free text an admin types (BE:36, 264), so it could hold a UPI ID.
- **Shop detail:** the address, GSTIN, GPS and the internal AdminNote are unmasked (PE:470-480). These are business data, but in villages the shop address may be the owner's home.
- **Exports:** no `/api/v1/platform` route exports shop data. CSV, Tally and GST exports are shop-side only (the route inventory in §2 has none).

### Inferences
- The reveal limit (20 an hour) can be bypassed through these unmasked paths:
  - for admin phones (GET /admins)
  - for agent phones (GET /agents, /agent-performance)
  - for owner phones on registrations (GET /registrations)
  - for any number typed into a logged body (GET /activity)
- The phone-digit search oracles (§6e) are a further bypass.

### Gaps
- I did not check what the agents and registrations screens render. They show whatever the API returns.

## 5. GET routes that expose shop or person data without being logged

### Takeaway
Of 29 GET routes, only 5 are logged: /shops/{id}, /shops/{id}/billing, /shops/{id}/support-view, /users and /users/{id}. Twelve unlogged GETs return shop or person data. The worst are registrations (owner phones and photos), agents (phones, addresses, UPI IDs), admins (phones), the activity log (bodies with phones) and the shops list (phone search).

### Cited Findings
- **The rule:** logging happens only for `/shops/{id` routes, excluding `/photo`, and for `/api/v1/platform/users*` (PA:84-86, 98).
- **Unlogged GETs that return data:**
  - GET /activity (PE:143)
  - GET /shops (PE:149), whose search matches phone digits (PE:420-423)
  - GET /shops/{id}/photo (PE:151, excluded at PA:84)
  - GET /admins (PE:165)
  - GET /billing (BE:96)
  - GET /referrals (Referrals.cs:21)
  - GET /agent/suggestions (SW:172)
  - GET /agents (FA:149)
  - GET /registrations (SR:175)
  - GET /registrations/{id}/photos/{photoId} (SR:176)
  - GET /agent-performance (AP:84)
  - GET /master-items/suggestions (MI:137)
- **Unlogged GETs with no personal data:** /activity/check, /overview, /two-step, /me, /roles, /markets, /markets/place, /plans, /offers, /customer-usage, /agent/briefing, /master-items.
- **Denied reads are not logged** (status ≥300; PA:86, 98). That includes a support-view attempt without consent (SA:59-64).

### Inferences
- The simplest fix is to log every GET in a RecordsActivity group as "viewed", with ShopId where the route has one. Exclude only pure platform data such as plans, offers and markets.

### Gaps
- None.

## 6. Bugs and weak spots in the steps 1–7 code

### Takeaway
The design is sound. These are the concrete problems:
- Probable bugs (verify with tests):
  - Binding failures in production are logged as successes and can email owners about changes that never happened.
  - An admin using a shop token copies other shops' changes into their own shop's audit log.
- Definite bugs:
  - Claim and payment ids are dropped from the log.
  - `AccountEdit`, `AccountReason`, `PlanUpdate` bodies and the `active` flags are never recorded.
  - Multi-MB data URLs are stored forever in the insert-only log.
  - The two-step code has no attempt limit.
  - Sign-out does not cut admin powers on a live access token.

### Cited Findings

#### 6a. RecordsActivity: ordering against authorization and binding; what Detail captures
- **Authorization runs first.** Endpoint filters run after the authorization middleware, so every policy denial produces no platform_activities row. That includes "code not typed", a wrong permission and a PIN session. Only wrong TOTP codes are written, and only to ILogger (TS:128). The filter also passes through when there is no user id (PA:74-77).
- **A missing reason is refused before any row is written** (PA:114-121). So refused attempts leave no trace.
- **Probable bug: binding failures read as success.**
  - The filter takes a result that does not implement `IStatusCodeHttpResult` as 200 (PA:183).
  - Minimal-API behaviour (framework knowledge, not visible in the repo): when filters are present and `ThrowOnBadRequest` is off (outside Development), a parameter failure still runs the filter chain. Examples are a required body missing (empty body or JSON `null`) or a query value that won't parse, such as `?active=maybe`. The handler is skipped, a 400 is set on the response, and the chain gets a non-status result.
  - RecordsActivity then writes the "started" row and no "failed" row. For a big change with a ShopId, it emails the owner (PA:188-192), for example "Your shop has been paused" for POST /shops/{id}/block with an empty body, although nothing changed. The owner's notice bar also shows it as done (SN:29-37).
  - The test host runs as environment "Testing" ([backend/tests/GroceryKhata.Api.Tests/ApiFactory.cs:52](backend/tests/GroceryKhata.Api.Tests/ApiFactory.cs)), so a test can confirm this.
- **Detail capture misses some arguments.** Only types named `*Request` are captured (PA:149-155). Missed:
  - `AccountEdit` (PU:22), so name and email edits are not recorded
  - `AccountReason` (PU:24), the suspend reason
  - `PlanUpdate` (BE:46-48), plan prices and limits
  - the scalar `bool active` on PE:157, BE:421 and BE:538
- **Claim and payment ids are dropped.** The `id` route value is dropped whenever a shop was resolved (PA:139-146). For `/claims/{id}` and `/payments/{id}` the row therefore no longer says which claim or payment was confirmed, rejected or refunded.
- **Large payloads go into a log that can never be cleaned.** Data URLs up to 5.6 MB from `MenuPictureRequest` (MN:60, 77) and `MasterPhotoRequest` (MP:29, 43), `CreateShopRequest.PhotoDataUrl` (PE:124) and import text (MI:116) are serialised into Detail. Rows can never be removed (migration:76-81), so the log and the daily CSV grow by megabytes per picture edit.
- **The log is not part of the action's transaction.** The started row is written in its own scope (PA:157-170, 210-216). This guarantees "no action without a record", but the two are still not atomic (see 6c).

#### 6b. ShopId resolution
- The claim and payment lookups use the request DbContext and are not tenant-filtered, so they work (PA:127-138; Subscriptions.cs:142, 183).
- Not resolved: agent proposals, registrations, new shops, users and master suggestions (§3).

#### 6c. Failed rows and thrown exceptions
- On an exception the filter writes a "failed" row with the exception's type name and rethrows (PA:172-181).
- If writing that failed row also throws, for example during the same database outage, the original exception is replaced and no failed row exists. The action then reads as done, both in the log and in the owner's notices (SN:34-37).
- A crash between the started row and the end has the same result.
- **Partly done changes are logged as "failed":**
  - CreateShopAsync commits the shop (PE:236), then may return a problem while adding people (PE:245-250).
  - `ChangeAsync` saves the shop change (PE:558), then writes the shop audit entry in another scope (PE:559-566). If that second write throws, a block is in force while the log says "failed". The owner's notice is filtered out and no email is sent, because email goes out only on success (PA:188).
  - User removal anonymises first (PU:228), then deactivates memberships and revokes sessions (PU:229-230).

#### 6d. The locked log
- Triggers block UPDATE, DELETE and TRUNCATE (migration:76-81). But the same database owner who runs migrations can drop or disable them. No GRANT/REVOKE or separate log role is defined in the repo (grep for GRANT/REVOKE finds none).
- The chain hash is plain SHA-256 over row fields (migration:45-50), with no key and no outside anchor. So deleting the newest rows, or rewriting the table with recomputed hashes, still passes `CheckAsync` (PA:296-309).
- The daily CSV stays on the same server (backup.sh diff).

#### 6e. Masking.IsMasked and the reveal limit
- **IsMasked is a loose test.** `IsMasked` is true for any value containing "•••" or starting with "XXXX" (Masking.cs:35). Its only caller is the admin email edit (PU:132).
  - An admin who edits part of a masked email, for example changing the domain of "r•••@gmail.com", is silently ignored with a 200.
  - A real address starting with "XXXX" would also be kept unchanged.
- **The reveal limit counts started rows.** It counts this admin's started rows (`Outcome == null`) for the reveal action in the last hour, including the current one, and refuses when the count is over 20 (PU:93-100).
  - Refused (429) and not-found attempts also leave `Outcome == null` started rows, because the failed marker is a separate row. Retries therefore extend the lockout (safe, but not what the comment at PU:94 implies).
  - Parallel calls cannot bypass it, because each started row is committed before the count.
- **Reveal needs no permission:** any admin can reveal (PU:46).
- **Search oracles bypass masking.** Searching by digits recovers a masked number one digit at a time:
  - GET /shops (≥4 digits, unlogged; PE:420-423)
  - GET /users (≥3 digits, logged but unlimited; PU:57)

#### 6f. Support view
- **Row-level security is correct.** A new scope sets the shop before the DbContext is resolved (SA:67-69). The EF filter uses that scope's tenant (AppDbContext.cs:389-390). The connection-open interceptor sets `app.shop_id` from the same tenant ([Persistence/Interceptors/Interceptors.cs:94-123](backend/src/GroceryKhata.Api/Persistence/Interceptors/Interceptors.cs)). `TenantContext.SetShop` refuses to switch shops within a scope ([Common/TenantContext.cs:28-41](backend/src/GroceryKhata.Api/Common/TenantContext.cs)).
- **Weak spots:**
  - A refused attempt is not logged (PA:86).
  - The owner's grant and revoke leave no record of which owner did it (SA:33-48).
  - GET /shops/{id} still shows business numbers without consent: customers, bills in the last 30 days, last balance check (PE:470-480).

#### 6g. Notices and emails
- **Failed changes are filtered out.** Rows pointed at by a later failed row are dropped (SN:34-37). This works because `Seq` is read back from the database ([Persistence/AppDbContext.Accounts.cs:375](backend/src/GroceryKhata.Api/Persistence/AppDbContext.Accounts.cs)), so `failedSeq` is real (PA:218-225).
- **Weak spots:**
  - `Take(20)` runs before the failed filter (SN:33-37).
  - "Seen" is stored per shop, so one owner's OK hides notices from co-owners (SN:39-45).
  - The bar shows 5 notices, but its OK marks everything up to the newest of all 20 as seen (frontend/src/components/AdminNotices.tsx:21-24, 30).
  - Internal support-note writes and the admin's free-text note reach the owner (adminAccess.ts:6; SN:81). Notes for fraud checks or legal requests could therefore tip off the subject.
  - Email goes only to the first owner with a verified email (SN:58-63). There is no SMS.

#### 6h. Two-step session handling
- **The code is tied to the sign-in.** It is bound to the refresh-token session through the `sid` claim ([Identity/Tokens.cs diff](backend/src/GroceryKhata.Api/Identity/Tokens.cs); [Identity/AuthService.cs:432](backend/src/GroceryKhata.Api/Identity/AuthService.cs)). It carries over when the token is rotated (AuthService.cs:428-429). PIN sessions get no admin claim (AuthService.cs:414-416) and are refused (PE:66-70).
- **Choosing a shop starts over.** Select-shop issues a new session without `replacing` (AuthService.cs:199). The code must be typed again, and the old verified session stays live.
- **A raced refresh drops the code.** A retried refresh inside the retry window issues a session without carry-over (AuthService.cs:219-220, 248), so the other tab must type the code again.
- **Sign-out does not cut admin powers at once.** `SessionVerifiedAsync` does not check `RevokedAt` (TS:52). After sign-out or "sign out everywhere", a live access token (30 min; [appsettings.json:17](backend/src/GroceryKhata.Api/appsettings.json)) keeps admin powers. `VerifyAsync` does check it (TS:113).
- **Role change, removal and reset clear the code** (PE:352, 373; TS:153). Editing a custom role's permissions does not (PR:128-150), but permissions are re-read on every request (PR:43-57).
- **Suspension and inactive accounts:** admins cannot be suspended (PU:236-246). The handler never checks `User.IsActive` (PE:62-91).
- **No attempt limit.** `/two-step/verify` has no rate limit or lockout (TS:34-37, 125-131). There is no global limiter (AuthSetup.cs:106-131). The ±1-step window accepts 3 of 1,000,000 codes (TS:172-180).
- **First enrolment is open.** Setup is open to any not-yet-enrolled admin session, and again after a reset (TS:88-104). Whoever holds the password or SMS session first owns the authenticator. Other admins are not told.
- **The idle timer cannot be gamed by polling.** Only code-protected requests bump it (TS:58-62). The gate's 60-second status poll uses the BeforeCode policy (PE:84 skips the check). No platform screen sets `refetchInterval` (grep).

#### 6i. Frontend
- **Reason prompt** (`frontend/src/lib/api.ts`):
  - `ADMIN_CHANGE = /^\/v1\/platform\/(?!two-step)/` on every non-GET (api.ts:7, 163-168). This covers all platform changes, including reveal and reset-two-step. No raw `fetch` to platform paths exists (grep).
  - `lastReason` is module-level and pre-filled into the next prompt (api.ts:8, 164-166). Admins can click OK through stale reasons and ticket notes.
  - The suspend dialog asks a second free-text reason that the log drops ([frontend/src/screens/PlatformAccounts.tsx:160](frontend/src/screens/PlatformAccounts.tsx); see 6a).
- **AdminCodeGate:**
  - Polls every 60 s and on focus ([frontend/src/screens/AdminCodeGate.tsx:20](frontend/src/screens/AdminCodeGate.tsx)).
  - Compares the server's `verifiedUntil` with the device clock (AdminCodeGate.tsx:32), so a skewed clock can hide or show the gate wrongly until the next poll.
- **RevealPhone:**
  - Revealed values are cached in a module-level `Map` for the whole page load, not keyed by admin ([frontend/src/lib/reveal.ts:10-18](frontend/src/lib/reveal.ts)).
  - `signOut` clears only the session and does not reload ([frontend/src/App.tsx:305-309](frontend/src/App.tsx)). On a shared browser, the next admin sees numbers already revealed, with no log row of their own. The numbers also stay visible after the code session expires.

#### 6j. Probable cross-tenant leak: an admin on a shop token
- **Mechanism:**
  - `AuditInterceptor` is scoped and writes an `AuditEntry` with the request tenant's ShopId for every modified `Shop` or `Membership` ([Persistence/Audit.cs:41-55, 79-105](backend/src/GroceryKhata.Api/Persistence/Audit.cs); [Persistence/PersistenceSetup.cs:13-31](backend/src/GroceryKhata.Api/Persistence/PersistenceSetup.cs)).
  - An admin's shop token also carries `platform_admin` (AuthService.cs:432), and TenantMiddleware sets the tenant to that shop ([Identity/TenantMiddleware.cs:44](backend/src/GroceryKhata.Api/Identity/TenantMiddleware.cs)).
  - Platform handlers save through that same request DbContext (PE:548-558 for note, block, unblock, approve and trades; PE:157-158 for people/active).
- **Effect:** another shop's AdminNote, BlockedReason, trades or membership changes are copied into the admin's own shop's `audit_log`. That shop's owner or accountant can then read them through `GET /api/v1/audit` (Audit.cs:117).

#### 6k. Tests
- Only one test per feature covers steps 1–7: AdminLogLockTests, AdminMaskingTests, AdminReasonTests, AdminTwoStepTests, ShopAdminAccessTests (2 tests) and SupportAccessTests (test names in backend/tests).
- Every other test runs with `Auth:AdminTwoStep=false` and `Auth:AdminReasonRequired=false` (ApiFactory.cs:64-66).

### Inferences
- Fix first:
  1. A lockout on `/two-step/verify` and alerts on wrong codes.
  2. Check `RevokedAt` in `SessionVerifiedAsync`, still allowing tokens that were only rotated.
  3. Capture every body and scalar argument, keep the claim and payment ids, and cap or hash data URLs before logging.
  4. Treat a non-status result as success only if `Response.StatusCode < 400`.
  5. Skip the AuditInterceptor, or ignore the tenant, on platform routes.
  6. Mask agent, admin and registration phones and log those GETs.
  7. A keyed hash or a daily off-server anchor of the last hash.
- The arithmetic behind fix 1 is mine, not from a source: with 3 valid codes in 10^6, an attacker who already holds the primary credential at r guesses a second expects success after about 1/(3×10⁻⁶·r) seconds. That is about 1.9 h at 50 guesses a second.

### Gaps
- The binding-failure path (6a) and the cross-tenant audit leak (6j) are inferred from framework behaviour and code paths. I did not run them; the user asked for no test runs.
- I also do not know whether admins really use shop tokens on admin screens.
- Database ownership and grants of `platform_activities` are not in the repo.

## 7. Shop-side accountability: staff and accountant actions

### Takeaway
A backend log of staff edits exists, but owners cannot see it in the app. `AuditInterceptor` records edits and deletes of products, customers, orders, supplier bills, suppliers, shop settings, staff, expenses, supplier orders, godowns and bag types. Owners and accountants can read the newest 200 rows through `GET /api/v1/audit`. No frontend screen calls it. Additions such as new bills are not audited there, because those records carry who and when themselves.

### Cited Findings
- The audited types, and the rule "Modified or Deleted only, when a tenant is set" ([Persistence/Audit.cs:41-55, 77-107](backend/src/GroceryKhata.Api/Persistence/Audit.cs)).
- The class comment says khata entries and stock movements are append-only and carry who and when themselves (Audit.cs:13-17).
- API: owner, plus accountant reads only, newest 200 (Audit.cs:115-138; [Identity/AuthSetup.cs:65-71](backend/src/GroceryKhata.Api/Identity/AuthSetup.cs)).
- The only owner-facing accountability screens are for admins: AdminAccessScreen, AdminNotices and SupportAccessCard (frontend/src/App.tsx and SettingsScreen.tsx diffs). A grep of frontend/src for `v1/audit` finds nothing.
- The admin-detail "view" rows still also go into this shop audit log (PE:467-469).

### Inferences
- A "Who changed what" owner screen on top of `/api/v1/audit` is cheap. It would give owners the same view of their own staff that they now have of the platform team.

### Gaps
- I did not check whether staff limits (`StaffLimits`) or PIN sessions record who acted on shared devices beyond `UserId`.
