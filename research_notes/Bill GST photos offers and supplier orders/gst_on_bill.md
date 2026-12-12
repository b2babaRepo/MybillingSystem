# GST on the bill screen, and a GST or no-GST choice per bill

Scope note: code citations are to the working tree on 2026-11-08 (branch feature/phase1-walking-skeleton, with uncommitted changes). Paths are relative to the repo root. The CBIC taxinformation pages could not be fetched (TLS certificate error), so statute text comes from reproductions on KnowYourGST and GSTGyaan. Search snippets of the CBIC pages were seen but not read in full. A search found no 2026 change to Rule 46 or section 122, but that search was not exhaustive. This is not legal advice; a CA should confirm before release.

## When does a bill carry GST in the code, how is it worked out, and why does the demo clothes shop show none?

### Takeaway
A bill carries GST only when the shop has a GSTIN and its plan has the `gst` feature, which only Gold (and the trial) has. The demo shop was created with no GSTIN, so its bills are plain bills. Separately, the bill screen never shows tax for any shop, even a fully GST-registered one: tax first appears on the saved bill. The owner's complaint therefore has two causes, and adding a GSTIN alone would not fix what they see while billing.

### Cited Findings (code)
Decision on the server:
- `CreateBillAsync` sets `Gstin = await BillGstinAsync(...)` and runs `TaxLines` only if that is not null — `backend/src/GroceryKhata.Api/Ledger/LedgerService.cs:465, 468-473`.
- `BillGstinAsync` returns the shop GSTIN only if the shop's entitlement has `Features.Gst`, otherwise null, "so it prints as a plain bill" — `LedgerService.cs:833-838`.
- Plans: Free has no features; Basic and Silver do not include `gst`; Gold (code `pro`) has `Features.All` — `backend/src/GroceryKhata.Api/Billing/Subscriptions.cs:370-391`. A migration also adds `gst` to `pro` only — `Persistence/Migrations/20261101131634_BillGstinAndCancel.cs:48`. Admins can edit plan features (`Billing/BillingEndpoints.cs:375`), so live data may differ.
- The trial opens Gold for 30 days — `Subscriptions.cs:363-364`; `BillingEndpoints.cs:499`. After it the shop falls to Free.
- Composition: `TaxLines` sets `bill.BillOfSupply = composition` and returns with no tax on lines — `LedgerService.cs:812, 818-821`. The print adds "Bill of supply" and the composition note — `frontend/src/screens/PrintScreen.tsx:270-271`; `frontend/src/i18n/enMore.ts:578`.

Calculation (prices always include GST; there is no "add on top" mode):
- Line rate: `GarmentGst.RateFor(product.HsnCode, product.GstRate, line.UnitPrice)`, saved on the line with the HSN — `LedgerService.cs:369-371`.
- Per line: taxable = amount / (1 + rate/100), rounded to 2 places; tax = amount minus taxable; split half CGST and the rest SGST, or all IGST if the place of supply differs from the shop state — `LedgerService.cs:823-831`.
- Place of supply: registered buyer's GSTIN state, else the state delivered to, else the shop state — `LedgerService.cs:815-817`.
- Lines with no rate get no tax (`LedgerService.cs:824`). The print then falls back from "Tax invoice" to a plain "Bill" and warns "Some items have no GST rate, so this prints as a plain bill" — `PrintScreen.tsx:266-267, 344`; `enMore.ts:579`.
- Garment rule: HSN 61, 62, 64 with item rate 5, 12 or 18 gives 5% if unitPrice / 1.05 is at most ₹2,500, else 18%. Other rates are left alone — `backend/src/GroceryKhata.Api/Ledger/GarmentGst.cs:10-27`. The front end mirrors it — `frontend/src/lib/gst.ts:10-14`.

What the screen shows before saving:
- `BillScreen.tsx` computes `total` as a plain sum of quantity times price (line 203) and shows only discount total and Total (lines 531-539). There is no taxable, CGST, SGST or IGST row for any shop.
- GST appears on the bill screen only as: the garment 18% warning (`BillScreen.tsx:497-500`), a net-of-GST margin check for medicines (lines 489-492), the place-of-supply picker inside delivery (lines 563, 576-586), and the ₹50,000 address check (line 278).
- `gstSummary` already exists in `frontend/src/lib/gst.ts:21-32` and is used on print as a fallback (`PrintScreen.tsx:264`), so a live summary needs little new maths. It assumes CGST and SGST only, so it would need an IGST path for delivered bills.
- The tax table, the words "Prices include GST" and the GSTIN appear only after saving, on the print view — `PrintScreen.tsx:264, 279, 313-342`.

Why the demo shows none:
- Demo Fashion House is created through `/auth/sign-up` with name, owner, language and `type: 'clothes'`, and no GSTIN — `deploy/demo/seed-clothes.mjs:26`.
- Its items do carry a rate and HSN (`seed-clothes.mjs:44-45`), so each line stores `GstRate`, but `bill.Gstin` is null, `TaxLines` never runs, and print shows no tax: "No GSTIN: not registered, so no tax on the bill at all" — `PrintScreen.tsx:262-266`.
- On trial the plan gate passes (Gold), so the only missing piece is the GSTIN. The GSTIN field in Settings is visible while `gstBilling` is true — `frontend/src/screens/SettingsScreen.tsx:78`. No prompt on the bill screen points there.

Effect on exports:
- Bills with no GSTIN count as taxable = total with no tax (`Ledger/GstExport.cs:148-150`), and are flagged by the `noGstin` check and the row type "No GSTIN (before GST plan)" (`GstExport.cs:181, 349`). `gst_export` is also only on `pro` (`Migrations/20261102094409_GstExportFeature.cs:14`).

Related defects this research surfaced:
- A truly registered shop on Basic, Silver or Free (or a Gold shop whose plan lapses) gets plain bills with no tax, no GSTIN, and cannot see the GSTIN field (`LedgerService.cs:837`; `SettingsScreen.tsx:78`). See the legal section: such a shop would be issuing non-compliant documents because of a pricing gate.
- `useGstBilling` returns true while the subscription is still loading (`frontend/src/lib/billing.ts:106-109`), so any new summary could flash on a plan without GST. The server remains the authority.
- A shop state comes from the GSTIN prefix on the client (`BillScreen.tsx:115`), which is fine for the summary.

### Inferences
- The owner's sentence mixes two separate needs: seeing the tax while billing (a display gap for every GST shop) and choosing GST or no GST (a tax treatment question that is not really a per-bill choice; see below).
- The ₹2,500 test has a band where the code's answer is circular. A tag of about ₹2,626 to ₹2,950 fails the 5% test (over ₹2,500 net of 5%), but at 18% its net value falls back under ₹2,500. The code charges 18%. This is my arithmetic, not a sourced ruling; it needs a CA check, and a live tax summary will make the band visible to shopkeepers.

### Gaps
- I did not run the app or confirm the demo's current subscription state in the database; the trial status is inferred from the code and the seed.
- Whether an old Basic or Silver shop holds a GSTIN today was not checked.

## Legally, can a registered shop give a no-GST bill, and when is a non-tax bill proper?

### Takeaway
No. For a registered regular-scheme shop, GST on a taxable sale is not the customer's or the shop's option. Whether a bill shows tax follows from the shop's status and the item, not from a per-bill choice. A non-tax document is proper only for an unregistered shop, a composition shop, or exempt or nil-rated goods, and an estimate is not a sale document at all.

### Cited Findings
The duty to invoice and show tax:
- A registered person supplying taxable goods must issue a tax invoice before or at removal or delivery, showing description, quantity, value, tax charged and other prescribed particulars — [Section 31(1), KnowYourGST](https://www.knowyourgst.com/gstlaw/the-central-goods-and-services-tax-act-2017/31-tax-invoice-31/).
- Every person liable to pay tax "shall prominently indicate" in tax invoices and like documents "the amount of tax which shall form part of the price" — [Section 33, KnowYourGST](https://www.knowyourgst.com/gstlaw/cgst-act/33-amount-of-tax-to-be-indicated-in-tax-invoice-and-other-documents-33/).
- Rule 46 requires the rate of tax (clause l), the amount of tax charged (clause m), and place of supply with the state name for inter-state supplies (clause n) — [Rule 46, GSTGyaan](https://www.gstgyaan.com/rule-46-of-the-cgst-rules-tax-invoice).
- For an unregistered buyer, name, address and state are needed where the taxable value is ₹50,000 or more, or below that if the buyer asks — [Rule 46(e), (f), GSTGyaan](https://www.gstgyaan.com/rule-46-of-the-cgst-rules-tax-invoice).
- "No registered person shall collect tax except in accordance with" the Act and rules, and an unregistered person shall not collect any amount as tax — [Section 32, KnowYourGST](https://www.knowyourgst.com/gstlaw/cgst-act/32-prohibition-of-unauthorised-collection-of-tax-32/).

When a non-tax document is proper:
- Unregistered shop: may not collect tax (section 32 above), so a plain bill with no tax and no GSTIN is correct. Showing a tax split would be the wrong direction. Tax collected and not deposited is recoverable under section 76, and a Jharkhand High Court order is reported as reading "every person" to include unregistered suppliers — [Taxscan](https://www.taxscan.in/gst/every-person-in-s76-of-jgst-act-covers-unregistered-suppliers-jharkhand-hc-directs-action-for-failure-to-deposit-collected-tax-1426030) (secondary report).
- Exempt goods or composition: the supplier "shall issue, instead of a tax invoice, a bill of supply" — [Section 31(3)(c), KnowYourGST](https://www.knowyourgst.com/gstlaw/the-central-goods-and-services-tax-act-2017/31-tax-invoice-31/). Rule 49 lists its contents (supplier name, address, GSTIN; serial number; date; recipient; HSN; description; value; signature) — [Rule 49, GSTGyaan](https://gstgyaan.com/rule-49-of-the-cgst-rules-bill-of-supply).
- Composition shops must put "Composition taxable person, not eligible to collect tax on supplies" at the top of the bill of supply — [TaxManagementIndia circular](https://www.taxmanagementindia.com/visitor/detail_circular.asp?ID=56057). They cannot charge GST or issue tax invoices — [Teachoo](https://www.teachoo.com/6008/2222/Invoice-to-be-issued-by-Composition-Dealer-in-GST/category/Chapter-3--Charge-of-GST). The app already does this (`PrintScreen.tsx:271`).
- Mixed taxable and exempt lines to an unregistered buyer may go on one invoice-cum-bill of supply — [Rule 46A, GSTGyaan](https://gstgyaan.com/rule-46a-of-the-cgst-rules-invoice-cum-bill-of-supply). The wording does not reach B2B sales — [Accountune](https://accountune.com/bill-of-supply-vs-tax-invoice) (secondary).

The small-value relief:
- A registered person "may not issue a tax invoice if the value ... is less than two hundred rupees", subject to conditions — [Section 31(3)(b), KnowYourGST](https://www.knowyourgst.com/gstlaw/the-central-goods-and-services-tax-act-2017/31-tax-invoice-31/).
- The conditions: the recipient is not registered, the recipient does not require an invoice, and the shop issues a consolidated tax invoice at the close of each day for all such supplies — [Rule 46 proviso, GSTGyaan](https://www.gstgyaan.com/rule-46-of-the-cgst-rules-tax-invoice).
- A parallel ₹200 relief exists for bills of supply — [Section 31(3)(c), KnowYourGST](https://www.knowyourgst.com/gstlaw/the-central-goods-and-services-tax-act-2017/31-tax-invoice-31/).

Risks and penalties:
- Section 122(1): penalty of ₹10,000 or the tax evaded, whichever is higher. Clause (i) covers supply without an invoice or with an incorrect or false invoice; clause (iii) covers tax collected and not paid beyond three months; clause (x) falsified records; clause (xv) suppressing turnover to evade tax — [Section 122, KnowYourGST](https://knowyourgst.com/gstlaw/cgst-act/122-penalty-for-certain-offences-122).
- Section 122(2): for unpaid tax, ₹10,000 or 10% of the tax without fraud; ₹10,000 or 100% with fraud, wilful misstatement or suppression — [same](https://knowyourgst.com/gstlaw/cgst-act/122-penalty-for-certain-offences-122).
- Section 122(3)(a): anyone who aids or abets these offences may face a penalty up to ₹25,000 — [same](https://knowyourgst.com/gstlaw/cgst-act/122-penalty-for-certain-offences-122). Nothing in the text excuses a sale because the customer asked.
- Section 132(1)(a): supplying without any invoice with intent to evade tax is an offence. Tax above ₹500 lakh: up to 5 years and fine; ₹200-500 lakh: up to 3 years and fine. Falsifying records, clause (f): up to 6 months, or fine, or both. Only the top tier is cognizable and non-bailable; prosecution needs the Commissioner's sanction — [Section 132, GSTGyaan](https://gstgyaan.com/section-132-of-the-cgst-act-punishment-for-certain-offences). The Finance Act 2023 narrowed the ₹100-200 lakh tier to clause (b) only, fake invoicing — [same](https://gstgyaan.com/section-132-of-the-cgst-act-punishment-for-certain-offences).

Prices with GST included or added on top:
- Tax "shall form part of the price" and must be shown — [Section 33](https://www.knowyourgst.com/gstlaw/cgst-act/33-amount-of-tax-to-be-indicated-in-tax-invoice-and-other-documents-33/). A lump-sum price with no tax shown is criticised in one commentary as not allowed — [blog, secondary](https://yourstaxconsultant.blogspot.com/2026/02/section-33-amount-of-tax-to-be.html).
- MRP on pre-packaged goods is inclusive of all taxes including GST, per a Lok Sabha reply in 2023 — [Taxo](https://taxo.online/?p=437321), and a Legal Metrology official was quoted in a 2024 news report saying nothing can be charged above MRP — [Daily Excelsior](https://www.dailyexcelsior.com/?p=1042924) (seen as a search excerpt only, page not opened). So GST on top of MRP is not allowed for packed goods.

Estimates:
- A proforma is a commercial estimate, not a statutory GST document, and may show an estimated tax split — [Accountune](https://accountune.com/proforma-invoice-under-gst); [Busy](https://busy.in/gst/proforma-invoice-under-gst-what-it-is-and-how-it-works/) (both secondary).

Recent law:
- Finance Act 2026 amended sections 15, 34, 54 and 101A of the CGST Act; no change to sections 31-33 or 122 appeared in the search — [Mondaq](https://www.mondaq.com/india/tax-authorities/1741582/union-budget-2026-27-indirect-tax) and search results. The section 15 and 34 changes touch post-sale discounts and credit notes, not this feature.

### Inferences
- A saved "no GST" sale of a taxable item by a registered shop is an under-recording of tax or a sale outside the books, and it would fall under section 122(1)(i) and potentially (xv). An app button for this would make the app the tool of that act. The customer's request is no defence on the text read, though I found no case on that exact point.
- Giving an estimate at the counter, then handing over the goods with no tax invoice, breaks section 31(1) even though the estimate itself is lawful. So an estimate must not take payment, reduce stock, or stand in for a bill.
- The plan gate creates the same result by accident: a registered shop off Gold issues plain bills on taxable sales. The app should not let price tier decide legal documents.
- The ₹200 relief is a real but poor fit for "no GST". The sale still carries tax and goes in a daily consolidated invoice, so it reduces paperwork and not tax. The app already issues a numbered bill per sale, so it does not need this path.

### Gaps
- No primary CBIC text was read because of the certificate failure. Proviso numbering in Rule 46 differs between sources, so cite it as "the proviso on consolidated invoices".
- I found no sourced ruling on a customer-requested no-GST bill as such; the conclusion is from the statute text.
- Whether the Rule 46 clause (e) ₹50,000 test uses taxable value or total was not resolved beyond the words "value of the taxable supply". The app tests `total >= 50000` (`BillScreen.tsx:278`), which is slightly cautious on inclusive prices.
- Legal Metrology's application to loose or untagged clothes was not researched.

## How do Vyapar, myBillBook, Khatabook, Marg and Swipe handle this?

### Takeaway
Rivals mostly tie tax to the business GSTIN and the item rate, and show tax totals in the sale screen. Vyapar is the loosest: it offers "None" as a tax rate and a whole-company GST switch, aimed at those below the threshold or selling exempt goods, with only soft advice. No rival page I read warns a registered user against a no-GST bill on a taxable sale.

### Cited Findings
Vyapar:
- Non-GST invoices are for those "below the GST threshold" or dealing in exempt goods; the steps turn off a GST toggle in Settings, and the tax column goes away — [Vyapar guide](https://vyaparapp.in/guides/how-to-create-a-non-gst-invoice-in-vyapar-app).
- It advises checking that transactions do not legally need a tax invoice, and suggests a new company on registering, so records do not mix. No in-app warning is mentioned — [same](https://vyaparapp.in/guides/how-to-create-a-non-gst-invoice-in-vyapar-app).
- Its video says to remove the GST number for non-GST billing and to select "None" as the GST rate — [Vyapar video](https://vyaparapp.in/videos/gst-and-non-gst-billing). The page does not say if this is per sale or per item.
- In the sale window, the tax rate comes from the item and can be changed per invoice by clicking the percentage; the tax calculation shows at the bottom of the sale window; state matching decides CGST and SGST or IGST by place of supply — [Vyapar GST invoice guide](https://vyaparapp.in/guides/how-to-create-tax-gst-invoices-in-vyapar-app).
- For composition or exempt goods, the header becomes "Bill of Supply" — [same](https://vyaparapp.in/guides/how-to-create-tax-gst-invoices-in-vyapar-app).

myBillBook:
- Entering a GST number under Settings, Manage Business turns on GST fields; rates come from the item's HSN or a manual choice; GST is worked out automatically on the invoice — [myBillBook help](https://knowledge.mybillbook.in/articles/5367766-how-to-create-a-gst-bill-using-mybillbook).
- A separate Sales, Quotation/Estimate menu holds quotations — [myBillBook help](https://knowledge.mybillbook.in/articles/0636435-how-to-create-a-quotation-in-mybillbook).
- A with-tax or without-tax setting is documented for stock value, and it does not change invoices — [myBillBook help](https://knowledge.mybillbook.in/articles/0497559-how-to-choose-stock-value-with-or-without-tax-in).

Swipe:
- Proforma invoices live under Quotations and have a Type field with a "Without GST" option — [Swipe community](https://community.getswipe.in/t/how-to-create-a-pro-forma-invoice-without-gst-in-web/4053).
- Swipe's help says nil-rated or exempt items go on a bill of supply — [Swipe help](https://intercom.help/swipebilling/en/articles/10231034-i-do-not-want-to-add-tax-on-delivery-charge-i-have-created-an-invoice-but-don-t-want-the-taxable-value-to-be-kept-including-the-delivery-charge-taxable-amount-should-only-be-the-sum-of-the-amount-of-goods-or-service-and-not-other-charges). Tax percentage is chosen on the item — [Swipe blog](https://getswipe.in/blog/post/swipe-the-invoice-app-thats-changing-the-way-small-businesses-work) (promotional).

Marg:
- Tax-inclusive handling is a bill-calculation setting in Control Room, including an MRP-based mode — [Marg Care](https://care.margcompusoft.com/margerp/calculation/1691/1/how-to-set-tax-calculation-on-mrp-in-purchase-bill-in-marg-erp-software). Estimates print through their own page setup — [Marg Care](https://care.margcompusoft.com/margerp/invoice-printing/90792/1/When-take-print-of-estimate).

Other reference points:
- GoFrugal has an item-level "Tax inclusive" Yes or No — [GoFrugal](https://community.gofrugal.com/portal/en/kb/articles/setting-tax-inclusive-and-exclusive-1-11-2025). Zoho Books treats item rate as inclusive by default — [Zoho](https://www.zoho.com/in/books/kb/items/item-rate-exclusive-of-tax.md).

Khatabook:
- I found no help page on non-GST bills or inclusive pricing in the Khatabook app. Its blog only explains that a bill of supply has no tax amount — [Khatabook blog](https://khatabook.com/blog/how-to-generate-invoice-in-tally-erp-9).

### Inferences
- The owner's "GST or no GST dropdown" likely comes from having seen Vyapar-style "None" or a GST switch. Matching the look without the risk is possible: show a tax-type label on the bill, and let the shop change the item rate where that is the true fix.
- Tax lines on the sale screen are normal in rival apps, so the display gap is a real competitive miss.
- Putting "Without GST" inside a separate Quotation area (Swipe) is the safe pattern for an estimate.

### Gaps
- Vendor pages are thin on with-tax and without-tax price dropdowns on the invoice line. Vyapar and myBillBook are widely said to have them, but I found no vendor page confirming it, so do not cite it as fact.
- Khatabook's and Swipe's in-app behaviour could not be confirmed. No app was installed or tested; pricing was not checked.

## What should Grocery Khata show, offer and refuse?

### Takeaway
Show a live tax summary on the bill screen for GST shops. Replace "GST or no GST" with a read-only label for the document type, plus legal choices: per-item rate, a shop-level price mode at most, and a separate Estimate. Never offer a per-bill switch that removes tax from taxable goods at a registered shop. Move GST billing out of the Gold-only gate, or at minimum stop lapsed or lower-plan registered shops from silently issuing plain bills.

### Cited Findings
These recommendations rest on the code and law cited above; they are design proposals rather than sourced facts.
- Legal basis for not offering the switch: [Section 31(1)](https://www.knowyourgst.com/gstlaw/the-central-goods-and-services-tax-act-2017/31-tax-invoice-31/), [Section 32(2)](https://www.knowyourgst.com/gstlaw/cgst-act/32-prohibition-of-unauthorised-collection-of-tax-32/), [Section 122](https://knowyourgst.com/gstlaw/cgst-act/122-penalty-for-certain-offences-122).
- Rival precedent for tax totals on the sale screen: [Vyapar](https://vyaparapp.in/guides/how-to-create-tax-gst-invoices-in-vyapar-app).
- Rival precedent for a separate estimate: [Swipe](https://community.getswipe.in/t/how-to-create-a-pro-forma-invoice-without-gst-in-web/4053), [myBillBook](https://knowledge.mybillbook.in/articles/0636435-how-to-create-a-quotation-in-mybillbook).

### Inferences
Bill screen by shop status (above Total, `BillScreen.tsx:531-539`):

| Shop status | Document label on screen | Tax summary | Prompt |
|---|---|---|---|
| GSTIN, regular, GST billing on | "Tax invoice · prices include GST" | One tappable line "GST in this bill ₹X"; opens taxable, CGST, SGST or IGST by rate | "Rate not set" row in amber with a link to fix the item |
| GSTIN, composition | "Bill of supply · no tax collected" | None | None |
| No GSTIN | "Plain bill · no GST" | None | Small one-time "Registered for GST? Add your GSTIN" link to Settings; dismissible |
| GSTIN saved, plan without GST (if the gate stays) | Must not be silent; see below | | Clear notice |

Details:
- Use the server's rules: per-line sums, not one calculation on the total, so the screen equals the saved bill. `gstSummary` rounds per rate and `TaxLines` per line, so they can differ by paise. Reuse the per-line method.
- Add IGST when `deliveredTo` or the buyer's GSTIN sets another state. The current summary is CGST and SGST only (`gst.ts:21-32`).
- Keep it collapsed by default for phones. Kirana bills need speed, and the first line is one row.
- Discount chips must recalc: the rate follows the discounted unit price (`LedgerService.cs:370`), so a garment can move from 18% to 5% when a chip is tapped. Say so on the line, since the existing warning covers only the 18% side.

The choice a legal app should offer:
- Per-item GST rate and HSN, on the item (already there, `ProductScreen.tsx:181, 208`). A one-off line rate on the bill would be risky. If any override is added, restrict it to the owner and log it, because a wrong rate is an "incorrect invoice".
- Exempt or nil items at 0%, shown as their own row (`gst.ts:18-20`). Bills with both go as a combined invoice-cum-bill of supply for unregistered buyers (Rule 46A). All-exempt bills at a regular shop should print as "Bill of supply"; today `BillOfSupply` is only set by composition (`LedgerService.cs:812`). That is a real gap, to confirm with a CA.
- Price mode: keep "prices include GST" as the default, and the only mode for retail, packed MRP goods. If "GST added on top" is wanted, make it a shop or customer-level setting for B2B or wholesale items without MRP, not a per-bill dropdown. Build later; it touches Total, payment, credit notes and the garment rule. Do not build it first.
- Estimate: a separate action, "Make estimate", printed with the heading "Estimate, not a tax invoice", no bill number from the tax series, no stock movement, no khata entry, no effect on reports or GST export, and one tap to turn into a real bill. It may show estimated tax. There is no estimate on the counter bill flow today from what I saw; a file search matched only other screens, which I did not review.
- GST-registered buyer: add the buyer GSTIN for B2B (exists through the customer record).

What it must not offer:
- A "No GST" option on a bill at a registered shop for taxable goods, under any name.
- Hiding tax on the printed tax invoice, or a second unnumbered "kachcha" copy of a real sale.
- Tax lines on a bill from a shop with no GSTIN.
- Backdating or editing a saved bill to remove tax; use cancellation and credit notes (already present, `PrintScreen.tsx:352-353`).
- If the owner asks, answer in plain words in the app: "GST depends on your registration and the item, not the customer. A registered shop must charge it on taxable items."

Per plan:
- Legal documents should not depend on price tier. Recommended: every plan may enter a GSTIN and get correct tax on the bill (print, summary, tax kept on lines). Sell the value-add instead: GST export, Tally files and return help stay on Gold (`gst_export`).
- This changes `BillGstinAsync`, `SettingsScreen.tsx:78`, the `gst` feature key and pricing copy, so it is a business decision for the owner. Fallback if the gate stays: a shop with a GSTIN whose plan lacks `gst` gets a blocking notice and a plain warning that its bills are not tax invoices, and a lapsed Gold shop keeps tax until it removes the GSTIN.
- Downgrade today is a real risk: a Gold shop whose trial ends drops to Free, and its next bills lose the GSTIN and tax with no notice (`Subscriptions.cs:363-364`; `LedgerService.cs:837`).

Effect on reports, export and print:
- A summary is display only and needs no data change, so reports and export do not move.
- No per-bill switch means no new `BillOfSupply`-style flag and no gap in GSTR-1 numbers. The `noGstin` check keeps its meaning.
- Estimates must stay out of bill numbers, Sales, GST export and Tally.
- Print: no change for regular shops; "Prices include GST." stays (`enMore.ts:561`). Add the bill-of-supply heading for all-exempt bills after the CA check.
- A shop that adds a GSTIN mid-way: earlier bills stay plain (snapshot, `LedgerService.cs:465`), which is right. The app must not back-tax them. A note is useful, because registration dates and revised invoices (section 31(3)(a)) are for a CA.

For the demo:
- To show GST in the demo, seed a valid test GSTIN on Demo Fashion House, or give a second GST demo shop. Without it the summary would never appear, and the owner would repeat the complaint. A no-GSTIN demo should show the "Plain bill" label and the add-GSTIN link so the reason is visible.

Suggested order:
1. Label and live summary on the bill screen, and the add-GSTIN prompt.
2. Seed a GST demo shop.
3. Decide the plan gate; fix the silent downgrade.
4. Estimate as a separate document.
5. All-exempt bill of supply and Rule 46A wording, after a CA check.
6. Tax on top for wholesale only if asked for.

### Gaps
- Owner decisions needed: whether GST billing leaves the Gold plan; whether an estimate is wanted now.
- CA checks needed: the all-exempt heading, Rule 46A wording, the ₹2,626 to ₹2,950 garment band, and any owner-only rate override.
- No user testing of the wording in Hindi or on phones was done. New strings need `en` and `hi` versions.
