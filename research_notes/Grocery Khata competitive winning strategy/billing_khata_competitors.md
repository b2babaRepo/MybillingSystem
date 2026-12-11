# Indian billing, GST and khata app competitors (checked 7 Nov 2026)

Scope note: this updates `Grocery Khata versus rival apps/billing_gst_apps.md` and `khata_apps.md`. Those notes are not repeated unless a fact is needed for the matrix; "carried over" marks facts not rechecked in this pass.

Limits of this pass:
- Google Play was not readable. Vyapar's listing returned only a title, and three guessed package URLs returned 404. No Play ratings, install counts or review text were collected.
- khatabook.com returned an empty page. getswipe.in/pricing returned no prices.
- No Reddit threads were retrieved.
- Several findings came from search-result summaries rather than opened pages. These are marked "(search summary)".

## What does each app offer, what does it cost, and how many users does it claim?

### Takeaway
Official pages now settle the myBillBook and Zoho Books prices, and they correct three errors in the earlier notes. Vyapar, Khatabook and Swipe prices remain unconfirmed from official pages, and I found no current, independently verified user count for any app.

### Cited Findings

**Corrections and changes against the 2 Nov notes**

| Item | Earlier note | Now | Type |
|---|---|---|---|
| myBillBook plan names | Silver, Diamond, Platinum, Enterprise | Official page shows Plus ₹3,490/yr, Pro ₹3,990/yr, Pro Max from ₹570/mo. Prices match the old Diamond and Platinum, so this looks like a rename (inference). — [myBillBook pricing](https://mybillbook.in/pricing) | Changed or missed |
| myBillBook free plan | ₹399 Silver Android plan listed | Pricing page lists no free plan and no ₹399 plan, only a free trial of unstated length and a 7-day money-back guarantee. The older Silver page may still be live; it was not rechecked. — [myBillBook pricing](https://mybillbook.in/pricing) | Changed or missed |
| myBillBook online store | Sources conflicted on free vs higher tier | Included from Plus, the lowest listed paid plan. — [myBillBook pricing](https://mybillbook.in/pricing) | Conflict resolved |
| Zoho Books e-invoicing | Standard or Professional, unresolved | Standard and up, by the "Manage e-invoices and payments" listing. — [Zoho Books pricing](https://www.zoho.com/in/books/pricing/) | Conflict resolved |
| Zoho Books free plan | Excludes GSTR filing | Official page, as read by the fetch tool, shows GST filing on all plans including Free. Worth a manual check. — [Zoho Books pricing](https://www.zoho.com/in/books/pricing/) | Earlier note contradicted |
| Zoho Books limits | 1,000 transactions a year | 1,000 invoices and 1,000 bills or expenses a year, under ₹25 lakh revenue. — [Zoho Books pricing](https://www.zoho.com/in/books/pricing/) | Refined |
| Tally prices | Silver ₹8,100/yr; Gold ₹24,300/yr | A partner listing shows these as two-year renewals. One-year renewals are ₹4,500 and ₹13,500. Prices are undated. — [tallyatcloud](https://tallyatcloud.com/article/download-tallyprime-71-2026-complete-installation-upgrade-pricing-new-features-guide/2081/0/1) | Earlier note likely wrong |
| Vyapar financials | Not covered | FY25 loss and cash position, see the launches section. | Missed |
| Refrens, Udyog | Not covered | See matrix. | Missed |

**Competitor matrix.** Prices exclude GST unless stated. A dash means not verified in this pass, not that the feature is absent.

| App | Pricing | Free plan | Platforms | Key gated or notable features | Claimed scale |
|---|---|---|---|---|---|
| Vyapar | About ₹3,399/yr desktop, about ₹4,010/yr desktop plus mobile (third party). The official page reportedly shows no tier prices (May 2026). — [itforsme](https://www.itforsme.in/pricing/vyapar-india); [xpay](https://www.xpay.sh/saas-pricing/vyapar/) (search summary) | Free mobile tier per itforsme; xpay says no free tier is advertised. Conflict. | Desktop, mobile | E-invoice and e-way bill supported; WhatsApp sharing depends on plan (carried over). — [Taxaj](https://www.taxaj.com/learn/?p=1680) | Not found |
| myBillBook | Plus ₹3,490/yr, Pro ₹3,990/yr, Pro Max from ₹570/mo billed annually. The same page's FAQ says ₹349/mo, which conflicts. — [myBillBook pricing](https://mybillbook.in/pricing) | None listed; trial only | Android, iOS, web; desktop from Pro | Plus: online store, barcode scan. Pro: unlimited godowns, label printing, 500 SMS/WhatsApp marketing messages a year. Pro Max: e-invoice, unlimited e-way bills, POS, loyalty, recurring bills, Tally export on request, 3 users. — [same](https://mybillbook.in/pricing) | 1M+ monthly active users, from the Series B announcement, so dated and vendor-claimed. — [DT Next](https://www.dtnext.in/news/business/flobiz-raises-usd-31-mn-in-funding-from-sequoia-capital-india-others) |
| Khatabook | No public rupee price found (carried over) | Basic free, per a rival's page. — [Udyog](https://udyogbook.in/blog/kirana-store-billing-software-india) | — | Ledger, billing, inventory, loans (carried over) | Not verified |
| OkCredit | Free; ₹30, ₹75, ₹99 per 30 days (carried over). — [OkCredit](https://okcredit.in/pricing) | Yes, with ads | Android, web | 11 languages, UPI auto-posting, GST bills and stock on paid tiers (carried over). — [OkCredit](https://okcredit.in/en/) | 1 crore+ users, self-reported (carried over) |
| Swipe | ₹2,999 to ₹7,499 per user per year (carried over, not reconfirmed). — [Capterra](https://www.capterra.com/p/10008988/Swipe/pricing/) | Yes (carried over) | — | Official navigation lists e-invoices, e-way bills, Swipe AI, online store, Swipe x Tally, Swipe x Shopify, APIs. — [Swipe](https://getswipe.in/pricing) | Not found |
| Zoho Books | Per month billed annually: Standard ₹749, Professional ₹1,499, Premium ₹2,999, Elite ₹4,999, Ultimate ₹7,999. Monthly billing: ₹899 to ₹9,599. — [Zoho](https://www.zoho.com/in/books/pricing/) | Yes, under ₹25 lakh revenue, 1 user plus accountant | — | E-invoicing from Standard; lists "AI in Accounting" | Not found |
| TallyPrime | Silver ₹22,500 new, ₹4,500/yr renewal. Gold ₹67,500 new, ₹13,500/yr renewal (partner listing, undated). — [tallyatcloud](https://tallyatcloud.com/article/download-tallyprime-71-2026-complete-installation-upgrade-pricing-new-features-guide/2081/0/1) | Evaluation mode only | Desktop; cloud hosting via partners | 7.0: TallyDrive backup, PrimeBanking, SmartFind, Bharat Connect plug-in. — [Tally](https://tallysolutions.com/darpan/product-update-tallyprime-7-0/) | Not found |
| Marg ERP | No public price on listings; earlier ₹5,550 to ₹26,000 (carried over). — [Capterra](https://www.capterra.com/p/151832/Erp-Software-9/) | — | Desktop | Industry editions (carried over) | Not found |
| Busy | "4999 per user per year", currency not stated. — [GetApp](https://www.getapp.com/accounting-software/a/busy-accounting-software) (search summary) | Express plan (carried over) | Desktop | — | Not found |
| GimBooks | ₹278/mo on 36 months (carried over). — [GimBooks](https://gimbooks.com/pricing) | 7-day trial (carried over) | — | No AI features mentioned in an April 2026 profile. — [geo.sig.ai](https://geo.sig.ai/brands/gimbooks) (search summary) | Not found |
| Refrens | No rupee prices on the page | 15 documents, then premium | 100% web, no app needed | ISO 27001 claim; e-invoice and e-way bill pages linked; FREYA AI agent. — [Refrens](https://www.refrens.com/pricing) | "500+ businesses upgraded last week" (vendor) |
| Udyog (new to notes) | ₹149/mo, billing basis unclear; 14-day trial | Trial only | Mobile browser | Hindi voice billing "in 8 seconds", WhatsApp reminders, non-GST invoice template. All vendor-claimed. — [Udyog, 14 May 2026](https://udyogbook.in/blog/kirana-store-billing-software-india) | Not found |

**Other points**
- Udyog quotes Vyapar at ₹1,999/yr and myBillBook at ₹1,499/yr, and says neither has Hindi voice billing. The myBillBook figure conflicts with myBillBook's own page, so treat Udyog's competitor table as unreliable. — [Udyog](https://udyogbook.in/blog/kirana-store-billing-software-india); [myBillBook pricing](https://mybillbook.in/pricing)
- Tally's 7.0 update article does not mention mobile, AI or WhatsApp. — [Tally](https://tallysolutions.com/darpan/product-update-tallyprime-7-0/)
- Tally Mobile App is described only by a reseller, as viewing reports and tracking receivables. Other articles list mobile features as expectations, not releases (search summary). No official 2026 mobile launch was found.

### Inferences
- The myBillBook entry price is about ₹3,490/yr plus GST, and there is no listed free plan. That is a higher floor than the ₹399 in the earlier note, if the Silver plan has really gone.
- Tally export sits only in myBillBook's top plan and "on request", which supports the earlier view that Tally export is a differentiator at lower prices. Swipe now also markets a Tally link, so the claim should not be made against the whole market.
- Tally's lower one-year renewal price makes it cheaper to keep than the earlier notes implied, though the new licence cost remains high.

### Gaps
- Official Vyapar, Swipe and Khatabook prices.
- Per-app offline support, language counts and UPI details for most apps. Only OkCredit has these from an official page.
- Busy and Marg 2026 prices from the vendors.
- Current user counts. All figures found are vendor-claimed or old.

## What do real users complain about?

### Takeaway
The evidence is thin and mostly from small review samples. Support is the clearest theme for Marg, and Khatabook's reviews point to setup confusion, multi-device friction and loan delays. I could not establish any 2026 trend in complaints.

### Cited Findings
- Marg: reviewers report very poor after-sales service and high yearly subscription cost. Rating 3.2 from 54 reviews on Software Advice; GetApp support score 2.9 (search summary). — [Software Advice](https://www.softwareadvice.com/business-management/marg-erp-9-plus-profile/); [GetApp](https://www.getapp.com/customer-management-software/a/marg-erp-9/)
- Busy: few complaints found; a Capterra customer service score of 3.9 from 46 reviews (search summary). — [Capterra](https://www.capterra.com/p/71449/Busy-Accounting-Software/)
- Khatabook, Techjockey (3.9/5, 12 reviews, all complaints dated 2024): confusing setup, weak tutorials, late payment notifications, payment links that expire quickly, bugs at peak hours, poor multi-device access, limited report downloads. — [Techjockey](https://www.techjockey.com/reviews/khatabook)
- Khatabook: G2 reviewers who lost a phone asked how to recover data; reviews undated (search summary). — [G2](https://www.g2.com/products/khatabook/reviews)
- Khatabook: a Kimola summary of Play reviews mentions loan delays, with entries from 2024 (search summary). The earlier note found this page returned HTTP 410. — [Kimola](https://kimola.com/reports/unlock-key-insights-khatabook-app-user-feedback-report-google-play-hi-148328)
- Vyapar vs myBillBook sync: myBillBook says Vyapar needs a manual refresh and calls offline-first storage risky. This is rival marketing (search summary). — [myBillBook](https://mybillbook.in/s/mybillbook-vs-vyapar/)
- Pricing-page inconsistency: myBillBook's page shows ₹291/mo in the table and ₹349/mo in its FAQ. — [myBillBook pricing](https://mybillbook.in/pricing)

**Warning on a bad source:** a search result labelled "Khatabook - Credit Ledger Book" on the App Store, and the summary built on it, suggested Khatabook stores data locally. The opened listing is actually "Udhar Book: Khata Ledger" by Ashvin Kevadiya, an unrelated app. Do not use that claim for Khatabook. — [App Store](https://apps.apple.com/us/app/id6633420817)

### Inferences
- Backup and recovery after a lost phone remains a credible trust message, but the evidence is individual reviews, not a measured rate.
- Tally's automatic TallyDrive backup in 7.0 suggests backup is becoming an expected feature, even for desktop products.

### Gaps
- Play Store ratings and 2026 reviews for all apps.
- Reddit and forum sentiment. The one roundup found did not clearly name the product concerned, so it was left out.
- Evidence on price-rise complaints, language problems and ads at Vyapar, myBillBook and Swipe. I found none.

## Which features are table stakes, and which are real differentiators?

### Takeaway
GST invoicing, e-way bills, invoice sharing, barcode and cloud backup look like table stakes. Hindi voice billing, low-priced Tally export and trade-specific depth look like the remaining differentiators, but rivals are moving on AI and Tally links. This section is largely my judgement from the matrix.

### Cited Findings
- myBillBook puts its online store and barcode scanning in its lowest paid plan, but keeps e-invoice, POS and Tally export for the top plan. — [myBillBook pricing](https://mybillbook.in/pricing)
- Swipe lists online store, e-invoices, e-way bills, AI, Tally and Shopify links in its product menu. — [Swipe](https://getswipe.in/pricing)
- Refrens has launched an AI accounting agent called FREYA (press release dated 5 June, year not confirmed). — [ThePrint/ANI](https://theprint.in/ani-press-releases/refrens-com-launches-ai-agent-to-transform-business-decision-making/2648164)
- Udyog sells Hindi voice billing at ₹149/mo. — [Udyog](https://udyogbook.in/blog/kirana-store-billing-software-india)
- OkCredit's ₹30 to ₹99 tiers set a low price anchor for ledger use (carried over). — [OkCredit](https://okcredit.in/pricing)

### Inferences
- **Table stakes:** GST invoices, WhatsApp or PDF sharing, barcode scan, e-way bill, reports for GSTR, cloud backup, payment reminders, UPI collection.
- **Paywall levers rivals rely on:** multi-user, desktop, godowns, e-invoice, Tally export.
- **Possible differentiators:** Hindi voice entry (only a small vendor claims it, unproven), Tally export at a low price, per-trade item lists and units, no ads and no loan pushing.
- **Weakening differentiators:** a basic online store and "AI" labels, now that several rivals offer them.

### Gaps
- No independent test of voice billing accuracy in a noisy shop.
- Earlier gaps on bulk price change, thermal printers and unit conversions remain open.

## What launches, funding, shutdowns or pivots happened in 2025-2026?

### Takeaway
I found no new 2025-26 funding round and no shutdown among the main apps. The biggest new fact is Vyapar's FY25 cash position, while product news centres on Tally's banking and backup work and on AI features at Swipe and Refrens.

### Cited Findings
- **Vyapar FY25:** operating revenue ₹69 Cr (up 53%), net loss ₹63 Cr (down 13%), cash and bank ₹6 Cr (down 93% from ₹91 Cr), current assets ₹89 Cr. It spent ₹2.04 per rupee of operating revenue. Published 28 Nov 2025, so before the earlier notes but not in them. — [Entrackr](https://entrackr.com/fintrackr/vyapar-posts-rs-63-cr-loss-in-fy25-cash-reserve-fades-93-10819211)
- Inc42 gives Vyapar FY25 revenue of ₹77.1 Cr and a ₹68.1 Cr loss, which conflicts with Entrackr. The last round listed is January 2022 (search summary). — [Inc42](https://inc42.com/company/vyapar-app/)
- Entrackr puts IndiaMART at 25.5% and WestBridge at 16%, but its source link pointed to another company, so check this. — [Entrackr](https://entrackr.com/fintrackr/vyapar-posts-rs-63-cr-loss-in-fy25-cash-reserve-fades-93-10819211)
- **TallyPrime 7.0:** launched 19 December 2025. — [Tally](https://tallysolutions.com/darpan/product-update-tallyprime-7-0/)
- **TallyPrime 7.1:** third parties say May or June 2026, listing banking, backup, document and GST improvements. A September 2026 article found no verified 7.2 date (search summary). — [tallyatcloud 7.1](https://tallyatcloud.com/article/download-tallyprime-71-2026-complete-installation-upgrade-pricing-new-features-guide/2081/0/1); [tallyatcloud 7.2](https://www.tallyatcloud.com/articles/tallyprime-72-coming-soon-expected-features-release-updates-upgrade-guide-what-businesses-should-know)
- **Swipe:** directory profiles report Axis Bank connected banking and AI assistant links (April 2026) and WhatsApp invoice ingestion (June 2026). Unverified: not from Swipe, and the one profile I opened listed no 2026 updates. Last round found is a $2M seed, February 2022 (search summary). — [Bitscale](https://bitscale.ai/directory/swipe-yc-s21); [geo.sig.ai](https://geo.sig.ai/brands/swipe)
- **Khatabook:** latest round found is the 2021 Series C. A November 2025 Signalbase item describing a $186.5M round matches the older cumulative total and looks like a repost, not a new raise. FY25 financials were not found. — [Fintech Futures](https://www.fintechfutures.com/accounting-payroll/bookkeeping-platform-khatabook-raises-100m-in-series-c-funding); [Signalbase](https://www.trysignalbase.com/news/funding/khatabook-secures-1865m-grant-round-funding)
- **FloBiz (myBillBook):** no 2026 round or FY25 figure found. FY24 revenue ₹38.9 Cr against expenses of ₹33.4 Cr, from a low-authority profile. — [Lapaas](https://lapaasvoice.com/startup/flobiz/business-model/)
- **OneKiraana:** $1.6M seed led by Ankur Capital, March 2026, in 900+ stores. It sells private labels, demand-based inventory and delivery, not billing, so it is adjacent. Single secondary source. — [Arab Founders](https://arabfounders.net/en/onekiraana-raises-1-6m-india-retail/)
- **Tohands** markets an AI smart calculator for kirana stores; the date is unverified (search summary). — [Retail4Growth](https://www.retail4growth.com/news/this-fintech-startup-aims-to-digitize-15-lakh-kirana-stores-in1-year-with-its-ai-powered-calculator-7300)

### Inferences
- Vyapar's low cash may push it towards price rises, new funding or a strategic deal, given IndiaMART's stake. This is speculation. The ₹89 Cr of current assets suggests funds may sit outside cash and bank, so the 93% drop alone does not show distress.
- Funding for this category appears quiet since 2022, which fits rivals focusing on revenue. Absence from these searches is not proof.

### Gaps
- Khatabook FY25 and myBillBook FY25 financials; OkCredit FY26.
- Any changes since 2 Nov 2026: I found no dated news from 2 to 7 Nov. Changes listed above are mostly items the earlier notes missed or got wrong, not new events.
- Whether Khatabook has pivoted. Unresolved, since its site could not be read.
