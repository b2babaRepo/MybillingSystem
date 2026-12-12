# Serial numbers, warranty and parts in Grocery Khata today (code trace)

Sources are local files. Paths are relative to the repo root `C:/Users/Ravi Mishra/source/repos/Grocery_app`. BE = `backend/src/GroceryKhata.Api`, FE = `frontend/src`.

## 1. What turns serial tracking on, and why a shopkeeper may never see it

### Takeaway
Serial tracking is a per-item switch, and the item form only shows it when the shop type is `sales_service` or `agri_equipment`. Kirana shops and **electrical** shops never see it. Bills ask for serials only for items that have the switch on, so most shopkeepers never meet a serial while billing.

### Cited Findings
- `Product.TracksSerials` (bool) is described as one serial per unit "kept from stock-in to sale for warranty claims". `WarrantyMonths` and `FreeServices` sit next to it. — [BE/Catalogue/Product.cs:109-116](BE/Catalogue/Product.cs)
- `servesUnits(types)` returns true only for `sales_service` or `agri_equipment`. — [FE/lib/reports.ts:135](FE/lib/reports.ts)
- Item form: `const service = servesUnits(types)` (ProductScreen.tsx:294). The block with the "tracks serials" checkbox, warranty months, free services and "free every N days" renders only when `service && !product.isService` (L441-447). The values are saved only when `service` is true (L325). — [FE/screens/ProductScreen.tsx](FE/screens/ProductScreen.tsx)
- The Home "service" card links to Serials, Trips, AMC, Leads, Subsidies, Claims (owner only) and Service desk (owner only). It is shown only when `servesUnits(types)`. — [FE/screens/HomeScreen.tsx:155](FE/screens/HomeScreen.tsx); [FE/screens/SerialsScreen.tsx:17-24](FE/screens/SerialsScreen.tsx)
- Routes: `/serials` (App.tsx:557); `/claims` only for the owner (L559). — [FE/App.tsx](FE/App.tsx)
- No plan gate showed up in these paths; access depends on shop type, plus the owner role for claims. (Inferred from the code read; the subscription code was not checked fully.)

### Inferences
- An electrical or kirana shop that sells an inverter or a pump has no way to turn serials on, because the checkbox is hidden.
- Even in a sales_service shop, an item made before the switch was turned on bills like any other item. Nothing prompts for a serial at sale time.

### Gaps
- Not checked whether the onboarding or starter items for sales_service turn `TracksSerials` on by default (StarterItems.cs mentions serials 5 times; not read).

## 2. Purchase / stock-in: receiving serials

### Takeaway
Serials are received on a separate screen (Serials > "Receive"), by typing or pasting a list. The purchase bill or goods receipt does not capture serials, and receiving serials does not move stock.

### Cited Findings
- `POST /api/v1/serials/receive` takes a productId and 1-500 serials (max 40 characters each). It rejects the request if the item doesn't track serials, skips serials already known for that item, and creates rows with status `InStock` and `ReceivedOn = today`. The comment says: "Doesn't move stock: the purchase bill or stock entry does that." — [BE/Catalogue/Serials.cs:142-160](BE/Catalogue/Serials.cs)
- GoodsReceipts.cs has no serial logic; its only two "serial" matches are debit-note numbering and a JSON serializer. — [BE/Ledger/GoodsReceipts.cs:53,86](BE/Ledger/GoodsReceipts.cs)
- UI: the "Receive" section on SerialsScreen (`#serials-receive`) posts to `/v1/serials/receive`. If a lookup finds nothing, the screen scrolls there with the typed number filled in. — [FE/screens/SerialsScreen.tsx:61-65,134-143](FE/screens/SerialsScreen.tsx)
- Statuses are only `InStock` and `Sold`. There is no Returned, Defective, Replaced or Scrapped. — [BE/Catalogue/Serials.cs:49-53](BE/Catalogue/Serials.cs)

### Inferences
- Stock count and serial count can drift apart, because they are entered separately. There is no reconciliation.
- The supplier and purchase bill for a serial are not stored, so the shop cannot prove which company invoice a unit came on when it claims from the company.

## 3. Sale: serial on the bill

### Takeaway
When a serialised item is in the cart, the bill screen shows a picker of in-stock serials. Save stays disabled until one serial is picked per unit, and the backend rejects a mismatch. The serials and the warranty end date are written into the line's Batch field and print under the item name.

### Cited Findings
- FE: `serialLines` are cart lines whose product tracks serials. `serialsMissing` is true when the number picked differs from the quantity (BillScreen.tsx:486-489). `canSave` requires `!serialsMissing` (L693). Serials are sent in the request (L605). One `SerialPicker` per line is rendered below the delivery section (L1369-1371). The picker lists in-stock serials as buttons, or "none in stock" (L1630-1641). — [FE/screens/BillScreen.tsx](FE/screens/BillScreen.tsx)
- BE: `CheckAsync` runs before save. It enforces whole quantities, exactly one serial per unit, every serial `InStock` for that product, no duplicates, and no serial for an item not on the bill. — [BE/Ledger/LedgerService.Bills.cs:218-221](BE/Ledger/LedgerService.Bills.cs); [BE/Catalogue/Serials.cs:225-249](BE/Catalogue/Serials.cs)
- `SellAsync` sets Status=Sold, BillId, CustomerId, SoldOn=today and `WarrantyUntil = today + WarrantyMonths - 1 day`. It writes `S/N x, y · warranty till dd MMM yyyy` into `line.Batch` (capped at 200 characters). — [BE/Catalogue/Serials.cs:251-275](BE/Catalogue/Serials.cs); [BE/Ledger/LedgerService.Bills.cs:488](BE/Ledger/LedgerService.Bills.cs)
- Cancelling or deleting a bill calls `RestoreAsync`, which puts the units back to InStock and clears the sale and warranty fields. — [BE/Ledger/LedgerService.Bills.cs:601](BE/Ledger/LedgerService.Bills.cs); [BE/Catalogue/Serials.cs:~280-283](BE/Catalogue/Serials.cs)
- Print: a line whose batch starts with `S/N` prints that text under the item name instead of "Batch …". — [FE/screens/PrintScreen.tsx:526](FE/screens/PrintScreen.tsx). A credit note offers a serials field when a line has S/N (L264).

### Inferences
- The picker sits far down the bill, after the delivery section, and only appears when such an item is in the cart. A shopkeeper who never adds a serialised item never sees it. That explains "I have not seen it while billing".
- The warranty is counted from the bill date, not the delivery or installation date, though `DeliveredOn` is stored separately.

## 4. Serial record and lookup screen

### Takeaway
Serials (`/serials`) has a lookup with near-match search. A result card shows the item, status, bill no, customer, sale date, warranty-until date with an in-warranty flag, the registered flag, the delivery checklist, and free services. There is no timeline of jobs, parts or claims per serial.

### Cited Findings
- `ProductSerial` fields: SerialNo, Status, ReceivedOn, BillId, CustomerId, SoldOn, WarrantyUntil, WarrantyRegistered, DeliveredOn, DeliveryChecks, DeliveryNote, DeliveredByUserId. — [BE/Catalogue/Serials.cs:15-46](BE/Catalogue/Serials.cs)
- `SerialDto` adds BillNo, CustomerName/Phone, InWarranty (`WarrantyUntil >= today`), FreeServices, FreeServicesDone, NextFreeServiceNo and NextFreeServiceDue. — [BE/Catalogue/Serials.cs:59-64,110-129](BE/Catalogue/Serials.cs)
- Lookup `GET /serials/lookup?serial=&search=true`: exact match first (hyphens and spaces ignored), then serials ending with the typed digits (4 or more), then lookalikes (O/0, I/L/1), up to 10 results. — [BE/Catalogue/Serials.cs:162-175](BE/Catalogue/Serials.cs)
- Endpoints: list, receive, lookup, `/{id}/registered` (allowed only when sold), `/{id}/delivery` (handover checklist, only when sold). — [BE/Catalogue/Serials.cs:77-81,199-210](BE/Catalogue/Serials.cs)
- Delivery checklist keys: assembled, oil, greased, blades, test_run, pto, explained, manual, photo. "photo" is only a tick; no image is stored. — [FE/lib/serials.ts:12](FE/lib/serials.ts); [FE/screens/SerialsScreen.tsx:84-92,151-165](FE/screens/SerialsScreen.tsx)
- The card offers a "new job card for this unit" handoff to Jobs (`giveJobSerial`). — [FE/screens/SerialsScreen.tsx:8](FE/screens/SerialsScreen.tsx); [FE/screens/JobsScreen.tsx:39-42](FE/screens/JobsScreen.tsx)

### Gaps
- Not checked whether ServiceAssistant.cs (20 serial matches; an AI service desk) shows any per-serial history.

## 5. Warranty check: is a customer's claim right or wrong?

### Takeaway
The only automatic check is the date: `WarrantyUntil >= today`, from the sale date plus the item's warranty months, and only if the shop sold that serial. Nothing checks damage, tampering, void conditions or photos. Nothing compares the person claiming with the buyer on record either, though the screen shows the buyer's name and phone for staff to compare by eye.

### Cited Findings
- InWarranty is computed in the DTO as `WarrantyUntil >= today`. — [BE/Catalogue/Serials.cs:129](BE/Catalogue/Serials.cs)
- When a job opens, the serial is matched (latest sale first). If it was sold by this shop, the customer and `InWarranty` come from that sale. A unit bought elsewhere is "just noted". — [BE/Ledger/Jobs.cs:252-274](BE/Ledger/Jobs.cs)
- `WarrantyRegistered` is just a flag the shop ticks after the sale. — [BE/Catalogue/Serials.cs:36,199-200](BE/Catalogue/Serials.cs)
- Warranty claims against the company (`WarrantyClaim`): Supplier, optional JobId, SerialNo (free text), Description, Parts and Labour amounts, RaisedAt, DispatchNo/DispatchedAt, CreditAmount, CreditNoteNo, RejectReason and SettledAt. Endpoints raise, dispatch and settle, owner only. — [BE/Ledger/WarrantyClaims.cs:16-78](BE/Ledger/WarrantyClaims.cs); UI [FE/screens/ClaimsScreen.tsx](FE/screens/ClaimsScreen.tsx)

### Inferences
- There are no fields for physical damage, burn marks, water ingress, a broken or tampered seal, misuse, or unauthorised repair. There is no condition-on-receipt checklist at the service desk and no photo upload on jobs or claims. The tamper or void decision is left to the technician and is not recorded.
- The claim's SerialNo is free text and not linked to `ProductSerialId`. A claim to the company does not prove the serial was the shop's or was in warranty.
- A unit not sold through the app has no warranty data at all (InWarranty=false), even if the customer has the company's warranty card.

## 6. Service job and replaced parts

### Takeaway
A job stores the unit's serial, the in-warranty flag, AMC and the free-service number. Parts are "material" entries: product, quantity and cost, optionally from a technician's bag. The fitted part's serial, the old defective part, and the "defective part awaiting return / replacement received" flow are not stored.

### Cited Findings
- Job fields: SerialNo, ProductSerialId, InWarranty (frozen when the job opens), AmcId, FreeServiceNo, Complaint. — [BE/Ledger/Jobs.cs:46-64](BE/Ledger/Jobs.cs)
- `JobMaterialRequest(Id, ProductId, Quantity, BagId)` has no part serial and no old-part field. The entry is Kind=Material with Description = the product name. — [BE/Ledger/Jobs.cs:89-122,351-405](BE/Ledger/Jobs.cs)
- Free warranty, AMC or free-service jobs priced 0 close without a bill. Parts and wages stay as job cost. — [BE/Ledger/Jobs.cs:481-483](BE/Ledger/Jobs.cs)
- Jobs UI: a serial field. On blur it looks up the unit's next free service. The list shows S/N, "in warranty" and the free-service number. — [FE/screens/JobsScreen.tsx:71-72,94-98,176-180](FE/screens/JobsScreen.tsx)
- A warranty claim can link a JobId and carry Parts and Labour amounts, but it doesn't say which part or the part's serial. Dispatch is one DispatchNo per claim. — [BE/Ledger/WarrantyClaims.cs:23-49](BE/Ledger/WarrantyClaims.cs)

### Gaps
- Not checked whether CreditNotes.cs (which touches ProductSerials) handles a full unit return or replacement, for example a swap to a new serial.

## 7. Concrete gaps and discoverability problems

### Takeaway
The base chain (receive, sell with serial, warranty date, job, claim) exists, but it sits behind shop types and a separate screen, and the evidence and parts side is thin.

### Cited Findings (summarising the files above)
- Hidden for kirana, electrical and other types (`servesUnits`, reports.ts:135). The per-item switch is hidden there too (ProductScreen.tsx:441).
- Serials are not captured on the purchase bill or goods receipt (GoodsReceipts.cs). They are a separate step, and stock and serials are not reconciled (Serials.cs:142-160).
- The bill's serial picker appears only for flagged items, low on the screen (BillScreen.tsx:1369). There is no scan-to-pick on the bill (buttons only, L1641).
- Statuses are only InStock and Sold (Serials.cs:49-53). There is no Defective, Returned-to-company, Replaced (new serial issued) or Scrapped.

### Inferences (missing features)
- Old-part capture on jobs: the removed part, its serial, and its state (awaiting return to company / sent / credited).
- Serial of the fitted spare part, and that part's own warranty.
- A void-condition checklist at intake (seal, physical damage, liquid, unauthorised repair) and photo evidence on jobs and claims. Today "photo" on the delivery checklist is only a tick.
- Claimant matching: no OTP or phone match against the buyer on the bill when a job opens. Proof-of-delivery OTP exists for bills (commit e68b485) but is not used for warranty intake.
- A serial timeline screen: received, sold, delivered, each job (with parts), each claim, and replacement.
- Supplier and purchase bill per serial, so the company warranty can be proven upstream.
- Warranty start can't be set to the installation or delivery date. It always starts on the sale day.
