# Success and failure feedback UX for a Hindi/English shopkeeper PWA

Note: this was a short research pass (about 8 tool calls). Several primary pages (Material 3 snackbar, WhatsApp help, TanStack MutationCacheConfig) came back empty when fetched. Claims from those pages are labelled as inferences or gaps, not cited facts.

## Toast vs inline vs dialog vs banner: when to use each

### Takeaway
Use a short toast/snackbar for "done" after a direct user action, inline messages for field and validation errors, a persistent banner for page-level results or problems, and a dialog only for blocking or destructive decisions.

### Cited Findings
- "Visibility of system status" is heuristic #1 of NN/g's 10 usability heuristics. — [search summary citing NN/g](https://www.chameleon.io/patterns/toast-notifications)
- Toasts work best when the feedback is the direct result of a user action. For feedback with no specific context, a banner or a page works better. — [Chameleon](https://www.chameleon.io/patterns/toast-notifications); [ntro.it.com](https://ntro.it.com/when-not-to-use-toast-notifications-in-ui-design)
- Carbon: toasts without actions can close by themselves. Toasts with actions stay until the user dismisses them. — [Carbon Design System](https://carbondesignsystem.com/patterns/notification-pattern)
- Be careful with flows that fire many toasts one after another. — [Chameleon](https://www.chameleon.io/patterns/toast-notifications)
- GOV.UK: a success notification banner confirms something the user expected has happened, when the journey isn't finished yet. At the end of a linear journey, use a confirmation page instead. Never use the banner for validation errors (use an error message plus error summary). Combine several messages into one banner, remove it when the user moves to a new page, and place it just before the h1. — [GOV.UK Notification banner](https://design-system.service.gov.uk/components/notification-banner/)
- GOV.UK: give the banner a heading such as "Success" so the meaning does not rely on colour alone (WCAG 1.4.1), and use the same heading everywhere for consistency (WCAG 3.2.4). — [GOV.UK](https://design-system.service.gov.uk/components/notification-banner/)

### Inferences
- Mapping for the app:
  - Add/update saved: a toast.
  - Form field wrong: inline red text under the field, plus a summary at the top for long forms.
  - Bill or other key multi-step task finished: a confirmation screen or a big inline success state, not just a toast.
  - Offline or sync problem: a persistent banner.
  - Delete of something important: a dialog, or undo (see below).
- Low-literacy users may miss small toasts that vanish. A safer default is large, iconic toasts with a longer duration, and errors that never close by themselves.

### Gaps
- I could not fetch the Material 3 snackbar page or Apple HIG text, and found no direct NN/g toast article. From memory and unverified: M3 says snackbars sit at the bottom above navigation, show one at a time, and have at most one action. Older Material guidance gave about 4–10 s.

## Placement, duration, undo, colour+icon, haptics, accessibility

### Takeaway
Show toasts at the bottom centre above the bottom nav. Auto-close success after about 4–6 s. Keep errors and undo toasts until dismissed (or longer). Always pair colour with an icon and words. Announce success politely and errors assertively.

### Cited Findings
- Sonner's default toast duration is 4000 ms and its default position is bottom-right. An action button closes the toast and runs onClick, and `preventDefault` keeps it open. It also has a cancel button, a `dismissible` option and a `closeButton` option. — [Sonner docs](https://sonner.emilkowal.ski/toast)
- role="status" is for advisory updates that should not interrupt. It is implicitly aria-live="polite" and aria-atomic="true", and do not move focus to it. role="alert" is for information that should interrupt immediately. — [MDN status role](https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Reference/Roles/status_role)
- GOV.UK uses role="alert" on success banners so focus or attention goes there when the page loads. — [GOV.UK](https://design-system.service.gov.uk/components/notification-banner/)
- Do not rely on colour alone; add a text heading (WCAG 1.4.1). — [GOV.UK](https://design-system.service.gov.uk/components/notification-banner/)

### Inferences
- Rules for this app:
  - Position: bottom-center (override Sonner's bottom-right), above the bottom nav and the keyboard.
  - Duration: success about 4 s. Undo about 6–8 s.
  - Errors: duration Infinity with a close button.
  - Look: green with ✓ and red with ✕/⚠, plus words.
  - Haptics: `navigator.vibrate` (short buzz on success, double buzz on error). It works on Android Chrome only; iOS Safari does not support it.
- Put the live region in the DOM at app start. Live regions injected later are often not announced.

### Gaps
- No sourced data on whether sound cues help Indian low-literacy users.

## Offline-first: saved on phone vs synced vs failed

### Takeaway
Use a three-state per-item indicator modelled on WhatsApp ticks (clock = pending, tick = sent/synced, red ! = failed with retry), plus a global offline banner.

### Cited Findings
- None verified. The WhatsApp help page fetched empty, and I did not reach Khatabook, Vyapar or OkCredit help pages.

### Inferences
- Unverified, from common knowledge:
  - WhatsApp shows a clock while a message is pending, one grey tick when sent, two grey ticks when delivered, blue ticks when read, and a red exclamation when sending failed (tap to retry).
  - Google Docs shows "Saving…" then "Saved to Drive", and "Offline" when there is no connection.
- Suggested copy:
  - "फ़ोन में सेव — नेट आने पर भेजेंगे" (clock icon)
  - "सेव हो गया ✓"
  - "नहीं भेजा जा सका — दोबारा कोशिश करें" (red, with a Retry button)
- Never show "Saved ✓" for a write that only exists in the local queue.

### Gaps
- Need screenshots of how Khatabook, Vyapar and OkCredit show sync state.

## Writing messages in plain Hindi/Hinglish

### Takeaway
Keep messages short and specific to the action, and in the past tense. On failure, always add the next step. Never show raw server text.

### Cited Findings
- GOV.UK: use a consistent heading, and include a contact link when the user should report a problem. — [GOV.UK](https://design-system.service.gov.uk/components/notification-banner/)

### Inferences
- Templates (name the object and the outcome):
  - "ग्राहक जुड़ गया"
  - "सामान अपडेट हो गया"
  - "बिल हटाया — वापस लाएँ?"
- Failure templates (what happened, then what to do):
  - "सेव नहीं हुआ — इंटरनेट देखें"
  - "यह नंबर पहले से है"
  - "कुछ गड़बड़ हुई — दोबारा दबाएँ"
- Map HTTP or exception codes to these messages in one central table. Log the raw error, but never show it.
- Follow the app's language setting. Keep messages to about 6 words or fewer.

### Gaps
- No sourced research on Hindi microcopy comprehension.

## Optimistic UI, confirm vs undo

### Takeaway
Optimistic updates suit low-risk, reversible actions only if failures roll back loudly. For deletes, prefer undo for reversible items and a confirm dialog for high-impact or irreversible ones (bills, payments).

### Cited Findings
- Sonner action buttons support an undo-style callback, and the toast can be kept open. — [Sonner](https://sonner.emilkowal.ski/toast)
- Toasts with actions should stay until dismissed. — [Carbon](https://carbondesignsystem.com/patterns/notification-pattern)

### Inferences
- The main risk is that the user believes an action succeeded when it actually failed (the user leaves, or the network drops). So:
  - On rollback, show a persistent red error that names the item.
  - Undo needs a soft delete or delayed commit on the server.
  - Money and ledger entries in a khata app should use a confirm dialog naming the amount, not optimistic delete.

### Gaps
- None sourced beyond the above.

## React implementation patterns

### Takeaway
Use one global `<Toaster/>` (Sonner is promise-aware and small), and wire success and error once in TanStack Query's MutationCache callbacks, reading per-mutation `meta` for messages.

### Cited Findings
- Sonner's `toast.promise` moves from loading to success or error automatically. Its success and error messages can be functions of the result or error. — [Sonner](https://sonner.emilkowal.ski/toast)
- TanStack's `MutationCache` takes a `MutationCacheConfig`. The reference page did not list the callbacks. — [TanStack MutationCache](https://tanstack.com/query/latest/docs/reference/MutationCache)

### Inferences
- Pattern (unverified against current docs, but long-standing in v4/v5):
  ```ts
  new QueryClient({ mutationCache: new MutationCache({
    onSuccess: (_d,_v,_c,m) => m.meta?.successMsg && toast.success(m.meta.successMsg),
    onError: (e,_v,_c,m) => toast.error(m.meta?.errorMsg ?? friendly(e), { duration: Infinity }) }) })
  ```
  Each call then only declares `useMutation({ mutationFn, meta: { successMsg: 'ग्राहक जुड़ गया' } })`.
- Without react-query, use one `api()` wrapper that throws typed errors, plus a `useAction(fn, msgs)` hook.
- Bundle size: Sonner and react-hot-toast are each a few KB gzipped (not verified here). A custom 50-line provider is fine if bundle size is critical.

### Gaps
- Exact current gzipped sizes and the MutationCacheConfig signature were not verified this pass.
