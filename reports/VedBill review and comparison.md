# VedBill shines at GSTR-1 but its books break

VedBill v4.6.2 is a polished-looking Windows billing app with **one excellent part, its GSTR-1 export and validator, and a set of accounts that do not add up**. In one evening of hands-on testing with made-up data (one sale, one credit note, one purchase, one payment), **the Balance Sheet did not balance** (liabilities −₹11,452 against assets ₹1,048), **the Trial Balance was off by ₹0.40**, the Day Book counted an unpaid purchase as cash out, and **a credit note was saved for 5 butters against a bill that sold 2, to a different customer, at full price**. Its forms accept a wrong-check-digit GSTIN, salt at 18%, a price below cost and above MRP, a batch that expires before it is made, and a unit conversion of 0 ([hands-on log](../research_notes/VedBill%20review%20and%20comparison/vedbill_hands_on_log.md)). **The website says "₹0 / Lifetime", "unlimited invoices" and "no hidden costs", but the installed app has four paid plans (Offline Gold/Platinum, Cloud Gold/Platinum, ₹799 to ₹7,999) and a free tier capped at 5 sale invoices a week and 20 items** ([pricing notes](../research_notes/VedBill%20review%20and%20comparison/vedbill_product_pricing_features.md), [static review](../research_notes/VedBill%20review%20and%20comparison/vedbill_installed_app_static_review.md)). Against it, **Apna Kaarobar is stronger on correctness, khata, GST checks at entry time, GSTR-2B matching, e-way bill and e-invoice JSON, multi-device use and trade depth** (jewellery, pharmacy, dairy). VedBill is ahead on **GSTR-1 polish (official Excel template, IFF/QRMP rules, a 20-rule pre-export check), a free GSTIN lookup from the GST portal, Excel everywhere, recycle bin and merge tools, and desktop counter comforts**. The gaps worth building come to roughly **5 to 8 weeks** for one developer, led by GSTR-1 Excel plus stricter pre-export checks and the GSTIN portal lookup. This report only recommends; nothing should be built yet.

## How VedBill was tested, and what was not

VedBill was installed on this laptop on 12 Dec 2026 and run on the **Free plan with a "Single PC (Local)" company**, logged in as owner. The test company was "Test Kirana Mart", Lucknow (UP), with a made-up GSTIN that has a valid check digit; every party and item was invented.

**The testing method changed part way through.** The computer-use tool broke after the laptop locked (screenshots came back blank and clicks were not delivered). **With the user's approval, VedBill was restarted with Chromium's remote-debugging port (local only)** and driven by real mouse clicks and typing sent through that port, with a screenshot after each step. A few form fields were filled by setting values through the page's own input events. Every result below was seen on screen or read from the live page ([hands-on log](../research_notes/VedBill%20review%20and%20comparison/vedbill_hands_on_log.md)). Separately, the packaged app code was read without running it, to list screens, validation messages, plans and network use ([static review](../research_notes/VedBill%20review%20and%20comparison/vedbill_installed_app_static_review.md)).

**Not exercised by hand:** a POS sale, an expense entry, backup and restore, the recycle bin, merge, the barcode label designer, import, converting a quotation, order or challan into a bill, the free-tier limit itself (only one sale was made), WhatsApp sending, Ved AI (needs the user's own Gemini key) and multi-user sync. What those do comes only from the code reading. **Our own app was not hand-tested in this round either**; its side of the comparison comes from a code survey ([our feature map](../research_notes/VedBill%20review%20and%20comparison/our_app_feature_map.md)).

VedBill's public support line is **+91 7975031741** ([VedBill home](https://vedbill.com/)).

## What was tested, field by field

### Items

| Test | Result |
|---|---|
| Save with empty name | Not saved; name marked required. No message caught. |
| Tata Salt, HSN 2501 (salt, nil-rated) at GST 18% | **Saved, no warning.** No HSN-against-rate check on the form. |
| Sale ₹28, purchase ₹30, MRP ₹25 | **Saved, no warning** (below cost and above MRP). The bill later shows the row in red; the item form never warns. |
| Unit left blank | Saved; the invoice printed "PCS". |
| Opening 50 @ ₹30 | Stock value ₹1,500. Correct. Rack and low-stock level saved. |
| Duplicate name / duplicate barcode | **Both blocked** with clear messages. Good. |
| Unit conversion of 0 | **Accepted** ("Unit settings saved"). The wording "1 PIECES = [x] CARTONS" runs the opposite way to its own example "1 BOX = 12 PIECES". |
| Batch with mfg 20-12-2026, expiry 01-11-2026 | **Accepted** (expiry before manufacture, already expired). |
| Tax list | None, GST/IGST 0 / 0.25 / 3 / 5 / 12 / 18 / 28 / **40%**, Exempt. |

### Parties (customers and vendors)

| Test | Result |
|---|---|
| Phone "12345" | Rejected: "must be between 8 and 15 digits". 8 to 9 digit numbers still pass. |
| PIN "2260" | Rejected: "must be exactly 6 digits". Good. |
| GSTIN 09ABCDE1234F1Z5 (wrong check digit) | **Accepted**, stored as "Unregistered". The code has no checksum test anywhere. |
| Valid GSTIN typed | GST type and state **not filled in** from the GSTIN. Set by hand. (The paid portal lookup does fill them.) |
| Opening ₹5,000 To Pay | Saved, shown as Payable. Correct. |
| Party with ₹0 balance | Shown with a **red "Payable" label**. |
| Party type | None. Every party is listed as "Customer". |

### Company profile and settings

| Area | What we saw |
|---|---|
| Company form | State not taken from the GSTIN; picked by hand. Signature pre-filled with "VedbillDemoSign". |
| Stock | **"Stop Negative Stock Sale" is off by default.** |
| Tax | **"Enable Place of Supply" is off by default**; tax still switched correctly from the party's GSTIN. Cess, reverse charge, composition, TCS/TDS present. |
| Enter Key Flow | A per-screen editor for where Enter moves next. **Clever.** |
| Invoice and POS print | ~36 orderable columns, "You Saved" line, HSN summary style, multi-copy, A4/A5/thermal, ESC/POS raw and raster for Indic scripts, cash drawer, UPI QR. |
| AI | Gemini auto-fill and Ved AI both need **the user's own Gemini API key**. |
| WhatsApp | Default mode is "Scan QR Code" on the desktop, an unofficial WhatsApp Web client ([static review](../research_notes/VedBill%20review%20and%20comparison/vedbill_installed_app_static_review.md)). |

### Sale invoice

| Test | Result |
|---|---|
| UP shop billing a Maharashtra GSTIN | **Switched to IGST by itself.** Printed "State of supply: Maharashtra". Correct. |
| Typing qty "60" | Became **601** (appended to the default 1). |
| Salt 60 with 50 in stock | **Allowed**; stock goes negative by default. |
| Butter 2 × ₹275 −10% @5%, Salt 60 × ₹28 @18% | ₹519.75 + ₹1,982.40 = ₹2,502.15, round-off −₹0.15, **₹2,502. Correct.** |
| Total qty cell | "62" (kg-style salt and butter packs added together). |
| "View Profit" | **Per-line FIFO cost layers**, net profit −₹125.15. Correct and genuinely useful. |
| Escape on an unsaved bill | Offers **Save as Draft**. Useful. |
| Save and print | In-app viewer, no OS print dialog. Invoice has GSTINs, state codes, HSN table, amount in words, "You saved ₹85", two copies. |

### Sale return (credit note)

| Test | Result |
|---|---|
| Original invoice field | **Free-text box**, not a pick from real bills. |
| Return 5 butters "against invoice 1" for Sharma Kirana (never billed; invoice 1 was Gupta's, 2 butters at 10% off) | **Saved with no check.** ₹1,444 at full price, discount ignored, stock up by 5. |
| Tax halves | CGST/SGST printed ₹34.38 + ₹34.38 against a tax of ₹68.75. |

### Purchase and payment

| Test | Result |
|---|---|
| Purchase with supplier Bill No blank | **Saved.** The supplier's bill number is needed for ITC matching. |
| 100 × ₹30 + IGST 18% | ₹3,540, stock +100. Correct. |
| Payment out ₹10,000 against ₹7,038 due | **Saved, no warning.** Marked "Unused"; no bill-wise allocation on the form. |
| "Send SMS" on payment | **On by default.** |
| Cash balance | **Allowed to go to −₹9,000.** |

### Reports (54 in the Reports Center)

| Report | Result |
|---|---|
| Stock Summary | Quantities and ₹9,450 value correct. **Warehouse filter lists demo godowns** ("Main Godown (BLR)" and two more) this company never made. Total "117 Units" mixes units. |
| Stock Aging | FIFO value ₹9,525, **not matching** the Stock Summary's ₹9,450 while saying "Stock Summary Match". |
| Expiry Report | Correctly flags the batch expired 41 days, ₹6,750 at risk. **The dashboard card said "No items expiring soon" at the same time.** |
| GSTR-1 | B2B rows correct. **The credit note appears as B2B under the invalid GSTIN** of an "Unregistered" party. Tax shown to 3 decimals. **The "GSTR Errors" strip showed all green.** |
| GSTR-3B | Outward ₹2,175, ITC set-off correct, but **the credit note is not deducted** although GSTR-1 includes it. |
| Profit & Loss | Loss ₹250. **Arithmetically correct**; opening stock is a debit, not profit (unlike BUSY). |
| Balance Sheet | **Does not balance**: −₹11,452 against ₹1,048. A "Difference in Opening Balance" of −₹5,000; Gupta shown as creditor and debtor at once. |
| Trial Balance | Debit ₹22,485.75, credit ₹22,486.15: **off by ₹0.40**. That equals the credit note's +₹0.25 round-off plus the sale's −₹0.15, so round-off is most likely not posted to the books. |
| Party-wise P&L | Sales ₹744.60, profit −₹305.40, **disagreeing with the P&L** (₹800, −₹250). |
| Day Book (the "Cash/Bank Book" link opens it, the wrong report) | Counts the full ₹2,502 sale as money in (₹1,000 was received) and the unpaid purchase and the credit note as money out. Closing −₹12,482 against real cash −₹9,000. |

### Other

The dashboard chart marked today as yesterday (likely a UTC date bug) and empty cards read "None Sales". Expenses, POS hotkeys (F2 qty, F3 discount, Alt+N split payment, Alt+O drawer) and the sidebar menus were seen but not used to save entries. **Ved AI is labelled "Phase 1 Read-Only"** in the app, yet the code gives it a tool that changes settings such as negative stock and GST ([static review](../research_notes/VedBill%20review%20and%20comparison/vedbill_installed_app_static_review.md)).

## The website and the installed app tell different stories

The biggest finding outside the forms is about **pricing**. The website offers one plan, **"Full Version, ₹0 / Lifetime"**, and promises "unlimited invoices, add unlimited products" with "no monthly charges, no yearly renewals" ([VedBill pricing](https://vedbill.com/pricing)). Its Vyapar comparison calls VedBill "100% Free Forever" with "Unlimited Forever" invoicing ([Vyapar alternative](https://vedbill.com/vyapar-alternative)). **The installed app says otherwise.** Its plan table holds Free (lifetime, 1 device), Offline Gold ₹799/year, Offline Platinum ₹1,199/year or ₹7,999 lifetime, Cloud Gold ₹1,199/year and Cloud Platinum ₹1,599/year, with Razorpay checkout and a 15-day trial. **The free tier allows 5 sale invoices a week and 20 items**, no WhatsApp and no backup; POS, barcode, bulk tools, TDS/TCS, wholesale pricing and even the Enter-key flow carry Gold or Platinum badges ([static review](../research_notes/VedBill%20review%20and%20comparison/vedbill_installed_app_static_review.md)). A kirana shop doing 30 bills a day would hit the free limit on its first morning. These limits are checked only in the app's screens, not in its local server.

Other claims also fail against the code. The site advertises **LAN multi-PC use** ([multi-user page](https://vedbill.com/features/multi-user-billing)), but the local server listens only on the PC itself and multi-user works through VedBill's cloud. It sells **e-way bill JSON and e-invoice** ([e-way bill page](https://vedbill.com/features/eway-bill-software)), but the app has only hand-typed IRN and EWB number fields and no e-way bill JSON. GSTR-2B is advertised, but there is no 2A/2B import or matching. GSTR-9 is titled "(InProgress)". The site says data "stays strictly on your computer" ([download page](https://vedbill.com/free-billing-software-for-pc)), yet every login and firm creation calls four IP-geolocation services and a fingerprinting service.

Reputation cannot be checked. The site claims "4.9/5 from 2,500+ ratings" and G2, Capterra and Trustpilot scores, but **no listing was found on any of them**, the reviews page itself counts 48 reviews, and the only third-party listing (Prori.ai) shows a launch on 28 Nov 2026 with no reviews ([reviews notes](../research_notes/VedBill%20review%20and%20comparison/vedbill_reviews_and_competitors.md), [VedBill reviews](https://vedbill.com/reviews), [Prori listing](https://prori.ai/products/vedbill--0619c8da-0d2a-4bf2-89d8-7a64c100f9e7)). User counts range from "50,000+" to "100,000+" depending on the page ([VedBill home](https://vedbill.com/), [features](https://vedbill.com/features)).

## Feature comparison

| Area | VedBill v4.6.2 | Apna Kaarobar |
|---|---|---|
| Platform | Windows desktop (Electron), local SQLite; cloud sync on paid plans | Cloud server + offline-first PWA on phone and PC |
| Price | Site: free forever. App: free tier 5 invoices/week, 20 items; paid ₹799 to ₹7,999 | Our own plans (Tally export is paid) |
| GSTIN check | Length only; **no check digit** | **Check digit everywhere**, PAN derived |
| GSTIN lookup from portal | **Yes, free** (user solves captcha; Gold badge) | No |
| HSN against rate | Only inside the GSTR-1 export check | **Warning on the item form** and in Verify my data |
| Place of supply / IGST | Automatic from party | Automatic (delivery state, then GSTIN, then shop) |
| Negative stock | Allowed by default | Per-trade rules; expired batches never sold |
| Credit note | Free-text invoice no, no checks | **Must link a real bill**, line by line, supervisor check |
| Bill-wise payment | Code has links; form showed none, overpayment allowed | Pay chosen bills; oldest-first khata |
| Freight/charges on bill | Shipping, packaging, adjustment | Freight, packing, loading with charges ledger |
| Round-off to rupee | **Yes** (nearest/up/down) | No (paisa only) |
| Profit at bill time | **"View Profit" with FIFO layers** | Bill-wise profit report after saving |
| GSTR-1 | **JSON + official Excel template, IFF/QRMP, ~20 pre-export rules** | JSON + month check with fixes; no Excel |
| GSTR-2B matching | No (advertised) | **Yes** |
| GSTR-3B | Screen + Excel; missed the credit note in test | Working with legal set-off order; CMP-08 |
| GSTR-9 | "(InProgress)" | Working (tables 4, 6, 9, 17) |
| E-way bill / e-invoice | Hand-typed numbers only | **NIC e-way bill JSON and IRP e-invoice JSON** |
| TDS / TCS | Both, Form 27EQ | TDS received only |
| Books | P&L correct; **Balance Sheet and Trial Balance wrong in test** | P&L, balance sheet, trial balance (not hand-tested here) |
| Khata depth | Opening, credit limit, reminders, loyalty | Credit limits by amount/bills/days, interest on late udhaar, cheques, bank reconciliation, loans, customer self-view |
| Excel export | **Every report to XLSX and PDF** | CSV only |
| Import | Excel/CSV with column mapping, paste grid, error log | CSV/paste; item paste is positional and skips HSN, GST, barcode, MRP |
| Recycle bin / merge / bulk delete | **Yes** (bulk delete not transactional) | No (items deactivated; bills cancelled) |
| Units | Primary + secondary with any conversion | Pack size, bag, strip/tablet; no free conversion |
| Barcode labels | **Free-form label designer** | Fixed sheet and roll sizes |
| Counter | POS hotkeys, drafts, silent print, drawer | Counter box (barcode, scale label, Hindi name), 5 open bills, held bills across tills, customer display, USB scale |
| Backup | Local file, Google Drive, **rollback to pre-update backup** | Server data; JSON export; restore only into an empty shop |
| Multi-user | Cloud only, 9 roles + custom, approval mode | Any number of devices, staff limits, CA read-only |
| AI | Gemini, **user brings own key**; Hinglish voice chat; bill scanner on paid plans | Claude built in: supplier bill and expense photos, voice orders; Q&A for dairy only |
| WhatsApp | Unofficial WhatsApp Web client by default; Cloud API on paid cloud | wa.me links + official Cloud API on shop's number |
| Languages | 10 UI languages | English, Hindi, Gujarati, Hinglish |
| Trades | Jewellery invoice with a purity field; job work; fixed assets | **Jewellery (3% split, HUID, old gold, girvi, karigar), pharmacy (H1, FEFO), garments, dairy** |
| Mobile | Claimed; no store listing found | Phone-first PWA |

Sources: [hands-on log](../research_notes/VedBill%20review%20and%20comparison/vedbill_hands_on_log.md), [static review](../research_notes/VedBill%20review%20and%20comparison/vedbill_installed_app_static_review.md), [our feature map](../research_notes/VedBill%20review%20and%20comparison/our_app_feature_map.md).

## What VedBill does better

**GSTR-1 is VedBill's real strength.** It writes the portal's offline-tool JSON and fills the **official GSTN GSTR-1 Excel template**. It handles monthly, quarterly QRMP and **IFF** (with the ₹50 lakh cap and the ₹5 crore eligibility rule), splits the HSN table into B2B and B2C, builds the document-issue table itself, and runs a **pre-export check with about 20 rules**: invoice number characters and length, duplicates in the year, GSTIN-versus-place-of-supply, date-aware rates including the 40% slab and cess withdrawal, tax arithmetic, HSN length by turnover, and a transaction-versus-HSN reconciliation, each with a link to fix the record ([static review](../research_notes/VedBill%20review%20and%20comparison/vedbill_installed_app_static_review.md)). The irony is that **this checker passed the test's bad GSTIN with green ticks**, so it is only as good as the data it is fed.

**The free GSTIN lookup is clever.** It opens the real GST portal search page in a small locked window, the user solves the captcha, and the app reads the portal's own answer to fill name, address, PIN and state. No GSP fee is involved. **"View Profit" on the bill**, with FIFO cost layers, tells the cashier before saving that a sale loses money. **Excel export from every report**, a **recycle bin**, **merge duplicates** ("type MERGE to confirm"), **column-mapped imports with a paste grid**, a **free-form label designer**, **round-off to the rupee**, **drafts on Escape**, the **Enter-key flow editor**, secondary units with any conversion, **backup rollback to before the last update**, TCS/TDS with Form 27EQ, multi-currency and fixed assets round out a list that is wide, if thin in places. Ten UI languages and Hinglish voice for Ved AI are also ahead of us, though the AI needs the shop's own Gemini key.

## What we do better

**We get the basics right where VedBill got them wrong in testing.** Our GSTIN check uses the portal's check-digit method; VedBill accepted a wrong one and later reported it as B2B. Our item form warns when a rate is unusual for the HSN; VedBill saved salt at 18%. **Our credit note cannot exist without its original bill** and is built line by line from it; VedBill took 5 returns against a 2-piece sale for the wrong customer at full price. Our khata goes much deeper: **credit limits by amount, bill count or days, interest on late udhaar, cheques with bounce handling, bank statement reconciliation, loans, and a customer self-view** ([our feature map](../research_notes/VedBill%20review%20and%20comparison/our_app_feature_map.md)).

On GST beyond GSTR-1 we are ahead outright: **GSTR-2B matching** (VedBill advertises it but has none), **NIC e-way bill JSON and IRP e-invoice JSON** (VedBill has only typed-in numbers), a 3B working in legal set-off order with CMP-08, and a GSTR-9 working. Our AI is **built in, with no key for the shop to set up**, and reads supplier bills and expense slips on every plan. Our WhatsApp uses the official Cloud API or plain links, never an unofficial client that risks the shop's number. Our **trade modules have real depth**: jewellery with 3% metal/making/stones split, HUID, old gold, girvi and karigar challans, against VedBill's jewellery invoice with one purity field. And we run on **phones and PCs at once**, offline-first, while VedBill's multi-user needs its paid cloud.

One caution: **our own Balance Sheet and Trial Balance were not put through the same four-entry test.** VedBill's failures make that test cheap and worth doing before we claim, in a demo, that our books always balance.

## Gaps worth building, in priority order

Nine gaps are worth it. Effort is rough, for one developer who knows the codebase.

| # | Gap (what VedBill has that we don't) | Why it matters to a shop | Rough effort |
|---|---|---|---|
| 1 | **GSTR-1 Excel on the official template + stricter pre-export rules** (invoice no characters/length, duplicates, 40% slab and date-aware rates, B2CL threshold by date, HSN B2B/B2C split, doc-issue table, IFF/QRMP checks) | CAs work in the GSTN Excel template. Our JSON and month check exist; the rule list is where VedBill is visibly ahead | 1–1.5 weeks |
| 2 | **GSTIN lookup from the GST portal** (user solves captcha; fill name, address, state). Could ride on our Windows `helper/` or a phone web view | Saves typing and catches wrong GSTINs at entry. VedBill makes it a paid badge; we could include it | 1 week |
| 3 | **XLSX export for reports and lists** | Shopkeepers and CAs open Excel, not CSV. Also needed for gap 1 | 3–4 days |
| 4 | **Smarter item import**: column mapping, HSN, GST, barcode, MRP, a paste grid with per-row errors | Switching from Vyapar/VedBill/Tally starts with items. Our paste is positional and drops GST fields | 3–4 days |
| 5 | **Recycle bin for removed items and parties, plus merge duplicates** | Duplicate parties are the most common data mess in khata; merge fixes it without losing history | 1–1.5 weeks |
| 6 | **Round-to-rupee on the bill** and a **"You saved" line** | Every counter bill in India rounds; MRP savings sell well at the counter | 2–3 days |
| 7 | **Profit check at bill time** (FIFO or average cost per line, shown before saving) | Stops loss-making sales and wholesale discounts going out unnoticed | 2–3 days |
| 8 | **General secondary units** with any conversion (box/piece, carton/packet) | Wholesale and FMCG distributors buy in cartons and sell in pieces | 1.5 weeks |
| 9 | **"Ask your business" chat for every trade** (extend the dairy assistant; Hindi/Hinglish voice) | VedBill markets it heavily; we already have the parts and our AI needs no user key | 1.5–2 weeks |

Lower down, and only if customers ask: TCS and TDS-payable reports (about 1 week; few retail shops need them), bank-to-bank contra and manual journal vouchers (about 1 week), full-history restore and Google Drive auto-backup (1–2 weeks), a free-form label designer (1 week), and an Enter-key flow editor (1 week). The top nine come to roughly **5 to 8 weeks**.

**Do not copy** VedBill's free-text invoice number on credit notes, negative stock on by default, SMS on by default, the unofficial WhatsApp client, licence checks only in the screens, money stored as floating-point numbers (the likely cause of the 3-decimal tax and the ₹0.40 gap), mixed-unit stock totals, demo godowns in a real company, or a system-wide DevTools shortcut ([static review](../research_notes/VedBill%20review%20and%20comparison/vedbill_installed_app_static_review.md)).

## Conclusion

VedBill is not mainly a feature threat; it is a **marketing threat**. "Free forever, offline, data on your PC" is a strong pitch to a shopkeeper who has paid Vyapar ₹3,400 to ₹4,400 a year ([eChai](https://echai.ventures/startingup/tools-money-admin/which-gst-billing-software-should-a-small-business-in-india-use)), and most will not discover the 5-invoices-a-week cap or the unbalanced Balance Sheet until they are already using it. Our answer should be the same as with BUSY: **show the same four entries in both apps**, a credit note that VedBill lets through and we refuse, and a Balance Sheet that VedBill cannot balance, after we have run that test on ours.

What we should learn from VedBill is narrower than its feature list. **The CA-facing finish of GSTR-1 (Excel template and a strict rule list) and the free portal GSTIN lookup are the two things a shop or its CA will notice on day one**, and both build on data we already validate better at entry. Doing gaps 1 to 4 first, about three weeks, would leave VedBill ahead only on desktop comforts, while we stay ahead on the books being right.

## Built: gaps 1 to 4 (13 Dec 2026)

1. **GSTR-1 Excel and stricter checks.** A "GSTR-1 Excel (GSTN template)" button gives a workbook with the template's sheets and columns: b2b, b2cl, b2cs, cdnr, cdnur, hsn(b2b), hsn(b2c) and docs. Dates and place of supply are written the template's way. The month check gained six rules: invoice number characters and length, IGST in the own state or CGST+SGST to another, rates not in law, 40% before or 12% after 22 Sep 2025, HSN not 4/6/8 digits, and tax that doesn't match its rate. The B2CL limit now follows the bill date (₹2.5 lakh before 1 Aug 2024, ₹1 lakh after).
2. **GSTIN check and portal lookup.** The GST portal's firewall refuses lookups from a server ("Request Rejected"), so a captcha lookup through our server isn't possible. Instead, every GSTIN box shows what the number says on its own (state, PAN, kind of business) or why it can't be right. A "Check name on GST portal" button copies the GSTIN and opens the portal's own search page. Saving a customer's GSTIN refuses a wrong check digit. A fully automatic fill would need the Windows helper and is left for later.
3. **Excel export.** Every "Download for Excel" table and every server CSV download now saves a real .xlsx file. Numbers stay numbers, and codes with leading zeros or long barcodes stay text.
4. **Item import with column matching.** Headings from Vyapar, VedBill, Tally, Marg or a hand-made sheet are matched to fields, and each can be changed from a menu. The import now takes MRP, GST %, HSN and barcode as well. Bad rows are listed one by one (unknown unit, rate not in law, HSN length, barcode check digit, price above MRP), and the good rows still go in.

| Item import | GSTIN check |
|---|---|
| ![](vedbill-built/item-import-matching.jpg) | ![](vedbill-built/gstin-check.jpg) |

Tests: `ImportAndGstChecksTests` on the server; `xlsx`, `gstin` and `itemImport` tests in the app. The workbook was opened with a spreadsheet reader to confirm the sheets, headings and values. It was not imported into the GST offline tool itself.

## Our books under VedBill's four entries (13 Dec 2026)

The same four entries were run against our app as an automated test (`BooksFourEntryTests`):
1. a GST sale at a paise price, part paid in cash;
2. a credit note for one piece back;
3. a purchase from another state with IGST, on credit;
4. part of that purchase paid in cash.

**Right first time:** cash (−₹1,200), what the customer owes, what is owed to the supplier, stock at cost, and the trial balance.

**One real gap found and fixed:** the month bought more than it sold, so the shop had ₹73.81 of GST credit. That is ₹100 IGST paid less ₹26.19 GST collected. The balance sheet showed "GST to pay ₹0" and left the credit out, so ₹73.81 of capital was unexplained. The credit now shows as an asset, "GST credit (input tax to carry forward)", and as a line in the trial balance. After the fix, capital is fully explained and the trial balance agrees.

A supplier GSTIN with a wrong check digit was refused while the test was being written, the case VedBill let through.

Still open: the GST credit comes from the current month's working only. Credit carried over from earlier months isn't added to it yet.

## Built: gaps 6 and 7 (13 Dec 2026)

**Round to the rupee (gap 6).**
- **Setting:** a new Settings tick-box, "Round bills to the nearest rupee", turns it on.
- **Bill screen:** the paise move to a "Round off" line (₹94.60 shows as + ₹0.40, total ₹95).
- **Server check:** the server accepts a round-off only if it is 50 paise or less and makes the total a whole rupee.
- **Books:** round-off counts in profit and loss, so capital stays fully explained (`RoundOffTests`).
- **Printed bills:** both the full-page and roll prints show the round-off line. The roll print now also shows "You saved" against the item's usual price, as the full-page bill already did.

**Profit on the bill (gap 7).**
- **What the owner sees:** "Profit on this bill ₹X (Y%)" under the total. It is worked out without GST, and items with no cost are left out and named.
- **Colours:** a margin under 5% shows amber; a loss shows red.
- **Loss check:** saving a bill that makes a loss asks for confirmation first, in the app's own dialog (browser pop-ups are blocked on some phones).

Screenshot: `vedbill-built/round-off-and-profit.jpg`.

## Built: merge duplicate customers (gap 5, first part, 13 Dec 2026)

- **Where:** "Same person? Merge with another customer" on a customer's khata, for the owner only.
- **Confirming:** the owner picks the customer to keep, then types MERGE, as in VedBill.
- **What moves:** everything that points at the duplicate moves to the customer kept: bills, khata entries, returns, bookings, loyalty and the rest. The columns are found from the database model, so a table added later is never missed.
- **Details and balance:** blank details (phone, GSTIN, address, state, birthday) are filled from the duplicate, and the balance is worked out again from the khata entries.
- **Removal:** the duplicate is removed, all in one transaction.
- **When both have a one-each record:** if both customers have something only one may have (such as a loyalty card), the merge is refused with a message instead of half-done.
- **Tests and screenshot:** `CustomerMergeTests`; screenshot `vedbill-built/customer-merge.jpg`.

**Still open in gap 5:** merging duplicate items and suppliers, and a recycle bin (restoring deactivated items and cancelled entries in one place).
