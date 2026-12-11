# BUSY MAGIC: order to invoice, compared with our app

Source: BUSY's 35-minute webinar "From Order to Invoice" (YouTube, OPJFUYTlKJ0). I read its Hindi auto-captions end to end. Checked against our code on 11 Dec 2026.

## How BUSY does it

Turn on Quotation, Order and Challan once in **Settings → Features → Inventory**. After that, every sales document sits under the **Sale** menu, and every purchase document under **Purchase**:

- Sale: Quotation → Order → Delivery challan → Invoice → Return
- Purchase: Quotation → Order → Purchase challan (GRN) → Purchase invoice → Return

The same trick works at every step. You open the next document and pick the party. Then you press **F1**, and every pending earlier document for that party appears with checkboxes. You tick one or several, and their lines are copied in, so nothing is typed twice. Steps can be skipped (quotation straight to challan, or order straight to invoice). Each list has **Pending / Partly / Cleared** tabs. Billing a smaller quantity leaves the rest pending. In the pending report, **F4** closes a leftover that the customer no longer wants.

| # | Case in the video | What happens in BUSY |
|---|---|---|
| 1 | Estimate (computer hardware) | A quotation with up to 20 lines of description per item. It prints as "Estimate" or "Proforma", with terms you write. Several quotations can become one invoice. |
| 2 | Order booking (furniture) | Quotation → order, with a delivery date and terms → invoice. Shows how much of each customer's order is still pending. |
| 3 | Delivery (construction material) | Quotation → order → delivery challan → invoice "against challan". Billing less than was sent leaves the challan "Partly". |
| 4 | Challan reversal | **Inventory → Material In → Challan reversal**: only the goods still pending on a challan come back, for example 20 bags the site didn't take. The challan becomes "Cleared". |
| 5 | Sales return challan (electrical) | **Material In → Sales return challan** for defective goods. It is later turned into a credit note "against challan", and several can go on one note. |
| 6 | Purchase quotation (auto parts) | Rates from each supplier are recorded to compare, then turned into a purchase. |
| 7 | Purchase order | Made direct or from a quotation, then turned into a purchase with F1. |
| 8 | GRN (garments) | A purchase challan records what actually came (980 of 1,000). The bill is made later against it, and part can stay pending. |
| 9 | Purchase return challan | **Material Out → Purchase return challan** for defective cloth, later turned into a debit note against the challan. |
| – | Reports | Pending quotations, orders and challans, plus statements by quotation, order and challan. Filters by party, item and type. |

## Where we stand

| BUSY step | Our app | Gap |
|---|---|---|
| Sales quotation / estimate | **Have**: Estimates (no stock moves, no khata entry). It loads into a bill and is marked billed. A challan can follow an estimate and shows what is left to deliver. | Several estimates can't go into one bill. The print title can't be changed to "Proforma". There's no long description per item. |
| Sales order (general shop) | **Partly**: only jewellery orders and orders from the customer app. | No general sales order with a delivery date and pending quantity, for furniture-style or wholesale shops. |
| Delivery challan | **Have**, in Trade shops: stock goes out and nothing goes on the khata. Many challans of one customer can be billed on one invoice. | A challan can't be billed in part. It is all or nothing, so there's no "Partly" state. |
| Challan reversal | **Missing.** | Goods sent on a challan that the site didn't take can't come back before billing. |
| Sales return challan | **Partly**: sale returns and credit notes exist, but they go straight to money. | No "goods back now, credit note later" step. |
| Purchase quotation, comparing suppliers | **Missing.** | Not needed by small shops. |
| Purchase order | **Have**: draft → placed → matched line by line against the supplier bill, and can be closed short. | None worth building. |
| GRN (goods in, bill later) | **Have**: goods receipts with damaged quantity. The bill is made from receipts. | None worth building. |
| Purchase return challan | **Have** for expiry returns to the distributor (credit comes later). | Only framed for medicine expiry. There's no general "defective, sent back" return. |
| Pending / Partly / Cleared lists, pending report | **Partly**: estimates show what is left, and orders show what is to come. | No single pending report across quotations, orders and challans, and no "close leftover" button. |

## What to build, in order

1. **Partial challan billing and challan reversal.** Bill part of a challan and leave the rest open. Bring back what wasn't taken (stock comes back in). Add a Pending / Partly / Cleared filter on challans. This is the biggest daily pain for construction and wholesale shops.
2. **Several estimates into one bill**, plus a print title choice (Estimate / Quotation / Proforma) and terms.
3. **A general sales order** (booking): customer, items, delivery date and advance. It turns into a challan or bill, and what is left stays pending, with a "close the rest" option.
4. **A pending documents report**: open estimates, sales orders, challans, purchase orders and goods receipts in one place, with filters by party and item.
5. **Returns in two steps** (goods back now, note later) for sales, and a general "send back to supplier" for any trade. Lower priority.
6. **Purchase quotation comparison.** Skip it for now.
