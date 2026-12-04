# Kanak setup review — 4 Dec 2026

Site: https://app.kanak.duttatech.in/#/setup (live shop "jevar jems and jewellery", user vivek)

## Data entered (saved)
| Step | Data |
|---|---|
| 1 Shop profile | Address "12, Bowbazar Street, Near Sealdah", City Kolkata, State West Bengal, Pincode 700012. GSTIN left empty (no real GSTIN known). Verified persisted in Settings → Shop profile. |
| 6 Printers | Tag printing A4 sheet, 4 across × 13 down, 2 copies of each bill. "Saved" toast shown. |

Not entered on purpose (live shop, would affect real bills/logins): today's gold/silver rate, staff with PINs, opening balances, imports.

## What works well
- Pincode: letters stripped, "Pincode must be 6 digits" shown, Save disabled.
- GSTIN: length check ("15 characters, like 19ABCDE1234F1Z5") and **checksum** check ("typing mistake") — good.
- Purity table correct (24K 999, 22K 916, 18K 750, 14K 585, 925 silver, Pt 950).
- Today's rate auto-calculates every purity from the 24K rate.
- No console errors on setup / settings pages.

## Issues found
| # | Severity | Where | Problem | Suggested fix |
|---|---|---|---|---|
| 1 | High | Today's rate | Sell ₹8/g with buy ₹9,000/g is accepted; Save & send to all devices stays enabled. No sanity range and no buy ≤ sell check. A typo here prices every bill wrong on every device. | Require buy ≤ sell; warn if 24K rate is outside a sane band (e.g. ±20% of yesterday's rate) and ask to confirm. |
| 2 | Medium | Printers | Labels across / down accept 40 × 135 with no limit. | Limit to realistic sheet sizes (e.g. 1–10 across, 1–40 down) or derive from the label sheet preset. |
| 3 | Low | Setup header | Shows "Step 4 of 8" while steps 5–8 are opened and printers saved. Counter tracks the first unfinished step, which reads as "stuck". | Show "4 of 8 done" or mark later saved steps as done. |
| 4 | Low | Categories | Gold bar has making ₹50/g and Gold coin ₹150/g by default; bullion is usually sold without making. | Default bar making to 0 (coin optional). |
| 5b | Info | Setup | (see below) | |

## Round 2 — full feature test (same day)

### Test data created (all marked TEST, delete when done)
| What | Number | Details |
|---|---|---|
| Today's rate | — | Gold 24K sell ₹13,200 / buy ₹12,800; Silver 999 sell ₹165 / buy ₹155 (**placeholder rates — replace with the real rate**) |
| Stock | G22-CH-000001 | TEST 22K Rope Chain, 10.5 g, HUID TK7M2Q (fake), SOLD |
| Stock | S925-AK-000002 | TEST Silver Payal pair, 45 g, back in stock |
| Customer | — | TEST Ramesh Soni, 9000000001, Kolkata |
| Bill | C1/26-27/0001 | Chain ₹1,34,441 − old gold ₹82,790 = ₹51,651 (cash 30,000 + UPI 21,651) |
| Bill | C1/26-27/0002 | From estimate, payal ₹7,543, cash 3,000, udhaar ₹4,543 |
| Estimate | EST/26-27/0001 | Payal, converted to bill 0002 |
| Credit note | CN/26-27/0001 | Payal returned, 5% deduction, ₹7,166 |
| Approval memo | APM/26-27/0001 | Payal given and returned (closed) |
| Old gold | on bill 0001 | 7.5 g net, 88% touch, 6.6 g fine, pending melting |
| Girvi | GV/26-27/0001 | 20 g 22K chain, loan ₹15,000 cash, ₹2/₹100/month |

### Calculations verified correct
22K rate 13,200×0.916 = 12,091.20; chain metal 1,26,957.60 + wastage 3% 3,808.73 + making 3,675 = 1,34,441.33; S925 152.63/g; old gold 7.5×88% = 6.6 g × 12,800 = 84,480 − 2% = 82,790.40; girvi max loan 75% of 2,34,496 = 1,75,872; interest ₹300/month; min 30 days.

### Working validations
Duplicate tag on bill blocked; sold tag cannot be billed again; unknown tag message; stone > gross blocked; HUID must be 6 chars; phone 10 digits; PAN format; overpayment flagged; split payment auto-fills balance; girvi cash > ₹19,999 blocked (Sec 269SS); girvi loan > 75% warned; estimate rate locked on bill; stock status updates on sale / return / memo.

### New issues
| # | Severity | Where | Problem |
|---|---|---|---|
| 6 | **Critical** | Girvi detail → "Interest till" date | Typing a date that briefly becomes year **0007** was accepted ("To release on 04 Dec 7"). Right after, the Dues panel went blank, the page froze, and from then on **the API stopped responding** (`/api/health` times out; static site still loads). Looks like interest calculation over ~2,000 years hung the server. Needs: reject dates before loan start / after e.g. +10 years on both client and server, and a timeout on interest calculation. **Server needs a restart.** |
| 7 | High | Sales return | Deduction % accepts 150% → **negative** credit note (−₹3,772) and Make credit note stays enabled. Limit 0–100% (or 0–max set in settings). |
| 8 | High | Sales return + udhaar | Returning a part-paid bill gives a credit note for the full ₹7,166 while ₹4,543 udhaar stays open. Net is right but customer can spend the credit note and still owe. Offset udhaar first, credit only the paid part. |
| 9 | Medium | Bills list | After saving bills, Bills list showed "No bills in these dates" until a full browser reload; search also didn't refetch. |
| 10 | Medium | Approval memo | "Return by" date in the past (01-12-2026) accepted. |
| 11 | Medium | Old gold dialog | Less weight > gross gives net 0 and Save disabled but no error text. |
| 12 | Low | New bill page | Developer comment shown on screen: "// phone: its own full screen, like the app's OldGoldEditor screen". |
| 13 | Low | Add stock item | Choosing a category pre-fills Name, and typing appends ("ChainTEST…"). Select the text on focus. |
| 14 | Low | Today's rate | After saving silver, Silver 925 / 800 rows show blank (actual rates are fine). |
| 15 | Low | New girvi | First "Add item" click created an empty Item 2; "1 item is not counted yet" message lingered. |

### Not tested (stopped because server went down)
Girvi part payment / release, gold schemes, orders & karigar, purchases & suppliers, tag printing, day book / day close / expenses, reports, Tally books, repair bills.

| 5 | Info | Setup | Rate not set → red "Today's rate not updated" banner — correct, but setup lets you "Finish" without a rate. | Block first bill (already banners) or make rate a required step. |
