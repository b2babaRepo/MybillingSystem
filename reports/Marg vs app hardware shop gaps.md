# Apna Kaarobar already outruns Marg for hardware

For Indian hardware, sanitary, paint and building-material shops, Apna Kaarobar already matches or beats the documented Marg ERP 9+ on most daily jobs. It has a contractor and dealer price tier, party-wise item rates, an estimate-to-challan-to-invoice chain with site and vehicle on each document, credit limits enforced on the server, painter commission with a payout ledger, shade history, a paint quotation from wall area, company claims and brand schemes. Marg's documented edge is narrower than its reputation. It has a deeper **Rate & Discount Master** (quantity slabs with validity dates, company-wise party discounts), **route and salesman-wise outstanding and collection ageing**, and a recognised desktop brand. Our real gaps are mostly things that neither Marg nor most rivals document, but that these shops need. The top ones are a **Brand/Company field** on the item (the missing piece behind brand repricing, brand dead-stock and brand schemes), **post-dated cheques**, **quantity-slab pricing**, **cut length with offcut stock**, **tint recipes that deduct colourant** (BUSY advertises this), an **influencer (plumber or electrician) tag on each bill**, and **live e-way bill and IRN through a GSP**. GST is not a blocker. Almost everything these shops sell is at **18%** after 22 September 2025. The traps are cement (28% to 18%), building bricks at 12%, hand pumps and stone blocks at 5%, and a false claim going around that PVC pipe dropped to 5%. A caution on evidence: Marg was not tested hands-on for this report. The hands-on comparison file (`reports/Marg vs app hardware hands on.md`) did not exist when this was written, so its findings are pending. Marg claims below come from Marg Care help articles and listings. App claims come from reading the code, not from clicking through its screens.

## Marg's documented strength is the pricing master and route collection

Marg sells a "Hardware and Paint" listing of ERP 9+. The listing advertises multi-discount schemes, item sets, multiple stores, MRP-wise stock, barcodes, purchase orders, smart reorder, e-way bill, job work and a loyalty program. It does not mention units, rate lists, serials, quotations, challans or PDC ([SoftwareSuggest](https://www.softwaresuggest.com/marg-hardware-and-paint)). Underneath is the generic ERP 9+ engine. It sells in **two units with one conversion factor** ([Marg Care](https://care.margcompusoft.com/margerp/inventory/2001/1/How-we-can-enable-multi)) and can ask for a rate per unit at billing ([Marg Care](https://care.margcompusoft.com/margerp/inventory/53275/1/how-to-enable-unit-wise-rate-window-while-billing-in-marg-software)). Marg's "Company" acts as the brand. Many rate and discount masters are keyed to it, including a party-wise company discount ([Marg Care](https://care.margcompusoft.com/margerp/inventory-master/173970/1/How-to-solve-this-issue)) and a company-wise party margin ([Marg Care](https://care.margcompusoft.com/margerp/rate-and-discount-master/185573/1/how-to-set-company-party-wise-margin-in-marg-erp-software)). **Quantity-wise rate and scheme with validity dates** is documented with a menu path ([Marg Care](https://care.margcompusoft.com/margerp/rate-and-discount-master/480/1/How-to-set-Item-wise)). So are party categories ([Marg Care](https://care.margcompusoft.com/margerp/rate-and-discount-master/33709/1/How-to-set-party-categorization)) and date-wise rates ([Marg Care](https://care.margcompusoft.com/margerp/rate-and-discount-master/175361/1/How-to-set-Date-wise)).

The second strength is credit collection for wholesale. ERP 9+ has **route-wise outstanding ageing** ([Marg Care](https://care.margcompusoft.com/margerp/outstandings/184793/1/how-to-view-route-wise-outstanding-ageing-analysis-report-in-marg-erp-software)), salesman-wise sale, collection and outstanding ([Marg Care](https://care.margcompusoft.com/margerp/sale-analysis/40938/1/How-to-see-area-wise)), and tagging bills for collection by route ([Marg Care](https://care.margcompusoft.com/margerp/bill-taging-for-collection/58206/1/How-to-view-route-wise)). The document chain is complete. A quotation loads into a sales order ([Marg Care](https://care.margcompusoft.com/margerp/sale-order/70239/1/How-to-load-quotation-in)), and challans convert to bills singly or in bulk ([Marg Care](https://care.margcompusoft.com/margerp/daily-working/478/1/How-to-convert-multiple-Challan)). Strict credit limits can stop billing ([Marg Care](https://care.margcompusoft.com/margerp/ledger-master/184943/1/how-to-enter-credit-limit-and-set-credit-limit-as-follow-strictly-for-selected-ledger-in-marg-erp-software)). PDC is documented only for Marg Books, not ERP 9+ ([Marg Care](https://care.margcompusoft.com/marg-book/pdc-cheques-cash/171000/9/Process-of-PDC-Receive-in)).

Nothing turned up for Marg on site-wise billing, cut lengths, tinting, painter commission or per-unit serials. "Not found" does not prove Marg lacks a feature. Marg's weak point is support: it scores **3.2/5 on Capterra, with 2.9/5 for support** ([Capterra](https://www.capterra.com/p/151832/Erp-Software-9/)). List prices are reported at Basic ₹10,300, Silver ₹13,900 and Gold ₹26,000 before GST ([itforsme](https://itforsme.in/pricing/marg-erp-india)), against myBillBook from **₹3,490/year** ([myBillBook](https://mybillbook.in/s/billing-software-for-hardware-store/)).

BUSY is the sharper paint rival. Its paint-shop page claims **tint recipes picked at billing that deduct base paint and colourant**, shade-wise stock, pack sizes with part-container sales, dealer and seasonal schemes, and party-wise pricing ([BUSY](https://busy.in/accounting-software/paint-shop/)). It also tracks serials with purchase, sale and installation warranty ([BUSY](https://busy.in/accounting-software/serial-number-warranty-tracking/)). Cloud rivals (Gofrugal, myBillBook, BillClap) pitch repacking, metre-or-piece selling and box-to-piece conversion ([Gofrugal](https://www.gofrugal.com/retail/specialized-retail-pos/hardware-shop-software.html); [BillClap](https://www.billclap.com/billing-software-for-hardware-stores)).

## What these shops actually need, and where the app stands

The shop's daily work runs on contractors. One "GI pipe" is really ten products by size, each with its own price, stock and HSN. The pain points are slow handwritten contractor bills, "already paid" disputes, wrong GST slabs that break contractors' ITC, and typing invoices again into the e-way portal ([Accountune](https://accountune.com/hardware-store-billing-software)). Tile counters bill in square feet, stock in boxes and track lots ([Accountune](https://accountune.com/how-to-start-a-tiles-and-sanitaryware-shop-in-india)). Paint companies run painter tokens that are **redeemed at the dealer at the dealer's discretion** ([Asian Paints T&C](https://www.asianpaints.com/campaign/token-scheme/terms-and-conditions.html)). Pipe brands have dealers pass points to plumbers by QR code or mobile number ([Ashirvad](https://www.ashirvad.com/loyalty/)). Paint dealers clear dues early in the month to earn a cash discount that grows with dealer size ([ICICI Direct](https://www.icicidirect.com/mailimages/IDirect_Paints_DealerCheck_Apr20.pdf)). So the shop needs to record the influencer on each bill, the token cash it paid out, and the cash discount earned from each supplier.

In the table, app paths use B = `backend/src/GroceryKhata.Api` and F = `frontend/src`. "Marg" cells say "documented" only where a Marg Care article exists.

| Feature | Marg ERP 9+ | Our app (file reference) | Shop need | Priority |
|---|---|---|---|---|
| Brand/company on item | Yes. "Company" drives rates and discounts | **Missing.** No Brand field on Product (B/Catalogue/Product.cs). Brand repricing on F/screens/RatesScreen.tsx probably matches on name or category | High. Brand schemes, brand dead-stock and brand price lists all depend on it | **P0** |
| Contractor/dealer price tiers | Party categories with a discount each | `Customer.PriceGroup` plus shop contractor and dealer % (B/Ledger/LedgerEntities.cs:46-53; LedgerService.Bills.cs:30-36) | High | Done |
| Party-wise item rate | Documented | `CustomerItemRate` (B/Ledger/Trades.cs:111-125) | High (wholesale) | Done |
| Quantity-slab rate with validity dates | Documented (Qty wise Rate/Scheme) | **Already built (checked 8 Dec 2026):** dated sale offers include buy-X-get-Y and quantity slabs (SaleOffers.cs). Several slab offers on one item give multi-slab rates: the best one that qualifies wins, tested in both price engines (shared/promotions.cases.json) | Medium-high for wholesale | Done |
| Company-wise party discount | Documented | Missing. It needs the Brand field | Medium (wholesale) | P2 |
| Two units, box and loose, bag | Two units with one factor | `BagSize`, `PurchaseUnit`, `BagPrice` (Product.cs:28-37, 156-159); units include Metre, SqFt, running feet and 100 cu ft (Product.cs:233-244) | High | Done |
| Cut length with offcut stock (coil, pipe) | Not found | Missing. You can sell by the metre, but no remnant or offcut tracking was seen | Medium. Wire and pipe shops | P2 |
| Tile box to sq ft with lot/shade | Not found | SqFt unit exists. Box-to-sqft coverage and lot matching were not seen | Medium. Sanitary and tile shops | P2 |
| Size/amps/coil length as fields | Not found | Missing. Written inside the item name (reports/Hardware paint and water menu.md:87-89) | Medium | P2 |
| Estimate to challan to invoice, per site | Quotation to order to challan to bill. Nothing on sites | Estimates (B/Ledger/Estimates.cs:65-69). Challans with site, vehicle and balance to deliver, many challans into one invoice (Trades.cs:17-44, 83-89, 331-363). `SiteTotal` (Trades.cs:133) | High | Done (app ahead) |
| Returns limited to what went to that site | Not found | Not built (reports/Hardware and paint shop strategy.md:9) | Medium | P2 |
| Credit limit enforcement | Strict mode, sales limit | Server-enforced, staff mode (LedgerEntities.cs:26-32) | High | Done |
| Post-dated cheques | Marg Books only. ERP 9+ not confirmed | Cheques with clear and bounce (B/Ledger/Cheques.cs:26-31). **No PDC register** | High for wholesale and contractors | **P1** |
| Route/salesman outstanding and collection ageing | Documented | `Customer.Route` just added (LedgerEntities.cs:57; migration 20261208060000_CustomerRoute). Routes report (B/Ledger/Reports.cs:215-239). Route-wise ageing and collection-agent flow not seen | High for wholesale | **P1** |
| Painter commission and payouts | Not found (loyalty only) | `Painter`, `PainterPayout`, `Bill.PainterId` (Trades.cs:47-74; LedgerEntities.cs:293). Commission is a % of the whole bill only | High for paint | Done. Per-brand or per-litre rate is P2 |
| Plumber/electrician influencer on bill, token cash ledger | Not found | Painter model is reused by comment only (Trades.cs:58). No influencer-type report or token payout ledger seen | High for sanitary, pipe and electrical | **P1** |
| Tint recipe deducting base and colourant | Not found (BUSY has it) | Tinted-tin line with shade code, shade history (Trades.cs:79-81, 181; F/screens/TradeBill.tsx). **No colourant deduction** | Medium-high for paint dealers with a tinting machine | P1 |
| Paint quotation from wall area | Not found | F/screens/PaintQuote.tsx | Medium | Done (app ahead) |
| Purchase orders, GRN, landed cost | PO and smart reorder | PurchaseOrders.cs:133-140, GoodsReceipts.cs:92-95, landed charges and cost split (B/Ledger/Suppliers.cs:233, 277) | High | Done |
| Company claims, brand scheme receivable | Not found | B/Ledger/CompanyClaims.cs, BrandSchemes.cs:58-60 | High (dealers) | Done |
| Supplier cash discount for early payment | Not found | Not seen | Medium (paint dealers) | P2 |
| Serials and warranty (pumps, motors) | Not documented for ERP 9+ | `TracksSerials`, `WarrantyMonths` (Product.cs:128-135), B/Catalogue/Serials.cs | Medium | Done (not verified hands-on) |
| Godowns, transfers, counts | Multiple stores | B/Catalogue/Godowns.cs:127-135 | High | Done |
| Dead and slow stock | "Dump stock" mention | Ageing, ABC and dead/slow stock (B/Catalogue/StockHealth.cs). **Not by brand** | Medium | Comes with P0 Brand |
| HSN and GST rate on item, bill of supply | Yes | `GstRate`, `HsnCode` (Product.cs:59-62). `Bill.BillOfSupply` for composition dealers (LedgerEntities.cs:312) | High | Done. HSN-rate check is P1 |
| E-way bill and e-invoice | Advertised, live | JSON export only. No IRN or EWB number without a GSP (B/Ledger/EwayBill.cs:15; GstDocuments.cs:11) | High above ₹50,000 consignments | P1 (large) |
| Support | 2.9/5 | — | High | Our positioning |

## GST after 22 September 2025: one rate for most goods, four traps

Notification 9/2025-Central Tax (Rate) took effect on 22 September 2025. The table below follows the West Bengal Commercial Taxes consolidated chart, amended to 31 March 2026 ([WB CT chart](https://comtax.wb.gov.in/GST/GST_PPU/CONSOLIDATED%20GST%20RATE%20CHART%20OF%20GOODS_20260416.pdf)). The CBIC gazette itself was not read. "Earlier rate" is marked unconfirmed wherever no primary source was checked.

| Item | HSN | Rate now | Earlier rate | Conflict flag |
|---|---|---|---|---|
| Cement | 2523 | 18% | 28% ([PIB](https://pib.gov.in/FactsheetDetails.aspx?Id=150297)) | None. About ₹25–35 cheaper per bag |
| TMT bars, rods | 7213–7215 | 18% | 18% (unconfirmed) | — |
| Angles, sections | 7216 | 18% | unconfirmed | — |
| GI/MS pipes | 7306 | 18% | unconfirmed | — |
| PVC/CPVC/HDPE pipes and fittings | 3917 | 18% | 18% (unconfirmed) | **Some media say 5%. Wrong:** the chart lists 3917 at 18% |
| Plastic sanitaryware, cisterns | 3922 | 18% | unconfirmed | — |
| Plastic tanks, builders' ware | 3925 | 18% | unconfirmed | — |
| Ceramic sanitaryware | 6910 | 18% | unconfirmed | — |
| Taps, cocks, valves | 8481 | 18% | unconfirmed | — |
| Paints, varnishes | 3208–3210 | 18% | **Disputed: 28% or 18%** | JK Cement says 28% to 18% ([JK Cement](https://www.jkcement.com/construction-materials-gst-2025-guide/)). Not officially confirmed |
| Putty, wall preparations | 3214 | 18% | Disputed, same as paint | As above |
| Ceramic/vitrified tiles | 6907 | 18% | unconfirmed | JK Cement claims 28% earlier. Bajaj lists roofing and earthen tiles at 5% ([Bajaj](https://bajajfinserv.in/cement-gst-rate)) |
| Building bricks; fly ash bricks/blocks | 6904 10 00; 6815 | **12%** (Notif 14/2025) ([TaxGuru](https://taxguru.in/goods-and-service-tax/igst-rate-bricks-tiles-set-12-percent-wef-22nd-september-2025.html)) | — | **BUSY lists bricks at 5%** ([BUSY](https://busy.in/gst-rates/bricks/)). That conflicts with the notification |
| Other ceramic blocks, filler tiles | 6904 (other) | 18% | unconfirmed | Needs an 8-digit HSN to tell apart from bricks |
| Sand-lime bricks, stone inlay | 68 (entry I/400) | 5% | unconfirmed | — |
| Fly ash | 2621 | 5% | unconfirmed | — |
| Marble/travertine blocks | 2515 11 00, 2515 12 10 | 5% | 12% ([GST Council](https://gstcouncil.gov.in/sites/default/files/2025-09/press_release_press_information_bureau.pdf)) | — |
| Granite blocks | 2516 | 5% | 12% (same) | — |
| Polished stone slabs | 6802 | 18% | unconfirmed | — |
| Wires and cables | 8544 | 18% | 18% ([JK Cement](https://www.jkcement.com/construction-materials-gst-2025-guide/)) | — |
| Switches, sockets, MCBs | 8536 | 18% | unconfirmed | — |
| Power-driven pumps | 8413 | 18% | Believed 12% (unconfirmed) | Possibly a rise. Verify |
| Hand pumps and parts | 8413, 8413 91 | 5% | Believed 12% (unconfirmed) | Same 4-digit HSN as power pumps |
| Hand tools | 8205 | 18% | unconfirmed | — |
| Nails; screws, bolts, nuts | 7317; 7318 | 18% | unconfirmed | — |
| Float; toughened glass | 7005; 7007 | 18% | unconfirmed | — |
| Plywood | 4412 | 18% | unconfirmed | — |

What this means for the product: a 4-digit HSN cannot decide the rate for bricks, pumps or stone, so the item master should take 8 digits and warn when a rate does not match the code. One bill can mix 5%, 12% and 18%, so the HSN summary must split by rate. The composition limit for traders is still **₹1.5 crore** ([ClearTax](https://cleartax.in/s/gst-composition-scheme)), and the app already prints a bill of supply. The e-way bill threshold is **₹50,000** inter-state. Intra-state limits vary, for example ₹1 lakh in Maharashtra and ₹2 lakh in Rajasthan ([ClearTax](https://cleartax.in/s/state-wise-threshold-limits-e-way-bills)). The e-way prompt should therefore use the shop's state.

## Build order: brand first, then money-in, then paint and length

The order follows two rules. Fix the data foundation before the features that sit on it. Then build what affects cash collection before what improves convenience. Sizes are S (days), M (one to two weeks) and L (several weeks or an outside dependency).

1. **Brand/Company field on Product (M).** Add it to the item, the master list, CSV import and filters. Then redo brand % repricing on RatesScreen, add a brand filter to stock-health (dead stock by brand) and link BrandSchemes to it. It unlocks items 7 and 11.
2. **HSN-rate guard and GST table refresh (S).** Take 8-digit HSN. Seed rates from the table above (cement 18%, bricks 12%, hand pumps and stone blocks 5%). Warn on a mismatch. Split the HSN summary by rate on the print.
3. **Post-dated cheque register (M).** Extend Cheques.cs with a due date and a status of held, deposited, cleared or bounced. Add a "deposit today" list on the reminders screen, show PDCs on the party ledger, and mark bills as covered by a PDC.
4. **Route-wise outstanding ageing and collection list (M).** Build on the new `Customer.Route`. Add an ageing report by route and salesman, plus a daily collection list a helper can work through on a phone. This answers Marg's strongest wholesale feature on mobile.
5. **Influencer type on bills (S–M).** Generalise Painter into an influencer with a type (painter, plumber, electrician, mason). Add an influencer-wise sales report and a token or points cash payout entry in the existing payout ledger.
6. **Quantity-slab pricing (M).** Allow several slabs per item or category, with from and to dates, inside SaleOffers. Add buy-X-get-Y, since free quantity on credit notes is already in progress.
7. **Company-wise party discount and supplier cash discount (S each, after item 1).** Add a party discount per brand, and a cash discount earned by days to pay on supplier payments.
8. **Tint recipe with colourant stock (M).** Add a shade formula (base plus colourant ml), deduct colourant stock when a tinted line is billed, and cost the tin. This matches BUSY. Per-brand or per-litre painter commission fits here too.
9. **Structured size, amps and coil-length fields (S–M).** Move them out of item names so menu chips and filters stop parsing names.
10. **Cut length with offcut stock, and tile box-sqft-lot (L).** Track coil and pipe remnants as stock. Add box-to-sqft coverage on tiles and lot/shade matching at billing.
11. **Site-limited returns (S).** Check a return against what the challans actually sent to that site.
12. **Live e-way bill and IRN through a GSP (L).** This needs a commercial GSP contract and credentials. Keep the JSON export until then.

## Conclusion

The comparison changes what "catching up with Marg" means. For hardware, the app is not behind on document flow or contractor credit. It is ahead on sites, painters, quotations and claims. Its two real deficits against Marg are the brand-keyed pricing master and wholesale collection by route. Both need a Brand field and the route data that has only just arrived, so the first four build items close almost every documented Marg advantage within a few weeks. Beyond that, the openings are features no major rival documents well: influencer ledgers across trades, colourant-aware tinting, offcut stock and site-limited returns. Together with Marg's weak support scores, these give a sharper pitch than matching features one for one.

Two checks remain before committing the roadmap. First, a hands-on Marg session (pending, `reports/Marg vs app hardware hands on.md`) should confirm whether ERP 9+ has PDC, serials and quantity slabs combined with party rates. Second, someone should click through the app's own screens, because every claim here about the app comes from reading the code.
