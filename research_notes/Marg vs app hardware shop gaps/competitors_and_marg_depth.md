# Competitors and Marg depth for Indian hardware and paint shops (Dec 2026)

Method note: a short pass of about 12 searches and fetches. Most findings come from search snippets of Marg Care help pages and vendor marketing pages. Only one page (BUSY's paint-shop page) was opened in full. No Reddit, Quora or Play Store threads turned up, so owner complaints are thin.

## Marg ERP 9+ depth (PDC, serials, ageing, route/salesman, schemes, units)

### Takeaway
Marg's help pages show route-wise and salesman-wise outstanding, collection ageing, and bill tagging for collection in ERP 9+. PDC is documented clearly only for Marg Books. Serial tracking for pumps and motors is not clearly documented. Item parameters with a warranty period do exist.

### Cited Findings
- PDC entry (Accounting Transaction > P.D Cheques/Cash, adjusted against bills, then Banking > PDC Cheque > Pay-in slip > Post) is documented for **Marg Books**. I found no equivalent ERP 9+ article — [Marg Care (Marg Books)](https://care.margcompusoft.com/marg-book/pdc-cheques-cash/171000/9/Process-of-PDC-Receive-in)
- Route-wise outstanding ageing report in ERP 9+, under Books > Outstandings > Route Wise, with an "as on" date — [Marg Care](https://care.margcompusoft.com/margerp/outstandings/184793/1/how-to-view-route-wise-outstanding-ageing-analysis-report-in-marg-erp-software)
- M.R. (salesman)-wise sale, collection and outstanding report, plus bill collection ageing by salesman — [Marg Care](https://care.margcompusoft.com/margerp/sale-analysis/40938/1/How-to-see-area-wise)
- Bill tagging for collection by route (Accounts > Bill Taging) — [Marg Care](https://care.margcompusoft.com/margerp/bill-taging-for-collection/58206/1/How-to-view-route-wise)
- MR, area and route fields are not available in the Basic edition. They are enabled in Control Room — [Marg Care](https://care.margcompusoft.com/margerp/sale/3182/1/enable-salesman) (from a search snippet)
- Parameter-wise inventory includes a "Sale Warranty Period (Month)" field on the item, which flows onto the bill. This is documented for the Marg Books mobile setup — [Marg Care](https://care.margcompusoft.com/marg-book/controlsetup/182229/9/what-is-the-process-of-parameter-wise-inventory-in-mobile-setup-in-marg-books)
- Marg's hardware POS page lists e-invoicing and ordering from distributors. Third-party listings quote about ₹9,999/year for a single-user desktop licence — [Marg](https://margcompusoft.com/pos-software-for-hardware-store.html); price from an IndiaMART reseller listing via search snippet, unverified

### Inferences
- Credit collection by salesman and route is a real strength of Marg ERP 9+. A mobile-first app competes here only if it has collection-agent and route features.
- PDC in ERP 9+ probably exists (it is common in Indian desktop ERPs), but this pass did not confirm it.

### Gaps
- No ERP 9+ articles found on per-unit serial numbers, purchase return with supplier claims, scheme tracking, or length/cut-size units. No YouTube tutorials were reviewed.

## BUSY hardware and paint features

### Takeaway
BUSY's paint-shop page claims shade-wise stock, tint formulas that deduct base paint and colourant, pack sizes with part-container sales, schemes, and party-wise pricing. A separate BUSY page covers serial numbers with sale, purchase and installation warranty.

### Cited Findings
- Shade codes, colour and finish tracking. Tinting recipes are picked at billing and automatically deduct base paints and colourants. Multiple units (litre/kg) and pack sizes (litre, gallon, drum), including partial-container sales. Dealer, volume and seasonal schemes. B2B (contractor) and B2C pricing, plus party-wise pricing. The page does **not** mention PDC — [BUSY paint shop](https://busy.in/accounting-software/paint-shop/)
- Serial-number tracking with purchase, sale and installation warranty, and each serial linked to the sales voucher that issued it — [BUSY serial tracking](https://busy.in/accounting-software/serial-number-warranty-tracking/)

### Gaps
- BUSY pricing and PDC were not confirmed in this pass. "Parameter-wise items" (size) was not confirmed on the page fetched.

## Tally Prime hardware add-ons

### Takeaway
TallyShop has no paint-tinting add-on that I could find. Partner TDLs such as a "Plywood & Hardware Module" add stock by size, thickness, design, finish and colour.

### Cited Findings
- Add-ons are sold in TallyShop (F1 > TallyShop), usually with one licence per site — [Tally help](https://help.tallysolutions.com/tally-prime/tdls-and-add-ons/extend-using-tally-shop-add-ons-tally/)
- A partner storefront lists a "Plywood & Hardware Module" for stock by size, thickness, design, finish and colour — [vikashamittech](https://vikashamittech.odoo.com) (from a search snippet)

### Gaps
- No list of the commonly sold hardware TDLs and no prices.

## Vyapar and Khatabook

### Takeaway
Both pitch hard to hardware shops. The complaints found are generic: Vyapar is slow at busy counters and has weak batch editing; Khatabook suits very small shops.

### Cited Findings
- Vyapar reviewers say it is slow for fast retail counters and needs too many clicks. A hardware user asked for changes to batch tracking. A user cannot add a customer who shares a name with an existing one. Vyapar lacks integrations. G2 rating about 4.4–4.5 — [G2](https://www.g2.com/products/vyapar/reviews); [Trustpilot](https://au.trustpilot.com/review/vyaparapp.in?page=1)
- Vyapar serial numbers are pitched mainly at electronics sellers, with barcode-scan entry — [Vyapar blog](https://vyaparapp.in/blog/electronic-store-management-with-vyapar/)
- Khatabook offers low-stock alerts, reports, invoices, and SMS/WhatsApp reminders. Capterra says it suits small operations. Reviewers disagree on whether online payment collection works — [App Store](https://apps.apple.com/in/app/id1488204139); [Capterra](https://www.capterra.com/p/197475/KhataBook/); [G2](https://www.g2.com/products/khatabook/reviews)

### Gaps
- No hardware-specific Play Store or Reddit complaints found.

## Owner complaints and hardware-specific apps

### Takeaway
I found no direct owner threads. Specialised players are niche: tile shops need box, sqft and lot handling, and brand painter apps (Berger SUVIDHA) serve painters, not shop billing.

### Cited Findings
- A tile counter bills in sqft, stocks in boxes and tracks lot numbers, so its software needs all three — [Accountune](https://accountune.com/how-to-start-a-tiles-and-sanitaryware-shop-in-india)
- Box-to-piece conversion factors (for example 1 box = 12 pcs) are pitched for pipes, cables, tiles and fasteners — [Blueprimes](https://blueprimes.com/?p=1944)
- Berger SUVIDHA app: painters order directly from it. It is not for shop billing — [SourceForge listing](https://sourceforge.net/app/suvidha/android/)
- IndiaMART tinting dispensers cost about ₹1.75–4.66 lakh — [IndiaMART](https://m.indiamart.com/impcat/paint-dispenser.html)

### Inferences
- Gaps worth differentiating on: sqft-per-box coverage calculation, lot/shade-batch matching for tiles and paint, tint formula costing, and route collection on mobile.

### Gaps
- Reddit, Quora, YouTube comments and Play Store reviews were not reached in this pass, so owner complaints remain largely unsourced.
