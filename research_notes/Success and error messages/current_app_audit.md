# Current success/failure feedback in the Grocery Khata frontend (audit)

Sources are files in the repo (paths relative to `frontend/src` unless noted). Counts come from grep over `screens/` and `components/` on branch claude/bill-menu-unpriced, 2026-11-28.

## 1. What feedback mechanisms exist today?

### Takeaway
There is no toast or snackbar anywhere. Feedback is mostly per-screen `message`/`error` state shown as a small inline `<p>`, plus a modal `tell()` OK-box from `lib/ask.ts` in a few places, and `alert()`/`window.confirm` in 3 leftover spots. Every screen builds its own pattern.

### Cited Findings
- No toast component or provider: a grep for "toast" finds only a search keyword ("rusk, toast") at `screens/PlatformMenu.tsx:175` — [screens/PlatformMenu.tsx](frontend/src/screens/PlatformMenu.tsx)
- `lib/ask.ts:1-31` gives `ask()` (typed answer), `confirmAsk()` (yes/no), `askSecret()` (passcode) and `tell()` (message with only OK, "in place of alert()"). All are shown by one `<AskHost />` at the root. If no host is mounted, `tell` resolves silently (`show ? ... : done()`) — [lib/ask.ts](frontend/src/lib/ask.ts)
- `tell(` is used by 5 screen files, almost always for errors: `screens/CustomerScreen.tsx:198,502`, `screens/ProductScreen.tsx:674`, `screens/StaffScreen.tsx:37`, `screens/PrintScreen.tsx:341,653`, `screens/BillScreen.tsx:539` (scale failure) — grep
- `confirmAsk(` is used by 43 files (delete/undo confirmations), e.g. `App.tsx:304` for signing out with unsynced entries — grep / [App.tsx](frontend/src/App.tsx)
- Inline state: 116 files in screens/components call `setMessage(`/`setNote(`/`setError(`/`setMsg(`. The shapes differ: a plain string (`ProductScreen.tsx:339`), `{ ok, text }` objects (`AgentShops.tsx:92,110`, `PlatformMenu.tsx:123`, `WhatsAppBusinessPanel.tsx:73,88`), `string | null` (`StaffScreen.tsx:68`), and a separate `error` state (`ExpensesScreen.tsx:167-171`, `AgentScreen.tsx:32`, `AuthScreen.tsx:57`) — grep
- Inline styling differs too. The same muted grey text is used for both success and error: `ProductScreen.tsx:450` `<p className="text-sm text-muted">{message}</p>` and `:584` `text-xs text-muted`. StaffScreen instead uses a coloured brand box (`StaffScreen.tsx:107`) — [screens/ProductScreen.tsx](frontend/src/screens/ProductScreen.tsx), [screens/StaffScreen.tsx](frontend/src/screens/StaffScreen.tsx)
- Leftover browser dialogs: `alert()` at `screens/DairyScreen.tsx:246`; `window.confirm` at `screens/PlatformAccounts.tsx:103` and `screens/PlatformRolesGrid.tsx:41`. ask.ts itself says some in-app browsers refuse these pop-ups — grep / [lib/ask.ts:2-4](frontend/src/lib/ask.ts)
- No message clears itself on a timer: a grep for `setTimeout(() => setMessage/Note/Msg` finds 0 hits. Inline messages stay until the next action sets `setMessage('')` (e.g. `ProductScreen.tsx:325,336,561`) — grep

### Inferences
- Success text and error text look the same on many screens (grey muted text), so users can't tell a failure from a success at a glance.
- The `tell()` host is already mounted once at the root, so the same pattern could host a global toast.

### Gaps
- I did not open all 116 files, so the exact share of plain-string vs `{ok,text}` messages is not counted.

## 2. How do api.ts errors and the offline outbox reach the user?

### Takeaway
`ApiError` turns server ProblemDetails into a single English sentence, and screens print `e.message` directly. Outbox writes show no per-action message: a header pill shows the waiting count, and a server-refused write only appears as an amber count until the user opens /sync.

### Cited Findings
- `ApiError` message = first field validation error, else `detail`, else `title`, else `Request failed (${status})` (English fallback) — [lib/api.ts:12-27](frontend/src/lib/api.ts)
- `NetworkError` is thrown when there is no connection or the gateway is down — [lib/api.ts:43,64](frontend/src/lib/api.ts)
- 403 bill-passcode / supervisor-pin problems are caught and the user is asked for a code (`needsBillPasscode`, `needsSupervisor`, retry loop) — [lib/api.ts:152-183](frontend/src/lib/api.ts)
- 248 places in screens/components show `e.message`/`err.message`, typically `setMessage(e instanceof Error ? e.message : t('error'))` (`SuppliersScreen.tsx:69,241,279`, `AmcScreen.tsx:41`, `BackupScreen.tsx:52`). Some use `String(e)` (`ExpensesScreen.tsx:171`, `StaffScreen.tsx:79`, `AgentShops.tsx:92`) — grep
- Server messages are hard-coded English, e.g. `"Open My plan to upgrade."` (BillingEndpoints.cs:620), `"Another account already uses this email."` (EmailCodes.cs:171), `"Too many wrong passwords or PINs..."` (AuthEndpoints.cs:94), and validation `"Pay between ₹1 and what is due..."` (AgentPerformance.cs:229). There are about 475 `Results.BadRequest/Conflict/NotFound/Problem(` calls in backend — [backend/src/GroceryKhata.Api](backend/src/GroceryKhata.Api)
- The outbox doc says every write goes through it, online or not: "saved on the phone first, shown at once, and sent in order" — [lib/outbox.ts:6-10](frontend/src/lib/outbox.ts)
- Op kinds: customer, product, khata, bill, reverse, listItem, order, stock, expense, supplier, creditNote, etc. — [lib/outbox.ts:5](frontend/src/lib/outbox.ts)
- Flush rules: a network error or 5xx/429 keeps the op pending and retries later; 401 means signed-out; other refusals (400/404/409) mark the op `failed` with `error: message ?? \`Error ${status}\`` — [lib/outbox.ts:~112-166](frontend/src/lib/outbox.ts)
- What the user sees: a header pill showing `t('waiting', {count})`, `t('pwa.offline')` or `t('synced')`. It turns amber when anything is unsynced and tapping it opens /sync. It does not tell pending apart from failed — [App.tsx:394,438-444](frontend/src/App.tsx)
- Sync runs on mount, on the `online` event, and every 30 s. Closing the tab with pending writes triggers a beforeunload warning — [App.tsx:284-301](frontend/src/App.tsx)
- The /sync screen lists ops. A failed op shows `{t('failed')}: {op.error}` (the raw server text) with Retry and Discard buttons — [screens/SyncScreen.tsx:20-43](frontend/src/screens/SyncScreen.tsx)
- Outbox labels are partly built from English, e.g. `label: \`+ ${nameLater ? 'Name later' : name}\`` — [lib/data.ts:137](frontend/src/lib/data.ts)
- saveBill and the product/customer savers enqueue and return at once — [lib/data.ts:137,214-225,264](frontend/src/lib/data.ts)

### Inferences
- A khata entry or bill the server later rejects (409/400) gives no notice in the moment. The user only sees the amber count change, and has to open Sync to find out what failed.
- Since outbox saves succeed locally right away, screens can't show "saved" vs "will sync" vs "failed" unless the message layer listens to outbox events (`subscribeOutbox`, `setSyncedHandler` already exist, outbox.ts).

### Gaps
- I did not find whether any screen tells the user "saved offline, will sync" at the moment of saving.

## 3. A sample of add/edit/delete actions

### Takeaway
Success is often silent (the list just refreshes). When it isn't, it's a small grey inline line, often at the bottom of a long form or inside a sheet. Failures usually show raw server English.

### Cited Findings (file:line, success / failure / where)
1. Product edit save — "सेव हो गया" via `setMessage(t('saved'))` / raw `err.message` / small grey `<p>` at the form bottom — `ProductScreen.tsx:339,342,450`
2. Product sub-panel save — `t('saved')` / raw e.message / `text-xs text-muted` — `ProductScreen.tsx:565,568,584`
3. Add style variant — `t('styles.added')` inline — `ProductScreen.tsx:258`
4. Product delete-type action — failure in a `tell()` modal (visible) — `ProductScreen.tsx:674`
5. Customer actions — failure in a `tell()` modal — `CustomerScreen.tsx:198,502`
6. Mark customer reminded — `.catch(() => {})`: no success and no failure shown — `CustomerScreen.tsx:205`; same in `DuesScreen.tsx:52` and `RemindersScreen.tsx:35`
7. Add/edit supplier — no success message seen; failure raw e.message inline — `SuppliersScreen.tsx:60-69`, `:236-241`, `:278-279`
8. Expense read/save — failure `setError(e.message|String(e))`; success = list refresh only — `ExpensesScreen.tsx:165-189`
9. Staff action — success `setMessage(done)` in a coloured box at the top; failure `String(e)` — `StaffScreen.tsx:73-79,107`; another staff error uses a `tell` modal at `:37`
10. Rooms add — `t('saved')` inline after the form resets — `RoomsScreen.tsx:96`
11. Salon setup / stylist earnings — `t('saved')` inline — `SalonSetupScreen.tsx:113,182`
12. Profile save — `t('saved')` — `ProfileScreen.tsx:117`
13. Client cards — `t('saved')` — `ClientCardsScreen.tsx:54,104`
14. Appointments — raw e.message inline — `AppointmentsScreen.tsx:55,154`
15. AMC — raw e.message inline — `AmcScreen.tsx:41`
16. Backup restore — raw message, plus per-batch failures added to a list — `BackupScreen.tsx:52,86`
17. Dairy entry — browser `alert()` with raw e.message — `DairyScreen.tsx:246`
18. Platform accounts action — `window.confirm` — `PlatformAccounts.tsx:103`
19. Platform role delete — `window.confirm` with translated text — `PlatformRolesGrid.tsx:41`
20. Platform menu save — `{ok:true,text}` inline — `PlatformMenu.tsx:123`
21. Agent shops — `{ok,text}`, failure `String(e)` — `AgentShops.tsx:92,110`
22. WhatsApp Business connect/test — `{ok:true}` inline — `WhatsAppBusinessPanel.tsx:73,88`
23. Exchange slip action — `await tell(e.message)` modal — `PrintScreen.tsx:653`
24. Bill save (saveBill) — outbox; no failure in the moment; later failure only on /sync — `lib/data.ts:214-225`, `SyncScreen.tsx:35-37`
25. Store cart push — `.catch(() => {})` silent — `screens/store/StoreApp.tsx:250,278`

### Inferences
- Inline `<p>` messages placed under long forms (ProductScreen `:450`) can be off-screen on a phone. This is likely but I did not check it in a running app.
- Settings (`SettingsScreen.tsx:62`) has a single `message` state for a 298-line screen, so the message most likely sits far from whichever control was used.

### Gaps
- I did not verify visually where messages render on a phone, or inside closed sheets.

## 4. Shared provider, react-query mutations, MutationCache

### Takeaway
There is no shared toast/provider. React Query is used only for queries and invalidation; `useMutation`/`MutationCache` are used nowhere, so a global MutationCache handler would cover nothing today unless writes move to mutations.

### Cited Findings
- `grep useMutation|MutationCache` finds 0 hits. The QueryClient is created at `main.tsx:23` — [main.tsx](frontend/src/main.tsx)
- Writes are imperative `api()`/`request()`/`enqueue()` calls followed by `queryClient.invalidateQueries` (e.g. `ExpensesScreen.tsx:160-163`, `RoomsScreen.tsx:96`)

### Inferences
- The places to hook in centrally are `api()` in `lib/api.ts` (online writes) and the outbox listeners in `lib/outbox.ts` (queued writes), not MutationCache.

### Gaps
- none

## 5. i18n of messages

### Takeaway
Client-side generic strings are translated (`saved` → "सेव हो गया", `error` → "कुछ गड़बड़ हुई"), but most failure text a user actually sees is the server's English sentence.

### Cited Findings
- `i18n/hi.ts:71` `saved: 'सेव हो गया'`, `:105` `error: 'कुछ गड़बड़ हुई'`. Locale files: en, hi, gu, hn (Hinglish), plus *More, admin, agent, team, kharcha — [i18n/](frontend/src/i18n)
- `t('error')` is only the fallback when the error isn't an `Error`. ApiError always is one, so server English wins (`AmcScreen.tsx:41` pattern)
- English fallbacks in code: `Request failed (${status})` (api.ts:17), `Error ${status}` (outbox.ts:166, StoreApp.tsx:129), `'Name later'` (data.ts:137)

### Inferences
- A consistent system needs error codes (ProblemDetails `type`) mapped to i18n keys. The `bill-passcode`/`supervisor-pin` type checks (api.ts:152-154) show the mechanism already exists.

### Gaps
- I did not check whether the backend localizes by Accept-Language. The hard-coded English strings suggest it does not.
