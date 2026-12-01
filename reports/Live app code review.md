# Live billing code double-pays exchange refunds

The live MybillingSystem code (origin/main 63c716d, which includes PRs #12–#25) builds cleanly and passes all tests: **642/642 backend tests and 238/238 frontend tests**. Even so, the review found real defects. The worst is a **money bug in exchange billing**. When a return slip is worth more than the new bill, the code books a cash refund for the excess and also leaves that excess on the slip, so the same rupees can be paid out twice (`LedgerService.Bills.cs:193, :331-334, :459-460`). The next most urgent problems are these:

- an offline **Undo that never cancels a queued write** (`frontend/src/lib/outbox.ts:105`)
- **bill numbers that take their financial year from the server clock** instead of from the bill date
- a **start-up step that undoes admin category edits**
- **GST rates of 12% and 28%** still in the master CSVs, although those slabs were removed in Sept 2025
- **blind SSRF** through the mall-feed PushUrl
- **CSV formula injection** in most exports

The security review found no critical auth bypass or tenant leak in the code it read. The operational risks are a first-load JS budget that is 98% used, backups that exist only on the same server, and SSH host-key trust-on-first-use in deploy. The billing review was a deliberately shallow pass. Promotions, offline credit notes, stock imports, background services and Tally export were not reviewed, so the billing findings are a floor, not a full count. Sources are the four reviewer notes in `research_notes/Live app code review/` (billing_correctness.md, catalogue_and_menus.md, frontend_tests_ops.md, security.md). Citations below point to repository file paths, because no external URLs apply.

## Every build and test gate passes, with 2.8 KB of budget left

On a clean checkout of 63c716d, **`npm ci`, `npm run lint` (0 errors, 8 warnings), `npm test` (55 files, 238 tests, 5.6 s), `npm run build` and `npm run budget` all pass**. The backend's **`dotnet test` passes 642/642** against PostgreSQL in Testcontainers in 6 min 40 s ([frontend_tests_ops.md](research_notes/Live%20app%20code%20review/frontend_tests_ops.md)).

Three things qualify that green result:

- **First-load JS is 127.2 KB gzip against a 130 KB budget.** The next feature that touches the entry chunk will fail CI.
- **`dotnet build -warnaserror` fails without a Six Labors licence key.** CI supplies the key from secrets, so pull requests from forks will probably fail the backend job.
- **`npm audit` reports 5 advisories, including a critical cross-spawn advisory (GHSA-ghv9-86vm-4v8m).** All of them are in dev-only dependencies, and the CI gate that checks shipped dependencies reports 0.

The lint warnings point to real issues. `AdminCodeGate.tsx:44` reads `Date.now()` during render, so the admin two-step gate does not lock again when its window expires unless something else re-renders. `menuConfig.ts:116` and `CategoryMenu.tsx:72` have memo dependency lists that are not simple values.

## Billing: one high-severity cash bug and one GST numbering bug (shallow pass)

**Exchange double payout (High, confirmed).** The function takes `exchangeCredit = min(Total − Spent, billTotal)`. Whenever `exchange.Total > billTotal` it also books a cash refund expense of `Total − billTotal`, but it advances `Spent` only by `exchangeCredit`.

- Example: a ₹500 slip against a ₹100 bill books a ₹400 cash refund, and the slip still has ₹400 of usable credit. That ₹400 is given out twice.
- The refund ignores any earlier spend on the slip. A slip with ₹300 already spent still triggers a ₹400 refund.

The fix is to pick one model. Either keep the balance on the slip and book no expense, or refund `(Total − Spent) − exchangeCredit` and set `Spent = Total` in the same conditional update ([LedgerService.Bills.cs](backend/src/GroceryKhata.Api/Ledger/LedgerService.Bills.cs)).

**Bill FY from the clock (Medium, confirmed).** Line 327 sets `FinancialYear(clock.GetUtcNow())`, while the bill's `OccurredAt` can be backdated. A bill backdated across 31 March gets a number in the wrong year's series, which breaks the per-FY GST invoice sequence. The fix is `FinancialYear(occurredAt)`.

These billing areas were checked and look correct:

- atomic bill-number allocation (`INSERT … ON CONFLICT … RETURNING`, inside the transaction)
- idempotent cancel, which fully reverses khata, loyalty, vouchers, stock, batches and serials
- the CGST/SGST paise split, with SGST = tax − CGST so no paisa is lost
- IST date handling in Books close and the GST month

One plausible issue was not verified: `GiftVouchers.RefundAsync` restores the balance of a voucher that has since expired or been cancelled, so the customer cannot use the refund.

**Not covered by the billing pass:** promotions parity, offline credit notes, stock imports and opening stock, messages, background services, Tally export details, and any targeted billing tests. The general test suite was run; no tests were written for these findings.

## Catalogue and menu defects distort data that shops trust

**Admin category edits are undone on restart (Important, confirmed).** `MasterItems.cs:269-277` moves every master row whose category is not in the CSV's group list back to its CSV category on each start-up. Any admin re-categorisation is therefore reverted on the next deploy. The fix is to run this as a one-time migration, or to move only rows in known *old* categories.

**Obsolete GST slabs (Important, confirmed).** The shipped CSVs still contain rates that the Sept 2025 rationalisation removed:

| Slab | CSV | Rows |
|---|---|---|
| 12% | toys | 46 |
| 12% | lodge | 15 |
| 12% | sweets | 10 |
| 12% | dairy | 9 |
| 12% | beauty | 3 |
| 12% | banquet | 2 |
| 28% | sales-service | 7 |

`CompareAsync` offers the master GST rate to shops as a "correction", so this data pushes shops toward illegal rates. `Check()` tells admins to choose 0, 5, 18 or 40%, yet it still accepts 12 and 28.

Other confirmed catalogue issues:

- **Bulk import blanks fields that are missing from the paste.** Re-importing a 3-column list clears GST, HSN and pack sizes on existing items.
- **Admin rename has no uniqueness check.** Duplicate names make seeding pick a row arbitrarily.
- **Unpriced items ask for the price again on every "+" tap** in `BillScreen.tsx addFromMenu`. This happens to staff, and to owners until the refetch arrives.
- **"Hide category" hides only the tile.** Its items fall into "More items" and still appear in the online store.

The anonymous store endpoint also exposes data it should not:

- **exact stock counts** (`Available = Stock − Reserved`)
- **jewellery HUID, weights and tag numbers** for up to 500 pieces

([StoreEndpoints.cs](backend/src/GroceryKhata.Api/Planner/StoreEndpoints.cs))

Plausible issues that were not verified:

- Name-fallback matching across two trades can link an item to the wrong trade's master.
- Admin menu words match as substrings, so "oil" captures "Toilet cleaner". This is the bug that 3af4e40 fixed for item pictures.
- Menus fall back to the kirana tree before shop settings load.
- Changing a shop's trades (PRs #21/#25) has no side effects on its existing products, master links or plan.

## Frontend sync and security are sound in design, with sharp edges

**Undo never cancels a queued write (confirmed).** In `outbox.ts:105`, `if (!op || flushing)` tests a `Map`, which is always truthy, so `cancelPending` always returns false. An offline undo therefore sends both the entry and a reversal, which leaves extra ledger rows. The fix is `flushing.has(shopId)` ([outbox.ts](frontend/src/lib/outbox.ts)).

Related outbox risks:

- An op is deleted only after its response arrives, and each tab flushes on its own. Replays therefore depend on server idempotency, which was confirmed for products, stock, orders and planner but **not for all 16 OutboxKinds**.
- An op rejected with a 4xx lets the ops that depend on it fail one by one instead of being stopped.

Plausible frontend crashes and gaps:

- In `customerDisplay.ts:29-35`, a second display window's `{hello:true}` message can reach `onState` without `lines` or `total`.
- The Hindi "More" text chunk loads fire-and-forget with no `en` fallback. A failed download shows raw keys for the rest of the session.

Security findings, in severity order ([security.md](research_notes/Live%20app%20code%20review/security.md)):

1. **SSRF through the mall PushUrl (Medium, confirmed).** `MallFeed.cs:98-101` validates only that the URL is https. The nightly job POSTs sales JSON to any host, including private and loopback addresses, and the saved exception text works as a scanning oracle.
2. **CSV formula injection (Medium, confirmed).** It affects `frontend/src/lib/csv.ts` and the server exporters in `SalesInsights.cs`, `PurchaseOrders.cs`, `Workshop.cs` and `MallFeed.cs`. The customer names involved can come from anonymous store orders.
3. **Weak supervisor PIN lockout (Low-Medium).** `Supervisor.cs` counts attempts in an in-memory dictionary that is reset on restart, has a check-then-increment race, and lets any staff member lock out every supervisor.
4. **OTP attempt-counter race (Low, plausible).**
5. **OTP stored as an unsalted SHA-256 of a 6-digit code (Low).**
6. **Possible 500 on email reset when two users hold the same verified email (Low, plausible).**

Controls that held up in the code read: OTP send and email reset (no account enumeration), admin approvals (PR #23, bound to the exact request, single use, no self-approval), HMAC token links, production hardening refusals, and upload validation. One thing to check: confirm that `Auth:AdminApprovals` is on in production.

Operational gaps:

- `deploy.sh` copies the new compose file *before* the DB_OWNER_PASSWORD check aborts, which can leave a half-updated stack.
- There is no automatic rollback after a failed health check.
- The pre-release backup is skipped when the database is stopped.
- Backups are kept only on the same VPS, with no restore test.
- `ssh-keyscan` trusts whatever host key answers on every deploy run.
- The api and web containers have no Docker healthcheck.

## Prioritised fix list

| # | Issue | Severity | Location | Fix |
|---|---|---|---|---|
| 1 | Exchange refund paid out twice | High (cash loss) | LedgerService.Bills.cs:193,331,459 | One model; set Spent consistently |
| 2 | Obsolete 12%/28% GST in master CSVs, offered as corrections | High (compliance) | Catalogue/Data/*.csv, MasterItems.cs:711 | Correct rates; reject 12/28 |
| 3 | Offline Undo always sends a reversal | Medium-High (ledger noise) | outbox.ts:105 | `flushing.has(shopId)` |
| 4 | Bill FY from server clock | Medium (GST series) | LedgerService.Bills.cs:327 | `FinancialYear(occurredAt)` |
| 5 | SSRF through mall PushUrl | Medium (security) | MallFeed.cs:98-101, 346-354 | IP checks at save and connect, no redirects, generic errors |
| 6 | CSV formula injection | Medium (security) | csv.ts; server exporters | Shared `Cell()` that escapes `= + - @ \t \r` |
| 7 | Start-up re-grouping reverts admin edits | Medium (data) | MasterItems.cs:269-277 | One-time migration |
| 8 | Off-server backups and restore test missing; SSH TOFU; deploy cp order | Medium (ops) | backup.sh, deploy.yml, deploy.sh:47-56 | Off-site copy, pinned host key, check before cp |
| 9 | Supervisor PIN lockout; OTP counter race and hashing | Low-Medium | Supervisor.cs, Otp.cs | Lockout and counters in the database with atomic increments; HMAC codes |
| 10 | Bulk import blanks fields; rename duplicates | Medium (data) | MasterItems.cs:717-760 | Update only non-empty columns; uniqueness check |
| 11 | Store leaks exact stock and HUIDs | Low-Medium (privacy) | StoreEndpoints.cs:92,129-137 | Stock buckets; drop HUID |
| 12 | Repeated price prompt; hide-category leaks items | Low (UX) | BillScreen.tsx, menuConfig.ts | Reuse the cart price; filter items |
| 13 | JS budget 98% used | Low (CI risk) | npm run budget | Split hiMore/guMore or other entry code |
| 14 | Billing areas not yet reviewed | Unknown | Promotions, offline credit notes, stock imports, background services, Tally | Commission a deep billing review plus a replay-every-OutboxKind test and a FORCE RLS coverage test |

## Conclusion

The pattern matters more than any single bug. The test suite is broad and green, yet the two most damaging defects are about *money and tax semantics*: the exchange double payout and the stale GST slabs. No current test asserts those, because the tests check that the code does what it says, not that what it says matches accounting and GST rules. Fixing items 1–4 is cheap: three of them are one-line or few-line changes. Each fix should land with a regression test that encodes the business rule, such as "slip balance plus cash refunded never exceeds the slip value" and "bill FY equals the FY of the bill date".

The shallow billing pass is the biggest unknown. The reviewers found a High-severity cash bug in the small part of billing they read, so the unreviewed areas probably hold more defects of the same kind. The next review effort should go there before it goes to further hardening of auth, which already looks solid.
