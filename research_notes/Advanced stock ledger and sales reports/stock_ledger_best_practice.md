# Advanced stock ledger and purchase-to-receipt tracking for small Indian shops and traders (as of Nov 2026)

Reading notes for the report writer:
- "Cited Findings" are taken from the linked pages. Most pages were read through a search/fetch summariser, so exact statutory wording and Tally menu paths should be treated as close paraphrase, not verbatim.
- "Inferences" are my design conclusions for a billing-app maker. They are not sourced facts.
- Trade vocabulary (nag, katta, bori, bardana, kanta parchi, bilty) is widely used but poorly documented online. Where I could not find a source, the point is in Gaps.

## 1. What does a proper stock ledger / stock register record per movement?

### Takeaway
The legal minimum (GST Rule 56) is a per-commodity running account: opening balance, receipts, supplies, goods lost/stolen/destroyed/written off/gifted/free samples, and closing balance. The Indian reference implementation (Tally) achieves this with a small set of distinct voucher types, each of which moves stock in a defined way, rather than with one free-form "adjust stock" box.

### Cited Findings
- Rule 56 requires every registered person, other than a composition taxpayer (section 10), to keep stock accounts for goods received and supplied, showing opening balance, receipt, supply, goods lost, stolen, destroyed, written off or disposed of by way of gift or free samples, and balance of stock including raw materials, finished goods, scrap and wastage. — [GSTZen, CGST Rule 56](https://gstzen.in/a/maintenance-of-accounts-by-registered-persons-cgst-rule-56.html); [TaxGuru, Sec 35-36 / Rules 56-58](https://taxguru.in/goods-and-service-tax/accounts-records-maintained-gst-sec-35-36-rules-56-58-cgst-act.html)
- One commentary expresses the stock account as a formula: opening balance + receipts - supplies - goods lost, stolen, destroyed, written off, or disposed of as gifts or samples. — [TaxGuru](https://taxguru.in/goods-and-service-tax/accounts-records-maintained-gst-sec-35-36-rules-56-58-cgst-act.html)
- The CBIC rules page says the stock account is kept "of stock in respect of each commodity received and supplied", i.e. item-wise. — [CBIC, Accounts and Records rules](https://cbic-gst.gov.in/accnt-record-rules.html)
- The same rules require names and complete addresses of suppliers and of recipients, and the addresses of premises where goods are stored, including goods stored during transit. — [CBIC, Accounts and Records rules](https://cbic-gst.gov.in/accnt-record-rules.html)
- Tally's Stock Journal has a Source (Consumption) side that reduces stock in the source godown and a Destination (Production) side that adds it to the destination godown; fields are item, godown, quantity, rate, amount (amount auto-calculated). Tally states these transfers "affect only your inventory and do not affect your books of accounts." — [TallyPrime help, Stock Journal / inventory entry](https://help.tallysolutions.com/inventory-entry-tally/)
- For shortage, damage or spillage during a transfer, Tally's guidance is to enter the quantity actually received on the Destination side; the difference is recorded automatically. Example given: 1,000 units sent, 15 damaged, enter 985 at destination. — [TallyPrime help](https://help.tallysolutions.com/inventory-entry-tally/)
- Stock Journal can also carry transport cost (additional cost) and wastage/shortage for inter-godown moves. — [TallyPrime help, inventory vouchers](https://help.tallysolutions.com/inventory-vouchers-tallyprime/)
- A separate Physical Stock voucher is used to reconcile a physical count against book stock when discrepancies are found. — [TallyPrime help, inventory vouchers](https://help.tallysolutions.com/inventory-vouchers-tallyprime/)
- A Receipt Note (GRN) whose tracking number is marked "Not Applicable" affects only inventory values and not the accounts. — [Tally help, Receipt Note Voucher (GRN)](https://help.tallysolutions.com/docs/te9rel66/Voucher_Entry/Inventory_Vouchers/Receipt_Note_Voucher_GRN.htm)
- Tally's navigation lists the inventory voucher family as receipt note, delivery note, rejection in, rejection out, stock journal, physical stock, material in/out (names only seen in navigation; behaviour of rejection and material vouchers was not read). — [TallyPrime help](https://help.tallysolutions.com/inventory-entry-tally/)

### Inferences
- Suggested movement types and their effect on quantity (design proposal, built from the Rule 56 categories plus Tally's voucher family):

| Movement | Qty effect | Affects accounts? | Must capture beyond the common fields |
|---|---|---|---|
| Opening balance | In | Opening value only | As-on date, rate, godown, batch |
| Purchase order placed | None (on-order only) | No | Supplier, ordered qty, agreed rate, due date |
| Goods received note (GRN) | In | No, until billed | PO ref, supplier challan no., vehicle/bilty no., nag, gross/tare/net, received by |
| Purchase bill | In (if no GRN) or value-only (if GRN exists) | Yes | Supplier invoice no. and date, GRN ref, billed qty, rate, tax |
| Sale | Out | Yes | Bill no., customer, nag and weight |
| Sales return | In | Yes | Original bill ref, condition (resaleable / damaged) |
| Purchase return | Out | Yes | Original purchase ref, debit note no., reason |
| Godown transfer | Out at source, In at destination | No | From, to, sent qty, received qty, transit loss |
| Damage / wastage / expiry / theft / free sample / gift | Out | Write-off value | Reason code (use the Rule 56 list), approver, photo |
| Physical-count adjustment | In or Out | Value of difference | Counted qty, book qty, counter, approver |
| Repack / loose-from-bag conversion | Out of one item/unit, In to another | No | Source and output qty, process loss |

- Common fields for every ledger row: date and time, voucher type, voucher number, party, godown, batch/lot, qty in, qty out, alternate-unit qty in/out (bags), rate, value, running balance in both units, running value, entered-by user, reason/narration, link to source document.
- The Rule 56 loss categories (lost, stolen, destroyed, written off, gift, free sample) should be offered as the fixed reason list for non-sale outward movements, so the register is audit-ready without rework.
- A ledger row should never be editable in place. A correction should be a reversing row plus a new row, so the running balance history stays explainable (ties to the Rule 56 edit-log duty in section 5).

### Gaps
- I did not read Tally's pages for Rejection In, Rejection Out, Material In/Out or the Physical Stock voucher in detail, so their exact field lists are not sourced here.
- No ICAI or government-prescribed column format for a trader's stock register was found. The column list above is a design proposal, not a mandated format.

## 2. Order placed vs received vs billed: PO, GRN, pending/short/excess, three-way match, goods in transit

### Takeaway
Tally links the receipt (GRN) and the purchase bill through a shared tracking number, lets either document come first, and reports the two gaps separately: "goods received but bills not received" and "bills received but goods not received". That two-sided pending view, with per-item balance quantity, is the practical small-business form of three-way matching.

### Cited Findings
- A tracking number links a Receipt Note to the later purchase bill. It is assigned on the Receipt Note and selected on the purchase voucher, or the other way round; neither document has to come first. — [Tally help, Receipt Note Voucher (GRN)](https://help.tallysolutions.com/docs/te9rel66/Voucher_Entry/Inventory_Vouchers/Receipt_Note_Voucher_GRN.htm)
- The feature is optional and switched on with "Use tracking numbers (enables delivery and receipt notes)"; the Purchase Bills Pending report only appears when it is on. — [Tally.ERP 9 help, Purchase Bills Pending](https://help.tallysolutions.com/article/Tally.ERP9/Reports/Display_Inventory_Reports/Purchase_Bills_Pending.htm)
- "Goods Received but Bills not Received" lists receipts whose bills are not yet accounted, with party-wise detail, total pending amount and, in detailed view, the balance quantity of each stock item. — [TallyPrime help, Pending Bills](https://help.tallysolutions.com/pending-bills-tally/)
- A purchase voucher whose tracking number has no matching Receipt Note shows under "Bills Recd. but Goods not Recd." — [Tally.ERP 9 help, Purchase Bills Pending](https://help.tallysolutions.com/article/Tally.ERP9/Reports/Display_Inventory_Reports/Purchase_Bills_Pending.htm)
- A Receipt Note closes when fully billed; if partly billed, the remainder stays in Purchase Bills Pending. — [Tally.ERP 9 help, Purchase Bills Pending](https://help.tallysolutions.com/article/Tally.ERP9/Reports/Display_Inventory_Reports/Purchase_Bills_Pending.htm)
- Tally's Reorder Status report nets pending purchase orders and pending sales orders against stock to show net availability, shortfall and "order to be placed". — [TallyPrime help, Reorder status and reorder quantity](https://help.tallysolutions.com/reorder-stock-items-reorder-status-and-reorder-quantity/)
- BUSY's mandi edition has a "Stock Not Delivered Report", showing that sold-but-not-yet-lifted stock is tracked as its own state in the grain trade. — [BUSY for Mandi](https://busy.in/mandi/)
- GST rules require records of goods "stored during transit" and transporters must keep records of goods transported, delivered and stored in transit. — [CBIC, Accounts and Records rules](https://cbic-gst.gov.in/accnt-record-rules.html)

### Inferences
- Four quantities should be kept per purchase line: ordered, received (GRN), billed, and accepted/returned. From these: pending to receive = ordered - received; short = positive pending when the PO is closed; excess = received - ordered; unbilled receipt = received - billed; billed-not-received (goods in transit) = billed - received.
- Small shops often get the bill and the goods together. The app should let one screen create GRN and bill at once, and only expose the separate steps when quantities or dates differ.
- "Bill received, goods not received" is the natural goods-in-transit bucket. It should be shown as a separate stock state (not saleable, but owned/payable) with the bilty/LR number and transporter.
- A three-way match screen should flag, per line: qty difference (PO vs GRN vs bill), rate difference (PO vs bill), and weight difference (supplier's billed weight vs own weighed weight), with a tolerance setting so trivial differences auto-pass.
- Short receipts need an explicit close action: "wait for balance", "close short" or "raise debit note". Otherwise pending lists grow stale.

### Gaps
- I found no India-specific small-trader source describing three-way match practice or typical tolerance percentages. The match rules above are a design proposal.
- Purchase order outstanding reports in current TallyPrime were only confirmed from an older Tally.ERP 9 tutorial; the search summary could not confirm the TallyPrime path.
- Zoho, Marg and Busy purchase-order/GRN documentation was not read.

## 3. Packaging and weight: bags AND weight together

### Takeaway
The standard Indian solution is two quantities on every line, a base unit (kg/quintal) and an alternate unit (bag), with the conversion editable per transaction because real bags do not weigh exactly the nominal amount. Mandi-specific software adds bardana (bag/crate) tracking as its own ledger and separate bill charges for weighing and handling.

### Cited Findings
- Tally distinguishes simple units (one unit), compound units (fixed conversion, e.g. 1 kg = 1000 g) and alternate units (conversion that can vary). Its own example for alternate units is rice sold in nominal 50 kg bags that sometimes weigh 49 or 49.5 kg; because the conversion is not constant, alternate units are recommended. — [TallyPrime help, Manage stock items](https://help.tallysolutions.com/manage-stock-item-tally/)
- Setup: enable "Use Alternate Units", choose a base unit and an alternate unit on the stock item, and enter the conversion. A new conversion can be entered in the quantity field during voucher entry. — [TallyPrime help, Manage stock items](https://help.tallysolutions.com/manage-stock-item-tally/); [Tally help, Using alternate units in invoice](https://help.tallysolutions.com/docs/te9rel65/Creating_Masters/Inventory_Info/Using_Alternate_Units_in_Invoice.htm)
- Compound units can be chained (milligram < gram < kilogram < quintal < tonne). Units allow up to four decimal places and values beyond that are rounded. — [TallyPrime help, Units of measurement](https://help.tallysolutions.com/units-of-measurement/)
- Tally's help states that once an alternate unit is set on an item it cannot be altered, and compound units can only be altered if no transactions use them. — [TallyPrime help, Units of measurement](https://help.tallysolutions.com/units-of-measurement/)
- BUSY's mandi edition lists "Loose Quantity Handling (bags, weight, crates)", "Bardana / Crate Management", a "Bardana / Crates Management Report", "Lot-wise Item Tracking", an "Adhatiya Stock Statement", and "Advanced Bill Sundry Setup (Jhadai, Tulai, Safai, etc.)". — [BUSY for Mandi](https://busy.in/mandi/)
- Marg ERP's Krishi Mandi setup has a "Default Net/Weight/Bardana" option with a "Weight+Bag" choice, and a separate setting to activate bardana; Marg describes bardana as the sacks or bags used for storing and transporting agricultural produce. — [Marg, Weight+Bag in Krishi Mandi setup](https://care.margcompusoft.com/margerp/mandii/46122/1/how-to-active-weight-bag-in-krishi-mandi-setup); [Marg, activate Bardana](https://care.margcompusoft.com/margerp/mandii/46121/1/How-to-active-Bardana-in)
- Miracle's mandi software offers a "Purchase Weight Sheet Entry" for recording weights at purchase. — [Miracle Accounting Software for Mandi](https://demo1.rkitsoftware.com/mandi)
- A Madhya Pradesh e-mandi tender document specifies automatic weight capture from scales with an audit trail for all weight transactions. — [MP mandi tender corrigendum](https://docs.infralens.in/nit/2026_MPSAM_505628_1/corrigendum_1_WMEMandi.pdf)
- Net weight = gross weight - tare weight, and grain software commonly auto-calculates it. — [Agvance help](https://helpcenter.agvance.net/home/pdfexport/id/6388e4936972a645335a17e1) (US grain software; formula is universal)
- A Punjab market committee bye-law defines tare as the exact weight of the gunny bag or packing material used (as reported in a court document surfaced by search; not read in full). — [Indian Kanoon](https://future.indiankanoon.org/doc/1609712/)
- An Indian tax case describes a trader's "Bardana Account" tracking bag counts and values, where unaccounted discarded bags were disallowed as a loss. — [Tax Management India case law](https://www.taxmanagementindia.com/visitor/Detail_Case_Laws.asp?ID=57227) (search summary only; verify before quoting)
- "Bilty" is the common trade name for the consignment note / lorry receipt (LR); it carries consignor and consignee details, vehicle number, bilty number and date, goods details and freight terms. — [Fleetx blog, What is Bilty](https://blog.fleetx.io/what-is-bilty-a-simple-explanation-for-transporters-shippers/)
- For railway receipts, the receipt is prima facie evidence of weight and number of packages; a "said to contain" endorsement means the carrier did not verify contents or package count, and the burden of proving weight or package count then lies on the consignor/consignee. — [Indian Kanoon](https://future.indiankanoon.org/doc/1838265/) (railway law; road LR position not confirmed)
- Legal Metrology (Packaged Commodities) Rules define net quantity as the quantity of the commodity in the package excluding the packaging or wrapper. — [Legal Metrology (Packaged Commodities) Rules 2011, consolidated](https://www.khaitanco.com/sites/default/files/2026-03/Legal%20Metrology%20%28Packaged%20Commodities%29%20Rules%202011.pdf)
- Sources conflict on the bulk-pack exemption: older text exempts packages above 25 kg (cement and fertiliser up to 50 kg excepted), while later text refers to cement, fertiliser and agricultural farm produce sold in bags above 50 kg. — [Acuity Law FAQ](https://acuitylaw.co.in/faqs/legal-metrology-and-packaged-commodities/); [iPleaders](https://blog.ipleaders.in/legal-metrology-rules/)

### Inferences
- Data model: every stock line stores (a) package count ("nag"), (b) package type (bag/bori/katta/carton/tin/piece), (c) nominal weight per package, (d) actual net weight, and optionally (e) gross and tare. Stock balance is kept in BOTH units independently, not derived one from the other, because the conversion varies per lot. Tally's "49 or 49.5 kg" example is exactly this.
- Pricing basis must be selectable per item and per bill line: rate per kg, per quintal (100 kg), or per bag. Value should always compute from the unit the rate is quoted in.
- Average weight per bag (net weight / nag) should be shown on GRN and compared with nominal; a variance beyond a set tolerance should prompt the user and be logged as weight shortage against that supplier/lot.
- Weight loss should be a first-class movement: "weight shortage" reduces kg without reducing bag count (moisture/drying/handling), while "bag short" reduces both. Rule 56 already expects scrap and wastage in the stock account.
- Loose vs packed: opening a bag to sell loose should be a conversion movement (1 bag out of packed stock, N kg into loose stock), with any difference booked as process loss. This mirrors Tally's stock journal source/destination pattern.
- Bardana ledger: treat empty bags as their own stock item with party-wise balances (bags received with goods, bags returned, bags charged, bags issued with sales). The tax case above suggests unexplained bag write-offs get challenged, so the count needs to reconcile.
- Bill sundries (weighing, loading/unloading, cleaning, bag charge) should be configurable add/deduct lines on purchase and sale bills, as BUSY does.
- Documents: sale bill, delivery challan and GRN should all print nag and weight side by side, plus bilty/LR number, vehicle number and weighbridge slip number, so a three-way check (supplier bill vs bilty vs own weighment) is possible.
- Because Tally forbids changing an alternate unit after it is set, the app should warn clearly at item creation and, ideally, allow unit change only through a controlled "re-base" that preserves history.

### Gaps
- No reliable source found defining "nag", "katta" vs "bori" sizes, or regional bag-weight conventions. These are trade usage and vary by commodity and region.
- No source found for typical moisture/handling loss percentages by commodity, or for accepted trade tolerances on per-bag weight.
- No source found for a standard road LR/bilty layout showing "number of packages / actual weight / charged weight / said to contain" columns. The legal findings above are for railway receipts.
- Weighbridge (dharam kanta) slip contents and its evidentiary role in trader disputes were not sourced.
- Marg's page only showed how to switch on "Weight+Bag"; what it calculates was not documented in the portion read.
- The current Legal Metrology treatment of a 50 kg bag, and the maximum permissible error table, were not confirmed. Check the gazette text.
- Hardware, building-material and clothing-specific packaging (bundles, running metres, pieces per box, cement bags, steel by weight vs piece) was not researched separately; the dual-unit model is assumed to carry over.

## 4. Valuation, batch/lot, expiry, godown, stock audit, shrinkage control and accountability

### Takeaway
Tally defaults to average cost and allows a different valuation method per item; batches, expiry and godowns are optional per-item switches. Accountability in Tally comes from distinct vouchers (physical stock, stock journal) rather than from approval workflows, which leaves room for a small-shop app to do better on "who changed what".

### Cited Findings
- Average Cost is TallyPrime's default costing method (total cost / total quantity; Tally's example 82,000 / 500 = 164). — [TallyPrime help, Stock valuation methods](https://help.tallysolutions.com/stock-valuation-methods-tallyprime/)
- Other methods offered: At Zero Cost, FIFO, FIFO Perpetual, Last Purchase Cost, LIFO Annual, LIFO Perpetual, Standard Cost, Monthly Average Cost. A different method can be applied per stock item. — [TallyPrime help, Stock valuation methods](https://help.tallysolutions.com/stock-valuation-methods-tallyprime/)
- FIFO assumes items purchased first are sold first; Last Purchase Cost values all remaining stock at the latest purchase rate (Tally example 530 x 130 = 68,900). — [TallyPrime help, Stock valuation methods](https://help.tallysolutions.com/stock-valuation-methods-tallyprime/)
- Batches and expiry are enabled company-wide and then per item (Maintain Batches, Track date of manufacturing, Use expiry dates). Batch number and expiry are entered at purchase in the item allocation screen; the batch is picked at sale. — [Tally business guide, godown and batch tracking](https://tallysolutions.com/business-guides/tallyprime-inventory-management-godown-batch-tracking/)
- Tally does not pop up expiry alerts on its own; users check Batch Summary and Ageing Analysis reports. — [Tally business guide](https://tallysolutions.com/business-guides/tallyprime-inventory-management-godown-batch-tracking/)
- A godown can be any physical location: warehouse, shop floor, rack or cold storage. Reports include Godown Summary. Tally can warn on negative stock balance. — [Tally business guide](https://tallysolutions.com/business-guides/tallyprime-inventory-management-godown-batch-tracking/)
- Reorder Status shows items below reorder level with shortfall and suggested order quantity; when shortfall exceeds the minimum order quantity, the shortfall is shown as the order to be placed. — [TallyPrime help, Reorder status](https://help.tallysolutions.com/reorder-stock-items-reorder-status-and-reorder-quantity/)
- BUSY's mandi edition offers "Lot-wise Item Tracking" and "Price / Stock Warnings at Billing". — [BUSY for Mandi](https://busy.in/mandi/)
- GST rules: entries must not be erased, effaced or overwritten; incorrect entries are scored out under attestation, and for electronic records a log of every entry edited or deleted must be maintained. — [CBIC, Accounts and Records rules](https://cbic-gst.gov.in/accnt-record-rules.html)
- Godown/warehouse operators must store goods so they can be identified item-wise and owner-wise and must allow physical verification on demand. — [CBIC, Accounts and Records rules](https://cbic-gst.gov.in/accnt-record-rules.html)

### Inferences
- Default to weighted average cost (it is what Tally users expect) and offer FIFO where lots are tracked. Last purchase cost is useful as a display figure for pricing decisions, not as the book value.
- For grain and commodity traders, "lot" is the natural batch: one arrival (supplier + date + vehicle) with its own bag count, weight, rate and quality note. Lot-wise profit and lot-wise shortage follow directly.
- Expiry alerts are a gap in Tally that a mobile app can fill with push reminders.
- Stock audit flow suggestion: freeze or snapshot book stock, count by godown (bags and weight both), show variance in qty and value, require a reason and an approver above a threshold, then post one adjustment voucher. Keep the count sheet attached.
- Shrinkage control suggestions: per-user permission for adjustment/write-off, owner approval above a value limit, mandatory reason code, photo attachment, daily "non-sale stock reductions" digest to the owner, and a shrinkage report by item, godown, user and reason.
- Negative stock should be blocked or at least warned and flagged for review, since back-dated entries are a common way balances are massaged.

### Gaps
- No Indian-source benchmark for acceptable shrinkage percentages in kirana or wholesale grain was found.
- ICAI guidance on physical verification of inventory and AS 2 / Ind AS 2 valuation rules (cost or net realisable value, permitted cost formulas) were not fetched. Note that Tally offers LIFO, but whether LIFO is acceptable under Indian accounting standards was not checked here.
- Approval workflow and audit-trail features in Busy, Marg and Zoho were not researched. Tally's "Edit Log" feature was not researched either.

## 5. Legal and record-keeping duties in India for stock records

### Takeaway
GST Rule 56 is the clearest obligation: item-wise stock accounts with loss categories, kept at each place of business, with no silent overwrites and an edit/delete log for electronic records. Composition dealers are excluded from the stock-account sub-rule. Under income tax, absence of a day-to-day stock register is a recurring ground for rejecting books, though tribunals have held it is not sufficient on its own.

### Cited Findings
- Stock accounts under Rule 56(2) apply to every registered person other than one paying tax under section 10 (composition). — [GSTZen, CGST Rule 56](https://gstzen.in/a/maintenance-of-accounts-by-registered-persons-cgst-rule-56.html)
- Books must be kept at the principal place of business and at every related place of business, including electronic data on devices. — [CBIC, Accounts and Records rules](https://cbic-gst.gov.in/accnt-record-rules.html)
- No entry may be erased, effaced or overwritten; a log of every entry edited or deleted must be maintained for electronic records. — [CBIC, Accounts and Records rules](https://cbic-gst.gov.in/accnt-record-rules.html)
- Records found at unregistered premises are presumed to belong to the registered person unless proved otherwise. — [CBIC, Accounts and Records rules](https://cbic-gst.gov.in/accnt-record-rules.html)
- Agents must keep, per principal, particulars of authorisation, goods received and supplied on the principal's behalf, and tax paid (relevant to commission agents / arhatiyas). — [CBIC, Accounts and Records rules](https://cbic-gst.gov.in/accnt-record-rules.html)
- Electronic records need proper backup so they can be restored in reasonable time, and must be produced on demand in hard copy or electronically readable format. — [CBIC, Accounts and Records rules](https://cbic-gst.gov.in/accnt-record-rules.html)
- One commentary states records must be retained for at least 72 months. — [TaxGuru](https://taxguru.in/goods-and-service-tax/accounts-records-maintained-gst-sec-35-36-rules-56-58-cgst-act.html)
- Section 17(5)(h) ITC reversal: commentary on Madras High Court rulings (ARS Steels) says normal process loss is outside the clause, while goods actually lost, stolen, destroyed or written off trigger reversal; an accounting write-down of value alone is said not to. — [Masters India](https://www.mastersindia.co/blog/gst-normal-production-loss-itc/); [TaxGuru](https://taxguru.in/goods-and-service-tax/denial-itc-case-normal-manufacturing-loss-gst.html)
- Treatment of time-expired goods under 17(5)(h) is described as inconsistent and needing clarification. — [Taxmann](https://www.taxmann.com/post/blog/analysis-itc-reversal-for-time-expired-goods-under-the-cgst-act)
- Income tax: Mumbai ITAT held that non-maintenance of stock details alone is not a valid ground to reject books under section 145(3) where books are otherwise complete; but rejection was upheld in another case where no day-to-day stock register or quantitative details of purchases and sales were kept. — [TaxGuru, Mumbai ITAT](https://taxguru.in/income-tax/mumbai-itat-books-cannot-rejected-solely-non-maintenance-qualitative-stock-records.html); [TaxGuru, Section 145 rejection](https://taxguru.in/income-tax/section-145-rejection-books-account.html)
- Tax audit Form 3CD clause 35 asks for quantitative details; an ITAT order treated an auditor's omission there as inadvertent once the assessee supplied the quantitative details. — [ITAT order](https://itat.gov.in/public/files/upload/1767851693-5xPcjK-1-TO.pdf)
- BUSY's mandi edition includes a "Market Fee Register", indicating mandi traders keep a market-fee record alongside stock. — [BUSY for Mandi](https://busy.in/mandi/)

### Inferences
- An app that can print (a) an item-wise stock register with the Rule 56 columns, (b) a loss/write-off register by reason, and (c) an edit/delete log, covers the visible GST stock-record duty for a regular taxpayer.
- Write-offs for theft, damage, expiry, free samples and gifts should be tagged so the accountant can compute ITC reversal. Weight loss from drying is a grey area (the "normal loss" rulings concern manufacturing), so the app should record it separately and leave the tax call to the accountant.
- A quantitative summary per item (opening, purchases, sales, shortage, closing) in both bags and weight matches what clause 35 of the tax audit form asks for, and is an easy export.
- Composition dealers are outside the Rule 56 stock-account sub-rule, so the detailed ledger is a business-control feature for them, not a compliance one.

### Gaps
- Sub-rule numbering: the CBIC page read appears to number the stock sub-rule differently from the commentaries (which cite 56(2)). Verify against the current notified CGST Rules before quoting sub-rule numbers.
- The 72-month retention figure comes from one commentary; I did not confirm it against section 36 text.
- APMC / mandi statutory registers (state-specific forms for arrivals, sales, market fee) were not found in a citable form. State rules vary and were not researched.
- Income-tax Rule 6F and section 44AA book-keeping requirements were not fetched; I found no source stating that small traders are specifically required to keep a stock register under the Income-tax Act.
- Position under the new Income-tax Act (effective 2026) on section and form numbers was not checked; section 145, 44AB and Form 3CD clause references above are from the 1961 Act case law.
- Essential Commodities Act stock-limit / stock-declaration orders (e.g. for wheat or pulses), which can require traders to declare stock, were not researched.

## 6. How Tally Prime handles these (reference standard)

### Takeaway
Tally covers nearly all of this with switchable features: alternate units for bag+weight, godowns for location, batches for lot and expiry, stock journal for transfer and wastage, physical stock voucher for count differences, tracking numbers for GRN-to-bill matching, and reorder levels netted against pending orders. Its weak spots for small traders are desktop-style complexity, no proactive expiry alerts, units that cannot be changed later, and no native bardana or gross/tare handling.

### Cited Findings
- Alternate units: base unit plus alternate unit per item with a conversion that can be overridden at voucher entry; recommended by Tally specifically for the variable-weight bag case. — [TallyPrime help, Manage stock items](https://help.tallysolutions.com/manage-stock-item-tally/)
- Units: simple and compound, up to four decimals; alternate unit cannot be altered once set. — [TallyPrime help, Units of measurement](https://help.tallysolutions.com/units-of-measurement/)
- Godowns: any physical location; inter-godown transfer via Stock Journal (Alt+F7), optionally with a voucher class for repeated transfers; godown addresses can print on the voucher. — [Tally business guide](https://tallysolutions.com/business-guides/tallyprime-inventory-management-godown-batch-tracking/); [TallyPrime help, Stock Journal](https://help.tallysolutions.com/stock-journal/)
- Batches / expiry: per-item switches, batch chosen at sale, reports Batch Summary and Ageing Analysis, no automatic alerts. — [Tally business guide](https://tallysolutions.com/business-guides/tallyprime-inventory-management-godown-batch-tracking/)
- Stock journal: handles transfer, additional cost and wastage/shortage; inventory-only effect. — [TallyPrime help](https://help.tallysolutions.com/inventory-entry-tally/)
- Physical stock voucher: reconciles count against books. — [TallyPrime help, inventory vouchers](https://help.tallysolutions.com/inventory-vouchers-tallyprime/)
- Tracking numbers: link receipt note and purchase bill in either order; pending reports for both directions; partial billing leaves a balance. — [Tally help, Receipt Note Voucher (GRN)](https://help.tallysolutions.com/docs/te9rel66/Voucher_Entry/Inventory_Vouchers/Receipt_Note_Voucher_GRN.htm); [TallyPrime help, Pending Bills](https://help.tallysolutions.com/pending-bills-tally/)
- Reorder: reorder level and minimum order quantity per item; Reorder Status report considers pending purchase and sales orders. — [TallyPrime help, Reorder status](https://help.tallysolutions.com/reorder-stock-items-reorder-status-and-reorder-quantity/)
- Valuation: nine methods, average cost default, selectable per item. — [TallyPrime help, Stock valuation methods](https://help.tallysolutions.com/stock-valuation-methods-tallyprime/)

### Inferences
- Mapping for feature naming, so Tally-literate users and accountants recognise things: Receipt Note = GRN; Rejection Out = purchase return of goods; Rejection In = sales return of goods; Stock Journal = transfer / repack / wastage; Physical Stock = count adjustment; Tracking Number = GRN-bill link; Alternate Unit = bag alongside kg.
- Places to beat Tally for a small shop: one-screen GRN+bill, gross/tare/net entry with auto net, bardana ledger, per-bag average weight check, expiry and reorder push alerts, photo of bilty/weighbridge slip on the GRN, approval and owner alerts for adjustments, and both-unit running balances on the item ledger.
- Tally export (if offered) should emit alternate-unit quantities and godown/batch allocations so the accountant's Tally stock matches the app.

### Gaps
- No Tally source was found describing how alternate-unit stock is shown in stock summary or valued when conversions vary per voucher.
- Tally's order processing (purchase order voucher, order outstanding reports, pre-closure of orders) was not read from a current TallyPrime page.
- Whether TallyPrime has any native gross/tare or bardana handling was not confirmed; none appeared in the pages read, and specialised mandi add-ons (BUSY mandi, Marg Krishi Mandi) exist to fill that space.
