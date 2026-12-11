# Marg ERP 9+ Jewellery: old gold, purchase, karigar and special transactions

Research date: 2026-12-09. Main primary source: the Marg Care help site (care.margcompusoft.com/margerp/jewellery). It has 157 jewellery articles, and 25 were listed on the first index page. Each article gives the menu path and keystrokes in text, but the field-level detail is in embedded screenshots that could not be read. So most field lists below are **not confirmed**, and the notes say so. margcompusoft.com marketing pages failed TLS verification when fetched, so their claims come from search-result snippets only. Labels: **[CONFIRMED-Marg]** = stated on a Marg-owned page. **[3rd-party]** = review or listing site. **[INFERRED]** = trade practice or my own reasoning, not seen in a Marg source.

Index of relevant Marg Care articles (title, URL):
- How to Receive Old Gold at the time of Billing: https://care.margcompusoft.com/margerp/jewellery/158234/1/how-to-receive-old-gold-at-the-time-of-billing-in-jewellery-trade-of-marg-software
- How to Print Old Gold details on Bill Format: https://care.margcompusoft.com/margerp/jewellery/2029/1/how-to-print-old-gold-details-on-bill-format-in-jewellery-setup-of-marg-erp-software
- How to issue Metal to Karigar: https://care.margcompusoft.com/margerp/jewellery/1539/1/how-to-issue-metal-to-karigar-in-jewellery-setup-of-marg-software
- How to Receive Metal from the Karigar: https://care.margcompusoft.com/margerp/jewellery/1540/1/how-to-receive-metal-from-the-karigar-in-jewellery-setup-of-marg-software
- How to View Karigar Pendings Report: https://care.margcompusoft.com/margerp/jewellery/418/1/how-to-view-karigar-pendings-report-in-jewellery-setup-of-marg-erp-software
- How to pass Metal to Metal Entry: https://care.margcompusoft.com/margerp/jewellery/1857/1/how-to-pass-metal-to-metal-entry-in-jewellery-setup-in-marg-erp-software
- How to create Bhav Entry while creating a Sale Bill: https://care.margcompusoft.com/margerp/jewellery/2053/1/how-to-create-bhav-entry-while-creating-a-sale-bill-in-jewellery-setup-of-marg-erp-software
- How to create One to Many Conversion Entry: https://care.margcompusoft.com/margerp/jewellery/1675/1/how-to-create-one-to-many-conversion-entry-in-jewellery-trade-of-marg-software
- How to create Approval Entry: https://care.margcompusoft.com/margerp/jewellery/1859/1/how-to-create-approval-entry-in-jewellery-setup-of-marg-software
- What is the Process for Girvi or Mortgage: https://care.margcompusoft.com/margerp/jewellery/2802/1/what-is-the-process-for-girvi-or-mortgage-in-jewellery-setup-of-marg-erp-software
- How to create an Item of Girvi / Mortgage: https://care.margcompusoft.com/margerp/jewellery/2854/1/how-to-create-an-item-of-girvi-mortgage-in-marg-software
- How to Create or Delete Customer Master in Girvi: https://care.margcompusoft.com/margerp/jewellery/2855/1/how-to-create-or-delete-customer-master-in-girvi-of-marg-erp-software
- How to Create / Modify / Delete kitty group: https://care.margcompusoft.com/margerp/jewellery/2805/1/how-to-create-modify-delete-kitty-group-in-kitty-setup-of-marg-erp-software
- How to Create / Modify / Delete Ledger in kitty Setup: https://care.margcompusoft.com/margerp/jewellery/2807/1/how-to-create-modify-delete-ledger-in-kitty-setup-of-marg-erp-software
- How to load Sale Order into Sale Bill: https://care.margcompusoft.com/margerp/jewellery/52559/1/how-to-load-sale-order-into-sale-bill-in-jewellery-setup-of-marg-software
- How to feed Today's Gold or Silver rate: https://care.margcompusoft.com/margerp/jewellery/417/1/how-to-feed-today-s-gold-or-silver-rate-in-jewellery-setup-of-marg-sofware
- HUID process: https://care.margcompusoft.com/margerp/jewellery/171339/1/what-is-the-process-of-huid-hallmark-unique-identification-number-in-jewellery-setup-of-marg-software
- Making charges on net weight: https://care.margcompusoft.com/margerp/jewellery/424/1/how-to-calculate-making-charges-on-net-weight-in-jewellery-setup-of-marg-erp-software

## Old gold exchange during sale, and URD (unregistered) old gold purchase

### Takeaway
Marg handles old gold exchange inside the sale bill. Pressing `*` on a blank item line opens a "Return Mode" popup with a "Purchase" option. That opens a Purchase Mode line for the old gold plus a "Description" window, and the bill is saved as one document. Old gold details can be printed on the sale bill. No Marg source confirms specific fields (gross wt, less/melting loss, touch, fine), a separate URD purchase voucher, RCM handling, or a dedicated old gold register.

### Cited Findings
- [CONFIRMED-Marg] Old gold during billing: on a blank line after the items, press `*`. A "Return Mode" window appears, and you select "Purchase" from the drop-down. A "Purchase Mode" window then appears, where you enter the old gold purchase. A "Description" window follows for old gold details. Save with Ctrl+W and Yes. — [Marg Care: Receive Old Gold at billing](https://care.margcompusoft.com/margerp/jewellery/158234/1/how-to-receive-old-gold-at-the-time-of-billing-in-jewellery-trade-of-marg-software)
- [CONFIRMED-Marg] A separate article covers printing old gold details on the bill format, so the old gold lines show on the printed sale invoice. — [Marg Care: Print Old Gold details on Bill Format](https://care.margcompusoft.com/margerp/jewellery/2029/1/how-to-print-old-gold-details-on-bill-format-in-jewellery-setup-of-marg-erp-software)
- [CONFIRMED-Marg] The same `*` popup on a blank sale-bill line also offers "Bhav Metal- Rs.", which creates a Bhav entry without leaving the Sale Bill window. So the `*` popup is Marg's general way to put a special transaction (purchase/return/bhav) inside a sale bill. — [Marg Care: Bhav Entry in Sale Bill](https://care.margcompusoft.com/margerp/jewellery/2053/1/how-to-create-bhav-entry-while-creating-a-sale-bill-in-jewellery-setup-of-marg-erp-software)
- [CONFIRMED-Marg] Rate setup: Masters > Rate & Discount Master > Gold Rates & Makings > Today's Gold Rates. You enter today's gold and silver rates, and rates can be viewed date-wise. A search snippet of the same article shows separate "Gold Sale" (current sale rate per gm) and "Gold Purchase" (current purchase rate per gm) fields. The purchase rate is the likely default for old gold valuation [INFERRED]. — [Marg Care: Today's Gold Rate](https://care.margcompusoft.com/margerp/jewellery/417/1/how-to-feed-today-s-gold-or-silver-rate-in-jewellery-setup-of-marg-sofware)
- [CONFIRMED-Marg] In a karigar issue example, Marg uses an item named "Old Gold". Old gold is therefore kept as a stock item that can later be issued to a karigar or melter. — [Marg Care: Issue Metal to Karigar](https://care.margcompusoft.com/margerp/jewellery/1539/1/how-to-issue-metal-to-karigar-in-jewellery-setup-of-marg-software)
- [Marg marketing, via search snippet only; page failed TLS] Marg says it has "dedicated modules for girvi/mortgage, old gold exchange, approvals and repairs as per jewellery trade practices". — [margcompusoft.com blog](https://margcompusoft.com/m/?p=48601)
- [3rd-party, not Marg] A competitor (BUSY) markets "Old Gold Purchase Entry" and "Purity Adjustment (22K/18K)" as features. This is a useful benchmark for fields Marg may lack or not document. — [busy.in jewellery](https://busy.in/accounting-software/jewellery-shop/)
- GST on old gold bought from individuals: Karnataka AAR (Aadhya Gold, 2021) allowed the Rule 32(5) margin scheme (GST only on the sell-minus-buy margin) for second-hand jewellery bought from unregistered individuals and resold without processing. — [GST Council: Aadhya Gold](https://gstcouncil.gov.in/hi/node/2167); [Taxscan](https://www.taxscan.in/gst-to-be-paid-only-on-difference-between-selling-price-and-purchase-price-of-second-hand-gold-jewellery-purchased-from-individual-aar/122723)
- Later AARs denied the margin scheme where old gold is melted into lumps or irregular shapes before sale. Kerala AAR (Best Money Gold) also denied it. The rulings conflict. — [Taxmann](https://taxmann.com/post/blog/margin-scheme-benefit-not-available-for-melting-old-gold-jewellery-into-irregular-gold-shapes-aar); [GST Council: Best Money Gold](https://gstcouncil.gov.in/hi/node/2446); [TaxGuru](https://taxguru.in/goods-and-service-tax/gst-margin-scheme-second-hand-gold-jewelry-aar-ruling.html)
- CBIC issued a 2017 press release on reverse charge that covers old gold bought by jewellers from individuals. The PDF text could not be extracted, so its exact wording was not verified here. — [CBIC press release (PDF)](https://cbic-gst.gov.in/pdf/press-release/Press-Release-Reverse-Charge.pdf)

### Inferences
- [INFERRED] In Marg the exchange settles as one net bill: the sale items minus the old gold "purchase" line, giving the net amount payable. That follows from both being entered in the same sale-bill window, but the screenshots that would confirm net-off were not readable.
- [INFERRED] The usual Indian trade fields (gross wt, less wt/stone, touch %, fine wt = net x touch/100, rate, value) are probably in the item description window, because Marg's jewellery item lines elsewhere show gross/net weight and purity. Not confirmed.
- [INFERRED, from memory of the CBIC July 2017 press release, unverified here] Common reading: an individual selling personal old gold is not supplying "in the course of business", so RCM under s.9(4) does not apply to a jeweller's URD old gold purchase. Section 9(4) RCM has since been restricted to notified classes (registered persons buying specified goods). Most jewellers therefore record URD old gold purchase with no GST, keeping a self-invoice or purchase voucher plus customer KYC. No Marg source shows an RCM toggle or self-invoice for old gold.
- [INFERRED] There is no evidence of a named "Old Gold Register" report in Marg. Old gold likely shows up through the "Old Gold" item's stock and ledger reports.

### Gaps
- Field list of the Purchase Mode / Description window for old gold (gross, less, melting loss, touch, fine, rate): in screenshots that could not be read.
- Whether Marg has a stand-alone URD purchase voucher for buying old gold without a sale, or a self-invoice print for it.
- How Marg handles GST on the old gold line, if at all (margin scheme, RCM, nil).
- Whether a touch or purity testing (karat-meter/XRF) entry exists.

## Purchase from suppliers: metal account vs cash, fine-weight purchase, lot then tagging

### Takeaway
Marg confirms a "Metal to Metal Entry" passed through the Purchase Bill (Alt+P) screen, a "Bhav" (rate-fix) entry, and a "One to Many Conversion" entry. Together these suggest support for metal-for-metal (fine) purchases, later rate-fixing to money, and splitting a lot into pieces. Marg does not clearly document a parallel fine-metal ledger per party.

### Cited Findings
- [CONFIRMED-Marg] "Metal to Metal Entry" is passed from Transactions > Purchase > Bill (Alt+P). The rest of the steps and fields are in screenshots, and the page doesn't say whether it posts to a metal (fine) balance. — [Marg Care: Metal to Metal Entry](https://care.margcompusoft.com/margerp/jewellery/1857/1/how-to-pass-metal-to-metal-entry-in-jewellery-setup-in-marg-erp-software)
- [CONFIRMED-Marg] Bhav entry: `*` on a blank sale-bill line, then "Bhav Metal- Rs.", created without exiting the Sale Bill. The label suggests converting a metal amount into rupees at a rate ("bhav"). — [Marg Care: Bhav Entry](https://care.margcompusoft.com/margerp/jewellery/2053/1/how-to-create-bhav-entry-while-creating-a-sale-bill-in-jewellery-setup-of-marg-erp-software)
- [CONFIRMED-Marg, title only] A "One to Many Conversion Entry" article exists in the jewellery trade section. — [Marg Care: One to Many Conversion](https://care.margcompusoft.com/margerp/jewellery/1675/1/how-to-create-one-to-many-conversion-entry-in-jewellery-trade-of-marg-software)
- [CONFIRMED-Marg, titles only] Supporting articles: barcode-wise item photo, export of a stock report with barcode and photo to Excel, an HUID process, and making charges on net weight. — [Marg Care jewellery index](https://care.margcompusoft.com/margerp/jewellery)
- [3rd-party] Marg is described as tracking items by gross weight, net weight and purity (9K/14K/18K/24K). — search snippet of [margcompusoft.com guide](https://margcompusoft.com/m/jewellery-billing-management-2026-complete-guide-to-boost-profits/)
- [3rd-party] SoftwareSuggest lists Marg Jewellery editions as Basic ₹8,100, Silver ₹12,600 (adds barcode/label printing, multi-store, delivery challan) and Gold ₹25,200 (multi-user, touch-screen POS, multi-firm). It does not mention metal or fine accounts or wastage. — [SoftwareSuggest](https://www.softwaresuggest.com/marg-jewellery)

### Inferences
- [INFERRED] "One to many conversion" is how a bulk purchased lot (or a melted bar) becomes individual tagged pieces: one item out, many barcoded items in. This matches lot-purchase-then-tagging, but the screen was not readable.
- [INFERRED] Metal-to-metal plus Bhav gives a two-step wholesaler flow: take goods against metal, then fix the rate (bhav) to convert the fine balance to money. Whether Marg keeps a running fine-weight balance per party next to the rupee ledger is unconfirmed. Dedicated competitors (Gold Book, Omunim, Jewel Soft) market dual metal and cash ledgers explicitly. Marg's public material does not.

### Gaps
- Whether party ledgers show a fine (gm) balance next to the ₹ balance, and whether a metal ledger report exists.
- Fields on the metal-to-metal purchase screen (gross, touch, fine, wastage/labour in fine or ₹).
- Tagging/lot screen details (tag number generation, lot number).

## Karigar (goldsmith) issue and receipt

### Takeaway
Marg confirms a karigar issue/receipt cycle under the "Melter" voucher type: Transactions > Issue > Melter (issue), Transactions > Receipt > Melter (receive), and Transactions > Issue > Melter > Pendings (karigar pendings report). Wastage, labour and fine-balance calculations are claimed only by third-party sources.

### Cited Findings
- [CONFIRMED-Marg] Issue to karigar: Transactions > Issue > Melter > New. In the Issue Entry window you enter the date, select the karigar ledger, press Enter for items, and pick an item (example "Old Gold"). You then enter the details, press PgDn, Ctrl+W and Yes. — [Marg Care: Issue Metal to Karigar](https://care.margcompusoft.com/margerp/jewellery/1539/1/how-to-issue-metal-to-karigar-in-jewellery-setup-of-marg-software)
- [CONFIRMED-Marg] Receive from karigar: Transactions > Receipt > Melter > New. In the Receipt Entry window you enter the date, select the karigar ledger, and pick the item received (example "L. Ring", a finished ornament). You then enter the details, press PgDn, Ctrl+W and Yes. — [Marg Care: Receive Metal from Karigar](https://care.margcompusoft.com/margerp/jewellery/1540/1/how-to-receive-metal-from-the-karigar-in-jewellery-setup-of-marg-software)
- [CONFIRMED-Marg] Karigar Pendings report: Transactions > Issue > Melter > Pendings. The columns are in a screenshot that could not be read. — [Marg Care: Karigar Pendings](https://care.margcompusoft.com/margerp/jewellery/418/1/how-to-view-karigar-pendings-report-in-jewellery-setup-of-marg-erp-software)
- [3rd-party] Claimed "karigar management with issue + receive + wastage + labour bill auto-calc". — [codingclave guide](https://codingclave.com/guides/best-jewelry-shop-software-india-2026) (search snippet)
- [3rd-party/reseller] Feature lists name "Karigar (Gold Smith)", "Girvi / Mortgage", "Chit Funds (Kitty/Committee)", "Repair Management", "Order Management" and "Scheme Management". — [SoftwareSuggest](https://www.softwaresuggest.com/marg-jewellery)

### Inferences
- [INFERRED] The issue goes out as metal (old gold or fine) and the receipt comes in as an ornament, so the Pendings report is most likely the per-karigar outstanding (issued minus received). That would be Marg's stand-in for a karigar fine-balance ledger.
- [INFERRED] The voucher type is labelled "Melter", which suggests one generic job-work issue/receipt type used for both melters (refiners) and karigars.

### Gaps
- Whether wastage % / touch allowance, labour per gm or per piece, and a fine balance per karigar are fields on the receipt screen. Not confirmed from Marg.
- Whether a karigar ledger in gm fine exists separately from the money ledger.

## Approval / memo sale, return and conversion

### Takeaway
Confirmed: approval issue (Transactions > Sale > Approval). It creates a challan with an auto number against a party and reduces stock. The return and conversion-to-sale steps are not documented in the readable text. The Ctrl+T "Load Bill" mechanism used for orders is the likely conversion route [INFERRED].

### Cited Findings
- [CONFIRMED-Marg] Transactions > Sale > Approval. Enter the date, select the party (ledger), and the challan number fills automatically. Select the item (example "L.Ring") and fill the Item description window, then PgDn, Ctrl+W and Yes. The approval entry is "considered to be a proof that the product is delivered" and reduces the item's stock. — [Marg Care: Approval Entry](https://care.margcompusoft.com/margerp/jewellery/1859/1/how-to-create-approval-entry-in-jewellery-setup-of-marg-software)
- [Marg marketing via search snippet] Track jewellery sent for repair or on approval for shows and exhibitions, and reconcile it with sales and stock. — [margcompusoft.com blog](https://margcompusoft.com/m/?p=48601)

### Inferences
- [INFERRED] Conversion likely works by loading the approval challan into a sale bill (Ctrl+T), and returns likely use the `*` Return Mode popup. Not verified.

### Gaps
- The approval return screen, partial conversion, and a pending-approval report by party.

## Gold saving / kitty schemes

### Takeaway
Marg has a "Kitty" module (Transaction > Kitty) with kitty groups and kitty ledgers (members), and third-party sites list "Chit Funds (Kitty/Committee)" and "Scheme Management". Instalment, maturity, bonus and adjustment-against-purchase fields could not be confirmed.

### Cited Findings
- [CONFIRMED-Marg] Kitty group create/modify/delete starts at Transaction > Kitty. — [Marg Care: kitty group](https://care.margcompusoft.com/margerp/jewellery/2805/1/how-to-create-modify-delete-kitty-group-in-kitty-setup-of-marg-erp-software)
- [CONFIRMED-Marg] Kitty ledger create/modify/delete also starts at Transaction > Kitty. — [Marg Care: kitty ledger](https://care.margcompusoft.com/margerp/jewellery/2807/1/how-to-create-modify-delete-ledger-in-kitty-setup-of-marg-erp-software)
- [3rd-party] "Chit Funds (Kitty/Committee)" and "Scheme Management" are listed for Marg Jewellery. — [SoftwareSuggest](https://www.softwaresuggest.com/marg-jewellery)
- [Marg-affiliated blog, generic wording] Says jewellery ERP automates monthly instalment collection, maturity payouts and redemption. The wording is about jewellery ERP in general, not Marg specifically. — search snippet of [margcompusoft.com guide](https://margcompusoft.com/m/jewellery-billing-management-2026-complete-guide-to-boost-profits/)

### Inferences
- [INFERRED] The structure is Group (scheme definition) → Ledger (member account) → instalment receipts. Redemption against a sale bill is unconfirmed. The "Kitty/Committee" naming suggests a chit-style rotating scheme rather than (or as well as) the common 11+1 jeweller gold-saving scheme.

### Gaps
- Instalment amount and count, bonus instalment, maturity, gold-weight accumulation (rate on each instalment), and adjustment against a purchase.

## Girvi / mortgage / gold loan

### Takeaway
Marg has a Girvi/Mortgage module, enabled from Master > Marg Setup > Control Room, with its own girvi item master and girvi customer master. Its stated purpose: take goods as security and lend money at interest for a period, on user-defined terms. Interest calculation and release screens are not confirmed.

### Cited Findings
- [CONFIRMED-Marg] The module is "made for users who are engaged in the business of mortgage (Girvi)". Users define their own terms and conditions, and it takes goods as security and lends at interest for a set period. Enable it from Master > Marg Setup > Control Room. — [Marg Care: Girvi process](https://care.margcompusoft.com/margerp/jewellery/2802/1/what-is-the-process-for-girvi-or-mortgage-in-jewellery-setup-of-marg-erp-software)
- [CONFIRMED-Marg, titles] Separate articles cover creating a girvi item and creating or deleting a girvi customer master. — [girvi item](https://care.margcompusoft.com/margerp/jewellery/2854/1/how-to-create-an-item-of-girvi-mortgage-in-marg-software); [girvi customer](https://care.margcompusoft.com/margerp/jewellery/2855/1/how-to-create-or-delete-customer-master-in-girvi-of-marg-erp-software)
- [3rd-party, single source] The girvi module is said to calculate interest and send reminders. — comparison-site snippet via [techjockey](https://www.techjockey.com/detail/marg-jewellery-software)

### Inferences
- [INFERRED] Because girvi has its own customer and item masters, it probably runs partly outside the main trading inventory, so pledged items don't mix with saleable stock.

### Gaps
- Interest type (simple/compound, monthly), loan-to-value, part payment, release, auction, and money-lender licence compliance fields.

## Customer orders and repair orders

### Takeaway
Marg confirms sale orders that are loaded into a sale bill with Ctrl+T ("Load Bill", Order No) and an advance adjustable at billing. Repair is listed as a feature, but no repair screen was found. Rate lock on orders is not confirmed.

### Cited Findings
- [CONFIRMED-Marg] Transactions > Sale > Bill, select the party, then press Ctrl+T in the item area to open "Load Bill". Enter the Order No and the order items come into the bill. Save with Ctrl+W, then "Save Bill". — [Marg Care: Load Sale Order](https://care.margcompusoft.com/margerp/jewellery/52559/1/how-to-load-sale-order-into-sale-bill-in-jewellery-setup-of-marg-software)
- [CONFIRMED-Marg, search snippet] "the user can adjust the sale order with the sale bill as per the requirement. The user can also adjust the advance amount at the time of creating bill." — same article; also [Adjust Sale order](https://care.margcompusoft.com/margerp/jewellery/170015/6/How-to-adjust-Sale-order)
- [3rd-party] "Repair Management" and "Order Management" are listed. — [SoftwareSuggest](https://www.softwaresuggest.com/marg-jewellery)

### Gaps
- An order booking screen with design, photo, size and karigar assignment. Rate lock (fixing the gold rate at booking, or holding the advance as metal). Repair intake, repair charges and the delivery screen.

## Metal (fine) ledgers next to money ledgers

### Takeaway
Not confirmed. Marg documents metal-to-metal purchase, Bhav (metal to ₹) entries and a karigar pendings report. Each of these implies metal tracking, but no Marg source shows a party ledger with a fine-gm balance column.

### Cited Findings
- See Metal to Metal Entry, Bhav entry and Karigar Pendings above (all [CONFIRMED-Marg] as menu paths only).

### Inferences
- [INFERRED] Marg ERP 9+ is a general-purpose trading ERP with a jewellery setup added on top. Its metal tracking is probably item and stock based (weights on stock lines) rather than a true dual-currency (gm + ₹) ledger like the one dedicated tools such as Gold Book and Omunim advertise. Treat this as a likely weakness to verify in a demo.

### Gaps
- Fine-balance party ledger report, metal outstanding, and metal-to-₹ conversion history. Not found in any source.
