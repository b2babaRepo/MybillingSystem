# Marg jewellery vs our app: 3 real gaps, the rest we already beat

We made a jewellery company in Marg ERP AI+ (Silver, trial) on 9 Dec 2026 and entered real screens: company, today's rates, two items, a sale bill, old gold taken on the bill, and payment. We also read Marg's help site (157 jewellery articles, about 20 opened). Then we used our own app on a local test shop filled by `deploy/demo/seed-jewellery-test.mjs`.

The short answer: our jewellery counter already does more than Marg on most daily jobs. Marg wins in three places. It takes a **sale return inside the bill** and the piece goes back to stock. It turns **every purchase line into a tag** with its selling terms. And it keeps **old gold as stock with its own ref number**, so it shows in stock and purchase reports. We should build those three, in that order.

A first draft also listed stock ageing. That was wrong: our book report already has a "Slow stock" list with days in stock (`F/screens/JewelleryBookReport.tsx`). Marg's own stock report is by item and has no days column.

Research notes: `research_notes/Marg jewellery features/` (the hands-on file is `hands_on_marg_ai_plus.md`). Full Marg feature report: `reports/Marg jewellery features.md`.

## What Marg does, from the hands-on run

- **Company.** One form. Business Type has a JEWELLERY choice. After that, ads on every screen and a "Marg Wallet not registered" popup.
- **Rates.** Only four numbers: gold sale, gold buy, silver sale, silver buy. Then one sale and buy rate per item group. There is no rate per karat. The rate is a fine (24K) rate.
- **Item.** Type (Ornament, Finish or Raw, for gold or silver; Diamond; Stone). Making charged per GM (net), GWT (gross), Set, Pkt, Pcs or %. Polish (wastage) as %, weight, net, pkt or GM. Purity as %. A separate job-work GST (we set 5%).
- **Sale line.** A window asks for sets, rate, gross, purity (% or carat), diamond and stone weight and value, making, polish, extra goods, discount, order no., advance and metal advance. The item's making, polish and purity did **not** fill in. We typed them all again.
- **How Marg prices.** Fine weight × fine rate. Polish is added as extra fine weight. Worked: 10.2 g at 91.6% = 9.343 g. Polish 8% of gross adds 0.816 g, so 10.159 g. Then 10.159 × 7,150 = ₹72,636.85, plus making ₹4,590. GST is 3% on the whole value, making included. Bill: ₹79,543.65.
- **The `*` line.** On a blank line, `*` gives Sale, **S/Return**, Bhav Metal→Rs, Bhav Rs→Metal and **Purchase**. Sale return and old gold sit inside the same bill.
- **Old gold.** Asks gross, **testing loss**, purity, rate. Below that, a "Sales Description" block: tray, sale making, polish, purity, MRP, photo. So the bought line becomes a tag (OL000001) ready to sell. Worked: 8 g at 80% = 6.4 g × 7,600 = ₹48,640. The bill fell to ₹30,904.
- **Marg bugs seen.** The old gold line showed −₹60,800 (gross × rate) while the total used ₹48,640. It let us sell a tag with no stock (stock went to −10.2 g). Typing an item name is read as a barcode first. The payment window would not save from the keyboard.

## Feature by feature

B = `backend/src/GroceryKhata.Api`, F = `frontend/src`.

| Feature | Marg | Our app | Priority |
|---|---|---|---|
| Rate board | 4 numbers + per-group rates | Rate per metal and purity, sell and buy, typo check (`B/Ledger/Jewellery.cs` MetalRate, `F/components/MetalRates.tsx`) | Ours better |
| Tagging | Tag (ref) made on purchase or sale, barcode | Tag per piece, QR, tray, print queue (`F/screens/JewelleryTagsScreen.tsx`) | Same |
| Gross / stone / net / fine | Yes, plus diamond pcs | Yes, plus stone list with carat, cert, lab-grown (`B/Ledger/JewelleryWorkshop.cs` PieceStone) | Same |
| Making types | GM, GWT, Set, Pkt, Pcs, % | Per gram (on net), % of metal, per piece | **Built 9 Dec:** making per gram of gross weight (stones included), beside per gram of net. Done |
| Wastage | Polish as extra fine weight | Wastage % on metal value | Same result |
| Item defaults on the bill | Did not fill in | Come from the tag | Ours better |
| HUID | Renamed "manufacturer" field | Own field, checked, on bill and tag | Ours better |
| GST 3% / job work 5% | Item GST + job GST | 3% on bill, karigar 5% or reverse charge | Same |
| Old gold on the bill | `*` Purchase line, testing loss | Less weight, tested by, reading, deduction, buy back own tag (`OldMetalRequest`) | Same |
| Old gold bought alone (URD) | Not seen | Voucher with PAN rules (`B/Ledger/OldMetalVouchers.cs`) | Ours better |
| Sale return of a piece | S/Return line in the bill. Piece back to stock | **Built 9 Dec.** "Take back" tab: find the bill by tag, tick pieces, optional deduction %. Tag back in stock, credit note with GST, refund or khata (`B/Ledger/JewelleryReturns.cs`) | Done |
| Purchase lot to tags | Purchase line carries tray, sale making, purity, MRP. It becomes a tag | **Built 9 Dec.** "Supplier lot" tab: supplier, bill no., metal, purity, weight, cost, GST. Cut into tags that must weigh the same within 0.010 g. Each tag keeps its cost share; the bill goes on the supplier's khata (`B/Ledger/JewelleryLots.cs`) | Done |
| Stock ageing by tag | Stock & Sales Analysis: opening, in, out, closing per item, in pcs and weight. No days | Slow stock list with days in stock (`F/screens/JewelleryBookReport.tsx`) | Ours better |
| Old gold register | Old gold is stock with a ref number | **Built 9 Dec.** Reports > "Old gold register": every lot bought on bills and vouchers, with seller, PAN, reading, fine, rate and value, totals by metal, CSV (owner only) | Done |
| Karigar issue / receipt | Issue to Melter, Fabricator or Party. Lines with set, diamond, stone, gross, pure %, rate. Needs a Fabricator ledger first. Pendings list | Issue, receive, wastage allowed, labour, fine balance, 1-year job-work rule | Ours better |
| Approval / memo | Sale > Approval | Memo, return, sale from memo, late list | Same |
| Schemes | Kitty groups | Rupee and gram schemes, bonus, due list | Ours better |
| Girvi | Own module with its own customers, groups, items. Simple or compound, yearly/monthly/daily rate, minimum 7 days to 1 month, ID image | Simple and compound interest, top-up, part pay, loss warning, same customer list as the khata | Ours better |
| Orders / advance | Order no. + advance on the line | Orders, repairs, advance, rate lock | Same |
| Bhav (rate cut) | Metal→Rs, Rs→Metal on a bill | Rate cut for karigars and traders | **Built 9 Dec:** a customer metal account (wholesale buyer deposits fine gold, takes metal against it, rate cut in money or on their khata). Done |
| Payment split | Cash, card, MargPay | Cash + UPI + card split, khata due date | Same |
| PAN / cash limits | Not seen | ₹2 lakh block, PAN or Form 60, PMLA watch | Ours better |
| Reports | Ref stock, filtered stock (HUID), stock & sales, karigar pendings | Stock by karat, sales by karat, cash per customer, book, karigar ledger, tray counts | Same, minus ageing |
| Phone, Hindi, Gujarati | Desktop, English | Phone first, en/hi/gu | Ours better |

## Build order

1. **Jewellery sale return (P1).** Pick a sold bill and its tags. Each tag goes back to stock with the same number. A credit note reverses the line's value and its 3% GST. An optional deduction % (owner setting) is kept as income. The refund goes as cash or to khata. Old gold on that bill is not touched. About 1.5 days.
2. **Purchase lot to tags (P1).** Enter a supplier bill: supplier, bill no., metal, purity, lot gross and fine, cost. Then split it into tags. The tags must add up to the lot weight, within 0.010 g. Each tag keeps its cost and the supplier. About 2 days.
3. **Old gold register (P2).** One list of all old metal bought, on bills and vouchers. Date, customer, PAN, gross, less, reading, fine, rate and value, with totals by metal. About 0.5 day.
4. P3, built 9 Dec: making on gross weight, and a customer metal (fine) account for wholesale buyers.

## What is built so far

1. **Sale return.** Done. Tested: tag back in stock, credit note and GST, 2% deduction, khata or refund, ₹2 lakh cash block, no second return.
2. **Supplier lot to tags.** Done. Tested: weights must match, purity must match, HUID not repeated, cost split adds up, supplier owed cost + 3% GST, same bill number refused.
   - GST: the lot is a supplier bill in the GST reports (built 9 Dec): GST month input credit and GSTR-3B, the purchase register, the Tally export and the GSTR-2B match. Credit only when the supplier has a valid GSTIN.
3. **Old gold register.** Done. Tested: bill and voucher lots, seller and PAN, cancelled bill left out, totals by metal, other years empty, staff refused.
4. Built 9 Dec, all with tests:
   - Making per gram of gross weight.
   - Customer metal account, linked to the khata; a rate cut can go on the khata.
   - Supplier lots in profit and loss (supplier bills), and jewellery tags in opening and closing stock at their cost.
   - A tag cut from a supplier lot can't be deleted or reweighed (its name, making and HUID can still change).
5. Built 9 Dec (second set), all with tests:
   - A customer's metal rate cut is a sale: it makes a GST bill (3%, HSN 7108 gold or 7106 silver), paid or on their khata. The bill carries the money, so the cash book counts it once.
   - A customer can pay part of a jewellery bill from their gold deposit, at today's 24K rate. The deposit is checked against what they hold and must be theirs (same khata).
   - Cost price on tags added by hand. Only the owner sees and sets it; staff edits keep it; a lot's tag keeps its share of the supplier's bill.
   - Opening and closing stock now follow each tag's sales and take-backs, so a piece sold and later taken back is out of stock between the two.

## Limits of this check

Marg was tested in two sittings on the trial. In the second we opened girvi (setup, customer master, saved a customer), karigar issue and Stock & Sales Analysis. Girvi deals and karigar issue would not start until more masters existed (a girvi group and item; a Fabricator ledger), so we stopped there. Approval and kitty rows still come from Marg's help site. Our app was checked in the browser for the counter, rates and reports. The rest comes from reading the code.
