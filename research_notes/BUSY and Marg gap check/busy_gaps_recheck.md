# BUSY gaps recheck against current code (11 Dec 2026, branch claude/jewellery-billing)

## Which BUSY gaps are still open?

### Takeaway
Since the 06-12-2026 reports, GSTR-1 portal JSON, e-invoice JSON (no IRN), the HSN-vs-rate check, post-dated cheques, max stock and a trial balance screen were built. Still missing: bill sundries/freight on sales, value-only credit/debit notes, bill-by-bill settlement, IRN via GSP, CDNR/CDNUR/doc summary in GSTR-1, item tax-rate change report, Clause 44, GST-page "all clear" and "shop GSTIN not set" lines, state-vs-GSTIN flag, blocking opening stock on service items, supplier credit limit, PAN from GSTIN, print layout designer, bank reconciliation, cheque printing, interest on dues, and per-user rights beyond fixed roles. Method: grep of backend/src, frontend/src, shared (bin/obj, migrations excluded) plus git log. "Not found" means a targeted grep returned nothing; it is not proof of absence.

### Cited Findings
- **GSTR-1 tables + portal JSON: PARTIAL (mostly built).** `GET /gst/gstr1.json` gives B2B, B2CL (₹1 lakh limit), B2CS, and HSN split into B2B/B2C — backend/src/GroceryKhata.Api/Ledger/GstExport.cs:54,102-190. The doc comment says CDNR is "not in it yet" and shows a warning. No CDNUR, doc_issue, exp or nil keys found. Download button: frontend/src/screens/GstExportScreen.tsx:42-51.
- **E-invoice IRN: PARTIAL.** `GET /{id}/einvoice.json` builds IRP schema 1.1 JSON for upload by hand. The comment says getting an IRN needs a GSP/IRP account "which we don't have" — Ledger/GstDocuments.cs:9-19,74. Button for B2B bills: frontend/src/screens/PrintScreen.tsx:476,494. No signed QR or IRN storage.
- **Bill sundries/freight on sale: STILL MISSING.** The Bill entity (Ledger/LedgerEntities.cs:230+) has Total, PaidAmount, ExchangeCredit and LoyaltyValue, but no charge or freight fields. Freight exists only on the purchase side (PurchaseCharges, GstExport.cs:242-275 "Freight Inward").
- **Value-only credit/debit notes: STILL MISSING.** A CreditNote must use bill lines: request `Lines` of (LineNo, Quantity, FreeQuantity), validated against the quantities on the bill — Ledger/CreditNotes.cs:107-190. The uncommitted diff only adds FreeQuantity (free units returned). Supplier side has only a cash-discount entry (Suppliers.cs:1351) and claim price-difference (ClaimRules.cs:58), not a GST rate-difference note.
- **Bill-by-bill settlement: STILL MISSING.** Khata payments clear the oldest udhaar first (Ledger/BillFinder.cs:34,67-68). LedgerEntry has an optional BillId (LedgerEntities.cs:131), but no Against Ref/On Account allocation request or UI was found.
- **Wrong tax rate vs HSN audit: NOW BUILT.** DataChecks "hsnRate" check (Ledger/DataChecks.cs:10,83-86) uses Catalogue/HsnRates.cs. Item-form warning in frontend/src/components/HsnRateWarning.tsx. Commits adca7e8 and 10977a7.
- **Item tax-rate change report: STILL MISSING.** No TaxRateChange/rate history found. DayExceptions has "rate_changed", but that covers selling price only (Ledger/DayExceptions.cs doc comment).
- **Clause 44: STILL MISSING.** No match for "Clause 44".
- **"All clear" on the GST page: STILL MISSING.** GstExportScreen.tsx:145 shows the checks section only when `checks.length > 0`, and there is no else message. (Verify-data has its own "Everything adds up." — i18n/enMore.ts:764.)
- **"Shop GSTIN not set" banner: PARTIAL.** It shows as the `noGstin` check row with a Fix link to /plan (GstExportScreen.tsx:28), not as a separate banner.
- **State vs GSTIN mismatch flag: STILL MISSING.** No match for state-mismatch logic.
- **Opening stock on a service item: STILL MISSING (not blocked).** StockService.cs:154-165 forces serials, schedule, bag and weight off for services. Lines 121 and 174-176 still record an Opening movement whenever OpeningStock > 0, with no IsService check. (Frontend hides max stock for services, ProductScreen.tsx:434.)
- **Stock journal: PARTIAL.** Only repack/bag flows (Ledger/Bardana.cs; earlier "open bag"). No general stock journal was found.
- **Min/max levels: NOW BUILT (reorder + max).** Product.ReorderLevel (Catalogue/Product.cs:80) and MaxStock (:125), plus the item-form field (ProductScreen.tsx:284,324,434). Commit 1191b6d "reorder max and days". There is no separate minimum level.
- **Supplier credit limit: STILL MISSING.** The Supplier entity has only PaymentDays (Ledger/Suppliers.cs:26,191). Customer CreditLimit exists (LedgerEntities.cs:26).
- **Trial balance screen: NOW BUILT.** Route /trial-balance for the owner (frontend/src/App.tsx:401,554), in YearReportsScreen.tsx:46-50, calling /v1/reports/trial-balance (Ledger/YearReports.cs).
- **PAN from GSTIN: STILL MISSING.** No code derives PAN from GSTIN. The shop PAN is typed by hand (Shops/PrintLook.cs:37-38, commit 9e89d8e). Jewellery PAN capture is in Jewellery.cs/OldMetalVouchers.cs.
- **Print layout designer: STILL MISSING.** No designer or template editor was found. There are fixed formats with bill-part toggles (PrintLook.cs BillPrintDto: Theme, Format, UpiQr, Stamp…).
- **Bank reconciliation: STILL MISSING.** The "reconcile" endpoints are internal stock/balance integrity checks (LedgerEndpoints.cs:79-80, LedgerService.cs:408). BankBookScreen.tsx is a month bank book without statement matching.
- **Cheque printing: STILL MISSING.** No cheque print layout was found. Cheques.cs only tracks received cheques.
- **PDC: NOW BUILT.** ChequeListDto has PostDatedAmount/Count for cheques dated after today (Ledger/Cheques.cs:14-15,70-71). Commit 10977a7.
- **Interest calculation on dues: STILL MISSING.** "Interest" appears only for loans, girvi and expense categories (Loans.cs:73, JewelleryBook.cs:229, Reports.cs:902), not for overdue customer khata.
- **Multi-user rights: PARTIAL.** There are fixed roles owner/staff/accountant (frontend/src/screens/StaffScreen.tsx:15,68), StaffLimits.cs, and owner-only routes (App.tsx:401), but no per-user, per-screen rights matrix.
- **Audit trail: PARTIAL / largely built.** The AuditEntry table (Persistence/AppDbContext.cs:408) is written from Books.cs:136 and LedgerService.Bills.cs:606 and included in the backup export (Shops/ShopDataEndpoints.cs:74). DayExceptions shows cancellations, rate changes and credit overrides. No dedicated audit-log viewer screen was found.
- **Payment reminders: NOW BUILT.** RemindersScreen.tsx calls /v1/reminders/today with ready/held lists and one-tap send (lines 25-38).
- **Opening balance on manual party create:** not rechecked in this pass (the earlier note found it only on import).
