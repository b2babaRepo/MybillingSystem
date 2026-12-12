# Build a dealer-run helper for Diversey's portal

**Short answer.** Build a small Windows program (the "helper") that runs on the dealer's own PC. It pulls one month of Diversey sales from our app and types them, one invoice at a time, into the Diversey (Solenis) eBizWiz/DERP portal in a visible Microsoft Edge window. Before each invoice it checks that the invoice is not already in the portal. It stops before the final Submit button, so the dealer always clicks Submit. It saves a screenshot, and then marks the bill "reported" in our app. The dealer's portal password stays only on that PC, locked by Windows (DPAPI, Windows' built-in encryption tied to one Windows user). We never see it. This design keeps the dealer as the person doing the entry. That matters for two reasons. The portal terms say the distributor is "solely responsible" for anything done with its "unique credentials" ([DERP login page](https://indiacrm.solenis.com/)). And Indian computer law turns on access "without permission" ([IT Act s.43 text](https://cis-india.org/internet-governance/resources/section-43-it-act.txt)). Two things come before any coding. First, our own sales export has two bugs. Second, nobody has yet filled or submitted the portal form, so every field must be confirmed in a supervised session with the dealer. The build plan below has 16 steps (0 to 15). Steps 14 and 15 use the same helper to place orders on Diversey from our app and bring the order status back. Steps 0 to 5 work in our existing app and are useful even if the helper is never built.

*This report is not legal advice. The legal points and the draft letters in the appendix need a review by an Indian technology lawyer before use.*

---

## Words used in this report

| Word | Meaning |
|---|---|
| **Portal** | Diversey's distributor website, eBizWiz CRM, also called DERP, at `indiacrm.solenis.com`. |
| **Distributor Sales** | The portal screen where the dealer types each sale it made to a hotel, hospital, and so on (a "secondary sale"). |
| **Helper** | The new Windows program on the dealer's PC that fills the portal. |
| **Party** | The end customer, as the portal knows it. It must already exist, and be approved, in the portal's own customer list. |
| **UOM** | Unit of measure: piece, can, case. The portal converts between them with a "conversion factor". |
| **Recipe** | A small settings file that tells the helper where each portal field is and in what order to fill them. We can update it without reinstalling the helper. |
| **Playwright** | A free Microsoft library that lets a program drive a web browser, the way a person would. |
| **DPDP** | India's Digital Personal Data Protection Act 2023 and its 2025 Rules. |

---

## The safe design keeps the dealer at the keyboard

There are two ways to automate the portal. They are not equally safe.

| | **Safe: helper on the dealer's PC** | **Avoid: our cloud server logs in for many dealers** |
|---|---|---|
| Where the password lives | Only on the dealer's PC, locked to the dealer's Windows login | On our server, for every dealer |
| Who logs in | The dealer's own browser, from the dealer's own internet connection | Our data-centre computers, which look like account takeover to Diversey's security team |
| Who clicks Submit | The dealer, every time | Our software |
| Legal position | Dealer is the authorised user acting on its own account | We are a third party with no contract with Diversey, logging in to its system |
| If our server is hacked | No portal passwords to steal | Every dealer's Diversey account is exposed |
| DPDP exposure | Small | Large: breach duties and penalties up to ₹250 crore for weak security |

The portal terms give access "with the unique credentials provided to you" and make the distributor "solely responsible" for actions taken with them ([DERP login page](https://indiacrm.solenis.com/)). That wording points to an expectation that the password is not shared. A server holding the password works against it, and a helper on the dealer's own PC works with it. The visible part of the terms also says the distributor "shall enter details of all sale invoices in the DERP" ([DERP login page](https://indiacrm.solenis.com/)). So our helper speeds up a duty the dealer already has. It does not create a new one.

**AI browser agents must stay out of the live Submit path.** Tools like Stagehand, browser-use or Claude computer use can find a broken field quickly, and Stagehand even has a "selfHeal" option that re-guesses a field when it moves ([Stagehand act docs](https://docs.stagehand.dev/v4/basics/act)). But they give different results on different runs. They cost money for every run. They would send the dealer's customer data to an AI service. And they can be tricked by text hidden in a web page. The research notes recorded a real example: one documentation page carried instructions aimed at AI readers ([browser-use docs](https://docs.browser-use.com/introduction)). Use them only as a repair aid. A support engineer can use one on a test invoice to suggest a new field location. A person then checks it and puts it into the recipe.

**Other tools were looked at and are weaker fits.** Microsoft's free Power Automate Desktop can run attended flows on Windows Home ([Microsoft PAD setup](https://learn.microsoft.com/en-us/power-automate/desktop-flows/setup)). But it is hard to update across many dealers, so it is best as a quick proof of concept. A Chrome/Edge extension is the lightest install, but every fix goes through store review. A custom Playwright helper gives the most control.

---

## Law and privacy: what the rules say today

**Computer law (IT Act 2000).** Section 43 makes a person pay compensation for using a computer system "without permission of the owner or any other person who is in charge" of it ([IT Act s.43 text](https://cis-india.org/internet-governance/resources/section-43-it-act.txt)). It becomes a crime under s.66 only when done "dishonestly or fraudulently" ([Mondaq](https://www.mondaq.com/india/copyright/900156/data-scraping-and-legal-issues-in-india)). Indian law has no clear rule on scraping or screen automation ([law.asia](https://law.asia/india-data-scraping-regulation/)). No court case was found on a business using software to fill its own account. In June 2026 the Madras High Court treated a stranger's entry into an insurer's private portal, viewing other people's data, as unauthorised access ([SupremeToday report](https://supremetoday.ai/madras-hc-dismisses-writ-appeals-unauthorized-data-access-20260616021)). Our case is very different: the dealer, on its own account, enters its own invoices. The one open risk is a clause in the full portal terms or the dealer's Distributor Agreement that bans automated entry. The visible terms show no such clause, but the full text was not available. **The dealer must read its own agreement, and we should ask Diversey for written comfort (Step 0).**

**Contract risk falls mainly on the dealer.** If Diversey objects, it could suspend portal access or hold back claims. Those are the dealer's money. This is why the helper needs a kill switch, a visible browser, human speed and no bypassing of CAPTCHA or one-time codes.

**DPDP Act and Rules.** The DPDP Rules were notified on 13 November 2025 and phase in over 18 months. Most day-to-day duties start about **13 May 2027**. These include notice, security safeguards, breach reporting and processor contracts ([Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/); [PIB explainer](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf)). In this setup the roles are as follows. The dealer is the **Data Fiduciary** (the one who decides) for its customers' data. We are its **Data Processor** (the one who works on its instructions). Diversey becomes a separate fiduciary for what the dealer enters in its portal. A fiduciary may use a processor only "under a valid contract" ([Chambers](https://chambers.com/articles/data-processing-agreement-under-dpdp-act-2023-key-clauses-for-business-compliance)). So our dealer terms need a data-processing clause. Security duties include encryption, access control, monitoring, and keeping logs for at least one year ([dpdpa.com Rule 6](https://www.dpdpa.com/dpdparules/rule6.html)). After a breach, the fiduciary must tell the people affected and the Data Protection Board, and send a full report within 72 hours ([Mondaq](https://www.mondaq.com/india/data-protection/1708164/digital-personal-data-protection-rules-2025-notified)). Maximum penalties are ₹250 crore for weak security and ₹200 crore for not reporting a breach ([Taxmann](https://www.taxmann.com/post/blog/analysis-indias-dpdp-act-and-rules/)). DPDP covers only personal data. Much of this data is about businesses, but sole proprietors' names and mobile numbers still count. **Build for May 2027 now.** Keep screenshots on the dealer's PC, mask phone numbers, delete old files, and never use the data for our own purposes.

---

## How to build it well: the main practices

**Password.** Store `{username, password}` encrypted with Windows DPAPI in "CurrentUser" mode, in the dealer's local (non-roaming) app folder. Data locked this way "can be decrypted only by the same current user" ([Microsoft Learn: ProtectedData](https://learn.microsoft.com/en-us/dotnet/api/system.security.cryptography.protecteddata.protect)). Windows Credential Manager is an equal choice. Use its "local machine" setting, not "enterprise", which roams to other computers ([Microsoft Learn: CREDENTIAL](https://learn.microsoft.com/en-us/windows/win32/api/wincred/ns-wincred-credentiala)). Neither protects against a virus already running as the dealer's Windows user, so be honest about that. Never use DPAPI's "LocalMachine" mode, because any user on the PC can unlock it. A Windows Hello fingerprint or PIN prompt can be added as a "are you here?" check, but by itself it protects nothing ([Raymond Chen, Microsoft](https://devblogs.microsoft.com/oldnewthing/20240924-00/?p=110308)). Offer a "Forget my portal password" button and a "I'll type it myself" mode. Never record the login step in logs, traces or screenshots.

**Browser.** Use Playwright for .NET with the Edge that is already on every Windows 10/11 PC (`Channel = "msedge"`). This avoids a Chromium download of about 280 MB ([Playwright .NET: Browsers](https://playwright.dev/dotnet/docs/browsers)). Run it visible (not "headless"), in a separate empty profile folder. Playwright does not support driving the dealer's normal Chrome profile from Chrome 136 onward ([Playwright .NET: Codegen](https://playwright.dev/dotnet/docs/codegen)).

**The old portal.** The portal is old ASP.NET WebForms and still says it needs "Internet Explorer ver. 6.0" ([eBizWiz page](http://indiacrm.solenis.com/ebizwiz/)). Such pages reload parts of themselves after many clicks. The helper must wait for that to finish, then check that the next field is ready. Playwright's own guide marks waiting for "network idle" as discouraged ([Playwright Page API](https://playwright.dev/docs/api/class-page#page-wait-for-load-state)). The Selenium community waits on the page's `PageRequestManager` instead ([gist](https://gist.github.com/atshane253/d9fb76ddc838a8e6f85e1db403918ae9)). Pop-up "OK/Cancel" boxes are answered "Cancel" by default ([Playwright: Dialogs](https://playwright.dev/docs/dialogs)). So the recipe must list which pop-ups are expected, and the helper must stop on any other. Lookups such as Party and Item work by "type letters, press TAB". The helper must accept only an **exact** match and stop otherwise.

**Pacing and safety stops.** Work one invoice at a time. Wait 0.3 to 0.9 seconds between fields and 5 to 15 seconds between invoices. Stop the batch after 3 failures in a row, or on any unknown error. After a crash, never continue a half-filled form. Start that invoice again from a blank form, after a fresh duplicate check.

**Install and updates.** Velopack installs per user, without admin rights, into `%LocalAppData%`, and does small delta updates from any web host ([Velopack installer docs](https://docs.velopack.io/packaging/installer)). **Code signing:** Microsoft's cheap Azure Artifact Signing is **not open to companies in India** ([Microsoft Learn quickstart](https://learn.microsoft.com/en-us/azure/artifact-signing/quickstart)). So buy an OV code-signing certificate from a reseller. Entry prices start at about USD 40 a year ([ThePrint/SignMyCode](https://theprint.in/ani-press-releases/signmycode-in-offers-most-affordable-code-signing-certificates-starting-at-usd-39-99-per-year/1343270)). Certificates issued from 1 March 2026 last at most 460 days ([CA/B Forum CSC-31](https://cabforum.org/2025/11/17/ballot-csc-31-maximum-validity-reduction)). The costlier EV certificate no longer skips Windows' "unrecognised app" warning, and reputation builds only over "several weeks and hundreds of clean installs" ([Microsoft Learn: SmartScreen](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation)). Warn the first dealers about that warning.

**Linking the helper to our app.** Do not give the helper the owner's normal login. Our refresh tokens give full owner rights for 90 days and change on every use (`Identity/Tokens.cs:114`), so they break when two programs share one. Use a pairing code instead, like a TV app sign-in ([RFC 8628](https://www.rfc-editor.org/rfc/rfc8628)). The owner gets a short code in our app and types it into the helper. The helper then gets its own key that can only read Diversey sales and mark them reported. The owner can switch it off from a "Linked devices" list. Our existing **mall feed key** (`Ledger/MallFeed.cs`) is already built this way: a random key, stored only as a hash, for one shop, that can be revoked. Avoid a local web server on the PC. Chrome 142 and later shows a permission prompt when a website calls `localhost` ([Chrome blog](https://developer.chrome.com/blog/local-network-access)).

**A bulk upload may make most of this unnecessary.** No public Diversey API or bulk upload was found. The portal vendor, eBizWiz/Winmax, does advertise integration "with SAP, any ERP or other back-end software systems" ([SoftwareSuggest](https://www.softwaresuggest.com/ebizwiz-crm)). In Indian FMCG, brands already accept software that pulls distributor sales from Tally or Busy ([Devdiscourse on Botree FlexiDMS](https://www.devdiscourse.com/article/technology/2616217-botree-software-unveils-flexidms-that-seamlessly-integrates-with-a-distributors-accounting-software-for-visibility-into-la)). Asking Diversey for an Excel upload template is a normal, cheap request. Our feed (Step 5) should be one clean data set, so it can drive the helper now and a file upload or API later.

---

## What our app already has, and what is missing

Most portal fields already exist in our data. Bill number and date come from `Bill`. Item code comes from `SupplierItem.SupplierCode`. Quantity, rate before GST, HSN, GST % and batch come from `BillLine`. The customer's GSTIN and phone come from `Customer`. Transporter and LR number come from `SaleDispatch`. The `company-sales.csv` export (`Ledger/CompanyClaims.cs:468-521`) already picks only Diversey's lines and removes cancelled bills and returns.

**Two bugs in `company-sales.csv` must be fixed first:**

1. **Master Rate and Discount include GST, but Rate does not.** Master Rate is taken from the bill line's list price or unit price, and both include GST (`Ledger/CompanyClaims.cs:508-509`; `BillLine.UnitPrice` at `Ledger/LedgerEntities.cs:359`). Rate is before GST (`:516`). So the discount columns are wrong. Master Rate should be the company's ECP before GST (`SupplierItem.ListPrice`), and Discount should be worked out against it.
2. **Invoice Amount is the whole bill, not only Diversey's items.** It uses `Bill.Total`. On a bill with other brands' items too, this will always trip the portal's "Distributor Invoice Amount Not Matching With DERP Invoice Amount" check. The Diversey-only total is already worked out in `Ledger/CompanyClaimInsights.cs:109-110`. Add it as a "Company Invoice Total" column. Ask the dealer which figure Diversey expects (see Open questions).

**Missing pieces:**

- the customer-to-portal-party link;
- the portal UOM and conversion factor per item (the portal's "TASKI R2 2×5 L" with qty 2.5 suggests it counts in cases);
- a "reported" mark that does not need a claim. Today's tick (`CompanyClaimBill`) belongs to a claim, but sales go into the portal *before* the month's claim exists;
- a scoped key for the helper;
- run logs;
- a bill PDF for the portal's "Upload Doc" button (no PDF endpoint exists on our server);
- fixed defaults for portal-only fields: Sales Person, Terms & Conditions, Currency, PO date and LR date.

Walk-in bills have no customer, and the portal needs a party, so the helper must list them as "needs a party" and skip them.

**Portal fields are not confirmed.** The earlier study only *viewed* the portal. Nobody has filled or submitted a Distributor Sales form. We do not yet know:

- which fields are really mandatory;
- whether Master Rate fills itself from the portal's item list;
- whether Trn Total includes GST;
- how to search for an existing invoice;
- what "Upload Doc" accepts;
- what the page shows after Submit.

Step 0 settles these with the dealer.

---

# Build plan

Each step is small enough to approve on its own. S = small (1 to 3 days), M = medium (about a week), L = large (2 weeks or more).

## Step 0 — Before any coding *(S, no code)*

- **Supervised session with the dealer** (screen share or on site). The dealer logs in and fills **one real Distributor Sales entry**, slowly, while we watch and record:
  - every field and whether it is mandatory;
  - how the Party and Item lookups behave;
  - the UOM choices;
  - how Trn Total is worked out (with or without GST);
  - what "Upload Doc" accepts;
  - what the screen shows after Submit (the new Trn No).
- In the same session, fill **one real Place Order** the same way (for Steps 14–15): Order Type, Order To (which Diversey office or warehouse), Order Pl. Type, Distributor PO No and Date, the item lines and their units, the Chemical Order flag, and what the screen shows after Submit. Then open that order again to see where its **Order Status** shows.
- In the same session, use **Quick Search → Distributor Sales** to find an invoice by its number. This shows how the duplicate check will work.
- Download the portal's **Distributor Party** report (Reports → Distributor Report → Master) and **Distributor Sales Register**. We will use them to link parties and to test the duplicate check.
- Look for any **Import / Upload / Excel** option for sales in the portal menus.
- **Dealer reads** its Distributor Agreement with Diversey India Hygiene Pvt Ltd and the full DERP Terms of Use, looking for any ban on software or shared logins.
- **Dealer signs the authorisation** (Appendix A, after a lawyer's review).
- **Dealer sends the approach letter** to its Diversey area manager (Appendix B). Ask for written permission, an upload template, or both.
- **Done when:** we have a written field sheet confirmed by the dealer, the signed authorisation, the letter sent, and a yes or no on bulk upload.

## Step 1 — Fix `company-sales.csv` *(S)*

> **Done (4 Dec 2026).** Master Rate now comes from the company's list price (before GST), so Master Rate − Discount = Rate on every line. The whole-bill column is now "Bill Total (all items)", and a new "Company Invoice Total" column (this company's items only, GST included, returns taken off) comes right after it. A new test covers a GST shop with a mixed bill and an item that has no list price from the company.

- Master Rate = `SupplierItem.ListPrice` (ECP before GST). Discount % and Discount Amt are worked out against it, before GST (`Ledger/CompanyClaims.cs:508-509, 515`).
- Add a **Company Invoice Total** column: this company's lines only, GST included, returns removed. Use the same sum as `CompanyClaimInsights.cs:109-110`. Keep the whole-bill amount and label it clearly.
- Extend `CompanyClaimsTests.cs` with a mixed bill (Diversey + another brand).
- **Done when:** on the test bill, Master Rate − Discount = Rate (all before GST), and Company Invoice Total equals only the Diversey lines.

## Step 2 — "Reported to portal" mark per bill per company *(M)*

> **Done (4 Dec 2026).** New table `company_bill_reports` (`Ledger/CompanyBillReports.cs`): one mark per shop + company + bill, with status (to enter / filled / entered / could not enter / skipped), the portal's number, the portal total, this company's share when it was entered, the date, who marked it, and a note. Endpoints: `GET /api/v1/suppliers/{id}/portal-bills?from&to` and `PUT …/portal-bills/{billId}`. The claim's portal check now reads and writes the same marks, and the old `company_claim_bills` table is gone. Ticks already saved there carry over in the migration, which lifts shop isolation only for the copy. The supplier's Claims tab has a new **"Sales in the company portal"** list for each month: counts, a "To do" filter, Mark entered (with the portal number and total), Skip and Undo. It flags a bill with no party, a portal total more than ₹1 off, and a bill changed or cancelled after it was entered. Texts are in English, Hindi and Gujarati. A new backend test covers all of this, including another shop being refused.

- New table `CompanyBillReport` (`Ledger/CompanyBillReports.cs`), one row per shop + company + bill. It holds:
  - status: pending / filled / reported / failed / skipped;
  - the portal's Trn No (for example "SA261");
  - the portal amount and the amount we sent;
  - date, who marked it, and a note.
- It works **without a claim**. Today's claim "entered in portal" tick (`ClaimPortalCheck.tsx`) reads from this table, so there is one truth.
- Flag a bill that was edited, cancelled or partly returned **after** it was reported.
- Owner can also tick bills by hand, for dealers who type the portal themselves.
- **Done when:** the owner can mark a November bill as reported before any claim exists, and the later claim shows it already ticked.

## Step 3 — Link our customers to portal parties *(M)*

> **Done (4 Dec 2026).** New table `company_parties` (`Ledger/CompanyParties.cs`): our customer → the party name in this company's portal, with its code, its GSTIN and whether the portal has approved it. There is one link per company. Endpoints under `/api/v1/suppliers/{id}/portal-parties`: list (customers who bought the company's items in the last year, plus walk-in bill count), set one, link many, and **match**, which pairs the portal's party list with our customers. GSTIN matches are sure. Name matches ignore filler words like M/s, Pvt and Ltd and are shown for checking. A name two customers share is never guessed. The Claims tab has a new **"Parties in the company portal"** section: load the portal's party list (file or paste), tick the matches, link them, or link one by hand. The portal sales list now shows each bill's portal party. It flags walk-in bills, customers not linked, and parties not yet approved, and counts how many bills still need a party.

- New table `CompanyParty`: our customer → the portal party name (the exact text to type before TAB), an optional code and contact, an "approved in portal" flag, and when it was last used. There is one per company, because each brand's portal has its own customer list.
- **Import** the portal's Distributor Party report and match on GSTIN first, then on name. Show a preview so the owner can confirm each match.
- Bills with no link, and walk-in bills, show as **"needs a party"**. The owner must first add the party in the portal, which needs TM and CS approval there.
- **Done when:** every November Diversey bill shows either a linked portal party or "needs a party".

## Step 4 — Portal units per item *(S)*

> **Done (4 Dec 2026).** `SupplierItem` has `PortalUom` and `PortalFactor`. The Claim prices table has a **Portal unit** column you can edit ("1 CASE = 2 piece"), and the price-list import reads UOM and conversion-factor columns. A list without them keeps the units already set. The company sales file now ends with **Portal UOM, Portal Qty and Portal Rate**. In the test, 5 sold at ₹1,329.12 come out as **2.5 CASE at ₹2,658.24**.

- Add `PortalUom` (for example "CASE") and `PortalFactor` (our units in one portal unit) to `SupplierItem`. Edit them on the existing Claim prices screen and in its CSV import.
- Rule: portal qty = our qty ÷ factor, and portal rate = our rate before GST × factor.
- **Done when:** a 2×5 L case item sold as 5 cans shows as 2.5 cases, at the case rate, the same as in the portal.

## Step 5 — Portal sales feed and company defaults *(M)*

> **Done (4 Dec 2026).** `GET /api/v1/suppliers/{id}/portal-sales?from&to&status=pending` (`Ledger/PortalSales.cs`) gives each invoice with:
> - the portal party, its code and GSTIN;
> - the Sales Type: Fresh, Against Order Received, or Against Unbilled Challans;
> - the PO number and date, read from the bill fields the company names;
> - the Dispatch Mode (mapped), Dispatch Through, LR no., LR date and vehicle;
> - the Sales Person, Terms and Remarks;
> - the taxable, GST and company totals.
>
> Each line has the company code, the portal UOM and quantity, the rate before GST, the tax set and the batch. Invoices that can't go yet come in a separate **Blocked** list, each with its reasons: noParty, notLinked, notApproved, noCode or noUnit. `PUT .../portal-sales/{billId}` records the result.
>
> The company's portal settings are kept on the supplier (`PortalSettings`, JSON) and edited in a new **Company portal settings** box on the claims tab. That box also shows how many of this month's bills are ready and what holds the rest. Units are required: the helper never guesses a portal unit.

- `GET /api/v1/suppliers/{id}/portal-sales?from&to&status=pending` returns one JSON object per invoice:
  - header: party, date, invoice no., company total, dispatch details and PO;
  - lines: our line number, item code, portal UOM and quantity, rate before GST, tax-set label, batch.
- `PUT .../portal-sales/{billId}` records the result (status, Trn No, amount).
- Build the **tax-set label**: "S & C GST 18% HSN 34029051", or IGST when the sale is to another state.
- Work out **Sales Type** from our records: a challan linked to the bill means "Against Unbilled Challans"; a sale order means "Against Order Received"; otherwise "Fresh".
- **Per-company portal settings** on the supplier: portal address, Sales Person, Terms & Conditions, dispatch-mode mapping (our Transport → portal Road, and so on), the label used for the customer PO number, and a Remarks template.
- **Done when:** the feed for November returns every Diversey bill with all fields confirmed in Step 0, and lists the bills that cannot go yet, with the reason.

## Step 6 — Pair the helper with the shop *(M)*

> **Done (4 Dec 2026).** New table `helper_devices` (`Ledger/PortalHelpers.cs`). Like `mall_feeds`, it sits outside row-level security. It holds:
> - the computer's name;
> - the companies it may fill;
> - a "may mark bills" switch;
> - the code and key, kept only as hashes;
> - when it was paired, last used, and switched off.
>
> The owner presses **Link a helper** on the company's Claims tab. That gives an 8-letter code (no 0/O/1/I/L), shown as ABCD-2345, which works once for 10 minutes. The helper calls `POST /api/helper/v1/pair` and gets its own `gkh_` key, plus the shop and its companies with their portal settings.
>
> Helper routes, all rate-limited:
> - `GET /api/helper/v1/me`
> - `GET /api/helper/v1/suppliers/{id}/portal-sales`
> - `PUT …/portal-sales/{billId}`, which notes "By helper: Office PC".
>
> Tested:
> - a normal login gets 401 on helper routes;
> - the key gets 401 on every other API and 403 for a company it wasn't given;
> - after **Switch off**, the very next call gets 401.
>
> The list sits on the company's Claims tab, not in Settings, because a helper is linked per company.

- New table `HelperDevice`, built like `MallFeed`. It holds a name ("Office PC"), the allowed companies, the allowed actions (read sales, mark reported), the key stored as a hash, the last time used, and whether it is switched off.
- The owner clicks **Link a helper**, gets an 8-character code valid for 10 minutes, and types it into the helper. The helper gets its own key (`gkh_…`). Code attempts are rate-limited.
- Helper keys work **only** on helper routes. Normal logins do **not** work on helper routes.
- A **Linked devices** list in settings lets the owner switch a helper off at once.
- **Done when:** a paired helper can read November's feed, a switched-off helper is refused on its next call, and the key cannot open any other API.

## Step 7 — Helper program: install, password, settings *(M)*

> **Done (4 Dec 2026), except signing and hosting.** New `helper/` folder (`GroceryKhata.Helper.slnx`):
> - **`Helper.Core`:**
>   - a DPAPI CurrentUser vault: the portal user, the portal password (per company) and the helper key, each a separate file with its own entropy, under `%LocalAppData%\GroceryKhata\PortalHelper`;
>   - plain settings;
>   - the server client;
>   - a log that by its shape takes only a step code, an ID and a count, and is pruned after 14 days, plus Export diagnostics (logs only, no settings or secrets).
> - **`PortalHelper.exe` (WinForms, self-contained win-x64):**
>   - link with the code;
>   - pick the company;
>   - save the portal login, "Forget my portal password", and "Type the password myself every time";
>   - pick a month, then confirm "Report 14 bills for Nov 2026 to Diversey India?", with held-up bills counted;
>   - Unlink;
>   - Export diagnostics.
>   - On start, Velopack's hooks run and it checks `<app address>/helper/updates`.
> - **`pack.ps1`** publishes and packs a per-user Velopack installer.
>
> 5 core tests pass. Still to do:
> - buy the OV certificate and sign (hook noted in `pack.ps1`);
> - serve `/helper/updates` from the server;
> - the actual portal filling (Step 8).

- A .NET Windows program, self-contained, installed per user with Velopack (no admin rights), with automatic updates from our server.
- **Portal password vault:** DPAPI CurrentUser, in `%LocalAppData%`, kept separate from the helper key. It has a "Forget my portal password" button and a "Type it myself every time" option.
- The password never goes into logs, never goes on a command line, and is never saved in the browser.
- Before each run, show a confirmation: "Report 14 bills for Nov 2026 to Diversey?"
- Logs keep only IDs, counts and step names, never names, amounts or passwords. Delete logs after 14 days. Add an "Export diagnostics" button instead of automatic uploads.
- **Done when:** a dealer installs it without admin rights, pairs it, saves the password, and can see that our server never received it.

## Step 8 — Recipe and form-filling engine *(L)*

> **Engine built (4 Dec 2026). The Diversey recipe is a draft until Step 0.**
> - **Recipe** (`helper/recipes/ebizwiz.json` with `.sig`): JSON data saying, for each field, where it is, what kind it is (text, select, tick, date or lookup), where its value comes from in our feed, whether it is required, and whether the page reloads after it. It also covers the login, the "please wait" sign, the item grid and Save, Trn Total, and Submit, which is never clicked.
> - **Signing:** we sign recipes with ECDSA P-256 using `tools/RecipeSigner`. The private key is in the signer's own `%USERPROFILE%\.grocerykhata` folder, not in the repository. The public key is built into the helper (`RecipeKey.cs`). A changed recipe, or one naming any site other than `indiacrm.solenis.com`, is refused.
> - **Engine** (`GroceryKhata.Helper.Browser`, Playwright on the PC's Edge):
>   - It runs visible, in its own profile folder, at a fixed window size.
>   - Every request to any other site is blocked.
>   - It logs in; if the portal asks for an OTP, the dealer types it in the browser window.
>   - The self-test finds every field without typing anything.
>   - It waits for each part-reload to finish.
>   - A lookup must find exactly one match.
>   - It checks that each typed value stayed in its field.
>   - It adds item lines one at a time, checking the row count after each.
>   - It compares Trn Total with our total (within ₹1).
>   - It never clicks Submit. In test mode it also covers the button.
> - **Helper window:** a "Test mode" tick, on by default. The portal password is taken from the vault, or asked for this run only. Bills are filled one at a time, each waiting for the dealer's OK. Outside test mode a bill is marked filled or failed in the app. An unconfirmed recipe always runs in test mode.
> - **Tests:** 11 helper tests pass. They drive the real Edge against a stand-in WebForms page and check:
>   - filling in test mode;
>   - an unclear party lookup stops the helper;
>   - a total ₹10 off stops the helper;
>   - the self-test names a missing field;
>   - a tracker site is blocked;
>   - signature tampering is refused.
> - **Still open:**
>   - The field locations in `ebizwiz.json` are guesses (`confirmed: false`). Fix them in the Step 0 session with the dealer, set `confirmed: true`, then re-sign with `RecipeSigner sign`.
>   - The plan's "done when" (three real November invoices, in test mode, with the dealer watching) still needs that session.
>   - Recipes ship inside the helper for now; downloading them from our server comes with the update hosting.

- Playwright for .NET, driving the PC's Edge, **visible**, in its own profile folder, at a fixed window size.
- A **recipe** file per company, downloaded from our server and signed so the helper can tell if it was changed. It lists, for the Distributor Sales form: each field's location, the fill order, the waits, the expected pop-ups, and the Submit button (never clicked by the helper).
- The helper may open **only** `indiacrm.solenis.com`.
- **Self-test** at start-up: open the form and check that every field can be found, without typing anything. Report broken fields to support.
- WebForms handling: after each lookup or change, wait for the page to finish reloading its part, then check the next field. Lookups need an exact match, or the helper stops. Add item lines one by one and check the row count after each.
- **Test mode:** fill everything and cover the Submit button, for training and for checking new recipes.
- **Done when:** in test mode, the helper fills three real November invoices correctly, with the dealer watching, and nothing is saved in the portal.

## Step 9 — Duplicate check and one-invoice-at-a-time flow *(M)*

> **Done against the stand-in portal (4 Dec 2026). The real search page's field locations wait for Step 0, like the form's.**
> - **Recipe search section:** where to type the invoice number, the result rows, the "no records" sign, and the Trn No and date cells. There's also a list of the portal's known pop-ups; any other pop-up stops the run.
> - **Duplicate check** (`PortalFiller.FindAsync`): it searches by invoice number and matches the date too, because numbers start again each year. The page must show either rows or "no records"; anything else is a **failed search, and the run stops**, never assuming the bill isn't there. A match is photographed into `screenshots\`, and its Trn No is kept.
> - **Journal on the PC** (`InvoiceJournal`, `journal.json`): states are Pending, Checking, Filling, WaitingForDealer, Submitted, Reported, AlreadyInPortal, Failed and Skipped, keyed by company + invoice no. + date. It is written after every change, by a swap, so a crash never leaves half a file. In the app the same bills are marked filled, failed or reported (with the Trn No).
> - **Run loop** (`InvoiceRunner`), one invoice at a time:
>   1. Search.
>   2. If the bill is found, mark it reported with its Trn No and skip it.
>   3. Otherwise fill it.
>   4. The dealer checks the screen and clicks Submit.
>   5. Search again to confirm, and take the Trn No.
>
>   It pauses 0.3–0.9 s between fields and 5–15 s between invoices. It stops on a failed search, an unknown pop-up, or 3 failures in a row. Every retry searches first.
> - **Tests** (16 helper tests pass):
>   - running the month twice enters the bill once, and the second run finds it as SA300;
>   - a line dropped mid-invoice fails that bill, and the next run searches, then fills it once;
>   - a broken search page stops before anything is typed;
>   - an unknown "Session expired" pop-up stops the run;
>   - four unclear parties stop the run after three.

- Before every invoice, search the portal (Quick Search → Distributor Sales) by invoice number, and by date and party if numbers repeat across years.
- If found, mark it **already in portal**, take a screenshot, save the portal's Trn No, and skip it. **If the search itself fails, stop. Never assume "not found".**
- Each invoice moves through: pending → checking → filling → waiting for dealer → submitted → reported. It can also end as failed or skipped. These states are saved on the PC and in our app, keyed by company + invoice no. + date.
- After any crash or doubtful submit, run the duplicate check again before retrying.
- Human speed: 0.3–0.9 s between fields and 5–15 s between invoices. Stop after 3 failures in a row or on any unknown pop-up.
- **Done when:** running November twice creates no second entry, and pulling the network cable mid-invoice ends with a clean restart of that invoice.

## Step 10 — Stop before Submit, dealer submits, mark reported *(M)*

> **Done against the stand-in portal (4 Dec 2026). The real success message and its Trn No format wait for Step 0.**
> - **Read-back:** after filling, the helper reads the line count and Trn Total back from the form.
> - **Banner** across the top of the portal page, for example: "Invoice 2026-27/0457 filled: 4 lines, ₹12,345.00. Check the form, then click the portal's SUBMIT. [Skip] [Stop]".
>   - It is green when the read-back matches our bill, and red ("ours is ₹…: check before submitting!") when the total differs.
>   - A differing total is no longer thrown away: the dealer decides.
>   - The Submit button is outlined. In test mode it is covered, and the banner offers [Next] [Stop].
> - **After Submit:** the helper waits up to 30 minutes for the **dealer's own** click on Submit. The recipe's new `success` section names the portal's saved message and how to read the Trn No from it. This works across the portal's page reload after Submit.
>   - The helper takes a screenshot (`…-submitted.png`) and marks the bill **reported** in the app, with its Trn No.
>   - If the message shows no number, it searches the portal for it.
> - **Skip** leaves the bill **pending** in the app (the helper no longer marks "filled" before the dealer acts), so it comes up again next run.
> - **Stop**, or no answer, leaves the bill in doubt on the PC, so it is searched for first next time.
> - **Tests** (17 helper tests pass):
>   - the dealer submits, the portal shows SA300, and the bill is marked reported once;
>   - a second run finds it, and nothing is entered twice;
>   - the banner is green for a match and red for a ₹10 difference;
>   - two skipped bills leave no mark in the app;
>   - after a dropped line, the retry ends reported;
>   - test mode marks nothing.
> - **Still open:** the "done when" (five live invoices submitted by the dealer) needs the corrected recipe from Step 0. "Upload Doc" with the bill PDF is still for later.

- After filling, read back from the form the line count and the total, and compare them with our data.
- Show a banner across the top of the page. It reads, for example: "Invoice 2026-27/0457 filled: 4 lines, ₹12,345. Check the form, then click the portal's SUBMIT. [Skip] [Stop]". It turns **red** if the read-back does not match.
- Highlight the Submit button and wait for the **dealer** to click it.
- Detect the portal's success signal (found in Step 0), read the new Trn No, take the screenshot, and mark the bill **reported** in our app.
- Optional, later: upload the bill PDF through "Upload Doc", once we have a PDF (see Open questions).
- **Done when:** the dealer submits five live invoices, each one shows "reported" with its portal Trn No in our app, and a skipped invoice stays pending.

## Step 11 — Screenshots, run history, privacy *(S–M)*

> **Done (4 Dec 2026), except screenshot upload, which stays off and isn't built.**
> - **On the PC** (`ScreenshotStore`), each invoice's pictures go to `screenshots\<company>\<yyyy-MM>\<invoice>\`:
>   - `before.png` (with the banner, before Submit);
>   - `after.png` (the portal's saved message);
>   - `found.png` (already in the portal).
>
>   They are full-page. Password boxes, and any text or typed value that looks like an Indian mobile number, are blacked out. Pictures are deleted after **90 days** (`ScreenshotDays` in settings), and empty folders go with them.
> - **Debug traces** (Playwright: steps, page snapshots, network) are recorded only while each invoice is filled, never during login. They are kept as `trace.zip` beside its screenshots **only when that invoice failed**.
> - **On the server** (`portal_runs`, `portal_run_items`, shop-isolated): the helper sends each finished run with its start, end, test mode, version, why it stopped, and each invoice's result, Trn No and reason code. It sends no names, amounts or pictures. A repeated send is kept once, and bills of another shop are dropped. The route is `POST /api/helper/v1/suppliers/{id}/portal-runs` (helper key only).
> - **Owner screen:** the **Portal helper runs** box on the company's Claims tab, for example "12 entered · 3 already there · 2 need attention". It lists the bills needing attention with the customer and the reason, and says why a run stopped. It has two buttons:
>   - **Retry failed:** puts those bills back to "to do" for the next run;
>   - **Export list:** a CSV of every bill in the run.
>
>   Texts are in English, Hindi and Gujarati.
> - **Tests:**
>   - backend: 17 claims tests (run report, duplicate send, bad report, normal login refused, counts, CSV, retry, another shop refused);
>   - helper: 18 tests (before and after pictures in the right folder, trace kept only for the failed bill, phone and password masking, 90-day clean-up, the items each run sends);
>   - frontend: 265 tests.

- Take one screenshot before Submit and one after. Save them on the dealer's PC under `company/month/invoice`. Mask phone numbers and the password field. Delete after 90 days, with a setting to change this.
- Our server stores only the **run history**: run date, counts, each invoice's result and Trn No. No screenshots go to the server unless the owner switches that on.
- Debug traces (full page records) only for failed invoices. Never trace the login. Keep traces on the PC.
- Owner screen: **Portal runs**, showing "12 entered, 3 already there, 2 need attention (reasons)", with "Retry failed" and "Export list".
- **Done when:** the owner can see last month's run in our app, and the matching screenshots open on the dealer's PC.

## Step 12 — Pilot, signing, release *(M)*

> **Partly done (4 Dec 2026): the parts that need no money or dealer are ready; the certificate and the pilot are yours.**
> - **Signing ready in `helper/pack.ps1`:**
>   - `-AzureSignFile` (or `GK_AZURE_SIGN_FILE`) is for Azure Trusted Signing, the cloud option;
>   - `-SignParams` (or `GK_SIGN_PARAMS`) is for signtool with a certificate or USB token.
>
>   An unsigned build prints a warning not to give it to dealers.
> - **Dealer guide:** `helper/docs/Dealer guide.md`, one page. It covers install (including the "Windows protected your PC" box), linking, test mode first, the green/red banner, what to do when it stops, and what stays on the PC. Its button names match the app and the helper.
> - **Tests already in place:**
>   - backend: feed, pairing, scopes, reported marks, shop isolation (all 715 pass);
>   - helper: self-test, duplicate check, in-doubt bills after a crash or close (18 pass).
> - **All new screens** are in English, Hindi and Gujarati.
> - **Still to do (needs you):**
>   1. Buy the OV certificate, or set up Azure Trusted Signing.
>   2. Step 0 with the dealer: read the real portal's fields, success message and Trn No, then set the recipe to `confirmed:true` and re-sign it.
>   3. Build with `./pack.ps1 -Version 0.1.0` and put the files on the server's `/helper/updates`.
>   4. Pilot one dealer for one month, test mode first.

- Buy an OV code-signing certificate (cloud signing is easier than a USB token) and sign every release with it.
- Pilot with **one** dealer for one month: test mode first, then live with the dealer watching each Submit.
- Tests:
  - backend: feed, pairing, scopes, reported marks, shop isolation;
  - helper: recipe self-test, duplicate check, crash restart.
- All new screens in English, Hindi and Gujarati (`enMore.ts`, `hiMore.ts`, `guMore.ts`).
- Write a one-page dealer guide, including the "unrecognised app" warning on first install.
- **Done when:** the pilot dealer reports a full month with no wrong or double entries and says it saved time.

## Step 13 — Claims later *(S–M)*

> **Built (4 Dec 2026). The December claim itself waits for Step 0 and the pilot.**
> - **App to helper (helper key only):**
>   - `GET /api/helper/v1/suppliers/{id}/claims` gives the draft claims, oldest first: Ref No (our claim no.), Ref Date, period, amount, remarks, and the bills in each claim **not yet reported** in the portal.
>   - `POST …/claims/{claimId}/sent` with the DC number makes the claim **Raised**, with the DC number as the company's ref and an event "In the portal by helper: <PC>". Sent again with the same number, nothing changes; another number is refused. A read-only helper is refused.
> - **Owner's claim screen:** a draft claim warns when its bills aren't in the portal yet, in English, Hindi and Gujarati: "N bills in this claim are not in the company portal yet… or this claim money is lost". It lists them.
> - **Helper:** a new **Send a claim…** button.
>   1. It takes the oldest draft claim and warns about unreported bills.
>   2. It logs in and fills only the claim header.
>   3. It outlines "Claim Is Sent", covered in test mode. The banner is green, or red when bills are missing.
>   4. It waits for the dealer's own click, reads the DC number and marks the claim Raised.
>
>   Screenshots go to the company/month folder as `claim-<no>`.
> - **Recipe:** the `ebizwiz.json` claim form is a guess, like the rest (re-signed). It needs Step 0 on the real Claim Entry page before it runs live.
> - **Tests:**
>   - backend: 18 claims tests, including the new helper-claims test;
>   - helper: 21 tests, including the claim header filled, the DC number read after the dealer's click, the red banner and covered button in test mode, and a recipe with no claim form refused;
>   - frontend: 265 tests.

- The portal fills the claim's item list **by itself** from the month's Distributor Sales. So the helper only needs the claim header: Ref No, Ref Date, claim period, claimed amount and Remarks. It then stops before the dealer clicks "Claim Is Sent".
- Before filling, check that every bill in the claim is marked **reported** (Step 2). Warn about any that are not, because each missing sale is lost claim money.
- After sending, set our claim status to Raised, with the portal's DC number.
- **Done when:** the December claim is raised in the portal by the dealer's click, and our claim screen shows the same amount and DC number.

## Step 14 — Place orders on Diversey from our app *(M)*

> **Built (4 Dec 2026). A real order waits for Step 0 (the Place Order and order-search pages) and the pilot.**
> - **On the company:** portal settings now have **Order To**, **Order Type** and **Order Pl. Type** (blank means Fresh).
> - **On the order:** a **Send to <company> portal** button, shown for claim companies.
>   - It is refused when the company has no portal address, or the order isn't placed.
>   - It is also refused when an item has no company code or portal unit; the refusal names those items.
>   - While waiting, the order says "Waiting for the portal helper" and offers **Don't send**. Once placed it shows "In the company portal: order no. …".
>   - Migration `PortalOrders` adds `portal_send_at` and `portal_order_no` to orders.
> - **Helper feed:**
>   - `GET /api/helper/v1/suppliers/{id}/portal-orders` gives each order:
>     - our PO number (`PO-<number>`), its date and the company's three settings;
>     - the remarks (the order's note);
>     - the lines in the portal's unit (5 cans = 2.5 cases), at DP × factor, and the total.
>   - `POST …/{orderId}/placed` saves the portal's order number and moves the order to **Sent**, via the portal. The same number again changes nothing; another number is refused; a read-only helper is refused.
> - **Helper:** a new **Send orders…** button. For each order:
>   1. It searches the portal for our PO number first. If the order is found, it takes its number and types nothing. This also covers a crash right after Submit.
>   2. Otherwise it fills the header, then each line, checking that each line goes in exactly once.
>   3. The banner lists every item and quantity. It turns **red** when the portal's line count or total differs from ours.
>   4. The dealer clicks Submit. There is no auto-submit for orders.
>
>   Screenshots go to `order-<PO>` folders.
> - **Checking quantities:** the helper checks the line count and the total. It doesn't read back each line's quantity on its own, so a wrong quantity shows up as a wrong total.
> - **Recipe:** the `order` section of `ebizwiz.json` is a guess, like the rest (re-signed).
> - **Tests:**
>   - backend: 137 tests across claims, orders and ledger, including the new send-to-portal test;
>   - helper: 24 tests, including:
>     - filled in the portal's units, the dealer submits, and a second send finds the order instead of placing it again;
>     - a line that goes in twice stops the order;
>     - a different total turns the banner red, with Submit covered in test mode;
>   - frontend: 265 tests.

Our app already has purchase orders: "What to order", "Orders placed" and "Goods to come" (`Ledger/PurchaseOrders.cs`), with stages Placed → Sent → Confirmed → Dispatched (`Ledger/GoodsTracking.cs`). This step lets the helper put such an order into the portal's **Place Order** screen.

- **On the company (in our app):** the portal's **Order To** (office or warehouse), **Order Type** and **Order Pl. Type** (Fresh), kept with the company's other portal defaults (Step 5).
- **On the order:** a **"Send to Diversey"** button for orders to a company that has a portal. It only works when every line has a Diversey item code (from the claim prices screen) and a portal unit (Step 4); any item missing them is listed for fixing first.
- **Feed:** the helper fetches open orders marked "to send", with our PO number and date, the item codes and quantities **in the portal's unit** (for example 10 pieces = 2.5 cases), and remarks.
- **Helper fills Place Order:** header, then one item line at a time, using the same recipe engine (Step 8) with a separate Place Order recipe.
- **Duplicate check first:** search the portal for our PO number. If it is already there, take its order number instead of placing it again. This also covers a crash right after Submit.
- **Stop before Submit, always.** An order is money and stock, so there is **no auto-submit setting for orders**, even later. The banner shows each item, quantity and the total, and turns **red** if the portal's lines, quantities or total differ from our order. The dealer clicks Submit.
- **After Submit:** the helper reads the portal's **Trn No (order number)** and saves it on our purchase order. The order moves to **Sent** with "sent via Diversey portal", plus a screenshot (kept on the PC, as in Step 11).
- **Done when:** a real order made in our app is placed in the portal by the dealer's click, our order shows the portal's order number, and sending it a second time finds the existing order instead of making a new one.

## Step 15 — Order status back from the portal *(S–M)*

> **Built (4 Dec 2026). The real order-search columns wait for Step 0.**
> - **Read only:** the helper searches the portal's order list by our PO number and reads the row's status, plus the transporter and LR number when they are shown. It never clicks anything on an order.
> - **When it checks:**
>   - after every sales run and every order run, in the same login;
>   - or with the new **Check order status** button.
>
>   Each order is checked at most once a day (server side: 20 hours), with a human pause between orders.
> - **Mapping:**
>   - Not Received stays **Sent**.
>   - Part or Full Delivery Under Transit becomes **Dispatched**, and the lorry (transporter, LR, vehicle) is added once, matched by its LR number.
>   - Part Delivery or Fulfilled becomes Dispatched, with "receive the goods against this order". Stock is still received by the person.
>   - Cancelled is shown in red for the owner to check. Our order stays open.
>   - A status word the recipe doesn't know is logged and left alone.
> - **App:** the order card and **Goods to come** show "Portal order SO…: all on the way", and so on, in English, Hindi and Gujarati. Migration `PortalOrderStatus` adds `portal_status` and `portal_checked_at`.
> - **Routes (helper key):**
>   - `GET …/portal-orders/status-due`;
>   - `POST …/portal-orders/{orderId}/status`. A read-only helper is refused.
> - **Recipe:** `order.status` in `ebizwiz.json` is a guess (column positions), re-signed.
> - **Tests:**
>   - backend: 137 tests, including status due once a day, the mapping, the lorry noted once, and cancelled flagged;
>   - helper: 25 tests, including status read and mapped, an unknown word giving no code, a missing order giving null, and the portal left unchanged;
>   - frontend: 265 tests.

The portal tracks every order: Not Received → Part Delivery Under Transit → Part Delivery → Full Delivery Under Transit → Fulfilled / Cancelled.

- **Read-only check:** when the dealer runs the helper (or presses "Check order status"), it looks up each open Diversey order by its portal order number and **only reads** the status. It never changes or cancels an order in the portal.
- **Map to our stages:**
  - Not Received → stays **Sent**
  - Part / Full Delivery Under Transit → **Dispatched**, with the transporter and LR number if the portal shows them
  - Part Delivery / Fulfilled → a note on the order to **receive the goods**; the goods are still received in our app by the person, against the order, so stock and Diversey's account stay correct
  - Cancelled → the order is flagged for the owner to look at
- **"Goods to come"** then shows what Diversey has really sent, and how old each open order is.
- **Gentle on the portal:** check at most once a day per order, at human speed, during the same login as the sales run.
- **Done when:** for a test order, the status changes in the portal show up on our order within one helper run, and nothing in the portal is changed by the check.

---

## Order and size

| Step | Size | Needs |
|---|---|---|
| 0 Dealer session, authorisation, letter, bulk-upload check | S (no code) | — |
| 1 Fix company-sales.csv | S | — |
| 2 "Reported" mark per bill | M | 1 |
| 3 Customer → portal party link | M | 0 |
| 4 Portal units per item | S | 0 |
| 5 Portal sales feed + company defaults | M | 1, 2, 3, 4 |
| 6 Helper pairing and key | M | 5 |
| 7 Helper install, password vault | M | 6 |
| 8 Recipe + filling engine | L (largest) | 0, 7 |
| 9 Duplicate check + per-invoice flow | M | 8 |
| 10 Stop before Submit, mark reported | M | 9 |
| 11 Screenshots, run history, privacy | S–M | 10 |
| 12 Pilot, signing, release | M | all above |
| 13 Claims | S–M | 10 |
| 14 Place orders from our app | M | 0, 4, 5, 10 |
| 15 Order status back | S–M | 14 |

Steps 1 to 5 are inside our current app, and they pay off even without the helper. The dealer gets a correct export, a "reported" tick, party links and a clean feed for typing by hand. **If Diversey offers an Excel upload in Step 0, stop after Step 5 and build an upload file instead of Steps 6 to 11.** Steps 6 to 11 are the helper itself. Step 8 carries the most risk, because the portal fields are not yet confirmed.

## Open questions for the client / Diversey

1. **Invoice Amount:** should the portal's "Distributor Invoice Amount" be the whole GST bill, or only the Diversey items? Mixed bills will always fail the match check if it is the whole bill.
2. **Trn Total:** does the portal's total include GST? (The studied sale showed ₹20,685.90, but it was not clear.)
3. **Bulk upload:** does the dealer's login have any Import/Excel option for Distributor Sales? If not, will Diversey give a template, or confirm in writing that the dealer may use an assistive tool on its own PC?
4. **Distributor Agreement:** does it, or the full DERP terms, say anything about software, automated entry or sharing logins?
5. **Mandatory fields:** which header fields must be filled: Sales Person, Terms & Conditions, PO No/Date, LR No/Date, Dispatch Mode?
6. **Units:** what UOM and conversion factor does the portal use for each Diversey item? Can the dealer export the item or UOM list?
7. **Upload Doc:** is attaching the invoice copy required? In what format (PDF or image), and how large?
8. **Duplicate rule:** can the same invoice number appear in two financial years? Should the check also match date and party?
9. **Party approval:** how long does the TM + CS approval of a new party take? Should the helper hold those bills until approved?
10. **Who runs it:** will the owner or a staff member sit with the helper each month? Is a one-time code or CAPTCHA ever shown at portal login?
11. **Screenshots:** may we keep a small proof image on our server, or should all screenshots stay on the dealer's PC?
12. **Place Order:** which Order To (office or warehouse) and Order Type does the dealer use? Is the Chemical Order flag ever needed? Can a placed order be changed in the portal, or only cancelled by Diversey?
13. **Order status:** does the portal show the transporter, LR number or Diversey invoice number on a dispatched order?
14. **Other brands:** which other companies have a similar portal, and is it also eBizWiz?

---

## Conclusion

The hard part of this project is not the automation. It is the data. The two CSV bugs show that a rate before GST and a rate with GST, or a whole bill and one company's share, are easy to mix up, and the portal's own match check exists because dealers mix them up when typing. Getting Steps 1 to 5 right turns our app into the dealer's "single truth" for Diversey sales. It is worth doing whether the last mile is our helper, a Diversey Excel upload, or a future vendor API. The helper is then a thin, replaceable layer on top of that truth.

The legal and privacy picture favours a narrow, visible tool. The dealer logs in, watches, and clicks Submit; we hold no passwords and keep no screenshots by default. The same design is also the easiest to defend if Diversey ever asks what the software does. Asking Diversey first, in writing, costs one letter. It may also replace six steps of work with a file upload.

---

## Appendix — Draft wording (needs a lawyer's review; not legal advice)

These drafts were written from the research findings. They are **not** vetted legal text. An Indian technology lawyer must review and adapt them against the dealer's real Distributor Agreement and the full DERP Terms of Use before anyone signs or sends them.

### A. Dealer authorisation (in-app tick box plus signed PDF), outline

> I, [Name], [designation] of [Dealer firm, GSTIN], an authorised distributor of Diversey India Hygiene Pvt Ltd, instruct and authorise [Our Company] software ("Helper") to prepare and fill, on my computer and in my own logged-in session, entries of my firm's secondary sales invoices and claims into the Diversey DERP/eBizWiz portal, using data from my firm's records in [App]. I confirm that:
> 1. I will log in myself, and my portal credentials remain stored only on my device and are not shared with [Our Company].
> 2. I will review every entry and personally click the final Submit.
> 3. I have checked that this use is permitted under my Distributor Agreement and the DERP Terms of Use, or I have obtained Diversey's permission.
> 4. [Our Company] processes my customers' data only on my instructions as my data processor and will not use it for any other purpose.
> 5. I may withdraw this authorisation at any time in Settings, and the Helper will stop immediately.
>
> I remain responsible for the accuracy of submitted entries.

**Also add to our dealer Terms / data-processing clause:**

- we act as processor only, on the dealer's instructions;
- the security measures we use;
- breach notice to the dealer without delay (suggested 24 to 48 hours, so the dealer can meet the 72-hour Board report);
- no sub-processors without notice;
- deletion when the contract ends;
- logs kept for at least one year;
- a liability cap;
- no responsibility for portal changes or rejections by Diversey.

### B. Approach letter to Diversey India (sent by the dealer, or jointly), outline

> **Subject:** Request for approved method to submit monthly secondary sales and claims – [Dealer name, Distributor code]
>
> Dear [ASM / Channel Ops / IT],
>
> We enter all sale invoices and claims into DERP each month as required. To reduce manual re-keying errors, our billing software [App, by Our Company] can prepare these entries directly from our GST invoices. We request:
> (a) written confirmation that we may use this assistive tool on our own PC, operated by our staff, with our credentials never leaving our premises and every submission confirmed manually; and/or
> (b) the DERP bulk-upload (Excel/CSV) template or file specification; and/or
> (c) contact with your eBizWiz/DMS team about an approved file or API feed.
>
> The tool does not access any data other than our own account, does not bypass any security control, and runs at normal user speed. We are happy to demonstrate it and to follow any conditions Diversey specifies.
>
> Regards, [Dealer]
