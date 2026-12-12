# When delivery and logistics fields should appear on the Grocery Khata bill screen

Code findings come from reading the code on branch `feature/phase1-walking-skeleton` on 2026-11-07. Nothing was run. Paths are relative to the repo root. Tax conclusions are research, not a CA's opinion.

## 1. How the app behaves today

### Takeaway
Three separate things make up the "delivery details". The Delivered to dropdown shows for every shop with a saved GSTIN that is not composition, whatever its trade and whatever its plan. Site, Vehicle no. and the challan button show for four trades, chosen by the main shop type only. No shop setting controls any of them, and the server needs none of these values: an empty value already means "the shop's own state".

### Cited Findings

**Delivered to (place of supply)**
- Shown when `shopState && !settings?.gstComposition`. `shopState` is the first two digits of the shop GSTIN. There is no check of trade or plan. — `frontend/src/screens/BillScreen.tsx:109`, `:537-545`
- The first option is "{state} (this state)", which is the empty value. Other states are listed under it, and picking the shop's state stores an empty value. — `BillScreen.tsx:540-542`; label text at `frontend/src/i18n/enMore.ts:703`
- A non-empty pick shows an amber line, "Going to {state}: this bill charges IGST." — `BillScreen.tsx:546`, `enMore.ts:703`
- It goes to the server as `placeOfSupply: deliveredTo || null`, and is cleared after a save. — `BillScreen.tsx:200`, `:206`
- The server does not require a value. Place of supply is the buyer's GSTIN state if the buyer has a valid 15-character GSTIN, else `deliveredTo` if it is a valid state code, else the shop's state. IGST applies when that differs from the shop's state. — `backend/src/GroceryKhata.Api/Ledger/LedgerService.cs:810-832`
- `TaxLines` runs only when `bill.Gstin` is set, and that needs both a shop GSTIN and the `gst` plan feature. — `LedgerService.cs:466-473`, `:834-838`
- Tests confirm this: no value gives place of supply "08" with CGST and SGST; "27" gives IGST; an invalid "99" falls back to the shop state; a Delhi GSTIN buyer gets "07" and IGST. — `backend/tests/GroceryKhata.Api.Tests/TradeTests.cs:160-171`
- Printed bill: every non-composition GST bill prints "Place of supply: State (code)", including same-state bills. — `frontend/src/screens/PrintScreen.tsx:279`; `frontend/src/lib/states.ts:12`
- The Tally export reads the stored place of supply. — `backend/src/GroceryKhata.Api/Ledger/GstExport.cs:287`

**Site, Vehicle no., challan, e-way warning**
- `TradeBillPanel` loads when `isTrade(types)` is true. Trade types are building_materials, paint, hardware, electrical and woodwork, and `types` includes the shop's extra types. — `BillScreen.tsx:502-508`; `frontend/src/lib/reports.ts:73`, `:78-83`
- Inside the panel, `building` uses only the main `shopType`: building_materials, hardware, electrical, woodwork. Site, Vehicle no., the e-way note and the challan button show only for those. Paint gets painter and tinting only. — `frontend/src/screens/TradeBill.tsx:44-47`, `:86-104`
- So a kirana with hardware as an extra type loads the panel but sees none of these fields. The Transport and Loading charge buttons use a third test, `types.includes('building_materials')`. — `TradeBill.tsx:44`; `BillScreen.tsx:322`
- Site offers the customer's earlier sites from a datalist. — `TradeBill.tsx:48-52`, `:88-90`
- Site also feeds the contractor's site-wise khata, so it is not only a delivery field. — `backend/src/GroceryKhata.Api/Ledger/Trades.cs:69`, `:265-270`
- The e-way note shows when `total > 50000`, for those four trades only, whether or not goods are being moved. The text says goods moved by road "need an e-way bill". — `TradeBill.tsx:21`, `:93-95`; `enMore.ts:284`
- The app has no e-way bill integration; this note is the only e-way code found. A search of backend and frontend for e-way terms found only this code among relevant files.
- "Save as delivery challan (bill later)" shows only with a customer chosen; otherwise a hint line shows. — `TradeBill.tsx:96-102`; `enMore.ts:285-286`
- Site and vehicle are validated only for length, and are normalised on the server (vehicle is upper-cased, spaces removed). They are printed only when filled. — `LedgerService.cs:426-431`; `PrintScreen.tsx:277-279`

**Plans**
- Only Gold ("pro") has `gst` and `trade`. Free has no feature keys, Basic and Silver do not list them, and a trial runs as "pro". — `backend/src/GroceryKhata.Api/Billing/Subscriptions.cs:365`, `:371-381`, `:386-390`
- Settings hides the GSTIN field without the plan, but `BillScreen.tsx` does not call `useGstBilling`. — `frontend/src/screens/SettingsScreen.tsx:19`, `:77`; `frontend/src/lib/billing.ts:105-109`
- Challan endpoints need `trade`, but the challan button has no plan check. Site and vehicle on a normal bill have no plan check. — `Trades.cs:87-90`; `TradeBill.tsx:96-101`

**Defects found that affect this design**
1. **Wrong IGST message for registered buyers.** The buyer's GSTIN overrides the dropdown on the server (`LedgerService.cs:816-817`), but the screen does not know the buyer's GSTIN: the only GSTIN reference in `BillScreen.tsx` is the shop's at `:109`, and `CustomerDto` has no GSTIN (`LedgerService.cs:756`). A same-state registered buyer with another state picked shows "this bill charges IGST" and gets CGST and SGST. An other-state registered buyer shows "(this state)" and gets IGST.
2. **Delivered to leaks into the next bill.** `holdBill` and `resumeBill` clear or swap the cart and customer but not `deliveredTo`, site or vehicle, and held bills store only cart and customer. — `BillScreen.tsx:86-97`. `onChallanSaved` clears site and vehicle but not `deliveredTo`. — `BillScreen.tsx:506`. Today the dropdown makes this visible. If it is collapsed, this becomes a silent wrong-tax bug.
3. **Dead dropdown on lower plans.** A shop that keeps a GSTIN after its trial sees the dropdown, but the server ignores it because `bill.Gstin` is null. — `BillScreen.tsx:537`; `LedgerService.cs:834-838`
4. **Challans lose place of supply and vehicle.** `Challan` and `ChallanRequest` have no state field, and the invoice made from challans passes only customer, lines, payment and a single site. — `Trades.cs:17-37`, `:52`, `:249-253`
5. **Address and tax can disagree.** The printed buyer address is read live from the customer record, is free text, and plays no part in the tax calculation. — `LedgerService.cs:758-763`; `PrintScreen.tsx:282`
6. **The ₹50,000 address check comes too late.** It appears on the print screen after tax is fixed, and it tests `bill.total`. — `PrintScreen.tsx:284`

### Inferences
- The owner's description is accurate for GST shops on Gold or on trial. A non-GST kirana already sees none of these fields.
- Hiding the fields needs no server change for normal bills, because `null` already gives the shop-state result.
- Beauty, lodge, banquet and restaurant shops with a GSTIN also see "Delivered to" today, where the label makes little sense.

### Gaps
- I did not confirm the exact HTTP response when a non-Gold shop hits the challan endpoint.
- `CustomerTrade.tsx` has no challan print path. I did not search the whole app for a printable challan.

## 2. If Delivered to is hidden: GST, IGST and printed bills

### Takeaway
Hiding it is safe for ordinary counter sales. For an unregistered buyer with no address on the bill, the law itself makes the shop's location the place of supply, so the app's default is correct, even if the buyer then travels to another state. Hiding is not safe as a blanket rule: the state must still be reachable when an unregistered buyer's bill records another state's address, when a bill reaches ₹50,000, and for registered buyers whose goods go elsewhere.

### Cited Findings
- Section 10(1)(a): where goods move, place of supply is where the movement ends for delivery to the recipient, whoever moves them. — [Section 10 IGST text, KnowYourGST](https://knowyourgst.com/gstlaw/igst-act/10-place-of-supply-of-goods-other-than-supply-of-goods-imported-into-or-exported-from-india-184). That page omits clause (ca), so it is not current on its own.
- Section 10(1)(b): goods delivered on a third person's direction are deemed received by that third person, and place of supply is that person's principal place of business. — [same source](https://knowyourgst.com/gstlaw/igst-act/10-place-of-supply-of-goods-other-than-supply-of-goods-imported-into-or-exported-from-india-184)
- Section 10(1)(c): with no movement, it is the location of the goods at delivery. Section 10(1)(d): for goods assembled or installed at site, it is the place of installation. — [same source](https://knowyourgst.com/gstlaw/igst-act/10-place-of-supply-of-goods-other-than-supply-of-goods-imported-into-or-exported-from-india-184)
- Section 10(1)(ca), in force 1 October 2023: for goods supplied to "a person other than a registered person", place of supply overrides (a) and (c). It is the location per the address recorded in the invoice, and "the location of the supplier where the address of the said person is not recorded". Recording the State name counts as recording the address. — [West Bengal Trade Circular 03/2024, reproducing the clause](https://comtax.wb.gov.in/GST/GST_Trade_Circulars/WBGST_TC_3_2024_20240708.pdf)
- Circular 209/3/2024-GST: where an unregistered buyer's billing and delivery addresses differ on the invoice, place of supply is the delivery address, and the supplier may record the delivery address as the recipient's address. The issue raised was "particularly" e-commerce. — [same circular](https://comtax.wb.gov.in/GST/GST_Trade_Circulars/WBGST_TC_3_2024_20240708.pdf). Central copy: [GST Council](https://gstcouncil.gov.in/sites/default/files/2024-09/circular-no-209-03-2024.pdf) (not opened).
- One commentator argues the circular conflicts with the wording of clause (ca), and that over-the-counter sales "still remain open". — [TaxGuru commentary](https://taxguru.in/?p=925648). This is an opinion, not a ruling.
- Karnataka High Court, December 2025 (Toyota Kirloskar): under 10(1)(a), the test is where movement ends, not where goods reach a carrier. — [LiveLaw](https://www.livelaw.in/high-court/karnataka-high-court/s-101a-igst-place-of-supply-depends-on-where-movement-terminates-not-where-goods-handed-to-carrier-karnataka-hc-quashes-demand-against-toyota-kirloskar-513679) (search summary; article not opened).
- Rule 46 fields: (d) a registered recipient's name, address and GSTIN; (e) for an unregistered recipient with taxable value of ₹50,000 or more, name, address, delivery address, and State name and code; (f) the same below ₹50,000 only if the recipient asks; (n) place of supply with State name for inter-State supplies; (o) delivery address where different from place of supply. — [Rule 46 text, GSTZen](https://gstzen.in/a/tax-invoice-cgst-rule-46.html). The CBIC page failed on a certificate error, and other summaries letter these clauses differently, so a CA should check the letters.
- No clause (a) to (s) of Rule 46 requires a vehicle number or transport details. — [same source](https://gstzen.in/a/tax-invoice-cgst-rule-46.html)
- Circular 90/2019: failing to show place of supply and State on inter-State invoices attracts action under sections 122 or 125 of the CGST Act. — [GSTZen copy](https://gstzen.in/a/central-tax-circular-902019-seeks-to-clarify-situations-of-compliance-of-rule-46n-of-the-cgst-rules-2017-while-issuing-invoices-in-case-of-inter-state-supply.html)
- Composition taxpayers cannot make inter-State outward supplies of goods. Sources cite the clause inconsistently, mostly as section 10(2)(c) of the CGST Act. — [Summary of search results; TMI note](https://taxmanagementindia.com/visitor/tmi_faq_details.asp?ID=282)

### Inferences

| Case | Correct place of supply | What the app does with the field hidden | Verdict |
|---|---|---|---|
| Walk-in, unregistered, no address on bill, any state's buyer | Shop's state, by (ca) | Shop's state, CGST + SGST | Safe |
| Unregistered khata customer, address in shop's state | Shop's state | Same | Safe |
| Unregistered, saved address in another state | That state, by (ca) | Shop's state, while the bill prints the other address | **Wrong; needs a prompt** |
| Unregistered, delivered to another state, delivery address on bill | Delivery state, by (ca) and Circular 209 | Needs the state picked | Must be reachable |
| Unregistered, ₹50,000 or more | Address is compulsory, so (ca) follows it | Warned only after saving | **Must prompt before saving** |
| Registered buyer, same state as shop, goods stay in state | Shop's state | Correct | Safe |
| Registered buyer, other state, goods go to that state | Buyer's state | IGST from GSTIN | Safe; show it on screen |
| Registered buyer, other state, goods delivered in shop's state (such as a Delhi contractor's Jaipur site) | Likely shop's state, by 10(1)(a) | IGST, buyer state; dropdown ignored | **Likely wrong; ask a CA** |
| Registered buyer, same state, goods go to own site in another state | Likely the destination, by 10(1)(a) | CGST + SGST; dropdown ignored while screen says IGST | **Likely wrong; ask a CA** |
| Bill to A, ship to A's customer (third-person direction) | A's principal place of business, by 10(1)(b) | GSTIN state | Matches |
| Goods installed at site (electrical, woodwork) | Site, by 10(1)(d) | Depends on the pick; ignored for registered buyers | Rare; ask a CA |

- **The shop's own state is a safe default for counter sales**, and it is the statutory answer rather than a convenience, when no address is recorded. The counter-sale point is argued, so "safe" means the app follows the plain text of (ca).
- **What must stay visible:** the printed place of supply stays as it is. On screen, show a read-only "Place of supply: Delhi (IGST)" line when the state is not the shop's, including for an other-state registered buyer. That needs the buyer's GSTIN state on the bill screen.
- The server rule "GSTIN state always wins" matches the common case but not 10(1)(a) when goods go elsewhere. Hiding the dropdown does not cause that; it exists today. A fix needs a CA's decision.
- Rule 46(e) and (o) suggest Site can serve as the delivery address on the bill, but it is an 80-character free-text field printed as "Site", and it has no state.
- Composition shops: keep the state picker hidden. If they enter an out-of-state delivery, they should be told it is not allowed rather than get a picker.

### Gaps
- The official IGST Act PDF URL returned 404, so section 10 text comes from a mirror plus the state circular that reproduces (ca).
- Service place of supply (section 12) was not researched. The app applies the same goods-style logic to beauty, lodge and banquet bills, including IGST for other-state GSTIN buyers. That needs its own check.
- Whether a buyer's stated home state must be recorded on a counter sale when the shop knows it: no authority found.

## 3. When an e-way bill or vehicle number is really required

### Takeaway
₹50,000 is the fixed limit for inter-state movement, but intra-state limits vary by state, and movement is the trigger, not the sale. A vehicle number belongs to Part B of the e-way bill and is not a tax invoice field. The app's warning is therefore too broad for some states, too narrow by trade, and ignores whether goods are moving.

### Cited Findings
- Rule 138 covers movement of goods with consignment value over ₹50,000, and a person may generate one below that by choice. — [CBIC Rule 138 (search extract)](https://taxinformation.cbic.gov.in/content/html/tax_repository/gst/rules/cgst_rules/active/chapter16/rule138_v1.00.html). This is a versioned page, not confirmed as the latest text.
- Consignment value is the invoice value including taxes, excluding exempt goods billed together with taxable goods. — [ClearTax](https://cleartax.in/s//eway-bill-gst-rules-compliance)
- Part A holds consignment details such as GSTIN, PIN, invoice, value and HSN. Part B holds the vehicle number for road movement. — [ClearTax](https://cleartax.in/s//eway-bill-gst-rules-compliance)
- Without Part B, an e-way bill is not valid for road movement, except for movement up to 50 km within a State between the consignor's or consignee's place of business and the transporter's. — [Circular 64/38/2018](https://cbic-gst.gov.in/pdf/Circular_64_38_Eway_Bill.pdf) (search extract). ClearTax's phrasing is looser. The exception concerns the Part B detail, not the whole e-way bill.
- No e-way bill is needed for non-motorised conveyance or for goods in the Rule 138(14) annexure. Inter-state job work and certain handicraft movement need one regardless of value. — [ClearTax](https://cleartax.in/s//eway-bill-gst-rules-compliance)
- Penalty for moving goods without a valid bill: ₹10,000 or the tax sought to be evaded, whichever is higher, plus possible detention. — [ClearTax](https://cleartax.in/s//eway-bill-gst-rules-compliance)
- States set intra-state limits. One October 2026 table gives ₹1,00,000 for Bihar, Delhi, Jharkhand, Madhya Pradesh, Maharashtra, Punjab, Rajasthan and Tamil Nadu, and ₹50,000 for most others including Gujarat, UP, Kerala and West Bengal. — [BUSY, updated 23 Oct 2026](https://busy.in/gst/state-wise-threshold-limits-for-e-way-bills). The page contradicts itself on Chhattisgarh and Gujarat.
- Same table: Rajasthan ₹2,00,000 for eligible goods within a city, with iron and steel, wood and others at the lower limit; Gujarat and Madhya Pradesh have within-city or within-district exemptions. — [BUSY](https://busy.in/gst/state-wise-threshold-limits-for-e-way-bills). Commercial source; not checked against state notifications.
- West Bengal cut its intra-state limit from ₹1 lakh to ₹50,000 from 1 June 2026 by Notification 02/2026. — [Taxscan](https://www.taxscan.in/top-stories/west-bengal-lowers-eway-bill-threshold-for-intrastate-goods-movement-from-lakh-to-from-june1-1446463); [WB circular](https://comtax.wb.gov.in/GST/GST_Trade_Circulars/WBGST_TC_01_2026_20260525.pdf) (not opened)
- Rule 55: a challan needs the place of supply for inter-State movement, and movement on a challan falls under Rule 138. — [GSTZen Rule 55](https://gstzen.in/a/transportation-of-goods-without-issue-of-invoice-cgst-rule-55.html) (search summary)
- Rule 55(1) lists challan cases: liquid gas of unknown quantity, job work, transport for reasons other than supply, and other notified supplies. — [same source](https://gstzen.in/a/transportation-of-goods-without-issue-of-invoice-cgst-rule-55.html) (search summary)

### Inferences
- The warning should fire only when delivery is switched on for the bill, should say "may need" with a state-aware limit, and should apply to any trade. Hard-coding ₹50,000 as a rule misstates the position for a Rajasthan shop moving goods within the state, where the placeholder `RJ14` suggests early users are.
- A safe wording: "Over ₹50,000 and going by vehicle? You may need an e-way bill. Limits differ by state; check with your CA." Below the state limit the warning is noise, but a false warning costs less than a missed one, so keep ₹50,000 until a state table is verified.
- The vehicle number is optional on a bill. It should never be required to save.
- "Save as delivery challan (bill later)" for ordinary sales to contractors may not fit the Rule 55 cases. This risk exists today and a CA should check it. It is another reason to keep the button inside the delivery section rather than promote it.

### Gaps
- Current consolidated Rule 138 and each state's notification were not read. A state table should not ship until verified against notifications.
- I did not confirm who must generate the e-way bill when an unregistered buyer carries goods from the counter.

## 4. How Indian billing apps handle this

### Takeaway
Transport fields are off or optional by default in the apps that document it, and are switched on through settings, which supports the owner's request. Place of supply is usually worked out from the customer and falls back to the seller's state. No vendor documentation I found describes a per-bill "Add delivery" collapsed section, so that part is a design choice, not a copied norm.

### Cited Findings
- **Vyapar:** Transportation Details are switched on under Settings, Transaction Settings, with six fields that can be turned on and renamed. They then show on sale and purchase forms and print. — [Vyapar tutorial](https://vyaparapp.in/videos/how-to-add-transport-details) (search summary; a later page fetch showed only a short video description)
- **Vyapar:** Shipping Address is a Party Settings toggle, with a separate Print Shipping Address toggle. The address is saved on the party and picked per invoice. — [Vyapar shipping address](https://vyaparapp.in/videos/how-to-add-shipping-address)
- **myBillBook:** the custom invoice theme has hide or show toggles for PO Number, E-way bill No. and Vehicle No., and a Ship To option. That page says the theme is on desktop and web, for the Enterprise plan, which may be outdated. — [myBillBook custom invoice](https://mybillbook.in/s/how-to-create-custom-invoice-in-mybillbook/)
- **myBillBook:** vehicle and transporter details are entered in a separate e-way bill flow, with Bill To, Ship To and Shipping GSTIN fields. — [New e-Way Bill options](https://knowledge.mybillbook.in/articles/9141249-how-to-use-the-new-e-way-bill-and-e); [Generate e-Way Bills](https://knowledge.mybillbook.in/articles/5967281-how-to-generate-e-way-bills-on-mybillbook)
- **Marg ERP:** a Control Room setting, "Ask Bill Transport Name N-No Y-Start E-End", disables the transport prompt in the sale bill. — [Marg Care](https://care.margcompusoft.com/margerp/inventory/151723/1/How-to-disable-ask-transport)
- **Marg Books:** a Transport Master fills in GSTIN, mode and vehicle number once a transporter is chosen. — [Marg Care](https://care.margcompusoft.com/marg-book/controlsetup/171302/9/transpo) (search summary)
- **Swipe:** place of supply comes from the customer's GSTIN state, falling back to the company's billing state when there is none. — [Swipe community](https://community.getswipe.in/t/how-to-change-the-place-of-supply/3325)
- **Refrens:** place of supply can be overridden per document under "Add/Configure GST". — [Refrens help](https://help.refrens.com/en/article/how-to-edit-place-of-supply-in-documents-india-1l69tek/) (search summary)
- **Zoho Books:** tax split follows place of supply; the API defaults it to the contact's place of contact if left out. Shipping address is mandatory for e-invoices when different from the buyer's. — [integration.app](https://integration.app/integrations/zoho-books/data-collections/invoices); [Patron Accounting](https://www.patronaccounting.com/blog/zoho-books-e-invoicing-e-way-bill-setup). Both are third-party sources.

### Inferences
- Two ideas are worth copying: a shop-level switch (Vyapar, Marg) and saving delivery details on the customer (Vyapar parties).
- Vyapar's route has a weakness for phone users: the shop must find a settings page first, and there are two toggles for shipping. A per-bill control avoids that.

### Gaps
- No Khatabook documentation confirmed shipping or vehicle fields on its bills.
- I found no source on where Vyapar's state-of-supply field sits on the sale form, or on Marg's ship-to setting.
- Default on or off states were not confirmed by hands-on testing of any app.
- No usage data shows how many small shops use these fields.

## 5. Recommendation

### Takeaway
Use both: a shop-level setting decides whether delivery exists for the shop, and a one-line "Add delivery" control opens it per bill. Everything starts collapsed and empties after each bill. The app steps in only when the law needs an answer, whatever the setting says.

### Cited Findings
- Code basis: `null` already gives the shop-state result, so hiding is a frontend change for ordinary bills. — `BillScreen.tsx:200`; `LedgerService.cs:816-817`
- Legal basis: (ca) makes the shop's location the fallback, and Rule 46(e) forces an address at ₹50,000. — [WB Circular](https://comtax.wb.gov.in/GST/GST_Trade_Circulars/WBGST_TC_3_2024_20240708.pdf); [Rule 46](https://gstzen.in/a/tax-invoice-cgst-rule-46.html)
- Market basis: transport fields are switched on in settings. — [Vyapar](https://vyaparapp.in/videos/how-to-add-transport-details); [Marg](https://care.margcompusoft.com/margerp/inventory/151723/1/How-to-disable-ask-transport)

### Inferences

**The design**
- **Shop setting:** Settings, "We deliver goods" (Hindi: "हम माल भेजते हैं"), owner only. A new field on the shop, returned in `ShopSettingsDto`.
- **Bill screen, setting off:** no delivery row at all, unless a trigger below fires.
- **Bill screen, setting on:** one row, "+ Add delivery", under the cart. Tapping opens the section:
  - State (only for a regular GST shop on a plan with GST), defaulting to the shop's state
  - Site or delivery address
  - Vehicle no., optional
  - The e-way note, shown only when the section is open
  - Save as delivery challan, for trades with challans, on a plan with `trade`
- **When closed after filling:** show a summary such as "Delivery: Gujarat · Mansarovar plot 12 · IGST", with a tap to change. Filled data must never be invisible.
- **Stay outside the section:** credit-limit warning, painter, tinted line. These are not delivery items. — `TradeBill.tsx:80-84`, `:106-120`

**Triggers that show the delivery row or a prompt, even with the setting off**
1. A customer whose saved state differs from the shop's: open with that state chosen, and show the IGST line.
2. An other-state GSTIN buyer: read-only line "Place of supply: Delhi (from GSTIN), IGST".
3. A GST bill of ₹50,000 or more to an unregistered buyer with no address: prompt before saving. Do not block a sale at first; let the shop add the address or continue, and keep the print warning.
4. A composition shop entering an out-of-state delivery: explain it is not allowed. This needs a way to enter it, so it only applies if the shop has delivery on.

**Per shop type**

| Shop type | Setting default | Fields when opened |
|---|---|---|
| building_materials | On | State, site, vehicle, e-way note, challan |
| hardware, electrical, woodwork (includes furniture) | On | State, site, vehicle, e-way note, challan |
| paint | Off | State, delivery address, vehicle, e-way note |
| kirana, sweets, toys, clothes, medical, sales_service, other | Off | State, delivery address, vehicle, e-way note |
| water_supply, dairy | Off | Delivery address only; state only if a GST shop turns it on |
| beauty, restaurant, lodge, banquet | Off, and setting hidden | None: services, so "Delivered to" should not appear. Check section 12 separately |
| Any composition shop | As above | No state picker; site and vehicle only |
| No GSTIN, or plan without `gst` | As above | No state picker |

Base the check on `types` including extra types, in one shared helper, so that the panel, Transport buttons and setting agree. "On" still means collapsed, so the owner's request is met for trade shops too.

**What to remember between bills**

| Item | Remember? |
|---|---|
| Shop setting | Yes, on the server |
| Open or closed state of the section | No; closed on every new bill, unless a trigger applies |
| State, site, vehicle from the last bill | **Never across bills.** Clear on save, hold, resume, challan save and customer change |
| Customer's state | Yes, a new customer field, set once |
| Customer's sites | Yes, as today, offered as suggestions and not prefilled |
| Held bills | Yes, store state, site and vehicle with the held bill |
| Painter | Keep today's behaviour |
| Vehicle numbers | Optional later: suggest the shop's recent ones; do not prefill |

**Build order**
1. Frontend: collapse, shop-type helper, plan checks using `useGstBilling` and a `trade` check, and clear state on hold, resume and challan save. Fixing the leak (defect 2) must ship with or before the collapse.
2. Backend: return the effective place of supply and buyer state to the bill screen, so that the amber line tells the truth (defect 1).
3. Add the shop setting and customer state.
4. Add place of supply and vehicle to challans (defect 4).
5. CA decisions: whether a chosen delivery state should override the GSTIN state, the challan "bill later" flow, and the e-way wording.

**Risks**

| Risk | Result | Control |
|---|---|---|
| Hidden state leaks from a held or earlier bill | Silent wrong tax | Clear in every path, and show the summary line |
| Shop forgets to open delivery for an out-of-state sale | CGST + SGST on a sale that should be IGST; correcting it needs a credit note and rebill | Customer state trigger, summary on the bill, setting text |
| Saved address in another state but no state on the bill | Printed address and tax disagree under (ca) | Customer state field and trigger |
| Address added after saving a large bill | Address read live changes the printed bill while tax stays fixed | Prompt before save; consider saving an address copy on the bill |
| Contractor site entry drops once collapsed | Weaker site-wise khata | Show "last: Mansarovar" on the row for customers with sites; measure site fill rate before and after |
| Vehicle or e-way note missed | Shop moves goods without a needed e-way bill | Open the note on large bills for delivery shops; the app does not generate e-way bills, so the duty stays with the shop |
| Extra triggers annoy counter staff | Slower billing | Only trigger on the listed conditions; watch `entrySeconds` |
| Existing shops lose a familiar field | Confusion | For a shop that has used non-default Delivered to, site or vehicle before, default the setting to on during migration |
| Law remains unsettled | Counter sales and Circular 209 are argued | Have a CA sign off the table in section 2 |

### Gaps
- No user testing supports the choice of triggers or wording.
- A credit-note route for correcting place of supply was not checked in detail.
- How many shops have used a non-default state, site or vehicle is not known; a database query would answer this before migration.
