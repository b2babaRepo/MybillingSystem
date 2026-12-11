# Grocery Khata already keeps most of Vyapar's books

Yes, Grocery Khata handles both ledgers correctly at the core, and it already stores the data behind roughly **15 of Vyapar's 20 menu items** in full, with 4 more partly there. The customer khata is an append-only ledger (credit, payment, reversal, return, opening) taking five payment modes (cash, UPI, bank, card, cheque), with cheque clearing and bouncing. Suppliers have their own append-only ledger with bills, payments, credit notes and cancellations. The bank book handles several accounts with running balances. The real weakness is the cash side. Cash in hand is worked out one day at a time from bills, payments and expenses, and only the daily galla count carries it forward. There is no running cash balance over a date range, no "add cash / remove cash" adjustment, and no loan account. The second problem is how things are found, not what is stored. Customers and suppliers sit in separate lists with no combined Parties view, and seven built screens (bank book, cheques, day report, disputes, reminders, online store, sync) are missing from the sidebar. All of this can be fixed with a grouped, collapsible menu that has a "+" on each group, built from routes that already exist, plus about five small backend additions.

## Both ledgers are sound; the cash book stops at one day

The customer ledger is built the right way for a khata app. `LedgerEntry` is append-only, with kinds Credit, Payment, Reversal, Return and Opening, and modes Cash, Upi, Bank, Card and Cheque. Cheques move through Pending, Cleared and Bounced, and **a bounce puts the amount back on the customer's khata** ([LedgerEntities.cs](../backend/src/GroceryKhata.Api/Ledger/LedgerEntities.cs), [Cheques.cs](../backend/src/GroceryKhata.Api/Ledger/Cheques.cs)). Wrong entries are reversed with a new entry, not edited. Around the ledger sit monthly statements with print views, reminders with consent, disputes the customer can raise from their link, a receipts inbox for "I paid" claims and imported bank statements, credit limits, and dues exports ([LedgerEndpoints.cs](../backend/src/GroceryKhata.Api/Ledger/LedgerEndpoints.cs), [Reminders.cs](../backend/src/GroceryKhata.Api/Ledger/Reminders.cs), [Disputes.cs](../backend/src/GroceryKhata.Api/Ledger/Disputes.cs), [Receipts.cs](../backend/src/GroceryKhata.Api/Ledger/Receipts.cs), [Reports.cs](../backend/src/GroceryKhata.Api/Ledger/Reports.cs)). Split payments, card and cheque modes, the multi-account bank book, cash-limit warnings and references on statements have all been added since the earlier payment-modes report. That makes the khata side at least as complete as Khatabook's model, which is one running balance per customer with "You Gave / You Got" entries and reminders ([Khatabook blog](https://khatabook.com/blog/khatabook-app-features); [Khatabook App Store](https://apps.apple.com/us/app/id6633420817)).

The supplier ledger follows the same pattern. `SupplierEntry` is append-only: a bill adds to what you owe, a payment takes it away, and Opening, CreditNote, BillCancelled and Other cover the rest. Payment-Out is `POST /suppliers/{id}/pay`, with mode, reference and date ([Suppliers.cs](../backend/src/GroceryKhata.Api/Ledger/Suppliers.cs)). Returns to a supplier create a credit note ([SupplierReturns.cs](../backend/src/GroceryKhata.Api/Ledger/SupplierReturns.cs)). In bookkeeping terms, this is correct.

The cash ledger is where Grocery Khata falls short of Vyapar. `GET /cash-book?date=` builds one day's cash and UPI lines on the fly from bills, khata payments, reversals, expenses, technician trip cash and cancelled bills, and returns net cash for that day ([CashBook.cs](../backend/src/GroceryKhata.Api/Ledger/CashBook.cs)). The galla count stores an opening amount and the counted cash. Each day's opening is taken from the previous count ([CashCounts.cs](../backend/src/GroceryKhata.Api/Ledger/CashCounts.cs)). So the running balance exists only as a chain of daily counts. If the owner skips counting for a few days, there is no cash-in-hand figure for that stretch. The bank book, by contrast, does return a `Balance` on every line ([BankBook.cs](../backend/src/GroceryKhata.Api/Ledger/BankBook.cs)).

Vyapar treats cash in hand as an account. It lists cash transactions by date, includes deposits and withdrawals, supports cash-to-bank and bank-to-cash transfers, and logs count mismatches as "extra" or "less" adjustments with a remark ([Vyapar features](https://vyaparapp.in/blog/vyapar-app-features/); [Vyapar feature list](https://vyaparapp.in/blog/vyapar-app-complete-feature-list-all-about-your-favorite-billing-software/); [Vyapar petty cash](https://vyaparapp.in/free/small-business-accounting-software/petty-cash)). Grocery Khata can only fake these through expense categories. Deposit acts as the cash-to-bank transfer, and Home acts as owner drawings ([Expenses.cs](../backend/src/GroceryKhata.Api/Ledger/Expenses.cs)). There is no way at all to record cash coming in from outside, such as the owner topping up the galla, a bank withdrawal or a loan received. A `Loan` expense category is not a loan account with EMIs.

## Coverage against Vyapar's menu: 15 have, 4 partly, 1 missing

| Vyapar item | Status | What Grocery Khata has today | Gap |
|---|---|---|---|
| Parties | Partly | Customers `/khata`, `/c/{id}`; suppliers `/suppliers`; import `/khata/import` | No combined list showing "To get / To give" |
| Items | Have | `/items`, `/p/{id}`, `/stocktake`, `/import` | — |
| Business Dashboard | Have | Home `/`, `GET /dashboard/today` | — |
| Reports | Have | `/reports`, `/reports/day`, `/reports/week`, `/reports/customers`, `/reports/items`, `/pnl`, `/gst` | No cash-flow, all-parties-on-a-date or aging report confirmed |
| Sale Invoice | Have | `/bill`, `Bill`/`BillLine`, public bill links | — |
| Payment-In | Have | Khata payment on customer page; `/receipts` inbox | Not named as such; no single list of "money received" |
| Sale Return / Credit Note | Have | `/bills/{id}/credit-notes`, `LedgerEntryKind.Return` | No credit-note list screen |
| Estimate / Quotation | Have | `/estimates`, `/print/estimate/{id}` | — |
| Sale Order | Missing (shop side) | Only online/WhatsApp orders at `/inbox`, `/o/{id}` | No order the shop raises for a customer |
| Delivery Challan | Partly | `/challans` API, UI inside customer trade page | No `/challans` route; trade shops only |
| Mobile POS | Have | `/bill` is the POS screen | — |
| Purchase Bills | Have | `/suppliers/purchases`, photo, GST purchase register | No own route; inside `/suppliers` |
| Payment-Out | Partly | `POST /suppliers/{id}/pay` | No list or screen of money paid out |
| Purchase Return / Debit Note | Have | `/suppliers/returns`, `/medical/returns` | Called "credit note", not debit note |
| Purchase Order | Have | `/suppliers/orders`, `/reorder`, `/medical/reorder` | — |
| Expense | Have | `/expenses`, `/expenses/month`, kharcha print | — |
| Cash & Bank | Partly | `/cashbook` (daily) with galla count, `/bankbook` multi-account, `/cheques` | No running cash balance, no cash adjustment, no transfers, no loan accounts |
| My Online Store | Have | Public `/s/{slug}`, owner `/store` | Not in the sidebar |
| Sync & Share | Have (different shape) | `/sync` offline outbox, khata/bill links, `/team`, `/settings/staff` | No accountant role |
| Settings | Have | `/settings` | — |

Sources: [App.tsx](../frontend/src/App.tsx) routes; backend files as cited above, plus [Estimates.cs](../backend/src/GroceryKhata.Api/Ledger/Estimates.cs), [CreditNotes.cs](../backend/src/GroceryKhata.Api/Ledger/CreditNotes.cs), [Trades.cs](../backend/src/GroceryKhata.Api/Ledger/Trades.cs), [PurchaseOrders.cs](../backend/src/GroceryKhata.Api/Ledger/PurchaseOrders.cs), [StoreEndpoints.cs](../backend/src/GroceryKhata.Api/Planner/StoreEndpoints.cs). Vyapar's menu definitions come from [Vyapar features](https://vyaparapp.in/blog/vyapar-app-features/). No official source could be found for Vyapar's Sale Order, Mobile POS or Business Dashboard items, so those rows compare against the plain meaning of the names.

The pattern in the table matters. Almost every gap is a missing **view** over data the app already stores, not missing data. A combined Parties list is a union of customers and suppliers that already have balances. A Payment-Out list is a query on `SupplierEntry` where kind is Payment. A credit-note list is a query on existing credit notes. Only four gaps need new data: cash adjustments, cash-bank transfers, loan accounts and a shop-side sale order. Of those, only cash adjustments matter for a typical kirana. Vyapar shows about 25 menu entries before Reports, and many of them are used only by GST or wholesale traders.

## Gaps to close, in order of value

**First, give cash in hand a running balance.** Add a date-range cash book that runs from the last galla count forward and returns a balance on each line, the same way `BankBookLine` already does. Add a `CashAdjustment` entry (Cash added / Cash removed, with a reason: owner put in, bank withdrawal, shortage, extra) and post count mismatches to it automatically when the owner accepts the counted figure. Replace the Deposit-as-expense trick with a proper transfer that moves money between cash and a bank account and works both ways. This matches Vyapar's cash-account model, and it means skipping a count no longer leaves a hole in the books.

**Second, add the Parties view.** One screen with two tabs or two totals, "Lena hai / To get" (customers) and "Dena hai / To give" (suppliers), each sorted by amount or age, with WhatsApp reminder and statement buttons. This is the layout that Khatabook and myBillBook have made familiar ([myBillBook party statements](https://knowledge.mybillbook.in/articles/1989927-how-to-view-and-share-party-statements-on-mybillbook); [Arka Softwares on Khatabook](https://www.arkasoftwares.com/blog/?p=8707)). It can be built on the existing `/reports/dues` and supplier dues data. An aging view showing days overdue, as in Vyapar's Sale Aging report ([Vyapar transaction reports](https://vyaparapp.in/guides/how-to-check-transaction-reports-in-vyapar-app)), belongs on this screen.

**Third, add list screens over existing data:** money received (khata payments plus allocated receipts), money paid (supplier payments), customer returns (credit notes) and `/challans` for trade shops. **Last, and optional:** loan accounts with EMIs, and a shop-side sale order. Do these only if wholesale users ask for them. The online-store order at `/inbox` already covers the kirana case.

## A grouped, collapsible menu with "+" is a good fit, if it stays short

The UX evidence supports grouping but warns against depth. Lower-literacy users read menu items word by word instead of scanning, so long or wordy menus slow them down ([NZ Govt summary of NN/g research](https://govtnz.gitbook.io/nz-government-web-standards/content-accessibility/reading-and-navigational-strategies-of-web-users-with-lower-literacy-skills)). Once their attention moves into the page, they rarely look back at the navigation ([health.gov](https://health.gov/healthliteracyonline/what-we-know/full)). Hidden menus are harder to find than visible ones, and a labelled "Menu" trigger helps ([NN/g](https://www.nngroup.com/articles/hamburger-menus/)). On desktop, persistent sidebars beat hamburger menus ([UX Tigers](https://www.uxtigers.com/post/ux-roundup-20250609)). Google's next-billion-users guidance says to cut hierarchies that only make sense through language ([design.google](https://design.google/library/connectivity-culture-and-credit)) and to write labels in the user's own context, not translate English ones afterwards ([The Hard Copy](https://thehardcopy.co/expert-tips-for-design-for-the-next-billion-users/)). Vyapar itself puts "+ Add" actions inside its sections ([Vyapar bookkeeping guide](https://vyaparapp.in/guides/how-does-automated-bookkeeping-work-in-vyapar)).

No study was found that tests collapsible groups with "+" buttons, so the layout below is a reasoned design, not a proven one. The rules behind it: keep the current five bottom tabs, use six groups of three to six items each, show the group of the current screen open by default, use one "+" per group for its most common action, always show text next to icons, and hide trade-specific items (challans, pharmacy returns) unless the shop's trade or a Settings switch turns them on. Colours: green for money in, orange rather than red for money out (red can read as an error), and always pair the colour with a sign or word ([BillCut](https://www.billcut.com/blogs/color-psychology-in-fintech-ui-why-green-dominates)).

**Bottom tabs (unchanged):** Home / Ghar `/` · Khata / Udhaar `/khata` · Bill / Bill banao `/bill` · Orders / Order `/inbox` · Items / Saamaan `/items`

| Group (+ action) | Item: English / Hindi | Route | Status |
|---|---|---|---|
| **Sell / Bechna** (+ New bill → `/bill`) | New bill / Naya bill | `/bill` | exists |
| | Estimates / Andaaza bill | `/estimates` | exists |
| | Online orders / Online order | `/inbox` | exists |
| | Customer returns / Wapsi | credit-note list | new view |
| | Delivery challans / Challan *(trade only)* | `/challans` | new route |
| **People / Log** (+ Add customer → `/khata`) | To get: customers / Lena hai | `/khata`, `/dues` | exists |
| | To give: suppliers / Dena hai | `/suppliers` | exists |
| | Reminders / Yaad dilao | `/reminders` | exists, unlisted |
| | Disputes / Shikayat | `/disputes` | exists, unlisted |
| | Import contacts / Contact laao | `/khata/import` | exists |
| **Buy / Kharidna** (+ Supplier bill → `/suppliers`) | Supplier bills / Supplier ka bill | `/suppliers` | exists |
| | Money paid / Paisa diya | Payment-Out list | new view |
| | Reorder / Mangwana hai | `/reorder` | exists |
| | Return to supplier / Supplier ko wapsi | `/medical/returns` or returns screen | exists |
| **Money / Paisa** (+ Expense → `/expenses`) | Cash in drawer / Galla | `/cashbook` | exists; add running balance |
| | Money received / Paisa mila (Jama) | `/receipts` | exists |
| | Bank / Bank khata | `/bankbook` | exists, unlisted |
| | Cheques / Cheque | `/cheques` | exists, unlisted |
| | Expenses / Kharcha | `/expenses` | exists |
| **Stock / Maal** (+ Count stock → `/stocktake`) | Stock count / Ginti | `/stocktake` | exists |
| | Offers / Offer | `/offers` | exists |
| | My online shop / Meri online dukaan | `/store` | exists, unlisted |
| **Reports / Hisaab** (no +) | Today / Aaj ka hisaab | `/reports/day` | exists, unlisted |
| | All reports / Sab report | `/reports` | exists |
| | Profit / Munafa *(owner)* | `/pnl` | exists |
| | GST *(owner)* | `/gst` | exists |
| **Settings / Setting** (footer, no +) | Settings, Team, Sync status / Sync | `/settings`, `/team`, `/sync` | exists |

This layout puts every routed but unlisted screen into a group. It moves Suppliers out of the account menu and into People and Buy. It also keeps Vyapar's important rule that money in sits near selling and money out near buying, while using verbs a kirana owner already says ("Paisa mila", "Paisa diya", "Lena hai", "Dena hai") in place of "Payment-In/Out" and "Debit Note". These Hindi labels are suggestions and have not been tested with users. No source confirms how people actually say "baki" or "len-den", so short tests with real shop owners should come before freezing the i18n keys. The current `side.*` label strings were not read for this report.

## Conclusion

The question was "does Grocery Khata have Vyapar's features?" The answer is that it is more complete than it looks, because **its menu hides what its database already holds**. The cheapest improvement is reorganising the menu: six labelled groups and four list views over existing tables would make the app look as complete as Vyapar without adding Vyapar's 25-entry accounting tree. The one real bookkeeping gap is cash. The bank book already has a running balance, adjustments and multiple accounts, while the galla, the book a kirana owner checks every night, does not. Making cash in hand a proper account, with a running balance, add/remove adjustments and cash-bank transfers, should come before any new sale-order or loan feature.
