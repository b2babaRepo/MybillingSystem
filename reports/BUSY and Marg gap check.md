# Six BUSY gaps closed, sales-side GST next

Since the 6 Dec 2026 BUSY gap reports, Grocery Khata has closed six gaps: **GSTR-1 portal JSON (mostly), e-invoice JSON for manual upload, the HSN-vs-GST-rate check, post-dated cheques, max stock level, and a trial balance screen**. Payment reminders are also live. Still missing are things a CA or a wholesale customer notices quickly: **freight or other charges on a sale bill, credit/debit notes for value only (no item return), settling a payment against a chosen bill, credit/debit notes in the GSTR-1 file, and bank reconciliation**. Most of these are small to medium jobs. Do the GST and khata ones first, because they change filed numbers and customer balances. Leave the print designer and the per-screen rights matrix until later. This check searched the code (backend, frontend, shared) and git history on branch `claude/jewellery-billing` on 11 Dec 2026. "Missing" means a targeted search found nothing. It does not prove the feature is absent.

## Seven items moved to built or mostly built

| Gap from earlier report | Status now | Where it is |
|---|---|---|
| GSTR-1 tables + portal JSON | Mostly built: B2B, B2CL (over ₹1 lakh), B2CS, HSN split B2B/B2C | `Ledger/GstExport.cs`, `GET /gst/gstr1.json`, download on GST screen |
| E-invoice | JSON only (IRP schema 1.1), uploaded by hand; no IRN | `Ledger/GstDocuments.cs`, button on B2B bill print |
| Wrong GST rate for HSN | Built: item-form warning + "Verify my data" check | `DataChecks.cs` "hsnRate", `HsnRateWarning.tsx` (commit adca7e8) |
| Post-dated cheques | Built: amount and count of cheques dated after today | `Ledger/Cheques.cs` (commit 10977a7) |
| Min/max stock | Built: reorder level + max stock (no separate minimum) | `Catalogue/Product.cs`, item form (commit 1191b6d) |
| Trial balance | Built: owner-only screen | `/trial-balance`, `Ledger/YearReports.cs` |
| Payment reminders | Built: today's list, one-tap send | `RemindersScreen.tsx` |

The audit trail is also mostly in place. Edits and cancellations go into an `AuditEntry` table, and that table is included in backups. There is no screen yet where the owner can read it.

## Sixteen gaps remain, and four of them touch filed GST or customer balances

| Gap | Status | Why it matters to a shop |
|---|---|---|
| Freight/packing/other charges on sale bill | Missing (purchase side only) | Wholesale and electrical shops add delivery charges. Today they fake it as an item line |
| Value-only credit/debit note (rate difference, discount after sale) | Missing: a note must return bill quantities | Very common with distributors. Without it, the GST in the filed return is wrong |
| CDNR / CDNUR / document summary in GSTR-1 | Missing (the code itself warns about it) | The JSON cannot be the full GSTR-1 file while these are missing |
| Bill-by-bill settlement (against a bill / on account) | Missing: payments clear the oldest bill first | Customers who pay a chosen bill dispute the khata |
| IRN via GSP | Partial: JSON only, no IRN, no signed QR | Needed only above the e-invoice turnover limit, and needs a paid GSP account |
| Bank reconciliation | Missing (bank book only) | CAs expect it at year end |
| Interest on overdue khata | Missing | Wholesale use; optional for retail |
| Supplier credit limit | Missing (customers have one) | Small |
| PAN filled from GSTIN | Missing (typed by hand) | Small convenience |
| State vs GSTIN mismatch flag | Missing | Catches wrong IGST/CGST split |
| GST page "all clear" line + clear "shop GSTIN not set" banner | Partial (a check row only) | Gives the owner confidence |
| Block opening stock on service items | Missing (stock movement still recorded) | Data bug |
| Item tax-rate change report | Missing | Audit question when GST rates change |
| Clause 44 (tax audit) report | Missing | Only for shops under tax audit |
| Cheque printing | Missing | Nice to have |
| Print layout designer | Missing: fixed formats with toggles | Large job; toggles cover most shops |
| Per-user, per-screen rights | Partial: owner/staff/accountant roles + limits | Bigger shops with many staff |
| General stock journal | Partial: only repack/open-bag | Needed for jewellery melting and manufacturing |

## Build order: fix the GST return first, then the khata, then the polish

Effort is a rough guess for one developer: S = 1–2 days, M = 3–5 days, L = 1–2 weeks.

| # | Build | Effort | Reason for this place in the order |
|---|---|---|---|
| 1 | Quick fixes: block opening stock on services, "all clear" line + GSTIN banner, PAN from GSTIN, state-vs-GSTIN flag | S (all together) | Cheap; removes data errors and builds trust |
| 2 | Value-only credit/debit notes (sale + purchase) | M | Distributor rate differences come every month |
| 3 | CDNR, CDNUR, doc summary (doc_issue) in GSTR-1 JSON | M | Makes the GSTR-1 file complete; needs #2 |
| 4 | Freight/other charges on sale bill (with GST) | M | Asked for by wholesale, electrical and supply shops |
| 5 | Bill-by-bill settlement (against bill / on account) | M–L | Changes khata logic; test carefully |
| 6 | Item tax-rate change report + audit-log viewer screen | S–M | The data mostly exists already |
| 7 | Supplier credit limit, interest on overdue khata | S + M | Wholesale features |
| 8 | Bank reconciliation (statement import + match) | L | CA and year-end value |
| 9 | General stock journal | M | Jewellery and manufacturing trades |
| 10 | Per-screen rights matrix, cheque printing, Clause 44 | M each | Few shops ask for these |
| 11 | IRN via GSP, print layout designer | L each | Needs a paid GSP account or brings design risk; wait until a customer asks |

## Conclusion

Grocery Khata now covers BUSY's reporting basics: trial balance, GSTR-1 JSON, HSN checks and post-dated cheques. The remaining gap is mostly in **adjusting a sale after it is made**: charges added to a bill, value-only notes, and paying against a chosen bill. Those three, plus the GSTR-1 note tables, are about three to four weeks of work. After that, a BUSY user switching over would find the core books and GST filing complete. The large items (IRN, print designer, rights matrix) matter to fewer shops and can wait until a paying customer needs them. Not checked in this pass: whether an opening balance can be entered when a party is created by hand. The earlier check found it only on import.
