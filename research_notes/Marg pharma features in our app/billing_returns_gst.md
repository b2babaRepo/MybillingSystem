# Marg sale billing, returns and GST compared with our app (gap analysis)

Code paths are relative to the repo root. "Marg report" means `reports/Marg ERP workflow and data logic.md` (Addendum 5 is at line 319, Addendum 6 at line 367).

## How does our app compute GST today, and does it know the shop's state and the party's state?

### Takeaway
GST is worked out on the server for each bill line, with prices taken as GST-inclusive. The app already decides between IGST and CGST+SGST by comparing the shop's state (first 2 digits of the shop GSTIN) with the place of supply. The place of supply comes from the buyer's GSTIN, then the state the goods were delivered to, then the shop's own state. So the core of Marg's "GST Heading Local/Central" logic exists and is done more correctly, because it is decided per bill. Two things are missing: tax-exclusive (wholesale) rates and a screen that shows the tax type.

### Cited Findings
- `TaxLines()` in `backend/src/GroceryKhata.Api/Ledger/LedgerService.Bills.cs` (around lines 645-668) works the place of supply out in this order: the buyer GSTIN's state code, else `deliveredTo` (`request.PlaceOfSupply`), else the shop's state. It sets `interState = PlaceOfSupply != shopState`. Each line then gets `taxable = Amount/(1+rate)` and the tax goes either all to `Igst` or half to `Cgst` and half to `Sgst`. Composition shops are given `BillOfSupply = true` and no tax. — local code
- It is called from bill creation (around line 317). The buyer GSTIN is read from `Customers.Gstin`, and `request.PlaceOfSupply` comes from `BillRequest` (`Ledger/LedgerModels.cs:130`). `Bill.PlaceOfSupply` is stored (`Ledger/LedgerEntities.cs:303`). Lines store `TaxableValue/Cgst/Sgst/Igst` (`LedgerModels.cs:106`, migration `20261102084825_StoredTax`). — local code
- `Customer.State` holds the GST state code of an unregistered customer. Its doc comment says a bill to them is "offered there" (`LedgerEntities.cs`, Customer). Bill creation does not seem to pass it automatically: only `request.PlaceOfSupply` is used. The client has to send it, and this needs checking. — local code
- `frontend/src/screens/CounterScreen.tsx` only shows `gstRate` per item (line 329). It has no reference to place of supply, buyer GSTIN or IGST, so the counter never shows the cashier Local or Inter-state. — local code
- Rates: `Product.WholesalePrice` / `WholesaleMinQty` (`Catalogue/Product.cs:130-135`) give a quantity-break price. No product-level or bill-level "tax-exclusive rate" mode was found. All tax is backed out of an inclusive amount. — local code
- Marg: a retail/counter bill always charges CGST+SGST, even when it is linked to a "Central" ledger. IGST appears only on a wholesale party bill whose ledger has GST Heading = Central. The wholesale rate is tax-exclusive (38 + 12% = 42.56). — Marg report, Addendums 5 and 6

### Inferences
- Our rule (place of supply first from the buyer's GSTIN, otherwise from the delivery state) follows Section 10(1)(a) better than Marg's ledger flag. A registered buyer's GSTIN state is not always the state where the goods are delivered. The bill should let the user override with the delivery state even when a GSTIN is present. Right now the GSTIN state always wins.
- Adding the tax type and wholesale pricing is mainly UI work plus one `TaxInclusive` flag on the bill or line. The tax engine itself does not need to change.

### Gaps
- I did not check whether the counter or bill screen sends `placeOfSupply` from `Customer.State`.

## Marg feature by feature: what exists, what is missing, what to build

### Takeaway
Most of the back end already exists: stored per-line tax, IGST, credit notes against a bill with restock to the same batch, GSTR-1 HSN, 3B working, Tally XML posting, and e-way bill number capture. The main gaps are wholesale tax-exclusive bills, a Local/IGST indicator on screen, B2CL handling, e-invoice (IRN) generation, sale returns without a bill or for expiry/breakage, and live double-entry ledgers split by rate.

### Cited Findings (local code)
| Marg feature | What exists in our code | What is missing | Proposal |
|---|---|---|---|
| Retail counter bill | `POST /bills` (`Ledger/LedgerEndpoints.cs:43`), `CounterScreen.tsx`, inclusive prices, tax stored per line | — | Keep walk-in bills local. The place of supply defaults to the shop. |
| Wholesale party bill | `Product.WholesalePrice` at a minimum quantity. Customer khata. `Customer.Gstin` | No tax-exclusive "rate + GST" mode and no separate wholesale bill type | Add `Bill.TaxInclusive` (default true). A party bill sets it false, so `taxable = qty×rate` and `tax = taxable×rate%`. Add a "Wholesale" toggle that needs a party. |
| GST heading Local/Central | `TaxLines()` decides inter-state per bill | Not shown before saving. `Customer.State` may not be used automatically. A GSTIN overrides the delivery state | Show a header chip ("Local CGST+SGST" / "Inter-state IGST, POS 09-UP") and recalculate when the party changes. Fill POS from `Customer.State`. Allow a delivery-state override. Warn when an outside-state party has no GSTIN (Marg silently treats it as unregistered). |
| B2B GSTIN on bill | `Bill.BuyerGstin`, checked by `IsValidGstin`. Bad GSTINs are flagged in `GstExport` checks (line 237) | — | Print the buyer GSTIN and POS state name on the invoice (Rule 46 fields). |
| e-way bill | `SaleDispatches.cs` has `EwayBillNo`, `EwayValidUntil`, `EwayThreshold = 50_000` and an `EwayNeeded` flag. `GoodsTracking.cs` for inbound | Number is typed in by hand. No NIC API or JSON export | Phase 1: export e-way bill JSON (bulk upload format) from a dispatch. Phase 2: GSP API. |
| e-invoice (IRN/QR) | Nothing found (no IRN or e-invoice code) | Everything | Add `Bill.Irn`, `AckNo` and `SignedQr`, and generate the INV-01 JSON for B2B bills when the shop turnover setting is at or above ₹5 cr. Phase 2: IRP via a GSP. Credit notes need an IRN too. |
| Credit/cash bills | `PaidAmount`, `PaymentMode`, split payments (`bill.Parts()`), khata balance, `DueOn` | — | Already done. |
| Sale return against bill with batch | `POST` credit notes (`Ledger/CreditNotes.cs:123`, owner or supervisor with passcode). Lines pick the original `BillLineNo`. Tax is in the same share as the bill line. IGST is kept if the original line had IGST (lines 210-222). `Restock` returns to the same batch through `Batches.ReturnAsync` (line 292). Serials are handled | No return without a bill (manual batch). Cannot return against several bills at once | Add a "return without bill" option with a batch picker and the last sale rate. |
| Credit note | `CreditNote` entity, FY numbering, refund mode, exchange credit. Included in GSTR-1 CDNR and 3B netting | Note: `GstExport` line 440 debits CN tax to the same output ledgers, which is correct | Add an IRN for e-invoiced shops. |
| Expiry/breakage return | Only the `Restock=false` flag (not put back on shelf). `SupplierReturns.cs` and `PharmacyMonth.cs` cover purchase side and expiry | No reason codes (expired, breakage, damaged) on sale returns. No expiry/breakage stock ledger that feeds a claim to the supplier | Add a `ReturnReason` enum. When not restocked, move the stock to an "Expired/Breakage" bin that `SupplierReturns` can pick up (Marg-style modes: expired before, near expiry, manual). |
| Accounts posting | `GstExport.cs` builds Tally XML vouchers: Sales, Output CGST/SGST/IGST, party Dr (around lines 405-440). Ledger names are configurable (`/gst/ledgers`). The purchase side splits Input IGST vs CGST/SGST (around line 656) | No live double-entry books inside the app. One "Sales" ledger instead of Local/Central sales per rate | Optional: name ledgers per rate and type ("Sales GST 12% Local", "Sales IGST 12%") in the Tally export. Show a party ledger from the khata, which already exists. |
| GSTR-1/3B data | `GstReturns.cs` (HSN Table 12, B2B flag, 3B payable with carry-forward and RCM). `GET /gst/month`, `/export.zip`, `/sales-register.csv` (`GstExport.cs:51-54`) | No B2CL split (inter-state B2C invoices over ₹1 lakh). No POS-wise B2CS table. No GSTR-1 JSON | Group B2C lines by POS and rate for B2CS. Put B2CL in its own table. Output GSTR-1 offline-tool JSON. |

### Inferences
- The highest-value build order: (1) a Local/IGST chip, with POS taken from `Customer.State` and an override; (2) a wholesale tax-exclusive bill mode; (3) a POS-wise B2CS/B2CL split in GSTR-1; (4) return reasons and expiry/breakage stock; (5) e-invoice and e-way bill JSON.

### Gaps
- I did not read the frontend credit-note screen or the bill print templates.

## What exactly are the IGST rules (place of supply, Section 10 IGST Act)?

### Takeaway
For domestic goods, Section 10(1)(a) puts the place of supply where the movement of goods ends for delivery to the recipient, whoever moves them. A supply is inter-state (IGST) when the supplier's location and the place of supply are in different states. Over-the-counter sales with no movement fall under 10(1)(c): the place where the goods are delivered, which is the shop, so the tax is local.

### Cited Findings
- Place of supply is where the movement terminates for delivery to the recipient. CBIC example: a Kolkata supplier selling to a Delhi recipient has Delhi as the place of supply. — [CBIC IGST flier](https://cbic-gst.gov.in/hindi/pdf/e-version-igst-fliers/eflier-IGST-23062017.pdf)
- Karnataka HC (reported Dec 2025): the test is where movement ends, not where the goods are handed to a carrier. — [LiveLaw](https://www.livelaw.in/high-court/karnataka-high-court/s-101a-igst-place-of-supply-depends-on-where-movement-terminates-not-where-goods-handed-to-carrier-karnataka-hc-quashes-demand-against-toyota-kirloskar-513679)
- Other limbs: 10(1)(b) bill-to-ship-to, where the place of supply is the principal place of business of the third person who gave the instruction; 10(1)(c) no movement, where it is the location of the goods at delivery; 10(1)(d) installation site; 10(1)(e) goods on board a conveyance. — [ICMAI GST slides](https://icmai.in/upload/Taxation/Courses/PPT/ACCGST15_PPT_1711_2025_2.pdf), [VATupdate](https://www.vatupdate.com/?p=78735)
- e-invoice applies at aggregate turnover above ₹5 crore (from 1 Aug 2023). The 30-day IRP reporting limit applies at AATO ₹10 crore and above from 1 Apr 2025. — [GSTN advisory (MahaGST)](https://www.mahagst.gov.in/public/uploads/gstnadvisory/1760531580_293%20Advisory%20Time%20Limit%20for%20Reporting%20e%20Invoice%20on%20the%20IRP%20Portal%20%20Lowering%20of%20Threshold%20to%20AATO%2010%20Crores%20and%20Above.pdf), [Tally](https://tallysolutions.com/business-guides/e-invoicing-compliance-rules-in-2026/)
- E-way bill threshold of ₹50,000 consignment value, matching our `SaleDispatches.EwayThreshold`. — local code. The statutory rule source was not fetched.

### Inferences
- Our fallback order is the right one for app logic: delivery state, else the buyer's registered state, else the shop's state for walk-ins. The current code puts the GSTIN ahead of an explicit delivery state, which is wrong for bill-to-ship-to cases under 10(1)(b) and for buyers who collect in person under 10(1)(c). Example: an out-of-state GSTIN buyer who collects goods at the counter should be charged local tax under 10(1)(c). Have a CA confirm this edge case.

### Gaps
- The statute text was not fetched directly. Secondary sources were used.
- The B2CL limit (₹1 lakh, reduced from ₹2.5 lakh from Aug 2024) is from memory and was not verified this session.
- Whether the proposal to lower the e-invoice threshold to ₹2 crore is in force was not confirmed. Sources say it is only proposed.
