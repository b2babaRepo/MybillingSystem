# BUSY Accounting (BUSY 21) — Transaction Vouchers

Sources are mostly BUSY's own FAQ pages on busy.in. I found no official field-by-field manual online, so field order and labels need checking against a live BUSY 21 install.

## What are the exact fields and the flow of each voucher?

### Takeaway
Every BUSY voucher has a **header** (series, date, voucher no., sale/purchase type, party, material centre) and a **body** (item grid plus bill-sundry grid, or account rows for accounting vouchers). Most behaviour is set per voucher type and series under Administration > Configuration > Voucher Series Configuration. Orders, quotations and challans feed into invoices: you pick them inside the invoice (F11 / Alt+O), or convert an order with F6.

### Cited Findings
**Header and body**
- A voucher has a header (date, voucher no., sale type, party) and a body (item name, qty, price, tax) — [busy.in FAQ](https://busy.in/faqs/configurations/voucher-entry-both/187.md)
- Header fields: voucher series, date, number, sales type, party name, material centre. For a sale return you set series, date, voucher no. and party before saving — [busy.in FAQ](https://busy.in/faqs/configurations/voucher-entry-both/256.md); [busy.in FAQ](https://busy.in/faqs/configurations/voucher-entry-both/214.md)
- Sale type (e.g. Local, Export, Zero Rated) is chosen per voucher. A tax-inclusive sale type expects GST-inclusive prices, other types expect GST-exclusive prices — [busy.in FAQ](https://busy.in/faqs/configurations/voucher-entry-both/356.md)
- Amount = Qty x Price, so it can't be entered on its own — [busy.in FAQ](https://busy.in/faqs/configurations/voucher-entry-both/161.md)

**Bill sundries**
- Bill sundries are bill-level charges or discounts: freight, discount, round-off, custom charges. They are created as masters and entered in the bill sundry grid of sale and purchase vouchers. F9 removes a wrongly added sundry row. For tax on a sundry, tag the CGST/SGST/IGST accounts in the sundry master — [busy.in FAQ list](https://busy.in/faqs/configurations/voucher-entry-both/252.md); [busy.in FAQ](https://busy.in/faqs/configurations/voucher-entry-both/97/)

**Tax**
- F4 (or the Apply Tax button) applies tax automatically in a sale voucher. F12 switches tax type — [busy.in shortcuts FAQ](https://busy.in/faqs/what-shortcut-keys-available-in-busy-answerid-68791/)

**Orders, quotations, challans to invoice**
- Inside a Sale or Purchase voucher, F11 picks data from orders (one FAQ says it opens pending quotations) and Alt+O shows pending orders — [busy.in hotkeys](https://busy.in/faqs/what-are-the-keyboard-shortcuts-available-in-busy-answerid-65802.md)
- To convert an order: open the Order voucher in Modify, press F6 to change the voucher type to Sale, then save. This works one order at a time — [busy.in FAQ](https://busy.in/faqs/features/inventory-other-features/34/)
- Quantities picked from an order fill in automatically but stay editable, and there is no option to lock them — [busy.in FAQ](https://busy.in/faqs/configurations/voucher-entry-both/201.md)
- Challan flow: create the Delivery Challan first, then the Sale invoice, choosing "against challan" in the invoice's Type section. A challan can't be linked to an invoice after the invoice is saved. A "Restrict sales without challan" setting in challan configuration forces this flow — [busy.in FAQ](https://busy.in/faqs/features/inventory-other-features/37/); [busy.in FAQ](https://busy.in/faqs/configurations/inventory-voucher-entry/46/)

**Receipt, Payment, Contra, Journal**
- Bill-by-bill must be set to Y in the party master. Saving a sale or purchase creates a new reference (the voucher no. by default). Picking the party in a Receipt or Payment opens a Bill-By-Bill window to settle against that reference. Advances get their own reference and are adjusted later — [busy.in FAQ](https://busy.in/faqs/configurations/voucher-entry-accounting/6/)
- Contra is only for bank-to-bank and bank-to-cash transfers. Party payments go through Payment, Receipt or Journal. Check settlements in Display > Outstanding Analysis — [busy.in FAQ](https://busy.in/faqs/configurations/voucher-entry-accounting/72/)
- Payment and Receipt can run in single-entry or double-entry mode. You can't switch to single-entry once double-entry vouchers exist — [busy.in FAQ](https://busy.in/faqs/features/accounts/15/)

**Series and numbering**
- Path: Administration > Configuration > Voucher Series Configuration > voucher type > series > Voucher Configuration. Numbering can be Automatic or Manual per series — [busy.in FAQ](https://busy.in/faqs/configurations/voucher-series-configuration/77/)

**"Utilities"-style details (billing/shipping, transport, optional fields)**
- Transport details (vehicle no., PIN code, transporter name and ID for e-way bills) are entered in a Transport window during entry, or from the Voucher Details tab at the bottom left of the screen — [busy.in FAQ](https://busy.in/faqs/configurations/voucher-entry-both/271/)
- A Billing/Shipping details window appears before saving. Separate billing and shipping must be enabled in the series configuration — [busy.in FAQ](https://busy.in/faqs/configurations/voucher-entry-both/199.md)
- Voucher optional fields are enabled per type and series in Voucher Series Configuration. Template fixed fields can't be removed, but configured optional fields can — [busy.in FAQ](https://busy.in/faqs/configurations/voucher-series-configuration/61/)

**POS billing**
- POS is a counter-sale mode. Enable it with Voucher Series Configuration > Sale > series > "Advance POS Data Entry", which offers standard and advanced options. Settlement details allow multiple payment modes, and non-cash modes are added in series configuration. Barcode scanning is supported. Field type "Fixed" stops cashiers editing scanned items. Available in the Standard and Enterprise editions — [busy.in POS FAQ](https://busy.in/faqs/features/pos); [busy.in POS page](https://busy.in/accounting-software/pos-billing-software/)

**Multi-currency**
- Enable under Administration > Configuration > Features/Options > Accounts, and in the account master. Add the currency in the Currency master and its rate (with date) under currency conversion. When adding a voucher, a pop-up asks for the billing currency — [busy.in FAQ](https://busy.in/faqs/features/accounts/29/); [busy.in FAQ](https://busy.in/faqs/features/accounts/3/)

### Inferences
- The same header and grid engine covers all inventory vouchers (Sale, Purchase, Returns, Orders, Challans, Quotations), with behaviour driven per series. Sales Return works as the credit note and Purchase Return as the debit note.
- Converting an order with F6 re-types the original voucher rather than linking a new invoice to it, which is a weaker trail than pick-from-order (F11).

### Gaps
- No official list of item grid columns (e.g. batch, MRP, discount %, HSN) or their order was found.
- No source names "Update Billing/Shipping", "Update Transport" or "Update Optional Fields" as Utilities menu items; I could only confirm the in-voucher windows.
- Touch-screen POS for BUSY is unverified.
- No detailed source on quotation-to-invoice steps or quotation fields.
- Specific fields for Journal and Contra entries were not documented in what I found.

## How does modify/delete/cancel work and what audit trail exists?

### Takeaway
Modify: Transactions > voucher type > Modify. Delete: F8. Cancel: Alt/Ctrl+X with a remark; the voucher is kept but marked cancelled. BUSY has an Audit Trail that logs adds, modifications and deletions by user and date, as Indian MCA rules require from FY 2023-24.

### Cited Findings
- To modify: Transactions > voucher type > Modify > open the voucher, edit (e.g. narration), save — [busy.in FAQ](https://busy.in/faqs/configurations/voucher-entry-both/91/); [busy.in FAQ](https://busy.in/faqs/configurations/voucher-entry-both/221.md)
- To cancel: in Modify, press Ctrl+X (some FAQs say Alt+X) and enter a remark. The hotkey list gives Alt/Ctrl+X as "Cancel/Activate voucher", so a cancellation can be reversed. A cancelled voucher stays visible until deleted — [busy.in FAQ](https://busy.in/faqs/configurations/voucher-entry-both/165.md); [busy.in hotkeys](https://busy.in/faqs/what-are-the-keyboard-shortcuts-available-in-busy-answerid-65802.md); [busy.in FAQ](https://busy.in/faqs/data-specific/deletion-master-voucher/8/)
- To delete: in Modify, press F8 or click Delete. Ctrl+Alt+D deletes vouchers or masters in batches. BUSY advises a backup first — [busy.in FAQ](https://busy.in/faqs/configurations/voucher-entry-both/194.md)
- One FAQ says a generated bill can't be edited and should be cancelled and re-created instead. This conflicts with the general Modify flow and probably applies to e-invoiced or locked bills — [busy.in FAQ](https://busy.in/faqs/configurations/voucher-entry-both/211.md)
- The Audit Trail logs add, modify and delete actions for transactions and masters, separate from the User Activity Log. Filter the report by user, date range and action type — [busy.in Audit Trail](https://busy.in/accounting-software/audit-trail/); [busy.in FAQ](https://busy.in/faqs/features/general-audit/15/)
- MCA rules require a non-disableable edit log from FY beginning 1 Apr 2023. BUSY logs only changes made after the option is turned on — [Univik guide](https://univik.com/blog/busy-audit-trail-deleted-vouchers.html) (third party)
- A BUSY FAQ says administrators can delete audit trail records with F8, which would be at odds with the MCA rule — [busy.in FAQ](https://busy.in/faqs/features/general-audit/34/)

### Inferences
- Cancelling keeps the voucher number (no gaps in the series), while deleting removes the voucher. For GST invoicing, cancel is the compliant choice.

### Gaps
- Whether the audit log stores before/after field values was not confirmed.
- Lock-date and period-freeze settings were not researched.

## What shortcuts and speed features exist?

### Takeaway
BUSY is keyboard-first. Function keys handle save, delete, row delete, order pick and voucher-type switch; Alt/Ctrl combinations open each voucher type straight from anywhere.

### Cited Findings (all from [busy.in hotkeys](https://busy.in/faqs/what-are-the-keyboard-shortcuts-available-in-busy-answerid-65802.md))
- In a voucher: F2 Save, F4 Standard narration / BOM, F5 list, F6 change voucher type, F7 or Alt+R repeat last value, F8 delete voucher, F9 delete grid row, F11 pick from orders, Alt+O pending orders, Alt+P pending batches, Alt/Ctrl+M modify master, PgUp/PgDn previous/next voucher, Alt/Ctrl+P print, F12 copy voucher, Alt+F12 paste or copy voucher from XML, Alt/Ctrl+X cancel/activate
- Anywhere: Alt/Ctrl+F1 new account, F2 new item, F3 new master or voucher, F5 Payment, F6 Receipt, F7 Journal, F8 Sale, F9 Purchase (all with Alt/Ctrl, except plain F3 for a new master); F10 calculator; Alt/Ctrl+F Configuration; Ctrl+Alt+D batch delete
- Some keys are listed twice: F12 is both copy voucher and switch tax type, and Alt/Ctrl+S is both stock status and call search. The meaning likely depends on context.

### Inferences
- Copying vouchers (F12 / Alt+F12), repeating values (F7) and picking from orders (F11) are the main speed features to match in our app, along with barcode POS mode.

### Gaps
- Voucher templates, recurring vouchers and "Copy voucher from previous" options were not researched further.
