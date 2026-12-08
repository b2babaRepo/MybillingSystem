# Marg vs app: hardware shop, hands on

Test company in Marg ERP AI+ (Silver trial): **TEST HARDWARE SHOP** (code TEHASH), Jaipur, Rajasthan, dummy GSTIN, FY 2026-27. No password was set. No other Marg company was changed.

## 1. Company setup in Marg

- Business type list has no hardware, sanitary or paint option. It offers pharmacy, grocery, garment, mobile and ply/carpet (feet/metre-wise). I picked BILLING [GENERAL].
- Working style picked: Secondary (Batch/MRP/Size/Serial).
- Main screen buttons become Bill-Retail and Bill-Wholesale.
- The trial allows vouchers on 7 days only ("Vouchers entered for 1 days / Limit upto 7 days").

## 2. Item masters in Marg

| Item | Unit | Conv.Box | GST | MRP | P.Rate | Rate-A / B / C |
|---|---|---|---|---|---|---|
| TEST CPVC PIPE 1IN | PCS | 10 | 18% | 350 | 220 | 320 / 290 / 270 |
| TEST CEMENT OPC | BAG | 50 | 28% | 430 | 360 | 410 / 395 / 385 |
| TEST WIRE 1.5MM | COIL | 90 | 18% | 2400 | 1600 | 2100 / 1950 / 1850 |
| TEST EMULSION 20L | BKT | 0 | 18% | 5200 | 3900 | 4800 / 4500 / 4300 |
| TEST WASH BASIN | PCS | 0 | 18% | 2800 | 1700 | 2500 / 2300 / 2200 |

What I saw:
- **One unit per item.** The second unit is a number, Conv.Box (pieces per box), not a named second unit. So "box of 10 pipes" fits, but "bag = 50 kg" and "coil = 90 m" are only numbers; they can't be billed as kg or metre from this screen.
- **Three party price levels**, Rate-A, Rate-B and Rate-C, sit on the item itself.
- **GST split:** you type SGST and Marg fills in CGST and IGST. Only 0, 5, 12, 18 and 28 are accepted. Typing 9 into CGST alone gave "Tax% not allowed".
- **HSN check on every save.** Each save without an HSN shows "TAX ERROR: Item Tax 9+9% / HSN/SAC Tax 0+0%". You click OK and the item still saves.
- **Typing is fiddly.** Keys typed too fast landed in the wrong field: "BAG" ended up in front of the item name. A second save of the same name is blocked with "Already Exist!".
- **The list hid items.** Right after saving, the item list showed only 2 of the 5 items. Pressing Home showed all of them.

## 3. Customers in Marg

- **Retail customer.** On Bill-Retail you type a mobile number. A new number opens a small Customer Master: name, address, PIN, date of birth, anniversary. It has no GSTIN, credit limit or rate field. I used dummy mobile 9000000011 for TEST RETAIL CUS.
- **Credit customer.** On Bill-Wholesale, F2 in the party list creates a ledger under Sundry Debtors. A long form opens.
  - Ledger type REGISTERED makes GSTIN mandatory. For a party without one, you switch it to UNREGISTERED.
  - Party types on offer: Registered, Composition, Unregistered, SEZ, RCM compulsory, GST reversal, Related.
- **Party sub-menu.** Once a party is saved, a menu opens for it:
  - Ledger detail, Other detail, SMS/email/geo, Bank, UPI.
  - Company discount, Special rates, Copy dealings, Biodata, Auto credit limit, GSTN verification, Find customer.
- **Other detail** for TEST CONTRACTOR:
  - Sales rate: one of seven levels, A-Rate to G-Rate. I set B-Rate.
  - Credit days 30. Interest defaults to 24%.
  - Credit limit in rupees, number of bills and days. Its action is Only Indicate, Follow Strictly or Stop Billing. I set ₹50,000 with Follow Strictly.
  - Also there: item discount A/B/C, collection days, payment limit, bank rebate.
- **Special rates** (per party, per item): you can pick all items or a company, group or category. Each item row shows the party's general rate (its B-rate) and a Special net rate and discount. I set cement to ₹380 for TEST CONTRACTOR.

## 4. Bills in Marg

**Bill A000001, cash, Bill-Retail.**
- TEST RETAIL CUS: 12 pipes × 320 and 2 bags of cement × 410.
- Payment mode was MULTI and switched to CASH.
- Rates are before tax, with GST added on top: ₹5,580.80, rounded to ₹5,581.
- Stock was nil, but the sale went through (shown in red). Negative stock is allowed by default.
- The footer counts BOX and PCS separately.
- No warning that the cement rate plus 28% GST (₹524.80) is above the item's MRP of ₹430.
- After Save, a print-copies prompt opens. Esc skips printing and the bill stays saved.

**Bill A000002, credit, Bill-Wholesale, TEST CONTRACTOR.**
- The rate column header changes to **RATE-B** for this party.
- Cement came in at the **special rate of ₹380** without being typed.
- A "Net loss" popup compared the rate with cost.
- Adding the basin gave the alert "Limit Cross 50000 Exceed 4068". After OK, the bill **still saved** with Follow Strictly. Stop Billing is presumably the option that blocks; I didn't test it.
- On save, "E-Way Bill Required for this Bill!" appeared because the bill is over ₹50,000.
- Total ₹54,068. The party now shows ₹54,068 Dr.

**Order to challan to bill.**
- **There is no Quotation entry** in the Transactions → Sale menu for this business type. That menu has:
  - Retail and Wholesale, each as Bill or Challan.
  - Counter sale, Modify bill, Modify challan, Party transaction.
  - Promised order, Hold items on billing, Loss on bills, Live credit limits, Missed opportunities.
- **Sales order OS000001** (Transactions → Sales Order → Wholesale): TEST CONTRACTOR, 50 pipes at the B-rate of ₹290, ₹17,110. The header asks for the party's order number, order date and delivery date.
- **Challan CA000001:**
  - Opening the party showed "CREDIT LIMIT Exceed! 54068 BALANCE… Allowe Billing?" with Yes/No. Yes went on.
  - A "Pending Orders" window then listed OS000001. Clicking Pending didn't load its lines, so I typed the item again.
  - Adding the item showed "Limit Cross 50000 Exceed 21178".
  - The challan already lowers stock (pipe stock went to −62) and the party balance (₹71,178).
- **Bill A000003** (Bill-Wholesale):
  - The same "Allowe Billing?" question came first.
  - Then "Pending Challans Sale" listed CA000001 with Pending / Select / All / Amount / Date / No. buttons.
  - All → challan loading screen with tick marks → Esc loaded the line, marked #.
  - Saved for ₹17,110. The party stays at ₹71,178, so the challan was not counted twice.

## 5. Supplier and purchase in Marg

- F2 in the purchase party list offers these groups: Cash-in-hand, Sundry Creditors (E-commerce), (Manufacturers), (Suppliers). So companies and dealers are separate groups. I made **TEST PIPE CO** under Manufacturers, unregistered.
- The supplier form adds "Hold Payment (if GSTR1 not upload)".
- **Purchase P000001.**
  - Header: supplier bill no INV51 and date. "Import → F10 Online, F11 Scan QR Code" is offered for pulling a supplier's bill in.
  - Bill type turned to **LP 0%** by itself because the supplier is unregistered, so no input GST.
  - An "HSN Not Found" toast appeared when the item was picked.
  - 100 pipes at ₹220 = ₹22,000.
  - At the end, Marg asks for the supplier's **bill value** to match totals. The BILL LEVIES box asks for cash paid and **land cost** (freight added to cost).

## 6. Cheque / PDC in Marg (partly done)

- Accounts → P.D.Cheques/Cash (Alt+Q) opens "CHEQUE/CASH Receipt".
  - It is a grid of bill no → party, PDC/DD no, dated, amount and SHORT.
  - It shows Pending, Return, PDC, Cash and Short totals.
  - Keys: F2 Load, F3 Any, F4 Ledger, F5 O/s, F6 S/Return.
- Typing "A-2" didn't load the bill.
- F3 went into **bill alteration** of A000001. I left it with Exit and changed nothing.
- F4 → Debtors only opened the debtor ledger list.
- On the party list, F8 = PDC says "No Pending Cheques". The party's side panel shows its open bills with age: A000002 ₹54,068 and A000003 ₹17,110. It also shows turnover ratio and average collection days.
- **I didn't manage to save a PDC.** The screen wants a bill-wise keyed entry I couldn't work out without the manual.

## 6a. Sale return in Marg

- In this business type the main-screen button is still **"S/R Expiry"**. It opens a **"Waste Receive Entry"** screen. Its entry number is a credit note, CNB00001.
- **Bill Details box:**
  - To be issue replacement: No.
  - Rate: defaulted to **D-Rate**, not the party's B-Rate.
  - Return of bills: Multiple. A side panel lists the party's bills A000003 and A000002.
  - **Reason is mandatory** ("REASON Must!"). I typed BROKEN.
  - Calculation type: "9 All Inclusive".
- **Previous sale shown:** after picking the wash basin, a strip showed this party's earlier sale of the item (bill A000002, qty 2, ₹2,300, net ₹2,714, GST 18%) and filled in ₹2,300.
- **Save options:** Bill/CR/DR Note, Others, Challan, or "Personal [no A/C post]". I chose credit note.
- **Result:** 1 basin returned, ₹2,300 GST-inclusive. The contractor fell from ₹71,178 to ₹68,878 Dr.
- **Print risk:** an extra Enter went past the copies prompt and opened a "Save Print Output As" PDF dialog. I cancelled it, and no PDF was saved. In Marg a stray Enter after Save can start a print.

## Where I stopped (8 Dec 2026, second pass)

**Done in Marg:**
- 5 items.
- 1 retail customer and 1 credit customer, the credit one with B-rate, a ₹50,000 strict limit and a special cement rate.
- 1 supplier.
- Sales order → challan → bill.
- A cash bill and a credit bill.
- A purchase.
- A sale return.

**Not done in Marg:**
- Purchase order and purchase return.
- Saving a PDC.
- Godown transfer.
- Stock, outstanding and GST reports.
- Plumber and painter customers.
- Steel item and brands.

After the return, Marg was left on an empty second return entry (CNB00002, "Party Detail" box) that didn't respond to keys, so I stopped there. Nothing was saved in it. Closing it with "Exit without save" is safe.

The app side is in section 7, written by the parent session.

## 7. The same flows in our app (8 Dec 2026)

Run on localhost against today's code (backend on port 5278, frontend on 5178), in the electrical test shop "Demo Electricals". I gave that local test shop a test GSTIN so its bills carry GST. Most steps went through the app's own API in the signed-in page; the party rate was also checked on the bill screen.

| Flow | Marg | Our app | Who's ahead |
|---|---|---|---|
| Items with a second unit | Conv.Box is only a number | Base unit can be metre, kg or bag; a pack (box of 10, coil of 90 m) with its own pack price. Wire sold per metre | App |
| GST rate | Took 28% for cement (old rate) | 18% for cement, as since 22 Sep 2025 | App (the rate is typed by the shop in both) |
| Price above MRP | No warning (cement ₹524.80 against MRP ₹430) | Refused: "TEST CEMENT OPC has MRP ₹430: the price can't be above it." | App |
| Selling without stock | Allowed, shown in red | Allowed, with a "Not enough in stock" note | Same |
| Party special rate | Cement at ₹380 for the contractor without typing | Same: cement came in at ₹380 on the bill screen after picking the contractor | Same |
| Rate levels | A to G on the item, B-rate per party | Contractor and dealer groups as a % off, batch rates A/B/C, a customer discount %, party item rates | Marg has more fixed levels; app has more ways |
| Credit limit | "Follow Strictly" warned but still saved a bill past ₹50,000 | Mode "stop every bill" refused the bill: "This bill takes the customer past their ₹50000 credit limit…" | App |
| Quotation | No quotation entry for this business type; sales order instead | Estimate → two part challans (site "Shiv Nagar site", vehicle number) → one tax invoice of ₹15,500 | App |
| Challan and khata | Challan lowered stock and raised the party balance; the bill didn't count it twice | Challan lowered stock only; the khata went up at the invoice (₹3,800 → ₹19,300) | Same result, different moment |
| Site-wise view | Not seen | Per-site totals: Shiv Nagar site, 1 bill, ₹15,500, no open challans | App |
| Purchase order → purchase | Purchase done; PO not tried | PO, then purchase INV51 against it; freight ₹500 spread into cost (₹220 → ₹225 landed) | App (land cost is in both) |
| Unregistered supplier | Bill type turned to LP 0% by itself | Not tested | — |
| Post-dated cheque | Couldn't save one | Saved: cheque 004512, SBI, dated 23 Dec; listed as pending ₹10,000 | App, with one catch: the cheque lowered the khata at once, before its date |
| Sale return | Not done | 5 pipes back on the invoice: credit note ₹1,550, khata ₹9,300 → ₹7,750, stock back | App |
| Purchase return | Not done | 4 pipes back to the supplier: stock went down. The amount owed stayed at ₹22,000 until a supplier credit note is entered (a second step) | Works; two steps |
| Godown transfer | Not done | New godown, 10 pipes moved; the bill screen then offers "Goods given from: Shop / TEST BACK GODOWN" | App |
| E-way bill reminder | "E-Way Bill Required" popup over ₹50,000 | E-way bill JSON is a button on the bill; no popup. A ₹3,800 bill was refused for the file (under the limit and no buyer address) | Marg reminds; app makes the file |
| Painter / electrician | Not seen on the bill | "Painter / electrician / carpenter" picker on every bill | App |
| Reports | Party side panel shows bill ages, turnover ratio, average collection days | Dues with 0–7, 8–30, over-30 buckets per customer; GST month: sales ₹24,220, taxable ₹20,525.43, CGST ₹1,847.28, SGST ₹1,847.29, no warnings; stock health; routes | Even |

What this changes in the build order (reports/Marg vs app hardware shop gaps.md):
- **Post-dated cheques exist.** Step 3 becomes a smaller fix: a cheque dated ahead should not lower the khata until its date (or show "due after cheque" separately).
- **E-way bill:** add Marg's reminder on saving a bill over ₹50,000.
- **Purchase return:** consider entering the supplier credit note in the same step.
- Everything else in that build order stands. Brand field, quantity slabs and colourant deduction were not testable because they don't exist yet.

Test data left in the local test shop: 5 TEST items, TEST RETAIL CUS, TEST CONTRACTOR (limit ₹100,000, cement ₹380), TEST PIPE CO, TEST BACK GODOWN, and the bills, challans, cheque and returns above. Nothing in Marg or production was changed by this part.
