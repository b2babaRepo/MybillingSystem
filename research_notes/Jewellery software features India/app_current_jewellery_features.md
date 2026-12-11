# Apna Kaarobar (Grocery Khata codebase): current jewellery-shop features

Method: read-only code review of the repository (no web). Paths are relative to `C:/Users/Ravi Mishra/source/repos/Grocery_app`. Backend = `backend/src/GroceryKhata.Api`, frontend = `frontend/src`. Jewellery code was added in three migrations on 2026-11-20 (`Persistence/Migrations/20261120092811_Jewellery.cs`, `20261120094815_JewelleryBook.cs`, `20261120101634_JewelleryWorkshop.cs`). Backend jewellery code is about 2,060 lines in 4 files; frontend about 1,660 lines.

## What jewellery features exist, and how complete is each area?

### Takeaway
The app has a fairly complete single-shop sarafa module: daily rates, tagged stock with stones, a weight-based 3% GST bill with old-gold exchange, PAN, cash-limit and PMLA checks, orders and repairs, savings schemes, girvi loans, approval memos, karigar fine-metal accounts, tray counts, a serial weighing-scale reader, barcode tag printing, three reports, and today's rates shown on the customer shop page. The main gaps are RFID, a formal URD purchase voucher, TCS, e-invoice, girvi auction and reminders, online listing of tagged pieces, multi-branch, and silver HUID.

### Cited Findings

**Shop type and wiring**
- `ShopType.Jewellery` is described as a "Jewellery shop (sarafa)" that sells gold and silver by weight at the day's rate, with tagged pieces and old gold taken in — [Shops/Shop.cs:180-181](backend/src/GroceryKhata.Api/Shops/Shop.cs)
- Four endpoint groups are mapped: `MapJewellery`, `MapJewelleryBook`, `MapJewelleryWorkshop`, `MapJewelleryReports` — [Program.cs:236-239](backend/src/GroceryKhata.Api/Program.cs)
- The frontend `/jewellery` route appears only when the shop's trades include jewellery. Tabs are rates, bill, stock, orders, schemes, girvi, trays and reports. Tag printing is at `/jewellery/tags/{ids}` — [App.tsx:64-65, 291, 309, 570-573](frontend/src/App.tsx); [screens/JewelleryScreen.tsx:15-52](frontend/src/screens/JewelleryScreen.tsx)

**Daily metal rates**
- `MetalRate` stores metal (gold or silver), purity in thousandths, `SellPerGram` (before GST) and an optional `BuyPerGram` for old metal. If no buy rate is set, the sell rate is used — [Ledger/Jewellery.cs:16-33](backend/src/GroceryKhata.Api/Ledger/Jewellery.cs)
- Allowed purities: gold 999/995/916/750/585 (shown as 24K/24K/22K/18K/14K) and silver 999/925. Unset purities are worked out from the 999 rate (22K = 24K × 0.916) and flagged `Derived` — [Ledger/Jewellery.cs:240-263, 186](backend/src/GroceryKhata.Api/Ledger/Jewellery.cs)
- Only the owner can set the day's rates (403 for staff). Endpoints are `GET/POST /rates`, and the response holds "Current" plus "Today" history — [Ledger/Jewellery.cs:317-318, 368](backend/src/GroceryKhata.Api/Ledger/Jewellery.cs)
- Not found: automatic rate feeds (IBJA/MCX), separate rates per branch, and platinum.

**Tagged stock (JewelleryPiece)**
- Fields: TagNo (auto-numbered), Name, Category, Metal, Purity, Gross, Stone weight, Net (gross − stone, worked out), WastagePercent, MakingType, MakingValue, StoneValue, HallmarkCharge, Huid, FixedPrice, Tray, Sold/SoldBillId. Endpoints: `GET/POST/PUT/DELETE /pieces`. Search matches name, HUID or category — [Ledger/Jewellery.cs:36-79, 191-198, 319-322, 426](backend/src/GroceryKhata.Api/Ledger/Jewellery.cs)
- Making types: `per_gram`, `percent` (of metal value), `per_piece` — [Ledger/Jewellery.cs:244, 278-283](backend/src/GroceryKhata.Api/Ledger/Jewellery.cs)
- Validation: wastage 0–50%. Hallmark charge up to ₹10,000. HUID must match `^[A-Z0-9]{6}$` and be unique across pieces ("HUID X is already on another piece"). Tray name up to 30 characters. Only the owner can remove a piece — [Ledger/Jewellery.cs:311, 443-447, 472-475, 492-493, 505](backend/src/GroceryKhata.Api/Ledger/Jewellery.cs)
- Stones (`PieceStone`): Kind, LabGrown, Count, Carat, Shape, Colour, Clarity, CertLab, CertNo, RatePerCarat, Value. A test confirms that stones set the stone weight and that lab-grown stones are named on the bill — [Ledger/JewelleryWorkshop.cs:95-123, 180-181](backend/src/GroceryKhata.Api/Ledger/JewelleryWorkshop.cs); [tests/JewelleryWorkshopTests.cs](backend/tests/GroceryKhata.Api.Tests/JewelleryWorkshopTests.cs)
- A tagged piece can be sold only once (test `A_tagged_piece_sells_once_and_old_gold_pays_part_of_the_bill`) — [tests/JewelleryTests.cs](backend/tests/GroceryKhata.Api.Tests/JewelleryTests.cs)

**Tag / label printing (barcode)**
- Prints dumbbell (barbell) thermal tags in 55×13, 60×15 or 50×12 mm. Each tag shows item, weights and purity, but not the price ("the price moves with the day's rate"). The tag number is printed as a Code128 barcode that the bill scans — [screens/JewelleryTagsScreen.tsx:7-30, 55-68](frontend/src/screens/JewelleryTagsScreen.tsx)
- No QR code with HUID, and no RFID, found in the jewellery files (grep for rfid/qr: no matches).

**Billing (quote + bill)**
- Line maths: metal value = net × rate. Wastage = net × wastage% × rate. Making is per gram, % of metal value, or per piece. Taxable = metal + wastage + making + stone value + hallmark. GST is 3% of taxable. A fixed-price piece is charged its price plus hallmark. The total is rounded to the nearest rupee — [Ledger/Jewellery.cs:265-306](backend/src/GroceryKhata.Api/Ledger/Jewellery.cs)
- A bill can mix tagged pieces with typed (untagged) lines, and any line can override wastage, making or rate. `POST /quote` previews the bill and lists problems without blocking; `POST /bills` saves it — [Ledger/Jewellery.cs:200-202, 323-324, 517-562](backend/src/GroceryKhata.Api/Ledger/Jewellery.cs)
- The bill is saved as an ordinary GST bill at 3% with HSN 7113, one line per piece (described as "Name · J-tag · 22K · net g"). The full weight breakdown is saved separately in `JewelleryBillLine`. Payment modes are cash, UPI and card only — [Ledger/Jewellery.cs:651-703](backend/src/GroceryKhata.Api/Ledger/Jewellery.cs)
- The printed bill shows the jewellery breakdown through `JewelleryBreakdown` on PrintScreen — [screens/PrintScreen.tsx:1, 465](frontend/src/screens/PrintScreen.tsx); [components/JewelleryBreakdown.tsx](frontend/src/components/JewelleryBreakdown.tsx)
- Tests include a 22K chain worked out "like the shop does it", an 18K diamond ring with old gold, and silver payal at 3% GST on the whole value — [tests/JewelleryTests.cs](backend/tests/GroceryKhata.Api.Tests/JewelleryTests.cs)

**Old metal exchange**
- `OldMetalPurchase`: Gross, Reading (test %), Fine = gross × reading, RatePerGram (the pure 999 buy rate, or sell rate if no buy rate), DeductionPercent and Value. Value = fine × rate − deduction%. Validation: reading 1–100%, deduction 0–30%, weight up to 10 kg — [Ledger/Jewellery.cs:158-184, 295-302, 567-579](backend/src/GroceryKhata.Api/Ledger/Jewellery.cs)
- Old metal pays part of the bill. It is booked as a "Purchase" kharcha entry (kept out of profit) in the same payment mode so the cash book nets out. If the old metal is worth more than the bill, the request is rejected when money is also entered ("the shop pays the customer the difference") — [Ledger/Jewellery.cs:651-653, 673-694](backend/src/GroceryKhata.Api/Ledger/Jewellery.cs)
- Old metal can only be taken in on a bill: no standalone old-gold purchase or URD purchase voucher exists (`OldMetalPurchase.BillId` is nullable, but no endpoint creates one without a bill).

**Compliance rules found in code**
- PAN or "FORM 60" is required when the bill total is ≥ ₹2,00,000 (`PanFrom = 200_000`). PAN format is checked ("Enter a PAN like ABCDE1234F, or FORM 60") — [Ledger/Jewellery.cs:89, 235-238, 666-668](backend/src/GroceryKhata.Api/Ledger/Jewellery.cs)
- s.269ST: cash from one customer in a day must stay below ₹2 lakh. Cash already taken from that customer today on jewellery bills counts. The bill is rejected with "take at most ₹X in cash today; the rest by UPI or card" — [Ledger/Jewellery.cs:235-240, 607-614, 669-671](backend/src/GroceryKhata.Api/Ledger/Jewellery.cs)
- HUID warning (not a block): gold of 2 g or more with no fixed price and no HUID is flagged ("pieces under 2 g and kundan/polki are exempt") — [Ledger/Jewellery.cs:566](backend/src/GroceryKhata.Api/Ledger/Jewellery.cs)
- PMLA warning: if this customer's cash on jewellery bills this financial year (cancelled bills excluded) plus this bill reaches ₹10 lakh, a warning shows without the figure, because staff make bills too — [Ledger/Jewellery.cs:627-638](backend/src/GroceryKhata.Api/Ledger/Jewellery.cs); [Ledger/JewelleryReports.cs:24-26](backend/src/GroceryKhata.Api/Ledger/JewelleryReports.cs)
- Kerala e-way bill warning for a bill of ₹10 lakh or more (Rule 138F). Kerala is detected from the state name or a GSTIN starting with 32 — [Ledger/Jewellery.cs:617-622](backend/src/GroceryKhata.Api/Ledger/Jewellery.cs); [Ledger/JewelleryReports.cs:31-35](backend/src/GroceryKhata.Api/Ledger/JewelleryReports.cs)
- SFT (Rule 114E) limit of ₹2 lakh cash is used in the cash report — [Ledger/JewelleryReports.cs:27-28](backend/src/GroceryKhata.Api/Ledger/JewelleryReports.cs)
- Karigar job work: metal issued must come back within a year (GST s.143). `DueBack` is set one year ahead and overdue issues are flagged first-in first-out. An unregistered karigar's labour gets 5% reverse-charge GST worked out — [Ledger/JewelleryWorkshop.cs:15-40, 83-85, 226-249, 345](backend/src/GroceryKhata.Api/Ledger/JewelleryWorkshop.cs)
- Repair is billed at 18% GST as a service, SAC 998729 — [Ledger/JewelleryBook.cs:520-535](backend/src/GroceryKhata.Api/Ledger/JewelleryBook.cs)
- Not found: TCS (s.206C(1F)), e-invoice/IRN, a hallmarking-centre (BIS) workflow, or a silver HUID check (the HUID warning applies only to gold).

**Orders and repairs**
- `JewelleryOrder` has Kind (`order` or `repair`), customer, description, metal/purity, Weight (order: approximate weight wanted; repair: weight taken in), WeightOut, FixedRate (the rate locked at booking; null means the rate on delivery), Charge, DueOn, Status (booked/ready/delivered/cancelled), Advance and BillId. Orders past the due date are flagged late — [Ledger/JewelleryBook.cs:132-172, 457-470](backend/src/GroceryKhata.Api/Ledger/JewelleryBook.cs)
- Advances are khata payments, so the final bill uses them up. Customer advances are also applied in the jewellery quote (`KhataAdvance`). Delivering a repair creates an 18% bill — [Ledger/JewelleryBook.cs:487-535](backend/src/GroceryKhata.Api/Ledger/JewelleryBook.cs); [Ledger/Jewellery.cs:615-616](backend/src/GroceryKhata.Api/Ledger/Jewellery.cs)
- An order is billed through the normal jewellery bill: "Orders are billed on the jewellery bill". There is no karigar assignment on an order, and no design photo field on `JewelleryOrder`.

**Savings schemes**
- `SchemePlan` has Name, Months, Instalment amount and Bonus. `SchemeMember` and `SchemeInstalment` record enrolment and payments. Instalments are khata payments, so the money sits as an advance. When all instalments are paid, the bonus is taken off making charges line by line, and the scheme can be redeemed only once — [Ledger/JewelleryBook.cs:84-130, 397-455](backend/src/GroceryKhata.Api/Ledger/JewelleryBook.cs); [Ledger/Jewellery.cs:582-603](backend/src/GroceryKhata.Api/Ledger/Jewellery.cs)
- Not found: gold-weight (grams accumulated) schemes, missed-instalment reminders or penalties, and online or customer-app instalment payment. Schemes are fixed-rupee only.

**Girvi (gold loans)**
- `GirviLoan` has Number, customer, Items, Metal, Gross, Reading, Fine, PledgeValue (from the day's pure buy rate), Principal, RatePerMonth (0–10%), DayWise (by the day on a 30-day month, or every month started counted in full), PledgedOn, DueOn (1–60 months, default 12), Mode (cash/UPI/bank), Kyc (free text such as Aadhaar last 4) and Note. Only the owner can lend — [Ledger/JewelleryBook.cs:16-62, 342-370](backend/src/GroceryKhata.Api/Ledger/JewelleryBook.cs)
- Payments go to interest first, then principal. The loan closes automatically when principal is fully paid, and overpaying is rejected. The view shows interest due, amount to close, and an overdue flag. The loan goes into the cash book — [Ledger/JewelleryBook.cs:239-285, 372-388](backend/src/GroceryKhata.Api/Ledger/JewelleryBook.cs); [Ledger/CashBook.cs:51](backend/src/GroceryKhata.Api/Ledger/CashBook.cs)
- Not found: auction or forfeiture of overdue pledges, a printed pawn ticket specific to girvi (needs verification), a money-lender licence or state Pawnbrokers Act rate caps, compound interest, partial release of items, and reminders.

**On-approval (memo)**
- `ApprovalMemo` and `ApprovalItem` record pieces sent to a customer or party with a DueBack date (`Days`). Gross weight is recorded going out and coming back, and a weight difference is flagged. A piece already on approval cannot be sent again. Billing a piece marks its approval item sold, and the memo closes on its own when everything is back or sold. Memos past the due date are flagged late. Stock lists and reports show "OnApproval" — [Ledger/JewelleryBook.cs:174-206, 540-600](backend/src/GroceryKhata.Api/Ledger/JewelleryBook.cs); [Ledger/Jewellery.cs:432-434, 724-729](backend/src/GroceryKhata.Api/Ledger/Jewellery.cs)

**Karigar and metal accounts**
- `MetalParty` has Kind (karigar or trader), AllowancePercent (wastage allowed, 0–30%, on fine or gross weight), LabourPerGram and GstRegistered. `MetalMove` kinds: issue, receive, rate_cut, labour_paid and opening. Each move records gross, reading, fine, Finished (ornaments go to tagging, not loose metal), Allowance, Labour, CashEffect, BalanceEffect and LooseEffect — [Ledger/JewelleryWorkshop.cs:15-93, 168-179, 320-345](backend/src/GroceryKhata.Api/Ledger/JewelleryWorkshop.cs)
- Each party has a fine-gold and fine-silver balance and labour owed. Rate-cut (settling metal for money) and labour payments go through the cash drawer and are owner-only. A "loose metal" view shows opening + old bought + from parties − to parties = fine — [Ledger/JewelleryWorkshop.cs:204-209, 226-249, 322](backend/src/GroceryKhata.Api/Ledger/JewelleryWorkshop.cs)
- Not found: job-work challan PDFs specific to jewellery (a generic `MachinesAndKarigarChallans` migration exists for workshops), melting or refining lots, and per-order karigar tracking.

**Trays and weighing scales**
- Tray summary: pieces and gross per tray, plus the last count. A tray count (opening or closing) takes scanned tags and an optional counted gross. It reports missing and extra tags and the weight difference, and skips pieces on approval — [Ledger/JewelleryWorkshop.cs:125-150, 451-505](backend/src/GroceryKhata.Api/Ledger/JewelleryWorkshop.cs)
- `WeighingScale` stores Name, ReadsTo (0.001 or 0.01 g), the legal-metrology StampedUntil date (with days left shown) and Baud. The frontend reads the scale through Web Serial (`navigator.serial`, Chrome on desktop) and rounds the reading to the stamped interval. A "Weigh" button sits beside weight boxes — [Ledger/JewelleryWorkshop.cs:152-166, 508-554](backend/src/GroceryKhata.Api/Ledger/JewelleryWorkshop.cs); [lib/scale.ts:41-63](frontend/src/lib/scale.ts); [screens/JewelleryWorkshopPanels.tsx:45-70](frontend/src/screens/JewelleryWorkshopPanels.tsx)

**Reports**
- Stock by karat: pieces, pieces on approval, gross, net, fine, and value at today's rate. Metal totals add loose metal, metal with parties, and metal owed to parties, plus a RatesMissing flag — [Ledger/JewelleryReports.cs:13-15, 48](backend/src/GroceryKhata.Api/Ledger/JewelleryReports.cs)
- Sales by karat for a financial year: pieces, gross, net, fine, taxable and GST, plus old metal bought (value and fine) — [Ledger/JewelleryReports.cs:16-17, 49](backend/src/GroceryKhata.Api/Ledger/JewelleryReports.cs)
- Cash per customer for a financial year, owner-only. It adds up cash on jewellery bills, cash khata payments (scheme instalments, advances, udhaar) and girvi repayments. Bills with no customer are grouped by PAN. It shows PMLA (₹10 lakh) and SFT (₹2 lakh) limits and walk-in cash — [Ledger/JewelleryReports.cs:18-21, 50-51, 100-160](backend/src/GroceryKhata.Api/Ledger/JewelleryReports.cs); [screens/JewelleryReportsPanel.tsx](frontend/src/screens/JewelleryReportsPanel.tsx)
- Not found: a GSTR-1-style HSN summary specific to jewellery (it may come from the generic GST reports), karigar ledger statements as a report, an ageing report for slow-moving tags, and girvi or scheme liability reports.

**Customer-facing**
- The public shop page shows today's 24K, 22K, 18K and silver rates when the shop has set any — [Planner/StoreEndpoints.cs:13, 110-115](backend/src/GroceryKhata.Api/Planner/StoreEndpoints.cs); [components/MetalRates.tsx:4-17](frontend/src/components/MetalRates.tsx); [screens/store/StoreApp.tsx:76, 319](frontend/src/screens/store/StoreApp.tsx); test `The_shop_page_shows_todays_gold_and_silver_rates`
- The store lets jewellery shops browse by chips and filters and opens a full product page. These are generic catalogue products, not the tagged `JewelleryPiece` stock — [screens/store/StoreApp.tsx:74, 261](frontend/src/screens/store/StoreApp.tsx)
- Not found: online listing of tagged pieces with live weight-based prices, a WhatsApp catalogue specific to jewellery (a generic shop WhatsApp feature exists: migrations `ShopWhatsApp`, `ShopWhatsAppMessages`), customers viewing their scheme or girvi balance in the customer app, and rate alerts.

**Demo / marketing**
- A seeding script for a jewellery demo shop exists, plus a marketing video script — [deploy/demo/seed-jewellery.mjs](deploy/demo/seed-jewellery.mjs); [marketing/video/jewellery/make-video.sh](marketing/video/jewellery/make-video.sh)

### Inferences
- The jewellery bill reuses the core `CreateBillAsync`. The CGST/SGST vs IGST split of the 3% is therefore most likely done by the generic bill and place-of-supply logic (migration `BillPlaceOfSupply`), not by jewellery code. I did not verify this.
- The rules (PAN, 269ST, PMLA, HUID, s.143, RCM) show deliberate compliance design. Most are warnings in the quote; only PAN and 269ST cash block saving the bill.
- Everything is per shop (`ITenantOwned` with ShopId). I found no branch or stock-transfer concept, so multi-branch is effectively missing.

### Gaps (missing or partial — none of these found in code)
- RFID tagging and RFID stock audit. Tray counting relies on barcode tag scans.
- A URD (unregistered dealer) purchase voucher, or buying old gold outside a bill. Partial: old metal can be bought only as part of a sale.
- TCS collection, e-invoice/IRN, and e-way bill generation. Kerala gets a warning only.
- Girvi auction, forfeiture or notice, licence or rate-cap handling, and girvi reminders.
- Scheme reminders, weight-based schemes, and online instalment payment.
- A WhatsApp catalogue of tagged pieces, and online listing of tagged stock.
- Multi-branch operation and stock transfer.
- Silver hallmark/HUID enforcement, and platinum.
- Live rate feeds (IBJA/MCX).
- Making-charge discount approval workflow, and a separate certificate or valuation printout. Not checked in depth.
- Whether the frontend bill screen uses the scale "Weigh" button and barcode scan directly. Only the definition in WorkshopPanels was confirmed.
