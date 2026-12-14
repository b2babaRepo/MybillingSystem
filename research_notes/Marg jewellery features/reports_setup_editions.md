# Marg ERP 9+ Jewellery: reports, company setup, editions and pricing

Labels: [Marg] = Marg-owned source (care.margcompusoft.com, Marg price list, Marg app listings). [3rd-party] = review/listing sites, resellers. [Inferred] = reasoning, no source.
Source limits: margcompusoft.com main site and blog failed with a TLS certificate error; Capterra returned 403. The Marg Care Jewellery section has 157 articles; ~25 titles listed and ~8 read in full.

## Company setup

Takeaway: No Marg source shows the "create company, choose Jewellery" screen in ERP 9+. Confirmed: the help site calls it the "Jewellery Setup" / "Jewellery Trade" of Marg. Jewellery behaviour comes from the Item Master (Type, Rate mode, Purity, Ref. Wise Stock) and the Control Room (Masters > Marg Setups > Control Room). Groups (Gold, Silver, Diamond) are made first in Group Master.

Cited findings:
- Help articles say "Jewellery Setup of Marg Software" [Marg] https://care.margcompusoft.com/margerp/jewellery
- Group Master: Masters > Inventory Master > Group Master, used for gold, diamond, silver [Marg] https://care.margcompusoft.com/margerp/jewellery/3134/6/How-to-create-Group-Master
- Item Master: Masters > Inventory Master > Item Master (F2 new, Ctrl+W save) [Marg] https://care.margcompusoft.com/margerp/jewellery/179320/1/how-to-create-new-item-in-jewellery-setup-of-marg-software . Fields: Group, Code, Product, Barcode, HSN/SAC; Tax Status (Taxable / Tax Paid / Exempted); Unit (e.g. Set); Diamond/Stone Y/N; Type (Ornament-Gold, Ornament-Silver, Finish-Gold, Finish-Silver, Raw-Gold, Raw-Silver); Rate (Current Rate or Fix Rate); Margin %, Rate Of; Making (amount and unit charged on); Polish (amount, unit, Pure or Net); Extra Goods (name, weight g, pcs/set); Normal/Prohibited, Hide; Purity as % (e.g. 100%); Ref. Wise Stock (Yes / W/O / No Stock); Discount and scheme flags; Job HSN/SAC for karigar job work; Photo.
- No metal, gross wt, net wt or HUID fields on the item. Gross weight is entered per bill line in the "Description" window [Marg] (same article; HUID article below).
- HUID has no field of its own: reuses "Manufacturer / detail 1". Steps: Control Room, search "Mobile", set "Ask Text field for detail 1" = Y and "Ask field in batch window" = Y, rename "Name of Manufacturer field" to HUID. Article gives HSN 998348 at 18% for HUID (hallmark) items. To print HUID on bill: Masters > Marg Setups > Self Format > Invoice Format-GUI, add the MFR variable [Marg] https://care.margcompusoft.com/margerp/jewellery/171339/1/what-is-the-process-of-huid-hallmark-unique-identification-number-in-jewellery-setup-of-marg-software
- Other setup topics: opening stock, deleting opening gross weight of all items, removing negative stock, making on net weight, photo per barcode, diamond/stone rates per party, printing old gold details and item descriptions on the bill, printing today's gold rate [Marg] https://care.margcompusoft.com/margerp/jewellery/179036/1/how-to-set-party-wise-diamond-and-stone-rate-in-jewellery-setup-of-marg-software
- Creating a company needs user rights company create/modify = Y [Marg] https://care.margcompusoft.com/margerp/company-administration-/50025/1/At-the-time-of-create
- Marg Books (different product) has a business type and GST registration type (Registered / Composition / Unregistered) at company creation [Marg, other product]
- Business types for the jewellery software: Retail Store, Wholesale, Chain Store, Showroom [3rd-party] https://m.indiamart.com/impcat/jewellery-software.html

Inferences: ERP 9+ is one product with trade setups; jewellery is not a separate install. Likely master order: company, Control Room (HUID, bill format), groups, items, ledgers, opening stock with gross weight. No dedicated setting for weight decimals or fine weight found. Marg bolts jewellery onto a generic retail ERP (HUID in a renamed manufacturer field, purity as a %).

Gaps: exact company-creation screen; weight decimals; YouTube titles not retrieved.

## Reports

Takeaway: confirmed jewellery reports are mostly general Marg reports: Filtered Stock (filter by HUID, reference, barcode), Ref. Stock (tag-wise), Stock & Sales Analysis, stock export to Excel with barcode and photo, Karigar Pendings. No dedicated fine-metal ledger, URD register or ageing report found.

Cited findings:
- Tag-wise stock: Stocks > Ref. Stock. Closing stock by reference or barcode: Stocks > Filtered Stock [Marg] https://care.margcompusoft.com/margerp/jewellery/77574/1/how-to-view-reference-wise-stock-report-in-jewellery-setup-of-marg-software ; https://care.margcompusoft.com/margerp/jewellery/175319/6/How-to-view-Stock-Report
- HUID-wise stock: Stocks > Filtered Stock (Stock as on, Selected Group, Stock Status Whole/Available/Random), then More Options > HUID (F3) [Marg] (HUID article)
- Stock & Sales Analysis: Reports > Inventory Report > Stock & Sales Analysis; From/To dates, Format 1/2/3/Self, from opening or closing balance, Store, Ignore Sales of Rate; output View/Print/GUI/GUI Print/Excel [Marg] https://care.margcompusoft.com/margerp/jewellery/181414/1/how-to-view-stock-and-sale-analysis-report-in-jewellery-setup-of-marg-software
- View diamond weight [Marg] https://care.margcompusoft.com/margerp/jewellery/169333/6/How-to-view-Diamond-weight
- Stock export to Excel with barcode and photo [Marg] https://care.margcompusoft.com/margerp/jewellery/2037/1/how-to-export-stock-report-with-barcode-and-photo-in-excel-format-in-jewellery-trade-of-marg-software
- Karigar Pendings: Transactions > Issue > Melter > Pendings (columns only in images) [Marg] https://care.margcompusoft.com/margerp/jewellery/418/1/how-to-view-karigar-pendings-report-in-jewellery-setup-of-marg-erp-software
- Karigar/metal transactions: issue metal to karigar, receive back, metal-to-metal entry, one-to-many conversion, Bhav (rate) entry inside a sale bill [Marg] (articles 1539, 1540, 1857, 1675, 2053)
- Old gold at billing: * on a blank line, Return Mode = Purchase, Description window, Ctrl+W. No old gold / URD register named [Marg] https://care.margcompusoft.com/margerp/jewellery/158234/1/how-to-receive-old-gold-at-the-time-of-billing-in-jewellery-trade-of-marg-software
- Approval, girvi (own item and customer masters), kitty (ledgers and groups) exist [Marg] (articles 1859, 2802, 2805)
- Listings claim GST billing, e-invoice, e-way bill, TCS/TDS, internal audit, MIS reports [3rd-party] https://www.softwaresuggest.com/marg-jewellery ; https://www.techjockey.com/detail/marg-jewellery-software
- Blog snippet claims tracking by gross wt, net wt and purity (9K/14K/18K/24K); page not opened [unverified]

Inferences: day book, cash book, sale/purchase registers, GSTR-1/3B are core Marg reports (not checked for jewellery). Karigar metal balance is likely via Pendings, not a fine ledger. Old gold register is likely a filtered purchase report.

Gaps: fine-weight ledger, URD register, scheme maturity, approval-pending, profit on sale, ageing stock not found.

## Mobile, e-commerce, WhatsApp

- WhatsApp bills via Marg Wallet (SMS/Email/WhatsApp service), paid credits [Marg] https://care.margcompusoft.com/margerp/sale/185893/1/how-to-whatsapp-bill-of-customer-in-marg-erp-software
- eOwner app (daily ops, collections, outstanding), eRetail (retailer ordering), Marg Khata (ledger with reminders) — not jewellery-specific [Marg app listings]
- Listings claim e-commerce, loyalty, schemes, repairs, multi-store, Android/iOS [3rd-party]
- Inferred: no jeweller customer/catalogue app found.

## Editions and prices

| Edition | Marg price list | Users | Reseller price |
|---|---|---|---|
| Basic | ₹10,300 | not stated | ₹7,200–8,991 |
| Silver | ₹13,900 | 1 full + 1 view | ₹12,600 |
| Gold | ₹26,000 | unlimited | ₹25,200 |

Plus 18% GST; extra user ₹3,000 [Marg price list via eChai] https://echai.ventures/startingup/r/marg-erp-pricing--t5-su-tools-money-r013 . SoftwareSuggest: Basic ₹8,100 single user; Silver ₹12,600 adds multi-store, PO, PDC, barcode/label printing; Gold ₹25,200 multi-user adds SMS/email, touch POS, data lock, multi-firm [3rd-party]. Techjockey from ₹13,500 perpetual [3rd-party]. Renewal/AMC amounts not confirmed.

## Complaints

- SoftwareSuggest 4.7/5 (16 reviews); some features "unnecessary or less useful" [3rd-party]
- Capterra ERP 9+ 3.2 (54 reviews), support 2.9/5: unanswered emails, no help after sale (snippets) [3rd-party]
- GetApp: slow support after purchase [3rd-party]; G2: complicated, integration complex, support 7.3 vs Tally 8.5 [3rd-party]
- Inferred pain points: HUID needs a Control Room workaround and custom format; dense F-key desktop screens; paid WhatsApp; stone rates need per-party setup.
