# Marg ERP 9+ Jewellery: billing, stock and pricing screens

Source legend: **[MARG KB]** = Marg's own help site (care.margcompusoft.com), the best primary source. **[MARG BLOG]** = Marg marketing blog. **[3RD PARTY]** = review or listing site (Techjockey, SoftwareSuggest), which repeats vendor claims. **[INFERRED]** = general Indian jewellery-software practice, NOT confirmed for Marg.
Method caveat: most Marg KB articles hold their steps in screenshots (base64 images), so only the text steps could be read. Field lists below are complete only where noted. Marg KB has about 157 jewellery articles; only about 50 titles were listed and about 12 opened.

## Tagging, barcode labels, lots and tag-wise stock

### Takeaway
Marg supports barcode or RFID tags with weight, stone and labour on them, a barcode field per item, barcode-wise photos, and tag create/split at sale. These come from a listing site, not the KB. Marg's KB shows "reference-wise stock" (one stock line per tag) and HUID captured per item line in the purchase bill. No Marg source found gives the exact tag layout or a lot-to-tag generation screen.

### Cited Findings
- Item Master (Masters > Inventory Master > Item Master, F2 for new item) has these fields: Group, Code, Product, **Barcode**, HSN/SAC, Tax Status (Taxable / Tax Paid / Exempted), Unit, **Diamond/Stone (Y/N)**, Type (Ornament-Gold, Ornament-Silver, Finish-Gold, Finish-Silver, Raw-Gold, Raw-Silver), Rate (Current/Fix), Margin %, Rate Of, **Making + "Charge On"**, **Polish + "On" (Pure/Net)**, **Extra Goods (Name, Weight g, Pcs/Set)**, Type (Normal/Prohibited), Hide, **Purity**, **Ref. Wise Stock (Yes / W/O / No Stock)**, Discount (discount / no discount / no scheme / no discount + scheme), **Job HSN/SAC** (for karigar job work), Photo. Save with Ctrl+W. [MARG KB] — [Marg Care: create new item](https://care.margcompusoft.com/margerp/jewellery/179320/1/how-to-create-new-item-in-jewellery-setup-of-marg-software)
- Rate guidance on the same screen: use "Fix" for Finish-Gold and Finish-Silver (fixed-price goods) and "Current" (the daily rate) for other types. [MARG KB] — [same](https://care.margcompusoft.com/margerp/jewellery/179320/1/how-to-create-new-item-in-jewellery-setup-of-marg-software)
- Listing: "create and print customized jewellery tags with barcodes" that carry weight, stone details and labour costs. Barcode or RFID scanning at billing, and the option to **create or split tags at the time of sale**. [3RD PARTY] — [Techjockey](https://www.techjockey.com/detail/marg-jewellery-software)
- KB articles exist for **barcode-wise item photo** and for exporting a stock report with barcode and photo to Excel. [MARG KB] — [barcode-wise photo](https://care.margcompusoft.com/margerp/jewellery/1891/1/how-to-set-barcode-wise-item-photo-in-jewellery-setup-of-marg-erp-software); [stock export with barcode+photo](https://care.margcompusoft.com/margerp/jewellery/2037/1/how-to-export-stock-report-with-barcode-and-photo-in-excel-format-in-jewellery-trade-of-marg-software)
- Generic Marg label printing: Item Master > select item > Print > Label > choose format > starting serial no. and number of copies > View/Print/Excel. A separate label-design screen exists. [MARG KB, not jewellery-specific] — [Marg Care: design label](https://care.margcompusoft.com/margerp/label/142448/1/How-we-can-design-label)
- Barcode/label printing is part of the **Silver edition and above**. Basic lacks it. [3RD PARTY] — [SoftwareSuggest](https://www.softwaresuggest.com/marg-jewellery)
- Marg markets "Inventory Control with Barcode, RFID and Weighing Scale Integration", including reading gross or net weight from the weighing machine in one click. [MARG / search snippet] — [Marg blog](https://margcompusoft.com/m/?p=48601)
- Approvals (goods sent out on approval) are created under Transactions > Sale. [MARG KB] — [create approval](https://care.margcompusoft.com/margerp/jewellery/1859/6/How-to-create-approval-in)

### Inferences
- "Ref. Wise Stock = Yes" is most likely how Marg does tag-wise stock: each purchase line or batch becomes a reference or tag with its own weights and HUID. Marg's "batch window" also holds the HUID field (see HUID section). [INFERRED from field names]
- A typical Indian tag carries: tag/barcode no., item or design code, gross wt, less/stone wt, net wt, purity (22K/916), making (rate or %), stone charges, HUID, and sometimes MRP for fixed-price goods. Marg's label designer probably exposes these as variables, but this is not confirmed. [INFERRED]

### Gaps
- No Marg source found giving the exact tag/label fields, a lot-entry screen that generates N tags from one purchase lot, or a tag-wise stock report name. The KB article "How to set 2nd weight" says Marg can keep multiple weights per item, but its steps are only in screenshots.

## Weight handling (gross, less/stone, net, fine/pure)

### Takeaway
Marg confirms three weight bases (Gross, Net, Pure). Net is gross minus diamond/stone weight, with a setting for carats per gram. Charges can apply to any of the three bases. On a bill, gross weight can be back-calculated from an amount.

### Cited Findings
- Making-charge basis in Control Room ("Making"): **M = Net weight, N = Pure weight, G = Gross weight**. Example: rate 2000 × gross 6 × making 2% / 100 = 240. Path: Masters > Marg Setups > Control Room > Search in all > "Making". [MARG KB] — [making on gross](https://care.margcompusoft.com/margerp/jewellery/169290/6/How-to-calculate-Making-Charges)
- Polish charges use the same Net/Pure/Gross basis choice. [MARG KB] — [polish basis](https://care.margcompusoft.com/margerp/jewellery/3207/1/How-to-calculate-polish-charges). Note: a search snippet gave the polish letters differently (G=Net, N=Pure, T=Gross). Not verified, so treat the letters as uncertain.
- Setting for "Net weight = Gross weight − Diamond weight at billing": Control Room > search "Diamond" > field **"Jewellery Diamond Weight in 1 Gram = ? Carat"**. The KB example sets it to 1. This setting converts stone carats into grams to deduct. [MARG KB] — [net = gross − diamond](https://care.margcompusoft.com/margerp/jewellery/149672/1/how-to-set-net-weight-should-be-calculate-on-gross-weight-diamond-weight-at-the-time-of-billing-in-jewelry-trade)
- Diamond/Stone = Yes on an item turns on stone and diamond details in the bill's item description window. [MARG KB] — [enable stone detail](https://care.margcompusoft.com/margerp/jewellery/1541/1/how-to-enable-or-disable-diamonds-and-stone-detail-for-a-particular-item-in-jewellery-setup-of-marg-software)
- Bill formats can print net weight, stone weight and diamond weight. Net weight uses the format variable "Jewellers Weight Net (GOLD+SLIVER)". [MARG KB] — [net wt on invoice](https://care.margcompusoft.com/margerp/jewellery/46896/1/how-to-print-net-weight-of-item-on-invoice-format-in-jewelry-trade); [stone wt](https://care.margcompusoft.com/margerp/jewellery/46901/1/how-to-print-stone-weight-of-item-in-bill-format-of-jewellery-trade-in-marg-software); [diamond wt](https://care.margcompusoft.com/margerp/jewellery/46897/6/How-to-print-Diamond-weight)
- Gross weight from amount: in Sale > Bill, on the item description window, enter Feed rate, then press **F3 on Gross weight** and enter an amount. Marg calculates the gross weight. [MARG KB] — [gross from amount](https://care.margcompusoft.com/margerp/jewellery/49053/1/how-to-calculate-gross-weight-on-the-basis-of-amount-in-jewellery-setup-of-marg-software)
- There is a "pure weight opening" per item and ledger-wise metal opening balances. This means Marg tracks fine (pure) metal as a stock or ledger quantity. [MARG KB] — [delete pure wt opening](https://care.margcompusoft.com/margerp/jewellery/148755/1/how-to-delete-pure-weight-opening-of-all-items-in-jewelry-setup); [ledger metal opening](https://care.margcompusoft.com/margerp/jewellery/49311/1/how-to-feed-ledger-wise-opening-balance-of-metal-in-jewellery-setup-of-marg-software)
- Metal-to-metal entries, metal adjustment in receipt vouchers, and metal ledgers (karigar issue and receipt) exist. [MARG KB] — [metal-to-metal](https://care.margcompusoft.com/margerp/jewellery/1857/1/how-to-pass-metal-to-metal-entry-in-jewellery-setup-in-marg-erp-software); [metal in receipt](https://care.margcompusoft.com/margerp/jewellery/161406/1/how-to-adjust-metal-at-the-time-of-creating-receipt-voucher-in-marg-software); [issue to karigar](https://care.margcompusoft.com/margerp/jewellery/1539/1/how-to-issue-metal-to-karigar-in-jewellery-setup-of-marg-software)

### Inferences
- Marg's "Pure weight" is the industry "fine weight" = net wt × purity (touch %), for example 10 g × 91.6% = 9.16 g fine. The formula is not printed in any Marg article read. [INFERRED]
- The F3 amount-to-gross feature most likely works as gross = amount ÷ (rate + per-gram charges). The formula is unconfirmed. [INFERRED]

### Gaps
- No explicit "less weight" field name found beyond diamond/stone. It is not confirmed whether wastage is entered in grams and added to the weight.

## Purity / karat, metal masters, item groups

### Takeaway
Purity is a field on the item. Items belong to groups such as Gold and Silver and carry a Type (Ornament, Finish or Raw for Gold and Silver). Exact purity master values (916/750/925) are not shown in any Marg source.

### Cited Findings
- Item fields: Group (e.g. Silver), Type, Purity. [MARG KB] — [create item](https://care.margcompusoft.com/margerp/jewellery/179320/1/how-to-create-new-item-in-jewellery-setup-of-marg-software)
- Purity-wise billing (18K, 22K) with automated calculations. [3RD PARTY] — [Techjockey](https://www.techjockey.com/detail/marg-jewellery-software)
- Marg's blog says it tracks purity such as 9K, 14K, 18K and 24K (search snippet). [MARG BLOG] — [Marg blog](https://margcompusoft.com/m/jewellery-billing-management-2026-complete-guide-to-boost-profits/)
- A separate KB article covers "Artificial Ornaments" items. [MARG KB] — [artificial items](https://care.margcompusoft.com/margerp/jewellery/154996/6/How-to-create-product-of)

### Inferences
- The standard Indian purity set is 24K (999/995), 22K (916), 18K (750), 14K (585) and silver 925/999. Marg likely stores purity as a % or fineness on each item, so 22K and 18K items would be separate items or groups. [INFERRED]

### Gaps
- No Marg screen found for a separate purity or karat master or a metal master.

## Making charges, wastage, stone/other charges, discount

### Takeaway
Confirmed: making as a % of (rate × weight) on a gross, net or pure basis. Group-wise making on quantity (per piece). Separate polish charges, which work as Marg's equivalent of wastage or value addition. "Extra Goods" lines for stones and hallmark charges. A discount/scheme flag on each item.

### Cited Findings
- Making % example: 2000 × 6 × 2% = 240 on gross weight. [MARG KB] — [making on gross](https://care.margcompusoft.com/margerp/jewellery/169290/6/How-to-calculate-Making-Charges)
- Making on net weight has its own article. [MARG KB] — [making on net](https://care.margcompusoft.com/margerp/jewellery/424/1/how-to-calculate-making-charges-on-net-weight-in-jewellery-setup-of-marg-erp-software)
- Group-wise making on **quantity** (i.e. per piece) is set at Masters > Rate & Discount Master > Gold Rates & Makings > Making Charges/Polish > General. [MARG KB] — [group-wise making on qty](https://care.margcompusoft.com/margerp/jewellery/573/1/how-to-set-group-wise-making-charges-on-quantity-in-marg-erp-software)
- Item master has a Making + "Charge On" unit, Polish + On (Pure/Net), and Extra Goods (Name, Weight, Pcs/Set). [MARG KB] — [create item](https://care.margcompusoft.com/margerp/jewellery/179320/1/how-to-create-new-item-in-jewellery-setup-of-marg-software)
- Reports: item-wise making and polish charges by sale bill, and "Metal Profit Report of Polish". [MARG KB] — [making/polish report](https://care.margcompusoft.com/margerp/jewellery/35852/1/how-to-view-item-wise-making-and-polish-charges-sale-bill-wise-report-in-jewelry); [metal profit of polish](https://care.margcompusoft.com/margerp/jewellery/2045/1/how-to-view-metal-profit-report-of-polish-in-jewellery-setup-of-marg-erp-software)
- Karigar wastage and labour are tracked. [3RD PARTY] — [Techjockey](https://www.techjockey.com/detail/marg-jewellery-software)
- Different rates per customer, metal or stone, which can be updated with one key while billing. [3RD PARTY] — [SoftwareSuggest](https://www.softwaresuggest.com/marg-jewellery)

### Inferences
- In North Indian practice, "polish" means wastage/touch loss charged as a % of weight. Marg's polish on Pure/Net weight is probably its wastage mechanism, and the "Metal Profit of Polish" report fits that reading. [INFERRED]
- Fixed per-piece making is probably the "quantity" basis. A separate making discount field was not found. The item-level Discount flag controls whether discounts or schemes apply. [INFERRED]

### Gaps
- Wastage in grams versus %, and a discount on making only, are not confirmed.

## Metal rate board / daily rate entry

### Takeaway
Daily gold and silver rates are entered at Masters > Rate & Discount Master > Gold Rates & Makings > Today's Gold Rates, with a history by date. Items set to Rate = "Current" use this rate. The rate can be printed, and a "Bhav" (rate-fixing) entry can be made inside a sale bill.

### Cited Findings
- Path: Masters > Rate & Discount Master > Gold Rates & Makings > Today's Gold Rates. The screen also shows gold and silver rates by date. [MARG KB] — [feed today rate](https://care.margcompusoft.com/margerp/jewellery/417/1/how-to-feed-today-gold-or-silver-rate-in-jewellery-setup-of-marg-erp-software)
- A user-rights error can appear: "You are not authorised" when feeding today's rate. Rate entry is permission-controlled. [MARG KB] — [not authorised](https://care.margcompusoft.com/margerp/jewellery/148284/1/if-at-the-time-of-feeding-today-s-rate-software-displays-you-are-not-authorised)
- Print today's gold sale rate. [MARG KB] — [print rate](https://care.margcompusoft.com/margerp/jewellery/166860/1/how-to-print-today-gold-sale-rate-in-marg-software)
- Bhav entry in a sale bill: press `*` on a blank line and choose "Bhav Metal- Rs." [MARG KB] — [bhav in sale bill](https://care.margcompusoft.com/margerp/jewellery/2053/1/how-to-create-bhav-entry-while-creating-a-sale-bill-in-jewellery-setup-of-marg-erp-software)
- The sale item window has a "Feed rate" field, so the rate can be overridden per line. [MARG KB] — [gross from amount](https://care.margcompusoft.com/margerp/jewellery/49053/1/how-to-calculate-gross-weight-on-the-basis-of-amount-in-jewellery-setup-of-marg-software)
- Live metal rate syncing. [3RD PARTY] — [Techjockey](https://www.techjockey.com/detail/marg-jewellery-software)

### Gaps
- Not confirmed whether the rate is entered per purity (22K and 18K separately) or once for 24K and derived by purity. The unit (per gram or per 10 g) and separate buy and sell rates are also unknown.

## Hallmarking / HUID

### Takeaway
HUID is not a native, dedicated field. Marg reuses a batch text field ("Detail 1 / Manufacturer") that the user renames to HUID in Control Room. HUID is entered per item line in the purchase bill, can be filtered in Filtered Stock, and is printed on the invoice through the MFR format variable. Hallmark charges go on the sale bill as an Extra Goods line.

### Cited Findings
- Setup: Control Room > "Ask Text field for detail 1 (eg Design/Manufacturer/Mobile ID)" = Y; "Ask field in batch window" = Y; rename "Name of Manufacturer field" to **HUID**. [MARG KB] — [HUID process](https://care.margcompusoft.com/margerp/jewellery/171339/1/what-is-the-process-of-huid-hallmark-unique-identification-number-in-jewellery-setup-of-marg-software)
- Purchase: Transactions > Purchase > Bill > item > enter HUID > Description window (Sets/Pcs, Rate, Gross weight). [MARG KB] — [same](https://care.margcompusoft.com/margerp/jewellery/171339/1/what-is-the-process-of-huid-hallmark-unique-identification-number-in-jewellery-setup-of-marg-software)
- Sale: hallmark **charges** are entered in the Extra Goods field. Stock: Stocks > Filtered Stock > More Options > HUID (F3). Invoice: Self Format > Invoice Format-GUI > Item > insert the **MFR** variable. "HUID and hallmark charges will print on invoice." [MARG KB] — [same](https://care.margcompusoft.com/margerp/jewellery/171339/1/what-is-the-process-of-huid-hallmark-unique-identification-number-in-jewellery-setup-of-marg-software)
- Hallmark tracking from purchase to final sale. [3RD PARTY] — [Techjockey](https://www.techjockey.com/detail/marg-jewellery-software)

### Inferences
- Because HUID sits in the batch/reference window, the sale side probably picks it up automatically when the tag or reference is selected. The KB does not show this. [INFERRED]

### Gaps
- No validation of the 6-character alphanumeric HUID format found. The KB example "22K916" is not a real HUID format. HUID on tag labels is not confirmed.

## GST (3% jewellery, 5% job work, HSN 7113)

### Takeaway
Marg handles HSN per item, with a separate Job HSN/SAC for karigar job work, and offers GST, e-invoice and e-way bills. No Marg source read states the 3% or 5% rates or HSN 7113 on screen. Those are Indian tax rules, not Marg-confirmed behaviour.

### Cited Findings
- Item has HSN/SAC, Tax Status, and a separate **Job HSN/SAC** for karigar job work. [MARG KB] — [create item](https://care.margcompusoft.com/margerp/jewellery/179320/1/how-to-create-new-item-in-jewellery-setup-of-marg-software)
- GST bills, e-invoice, e-way bill, TCS/TDS. [3RD PARTY] — [Techjockey](https://www.techjockey.com/detail/marg-jewellery-software)
- Marg blog (search snippet): if metal price and making charges are not separated, the whole value is charged GST at 3%. [MARG BLOG] — [Marg blog](https://margcompusoft.com/m/jewellery-billing-management-2026-complete-guide-to-boost-profits/). The page could not be fetched (TLS error), so this is quoted from the search snippet only.

### Inferences
- [INFERRED / general law] Jewellery (HSN 7113) carries 3% GST on the full value including making when sold as a composite supply. Job work on goods owned by another person (SAC 9988) carries 5%. Bills usually show CGST 1.5% + SGST 1.5%, or IGST 3%. Marg's "Job HSN" field fits the 5% job-work case.

### Gaps
- Bill layout showing the tax split, and whether Marg can tax making separately on a retail bill, are not found.

## Sale bill layout, sale return, estimates, payment modes, schemes/advance, old gold

### Takeaway
Sale bill: Transactions > Sale > Bill, then party, then item, which opens the item description window (feed rate, gross weight, stone details, Extra Goods). The `*` key on a blank line opens special entries: Return Mode (Purchase, for old gold received against the bill) and Bhav Metal-Rs. The KB also covers kitty/committee schemes, girvi (mortgage), approvals and orders with advance. Estimates and sale return screens are not documented in the sources read.

### Cited Findings
- Old gold against a sale: press `*` on a blank line > Return Mode = **Purchase** > Purchase Mode > Description window (old gold details) > Ctrl+W. Old gold details can print on the bill format. [MARG KB] — [old gold in billing](https://care.margcompusoft.com/margerp/jewellery/158234/1/how-to-receive-old-gold-at-the-time-of-billing-in-jewellery-trade-of-marg-software); [print old gold](https://care.margcompusoft.com/margerp/jewellery/2029/1/how-to-print-old-gold-details-on-bill-format-in-jewellery-setup-of-marg-erp-software)
- "###" items (Freight, Cash discount) can be created for bill-level adjustments. [MARG KB] — [### item](https://care.margcompusoft.com/margerp/jewellery/181616/1/how-to-create-item-freight-cash-discount-in-jewellery-setup-of-marg-software)
- Kitty / Committee / Chit fund: enable it, keep a group list, make EMI entries, and see a member ledger. [MARG KB] — [enable kitty](https://care.margcompusoft.com/margerp/jewellery/51400/1/how-to-enable-or-disable-kitty-committee-chitfund-in-jewellery-setup-of-marg-software); [kitty EMI](https://care.margcompusoft.com/margerp/jewellery/2815/1/How-to-create-modify-delete-kitty-emi)
- Girvi/mortgage setup and customer, stock and daily-cash girvi reports. [MARG KB] — [girvi setup](https://care.margcompusoft.com/margerp/jewellery/2850/6/How-to-do-girvi--); [girvi reports](https://care.margcompusoft.com/margerp/jewellery/3281/1/How-to-see-Customer-Stock-Daily-Cash)
- Customer orders with advances, repairs, approvals, loyalty points, quotations, dynamic QR or payment-link payments, touchscreen POS with images, and WhatsApp invoices. [3RD PARTY] — [Techjockey](https://www.techjockey.com/detail/marg-jewellery-software)
- Editions: Basic ₹8,100, Silver ₹12,600 (adds barcode/label, godowns, orders/challans), Gold ₹25,200 multi-user (adds touch POS, bill audit, multi-firm) per SoftwareSuggest. Techjockey lists ₹10,300, ₹13,900 and ₹26,000, so the sources conflict. [3RD PARTY] — [SoftwareSuggest](https://www.softwaresuggest.com/marg-jewellery); [Techjockey](https://www.techjockey.com/detail/marg-jewellery-software)

### Inferences
- The `*` menu seems to be Marg's general way to mix return, exchange and rate-fixing lines into one sale bill. Sale return is probably another Return Mode option in the same menu. [INFERRED]
- Kitty/scheme maturity is probably adjusted against a bill through receipt or ledger adjustment. Not confirmed. [INFERRED]

### Gaps
- No Marg source found for estimate/quotation screen fields, the sale return screen, the payment-mode split on the bill (cash, card, UPI), or scheme/advance adjustment inside the sale bill. Marg's tutorial video titles were not searched because of the tool budget.
