# Diversey dealer sales portal (eBizWiz CRM / "DERP")

Studied on 04 Dec 2026, logged in as a **distributor owner** (designation *DERP DISTRIBUTOR OWNER*) on
`indiacrm.solenis.com/ebizwiz`. The portal is **eBizWiz CRM by WinMax Technologies**, used by Diversey
(Solenis) India to run its distributor network. Everything below was read in **view mode only** —
nothing was added, edited, saved or deleted.

The point of this report: understand how a big brand makes its distributors report every sale back to
the company, and what Grocery Khata could learn or offer to distributors who must feed such portals.

---

## 1. The big idea in one paragraph

The company sells to the distributor at a **Distributor Price (DP)**. The distributor resells to hotels,
hospitals and facility firms (the end customers), often at a **lower negotiated rate** than the company's
list price (**ECP – End Customer Price**). Every such resale is typed into the portal as a
**Distributor Sale (secondary sale)** with the distributor's own invoice number. At month end the portal
turns those sales into a **Distributor Claim**: the company pays back the distributor the loss on each line
**plus a guaranteed margin (8%)**. The claim then climbs an approval ladder
(Distributor → TM → ASM → RSM → Finance) before money is credited.

So the portal is three things at once: **secondary-sales capture**, **distributor stock ledger**, and a
**price-support claim engine**.

---

## 2. Screen layout and common patterns

- Top menu: **Master · Order · Stock · Sales · Receipts · System · Reports · Logout** (the distributor sees a
  trimmed version; the full menu also has Marketing & Target, Inquiry, Quotation, Contracts, Service).
- Header shows **Office** (the distributor is itself an "office"), **User**, and today's date.
- **Quick Search** bar on every page: pick a document type (Call, Contract, Distributor Sales, Order Placed,
  Order Received, Receipts, Stock IN, Stock OUT, Warranty), a field (Trn No, date from/to, party,
  salesman) and a value → list of matching records.
- **Related Links** dropdown on every record: "360° view of current party", "Outstanding payments for
  current party", "All stock-in for current party", etc. — jump from one document to everything linked.
- Every document follows the same life cycle: **Entry → Checks → Approval → Reports**
  (e.g. *Distributor Sales*, *Distributor Sales Checks*, *Distributor Sales Approval*, *Sales Reports*).
- Lists show **Edit · View · Print · View-Doc** icons per row.
- Field colour code (legend at bottom): red bar = mandatory; green = mandatory lookup (type first letters
  + TAB); blue = optional lookup; orange = display-only.
- Home dashboard: type (Users / Operations / MIS), period, designation, user, optional graph.
- Built for IE 6 at 1024×768 — old ASP.NET WebForms. Slow, many postbacks, no mobile view.

---

## 3. Document types (transactions) and their key fields

### 3.1 Place Order (distributor → company purchase order)
- Trn No, Trn Date, **Order Type** (On Office), **Order To** (which warehouse/office),
  **Order Pl. Type** (Fresh / Against Order Received).
- Distributor PO No + Date, Company OR No, Currency, Remarks (special order), **Chemical Order** flag,
  "Show pending parts of service calls".
- **Order Status** tracked: Not Received → Part Delivery Under Transit → Part Delivery →
  Full Delivery Under Transit → Fulfilled / Cancelled.
- Related: Receive Order, checks and approvals for both placed and received orders.

### 3.2 Stock In (Goods Receipt)
- **Stock In From**: Party / Office / User.
- **Stock In Is**: Fresh / Against Order Placed / Against Sales Return / Against W(arranty) Sales Return /
  Against Stock Out / Against Claimed Items.
- Company Invoice No + Date, Dispatch Mode (Courier / Road / Air / Sea), Dispatch Through, LR No + Date,
  Stock Received Date, Vehicle No, Expected vs Actual Delivery Date, Trn Total.
- Extra stock screens: Stock-In checks/approval, *Update Primary Sales Surcharge Amount*,
  *Update Transportation Details*, *Update Date Of Availability*, *Serial No Tracking*.

### 3.3 Stock Out (Challan), Physical Stock Taking, Write-off
- Stock Out = delivery challan (unbilled goods out); later billed "Against Unbilled Challans".
- **Physical Stock Taking**: Trn No/Date, Party, Ref No/Date, Remarks, then counted items.
- **Write Off Missing Quantity** to settle the difference after a count.
- **Stock Balance [Office-wise]** — search by item name/code and user.

### 3.4 Distributor Sales (the secondary sale — most important screen)
Header:
- Unique Trn No (e.g. IS1272), Trn No (SA261), Trn Date, **Party** (end customer), Party Contact.
- **Sales Type**: Fresh / Against Order Received / Against Unbilled Challans.
- Terms & Conditions, Sales Person, "From Regional Office" tick, Currency.
- Dispatch Mode, Dispatch Through, LR No/Date, Customer **P.O. No/Date** (even "whatsapp" is accepted as PO).
- **Distributor Invoice No, Distributor Invoice Amount, Distributor Invoice Date** — the distributor's own
  GST bill (from its own billing software) is quoted here.
- Remarks, **Trn Total**, Surcharge Total, GST on Surcharge Total.
- Buttons: **Items · Post Tax Charges · Payment Terms · Check List · Upload Doc** (attach the invoice copy).

Item line (each product):
- Item, Item Code.
- **Unit-of-measure conversion**: Item Master UOM, chosen Trn UOM, UOM Conversion Factor
  (sell in cases or in cans and it converts back).
- Trn UOM Master Rate, Discount %, Discount Amt, Trn UOM Order Rate, Trn UOM Qty, Trn UOM Item Total.
- Surcharge %, Surcharge Amount, GST on Surcharge.
- Same values converted to base UOM: **Master Rate, Discount %, Discount Amt, Distributor Sales Rate,
  Quantity, Item Total**.
- **TaxSet** per item, e.g. "S & C GST 18% HSN 34029051" (tax set = CGST+SGST pair with the HSN).
- Item description panel: Item Type, Category, Units, Class, **HSN Code**, **Min / ReOrder / Max level**.
- "Add Batch" per line (batch tracking).
- Saved lines list: Item · Item Code · Quantity · **Non-WS Rate** (non-warranty sale rate) · TaxSet.

**Check that runs automatically:** *"Distributor Invoice Amount Not Matching With DERP Invoice Amount"* —
the list flags any sale where the amount typed from the distributor's own bill differs from the total the
portal computed. (In the sale studied, Trn Total was ₹20,685.90 while Distributor Invoice Amt was left 0.00.)

### 3.5 Distributor Claim (monthly price-support claim)
Header: Trn No (DC10), Trn Date, **Claim Type** (Distributor Claim), Office (Diversey Head Office),
Ref No (distributor's own claim letter no., e.g. `JE/CLAIM/…/OCT/2026`), Ref Date, **Claim Period**,
Claim From / To Date (one calendar month), Claimed Amount, **OID Amount**, Remarks, Total Surcharge Amt.

Approval trail on the same screen (date, by, approved amount for each level):
**Distributor → TM (Territory Manager) → ASM → RSM → Finance**. Buttons: *View Claim Item*,
*Claim Is Sent*.

History seen: one claim per month (DC1 … DC10, Feb–Nov 2026), raised in the first week of the next month;
TM/ASM/RSM approve within about a week; Finance clears 2–4 weeks after raising.

Claim item grid (pulled automatically from that month's Distributor Sales):

| Column | Meaning |
|---|---|
| Trn No, Trn Date | the distributor-sale record (SA…) |
| Invoice No, Invoice Date | the distributor's own GST bill |
| Party | end customer |
| Item Code, Item Name | product (e.g. TASKI R2 / R5 / R6 2×5 L) |
| **Rate** | price the distributor actually sold at to the customer |
| **ECP** | company's end-customer list price |
| **Difference** | ECP − Rate |
| Qty | quantity sold |
| **Claimed Amount** | Difference × Qty |
| **DP** | distributor purchase price |
| **Margin %** | guaranteed distributor margin (8%) |
| **Margin Amount** | Rate × Qty × Margin % |
| **NCR Claim Amount** | the amount actually payable (net claim) |

**Formula worked out from the data (checked on 4 lines, exact to the paisa):**

```
ECP              = DP × 1.08                     (list price = DP + 8%)
Claimed Amount   = (ECP − Rate) × Qty
Margin Amount    = Rate × Qty × 8%
NCR Claim Amount = (DP − Rate × (1 − 8%)) × Qty
                 = (DP − Rate) × Qty  +  Margin Amount
```

Example: DP 2575, sold at 1889.28, qty 2.5 → NCR = (2575 − 1889.28 × 0.92) × 2.5 = **2092.16**.
Meaning: the company covers the full gap between what the distributor paid (DP) and the low price it sold
at, *and* still guarantees the distributor 8% on the selling value. The distributor can never lose money on
an approved special price — but only if every sale is entered correctly with the right invoice.

### 3.6 Receipts
Payment Receipt Entry: Trn No/Date, Party, **Deposit Bank** (from bank master), Ref No/Date, Terms & Cond.,
Remarks, **Amount Received**. Related link "Outstanding Payments for current Party".

### 3.7 Other modules on the menu (company side, mostly no rights for distributor)
- **Warranty Sales**, Reschedule PM (preventive maintenance) Visits, Contract Sign-Up Advice.
- **Contracts / AMC**: Contract Sales, schedule bills generate + print, renewal advice, AMC quotation.
- **Service**: Call Entry, Call Allocation, call sheets, Service Invoice Approval, Customer Feedback/Survey,
  service routes, Search Serial Number, Warranty Claim Approval, Global Pending Calls, Repair Estimate.
- **Inquiry / Quotation**: inquiry entry, daily sales call update, My Diary, cold call / tour plan,
  allot customers to sales distributor.
- **Marketing & Target**: campaigns with budget/expense, **Sales Target** by office and by user
  (period + items), Sales Summary entry.

---

## 4. Masters (setup data)

- **Location**: Currency, Exchange Rate, Country, State, City, **Route (office-wise)**, Zone.
- **Party**: Party Type (**Sector** — a long industry list: hotels/F&B sub-sectors, healthcare, education &
  government, laundry, facility management, retailer, wholesaler, dealer, distributor, competitor…),
  Party Profile (group), Party (title, name, ARC party Yes/No…), Bank,
  **two-step customer approval** (1 by TM, 2 by CS team), mass update of party / sector manager / type,
  International Code.
- **Item**: Item Type, Category, Import Surcharge %, Units, Items [Models and Spares],
  **Item Opening Balance (office-wise)**, **Change Item Levels (min/reorder/max)**, **ARC Prices**
  (annual rate-contract prices), **UOM Conversion**, Upload Item Opening Balance,
  **Import Distributor Margin %**, Deactivate Items in Bulk.
- **Terms**: Payment Term, Contract Payment Schedule, Terms & Conditions Set.
- **Taxes**: Pre-/Post-Tax Charges, Taxes, **Tax Set** (bundle of taxes picked per line).
- **Checks / Check List**: reusable checklists attached to documents before approval.
- **Office**: Office Type, Office (each distributor is an office), Allot/Transfer Serial No to Office,
  Mass Update **OID Amount**.
- **Users and Rights**: Roles, Designation (user type), Users office-wise, approval, bulk update
  "distributor owner reporting to" (which TM the distributor reports to).

---

## 5. Reports

Distributor's report builder (*Reports → Distributor Report*) is a 7-step wizard:

1. Module (Master / Order / Sales / Stock)
2. Report
3. Type (Report)
4. Users (with "under" = include subordinates)
5. Offices (current / all / named warehouses and regional offices, "under")
6. Conditions (field, operator equal / less / greater / contains…, value, AND / OR / brackets)
7. Date range (date field, between, from/to), Graph / Colour / Auto-filter → **Export to Excel** or
   **View in Browser**; queries can be **saved** and re-used ("Query List").

Reports available to the distributor:
- Master → **Distributor Party**
- Order → **Order Place Register**, **Order Received Register**
- Sales → **DERP Distributor Claim Register**, **Distributor Sales Register**
- Stock → **DERP Stock Current Status**

All other report menus (All Reports, Sales Reports, Stock Reports…) say *"You have no rights on Reports"*
for the distributor login.

System menu: Default Settings, Email/SMS alerts, Email/SMS broadcast, Change Password.

---

## 6. Pain points seen (opportunity for Grocery Khata)

1. **Double entry.** The distributor bills the hotel in its own software, then re-types the same bill
   (party, items, rate, qty, invoice no., amount) into the portal. The "invoice amount not matching" check
   exists only because of this re-typing.
2. **Claims depend on perfect secondary-sales data.** A missed or wrong sale = lost claim money.
3. **Distributor can't see its own reports** beyond 6 registers; no profit view (claim + margin vs cost).
4. **Old IE-era UI**, no mobile, many postbacks, lookups need "type + TAB".
5. **Claim money arrives 3–5 weeks later** — distributor needs to track "claim receivable" in its own books.

## 7. Ideas we can take into Grocery Khata (distributor / FMCG-dealer mode)

Ordered by value:

1. **Brand claim tracker.** Per brand: store DP, ECP (or list price) and margin % per item. When a sale is
   billed below ECP, compute the claimable amount on the bill itself using the formula above
   (`(DP − Rate×(1−m)) × Qty`), and show a monthly **Claim Statement** (same columns as the portal) ready to
   upload/attach. Track claim status: Raised → TM → ASM → RSM → Finance → Credited, and post the credit
   note against the brand's supplier ledger as a **claim receivable**.
2. **Secondary-sales export.** One-click export of a month's sales for a brand in the portal's column order
   (party, invoice no/date, item code, UOM, qty, rate, discount, tax set, total) so the distributor copies
   instead of re-typing. Keep the brand's **item code** on our item master for this.
3. **Invoice-vs-portal match check** inside our app: total by invoice, so the distributor can confirm each
   portal entry equals our bill.
4. **Sales type on bills**: Fresh / Against Order / Against Challan — we already have challans; link the bill
   to the challan and to the customer PO (no/date; "WhatsApp" as a valid PO source).
5. **Purchase-order status ladder** for orders placed on the company: Not Received → Part in transit →
   Part delivered → Full in transit → Fulfilled / Cancelled, with LR no., vehicle no., expected vs actual
   delivery date on the goods receipt.
6. **Stock-in reasons**: Fresh / Against PO / Sales Return / Against Stock Out / Against Claimed Items —
   useful labels for our stock ledger.
7. **UOM conversion on the bill line** (sell in case or piece, store in base unit) and per-item
   **min / reorder / max levels**.
8. **Tax Set** = one pick that carries GST rate + HSN for the line (we do this via item GST; good to show
   the combined label on the line).
9. **Customer sector** (hotel, hospital, education, F&B sub-types…) and **route** on parties for sales
   analysis by segment.
10. **Physical stock count + write-off** as a two-step flow with a reference number.
11. **Approval ladder pattern** (Entry → Checks → Approval) for big actions such as discounts above a limit
    or credit notes — fits our staff-roles/approvals work.
12. **Saved report queries** with field/operator/value conditions and Excel export.

---

*Source: live read-only walk-through of the distributor login. Customer names and amounts seen in the
portal are the distributor's private business data and are not copied here beyond the worked example.*
