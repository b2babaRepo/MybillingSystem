# Kanak billing vs Apna Kaarobar jewellery billing — 4 Dec 2026

Kanak: tested live (bills C1/26-27/0001, 0002). Mine: `frontend/src/screens/JewelleryScreen.tsx` BillPanel (lines 333–515) + grocery `#/bill` seen running locally.

## Where Kanak's bill screen is better (copy these)
| # | Kanak | Mine today | Suggested change |
|---|---|---|---|
| 1 | Items in one **table row each**: Item · Net wt · Rate · Metal · Making · Stones · Discount · Total | One big card per piece with 3 inputs + a breakdown box | Table rows; open the rate/making/wastage edit on click (pencil) |
| 2 | Right panel: **Metal / Making / Wastage / Round off → big "To pay"** block, always visible | Taxable / GST / Total, then To pay | Show Metal, Making, Wastage, Stones as separate lines above GST |
| 3 | **Split payment**: Cash + UPI + Card rows, second row auto-fills the balance, "Fully paid" tick | One mode only (cash/upi/card radio) | Payment rows with "Add payment" and balance auto-fill |
| 4 | **Quick-pay chips** "Cash ₹51,651 / UPI ₹51,651 / Card ₹51,651" | Type the amount | One-tap chips |
| 5 | Udhaar shows **"Balance on udhaar" + due date** before save | "On khata ₹x" small text, no due date | Add due date (default +30 days) |
| 6 | Old gold dialog: **Tested by (touchstone/XRF), Less weight (stones, dirt), Touch %, Deduction %, Fine rate**, shows Net wt · Fine wt · value | Description, metal, gross, reading, deduction | Add less weight + tested-by + rate override |
| 7 | **Buyback own piece** button next to old gold | Missing | Add (uses own tag, buyback %) |
| 8 | **From estimate / From queue / Approval memo** buttons at top; estimate rate locked | Missing on jewellery bill | Add estimate → bill with rate lock |
| 9 | Keyboard: **F2 scan, F8 payment, F10 save** | None on jewellery bill (grocery has "Keys") | Same shortcuts |
| 10 | Clear tag messages: "already on this bill", "already sold — cannot be billed again", "No piece found" | Duplicate silently skipped → says "not found" | Separate messages |
| 11 | Saved dialog: bill no., amount, **Open bill / WhatsApp / Print / New bill** | Jumps straight to print page | Small saved dialog with WhatsApp |
| 12 | Tag numbers carry meaning: **G22-CH-000001** (metal+purity, category, serial) | `J-<n>` | Prefix with purity + category code |
| 13 | PAN checked by format (ABCDE1234F) | Only length ≥ 7 | Use proper PAN regex |

## Where mine is already better (keep / advertise)
- **Rate typo check**: asks to confirm when a rate is far from the last one. Kanak accepted ₹8/g with buy > sell.
- **GST 3% (HSN 7113)** worked out on the bill; Kanak test shop had GST off so it wasn't compared.
- **Scheme bonus redeemed on the bill**.
- **₹2 lakh cash limit and PAN from ₹2 lakh** built into the bill.
- **Khata advance** used automatically.
- Per-line rate / wastage / making override right on the bill.
- Grocery bill already has a modern picker (photos, categories, profit per line, multiple bill tabs).

## Kanak bugs to avoid in mine (from testing)
Return deduction > 100% (negative credit note); credit note not netted against udhaar; past "return by" date on memos; girvi "interest till" year 0007 accepted and the API hung; list not refreshing after save; developer comment visible on screen.

## Order to build (biggest win first)
1. Split payment + quick-pay chips + udhaar due date (3, 4, 5)
2. Table rows + Metal/Making/Wastage totals panel (1, 2)
3. Old gold dialog fields + buyback own piece (6, 7)
4. Estimate → bill with rate lock (8)
5. Shortcuts, tag messages, saved dialog, tag numbering, PAN regex (9–13)
