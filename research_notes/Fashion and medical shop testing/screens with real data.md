# Fashion and medical shop screens with real data (hands-on, localhost)

Test run 13 Nov 2026, built-in browser, http://localhost:5173 (API :5274). Shops: "QA UI medical 2941" (9016722204) and "QA UI clothes 2941" (9000646894). "Source" means a screen I used myself. The medical flow was finished. The clothes flow was stopped partway through the first bill (see Gaps).

Data created: medical shop: items Azithromycin 500 mg and Paracetamol 500 mg (from Suggested); supplier "Shree Pharma Dist"; supplier bill SP-101 (10 x Azithromycin at ₹60, batch AZ2611, expiry 2027-08, MRP ₹120); Azithromycin set to Schedule H1; cash bill 2026-27/0001 for ₹120. Clothes shop: GSTIN 08ABCDE1234F1Z0 saved in Shop settings; items Men socks, Handkerchief, Men jeans (8 sizes) and Formal shirt (6 sizes) from Suggested; nothing billed yet.

## Billing screen (clothes): two items, discount, split, card, khata; print; day book / cash book / khata

### Takeaway
I could not finish this flow. Two real problems block a clothes shopkeeper early: suggested clothes items are saved under Hindi names in the English app, so an English search finds nothing, and every item starts with no price.

### Cited Findings
- **[High] Suggested clothes items are saved with their Hindi names in the English app.** Steps: clothes shop, Items → Suggested → + Add on "Men jeans" (the card shows "Men jeans / पुरुष जींस"). Expected: item named "Men jeans". Actual: the item list, bill tiles, size picker and bill line all show "पुरुष जींस". The same happened for Formal shirt, Men socks and Handkerchief. The medical suggestions kept their English names. — [Source](http://localhost:5173/#/items). Likely in the suggest/add code behind ItemsScreen (frontend/src/screens/ItemsScreen.tsx) or the master-item API (/v1/master-items/suggest).
- **[High] Bill search in English finds nothing for these items.** Steps: #/bill, type "jeans". Expected: Men jeans. Actual: no results ("Tap items to add them."). The shopkeeper must tap the Hindi tile instead. — [Source](http://localhost:5173/#/bill), frontend/src/screens/BillScreen.tsx
- **[Medium] Suggested clothes items have no price and no stock.** In the size picker every size shows "No price · Out". The bill then blocks saving with "Enter a price for every item before saving." The shopkeeper has no way to set prices for all sizes at once from here, and tapping the style name on Items did not open an edit screen. So a "price below list" discount cannot be tested until each size has a price. — [Source](http://localhost:5173/#/bill)
- **[Low] Clicking a style tile on the bill sometimes did not open the size picker.** The first click on "Formal shirt" did nothing; the second click opened it. After I picked size 40, only "Jeans 32" was on the bill; the shirt line was not added. I did not have budget to repeat this, so treat it as not confirmed. — [Source](http://localhost:5173/#/bill)
- **[Low] The "Leggings" suggestion uses an egg icon (🥚).** — [Source](http://localhost:5173/#/items)
- Good: jeans come with sizes 28–42 and the shirt with 38–46 as separate size variants. With a GSTIN set, the bill offers "GST bill (tax invoice)" or "Bill without GST" and says "prices include GST". — [Source](http://localhost:5173/#/bill)
- Shop settings: the clothes shop's "Type of shop" is correctly set to clothes (`select` value "clothes"). This answers the open question from the earlier notes. — [Source](http://localhost:5173/#/settings)
- **[Low] The bill is cleared when you leave the Bill screen.** In the medical shop, I added an item, went to the item page and came back: the bill was empty. — [Source](http://localhost:5173/#/bill)

### Gaps
- Not done: split cash + UPI, card bill, khata bill, the print preview (shop name, GSTIN, tax table), and checking the Day book, Cash book and khata against the bills.

## Buying flow (clothes): order → goods in with damage → supplier bill with freight; do the screens agree?

### Takeaway
Not tested in the clothes shop. Seen in the medical shop: the supplier page has "Orders to this supplier + New order", "Goods came, bill not yet + Goods came", and a supplier bill with a "Freight and other charges" field.

### Cited Findings
- **[Low] The Add supplier form has two unlabelled inputs** (no accessible name), and GSTIN is not asked when adding a supplier. — [Source](http://localhost:5173/#/suppliers)
- **[Low] GST rate lists disagree.** The supplier bill offers 0/5/12/18/28/40%, but the item's GST rate offers only Not set/0/5/18/40%. — [Source](http://localhost:5173/#/suppliers), item page #/p/{id}
- After saving supplier bill SP-101 (₹600, no GST picked): "You owe suppliers ₹600" (0–15 days), the supplier shows ₹600 we owe, "Items from this supplier: 10 pc came in 1 delivery · ₹60", and the item's Stock account shows In 10 / Closing 10. All of these agree. — [Source](http://localhost:5173/#/suppliers)

### Gaps
- Draft order, place order, goods-in with a damaged unit, a bill made from the receipt with freight, and checking Orders placed, Goods to come and the Stock statement: not done.

## Medical: batch/expiry/MRP on supplier bill; H1 sale; H1 register; batch stock

### Takeaway
This works from end to end. Batch, expiry month and MRP are taken on the supplier bill. Once the item is set to H1, the bill asks for doctor and patient details and the H1 register lists the sale with its batch and expiry. The main gap is that no medicine comes pre-marked as H1.

### Cited Findings
- The supplier bill line shows Batch no., an expiry month input, MRP, Free (scheme) and Trade discount % once a medicine is picked. — [Source](http://localhost:5173/#/suppliers)
- **[High] Suggested medicines come with no drug schedule.** Azithromycin (a Schedule H1 antibiotic in India) was added from Suggested as "Over the counter (no schedule)". So the first bill sold it with no prescription prompt. The shop must find "Drug schedule" on the item page themselves. — [Source](http://localhost:5173/#/bill), frontend/src/screens/ProductScreen.tsx
- After I set Schedule H1, the bill shows a "Sch H1" tag and the message "Schedule H1/X: enter the doctor (with address) and patient". It asks for doctor's name, reg. no., address (needed), patient's name and address. **[Low]** These five inputs have no accessible labels. — [Source](http://localhost:5173/#/bill), frontend/src/screens/BillScreen.tsx (lines ~304–310, 849)
- The sale price came from MRP (₹120). The bill was saved: "Saved ₹120 · Paid ₹120 in cash". — [Source](http://localhost:5173/#/bill)
- The H1 register lists: "Azithromycin 500 mg (strip of 3) × 1, 13/11/2026 · 2026-27/0001, Patient Ramesh Kumar, Doctor Dr Anil Gupta (RMC-4455), MI Road Jaipur, AZ2611 exp 08-27". — [Source](http://localhost:5173/#/medical/h1)
- Stock by batch, after choosing the medicine: "Batch AZ2611 · exp Aug 2027 · 9 left · MRP ₹120". This matches 10 bought minus 1 sold. — [Source](http://localhost:5173/#/medical/stock)
- **[Low] Stock by batch shows nothing until you choose a medicine.** There is no list of all batches in stock. — [Source](http://localhost:5173/#/medical/stock)
- **[Medium] Clothes fields appear on a medicine's item page.** Azithromycin's page shows "Style (one design in many sizes)", "Size", "Colour", "+ Add another size or colour" and "Kept in bags of". — item page #/p/{id}, ProductScreen.tsx

### Gaps
- No GST was set on the medical shop, so the tax on the medical bill was not checked.

## Hindi language

### Gaps
- Not tested (out of budget). The language is stored in localStorage key `grocery-khata.lang` (frontend/src/i18n.ts:60). The account menu showed only "Sign out" in my search; I did not find the language switch.

## Phone width (375px) bill screen

### Gaps
- Not repeated with real bill lines (out of budget). The earlier notes showed no sideways scroll on the empty bill screen.
