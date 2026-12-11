# Vyapar review: Party Details and WhatsApp Connect

Date: 19 Nov 2026. Seen from screenshots of Vyapar Desktop on this PC (trial company; nothing saved in Vyapar), compared with Grocery Khata's customer page (GST demo shop, Gupta Contractor, desktop width).

## What Vyapar shows

### Party Details
- **Left:** a two-column list, *Party Name | Amount*, with the amount in green (they owe you) or red (you owe them). Search box and a filter on the name column.
- **Top of the open party:** name with an edit pencil, phone number, and three round quick-action icons on the right: **SMS**, **WhatsApp** and **payment reminder** (with a red dot when one is due).
- **Transactions table:** *Type · Number · Date · Total · Balance/Unused · Status*, a filter on every column, search, print and Excel above it, a ⋮ menu on each row. Sales, estimates and the **opening balance** all sit in the same table; status reads *Partial* (orange) or *Unpaid* (red).
- The table is the first thing under the name: no settings cards in between.

### WhatsApp Connect
- Scan a QR with WhatsApp → ⋮ → **Linked devices**: Vyapar becomes a linked device of the shop's own WhatsApp (the WhatsApp Web mechanism).
- After that Vyapar can send bills and reminders **from the shopkeeper's own number by itself**, with no tap in WhatsApp each time.
- It asks you to accept "Standard Usage Terms" first.

## Grocery Khata today (customer page)

- Header card: name, phone, a "Correct name or phone" button, the amount owed (big, red).
- Then, in order: credit limit, **bill details** (GSTIN, address, state), "pays within", then Cash/UPI/Card/Cheque with **Clear full due** and part-payment chips, then **WhatsApp reminder**, khata link, and only then **History**.
- History is a running-balance list (*Jama/Udhaar, amount, balance after, who entered it, items ▾*), with month statements at the end.
- On a 1400 px screen the history starts about two screens down.

## Side by side

| Area | Vyapar | Grocery Khata | Gap |
|---|---|---|---|
| Quick actions | SMS · WhatsApp · reminder icons beside the name | WhatsApp reminder is a big button lower down; no call/SMS icon in the header | **Yes, small** |
| Transactions | Table: Type, Number, Date, Total, Balance, Status; filters; print and Excel | Running-balance list of jama/udhaar; month statement to print | **Yes, medium** |
| Per-bill status | Partial / Unpaid on each bill row | Not on the customer page (it is on Sale bills since 6cefd7e) | Yes |
| Opening balance | Its own row in the table | An udhaar entry | Small |
| Party settings | Behind the edit pencil | Five cards above the money (credit limit, GSTIN, address, state, pays within) | **Yes, layout** |
| Payment taking | Separate screen | Right on the page, one tap to clear the due | **Ours** |
| Customer's own view | — | Khata link and app code | **Ours** |
| Running balance after each entry | No | Yes | **Ours** |

## WhatsApp Connect: should we copy it?

**Not the linked-device way.** Vyapar works by acting as a WhatsApp Web device for the shop's number. That isn't an API WhatsApp offers to other businesses, and WhatsApp's terms ban automated or bulk messages from ordinary accounts. A shop that sends many reminders this way risks having **its own number banned**, the number its customers know. It also needs a server-side browser session kept alive per shop.

Grocery Khata already has the two safe routes:

1. **One tap from the shop's own WhatsApp** (wa.me links: reminder, bill, khata link). Free, from their own number, nothing to set up. The shopkeeper presses Send in WhatsApp.
2. **WhatsApp Business Cloud API** (official): fully automatic, from the Grocery Khata business number. Already used for WhatsApp orders and, since 542ed33, the bill-upload link. It needs approved templates and Meta charges per conversation.

If shops want automatic messages **from their own number**, the official route is Meta's *Embedded Signup*: each shop links its own WhatsApp Business number to the platform. That's a bigger project (Meta app review, per-shop numbers, billing) and worth doing only if paid shops ask for it.

## Recommended fixes (ranked)

1. **Quick-action icons beside the customer's name** (WhatsApp reminder, call, SMS, share khata link), so the most-used actions are at the top, like Vyapar. *Small.*
2. **Transactions table on desktop**: one row per bill, payment, return or opening balance, with *Type · Number · Date · Total · Balance due · Status* and the running balance. Reuse the Sale bills table (filters, sort, Excel, print), and keep the running-balance list on phones. *Medium.*
3. **Settings cards into a "Details" panel** (credit limit, GSTIN, address, state, pays within) behind an Edit button or a collapsed section, so the money and transactions come first. *Small.*
4. **Customer list as a table on desktop** (*Name | Phone | Due* in green or red, sortable), as on Vyapar's left pane. *Small.*
5. **WhatsApp Connect:** skip the linked-device method. Optionally put a "WhatsApp" setting page that explains the two routes above. Later, if wanted, look at Embedded Signup. *Research.*
