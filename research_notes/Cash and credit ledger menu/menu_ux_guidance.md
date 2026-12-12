# Menu UX and cash/credit ledger presentation for first-time Indian shop owners

Note: research was done quickly with a small number of searches; most findings come from search summaries, not full-page reads. NN/g's low-literacy guidance is from 2005 (reproduced in secondary sources).

## Menu depth, grouping and labels for low-literacy / first-time users

### Takeaway
Use a short, visible, linear list of task-named groups with text labels next to icons. Hidden navigation and scanning-heavy menus hurt novice and lower-literacy users. Google NBU research says to keep text input low and avoid hierarchies that only make sense through language.

### Cited Findings
- Lower-literacy users don't scan. They read each menu option word by word, so long or wordy menus cost them a lot. Linear menus and a single main column are recommended. — [NZ Govt summary of NN/g research](https://govtnz.gitbook.io/nz-government-web-standards/content-accessibility/reading-and-navigational-strategies-of-web-users-with-lower-literacy-skills); [OSU summary of Nielsen 2005](https://desis.osu.edu/seniorthesis/index.php/2021/01/25/lower-literacy-users-writing-for-a-broad-consumer-audience/)
- Users with limited literacy get distracted by extra words, links and icons. Once their attention moves to the centre of the screen they rarely look back at the navigation. — [health.gov Health Literacy Online](https://health.gov/healthliteracyonline/what-we-know/full)
- Hidden navigation (a hamburger menu) is less discoverable than visible or partly visible navigation. NN/g recommends labelling the menu trigger ("Menu") to give "information scent". — [NN/g Hamburger menus](https://www.nngroup.com/articles/hamburger-menus/); [NN/g Find navigation on mobile](https://www.nngroup.com/articles/find-navigation-mobile-even-hamburger/)
- Nielsen (2025): hamburger menus are fine on small screens. On desktop, use persistent tabs or a sidebar instead. — [UX Tigers roundup 2025](https://www.uxtigers.com/post/ux-roundup-20250609)
- Material 3 drawers come in standard and modal types, with a modal drawer recommended on compact screens. Drawers use sections separated by dividers. The drawer is deprecated in M3 Expressive in favour of an expanded navigation rail. — [SAP Fiori M3 navigation drawer](https://www.sap.com/design-system/fiori-design-android/v26-4/components/m3-standard-components/navigation-drawer/usage); [Android Compose drawer docs](https://developer.android.com/develop/ui/compose/components/drawer?hl=de)
- The Google NBU framework says interfaces must work for people who can't read well: keep text input low and remove hierarchies understood only through language. — [design.google: Connectivity, culture and credit](https://design.google/library/connectivity-culture-and-credit)
- Designers from Google Pay and Meesho advise against designing in English first and translating later. Rethink labels in the user's own context. — [The Hard Copy NBU tips](https://thehardcopy.co/expert-tips-for-design-for-the-next-billion-users/)
- Voice is critical for many new internet users, and the guidance supports code-switching speakers. — [Google NBU voice playbook](https://blog.google/technology/next-billion-users/voice-users-playbook/?hl=id)

### Inferences
- On mobile: a bottom bar of about 4 to 5 core destinations (Home, Sell, Khata, Stock, More), plus a drawer grouped into Sell / Buy / Money / Stock / Reports / Settings, with dividers and group headings.
- Always show text labels with icons. Bilingual labels (e.g. "Udhaar / Credit") fit the advice to localise rather than translate.
- Keep each group to a handful of items so word-by-word readers can cope.

### Gaps
- No hard number for the "ideal" count of top-level items for low-literacy users was found. The 4 to 7 range is a common heuristic, not something sourced here.
- No primary study found that tests collapsible groups with a "+" quick-add.

## Labelling Payment-In/Out, Credit/Debit Note, Cash & Bank

### Takeaway
Khatabook-style apps use Jama (money received) and Udhaar (credit given), with "You'll get / You'll give" style columns. Vyapar keeps accounting terms and puts Payment-In under Sale and Payment-Out under Purchase.

### Cited Findings
- Khatabook's app listings label credit entries Jama and debit entries Udhar. Udhaar is the customer credit account. — [Khatabook App Store](https://apps.apple.com/us/app/id6633420817)
- Khatabook's blog explains udhaar as "borrowing": usually groceries or household goods taken on credit. — [Khatabook: What is digital khata](https://khatabook.com/blog/what-is-digital-khata)
- Another khata app uses "Give" (Udhaar) for a credit sale and "Receive" (Jama) when the customer repays. — [LitikAI summary](https://litikai-1po.pages.dev/blog/what-is-digital-khatabook)
- One description of the Khatabook-style layout splits balances into "What You Get" (the customer owes you) and "What You Give" (you owe them, or advance money they paid). This is a secondary source. — [Arka Softwares](https://www.arkasoftwares.com/blog/?p=8707)
- Vyapar's left menu: Dashboard, Reports, Sale, Purchase, Expense, Other Income, Cash & bank, Online Store, Settings, Backup, Utilities, Help. Payment-In sits under Sale and Payment-Out under Purchase & Expense. Cash & Bank holds Cash in hand, Bank accounts and Cheques. — [Vyapar features](https://vyaparapp.in/blog/vyapar-app-features/); [Vyapar bookkeeping guide](https://vyaparapp.in/guides/how-does-automated-bookkeeping-work-in-vyapar); [Vyapar bank setup guide](https://vyaparapp.in/guides/how-to-set-up-bank-details-and-payment-integration-in-vyapar)

### Inferences (suggested plain labels)
- Payment-In becomes "Money received / Paisa mila (Jama)". Payment-Out becomes "Money paid / Paisa diya".
- Credit Note becomes "Customer return / Wapsi". Debit Note becomes "Return to supplier".
- Cash & Bank becomes "Cash & Bank / Galla aur Bank", and Cash in hand becomes "Cash in drawer (Galla)".
- Use "Udhaar / Khata" for customer dues and "Supplier dues / Dena hai" for payables. These are suggestions, not tested terms.

### Gaps
- No source defines "baki" or "len-den" usage in these apps. No user-tested comparison of the labels was found.

## Making cash and credit ledger screens easy

### Takeaway
The proven khata pattern is two clear totals (you'll get / you'll give) colour-coded green and red, per-party running balances, and one-tap reminders and sharing. Pick colours carefully, because red can read as "error".

### Cited Findings
- Khatabook's core features are customer udhaar accounts, transaction records, payment reminders and reports. — [Khatabook App Store](https://apps.apple.com/us/app/id6633420817)
- Users can read red as danger. One fintech project replaced red with warm yellow, and a blog says many UPI apps use orange instead of red to avoid panic. These are general commentary, not OkCredit- or Khatabook-specific. — [Medialab Amsterdam](https://medialabamsterdam.com/v2grid/?p=179); [BillCut blog](https://www.billcut.com/blogs/color-psychology-in-fintech-ui-why-green-dominates)
- Green signals "credited / done". — [BillCut blog](https://www.billcut.com/blogs/color-psychology-in-fintech-ui-why-green-dominates)

### Inferences
- Cash book: big "Cash in hand today" figure at the top; In (green) and Out (red or orange) columns; running balance on every row; date filter (Today / Week / Month); end-of-day count vs. expected.
- Credit ledger: two tabs, Customers (You'll get) and Suppliers (You'll give), each with a total and a list sorted by amount or age. On the party page, a running balance and a WhatsApp reminder or statement share button.
- Always pair colour with words and +/- signs, since colour alone fails colour-blind users (standard accessibility practice; not sourced here).

### Gaps
- No primary Khatabook, OkCredit or BharatPe design-blog case study was found to confirm exact screen layouts or results.

## Pattern for a multi-trade app

### Takeaway
Show only the menu items relevant to the shop's trade (progressive disclosure), keep the core always visible, and put creation actions behind quick-add buttons.

### Cited Findings
- Hidden items are less discoverable, so anything critical must stay visible. — [NN/g Hamburger menus](https://www.nngroup.com/articles/hamburger-menus/)
- People who aren't comfortable with a technology won't use it. Keep the initial surface simple. — [design.google NBU](https://design.google/library/connectivity-culture-and-credit)
- Vyapar exposes "+ Add Payment-In" style quick-add actions inside sections. — [Vyapar bookkeeping guide](https://vyaparapp.in/guides/how-does-automated-bookkeeping-work-in-vyapar)

### Inferences
- Pick the trade at onboarding and hide modules that don't apply (e.g. pharmacy batch/expiry, warranty claims) under "More tools", with a switch in Settings to turn them on.
- Collapsible groups with a "+" beside each group heading (e.g. Sell [+] opens a new bill) cut navigation depth for frequent actions.
- Use a floating "New Bill" primary action on Home.

### Gaps
- No source evaluates trade-based menu filtering in Indian billing apps directly.
