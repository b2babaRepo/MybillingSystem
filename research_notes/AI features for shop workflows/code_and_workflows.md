# Code and workflows map: AI already built, and where manual work remains

Source: a read of the code in /home/user/MybillingSystem (backend/src/GroceryKhata.Api, frontend/src) and the report headings in /reports, done 2026-12-02. Tap counts are estimates from reading the screen code. Nobody counted them on a device.

## 1. Shared AI plumbing
- **Common/ClaudeJson.cs**: the one helper for structured JSON calls to Claude. It caches the system prompt (CacheControlEphemeral), takes a JSON schema for the answer, and accepts at most one photo or PDF. Effort defaults to Low, max tokens 2000. Any stop reason other than `end_turn` throws an error, so the shop sees a failure and no partial draft. Doc comment: "the model drafts and the shop confirms".
- **Key and switch**: `ClaudeJson.Key()` returns a key only when `Ai:Enabled` (default true) is on and `Ai:ApiKey` or the ANTHROPIC_API_KEY env var is set. With no key, the reader services are not registered.
- **Models** (configurable, with these defaults):
  - `Ai:Model` = claude-haiku-5-5, for text such as typed orders and the dairy helper.
  - `Ai:QuickPhotoModel` = claude-haiku-5-5, for the first read of a label or supplier bill.
  - `Ai:PhotoModel` = claude-sonnet-5-5, for handwriting, bills, the `careful` re-read, dairy slips and service price lists.
  - Admin AI has its own settings: `AdminAi:Model` (haiku) and `AdminAi:PhotoModel` (sonnet).
- **Cost brake**: `Common/AiBudget.cs` allows a global `Ai:DailyCallLimit`, default 5000 calls a day across all shops. The count lives in the Postgres table `ai_usage_days` and is taken with one atomic upsert. When it runs out, the shop sees "Today's AI allowance is used up… type the details". Token use goes to the `ai.tokens` metric and the log, tagged by use and model.
  - **Gap: there is no per-shop or per-plan quota.** One busy or abusive shop can use up the allowance for every shop.
  - **Gap: there is no cost in rupees per shop**, so AI cost cannot be tied to a shop's subscription.
- **Consent** (`Planner/VoiceAndConsent.cs`, `AiPrivacy` class):
  - Consent is per user (`Users.AiConsentAt`) and is checked before any note, photo or voice is read. The endpoints are `GET /me/ai` and `POST /me/ai/consent`.
  - Withdrawing consent erases that user's AI records at once.
  - Other AI records are deleted after `Ai:KeepDays` (default 30).
  - Photos and audio are never stored. The frontend gate is `components/PrivacyGate.tsx`.
- **Plan gate** (`Billing/Subscriptions.cs` `Features`): the keys are reports, store, whatsapp, staff, **ai**, trade, **bill_photo**, gst_export.
  - Every shop-side AI endpoint uses `.RequireFeature(Features.BillPhoto)`.
  - **The `Features.Ai` key is defined but no endpoint uses it.** This is dead or unused gating.
  - The Silver plan includes BillPhoto, so AI comes bundled under a "bill photo" label.
- **Voice**: Sarvam Saaras v3 speech-to-text in "codemix" mode (Hindi in Devanagari, English brand names kept). Clips stop at 25 seconds. The endpoint is `/me/orders/transcribe` and the UI is `components/VoiceButton.tsx`. This is not Claude. The transcript then goes to the order reader.

## 2. Every AI integration (what it does, model, gate, weakness)
| Feature | File / endpoint | Model | Gate | What it does | Weak spots |
|---|---|---|---|---|---|
| Household order reader (AI phase 1) | Planner/ClaudeOrderReader.cs, OrderDrafts.cs; `POST /me/orders/draft` | Haiku for text, Sonnet for photos | Consent, sign-in | Reads a note, photo or screenshot into draft lines matched against the **whole common list in a cached prompt**. The server checks that ids are on the list and quantities are sensible. `OrderDraft` rows keep "AI said vs finally ordered" for measuring accuracy. | Matches only to the common list, not to the shop's own items or prices. Nothing in the code computes accuracy from the audit data yet. |
| Voice orders (phase 2) | VoiceAndConsent.cs | Sarvam, then Haiku | Consent | Voice note to text to draft order | 25-second limit. Calls Sarvam directly and does not count against AiBudget. |
| WhatsApp orders (phase 3) | Planner/WhatsAppOrders.cs webhook | Same as above | Consent plus an account with the same phone; Meta HMAC check | Text, photo or voice sent to the platform WhatsApp number becomes a draft "From WhatsApp" with a short reply | Households only. The shopkeeper's own WhatsApp inbox (WhatsAppInboxScreen) has no AI. |
| Supplier bill / invoice reader | Ledger/InvoicePhotos.cs; `POST /suppliers/purchases/photo` (flags `medical`, `careful`) | Haiku quick read, Sonnet when careful | ShopOwner, BillPhoto, consent | Turns a bill photo or PDF into lines. **Supplier memory** ("via: memory": this supplier's same words map to the same item), name match, up to 3 similar items, a new-item proposal from the common list. Checks: noMatch, noBatch, expiry/nearExpiry, rateAboveMrp, mrpChanged, oldGst (12/28% are gone after GST 2.0, 22 Sept 2025), units per pack, schedule. | One photo per call (multi-page bills only as PDF). The owner still checks every line and sets every selling price for new items. Checks are strongest for medical bills. Other trades (paint shade, garment size or colour, jewellery weight or purity) need their own fields, as the "AI agent for adding products" report says. |
| Phone upload queue | Ledger/PurchaseUploads.cs; PurchaseUploadsScreen | Nothing at upload | QR link, no sign-in, rate limited | A phone sends bill photos that wait in a queue until the owner asks the AI to read them | The owner must still open each one and trigger the read; nothing runs in batch. |
| Label photo to new item | Catalogue/LabelPhotos.cs; `POST /products/label-photo`; components/LabelPhoto.tsx | Haiku | Owner, BillPhoto, consent | Reads name, MRP and barcode (bad check digit is dropped). GST and HSN come **only from the common list, never from the model**. Shows existing items with the same barcode or similar names. | One item per photo. No shelf or rack photo yet, so no bulk onboarding. |
| Customer item requests | Catalogue/ItemRequests.cs; `/item-requests/{id}/read`; components/ItemRequests.tsx | Label reader | Store feature (to ask), BillPhoto plus consent (to read) | A store customer sends a pack photo or note; the owner can have AI read it, then adds the item | There is no demand roll-up (how many people asked for the same thing). |
| Expense / kharcha photo | Ledger/BillPhotos.cs; `POST /expenses/photo` | Sonnet | ShopMember, BillPhoto, consent | A printed receipt becomes 1 line; a handwritten kharcha slip becomes 1 line per entry | No category learning. Each line is still checked by hand. |
| Dairy slip and statement photo | Ledger/DairyChecks.cs `/slip-photo`, `/statement-photo`, `/statement/match` | Sonnet | Member or owner, BillPhoto, consent | Reads milk slips and the dairy's statement, then matches them | The fraud flags (fatJump, waterSign, sameReading, newBigFarmer, dairyShort) are plain rules, not AI. |
| Dairy helper (Q&A) | Ledger/DairyAssistant.cs `/ask` | Haiku | Owner, BillPhoto, consent | Answers questions from the centre's records and suggests payout or remind actions as **drafts** that the server checks (real farmer, amount no more than what is due) | Dairy only. There is no similar Q&A helper for other trades. `/parse-entry` (voice to entry) uses plain rules, not AI. |
| Service shop helpers | Ledger/ServiceAssistant.cs `/service/price-list/photo`, `/service/job-note` | Sonnet | Owner or member; BillPhoto on price-list | Price-list photo to price rows; a free-text note to a job card | Electrical/service shops only. |
| Admin AI (platform staff, not shops) | Shops/AdminAi.cs; screens/AiHelper.tsx | Haiku / Sonnet | Platform roles; `AdminAi:Enabled`, per-feature `AdminAi:Off:*`, `AdminAi:DailyLimit` | Brief, log search, draft reply, shop call brief, claims check, review, registration check. Phone numbers and emails are masked before sending. Each run is logged as "Claude (AI)" with fingerprints, PromptVersion and 👍/👎 feedback; masked text is cleared after 30 days. | This is the most governed of the AI features; the shop-side readers have no 👍/👎. |

Rule-based helpers that look "smart" but use **no AI**:
- **PharmacyAssist**: refills due from each patient's average buying gap (at least 3 buys); reorder = 30-day average daily sale × the supplier's measured delivery days, plus a 50% safety margin.
- **StockAlerts**: an "order today" Web Push at 8am in English, Hindi or Gujarati.
- **SalesInsights**: compares a period with the one before; lists items on the shelf that did not sell; a per-customer buying pattern (spend, usual gap, days since the last visit, usual items).
- **Reminders**: khata dunning with consent, at most one a week; a bill is chased only after it has aged; holds for noPhone, noConsent, moneyWaiting and similar. The shop taps send for each customer (wa.me) until a WhatsApp template is approved.
- **KhataDues**: due dates from each customer's credit days.
- **StockHealth, LastPrices, SupplierItems, OrderSignals**.
- **DairyBot**: a farmer's WhatsApp balance bot, plain rules.
- **DataChecks** and the service flags.

## 3. Daily workflows (files, rough steps)
- **Billing/POS**: screens/BillScreen.tsx (1,633 lines), components/ItemPicker, Keypad, ScanSheet (barcode), UnknownBarcode, HeldBills, OrderPay; backend Ledger/LedgerService.Bills.cs, BillItems, BillPayments, BillSpeed. Steps: tap tiles or scan an item (1 per item, plus a +/- tap for quantity), pick a customer (search 2–4 taps; needed for khata), choose payment (UPI QR or cash or split, 2–3 taps), save, then share on WhatsApp (1–2). A 10-item bill takes about 15–25 taps. Weights and loose items need typing. Desk mode has typed rate, disc % and GST columns. Trade add-ons: TMT bar weight, PaintQuote, TradeBill, JewelleryBreakdown. **Billing has no AI**: no voice billing at the counter, and the household order reader is not wired to the counter.
- **Khata/credit and reminders**: screens/khata/*, CustomersScreen, CustomerScreen, DuesScreen, RemindersScreen (send one at a time), components/KhataTable, CreditDays; backend Ledger/Reminders.cs, Planner/KhataDues.cs, Passbook.cs, BalanceConfirmations.cs. Recording a payment takes 3–5 taps plus typing the amount. Reminders need a tap per customer. The message text is fixed and does not adapt to the customer's history.
- **Suppliers and purchase bills**: SuppliersScreen (702 lines), SupplierOrders, GoodsInScreen, GoodsToComeScreen, PurchaseUploadsScreen, ReceivedBySupplierScreen, components/SupplierPanels, LandedCost; backend Suppliers, GoodsReceipts, PurchaseOrders, SupplierReturns, SupplierItems, DistributorFiles (CSV import), InvoicePhotos. Without AI, a 20-line bill means typing item, quantity, rate, batch and expiry, about 100+ field entries. With AI: photo, read, then review each flagged line and price each new item. Supplier memory reduces repeat matching work.
- **Stock, items and reorder**: ItemsScreen, ProductScreen, CommonListScreen, PickItemsScreen (master list picker), StocktakeScreen, StockHealthScreen, StockStatementScreen, MedicineStockScreen, GodownsScreen, LotsScreen, SerialsScreen, TagsScreen; backend Catalogue/* (MasterItems, StarterItems, StockService, StockLedger, Batches, Barcodes, Godowns); reorder from PharmacyAssist /reorder, StockAlerts and components/OrderToday plus lib/reorder.ts. Adding an item: pick it from the master list (search plus 2–3 taps) or a label photo, then type the selling price. A stocktake means counting every item by hand.
- **Online store and orders**: screens/store/*, MyStoreScreen, OrderScreen, OrdersPlacedScreen, SaleOrdersScreen, StoreOrderSettings, DeliveryPlans/DeliveryRound; Planner/StoreEndpoints, OrderEndpoints, OrderUpdates, DeliveryPlans; household side Planner (OrderDrafts, MyRefills, CustomerAccount). AI exists only on the household side. On the shop side, packing, substitutes and pricing are manual.
- **Reports/GST**: ReportsScreen, DayReportScreen, ProfitLossScreen, BalanceSheetScreen, YearReportsScreen, SalesInsightsScreens, SalesByScreen, ItemMarginScreen, SizeReportScreen, StaffSalesScreen, GstExportScreen, H1RegisterScreen; backend Reports, GstExport, GstReturns, YearReports, DayReport. All are fixed reports with no natural-language Q&A or written summary for the owner.
- **Staff**: StaffScreen, ShiftsScreen, TillsScreen, StaffCapSetting, PasscodesPanel, TeamScreen; backend Shops/StaffEndpoints, Supervisor, CashierShifts, CashCounts, CashLimits, StylistPay, Identity/StaffLimits.
- **Expenses**: ExpensesScreen, KharchaMonth, CashBookScreen, BankBookScreen, Teams/TeamKharcha.cs; AI photo through BillPhotos.

## 4. Per-trade features (screens and backend)
- **Grocery/kirana**: master list (reports/Kirana master item list), loose weights, aisles (components/AisleTiles, lib/aisles), festivals (Catalogue/Festivals), the household planner and AI orders.
- **Medical**: MedicalScreen, MedicineStockScreen, PharmacyAssistScreens (refills, reorder), PharmacyMonthScreen, H1RegisterScreen; backend Prescriptions, Batches, PharmacyAssist, PharmacyMonth, Shops/PharmacyProfile; the invoice reader in `medical` mode.
- **Hardware/paint**: PaintQuote, PaintersScreen (painter loyalty), BrandSchemes, components/RateCardImage; backend Trades, BrandSchemes, Loyalty; the TMT weight calculation in BillScreen.
- **Clothes**: SizeReportScreen, ExchangeSlipsScreen, TagsScreen; backend GarmentGst (₹2,500 GST slab), ExchangeSlips.
- **Jewellery**: JewelleryScreen and its panels (Book, Reports, Today, Workshop), OldGoldPanel, GirviTicket, LoansScreen, BridalScreen, MetalRates, JewelleryTagsScreen; backend Jewellery, JewelleryBook, OldMetalVouchers, GirviRules, Loans, Bridal. There is a separate Jewellery plan.
- **Beauty/salon**: AppointmentsScreen, ClientCardsScreen, PackagesScreen, SalonSetupScreen, components/SalonBooking, SalonVisits; backend SalonCards, StylistPay, Appointments, Planner/MySalon.
- **Electrical sales and service**: ServiceDeskScreen, JobsScreen, AmcScreen, ClaimsScreen, TripsScreen, SerialsScreen; backend Jobs, Workshop, Amcs, WarrantyClaims, Trips, ServiceAssistant (AI).
- **Dairy**: DairyScreen (dairyGrid), BardanaScreen; backend Dairy, DairyChecks, DairyAssistant (AI), DairyBot (rules).
- **Others**: RoomsScreen/Stays, TableBookings, MeterCard/MeterReadings, MallFeedsScreen, Prepaid, GiftVouchers.

## 5. Data the app already holds that AI could use
- **Sales**: bills and lines by item, customer, staff and time (SalesInsights already computes per-customer usual gaps and usual items).
- **Khata**: balances, due dates (credit days), reminder history, consent log, payments and passbook, disputes.
- **Stock**: the stock ledger, batches with expiry, godowns, serials, the last stock-in, stock health, and holds.
- **Suppliers**: purchase bills, supplier-item links and **supplier wording memory**, last prices, measured delivery days, purchase orders, returns, distributor CSV files.
- **Demand**: customer item requests (with photos), household order drafts (AI output vs final order), usage events, order signals, refills.
- **Catalogue**: the common/master list with GST and HSN and names in English and Hindi, plus master photos.
- **Expenses**: categories and team kharcha. **Trade data**: dairy fat/SNF history, salon visits, service jobs and AMC.

## 6. Where heavy manual work or judgement remains (AI opportunities)
1. **Counter billing by voice or a photographed list**: the household reader exists but the counter does not use it. A spoken or photographed list could become a draft bill against the shop's own items and prices.
2. **Selling price for new items, and checking every line of a purchase bill**: AI could suggest a price from the margin history, last price and MRP, and auto-accept lines the supplier memory matched with high confidence.
3. **Reorder quantities**: currently rules only (built for medical, reused by StockAlerts). AI could add festival or seasonal demand (Festivals data), customer item requests, and a draft PO sent to the supplier on WhatsApp.
4. **Khata collection**: reminders are sent one tap at a time with fixed text. AI could rank who to chase and write a polite message in Hindi or Gujarati suited to each customer's history.
5. **Owner Q&A ("aaj kitna becha", "who owes most")**: exists only for dairy (DairyAssistant). A cross-trade version could reuse the same pattern, where AI drafts suggested actions and the server checks them.
6. **Shopkeeper WhatsApp inbox**: incoming customer orders are not read by AI on the shop side.
7. **Item onboarding**: one label per photo. A shelf or rack photo could add many items at once; trade-specific fields (paint shade, garment size, jewellery HUID, weight and purity) are not handled.
8. **Expense categorisation and the month-end summary or GST explanation**.
9. **Stocktake**: counting from shelf photos is a hard problem with lower confidence.

## 7. Governance gaps to fix before scaling AI
- `Features.Ai` is unused. All AI rides on `bill_photo`.
- The budget is global; there is no per-shop or per-plan quota and no tracking of cost per shop.
- Shop-side readers have no 👍/👎 feedback and no PromptVersion logging, unlike AdminAi.
- OrderDraft accuracy data is collected but nothing measures it.
- Consent is per user, not per shop. Staff each consent separately (good), but a shop has no overview.
- Sarvam voice calls bypass AiBudget.

## 8. Earlier reports and their status
- **"AI agent for adding products"**: a four-step bill-to-item pipeline, supplier memory, per-trade fields and "never guess" lists, under ₹1 a bill, a shadow-mode test. Built: invoice reading, supplier memory, new-item proposals and the label reader. Not built: per-trade fields, an undo button, and the evaluation on 50–100 real bills.
- **"AI order agent for kirana"**: one cached Haiku call escalating to Sonnet, four phases (in-app, voice, WhatsApp...). Phases 1–3 are built (OrderDrafts, VoiceAndConsent, WhatsAppOrders). Evals and DPDP are partly done (consent and 30-day deletion).
- **"Shop subscriptions and AI admin agent"**: "rules find problems, the LLM writes, humans approve". Built as AdminAi (Phase D).
- **"Village dairy AI automation"**: "automate the queue, approve the money"; one dairy agent drafts and never pays. Built: DairyAssistant, slip and statement reading, rule flags, DairyBot.
- **"POS development summary"**: phases 1–3 of the POS (counter, selling tools, malls). It lists hardware not yet tested as an open item.
