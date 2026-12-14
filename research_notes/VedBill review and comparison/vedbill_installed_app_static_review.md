# VedBill desktop app: static review of the installed build (v4.6.2)

**Context.** VedBill was installed on the test laptop on 2026-12-12. On first launch the company was blank: "YOUR COMPANY", mode "Local", user "Admin". The dashboard showed these cards, all at ₹0:
- Sales
- Purchases
- You Will Get
- You Will Pay

It also showed:
- a "Sales & Purchases Overview" chart (line, area or bar; "This Month")
- Inventory Value, with a "without tax" toggle
- Inventory Alerts
- Expiry Management ("This Week")

We could not click through the app by hand, because computer-use screenshots and input failed on this laptop. Everything below comes from reading the packaged code statically (`resources/app.asar`, extracted). Nothing was run.

**Build facts.**
- `package.json`: name `vedbill`, version 4.6.2, "GST Billing and Accounting Software".
- Electron shell. The frontend is a Next.js static export (`frontend/out`).
- The backend is one 19 MB bundled Node/Express file (`backend/dist/index.js`). It uses better-sqlite3, listens on `127.0.0.1:4000`, and creates 85 SQLite tables.
- Notable dependencies:
  - `@whiskeysockets/baileys` 6.7.24 (unofficial WhatsApp Web client)
  - `@point-of-sale/receipt-printer-encoder` (ESC/POS printing)
  - `electron-updater` (updates come from GitHub releases: `owner: vedbill`, `repo: app`)
  - `sharp`, `zod`, `axios`
  - the full `googleapis` client, used only for Google Drive. It is why the backend bundle is so large.
- One font is shipped outside the asar: `resources/fonts/NotoSansDevanagari-Bold.ttf`.
- The official GSTN template `GSTR1_Excel_Workbook_Template_V2.2.xlsx` (7 MB) is bundled twice.

How much to trust this review:
- **Strong evidence:** the route list, the report list, the DB schema, the network hosts and the validation strings. These are read straight from the code.
- **Inferred from code paths, not seen running:** behaviour such as exactly when stock changes.

---

## 1. Screens and routes

These come from the `frontend/out` folders and the sidebar `navMain` config in `_app`. Items marked "(gate: …)" are greyed out or upsold unless the plan includes that feature key.

| Menu | Route(s) | Notes |
|---|---|---|
| Dashboard | `/` | Cards listed above, plus Low Stock, Bank Accounts and Expiring/Expired Items |
| Ved AI (marked "New") | `/ai-assistant` | Gemini chat and voice (see §6). Gate: `ved_ai` |
| Items | `/items` | Item list and details, Units Directory, Unit Conversions, categories (2-level hierarchy), godown filter |
| Customers & Vendors | `/parties` | Parties, party groups, statement, loyalty points, payment reminders |
| Sales | `/documents/list/<type>` and the editor `/document/<type>` | Sale Invoices; Sale Quotation; Proforma Invoice; Sale Order; Delivery Challan; Sale Return / Cr. Note; Sale FA (fixed-asset sale). Everything except invoices has gate `sale_documents` |
| POS | `/document/pos` | Gate: `pos_mode` |
| Purchase | `/purchase/purchase-bills`, `/purchase/purchase-order`, `/purchase/purchase-return`, and Purchase FA (`/documents/list/purchase-fixed-assets`) | Gate: `purchase_documents` |
| Expenses | `/expenses` | Expense categories and expense items |
| Fund Flow | `/payment-in`, `/payment-out` | Gate: `payment_in_out` |
| Reports & Analysis | `/report`, `/report/[report]` | Shortcuts: Receivable Bills, Payable Bills, Party-Wise P&L, Party Ledger Statement (full list below) |
| Account Book | `/cash-&-bank/bank-account`, `/cash-&-bank/cash-in-hand` | Bank accounts and transfers, cash adjustments |
| Extra Tools | `/Utilities/*` | Barcode Generator (`/barcode-generator`, with `LabelDesignerStudio` and `CustomSizeDialog`); Import Item; Import Parties; Update Items In Bulk; Bulk Stock Adjustment; Export Item; Export Parties; Bulk Delete; Recycle Bin; Merge Utility |
| Backup | `/Utilities/backup` | Gate: `auto_backup` |
| Referral | `/referral` | — |

Other routes:
- `/login`
- `/firm` (create firm)
- `/edit-firm`
- `/godown`
- `/devices` ("Device & Plan Management")
- `/pricing`
- `/payment-success`
- `/sync-&-share/sync&share` (share a firm with users, cloud sync)
- `/viewer` (print/PDF viewer)
- `/default`

**Document types in the backend:**
- `sale_invoice`, `pos`, `sale_quotation`, `proforma_invoice`, `sale_order`, `delivery_challan`, `sale_return`
- `purchase_invoice`, `purchase_order`, `purchase_return`
- `sale_fixed_assets`, `purchase_fixed_assets`
- `job_work_in` (job work with raw-material consumption)
- `jewellery_sale_invoice` and `jewellery_purchase_invoice` (with a purity field: "Purity must be between 0 and 100")
- `credit_note` and `debit_note` are also referenced

The navigation strings also include "Job Work Out", "Jewellery Sale Invoice" and "Jewellery Purchase Invoice", but those are not in the main sidebar.

**Settings.** This is a settings dialog rather than a route. Its default settings object (`_app`) includes:
- **General:**
  - godown transfer; passcode for edit/delete; app lock on startup
  - multi-currency
  - batch tracking; serial tracking (default mode "STRICT")
  - category hierarchy
  - fixed assets
  - multi-firm
  - delivery challan (allowGoodsReturn, printAmount)
- **GST and tax:**
  - isGstEnabled, isHsnEnabled, isCessEnabled
  - reverse charge, place of supply
  - composite scheme
  - TCS, TDS
- **Stock and pricing:**
  - stopNegativeStockSale (default **false**)
  - roundOff: on, "nearest", precision 0; can be up, down or nearest
  - tax-inclusive mode
  - party-wise rate
  - update sale price from last bill
  - hide purchase price in billing
  - amount edit mode: "Adjust Price (Fix Qty)" or "Adjust Qty (Fix Price)"
  - quantity and amount decimal places (default 2)
  - default discount: item-wise or bill-wise
- **Invoice customisation:**
  - about 36 orderable columns, such as MRP, net rate, margin, wholesale price, free qty, service charge and 4 custom columns
  - font sizes and margins
  - multi-copy (Original / Duplicate for Transporter / Triplicate)
  - HSN summary (detailed)
  - "You Saved" line
  - amount in words
  - document-wise terms
  - number prefixes and suffixes
  - renaming transaction types
- **WhatsApp:** template and auto-send per document type

## 2. Forms and validation (strings quoted from the code)

### Item form

**Fields.** These come from the `items` table (53 columns) and the en locale:
- name, type (product or SERVICE; services skip stock), item code (also used as the barcode), HSN, category
- sale price (tax incl/excl), purchase price (tax incl/excl), MRP
- wholesale price and wholesale qty, plus a multi-tier `wholesalePrices`
- sale discount (% or amount), MRP discount, `linkSalePriceToMRP`
- tax rate, cess rate
- primary and secondary unit with a conversion rate ("Example: 1 BOX = 12 PIECES")
- opening qty (primary and secondary), price per unit, "As of Date"
- minimum stock level, storage location
- batch tracking: batch no, model no, size, MRP, mfg and expiry date, batch-level sale/purchase/wholesale price, and a batch barcode
- serial/IMEI tracking
- `allowNegativeStock` per item
- favourite flag
- custom fields
- manufacturing (BOM; route `POST /items/manufacture`)

**GST rates in the India dropdown:**
- None
- GST@ or IGST@ 0%, 0.25%, 3%, 5%, 12%, 18%, 28%, **40%**
- Exempt

The GST@ or IGST@ list is chosen by whether the document is inter-state. Rates 0.1%, 1%, 1.5%, 6% and 7.5% are accepted by the GSTR-1 validator but not offered in the dropdown. There are also tax lists for other countries: US sales tax, GB VAT, CA GST/HST/PST/QST, AU GST and others.

**Validation strings:**
- "Item name is required"
- "Unit is required"
- "Secondary unit cannot be same as primary unit."
- "Primary and secondary units must be different"
- "Conversion rate must be greater than zero"
- "Unit name is required"
- "Unit short name is required"
- "Item code already exists in DB for a different item"
- "Duplicate item code in list (already used by another item)" (import)
- "HSN code must be at least 4 digits"
- "You cannot select a category that already has a parent (we support a clean 2-level hierarchy)."

There is a full HSN check only in the GSTR-1 validator. It requires digits only and a length of 4, 6 or 8, gives "GSTN requires 4, 6, or 8 digits.", and rejects invalid master codes or repeated digits.

### Party form

**Fields** (`parties` table):
- name, phone, email, group, state, country
- billing address and an optional shipping address
- GST number, `taxType` (Unregistered / Regular / Composition / Consumer), PAN
- opening balance (to_pay or to_receive) with a date
- credit limit (none or custom)
- payment reminders
- foreign-currency balance
- loyalty points

**GSTIN validation:**
- There is **no checksum check** anywhere. The code has no GSTIN check-digit charset table.
- The main GSTIN field checks only length: "Please enter a valid 15-digit GSTIN first."
- The shipping GSTIN uses `/^[0-9A-Z]{15}$/` with the message "Shipping GSTIN must be exactly 15 alphanumeric characters".
- The structural regex `^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$` appears in three places:
  - the GSTR-1 export validator
  - party Excel import ("Invalid GST Number format")
  - the backend zod schema for portal lookup ("Invalid GSTIN format")

**Other party messages:**
- "Party name is required"
- "Phone number must be between 8 and 15 digits"
- "Invalid email format"
- "PIN Code must be exactly 6 digits numeric"
- "Shipping PIN Code must be exactly 6 digits numeric"
- "Credit limit must be greater than zero"
- "Field name cannot be empty"

Import adds:
- "Duplicate GST: GST number is already used by '<name>' in Database"
- "Invalid GST type: Must be one of: Unregistered, Regular, Composition, Consumer"
- "Opening balance type must be 'to_pay' or 'to_receive'"

**GST portal lookup.** This is a desktop-only feature, labelled "GSTIN Live Verification" with a Gold badge. The IPC call `fetch-gst-details` opens a 480×420 modal Electron window titled "GSTIN Verification Portal" on `https://services.gst.gov.in/services/searchtp`. In that window, the app:
- strips "Electron" and "vedbill" from the user agent
- hides the portal's header and footer with injected CSS
- types the GSTIN in and focuses the captcha box. **The user solves the captcha.**
- attaches the Chrome DevTools-protocol debugger and reads the portal's own `/api/search/taxpayer` network response

Navigation outside `services.gst.gov.in` is blocked. The returned trade name, taxpayer type, address parts, pincode and state code fill the party or firm form, so **state is auto-filled from the lookup**. It is not derived by parsing the first two digits of the GSTIN in the form. No paid GSP API is involved.

### Sales invoice and document editor

**Fields** (`documents` table, 82 columns):
- number, date, time, due date
- sales agent, reference no, PO no and date
- godown
- currency and exchange rate (there is a `base*` mirror of every amount)
- party, billing name, billing and shipping address
- `stateOfSupply`
- transaction type: cash or credit
- payment type: cash, bank (requires a bank) or cheque (requires a number and date)
- transport: transport name, vehicle no, delivery date and location, LR/RR no, distance
- shipping, packaging and adjustment charges
- `billTaxType` (bill-level tax)
- TDS/TCS (`appliedTaxType`, rate id and amount)
- `isReverseCharge`, `isNonGst`
- `irNumber` and `ewaybill` (typed in by hand)
- item-level discount % or amount, plus an "Extra Discount"
- bill-level additional discount (% or amount)
- loyalty discount
- round-off (manual override is allowed)
- paid/received and balance

**Tax decision.**
- IGST versus CGST/SGST is decided by comparing the firm's state code (from its address or GSTIN) with the document's place of supply. If no place of supply is set, it falls back to the party's state.
- The tax dropdown then switches between the `IGST@x%` and `GST@x%` lists.
- Reverse charge removes tax from the payable total.
- Grand total = subtotal + tax + charges − discount − TDS + TCS − loyalty discount, then rounded.

**Validation:**
- "Document number is required"
- "Document date is required"
- "At least one item is required"
- "Item name is required"
- "Balance amount is required for credit transactions"
- "Bank account is required for bank payments"
- "Cheque number is required"
- "Cheque date is required"
- "Discount cannot exceed gross amount"
- "Cannot set discount amount when gross is 0"
- "Discount should be less than or equal to 100%"
- "Additional discount cannot exceed total amount"
- "Quantity is required"
- "Price is required"
- "Category is required for expense documents"

**Negative stock.** It is allowed by default. If Settings → Stop Negative Stock is on, the backend throws:
- `Negative stock not allowed for item "<name>".`
- `Negative stock not allowed for batch "<batch>" of item "<name>".`
- for serial-tracked items: `Insufficient stock for serial "<sn>". Available: x, Requested: y.`

**Cancel.** A document cannot be cancelled once it carries an e-way bill number or IRN. The message is "Cannot cancel document with active E-Way bill or IRN".

### Payments

Payment In and Payment Out link to bills.

Validation:
- "Payment amount cannot exceed the balance due."
- "Amount must be greater than zero"
- "Amount cannot be less than link payment total amount"
- "Payment date is required"
- "Received amount cannot exceed total bill amount."
- "Paid amount cannot exceed total bill amount."
- For bank transfers: "Source and target accounts must be different"

Receipt numbers come from `/payment/next-receipt-number`.

## 3. GST

**GSTR-1.** This is the strongest part of the app (chunk `5309…js`, about 148 KB).
- **JSON export** in the portal offline-tool schema, version `GST3.2.4`:
  - `gstin`, `fp`, and `hash: "hash"`
  - b2b, b2cl, b2cs, cdnr, cdnur, exp, at, atadj, nil
  - `hsn` split into `hsn_b2b` and `hsn_b2c` (the current Table 12 split)
  - `doc_issue`, auto-built from the document number ranges, including cancelled ones
- **Excel export.** It fills the bundled official `GSTR1_Excel_Workbook_Template_V2.2.xlsx`, also served at `/api/gstr1-template`.
- **Filing modes:**
  - monthly
  - quarterly QRMP, with the check "Quarterly QRMP return cannot span multiple quarters"
  - **IFF**, with checks:
    - ₹50 lakh monthly cap under Rule 59(2)
    - "quarter-ending month" block
    - turnover above ₹5 Cr makes the business ineligible
    - "already furnished via IFF" duplicate detection
- **Pre-export validator.** Rule codes, each with a fix-it link back to the document, party, item or business:
  - FUTURE_DOCUMENT_DATE
  - INV_NO_CHARSET: only alphanumeric, `/` and `-`
  - INV_NO_LENGTH: more than 16 characters
  - INV_DUPLICATE within the financial year
  - B2B_GSTIN_VALIDITY
  - PARTY_STATE_GSTIN_MISMATCH: GSTIN prefix against place of supply
  - IGST_EXCLUSIVE, TAX_POS_MISMATCH, CGST_SGST_EQUAL
  - INVALID_GST_RATE: statutory slabs 0/0.1/0.25/1/1.5/3/5/6/7.5/12/18/28/40, plus date-aware HSN overrides after 2025-09-22 and 2026-02-01 (for example 8703/2202 at 40%, 2403 at 40%)
  - CESS_RATE_EXPIRED: compensation cess after its withdrawal
  - TAX_MATH_MISMATCH
  - NON_EXEMPT_ZERO_TAX (warning)
  - INV_VAL_TAX_MISMATCH
  - HSN_MISSING, HSN_FORMAT, HSN_LENGTH, HSN_INVALID_MASTER
  - BIZ_GSTIN_INVALID, BIZ_TURNOVER_MISSING (the HSN digit rule depends on turnover: up to ₹5 Cr or above)
  - UNSUPPORTED_ECO_TABLE: e-commerce Tables 14/15 are not supported
  - MULTI_PERIOD_EXPORT
  - RECONCILIATION_MISMATCH: transaction totals against HSN totals, tolerance ₹0.05
- **B2CL threshold** is date-aware: ₹1 lakh from 2024-08-01, ₹2.5 lakh before that.
- **"Exclude Live E-Invoices (IRN)"** checkbox drops invoices that have an IRN from the export.

**Other GST returns and reports:**
- **GSTR-2** ("Inward Supplies"): a report from the app's own purchases (B2B / B2BUR / IMPG classification). Export is Excel, PDF or print.
- **GSTR-2A/2B reconciliation does not exist.** There is no import of the portal JSON. The pricing copy still advertises "GSTR-2B".
- **GSTR-3B:** an on-screen summary (3.1 outward supplies a–e, 3.2 inter-state to unregistered/composition/UIN, 4 ITC available/reversed/net, 5 exempt supplies). Export is Excel, PDF or print. There is **no JSON** for upload.
- **GSTR-9:** the screen title is literally "GSTR-9 Report  (InProgress)". It is a partial table view (Part III ITC, Table 6, and so on).
- **Other reports:** "sale-summary-by-hsn" (HSN summary), "sac-report", GST Rate Report, Tax Report, Form 27EQ (TCS), TCS receivable, TDS payable and receivable.

**E-invoice and e-way bill:**
- **No IRP, GSP or e-way bill API integration.** The code has no NIC, GSP or EWB host.
- The `irn_details` table exists, with columns for irn, ackNo, signedInvoice, signedQrCode and ewbNo. The invoice only has hand-typed `irNumber` and `ewaybill` fields that print on the invoice.
- No e-way bill JSON generator was found.
- The pricing page sells "Advanced GST Billing + E-Way Bill + E-Invoice", but nothing in the client calls an IRP.

## 4. Inventory

**Stock tables:**
- `inventory_stock` is kept per item per godown, with primary and secondary quantities
- `batches` holds batch-wise quantity
- `item_serials` and `serial_movements` track serial movements with optimistic `version` locking: "Concurrency Conflict: Serial number … was updated by another terminal."
- `stock_lots` and `fifo_consumption` provide **FIFO cost lots** for profit reports
- `inventory_repair_audit` exists

**Stock direction** (backend):
- **Minus:** `sale`, `pos`, `sale_invoice`, `sale_fixed_assets`, `purchase_return`, `jewellery_sale_invoice`
- **Plus:** purchase invoice, purchase FA, jewellery purchase, `sale_return`, `job_work_in` (job work also consumes raw materials)
- **No stock effect:** sale and purchase orders, quotation, proforma and delivery challan (DC has an "allowGoodsReturn" setting)
- Editing or deleting a document reverses the old effect first
- Dual-unit stock is held as primary + secondary and recomputed with rounding to 1e-6

**Negative stock:** allowed unless "Stop Negative Stock" is on (see above). Items also have a per-item `allowNegativeStock` flag.

**Bulk tools:**
- **Bulk Stock Adjustment:** "Update stock quantities, dates, and prices for multiple items at once." (`/items/inventory-stock/bulk-adjust`)
- **Update Items In Bulk:** `PATCH /items/bulk-update`
- a **stock adjustment report**

**Godowns and branches:**
- **Multi-godown.** Godown type, name, phone, GSTIN and address, with a default godown.
- **Godown-to-godown stock transfer.** Message: "Source and destination godowns cannot be the same."
- **Multi-firm** (several GSTIN branches under one company; `multi_firms`), with transfer between firms (`PUT /firms/:id/godown-transfer`).

## 5. Backup, recycle bin, bulk tools, import/export, barcode

**Backup:**
- Local export is a `.vb` file (save dialog "VedBill Backup Files (*.vb)"). Internal and auto backups are `.vbb`: a DEFLATE-9 zip of the company DB plus the logo.
- Restore accepts `.vbb`, `.zip` and `.db`. You can either "Replace Current Company" or add the backup as a new company.
- "Go back to the auto-backup saved before your last app update" (rollback).
- "Backup Reminder on Close".
- **Google Drive** backup uses OAuth with the `drive.file` scope (callback `127.0.0.1:4000/api/auth/google/callback`), with an auto-backup toggle and a scheduler.
- Cloud plans get "Cloud Auto-Backup" through sync to `api.vedbill.com`.
- The data folder can be moved (`select-custom-data-path`).

**Recycle bin.** The `recycle_bin` table keeps the deleted JSON together with the original table and id. You can restore one record or all, and empty the bin ("Confirm Permanent Delete").

**Bulk Delete:**
- Deletes items, parties and documents "one-by-one". Shows an "Irreversible Action Warning".
- Gate: Platinum.

**Merge Utility:**
- Merges duplicate items (`/items/merge`) or parties (`/parties/merge`). The confirmation step is "Please type MERGE to confirm the operation".
- History is consolidated, and the duplicate is permanently deleted.

**Import and export:**
- Items import from `.xls`, `.xlsx` or `.csv` (max 5 MB) with a sample template and column mapping, or by **pasting into a spreadsheet-style grid**. It shows an error log per row and a "Pricing Conflict" resolver.
- Parties import from `.xls` or `.xlsx`.
- Export: items and parties to Excel or CSV, and every report to XLSX or PDF.
- **No Vyapar, Tally or BUSY import** was found.

**Barcode and label designer:**
- `LabelDesignerStudio` plus custom label size.
- Barcode formats include CODE128, EAN, and QR (JsBarcode and QR libraries).
- Print jobs are queued in `barcode_print_jobs`.
- Labels can be 2-inch or 3-inch, along with thermal sizes.

## 6. Licensing, plans, login, network use, Ved AI

**Login:**
- Phone number with OTP, through the cloud: `https://vedbill.com/api/otp/send` and `/verify`.
- Also "WhatsApp login": you send a code to VedBill's WhatsApp, the app polls `/otp/whatsapp/status`, then redeems an exchange token.
- Rate limit: "Maximum OTP request limit reached".
- The login payload carries `machine_id` and `location`.
- The local backend also has a `/otp/send` handler that **generates the OTP and only writes it to the console** ("OTP sent successfully (check console for mock)"). The frontend calls the cloud URL, so this looks like a dev or offline fallback that was left in the shipped code.

**Devices:**
- The device limit is per plan: "Device limit exceeded… You can use this account on up to N devices. Please replace an existing device".
- A device can be revoked or reactivated on `/devices`.

**Plans** (seeded in the backend; the server can refresh them with `/plans/sync`):

| Plan | Price | Devices |
|---|---|---|
| Free, Lifetime | ₹0 | 1 |
| Cloud Demo, 7 days | ₹0 | 10 |
| Offline Gold | ₹799 / 1 year, ₹1,899 / 3 years | 1 |
| Offline Platinum | ₹1,199 / 1 year, ₹2,499 / 3 years, ₹7,999 / lifetime | 2 for lifetime |
| Cloud Gold | ₹1,199 / 1 year, ₹2,499 / 3 years | 2 |
| Cloud Platinum | ₹1,599 / 1 year, ₹2,999 / 3 years | 5 |
| Legacy "premium" | 799 / 1,899 / 4,999 | — |

There is also a 15-day free trial, marked "device_trial_claimed" to stop repeat trials on one machine. Payment is through Razorpay checkout (`checkout.razorpay.com`), with coupons supported.

**Tier limits, enforced in the frontend:**

| Tier | Companies | Firms | Invoices | Items | AI bill uploads | WhatsApp | Backup |
|---|---|---|---|---|---|---|---|
| free | 1 | 1 | **5 sale invoices per week** | **20** | 0 | none | none |
| offline_gold | 3 | 3 | unlimited | unlimited | 0 | none | Drive |
| offline_platinum | unlimited | 5 | unlimited | unlimited | 5/day | wa.me weblink | Drive |
| cloud_gold | 3 | 5 | unlimited | unlimited | unlimited | Cloud API | cloud |
| cloud_platinum | unlimited | 5 | unlimited | unlimited | unlimited | Cloud API | cloud |

Feature badges (Gold or Platinum) are defined for about 35 features. Examples:
- POS, barcode, bulk tools, merge, bulk delete
- TDS/TCS, multi-currency, wholesale pricing
- "Enter Key Fast Flow" (Platinum)
- letterhead, watermark
- AI bill scanner

**The subscription lives in the local SQLite DB.** The `subscription` and `plans` tables are refreshed from `vedbill.com/api/customer/info`, and the limits are checked in React (`useMemo`). The backend does not enforce invoice or item limits. "Your Subscription Has Expired" and a "MAINTENANCE DUE" banner appear on expiry.

**Referral:**
- The UI says: "When they download, login, and purchase any plan, you get 2 Month Free access!"
- The local backend code instead grants the referrer **+60 days premium** and the referred user **+15 days** as soon as OTP verification succeeds with a referral code. The two may not match. That code path may also be the mock path.

**Network hosts contacted** (allowed by the app's CSP):
- `vedbill.com/api`: login, OTP, plans, customer info
- `api.vedbill.com/api`: cloud sync push/pull, outbox, health ping every few seconds when online, `x-firm-id` header
- `app.vedbill.com`: web app CORS origin
- Razorpay
- `generativelanguage.googleapis.com` (Gemini)
- Google OAuth and Drive
- `services.gst.gov.in` (lookup window)
- `graph.facebook.com`: Meta WhatsApp Business Cloud API (`/waba/send-invoice`). The token is read from server env.
- WhatsApp Web, through Baileys
- IP geolocation, used to pre-fill the country and dial code on login and firm creation: `ipapi.co`, `ipwho.is`, `api.ipify.org`, `api.bigdatacloud.net`
- FingerprintJS (`m1.openfpcdn.io` monitoring ping, sampled at 0.1%)
- Sentry domains are allowed in the CSP
- YouTube (tutorial videos)
- GitHub (auto-update)

**Ved AI:**
- **Bring your own Google Gemini API key.** The UI says "You can get a free API key from Google AI Studio".
- The key is stored in `app_settings`, encrypted with Electron `safeStorage` (`enc_v1:` prefix). `GEMINI_API_KEY` from env is a fallback.
- The backend lists the key's models, tries up to 8, and "promotes" the one that works ("Active Model (Adaptive)").
- Gemini function-calling is used with temperature 0.2, against the local SQLite data. Tools:
  - getTodaySales, getMonthlySales, getMonthlyPurchase, getTodayInvoiceCount
  - getTopSellingProducts, getLowStockProducts, getOutstandingCustomers, getCustomerLedger
  - getRecentPayments, getExpensesSummary, getProfitSummary, getBillProfit
  - getCashAndBankBalances, getBankAccountBalances, getFundFlowSummary
  - getGstrReport, getBusinessInsights
  - **controlSettings**: can toggle settings such as negative stock, round off, batch fields, GST, TCS/TDS and POS options
  - findTutorialVideo
- **Voice input:** audio is sent to Gemini to transcribe English, Hindi or Hinglish. Clips must be under 30 seconds ("Audio clip is too long…").
- "Read aloud with Gemini Neural Voice" (`/ai-agent/speak`).
- Hinglish placeholder: "Aaj ki total sale kitni hai?"
- The **AI Purchase Bill Scanner** sends a photo or PDF of a purchase bill to Gemini to extract the items. Limits: 5/day on offline Platinum, unlimited on cloud, counted in localStorage.

## 7. Multi-user, roles, lock, audit, multi-company

**No LAN mode.** The server binds to `127.0.0.1` (overridable only by env `HOST`), with no mDNS or discovery. Multi-user works through the **cloud**:
- a firm is shared with other phone numbers (`firm_user_shares`, `/firm-share`, `/sync-&-share`)
- sync uses an outbox and change feed with conflict resolution (`company_sync_*` tables, `/sync/conflicts/resolve`)

**Roles:**
- owner, admin, secondary_admin, biller, biller_salesman, salesman, stock_keeper, ca_accountant, ca_account_edit
- custom roles can be added (`/roles`, `/roles/:id/permissions`)
- each permission is one of "Allowed", "Restricted (Needs Approval)", "Not Allowed" or "Not Applicable"
- report categories and individual reports are filtered by role. For example, a salesman sees only the Sales Report and party reports.
- "Admin has unrestricted system access and cannot be restricted."

**Passcode and app lock:**
- "Enable Passcode for edit/delete"
- "Enable App Lock on Startup"
- On Windows screen lock or system suspend, the main process sends `lock-app` to the UI.

**Audit log.** The `audit_logs` table records actor, action, entity, device, IP and requestId. It strips password and token fields, and is synced through an outbox.

**Multi-company and multi-firm:**
- Separate company databases, with switch, create, health check and download backup.
- Multi-firm means several GSTINs inside one company.

**Multi-currency** has forex rates, a ledger and revaluation, with realized and unrealized gain/loss tables.

## 8. Printing, sharing, languages

**Invoice themes:**
- `theme-tally` (default)
- `theme-modern`, `theme-modern-2`, `theme-lucent`
- `theme-pharma`
- `theme-landscape`, `theme-vertical`
- `theme-a5`, `theme-vertical-a5`
- `theme-thermal-bill`

Paper is A4 or A5 (a 12-items-per-page rule for A5), or thermal 58 mm / 80 mm.

**Printing paths:**
- `print-silent` (Electron silent print to a chosen printer)
- `print-thermal-escpos`: ESC/POS raster, with a "You Saved" box and UPI QR
- `print-thermal-raw`: raw bytes to the printer
- `open-cash-drawer`: ESC/POS kick that tries pin 0, then pin 1
- `generate-pdf-base64`, `save-pdf`, `save-excel`

**Other print and branding options:**
- watermark, letterhead banner (max 2000×150 px), logo and signature
- UPI QR code
- print acknowledgement
- multi-copy

**WhatsApp has three delivery modes:**
- **"baileys" (default):** QR-scan login to WhatsApp Web inside the desktop app, then the PDF is sent automatically. This is an unofficial client, so there is a risk of a WhatsApp ban.
- **Cloud API:** Meta WABA templates sent from VedBill's server (cloud plans).
- **wa.me weblink.**

Due reminders can be scheduled (one-time, weekly or monthly) and include a payment QR.

**Languages:** UI locales en, hi, mr, gu, pa, ta, te, kn, ml and **ar** (10 in total). The Noto Sans Devanagari Bold font is bundled for printing Hindi and Marathi.

## 9. Clever bits, and visible bugs and risks

**Clever:**
- **The GSTR-1 validator is very thorough.** It has date-aware rate rules for GST 2.0 (40% slab, cess withdrawal), IFF rules, B2CL threshold by date, a Table 12 B2B/B2C HSN split, auto-built doc_issue, a transaction-versus-HSN reconciliation, one-click fixes, and it fills the official GSTN Excel template.
- **The GSTIN lookup is free.** It drives the real portal page in a sandboxed window while the user solves the captcha, so there are no GSP fees.
- **Ved AI uses Gemini function-calling on local data**, including a tool that changes settings. Voice works in Hinglish. The model is picked adaptively.
- Other noteworthy features:
  - FIFO cost lots
  - serial numbers with optimistic locking
  - job work with raw-material consumption
  - fixed-asset sale and purchase with depreciation vouchers
  - jewellery invoices
  - loyalty points earn and redeem
  - party-wise item rates
  - wholesale price tiers
  - forex revaluation
  - pasting items from a spreadsheet grid
  - "type MERGE to confirm"
  - backup reminder on close
  - rollback to the backup taken before an update
  - lock on system lock or suspend

**Gaps and possible bugs** (seen in code, not reproduced):
- **Advertised but not built:** "E-Way Bill + E-Invoice" and "GSTR-2B". Only manual IRN and EWB number fields exist, plus a GSTR-2 report built from the app's own purchases. GSTR-3B has no JSON. GSTR-9 is marked "(InProgress)".
- **Placeholder GSTIN in exports.** When the firm GSTIN is empty, the GSTR-2 and GSTR-3B Excel headers print the sample GSTIN `29ABCDE1234F1Z5` instead of leaving the cell blank.
- **No GSTIN checksum.** The party form only checks the length.
- **Floating-point money.** All amounts are SQLite `REAL` and JS numbers, rounded with `toFixed` or `Math.round(x*100)/100` at many separate points, so paise drift is possible across totals. The GSTR-1 reconciliation tolerates ₹0.05.
- **Licensing is client-side.** Subscription rows sit in the local DB and limits are checked in React.
- **The local OTP handler is a mock** that writes the OTP to the log.
- **DevTools shortcut in production.** `Ctrl+Shift+D` is registered as a *global* shortcut that toggles DevTools. It is system-wide, so it also grabs that key combination from other apps while VedBill runs.
- **Trust model of the local backend.** It trusts localhost callers with a desktop-secret header (`VEDBILL_DESKTOP_SECRET`, given to the UI through IPC `get-desktop-secret`) or a JWT. CORS allows only VedBill and localhost origins.
- **No hard-coded secrets found in the shipped asar.** Meta WABA, Razorpay and the JWT read their values from env or the server. No `.env` file is packaged. This was checked by presence only; no values were extracted.
- **Unofficial WhatsApp client by default.** Baileys is the default mode, which carries a risk under WhatsApp's terms.
- **Network calls on login and firm creation.** IP-geolocation and fingerprinting calls run every time. The Gemini key is sent to Google only when Ved AI is used.
- **Negative stock is allowed by default.**
- **Bulk Delete removes records "one-by-one"** with no transaction, so a partial failure leaves a partial delete.
- **Mock data left in the UI.** The sidebar config still contains the shadcn template's user and team data ("Acme Inc", "Evil Corp.", `m@example.com`), probably unused.

---
Method: static reading of the extracted asar (`frontend/out/**`, `backend/dist/index.js`), using bounded-context searches. Most screen and setting text comes from the en locale (`frontend/out/locales/en/common.json`, 3,981 strings); many strings in components are hard-coded and were read from the chunks.
