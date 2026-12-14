# UI friendliness of Indian billing/inventory apps and item/stock screen patterns

Research date: 12 Dec 2026. Scope: UI and usability only, not pricing. Sources are mostly review aggregators (G2, Capterra, Software Advice, Indus Appstore, Apple App Store), vendor help pages, and standards bodies (W3C, Google, Apple, MDN). I could not reach Google Play review text directly; search did not return it. Review dates are given where the source showed them.

## What do users find easy or hard in these apps' screens?

### Takeaway
Owners mostly praise Vyapar, myBillBook and Khatabook for being simple for basic billing and khata. The repeated complaints are a learning curve when the app has many features, slow mouse-dependent item entry at a busy counter, in-app guidance that does not explain new features, and bugs or lost settings. Desktop-era ERPs (BUSY, Marg) get "dated interface, needs tutorials" and "slow to load" complaints.

### Cited Findings
- **Vyapar, praise:** Capterra and G2 reviewers call the interface "clean and easy to understand" and say a non-tech-savvy person can handle it. One Capterra reviewer switched from another bookkeeping app because Vyapar's UI was simpler. — [Capterra Vyapar reviews](https://www.capterra.com/p/180579/Vyapar/reviews/); [G2 Vyapar reviews](https://www.g2.com/products/vyapar/reviews)
- **Vyapar, learning curve:** A Capterra reviewer found the UI "a bit complex to grasp" at first. Capterra's summary says new users need time to learn the features, would like in-app help videos, and want clearer guidance for newly added functions. — [Capterra Vyapar](https://www.capterra.com/p/180579/Vyapar/reviews/); [Capterra UK listing](https://www.capterra.co.uk/software/180579/vyapar)
- **Vyapar, counter speed:** A G2 reviewer says mouse-dependent item entry, and no UPI QR code on direct sale invoices, add work for staff in busy hours. Another G2 reviewer calls the workflow slow for fast retail counters. — [G2 review 5159453](https://www.g2.com/survey_responses/vyapar-review-5159453); [G2 review 5173208](https://www.g2.com/survey_responses/vyapar-review-5173208)
- **Vyapar, setup:** A Trustpilot reviewer (electronics shop) says setup took time, but invoicing became easy once learned. — [Trustpilot vyaparapp.in](https://au.trustpilot.com/review/vyaparapp.in?page=1)
- **Vyapar ratings:** G2 shows about 4.4–4.5/5. The review count differs between G2 pages (56 vs 60). — [G2 Vyapar](https://www.g2.com/products/vyapar)
- **myBillBook:** Capterra rates ease of use 4.7, with an overall 4.5 from 52 reviews. Negative reviews from 2025 (May and September) cite unreliable billing calculations, slow bug fixes, occasional hanging, and updates that reset settings. One May 2025 reviewer liked the interface but criticised the rest of the product. — [Capterra myBillBook/FloBooks reviews](https://www.capterra.com/p/202732/FloBooks/reviews/); [Software Advice myBillBook reviews](https://www.softwareadvice.com/retail/flobooks-profile/reviews/)
- **Khatabook:** Reviewers call it "very simple to use so anybody can use this app" and say debit and credit can be recorded "with just a few taps" (G2). One G2 reviewer says the interface could be better than it is compared with competitors. The Apple App Store listing gives 4.7 from about 89K ratings and English plus 12 other languages, including Hindi. Indus Appstore shows 4.4 from 755 ratings, and one Hinglish complaint there is about failed updates. — [G2 Khatabook](https://www.g2.com/products/khatabook/reviews); [App Store Khatabook](https://apps.apple.com/in/app/id1488204139); [Indus Appstore](https://www.indusappstore.com//ratings-and-reviews/com.vaibhavkalpe.android.khatabook/)
- **BUSY:** A G2 reviewer says users struggle with the learning curve "due to the outdated interface and need for better tutorials". Others say advanced features take time to learn. Some reviewers still call it very easy. — [G2 BUSY review](https://www.g2.com/survey_responses/busy-accounting-software-review-4432634); [Capterra BUSY p2](https://www.capterra.com/p/71449/Busy-Accounting-Software/reviews/?page=2)
- **Marg ERP 9+:** Software Advice gives 3.2 overall and 3.38 for ease of use from 55 reviews. G2 complaints are about slow loading and processing, hard integration, and weak support. Some reviews date from 2023 or earlier. — [Software Advice Marg](https://www.softwareadvice.com/business-management/marg-erp-9-plus-profile/); [G2 Marg ERP](https://www.g2.com/products/marg-erp/reviews)
- **Low-literacy design research (India):** Microsoft Research India (Medhi et al.) found non-text interfaces greatly outperformed text-based ones for low-literate users. They recommend graphical cues, voice annotations, local language, and avoiding complex navigation and inputs. The SARAL framework (ACM, 2021) gives actionable smartphone UI guidelines for low-literate users, checked against six industry reports. In Microsoft's SalaPrayana mixed-literacy finance app, familiar information such as payment history was easy for all users, but abstract items such as "Loan Status" stayed hard. — [Medhi ToCHI paper (MSR)](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf); [SARAL, ACM](https://api.crossref.org/works/10.1145%2F3449210); [SalaPrayana, MSR](https://www.microsoft.com/en-us/research/?p=757699)
- **Thoughtworks field guidance (India/Nepal, Bahmni):**
  - Offer the system in the local language.
  - Let users search by alternate identifiers such as a mobile number.
  - Keep key information on one screen.
  - Have users pick from choices rather than type.
  - Use colour to draw attention, for example an out-of-range value shown in red.

  — [Thoughtworks, Designing for people with low digital literacy](https://www.thoughtworks.com/insights/blog/designing-people-low-digital-literacy)
- **Khatabook redesign case study:** A designer's Notion case study (not from Khatabook) uses a colour convention for money in and money out, and a typeface chosen to tell similar characters apart. The author admits they had no access to real merchants. The page content could not be fetched in full. — [Notion: Khatabook App Redesign](https://app.notion.com/p/Khatabook-App-Redesign-a1a010ff4f878248b10381340c5741d0)

### Inferences
- The clearest differentiator for a kirana app is keyboard and scan-first billing with no mouse, plus a short first-run path. Users accept depth, but only after the basics feel easy.
- In-context help, such as short tips or videos beside new features, answers a repeated Vyapar complaint.
- Trust problems (wrong totals, settings reset by updates) are felt as UI problems. Showing calculations visibly, such as a breakdown of tax and discount, helps.
- Prefer familiar concepts and words (udhaar, jama, stock bacha) over accounting jargon, in line with the SalaPrayana finding.

### Gaps
- I could not retrieve Google Play review text or YouTube comments directly, so the review findings come from aggregators with small samples (tens of reviews).
- I found no first-party Khatabook, Vyapar or myBillBook UX case study with user-testing data.
- The Medhi PDF was not machine-readable, so its findings come from search summaries, not the full text.

## How do Vyapar, myBillBook, Zoho Inventory, Shopify POS and Square show a single item's stock?

### Takeaway
All of them use a per-item minimum or reorder level. Low stock is flagged in the item list (Vyapar uses a red flag, Square a yellow notification in the Stock on Hand column, and myBillBook and Zoho have a low-stock highlight or filter). Stock adjustment sits on the item detail page as a top-level action and asks for a reason. Vyapar also warns at billing time, which is unusual and useful.

### Cited Findings
- **Vyapar:**
  - A low-stock alert is enabled once in Settings, and the minimum quantity is set per item in Item Master.
  - When you add an item at or below its minimum to a sale, a pop-up appears, and a red warning flag shows in the Item list.
  - A Low Stock Report is under Reports > Inventory Reports.
  - Item Details shows the running history of sales and purchases, with Stock and Pricing tabs.
  - "Adjust Stock" sits within item details, and Vyapar advises recording a reason (damage, expiry, personal use, or a physical-count correction).

  — [Vyapar: How to set a low stock alert](https://vyaparapp.in/guides/how-to-set-a-low-stock-alert-in-vyapar); [Vyapar: Manage stock/inventory](https://vyaparapp.in/guides/how-to-manage-stock-inventory-in-vyapar); [Vyapar: What is a stock adjustment](https://vyaparapp.in/glossaries/inventory/what-is-a-stock-adjustment)
- **myBillBook:** A "Low Stock Alert" toggle is in the Stock section of the Edit Item screen, reached from the Edit icon at the top right. Low-stock items are highlighted on the Items Dashboard, and alerts arrive as device notifications. — [myBillBook: Enable low-stock alerts](https://knowledge.mybillbook.in/articles/6353775-how-to-enable-low-stock-alerts-in-mybillbook)
- **Zoho Inventory:**
  - An "Adjust Stock" button is at the top of the item page. A quantity adjustment asks for date, account, warehouse, the new quantity or the change, and a reason, and can be saved as a draft or applied at once. A value adjustment is also available.
  - Edit uses a pencil icon. A More menu holds Mark Inactive, Add to Group, Clone and Delete.
  - Reorder Level and Preferred Vendor are set in Edit, and the items list has a "Low Stock" filter.

  — [Zoho Inventory: Managing items](https://www.zoho.com/sa/inventory/help/items/item-managing.html); [Zoho: Item reorder notification](https://www.zoho.com/ca/inventory/kb/items/item-reorder-notification.html)
- **Shopify:** The core admin has no native low-stock alert. Stocky's Low stock report lists variants that are out of stock or will run out sooner than the supplier lead time. It is grouped by product, sorted by lost revenue per day, and can be sent as a daily email. — [Shopify Help: Stocky low stock](https://help.shopify.com/en/manual/sell-in-person/shopify-pos/inventory-management/stocky/inventory-management/low-stock)
- **Square:**
  - When stock falls below an item's alert threshold, a low stock alert is raised and shown as a **yellow** notification in the Stock on Hand column of the dashboard Item Library.
  - Square Online has separate "Low inventory" (threshold of 2 or more) and "Out of stock" badges.
  - Sold-out items do not block in-person sales.

  — [Square: Track your inventory](https://square.com/help/us/en/article/6142); [Square: Item status badges](https://squareup.com/help/us/en/article/7963)
- **TallyPrime:** Also publishes stock-alert guidance for store managers. I did not review it in detail. — [Tally stock alerts](https://tallysolutions.com/business-guides/tallyprime-stock-alerts-for-store-managers/)

### Inferences
- Recommended item-detail pattern for Apna Kaarobar, drawn from the competitors above:
  - **Header:** a large current quantity with its unit ("42 pcs"), plus a status chip that uses both text and colour ("Kam stock / Low", amber).
  - **Secondary:** the minimum level, the stock value (qty × purchase rate, formatted ₹1,23,456), and location or rack.
  - **Batch/expiry:** a list sorted by nearest expiry, with expired or near-expiry rows flagged.
  - **Primary actions:** + Stock / − Stock (Adjust) with a required reason picker, plus Sell and Purchase shortcuts.
  - **Below:** a transaction history like Vyapar's.
- Vyapar's warning at billing time and Shopify's "sort by urgency (lost revenue/days to stockout)" are worth copying for the low-stock list.
- Square's choice of yellow, not red, for low stock supports the convention of amber for low and red reserved for out of stock or negative stock.

### Gaps
- I did not verify screenshots showing the exact visual hierarchy (font sizes, chip colours) of Vyapar's or myBillBook's item detail screens.
- I found no documentation of a stock-status badge inside the Shopify POS or Square for Retail register apps. The cited indicators are in the dashboard or online store.
- Zoho's dedicated "Item Details Page" guide (stock on hand, committed, available for sale) was linked but not fetched.

## Accepted guidance: colour semantics, INR formatting, tap targets, language, contrast

### Takeaway
Use green, amber and red for stock status, but always pair the colour with a text label or icon (WCAG 1.4.1). Keep text at 4.5:1 contrast or better. Make tap targets at least 48×48 dp (Android) or 44×44 pt (iOS). Format money with en-IN lakh/crore grouping. Offer Hindi and other local languages, and prefer icons and choices over typing for low-literacy users.

### Cited Findings
- **WCAG 1.4.1 Use of Color (Level A):** Colour must not be the only visual means of conveying information. Add text, shape or an icon. Colour coding that repeats another cue is not discouraged. — [W3C Understanding 1.4.1](https://www.w3.org/WAI/WCAG21/Understanding/Use-of-Color.html)
- **WCAG 1.4.3 Contrast (Minimum, AA):** Text needs at least 4.5:1 contrast, and large text at least 3:1. Ratios are not rounded, so 4.499:1 fails. — [W3C Understanding 1.4.3](https://www.w3.org/WAI/WCAG21/Understanding/contrast-minimum.html)
- **Touch targets:** Google recommends at least 48×48 dp for interactive controls. The visible element can be smaller if the touch area is 48dp. Apple's minimum is 44×44 pt. WCAG 2.2 sets 24×24 CSS px at AA and 44×44 at AAA. — [Google Android accessibility: Touch target size](https://support.google.com/accessibility/android/answer/7101858); [Apple design tips](https://developer.apple.com/design/tips); [W3C target size](https://www.w3.org/WAI/GL/mobile-a11y-tf/wiki/Proposed_SC_Target_Size)
- **INR formatting:**
  - `Intl.NumberFormat('en-IN')` groups 123456.789 as `1,23,456.789` (three digits first, then groups of two).
  - CLDR locale data pairs 10,00,000 with "10L" and 1,00,00,000 with "1Cr", which is useful for compact dashboard figures.
  - en-IN does not write the words lakh or crore; those must be added separately.

  — [MDN Intl.NumberFormat](https://developer.mozilla.org/docs/Web/JavaScript/Reference/Global_Objects/NumberFormat); [Unicode CLDR hi_Latn numbers](https://www.unicode.org/cldr/charts/49/verify/numbers/hi_Latn.html); [W3C number formatting](https://www.w3.org/International/questions/qa-number-format)
- **Language:** Khatabook ships English plus 12 Indian languages. Thoughtworks' field work found staff more accurate in their own language. — [App Store Khatabook](https://apps.apple.com/in/app/id1488204139); [Thoughtworks](https://www.thoughtworks.com/insights/blog/designing-people-low-digital-literacy)
- **Low literacy:** Non-text cues, voice and shallow navigation outperform text-heavy UIs for low-literate users. — [Medhi et al., MSR](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/ToCHI2711_Medhi.pdf); [SARAL](https://api.crossref.org/works/10.1145%2F3449210)
- **Section 508 guidance** also says not to rely on colour alone. — [Section508.gov color](https://www.section508.gov/create/making-color-usage-accessible/)

### Inferences
- **Stock chips:**
  - "In stock" (green, check icon)
  - "Low – reorder" (amber, warning icon; amber text needs a dark shade to reach 4.5:1 on white)
  - "Out of stock" (red, cross icon)
  - "Negative stock" (red, with a fix prompt)
- **Money:** Show ₹ with en-IN grouping everywhere. On dashboard tiles, use the compact form (₹1.2L, ₹3.4Cr) and show the full value on tap.
- **Bilingual labels:** Short bilingual labels or a single toggle (Hindi/English) are safer than English-only jargon. Pair labels with icons.
- **Billing screen:** Make tap targets at least 48px, with large numerals for quantity and totals.
- **Khata colours:** Keep green for money received and red for money owed, the same convention as the Khatabook redesign. Make sure the stock colours do not clash with these meanings, for example by always including the text label.

### Gaps
- I found no published India-specific study of colour meanings (for example whether red reads as "danger" or as "auspicious"). The green/amber/red stock convention comes from vendor practice (Vyapar red flag, Square yellow), not from a cited study.
- I found no Nielsen Norman Group article specific to Indian SMB dashboards. General NN/g dashboard guidance was not fetched in this pass.
- I found no quantified data on how many taps a bill takes in Vyapar or myBillBook.
