# Hands-on: Marg ERP AI+ (Silver, trial), 9 Dec 2026

Company made: TEST JEWELLERS (Jaipur, Rajasthan, made-up GSTIN), business type JEWELLERY.

## Company creation
- One form: name, 3 address lines, phone, branch code, country, state, Business Type (list includes JEWELLERY, PHARMACY, GARMENT, MOBILE...), Working Style, GSTIN, licences, jurisdiction, Registered/Composition, Tax Structure, Valuation, FY, password.
- After opening: "Marg Wallet not registered" popup, ads on every screen, "Vouchers entered for 1 days / Limit upto 7 days" trial banner.

## Today's Gold Rates (Masters > Rate & Discount Master > Gold Rates & Makings)
- Only 4 numbers: Gold sale, Gold purchase, Silver sale, Silver purchase. Then a grid of sale/purchase rate per item GROUP.
- No rate per karat. Karat comes from the line's purity %. The rate typed is a fine (24K) rate.
- Other menu items there: Making Charg/Polish -> General, -> Party; Diamond/Stone Rates -> General, -> Party.

## Item master (Ctrl+I)
- Group, Code, Item, Barcode, HSN, SGST/CGST/IGST (we set 1.5/1.5/3), Unit, Diamond/Stone Y/N, Type (Ornaments-Gold, Ornaments-Silver, Finish-Gold, Finish-Silver, Raw-Gold, Raw-Silver, Diamond, Stone), Rate (Cur.Rates/Fix), Margin%, Making + Charge on (GM, GWT, Set, Pkt, Pcs, %), Polish + Charge on (%, Wght, Net, Pkt, GM), Extra Goods (amount, name, weight), Purity %, Ref. wise stock, Discount, Job HSN with its own GST (we set 2.5/2.5/5), Photo.
- Item list shows stock columns: Set, Diamond wt, Stone wt, Gross wt, Pure wt.

## Sale bill (Transactions > Sale)
- Grid: Description, Set, Diamond, Stone, Gross, Pure%, Pure, Rate, Amount. Totals: Amount, Making, Extra goods, SGST, CGST, Value of goods, Discount, GST, Invoice value.
- Typing in the item cell is read as a BARCODE first ("Barcode not found"); "+" opens item search.
- With Ref. wise stock on, it asks for a tag ("Ref."). With no stock it says "No Ref. Found" but still lets you sell; the sold piece gets an auto ref GO000001 and stock goes to -1 / -10.2 g (negative stock allowed by default).
- Line window ("Description"): Sets/Pcs, Rate (F3), Gross wt, Purity (% or Crt), Less Weight (Both), Diamond pcs/wt, Stone pcs/wt (Crt) + amount, Making type + value + amount, Polish type + value + weight, Extra goods, Disc (All), Net wt, Pure wt (F2), Less by, Description, Narration, Order No., Advance, Metal Advance, O.Rate.
- Item defaults (making 450, polish 8, purity 91.6) and today's rate did NOT fill in on the line; all typed by hand.
- Worked: 10.2 g gross, 91.6% -> pure 9.343 g. Polish 8% of gross = 0.816 g ADDED to pure weight -> 10.159 g. Metal = 10.159 x 7150 = 72,636.85. Making 450 x 10.2 = 4,590. Value 77,226.85. GST 3% on the whole value incl. making (1,158.40 + 1,158.40). Invoice 79,543.65.
- So Marg sells at fine weight x fine rate, with wastage as extra fine weight. One GST rate (3%) on everything.

## Old gold in the sale bill
- Shift+8 (*) on a blank line opens a mode list: Sale, S/Return, Bhav Metal-Rs, Bhav Rs-Metal, Purchase. Sale return and old gold are lines inside the same sale bill.
- Purchase mode line window: Sets, Gross, Testing (weight lost in testing), Making, Polish, Extra goods, Disc, Net wt, Pure wt, Rate, Purity, Less by, Description, Narration. PLUS a "Sales Description" block: Tray name, sale Making, Polish, Extra goods, Purity, MRP, Photo -> every bought line becomes a tag with its selling terms.
- Worked: 8 g at 80% = 6.4 g fine x 7600 = 48,640. Bill falls to 30,903.65 (rounded 30,904). GST stays 2,316.80 on the sale.
- Display bug: grid shows the old gold line as -60,800 (gross x rate) while the total takes 48,640.
- Auto ref OL000001 for the old gold.

## Payment
- Mode of payment list: Cash, Credit card, Cash purchase, Cash [MargPay pending], MargPay. Amount per mode, Remark, Detail; shows Bill amount, Received, Service charges, Pending. Hard to finish from the keyboard (End/F10 did not save in our try).

## What Marg did NOT show in this run
- No per-karat rate board, no HUID field (typed into Description), no PAN/Form 60 or cash-limit check at 79k (below limit anyway), no tag print step, no customer weight/fine ledger seen.

## Second sitting (same day): girvi, karigar issue, reports
- Transactions menu has: Sale, Purchase, Sale Return, Purchase Return, Testing, Issue (Melter / Febricator / Party), Receipt, Replacement Issue/Receive, Stock Issue/Receive, Price Diff, Conversion, Quotation, Sales/Purchase Order, Kitty, Chitfund/Committee, Girvi/Mortgage, Delivery and Dispatch management.
- Girvi/Mortgage is its own module with its own masters: Customer, Group, Item, Bank, Terms & Conditions. Setup asks: print company name/logo on the receipt, auto reminder of unsettled girvi, rate of interest, notice subject, opening balance, deal print heading.
- Girvi customer form: name, father/husband name, address, phones, ID name and number, ID image, interest type (simple or compound), rate yearly/monthly/daily, compounding months, minimum interest period (none, 7 days, 15 days, 1 month). Saved as code 000001.
- Deal master refused to open until a girvi Group and Item exist. Girvi customers are separate from the main party list.
- Karigar issue (Issue > Febricator > New): name, Dr. note, date, type; lines of Description, Set, Diamond, Stone, Gross, Pure %, Pure, Rate, Amount; footer Item, Ref., Box, Challan no. and date, Cost of material, Discount, GST. It refused to start: "No Ledger found" until a ledger in the Fabricator group exists. Pendings list sits beside New and Modify.
- Stock & Sales Analysis: from/to, format 1/2/3/self, store, ignore rate. Columns per item: Opening, Receipt, Issue, Closing, each as pcs, set, weight. It is by item, not by tag, and has no days-in-stock column. Our run showed zeros (the sale bill from sitting one never saved).
- Item list still showed GOLD CHAIN 22K at -1 piece, -10.2 g gross, -10.159 g fine: negative stock stays.
- "Bill Taging" on the home panel is tagging bills to collection staff, not jewellery tags.
- Usability: menus need two clicks; Escape from a sub-menu drops to the home screen; the girvi form's Save works only after a hidden confirm (Enter).
