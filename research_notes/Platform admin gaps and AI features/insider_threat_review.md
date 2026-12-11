# Insider threat review: how admins, infra, CI or the platform agent could still touch shop data without a trustworthy shop-visible record

Red-team code review of the working tree on 2026-11-29: commit 3b9e152 plus the uncommitted "steps 1–7" changes (two-step for admins, reasons, chained admin log, owner access page and notices, masking with logged reveal, owner-granted support view). Read-only review. No builds, tests, servers or remote connections. No secret values were copied. Path shorthand: `api/` = `backend/src/GroceryKhata.Api/`, `prod/` = `deploy/production/`, `mig/` = `api/Persistence/Migrations/`. Links point to the repo files. Line numbers are from the current working tree.

## 1. Ranked abuse paths: who can read or change shop data without a trustworthy, shop-visible record?

### Takeaway
Steps 1–7 close the "honest admin clicking in the admin panel" gaps well. Every platform POST/PUT/DELETE is logged before it runs, with a reason, and shop-scoped rows reach the owner's page. But everything rests on one Postgres role that owns the database, the log table, its triggers and its hash function. The same server also holds every key that matters: DB passwords, the JWT signing key, data-protection keys and the Aadhaar HMAC key. So anyone at the database, host, deploy or config layer can act outside the log, act as someone else inside it, or rewrite it so the in-app chain check still reports clean. At the admin-panel layer, unlogged search and list reads and user-level actions with no shop id are the main silent paths left.

### Cited Findings
Evidence per path (IDs match the ranked table under Inferences):

- **R1. The DB owner role can switch off the lock and re-chain the log.** The app role is created as a login role and made owner of the whole database ([prod/grocery-khata/init-db.sh:6-7](../../deploy/production/grocery-khata/init-db.sh)). The API connects as that role ([prod/grocery-khata/docker-compose.yml:55](../../deploy/production/grocery-khata/docker-compose.yml)) and runs migrations itself at start-up in production ([docker-compose.yml:57](../../deploy/production/grocery-khata/docker-compose.yml); [api/Program.cs:75-80](../../backend/src/GroceryKhata.Api/Program.cs)). So the same role creates, and therefore owns, the log table, the hash function and the triggers ([mig/20261129120719_AdminLogLocked.cs:44-82](../../backend/src/GroceryKhata.Api/Persistence/Migrations/20261129120719_AdminLogLocked.cs)). The migration's own `Down()` drops all three triggers with plain SQL ([AdminLogLocked.cs:94-101](../../backend/src/GroceryKhata.Api/Persistence/Migrations/20261129120719_AdminLogLocked.cs)). Its `Up()` contains a ready-made loop that renumbers and re-hashes every row ([AdminLogLocked.cs:52-61](../../backend/src/GroceryKhata.Api/Persistence/Migrations/20261129120719_AdminLogLocked.cs)). The hash is plain SHA-256 over the row fields, with no secret ([AdminLogLocked.cs:45-50](../../backend/src/GroceryKhata.Api/Persistence/Migrations/20261129120719_AdminLogLocked.cs)). The in-app check recomputes hashes inside the same database, using that same replaceable function ([api/Shops/PlatformActivity.cs:297-309](../../backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs)). PostgreSQL docs: "Table owners normally bypass row security as well, though a table owner can choose to be subject to row security with ALTER TABLE ... FORCE ROW LEVEL SECURITY" ([PostgreSQL docs: Row Security Policies](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)). The docs only reserve superuser for internally generated constraint triggers ([PostgreSQL mailing-list summary of the ALTER TABLE docs](https://www.postgresql.org/message-id/CAFCRh--VRAHh2D7PsvW1mgRFfx2bqLQH_8asEBTLBn3RDLT7tA%40mail.gmail.com)), so the owner can disable or drop ordinary user triggers like these.
- **R2. Root or Docker access on the shared VPS.** Setup runs as root and opens SSH to the internet. There is no sshd hardening and no fail2ban ([prod/server-setup.sh:2-3, 19-22](../../deploy/production/server-setup.sh)). The older setup script did install fail2ban ([deploy/setup-server.sh:27](../../deploy/setup-server.sh)). Deploys use `root@SERVER` ([prod/deploy.sh:4](../../deploy/production/deploy.sh); [prod/README.md:47, 54](../../deploy/production/README.md); [.github/workflows/deploy.yml:7](../../.github/workflows/deploy.yml)). The documented restore runs `docker compose exec -T db pg_restore -U postgres` with no password ([prod/README.md:75](../../deploy/production/README.md)). The server's `.env` holds the DB admin and app passwords, the JWT signing key, the Aadhaar and bill-link keys and the AI/SMS/payment keys ([prod/grocery-khata/.env.example:8-50](../../deploy/production/grocery-khata/.env.example)). It is root-owned with mode 600 ([server-setup.sh:44-53](../../deploy/production/server-setup.sh)), and the README says to keep a copy elsewhere ([prod/README.md:41-43](../../deploy/production/README.md)). The stack shares the VPS with other apps ([docker-compose.yml:1-2](../../deploy/production/grocery-khata/docker-compose.yml)). The developer PC has an SSH alias to production, and a coding-assistant memory note documents deploying from the PC and from GitHub with a dedicated key (user memory file `hostinger-server-ready.md`, lines 16-18; the IP is deliberately not repeated here).
- **R3. A code or migration deploy can remove checks silently.** `deploy.sh` refuses only *uncommitted* changes ([deploy.sh:17-20](../../deploy/production/deploy.sh)). It ships local `HEAD` via `git archive` ([deploy.sh:25](../../deploy/production/deploy.sh)), so an unpushed commit that nobody reviewed can go live. The only trace is `TAG=<short hash>` in `.env` ([deploy.sh:47](../../deploy/production/deploy.sh)). The Actions workflow is a manual button guarded by `if: confirm == 'DEPLOY' && ref == main` and `environment: production` ([deploy.yml:10-26](../../.github/workflows/deploy.yml)). GitHub docs: `workflow_dispatch` runs against "Branch or tag that received dispatch", and "once the workflow has run at least once, it can be dispatched against any branch or tag via the GitHub API or GitHub CLI" ([GitHub Docs: events that trigger workflows](https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows)). Environment secrets "are only available to workflow jobs that use the environment", and jobs "can only access these secrets after any configured rules (for example, required reviewers) pass". Free-plan users "can only configure environments for public repositories" ([GitHub Docs: managing environments](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment)). Migrations run automatically on start ([docker-compose.yml:57](../../deploy/production/grocery-khata/docker-compose.yml)), though the code comment says production should migrate "at deploy, after a backup" ([Program.cs:77](../../backend/src/GroceryKhata.Api/Program.cs)).
- **R4. Anyone holding the JWT key can act as any owner, or as any admin with DB help.** Tokens are HS256 with one symmetric key from config ([api/Identity/Tokens.cs:189-198](../../backend/src/GroceryKhata.Api/Identity/Tokens.cs); [api/Identity/AuthSetup.cs:45-46](../../backend/src/GroceryKhata.Api/Identity/AuthSetup.cs)). The key sits in `.env` ([.env.example:14](../../deploy/production/grocery-khata/.env.example)), which is passed whole into the API container ([docker-compose.yml:53](../../deploy/production/grocery-khata/docker-compose.yml)). For shop tokens, the per-request check only confirms that the membership, user and shop are active. No session row is required ([api/Identity/TenantMiddleware.cs:80-86](../../backend/src/GroceryKhata.Api/Identity/TenantMiddleware.cs)). Shop audit rows take the user id from the token ([api/Persistence/Audit.cs:100](../../backend/src/GroceryKhata.Api/Persistence/Audit.cs)). Admin powers also need the token's `sid` to be a session row with a fresh code time ([api/Identity/AdminTwoStep.cs:44-68](../../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)). Anyone with DB access can read or set that row. Admin log rows take the admin id from the token ([PlatformActivity.cs:74, 162](../../backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs)).
- **R5. A stolen admin password or SMS session can be turned into full admin.** The code check has no per-account attempt counter or lockout. A wrong code only writes a log line ([AdminTwoStep.cs:107-140, 128](../../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)). The two-step route group has no rate-limit policy ([AdminTwoStep.cs:34](../../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)), unlike SMS sign-in ([api/Identity/Otp.cs:164](../../backend/src/GroceryKhata.Api/Identity/Otp.cs)). Only the global 600/min per-IP limiter applies ([api/Common/Hardening.cs:34-41](../../backend/src/GroceryKhata.Api/Common/Hardening.cs)), plus nginx at 20 r/s with burst 40 ([prod/grocery-khata/nginx.conf:10, 27](../../deploy/production/grocery-khata/nginx.conf)). Each guess is checked against three time steps (current ±1) ([AdminTwoStep.cs:172-179](../../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)). NIST SP 800-63B §5.2.2: "the verifier SHALL limit consecutive failed authentication attempts on a single account to no more than 100" ([NIST SP 800-63-3 source, sec5_authenticators.md](https://raw.githubusercontent.com/usnistgov/800-63-3/nist-pages/sp800-63b/sec5_authenticators.md)). Enrolment is first-come: any admin session may set up the authenticator while none is enabled, and repeating set-up overwrites the secret ([AdminTwoStep.cs:88-104](../../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)).
- **R6. Config switches act as an unlogged back door.** `Auth:AdminTwoStep` and `Auth:AdminReasonRequired` are plain booleans in config ([Tokens.cs:135, 141](../../backend/src/GroceryKhata.Api/Identity/Tokens.cs); [api/Shops/PlatformEndpoints.cs:84](../../backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs); [PlatformActivity.cs:116-117](../../backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs)). The production safety check refuses dev keys, demo data and a superuser DB login. It does not check these switches ([Hardening.cs:49-99](../../backend/src/GroceryKhata.Api/Common/Hardening.cs)), and it skips everything when the environment is Development ([Hardening.cs:87-96](../../backend/src/GroceryKhata.Api/Common/Hardening.cs)). Every phone listed in `Platform:AdminPhones` becomes a **Super** admin at start-up with `AddedByUserId = null`. This leaves only an `ILogger` line and no admin-log row ([PlatformEndpoints.cs:17-20, 603-626](../../backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs)). In Development the seeder and add-admin skip the phone-proof check ([PlatformEndpoints.cs:298, 615-617](../../backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs)). Dev senders that write SMS codes and emails into the log are registered only in Development/Testing ([Otp.cs:119, 148-156](../../backend/src/GroceryKhata.Api/Identity/Otp.cs); [api/Identity/EmailCodes.cs:100, 124-132](../../backend/src/GroceryKhata.Api/Identity/EmailCodes.cs)). The image sets Production ([prod/Dockerfile.api:15-16](../../deploy/production/Dockerfile.api)).
- **R7. Silent reads and user-level actions never reach the owner.** On GETs the recorder logs only routes containing `/shops/{id` (not `/photo`) or starting `/platform/users` ([PlatformActivity.cs:79-112, 84, 98](../../backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs)). `GET /platform/shops?q=` matches any member's phone on 4 or more digits ([PlatformEndpoints.cs:149, 417-424](../../backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs)) and is not logged. The masking file itself notes "Searching by number still works on the server" ([api/Shops/Masking.cs:3-7](../../backend/src/GroceryKhata.Api/Shops/Masking.cs)). Other unlogged GETs:
  - `/billing` ([api/Billing/BillingEndpoints.cs:96](../../backend/src/GroceryKhata.Api/Billing/BillingEndpoints.cs))
  - `/referrals` ([api/Billing/Referrals.cs:21](../../backend/src/GroceryKhata.Api/Billing/Referrals.cs)), which is not in any recorded group
  - `/customer-usage` ([api/Planner/UsageEvents.cs:51](../../backend/src/GroceryKhata.Api/Planner/UsageEvents.cs))
  - registration photos, including an "owner" photo ([api/Agents/ShopRegistrations.cs:160, 176, 359-361](../../backend/src/GroceryKhata.Api/Agents/ShopRegistrations.cs))
  - shop photo ([PlatformEndpoints.cs:151-154](../../backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs))

  A row gets a shop id only when the route has `/shops/{id` or is a claim/payment lookup ([PlatformActivity.cs:125-138](../../backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs)). So reveal, edit name/email, suspend, sign-out, send-reset, remove and unlock (all `/users/{id}`) never show on any owner's page or notice ([api/Shops/PlatformUsers.cs:37-46](../../backend/src/GroceryKhata.Api/Shops/PlatformUsers.cs); [PlatformEndpoints.cs:164](../../backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs)). Reveal needs only "any admin" and allows 20 an hour per admin ([PlatformUsers.cs:46, 83-105](../../backend/src/GroceryKhata.Api/Shops/PlatformUsers.cs)). Only super admins can read the platform log ([PlatformEndpoints.cs:143-147](../../backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs)).
- **R8. Backups are an unaccountable bulk copy.** A nightly `pg_dump` runs as the superuser in custom format, compressed but not encrypted, kept 14 days in `./backups` on the same VPS ([prod/grocery-khata/backup.sh:6-13](../../deploy/production/grocery-khata/backup.sh); [docker-compose.yml:89-100](../../deploy/production/grocery-khata/docker-compose.yml)). The admin-log CSV is kept 400 days, on the same box ([backup.sh:15-23](../../deploy/production/grocery-khata/backup.sh)). The README suggests `scp root@SERVER:/opt/grocery-khata/backups/*.dump ./backups/` to a PC ([prod/README.md:68-71](../../deploy/production/README.md)). The older setup had age encryption, an rclone off-site remote and a heartbeat URL ([deploy/setup-server.sh:27, 81-91](../../deploy/setup-server.sh); [deploy/env.example:46-52](../../deploy/env.example)). The Docker path dropped all three.
- **R9. Platform-wide edits and agent approvals are invisible to shops.** Master-item and menu edits are recorded with no shop id ([api/Catalogue/MasterItems.cs:132-139](../../backend/src/GroceryKhata.Api/Catalogue/MasterItems.cs); [api/Catalogue/MenuNodes.cs:73-78](../../backend/src/GroceryKhata.Api/Catalogue/MenuNodes.cs)). They are gated by `shops.open`, not the defined `catalogue` permission ([api/Shops/PlatformRoles.cs:21](../../backend/src/GroceryKhata.Api/Shops/PlatformRoles.cs)). Approving an agent "extend trial" proposal changes the shop's subscription through `/agent/suggestions/{id}/approve`, so the log row has no shop id ([api/Billing/SubscriptionWatch.cs:171-178, 193-219](../../backend/src/GroceryKhata.Api/Billing/SubscriptionWatch.cs)).
- **R10. The platform agent is a silent reader with tenant-switch power.** The daily job reads every active shop, all subscriptions and all payments ([SubscriptionWatch.cs:101-110](../../backend/src/GroceryKhata.Api/Billing/SubscriptionWatch.cs)). It sets each shop's tenant scope to count bills ([SubscriptionWatch.cs:158-163](../../backend/src/GroceryKhata.Api/Billing/SubscriptionWatch.cs)) and writes proposals that are not in the chain ([SubscriptionWatch.cs:146-151](../../backend/src/GroceryKhata.Api/Billing/SubscriptionWatch.cs)).
- **R11. Shop-side insiders.** See section 6. The audit table is mutable, PIN attribution is weak, and bulk updates bypass the interceptor.
- **R12. Co-hosted apps on the shared `edge` network.** The web container joins the shared `edge` network ([docker-compose.yml:80-84, 112-114](../../deploy/production/grocery-khata/docker-compose.yml)). nginx trusts `X-Forwarded-For` from any private range ([nginx.conf:4-8](../../deploy/production/grocery-khata/nginx.conf)).

### Inferences
Ranked by realism × impact × invisibility for a 1–5 person company:

| # | Path | What the attacker gains | Record left / who could notice | Cheapest fix |
|---|---|---|---|---|
| R1 | Anyone with the app DB password (on the server, in the API container env, in a deploy) runs `ALTER TABLE platform_activities DISABLE TRIGGER …`, deletes or edits rows, re-runs the migration's re-chain loop, re-enables the triggers. They also edit shop tables directly with `SET app.shop_id` (FORCE RLS only filters by a setting the session sets itself) | Erase or alter any admin action. Change any shop's data with no audit row (direct SQL skips the EF audit interceptor) | In-app check says clean. Only old nightly CSVs or dumps on the same box differ, and nothing compares them. Owner emails (if any were sent) survive. Nobody notices | Split roles: a non-login owner role runs migrations at deploy. The app role gets DML only, with `INSERT, SELECT` only on the log. Plus a daily outside anchor (section 2). ~1 day |
| R2 | Root/Docker on the VPS: stolen founder PC or SSH key, CI key, hosting-panel account, compromised co-hosted app with Docker access | Everything: `.env` secrets, DB as `postgres` via `docker exec`, data-protection keys (→ admin TOTP secrets), backups | sshd/journald and container logs on the same box, which root can wipe or rotate. Nobody else sees them | Named SSH users, no root login, keys on hardware tokens, fail2ban. Ship auth, Docker and Caddy logs off-box. Outside anchor. ~1 day |
| R3 | A deploy that drops triggers in a migration, skips `RecordsActivity`, adds a hidden endpoint or flips a switch, via an unpushed local commit or a dispatch from another branch | Durable, silent removal of every app-level control | Commit hash in `.env`. Actions run history if CI was used. Git history only if pushed. Owners and other admins see nothing | Deploy only from CI on protected `main`. `deploy.sh` refuses commits not on `origin/main`. Write a "deploy" row into the chain and email all admins. Migrations at deploy, not on start. ~0.5–1 day |
| R4 | JWT key holder mints owner tokens (works 30 min each, unlimited count) or admin tokens using a live `sid` | Act as the owner. The shop audit says the owner did it. Act as admin X, and the admin log blames X | Misattributed rows. The victim may notice "I didn't do that" but can't prove it | Require a live, unrevoked session row for every token (cache it). Show owners an "active devices / new sign-in" list and alert. Rotate the key after staff changes. ~1 day |
| R5 | Stolen admin password or SIM-swap SMS session, then brute-force the 6-digit code, or enrol first on a new or reset admin | Full admin under the victim's name | "Wrong admin code" log lines only, and a long attack rotates them away (5×10 MB cap). No alert | Per-user failure counter (e.g. 5 wrong → lock 15 min plus alert). Rate-limit the group. Write set-up, verify and reset events into the chain. ~0.5 day |
| R6 | Edit `.env`: `Auth__AdminTwoStep=false`, `Auth__AdminReasonRequired=false`, a new `Platform__AdminPhones__N`, or `ASPNETCORE_ENVIRONMENT=Development`; then restart | Admin with no second factor or reasons. A new **Super** admin with no log row. Dev mode skips the safety checks | Admins list shows "added by: blank". `ILogger` line only | Refuse these settings in Production. On start-up write a chained `system:config` row listing security settings and config-seeded admins, and email admins. Seed only when no admin exists. ~0.5 day |
| R7 | Any admin unmasks owner or staff phones via unlogged shop search (~60 queries per number, since the last 4 digits are shown); browses billing, referrals, usage, registration owner photos; reveals or edits users | Phone numbers without the logged reveal. Silent profiling | None for searches and those GETs. User actions are visible to super admins only, never to the shop | Log every platform GET with its query string. Treat digit search as a reveal (permission plus limit). Copy `/users/{id}` rows to every shop the user belongs to. ~0.5–1 day |
| R8 | Copy a nightly dump off the box (as the README itself suggests) | Every shop's full data, offline, forever | SSH log at most | Encrypt dumps to an offline age public key. Push to a WORM bucket in India. Stop routine laptop copies. ~0.5 day |
| R9 | Edit master items or menu for a whole trade; approve agent trial extensions | Change what every shop of a trade sees or sells. Change a plan | Platform log (super only). No shop notice | Per-trade change feed plus in-app notice. Attach the shop id to agent approvals. Enforce `catalogue`. ~0.5 day |
| R10 | Background "agent" (rule-based today) reads every shop via tenant switching; a future LLM agent built the same way would too | Cross-shop reads with no actor | Job-run row only | Give the job a `system:` actor and write one daily summary row. Any LLM agent goes through the same recorded endpoints, with its own least-privilege admin identity and human approval for writes |
| R11 | Shop helper or accountant edits | See section 6 | Owner sees the audit page, but rows are mutable and PIN identity is weak | See section 6 |
| R12 | A compromised co-hosted app on the `edge` network sends requests straight to the web container with forged `X-Forwarded-For` | Forged client IPs in logs and per-IP limits | Misleading IPs | Trust only the Caddy container's address in `set_real_ip_from` |

- Steps 1–7 are real progress for the honest-admin case. In-panel mutations are logged before running ([PlatformActivity.cs:157-170](../../backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs)), reasons are captured, shop-scoped rows reach the owner, and the support view needs the owner's consent. The ranked gaps sit below or beside the admin panel, not in it.

### Gaps
- Not visible from code: whether `DEPLOY_SSH_KEY` is a repository secret or a `production` environment secret, whether the repo is private, whether `main` has branch protection, and how many people have write access. GitHub was not queried, per the no-remote-hosts rule.
- I could not verify the live server: actual `.env` values (e.g. whether `Email__SmtpHost`, `Auth__*` or `ASPNETCORE_ENVIRONMENT` are set), who has SSH or hosting-panel access, sshd settings, journald and rsyslog retention, and whether `log_statement` or pgaudit are set.
- The ~60-query unmasking estimate and the brute-force timings are my own arithmetic (section 4), not measured.

## 2. Database layer: can the app role defeat the log triggers and re-chain? What would an outside anchor cost? Who holds the Postgres superuser password?

### Takeaway
Yes. The app role owns the database, so it owns the log table, the hash function and the triggers. The role can disable or drop the triggers, edit or delete rows, recompute the whole chain with the migration's own loop, and even replace the hash function the checker uses. The superuser password sits in the server `.env` and in three containers' environments, including the API's. A daily outside anchor is the cheap fix: chain head and per-shop head emailed, written to object-locked storage in India, and optionally published. It costs about one developer-day and almost nothing per month.

### Cited Findings
- Ownership chain:
  - `CREATE ROLE khata_app LOGIN …; CREATE DATABASE grocery_khata OWNER khata_app` ([init-db.sh:6-7](../../deploy/production/grocery-khata/init-db.sh)). The comment says the app "signs in as a normal role (not a superuser), so row-level security applies" ([init-db.sh:2-3](../../deploy/production/grocery-khata/init-db.sh)).
  - Production migrates on start as that role ([docker-compose.yml:55-57](../../deploy/production/grocery-khata/docker-compose.yml); [Program.cs:75-80](../../backend/src/GroceryKhata.Api/Program.cs)).
  - The production safety check only refuses a *superuser* login, not an *owner* login ([Hardening.cs:72-79](../../backend/src/GroceryKhata.Api/Common/Hardening.cs)).
- Log protections, all owned by the same role:
  - The chain trigger takes an advisory lock and sets `seq`, `prev_hash` and `hash` ([AdminLogLocked.cs:63-74](../../backend/src/GroceryKhata.Api/Persistence/Migrations/20261129120719_AdminLogLocked.cs)).
  - Lock triggers raise on UPDATE, DELETE and TRUNCATE ([AdminLogLocked.cs:76-81](../../backend/src/GroceryKhata.Api/Persistence/Migrations/20261129120719_AdminLogLocked.cs)).
  - The hash function is `IMMUTABLE` SQL with no key ([AdminLogLocked.cs:45-50](../../backend/src/GroceryKhata.Api/Persistence/Migrations/20261129120719_AdminLogLocked.cs)).
  - The re-chain loop is in the migration ([AdminLogLocked.cs:52-61](../../backend/src/GroceryKhata.Api/Persistence/Migrations/20261129120719_AdminLogLocked.cs)).
  - The check is SQL inside the same DB, calling `platform_activity_hash(...)` ([PlatformActivity.cs:300-307](../../backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs)), and is exposed to super admins as `GET /activity/check` ([PlatformEndpoints.cs:146-147](../../backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs)).
- Row-level security is enabled *and forced* on shop tables, with the policy `shop_id = current_setting('app.shop_id')` ([api/Persistence/MigrationExtensions.cs:16-20](../../backend/src/GroceryKhata.Api/Persistence/MigrationExtensions.cs)). The app sets that setting itself on every connection ([api/Persistence/Interceptors/Interceptors.cs:92-120](../../backend/src/GroceryKhata.Api/Persistence/Interceptors/Interceptors.cs)). PostgreSQL: superusers and `BYPASSRLS` roles "always bypass the row security system". Owners bypass "normally", unless FORCE is set ([PostgreSQL docs](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)).
- Timestamps in the chain come from the app clock (`CreatedAt = now` in an EF interceptor) ([Interceptors.cs:70-77](../../backend/src/GroceryKhata.Api/Persistence/Interceptors/Interceptors.cs)). The trigger hashes `NEW.created_at` as supplied ([AdminLogLocked.cs:71](../../backend/src/GroceryKhata.Api/Persistence/Migrations/20261129120719_AdminLogLocked.cs)).
- Postgres logs only statements over 1 s (`log_min_duration_statement=1000`). No DDL or connection logging is configured ([docker-compose.yml:16-33](../../deploy/production/grocery-khata/docker-compose.yml)).
- Existing partial anchors:
  - Nightly admin-log CSV (with `prev_hash`, `hash`) kept 400 days, and dumps kept 14 days, both in `./backups` on the same VPS and written by the superuser ([backup.sh:8-23](../../deploy/production/grocery-khata/backup.sh)).
  - Owner emails for "big changes" ([PlatformActivity.cs:188-208](../../backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs); [api/Shops/ShopNotices.cs:50-99](../../backend/src/GroceryKhata.Api/Shops/ShopNotices.cs)). These go only to owners with a verified email ([ShopNotices.cs:61](../../backend/src/GroceryKhata.Api/Shops/ShopNotices.cs)) and only if SMTP is configured ([EmailCodes.cs:124-132](../../backend/src/GroceryKhata.Api/Identity/EmailCodes.cs)). The production `.env.example` has no `Email__*` keys at all ([prod/grocery-khata/.env.example:1-50](../../deploy/production/grocery-khata/.env.example)). With no sender registered, the email step throws inside a try/catch and only logs a warning ([ShopNotices.cs:93-98](../../backend/src/GroceryKhata.Api/Shops/ShopNotices.cs)).
- Where the superuser password lives:
  - Set as `POSTGRES_PASSWORD: ${DB_ADMIN_PASSWORD}` in `/opt/grocery-khata/.env` ([docker-compose.yml:11-12](../../deploy/production/grocery-khata/docker-compose.yml); [.env.example:8-10](../../deploy/production/grocery-khata/.env.example)), generated at setup, root-owned, mode 600 ([server-setup.sh:44-53](../../deploy/production/server-setup.sh)).
  - Given to the backup container as `PGPASSWORD` ([docker-compose.yml:93](../../deploy/production/grocery-khata/docker-compose.yml)).
  - Passed into the **API** container through `env_file: .env` ([docker-compose.yml:53](../../deploy/production/grocery-khata/docker-compose.yml)).
  - Copied "somewhere safe" per the README ([prod/README.md:41-43](../../deploy/production/README.md); [server-setup.sh:60](../../deploy/production/server-setup.sh)).
  - A local demo stack keeps its own `.env` with the same key names (untracked, values not inspected): `deploy/demo/.env`.
- Write-once storage exists off the shelf: in S3 Object Lock compliance mode a protected object version "can't be overwritten or deleted by any user, including the root user" until retention ends ([AWS: S3 Object Lock](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html)).
- Research on tamper-evident logs treats the logger as untrusted. Hash chains (Schneier–Kelsey style) need outside auditors holding commitments to detect rewriting ([Crosby & Wallach, USENIX Security 2009](https://www.usenix.org/conference/usenixsecurity09/technical-sessions/presentation/efficient-data-structures-tamper-evident); [slides](https://static.usenix.org/events/sec09/tech/slides/crosby.pdf)).

### Inferences
- **How a rewrite works:** connect as the app role (password from `.env` or the API container env) → `ALTER TABLE platform_activities DISABLE TRIGGER platform_activities_no_change` → `DELETE`/`UPDATE` rows → re-run the migration's renumber and re-hash loop → `ENABLE TRIGGER`. `GET /activity/check` then returns `FirstBroken = null`. Simpler still: delete only the newest N rows. A shorter chain is perfectly valid without an outside head. `CREATE OR REPLACE FUNCTION platform_activity_hash` could also make the checker agree with anything. I did not run these (read-only constraint). They follow from ownership and the PostgreSQL rules cited above.
- **Direct shop-data edits** by the same role need only `SELECT set_config('app.shop_id', '<shop>', false)`. FORCE RLS stops cross-shop bugs, not the role itself. No audit row is written, because auditing is an EF interceptor, not a DB trigger.
- **Superuser password exposure:** anyone with root, the `docker` group (`docker inspect` shows env), a shell or RCE inside the API container, or the off-server copy of `.env`. The README's passwordless `docker compose exec … -U postgres` implies local socket access inside the db container needs no password at all.
- **Cheapest DB hardening (≈1 day):**
  1. Create `khata_owner` (NOLOGIN, or used only by the deploy step) to own the DB and all objects. Migrations run at deploy with its credentials, which are kept off the running API.
  2. `khata_app` gets only `SELECT/INSERT/UPDATE/DELETE` on app tables and only `INSERT, SELECT` on `platform_activities`. As a non-owner it cannot disable triggers, drop policies or turn off FORCE RLS.
  3. Give backups a `pg_read_all_data` role instead of the superuser.
  4. Stop passing the whole `.env` to the API (list only the variables it needs).
- **Outside anchor options:**

  | Option | One-time effort | Recurring cost | What it buys |
  |---|---|---|---|
  | Daily chain head (`seq`, `hash`, row count) emailed to every admin and one personal mailbox outside the company domain | ~0.5 day (needs SMTP, which is missing from the prod template) | ₹0 | Any later rewrite of earlier rows is provable |
  | Each owner email/notice carries that shop's latest `seq` and short hash ("receipt no."), also shown on "Who opened my shop" | ~0.5 day | ₹0 | The owner holds their own anchor |
  | Daily CSV plus head to an S3 Object Lock bucket in Mumbai (an India copy for CERT-In/DPDP), from a separate cloud account whose root login is not on the server; the server holds a put-only key | ~1 day | Storage in megabytes, negligible next to the VPS (exact pricing not fetched) | Removal is impossible even for a server or cloud admin |
  | Publish the daily head hash publicly (public repo, status page, or a free timestamping service) | ~0.5 day | ₹0 | Third parties hold copies, so rewriting history needs collusion with the world |

  Add a dead-man's switch (alert when the daily anchor doesn't arrive). The old setup already had a heartbeat URL setting ([deploy/env.example:52](../../deploy/env.example)). A compromised server can stop anchoring, but cannot quietly rewrite history before the last anchor.

### Gaps
- I did not test whether the app role can `ALTER TABLE … DISABLE TRIGGER` on this exact build. The conclusion rests on ownership plus PostgreSQL docs and mailing-list summaries. The docs' wording on constraint triggers is disputed in a 2025 mailing-list thread, but that dispute concerns FK constraint triggers, not user triggers like these.
- Exact S3 Mumbai pricing was not fetched.

## 3. Server, Docker, logs and CI/CD: who can act on the host, what is logged, and can a deploy silently remove checks?

### Takeaway
Production is one shared VPS where deploys run as root, over an SSH port open to the internet. Both the developer PC and the GitHub Actions key (by the workflow's own example) reach root. HTTP access logging at the edge is off. Container logs are capped at 50 MB each. Nothing about a deploy reaches owners, other admins or the chained log. Any deploy, or any `.env` edit plus restart, can remove or switch off app-level checks, and the only trace is a commit hash in `.env` and CI history.

### Cited Findings
- Access:
  - "One-time setup … run as root". The firewall allows OpenSSH, HTTP and HTTPS. No sshd hardening, no fail2ban ([server-setup.sh:2-3, 15-22](../../deploy/production/server-setup.sh)). The older script installed fail2ban and age ([deploy/setup-server.sh:27](../../deploy/setup-server.sh)).
  - Deploy target in docs and examples is `root@SERVER` ([deploy.sh:4](../../deploy/production/deploy.sh); [README.md:47, 54](../../deploy/production/README.md); [deploy.yml:7](../../.github/workflows/deploy.yml)).
  - The workflow writes the key and runs `ssh-keyscan` on every run, so it trusts whatever host key it sees first ([deploy.yml:42-52](../../.github/workflows/deploy.yml)).
- Logs:
  - Caddy has no `log` directive in the global file or the site file ([prod/proxy/Caddyfile:1-7](../../deploy/production/proxy/Caddyfile); [prod/proxy/sites/grocery-khata.caddy:2-9](../../deploy/production/proxy/sites/grocery-khata.caddy)). Caddy access logs are enabled by the `log` directive and are off otherwise ([Caddy community: enable access logs](https://caddy.community/t/enable-access-logs-globally-on-all-sites-using-caddyfile/14363); [Caddy docs (log directive)](https://caddyserver.com/docs/caddyfile/directives/log)).
  - Every container uses the `json-file` log driver at `max-size 10m, max-file 5` ([docker-compose.yml:47-49](../../deploy/production/grocery-khata/docker-compose.yml); [proxy/docker-compose.yml:22-24](../../deploy/production/proxy/docker-compose.yml)).
  - These security events exist only as `ILogger` lines: wrong admin code, code typed, authenticator reset ([AdminTwoStep.cs:128, 138, 154](../../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)); suspend reason ([PlatformUsers.cs:168](../../backend/src/GroceryKhata.Api/Shops/PlatformUsers.cs)); config-seeded admin ([PlatformEndpoints.cs:622](../../backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs)).
- Deploys:
  - `deploy.sh` checks only for uncommitted changes, ships `git archive HEAD`, copies the compose, nginx, init and backup files over the live ones, sets `TAG` and runs `docker compose up -d` ([deploy.sh:17-49](../../deploy/production/deploy.sh)).
  - Actions deploy: a manual button, `confirm == 'DEPLOY'`, `ref == main`, `environment: production`, concurrency group ([deploy.yml:10-26](../../.github/workflows/deploy.yml)).
  - CI builds and tests on PRs and on pushes to `main` ([.github/workflows/ci.yml:3-6](../../.github/workflows/ci.yml)).
  - GitHub dispatch and environment rules are as cited in section 1, R3.
- Shared host: the stack runs "on a KVM 4 VPS … shared with other apps" ([docker-compose.yml:1-2](../../deploy/production/grocery-khata/docker-compose.yml)). The `edge` network is shared with other apps' web containers ([docker-compose.yml:80-84, 112-114](../../deploy/production/grocery-khata/docker-compose.yml)). nginx trusts `X-Forwarded-For` from 10/8, 172.16/12 and 192.168/16 ([nginx.conf:4-8](../../deploy/production/grocery-khata/nginx.conf)).

### Inferences
- **Who can SSH:** whoever holds a key for the root account. That includes at least the developer PC (SSH alias per the memory note) and the GitHub deploy key. Holding either means full control: `.env`, the DB as `postgres`, `/keys`, backups, and stopping or editing logs.
- **The hosting control panel** (browser console, root password reset, snapshots) is another root path. Its 2FA and membership should be checked.
- **An AI coding agent running on the developer PC** (with shell access and the SSH alias) is technically able to reach production as root. Today only an instruction in a memory note ("ask before deploying") holds it back.
- **Retention in practice:**
  - No edge access log exists.
  - nginx access lines go to stdout, i.e. Docker logs. This is standard for the official nginx image but not verified here.
  - API logs roll over at 50 MB, so on a busy day, or during a noisy attack, history may cover only days.
  - Server auth logs use Ubuntu defaults on the same disk.
  - None of this meets CERT-In's 180-day rolling retention for "all ICT systems" (section 8), and root can erase all of it.
- **A deploy can silently remove checks.** A migration can drop the log triggers (as `Down()` shows). Code can drop `.RecordsActivity()` from a group, set defaults to false, or add an unlogged endpoint. `.env` edits flip `Auth__*` switches or add admin phones. Owners see nothing. Other admins see nothing unless they read git or Actions history. Deploys are not logged anywhere an owner can see.
- **Branch dispatch:** with repository-level secrets, a collaborator could push a branch whose workflow drops the `main` guard and dispatch it. Whether that works depends on secret scope and plan.
- **Cheapest fixes (≈1–1.5 days):**
  1. A named Linux user per person, with `PermitRootLogin no` and `PasswordAuthentication no`. Restore fail2ban.
  2. The deploy key gets a non-root user (note: `docker` group membership is still root-equivalent), or a forced command in `authorized_keys` that only runs the deploy script.
  3. Make `deploy.sh` refuse any `HEAD` not on `origin/main`, and make CI the only deploy path.
  4. On every release, insert a chained `system:deploy` row (commit, who triggered it) and email all admins. Optionally publish a public changelog.
  5. Add a Caddy `log` directive, and ship journald, Docker and Caddy logs off the box (a second small VPS or a log service with an India copy) for ≥180 days.
  6. Narrow `set_real_ip_from` to the Caddy container.

### Gaps
- Live sshd config, the authorized key list, hosting-panel users, journald/rsyslog retention, Actions log retention, branch protection and secret scope were all unchecked (no remote access allowed).

## 4. Admin authentication: token lifetimes, TOTP guessing, where secrets and keys live, lost-phone recovery, and revocation

### Takeaway
Admin powers are well scoped in time: 8 hours per code, 30 minutes idle, and role and permissions are re-read on every request. Removal and role changes bite at once. But the 6-digit code can be guessed with no per-account limit. Enrolment is first-come. Sign-out and password change leave admin powers alive for up to 30 minutes. TOTP secrets can be decrypted by anyone holding both the DB and the unencrypted key volume. If the only super admin loses their phone, the only recovery is an unlogged edit of config or the DB.

### Cited Findings
- **Lifetimes:** access token 30 min, refresh token 90 days, for everyone including admins ([Tokens.cs:102, 111](../../backend/src/GroceryKhata.Api/Identity/Tokens.cs); [api/appsettings.json:13-20](../../backend/src/GroceryKhata.Api/appsettings.json)). Admin powers also need the session's `AdminVerifiedAt` within 8 h and activity within 30 min ([Tokens.cs:138, 144](../../backend/src/GroceryKhata.Api/Identity/Tokens.cs); [AdminTwoStep.cs:44-68](../../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)). These carry over when the refresh token rotates ([api/Identity/AuthService.cs:427-429](../../backend/src/GroceryKhata.Api/Identity/AuthService.cs)).
- **Guessing:**
  - No failure counter or lockout on verify, just a log line ([AdminTwoStep.cs:107-140](../../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)).
  - No rate-limit policy on the two-step group ([AdminTwoStep.cs:34](../../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)). Only the global per-IP limiter applies, default 600/min ([Hardening.cs:34-41](../../backend/src/GroceryKhata.Api/Common/Hardening.cs)), plus nginx 20 r/s, burst 40 ([nginx.conf:10, 27](../../deploy/production/grocery-khata/nginx.conf)).
  - Three valid steps per guess ([AdminTwoStep.cs:172-179](../../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)). Replay of a used step is blocked ([AdminTwoStep.cs:126](../../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)).
  - NIST 800-63B §5.2.2 caps consecutive failures at 100 per account, and §5.1.4.2 requires OTP verifiers to rate-limit ([NIST SP 800-63-3 source](https://raw.githubusercontent.com/usnistgov/800-63-3/nist-pages/sp800-63b/sec5_authenticators.md)). The Rev. 4 page keeps a "SHALL implement a rate-limiting mechanism" rule ([NIST SP 800-63B-4](https://pages.nist.gov/800-63-4/sp800-63b/authenticators)).
- **Enrolment:** set-up is allowed while `TotpEnabledAt` is null and overwrites any pending secret ([AdminTwoStep.cs:88-104](../../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)). Any super admin can reset another admin, which reopens set-up ([AdminTwoStep.cs:143-156](../../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)). Set-up and verify are not in the chained log, because that group has no `RecordsActivity` ([AdminTwoStep.cs:34-39](../../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)).
- **Where the secrets live:**
  - The TOTP secret is stored in `users.totp_secret` ([mig/20261129112054_AdminTwoStep.cs:26-30](../../backend/src/GroceryKhata.Api/Persistence/Migrations/20261129112054_AdminTwoStep.cs)), protected by ASP.NET Data Protection ([AdminTwoStep.cs:97, 124](../../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)).
  - Keys are persisted to `DataProtection:KeysPath` ([api/Planner/WhatsAppSignup.cs:189-193](../../backend/src/GroceryKhata.Api/Planner/WhatsAppSignup.cs)), which is `/keys` on the `api-keys` volume ([docker-compose.yml:59, 64, 117-118](../../deploy/production/grocery-khata/docker-compose.yml); [Dockerfile.api:19-21](../../deploy/production/Dockerfile.api)).
  - Microsoft: "If you specify an explicit key persistence location, the data protection system deregisters the default key encryption at rest mechanism. Consequently, keys are no longer encrypted at rest" ([Microsoft Learn: key encryption at rest](https://learn.microsoft.com/en-us/aspnet/core/security/data-protection/implementation/key-encryption-at-rest?view=aspnetcore-9.0)).
  - Backups dump only the DB ([backup.sh:8](../../deploy/production/grocery-khata/backup.sh)).
- **Recovery:** reset needs `PlatformSuper` ([AdminTwoStep.cs:38-39](../../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)), and that policy needs a verified code ([PlatformEndpoints.cs:84](../../backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs)). One super admin is allowed. The guard only stops removing the *last* one ([PlatformEndpoints.cs:383-387](../../backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs)). There are no recovery codes in the code. `Auth:AdminTwoStep` can be turned off by config ([Tokens.cs:135](../../backend/src/GroceryKhata.Api/Identity/Tokens.cs)).
- **Revocation:**
  - Sign-out sets `RevokedAt` only ([AuthService.cs:251-265](../../backend/src/GroceryKhata.Api/Identity/AuthService.cs)). So do password change ([api/Identity/Profile.cs:77-80](../../backend/src/GroceryKhata.Api/Identity/Profile.cs)), revoke-all ([AuthService.cs:454-459](../../backend/src/GroceryKhata.Api/Identity/AuthService.cs)) and admin "sign out user" ([PlatformUsers.cs:248-249](../../backend/src/GroceryKhata.Api/Shops/PlatformUsers.cs)).
  - `SessionVerifiedAsync` looks up the session without checking `RevokedAt` ([AdminTwoStep.cs:52-53](../../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)). Verify does check it ([AdminTwoStep.cs:113](../../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)).
  - Admin removal and role change take effect on the next request, because permissions are re-read from the DB ([api/Shops/PlatformRoles.cs:43-57](../../backend/src/GroceryKhata.Api/Shops/PlatformRoles.cs); [PlatformEndpoints.cs:78-82](../../backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs)). The code is also cleared ([PlatformEndpoints.cs:352, 373](../../backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs); [AdminTwoStep.cs:159-161](../../backend/src/GroceryKhata.Api/Identity/AdminTwoStep.cs)).
  - Admins cannot be suspended. Their admin role must be removed first ([PlatformUsers.cs:236-246](../../backend/src/GroceryKhata.Api/Shops/PlatformUsers.cs)). Shop users lose shop access at once on suspension, because the user's active flag is checked each request ([TenantMiddleware.cs:85](../../backend/src/GroceryKhata.Api/Identity/TenantMiddleware.cs)).

### Inferences
- **Brute-force arithmetic:** p ≈ 3/10⁶ per guess, so about 333,000 guesses are expected. At the binding 600/min per IP that is about 9 h from one IP, or under 1 h from 10 IPs. The attacker first needs the admin's password (lockout after 5 wrong, [Tokens.cs:114](../../backend/src/GroceryKhata.Api/Identity/Tokens.cs)) or an SMS session (SIM-swap). That many warning lines would exceed the 50 MB API log cap, so the attack also flushes earlier evidence.
- **Enrolment race:** a newly added admin, a config-seeded admin, or an admin just reset is enrollable by whoever first holds their password or SMS session.
- **Revocation answer:**

  | Event | Admin powers end on every device? |
  |---|---|
  | Admin removed | Yes, at once |
  | Role changed | Yes, at once |
  | Authenticator reset | Yes, at once |
  | Sign-out | No: each device keeps admin powers until its access token expires (≤30 min) |
  | Password change | No: same ≤30-min window |
  | Suspension | Not applicable (admins can't be suspended) |

  The ≤30-min window also applies to non-admin shop powers after sign-out or password change, because shop tokens are not bound to a session.
- **TOTP secret exposure:** root on the host (keys volume) plus DB read gives every admin's TOTP seed, so codes can be generated for any admin and their actions are attributed to the victim. Losing the `api-keys` volume (it is not backed up) makes every seed undecryptable. Then no one can pass two-step, and the only way back is the unlogged config switch.
- **Break-glass today = `Auth__AdminTwoStep=false` or a DB edit.** Neither leaves a chained row or an alert.
- **Cheapest fixes (≈1 day total):**
  1. Per-user failed-code counter (e.g. 5 → 15-min lock) plus `RequireRateLimiting(auth)` on the group, plus an email to all admins.
  2. Check `RevokedAt == null` in `SessionVerifiedAsync`, and clear `AdminVerifiedAt` on sign-out and revoke-all.
  3. Chain the set-up, verify, reset and lock events. Email all admins on reset.
  4. Ten one-time recovery codes, hashed. Always at least 2 super admins.
  5. A documented break-glass that writes a chained `system:break_glass` row and emails everyone on start-up.
  6. Make the production safety check refuse `AdminTwoStep=false` and `AdminReasonRequired=false`.
  7. Optionally use passkeys for admins, and a shorter refresh lifetime for admin accounts.

### Gaps
- No working code was run. Real timings depend on network latency and whether a WAF or provider blocks bursts.

## 5. Powers that bypass the shop-facing record (support view, exports/backups, catalogue edits, platform agent, field agents/Aadhaar, demo/seed, dev senders)

### Takeaway
The owner-granted support view is the best-designed path: consent needed, read-only, small, and logged as "viewed" on the owner's page. Gaps elsewhere: backups are a full, unencrypted, unrecorded copy; catalogue and menu edits hit whole trades with no shop notice; the platform agent reads every shop with no actor identity (it is rule-based, not an LLM); the Aadhaar pseudonym is reversible by anyone holding the `.env` key. Demo seeding and dev senders are gated well, except through the Development-environment flip.

### Cited Findings
- **Support view:**
  - The owner turns it on for 1–24 h or off ([api/Shops/SupportAccess.cs:30-48](../../backend/src/GroceryKhata.Api/Shops/SupportAccess.cs)).
  - The platform view needs `support` permission and an active grant ([SupportAccess.cs:50-64](../../backend/src/GroceryKhata.Api/Shops/SupportAccess.cs)). It returns 20 bills, 50 items and the top 20 dues, with customer **names in clear** and masked phones ([SupportAccess.cs:70-78](../../backend/src/GroceryKhata.Api/Shops/SupportAccess.cs)). It is logged as a `/shops/{id}/support-view` view ([PlatformActivity.cs:84-96](../../backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs)).
  - Grant and revoke use `ExecuteUpdate` ([SupportAccess.cs:41, 46](../../backend/src/GroceryKhata.Api/Shops/SupportAccess.cs)). The shop audit interceptor only sees tracked entity changes ([Audit.cs:84-86](../../backend/src/GroceryKhata.Api/Persistence/Audit.cs)).
- **Shop detail** writes both a platform "viewed" row and a shop audit "view" row ([PlatformEndpoints.cs:467-469](../../backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs)). Admin changes to a shop write a shop audit row after commit, in a separate scope ([PlatformEndpoints.cs:557-566](../../backend/src/GroceryKhata.Api/Shops/PlatformEndpoints.cs)).
- **Exports:** no platform bulk-export endpoint was found. The bulk paths are the backups ([backup.sh:6-23](../../deploy/production/grocery-khata/backup.sh)) and direct DB access. The README recommends copying dumps to a PC ([README.md:70-71](../../deploy/production/README.md)).
- **Catalogue:** master-item add, change, import and suggestion approval ([MasterItems.cs:132-139](../../backend/src/GroceryKhata.Api/Catalogue/MasterItems.cs)), and menu put/reset/picture ([MenuNodes.cs:73-78](../../backend/src/GroceryKhata.Api/Catalogue/MenuNodes.cs)), all need `PlatformOpenShop`. The public menu is read by "every shop's app (and its online store)" ([MenuNodes.cs:69-71](../../backend/src/GroceryKhata.Api/Catalogue/MenuNodes.cs)). These rows have no shop id ([PlatformActivity.cs:125-138](../../backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs)).
- **Platform agent (`SubscriptionWatch`):**
  - "Rules, not guesses … reads totals only … never customers or khata lines … sends nothing to shops" ([SubscriptionWatch.cs:55-59](../../backend/src/GroceryKhata.Api/Billing/SubscriptionWatch.cs)).
  - Runs daily at 9:30 IST ([SubscriptionWatch.cs:62-90](../../backend/src/GroceryKhata.Api/Billing/SubscriptionWatch.cs)), reading all shops, plans, subscriptions and payments ([SubscriptionWatch.cs:101-110](../../backend/src/GroceryKhata.Api/Billing/SubscriptionWatch.cs)) and counting bills inside each shop's scope ([SubscriptionWatch.cs:158-163](../../backend/src/GroceryKhata.Api/Billing/SubscriptionWatch.cs)).
  - A manual run is super-only ([SubscriptionWatch.cs:175-176](../../backend/src/GroceryKhata.Api/Billing/SubscriptionWatch.cs)). "Extend trial" approval needs `shops.approve` ([SubscriptionWatch.cs:201-212](../../backend/src/GroceryKhata.Api/Billing/SubscriptionWatch.cs)).
  - The only AI keys in production config are for shop-side reading of notes, photos and voice ([.env.example:38-44](../../deploy/production/grocery-khata/.env.example)).
- **Field agents, registrations and Aadhaar:**
  - Only the last 4 digits plus `HMAC-SHA256(key, digits)` are stored ([api/Agents/FieldAgents.cs:33-39, 129-130](../../backend/src/GroceryKhata.Api/Agents/FieldAgents.cs)). The key is in `.env` ([.env.example:16](../../deploy/production/grocery-khata/.env.example)). Aadhaar keys are stripped from logged bodies ([PlatformActivity.cs:227](../../backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs)).
  - Registration photos (front, inside, owner) are stored and served by an unlogged GET ([ShopRegistrations.cs:159-160, 176, 359-361](../../backend/src/GroceryKhata.Api/Agents/ShopRegistrations.cs)).
  - The `registrations` and `agent-performance` groups have no group-level admin policy. Each endpoint carries its own ([ShopRegistrations.cs:174-179](../../backend/src/GroceryKhata.Api/Agents/ShopRegistrations.cs); [api/Agents/AgentPerformance.cs:83-86](../../backend/src/GroceryKhata.Api/Agents/AgentPerformance.cs)), and the fallback policy is just "signed in" ([AuthSetup.cs:54-59](../../backend/src/GroceryKhata.Api/Identity/AuthSetup.cs)).
- **Demo and seed:** the demo seeder runs only in Development with `SeedDemo` ([Program.cs:86-89](../../backend/src/GroceryKhata.Api/Program.cs)). Production refuses `SeedDemo` ([Hardening.cs:67-70](../../backend/src/GroceryKhata.Api/Common/Hardening.cs)). Master lists seed on every start, but only for empty trades ([Program.cs:82-84](../../backend/src/GroceryKhata.Api/Program.cs)).
- **Dev senders:** registered only in Development/Testing when no provider is configured ([Otp.cs:143-160](../../backend/src/GroceryKhata.Api/Identity/Otp.cs); [EmailCodes.cs:120-135](../../backend/src/GroceryKhata.Api/Identity/EmailCodes.cs)). When active they log SMS codes and full email bodies ([Otp.cs:119](../../backend/src/GroceryKhata.Api/Identity/Otp.cs); [EmailCodes.cs:100](../../backend/src/GroceryKhata.Api/Identity/EmailCodes.cs)).
- **Repo hygiene:** `deploy/demo/live-demo-logins.txt` exists, untracked, and is **not** covered by `.gitignore`, which only lists `demo-logins.txt` ([.gitignore:29-30](../../.gitignore)). Values not inspected. The tracked `appsettings.Development.json` has an empty Razorpay key id (checked as a boolean only).

### Inferences
- **Support view residuals (low):**
  - Grant and revoke leave no shop audit or chain row, so the owner can't later prove when they allowed access.
  - Any `support` admin can look during the window. A per-admin grant would be tighter.
  - Screen contents can be copied. That is unavoidable, but scope is small.
- **Backups are the single biggest bypass of the "who opened my shop" promise:** a complete copy, readable by root, Docker or the superuser, routinely copied to laptops, with no record. Encrypting to an offline age key and pushing to WORM storage restores accountability cheaply. The older setup already did most of this.
- **Catalogue edits** can change item names, photos or prices that every shop of a trade sees, with no owner-visible trace. They deserve a per-trade notice and the (unused) `catalogue` permission, and, since they hit many shops at once, a second-person check (the earlier report's step 8).
- **The platform agent is not an LLM and makes no changes by itself**, which is good. But it shows the pattern a future AI agent would inherit: in-process code can call `TenantContext.SetShop(any)` and read any shop with no actor identity and no log. Rule for any future AI or automation: run it as a named non-human admin identity with least-privilege permissions, through the same recorded HTTP endpoints (so reasons and log rows apply), read-only by default, human approval for writes, plus a daily summary row.
- **Aadhaar:** with the last 4 digits known and a check digit, only about 10⁷–10⁸ candidates remain. Anyone with `.env` plus DB read can recover full Aadhaar numbers by brute force in seconds to minutes. This is a reversible pseudonym for insiders, a compliance risk worth noting (Aadhaar storage rules were not researched here). Fix: keep the HMAC key off the app server (e.g. in a separate small signing service), or stop storing the last 4 digits.
- **Dev senders and seed are well gated.** The real risk is the one-line `ASPNETCORE_ENVIRONMENT=Development` override (R6), which skips the safety check and enables dev-only behaviours.

### Gaps
- I did not audit the shop-side AI features (note, photo and voice reading; `AiBudget`) for what data leaves to third-party AI providers or whether calls are logged per shop.
- Shop-side owner exports (Tally/GST CSV) were not re-checked in this pass.

## 6. Shop-side insiders (helpers and accountants versus the owner)

### Takeaway
The owner sees an audit trail of edits and deletes on key records. Helpers cannot read it. But the trail is not tamper-evident, inserts are not audited, bulk `ExecuteUpdate` paths skip it, and actions taken through a shop PIN prove only which membership's PIN was typed, not who typed it.

### Cited Findings
- Audited records: products, customers, orders, supplier bills and lines, suppliers, shop settings, staff, kharcha, purchase orders, godowns, bag types. Only Modified/Deleted are recorded ([Audit.cs:41-55, 84-86](../../backend/src/GroceryKhata.Api/Persistence/Audit.cs)). Khata entries and stock movements are described as append-only and carry their own who and when ([Audit.cs:13-16](../../backend/src/GroceryKhata.Api/Persistence/Audit.cs)).
- `GET /api/v1/audit` is owner-only, accountant read-only, newest 200 ([Audit.cs:117, 135](../../backend/src/GroceryKhata.Api/Persistence/Audit.cs); [AuthSetup.cs:65-71](../../backend/src/GroceryKhata.Api/Identity/AuthSetup.cs)). The admin-access page is owner-only ([PlatformActivity.cs:280-293](../../backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs)).
- Helpers' blocked actions are enforced per request ([TenantMiddleware.cs:54-61](../../backend/src/GroceryKhata.Api/Identity/TenantMiddleware.cs)).
- A PIN "proves nothing about the person: it opens that one shop's counter" ([Tokens.cs:18-22](../../backend/src/GroceryKhata.Api/Identity/Tokens.cs)). PIN sign-in picks the membership whose PIN matches ([AuthService.cs:111-113](../../backend/src/GroceryKhata.Api/Identity/AuthService.cs)).
- No lock or chain triggers exist on `audit_entries`. Only `platform_activities` got them ([AdminLogLocked.cs:63-81](../../backend/src/GroceryKhata.Api/Persistence/Migrations/20261129120719_AdminLogLocked.cs)).

### Inferences
- A helper who knows another helper's PIN, or a shared counter PIN, can act under that name. The owner's audit page then names the wrong person.
- The owner can't detect DB-level edits to their own audit rows (R1).
- **Cheap improvements:**
  - Extend the same insert-only plus chain triggers to `audit_entries`.
  - Audit bulk `ExecuteUpdate` paths explicitly.
  - Show the device/terminal on PIN actions.
  - Lift the 200-row cap with paging.

### Gaps
- I did not enumerate every shop-side `ExecuteUpdate`/`ExecuteDelete` that skips auditing, or check whether bills, khata and stock tables are protected at the DB level.

## 7. What the hash-chained log can and cannot prove (honest statement)

### Takeaway
As built, the chain proves internal consistency: no row in the middle was changed or removed without the later hashes being recomputed. It catches careless tampering and app bugs. It does not prove completeness, the actor's identity, the time, or that the DB owner didn't rewrite or truncate it. It becomes real evidence only for the period before an outside copy of the chain head was taken.

### Cited Findings
- The chain covers `seq`, `prev_hash`, admin id, action, shop id, detail, reason, note, outcome and `created_at` ([AdminLogLocked.cs:45-50](../../backend/src/GroceryKhata.Api/Persistence/Migrations/20261129120719_AdminLogLocked.cs)). The check flags the first row where the hash, `prev_hash` or `seq` continuity breaks ([PlatformActivity.cs:297-309](../../backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs)).
- Rows are written only by the endpoint filter on recorded groups, and are written *before* the action ([PlatformActivity.cs:69-196, 157-170](../../backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs)).
- The actor comes from the token ([PlatformActivity.cs:74, 162](../../backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs)). The time comes from the app clock ([Interceptors.cs:70-77](../../backend/src/GroceryKhata.Api/Persistence/Interceptors/Interceptors.cs)). Reasons are self-chosen from a pick-list plus free text ([PlatformActivity.cs:60, 114-121](../../backend/src/GroceryKhata.Api/Shops/PlatformActivity.cs)).
- Tamper-evident logging literature treats the logger as untrusted and relies on outside auditors or commitments to catch inconsistent histories ([Crosby & Wallach 2009](https://www.usenix.org/conference/usenixsecurity09/technical-sessions/presentation/efficient-data-structures-tamper-evident)). NIST AU-10 non-repudiation is typically met with digital signatures, receipts and time stamps ([UpGuard AU-10 summary](https://www.upguard.com/compliance/nist-sp-800-53/au/au-10)).

### Inferences
- **Can prove:**
  1. An edit or delete of a middle row by someone who did *not* re-chain.
  2. The order of recorded events (`seq`).
  3. With an outside head (seq, hash) taken at time T (yesterday's off-box CSV, an emailed head, a WORM object), that rows 1..seq(T) are unchanged since T, even against the DB owner.
  4. That an admin-panel action has a "started" row and, if it failed, a "failed" row.
- **Cannot prove:**
  1. **Completeness.** Anything not routed through recorded endpoints is simply absent: direct SQL, config-seeded admins, the background agent, migrations and deploys, unlogged GETs, two-step events.
  2. **Who.** The JWT key or DB access lets someone act as any admin.
  3. **When.** The app clock sets the time, and nothing checks that times rise with `seq`.
  4. **No rewrite or truncation.** There is no secret and no outside anchor. The DB owner can recompute the whole chain or drop the tail, and the check stays green.
  5. **That the reason is true.** A reason is an assertion.
  6. **That a "started" row with no "failed" row really completed.** A crash in between looks like success.
- **Wording the company can safely use with shops today:** "Every change our team makes through the admin panel is recorded, with a reason, before it happens, and you can see the ones that touch your shop." **Avoid** "cannot be changed" or "tamper-proof" until role separation plus a daily outside anchor are in place. After that, "any change to past records would be detectable" becomes defensible.

### Gaps
- None beyond those in section 2. The conclusions follow from the code and the cited properties of hash chains.

## 8. What NIST AU-9/AU-10, CERT-In 2022 and DPDP Rules 2025 expect, and what is good enough for 1–5 admins

### Takeaway
All three point the same way: protect logs from the people being logged, keep them long enough (180 days under CERT-In, with a copy in India; one year under DPDP Rule 6), control and monitor privileged access, and be able to investigate. AU-9's enhancements name the two cheap moves that matter most here: store logs on a separate system, and restrict who can change them. Formal non-repudiation (AU-10) is a High-baseline control and more than a company of this size needs. Role separation, an outside daily anchor and off-box log shipping are "good enough" and defensible.

### Cited Findings
- **NIST SP 800-53 AU-9** protects audit information and audit tools against unauthorized access, modification and deletion ([UpGuard AU-9](https://www.upguard.com/compliance/nist-sp-800-53/au/au-9)). Enhancements include:
  - AU-9(1) hardware write-once media
  - AU-9(2) "store on separate physical systems or components"
  - AU-9(3) cryptographic protection
  - AU-9(4) access by a subset of privileged users

  ([NIST Rev 5 wiki mirror](https://github-wiki-see.page/m/NIST-SP-800-53-R5/NIST-SP-800-53-R5.github.io/wiki/AU-9-PROTECTION-OF-AUDIT-INFORMATION); [Tarleton controls catalog](https://www.tarleton.edu/security-controls-catalog/audit-and-accountability-au/au-9-protection-of-audit-information/); [Tenable AU-9(2)](https://tenable.com/audits/references/800-53/AU-9(2)); [Tenable AU-9(4)](https://tenable.com/audits/references/800-53/AU-9(4))). Secondary sources disagree on baseline assignment, so NIST's own text should be checked.
- **NIST AU-10 non-repudiation:** provide evidence that an individual performed an action, so they can't later deny it. It is in the High baseline, typically via digital signatures, receipts and time stamps ([UpGuard AU-10](https://www.upguard.com/compliance/nist-sp-800-53/au/au-10); [FedRAMP Rev5 AU controls](https://fedramp.gov/2026/providers/rev5/controls/audit-and-accountability/)).
- **CERT-In Directions (28 Apr 2022, s.70B IT Act; effective 27 Jun 2022; MSME deadline extended to 25 Sep 2022):**
  - Enable logs of all ICT systems and keep them securely for a rolling 180 days within Indian jurisdiction. The FAQs reportedly allow logs abroad if a copy is kept in India.
  - Synchronise clocks to NIC/NPL NTP or servers traceable to them; native cloud time is allowed.
  - Report incidents within 6 hours.

  ([Internet Society brief](https://www.internetsociety.org/wp-content/uploads/2022/06/IIB-India-CERT-In-Directions-2022.pdf); [Khaitan ERGO](https://khaitanco.com/sites/default/files/2022-04/Ergo_30042022.pdf); [ManageEngine summary](https://www.manageengine.com/log-management/cyber-security/cert-in-compliance-for-indian-enterprises.html); earlier notes citing [Linklaters](https://www.linklaters.com/en/insights/blogs/digilinks/2022/may/india-new-and-onerous-cyber-security-framework-and-breach-reporting-obligations))
- **DPDP Rules 2025, Rule 6** reasonable security safeguards include access control over computer resources, visibility and monitoring (logs), retention of logs for one year to detect, investigate and remediate unauthorised access (Rule 6(1)(e), unless another law says otherwise), and security terms in processor contracts ([dpdpa.com Rule 6](https://dpdpa.com/dpdparules/rule6.html); [DSCI FAQ on reasonable security safeguards](https://www.dsci.in/files/content/documents/2025/reasonable-security-safeguards.pdf); [SANSA Legal](https://www.sansalegal.com/post/how-to-specify-reasonable-security-safeguards-under-rule-6-of-the-dpdp-rules-2025)). Rule 8(3) separately mentions a one-year retention of personal data, traffic data and logs ([Bar & Bench](https://www.barandbench.com/view-point/meity-notifies-final-digital-personal-data-protection-rules-2025)). Breach notice goes to the Board and affected people, with a detailed report within 72 h. Most Rules apply from about 13 May 2027 (earlier notes: [dpdpa.com Rule 7](https://www.dpdpa.com/dpdparules/rule7.html), [Mondaq](https://www.mondaq.com/india/data-protection/1706890/a-closer-look-at-the-dpdp-rules-2025)).

### Inferences
- **Where the app stands:**
  - AU-9 base is partly met: insert-only by convention plus triggers, but the role being logged owns the protections.
  - AU-9(2) is not met: everything sits on the same VPS.
  - AU-9(4) is partly met: only super admins read the log, but with one super admin the reader is also the most powerful actor.
  - AU-10 is not met: actor identity can be forged by a server insider.
  - CERT-In 180 days for "all ICT systems" is not met for host and HTTP logs (50 MB rotation, no edge log, all on the same box). The platform log CSV is kept 400 days, but only on the same box.
  - DPDP one-year log retention is met in quantity for the admin log only, not for host/auth/HTTP logs, and not protected against insiders.
- **"Good enough" for 1–5 admins (my judgment, not a mandate):**
  1. App role cannot alter the log (role split).
  2. Daily outside anchor to WORM storage in India, plus admin and owner emails.
  3. Host, Docker, Caddy and auth logs shipped off-box for ≥180 days with an India copy.
  4. Named, MFA-protected root access for at most 2 people. CI-only deploys that write a chained deploy row.
  5. TOTP throttling, recovery codes, ≥2 super admins, chained break-glass.
  6. Clocks synced (Docker inherits the host clock; point the host at NIC/NPL NTP, or keep the provider's time).

  That covers AU-9 base plus AU-9(2) and (4) in spirit, CERT-In retention and location, and DPDP Rule 6 logging and access control. Skip per-admin signing keys or HSMs (AU-10) unless enterprise customers ask.

### Gaps
- No NIST, CERT-In or Gazette primary texts were retrieved this session. Fetches to those domains failed. Wording comes from secondary summaries already used in the earlier notes, plus new search results. The AU-9 baseline assignments conflict across secondary sources.

## 9. What is the cheapest fix set, in order, for a company with 1–5 admins?

### Takeaway
About 5–7 developer-days close most of the gap between "logged in the app" and "trustworthy evidence the shop can rely on". The order: role split, outside anchor, host access and logs, deploy accountability, auth hardening, then the remaining unlogged reads and the shop-visibility gaps.

### Cited Findings
- The code already intends production migrations to run at deploy, not on start ([Program.cs:77](../../backend/src/GroceryKhata.Api/Program.cs)), but compose turns them on ([docker-compose.yml:57](../../deploy/production/grocery-khata/docker-compose.yml)).
- The older deploy path already had encrypted, off-site backups, fail2ban and a heartbeat ([deploy/setup-server.sh:27, 81-91](../../deploy/setup-server.sh); [deploy/env.example:46-52](../../deploy/env.example)).
- S3 Object Lock compliance mode blocks deletion even by the root user ([AWS docs](https://docs.aws.amazon.com/AmazonS3/latest/userguide/object-lock.html)).
- GitHub environment protection (required reviewers, branch rules) needs a public repo or a paid plan ([GitHub Docs](https://docs.github.com/en/actions/managing-workflow-runs-and-deployments/managing-deployments/managing-environments-for-deployment)).

### Inferences
Ordered plan:

1. **Role split + insert-only grants (~1 day, closes R1).** Owner role for migrations at deploy (`Database__MigrateOnStartup=false`). The app role gets DML only, with `INSERT, SELECT` only on `platform_activities`. A backup role with `pg_read_all_data`. Pass only the variables the API needs, not the whole `.env`.
2. **Daily outside anchor (~1 day, makes the chain meaningful).** Head emailed to admins plus one outside mailbox. Per-shop head in owner notices and on the access page. CSV plus head to an object-locked bucket in Mumbai via a put-only key. A heartbeat alert if a day is missed. Configure SMTP in production, because owner emails are silently off without it.
3. **Host access and logs (~1 day, R2).** Named sudo users, no root SSH login, no passwords, fail2ban. Hardware-key 2FA on the hosting panel and GitHub. A Caddy `log` directive. Off-box shipping of journald, Docker and Caddy logs for ≥180 days with an India copy. Encrypted backups (age, offline key) to the WORM bucket; stop laptop copies.
4. **Deploy accountability (~0.5 day, R3).** CI-only deploys from protected `main`. `deploy.sh` refuses commits not on `origin/main`. A chained `system:deploy` row plus an email to admins on every release. A non-root deploy user with a forced command.
5. **Auth hardening (~1 day, R4–R6).**
   - Throttle and lock the TOTP verify, and chain its events.
   - `RevokedAt` check in `SessionVerifiedAsync`.
   - Bind every access token to a live session row.
   - Recovery codes, ≥2 super admins, chained break-glass.
   - Production safety check refuses `AdminTwoStep=false`, `AdminReasonRequired=false` and a Development environment on the server.
   - A start-up `system:config` row for config-seeded admins, plus seeding only when there are zero admins.
6. **Close silent reads and visibility gaps (~1 day, R7, R9, R10).**
   - Log all platform GETs with query strings.
   - Treat phone-digit search as a reveal.
   - Require a permission for reveal.
   - Copy `/users/{id}` actions to every shop the user belongs to.
   - Per-trade notices for catalogue and menu edits, and enforce `catalogue`.
   - Attach the shop id to agent approvals.
   - Give the background agent a `system:` actor with a daily summary row.
   - Chain the support-access grant and revoke.
7. **Later (needs 3+ admins):** a second-person approval for refunds, comps, deletions and bulk catalogue changes (earlier report step 8). A monthly 30-minute log review using the outside anchors.

### Gaps
- Effort figures are rough estimates for one developer familiar with the code. They are not measured.
