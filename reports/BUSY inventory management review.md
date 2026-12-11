# BUSY MAGIC inventory webinar: review against our app

Video: "BUSY MAGIC: Master Inventory Management | Smarter Stock Management" (35:37), https://www.youtube.com/watch?v=WbBD-kP_NdA
Frames are saved in `busy-inventory/`, one or more per chapter. Our side was checked in the code (entity, endpoint and screen named for each).

**Verdict in one line:** BUSY is more complete on *accountant-style* inventory: stock journals, general item parameters, levels per warehouse, auto serial numbers, and stock by HSN. We are ahead on *shopkeeper-style* inventory: fast/slow/dead stock with ABC, "order today", reading a bill photo with AI, technician bags, and counting stock. Six gaps are worth building; the rest we already do as well or better.

---

## Chapter 1: Introduction (0:00 to 2:39)

The host introduces the session. No product content.

## Chapter 2: Inventory is more than knowing stock quantity (2:39 to 6:12)

Key points: knowing *what, where, when and why*, and that better visibility leads to better buying and selling.

**Ours:** the same idea is already behind the Items screen's stock health and the Home screen's alerts. Nothing to build.

## Chapter 3: The real challenges (6:12 to 12:00)

| | |
|---|---|
| ![](busy-inventory/01-challenges-1.png) | ![](busy-inventory/02-challenges-2.png) |

BUSY's list of 12 problems, and where we stand on each:

| BUSY's problem | Ours |
|---|---|
| Stock shortages | ✅ Reorder level, low-stock alerts, "Order today" list (StockAlerts.cs, OrderToday.tsx) |
| Excess stock (money locked) | ✅ Max stock per item; stock health shows the value of stock that isn't selling |
| Inaccurate records (system vs physical) | ✅ Stocktakes, with the difference worked out (StockLedger.cs, per godown in Godowns.cs) |
| Slow-moving items | ✅ Fast/slow/dead over 90 days, ABC ranking, turnover (StockHealth.cs) |
| Same item in different units | 🟡 One buying unit plus one selling unit (bag/carton → piece or kg). BUSY allows any number of alternate units |
| Different batches/MRPs/parameters | 🟡 Batches ✅, MRP lots ✅, size and colour ✅, but no general "parameter" field |
| Damaged/expired stock | 🟡 Written off with a reason; damaged returns are kept off the shelf. No separate "damaged" place to hold them |
| Manual data entry | ✅ AI reads the supplier's bill photo (InvoicePhotos.cs); CSV/Excel imports |
| Multiple locations | ✅ Godowns, transfers, stock per place |
| Purchasing mistakes (guesswork) | ✅ Order-today suggestions; rates from suppliers (built today) |
| Serial numbers | 🟡 Serials received, checked on sale. No auto range |
| Physical differs from expected | ✅ As above (stocktakes) |

## Chapter 4: A normal day; business impact (12:00 to 14:41)

![](busy-inventory/03-business-impact.png)

The chain of effects: wrong stock information → wrong purchase → excess or shortage → late customer order → lost sale. This is a slide, not a feature. Ours covers each link (see the table above).

## Chapter 5: Hands-on demonstration (14:41 to 33:40)

### 5.1 Dashboard (around 15:00)
![](busy-inventory/04-dashboard.png)

Tiles for sales, purchases, gross margin, cash plus bank, receivables and payables with ageing doughnuts, liquidity cover, and **unmoved items value (₹25,093)**.

**Ours: 🟡.** We have today's dashboard and profit, receivables ageing in reports, and dead stock in stock health, but not as tiles on one dashboard. **Worth building:** an "Unmoved stock ₹" tile plus receivable/payable ageing tiles on the owner's home. It's small, and very visible.

### 5.2 Item master: batch, parameters, serial number switches (around 16:00)
![](busy-inventory/05-item-master-batch-parameter.png)

One item form with switches for Batch (with mfg/expiry), Parameter, and Serial no.

**Ours: 🟡.** Batches and serials are switches on the item already. There is no manufacturing date (we keep expiry as a month), and no general parameter.

### 5.3 Critical levels: minimum, reorder, maximum, per warehouse, in quantity *and in days* (around 17:10)
![](busy-inventory/06-critical-levels.png)

**Ours: 🟡.** Reorder level and max stock per item only. **Worth building:**
- levels **per godown** (the main shop and the warehouse need different levels);
- the **"days of stock"** form: "keep 7 days' stock" changes with sales, so the shop doesn't keep retyping numbers. We already know daily sales from stock health, so this is cheap;
- a minimum level is optional: reorder plus max covers what shops need.

### 5.4 Purchase with batches (around 19:30)
![](busy-inventory/07-batch-details.png)

Several batches on one purchase line, each with mfg and expiry dates.

**Ours: ✅** for batch number, expiry and MRP. Mfg date is missing, but only a few trades (food, pharma labels) need it. Low priority.

### 5.5 Serial numbers auto-generated in a range (around 20:40)
![](busy-inventory/08-auto-serial-numbers.png)

"Starting serial no." plus "No. of serials: 4" fills all four (a Godrej refrigerator).

**Ours: 🟡.** We take serials typed in or scanned, up to 500. **Worth building:** "start from … count …" to fill a range, plus a serial-wise stock report (which serials are in stock, sold, and to whom). Useful for electronics, mobiles and appliances.

### 5.6 Parameters on purchase, e.g. textiles (around 18:30 to 19:00)
![](busy-inventory/09-mixed-invoice.png)

The demo bills a shirt (parameterised), a refrigerator (serial), a shampoo (batch) and a spare part on one invoice. Each item asks for its own detail only.

**Ours: ✅** for size/colour (SizeGrid, QtyMatrix), batch and serial on one bill. Our size/colour grid is *faster* than BUSY's parameter pop-up for clothes. The one gap is free-form parameters (e.g. "shade", "length", "grade"). Only build this if a trade asks.

### 5.7 Reports: stock status, advanced inventory, inventory summary (25:20 to 29:30)
| | | |
|---|---|---|
| ![](busy-inventory/10-stock-status.png) | ![](busy-inventory/11-advanced-inventory-menu.png) | ![](busy-inventory/13-inventory-summary-menu.png) |

BUSY's menus: stock status (also by **HSN code** and by **tax rate**), batch-wise stock, expiring batches, parameterised stock, serial-wise stock, monthly summary, unmoved items, item critical level, **stock ageing FIFO basis**.

**Ours:**
- Stock statement ✅, item ledger ✅, expiring batches ✅, batch stock ✅, slow/dead (unmoved) ✅, ageing by age since stock came in ✅.
- Missing: **stock by HSN / by GST rate** (accountants ask for this at year end and for GST audits; a small report) and a serial-wise stock report (see 5.5).
- Ageing is by last stock-in date rather than true FIFO layers. Fine for shops; no change needed.

Detailed comparison of each Inventory Books and Inventory Summary report: see [BUSY inventory books and summary reports.md](BUSY%20inventory%20books%20and%20summary%20reports.md).

### 5.8 Barcode label set-up (around 27:40)
![](busy-inventory/12-barcode-labels.png)

Sheet type, labels per row, rows per page, margins, label size and gaps, printer.

**Ours: ✅.** TagsScreen does A4 sheets with margins and label size, plus a jewellery tag printer and a queue of items needing labels. BUSY has more knobs (gaps, labels per row), and we could add those two fields if a shop's sticker sheet doesn't fit.

### 5.9 Warehouse register (around 30:00)
![](busy-inventory/14-warehouse-register.png)

Everything in and out of one warehouse, with the voucher and the party.

**Ours: 🟡.** Stock per godown and transfers exist, but there's no one register per godown. **Worth building** as a filter on the existing item ledger and stock movements ("this godown only").

### 5.10 Stock journal: items consumed → items produced (around 31:10)
![](busy-inventory/15-stock-journal.png)

**Ours: ❌.** We can adjust stock with a reason, but we can't *turn* items into other items in one entry: making gift hampers, sweets from raw material, cutting a than of cloth into pieces, repacking 50 kg into 1 kg packets. **Worth building:** a "Make / Repack" entry where the left side is consumed, the right side is produced, and the cost carries across. This is the biggest real gap for sweets, kirana repacking, hardware cutting and clothes.

### 5.11 Material issue to a mechanic, adjusted against the sale (31:30 to 33:00)
| | |
|---|---|
| ![](busy-inventory/16-material-issue-mechanic.png) | ![](busy-inventory/17-invoice-with-mechanic.png) |

**Ours: ✅, and more complete.** Jobs take material from the shop or the technician's own bag. The bill made from the job carries that material, and the leak flags catch jobs billed below cost. Nothing to build.

## Chapter 6: How BUSY MAGIC helps (33:40 to end)
![](busy-inventory/18-busy-helps.png)

A marketing slide (saves time, less manual work, AI, GST and banking). Ours already has AI bill reading, GST returns and bank reconciliation.

---

## Is BUSY more advanced, and what is better?

**Where BUSY is ahead (6 things worth building, in order of value to our shops):**

1. **Make / Repack (stock journal):** consume items into new items, with the cost carried across. *Biggest gap.* Sweets, repacking, cutting cloth or pipe, gift hampers.
2. **Reorder level in days of sales, and per godown:** the levels then follow sales by themselves. It uses sales data we already have.
3. **Owner dashboard tiles:** unmoved stock ₹, receivables and payables ageing, cash plus bank. Small to build and the owner sees it daily.
4. **Stock by HSN and by GST rate:** a report for year-end and GST audits.
5. **Serial numbers in a range, plus a serial-wise stock report:** for electronics and appliances.
6. **Godown register:** one godown's ins and outs (a filter on existing data).

**Lower priority (build only if a trade asks):** manufacturing date on batches, general item parameters beyond size and colour, any number of alternate units per item, a separate "damaged" holding place, and extra barcode sheet settings (gaps, labels per row).

**Where we are already better than BUSY:** fast/slow/dead stock with ABC and turnover in one view; "Order today" buying suggestions; AI reading of the supplier's bill photo (BUSY shows "Scan (beta)"); technician bags with job material and leak flags; per-godown stock counts; size/colour grids for clothes; and everything works on the phone in Hindi and Gujarati.

*Suggested next step:* tell me which of the 6 to build (my suggestion is 1, 2 and 3 first), and I'll make a checklist with BUSY's frames like the order-to-invoice one, then build it.
