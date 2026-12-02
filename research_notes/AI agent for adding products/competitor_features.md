# Competitors: adding products by scanning a bill, a photo or a label (India and global)

Research date: 2 Dec 2026. Method: web search (about 15 searches). Direct page fetches of knowledge.mybillbook.in and margcompusoft.com failed because those hosts are blocked in this session's network, so the facts below come from search-result extracts of vendor pages. Treat them as vendor claims unless noted. Undated third-party pricing is marked.

## 1. Which Indian billing / inventory / pharmacy / jewellery apps offer AI bill scan or purchase import, and how does it work?

### Takeaway
AI purchase-bill scanning (photo/PDF to a draft purchase entry) is now table stakes among the big Indian SME billing apps: Vyapar, myBillBook (Mira AI), Swipe (Purchase AI), Zoho Books (Zia Autoscan) and Munim all have it. All of them make the user review the draft before saving. Pharmacy software does it differently: it imports distributor files (Excel/CSV/DBF/TXT, and PDF in Marg's case) and maps them to existing items. No vendor publishes independent accuracy figures, and Vyapar's own help says OCR captures only 50–80% of data correctly on first entry.

### Cited Findings
**Vyapar**
- Its AI bill scanner reads a purchase bill (items, quantities, prices, taxes) and fills in a purchase entry for the user to review. On desktop the flow is Add Purchase, then "Upload Bill" — [Vyapar OCR page](https://vyaparapp.in/ocr-scanner-software)
- Its help covers the case where the wrong column is detected: there is a "Review Columns" screen to check before upload — [Vyapar OCR page](https://vyaparapp.in/ocr-scanner-software)
- Vyapar TaxOne OCR accepts PDF/JPG/PNG/WebP up to 5 MB, takes up to 10 invoices per upload, and lets the user delete line items at the verify step. It says OCR efficiency for capturing purchase data is 50–80% on initial entry — [Vyapar TaxOne help](https://taxone.vyapar.com/help/articles/ocr-purchase)
- A Play Store reviewer asked for scanning on mobile and said myBillBook already had it, which suggests Vyapar's scan was desktop-first at some point. The review is undated in the extract — [Google Play listing](https://play.google.com/store/apps/details?id=in.android.vyapar&hl=en_CA)
- A third-party review says a photographed bill adds items to stock, but that Vyapar's "AI" reorder prediction does not really exist — [smallretailai.com review (2026)](https://smallretailai.com/vyapar-app-review-for-small-retail/)

**myBillBook (FloBiz)**
- Mobile "Scan & Record": take a photo or upload a supplier bill, and it auto-fills invoice number, party and items, then updates stock — [myBillBook feature page](https://mybillbook.in/s/features/scan-and-record-bills/); [help article](https://knowledge.mybillbook.in/articles/2564722-how-to-auto-enter-purchase-bills-and-update-stock-from)
- Web version "Mira AI" (in the changelog for Sep 2026): upload a PDF or image and it reads party, items, tax and totals into a draft. Limits: PDF/JPG/JPEG/PNG, up to 5 MB, max 5 pages. Path: Purchase Invoices, then Create, then Autofill panel — [Mira AI help](https://knowledge.mybillbook.in/articles/0277647-scan-and-record-a-purchase-bill-with-mira-ai-web); [changelog](https://mybillbook.featurebase.app/changelog)
- UX details worth copying: a green "New" tag on parties or items that don't exist yet (they are only created on save), and an "Incomplete Scans" list that keeps unsaved scans for later — [Mira AI help](https://knowledge.mybillbook.in/articles/0277647-scan-and-record-a-purchase-bill-with-mira-ai-web)
- Its own caveats: verify GSTIN, HSN and GST rates because the AI can miss details, and PDFs read more accurately than camera photos — [Mira AI help](https://knowledge.mybillbook.in/articles/0277647-scan-and-record-a-purchase-bill-with-mira-ai-web)

**Swipe**
- "Purchase AI": a photo or PDF of a supplier invoice or PO is read for vendor, invoice number, dates, line items, GST and totals, then the user reviews, edits and saves — [Swipe Purchase AI](https://getswipe.in/us/purchase-ai); [getswipe.in/ai](https://getswipe.in/ai)
- Flow: Purchases, then "Upload Purchases with AI". Existing items show in yellow and new items in green. **Limitation:** it does not work when Batch/IMEI is enabled, so pharmacy (batch/expiry) and mobile/electronics (IMEI) shops can't use it — [Swipe community](https://community.getswipe.in/t/is-ocr-available-in-swipe-for-purchase-documents-upload/3995)

**Zoho Books / Zoho Inventory (Zia Autoscan)**
- Autoscan quotas: Free/trial 50 scans a month, Standard/Professional 200, Premium and above 1,000. The add-on is 50 scans a month at ₹499 monthly or ₹419 a month billed annually (India). Third-party sources; the Bahrain page shows $8 per 50 scans — [Zoho pricing (BH)](https://www.zoho.com/bh/books/pricing/); [swapbiswas.com](https://swapbiswas.com/blog/zoho-books-pricing/); [codroiditlabs](https://codroiditlabs.com/zoho-books-free-plan/)
- India plans run from ₹749 a month (Standard, annual) to ₹7,999 (Ultimate). The Free plan lasts as long as FY revenue is at or under ₹25 lakh — [appadvisor.in](https://appadvisor.in/software/zoho-books); [turia.in](https://turia.in/tools-for-ca-firms/zoho-books-accounting-software/)
- One source says autoscan covers 15 languages; another says Hindi/Arabic receipts are handled poorly (unverified) — [invoicedataextraction.com](https://invoicedataextraction.com/blog/best-receipt-scanner-for-zoho-books)

**Munim (themunim.com)**
- "AI Purchase Bill Scanner" reads PDF/JPEG/PNG and creates the purchase bill entry — [Munim scanner](https://themunim.com/billing-software/ai-purchase-bill-scanner/); [Munim help](https://themunim.com/helpdesk/ai-based-purchase-bill-creation/)
- Smaller vendors (BusinessBook Plus, Likhtam) also advertise AI purchase-bill scanners, so the feature is commoditising — [businessbookplus](https://businessbookplus.com/ai-purchase-bill-scanner.html); [likhtam](https://likhtam.com/features/ai-scanner)

**Gofrugal**
- Its purchase page talks about AI-driven reorder and "scan and inward products using mobile". That is barcode-scan goods inward, not bill OCR. I found no evidence of bill OCR — [Gofrugal purchase management](https://www.gofrugal.com/retail/features/purchase-management.html)

**Busy**
- Imports GSTR-2B JSON and reconciles it against purchases, showing matched, missing and mismatched invoices. I found no evidence of photo bill scanning. The FAQ steps look dated (2A/2B era) — [Busy GSTR reconciliation](https://busy.in/accounting-software/gstr-reconciliation/); [Busy FAQ](https://busy.in/faqs/how-to-import-purchase-data-in-busy-for-reconcilation-with-gstrb-answerid-56038/)

**Marg ERP (pharma)**
- Marg says purchase bills can be imported from Excel, CSV or PDF. Other Marg pages list Excel/DBF/CSV/TXT and "any excel or csv format". The supplier's PDF bill is pulled into the ERP — [Marg pharmacy page](https://margcompusoft.com/retail/pharmacy_software.html); [Marg pharma distribution](https://margcompusoft.com/distribution/pharma_software.html)
- ERP-to-ERP: the distributor's sales bill is uploaded as the retailer's purchase "in single click", with item mapping to existing products. There is also auto purchase entry when distributor invoices arrive under Marg's ordering flow — [Marg wholesale page](https://margngp.com/wholesales.html); [Marg blog](https://margcompusoft.com/m/quick-billing-and-smart-ordering-in-a-pharmacy-software-how-chemists-can-run-their-pharmacy-better/)
- "Purchase Import" sits in the Basic edition of Marg ERP9+ Pharma Distribution, from $90 for a full single-user licence (third-party listing, verify) — [SoftwareSuggest](https://www.softwaresuggest.com/marg-pharmaceutical)

**Other pharmacy tools**
- eVitalRx: loads purchase data from a CSV and can fetch that file from Gmail — [Techjockey](https://www.techjockey.com/blog/best-medical-store-software)
- Waves ERP: imports CSV/Excel distributor bills, including Pharmarack-format files — [Waves ERP FAQ](https://waveserp.com/faqs/pharmacy-eprescription-pharmarack-integration/)
- PharmacyPro: pulls distributor invoices from an email inbox (CSV/Excel/TXT) and claims "zero re-typing" — [pharmacypro.io](https://pharmacypro.io/features/purchase-inward)
- Medeil: described only as billing plus barcode scanning; I found no purchase import or OCR — [Techjockey](https://www.techjockey.com/blog/best-pharmacy-billing-software)

**Jewellery**
- Omunim: GST billing, stock, tagging and barcode label software. IndiaMART listings give inconsistent prices (₹8,500 "per month" with a lifetime licence; ₹10,000 a year for some ERP packages). I found no AI scan or import evidence — [IndiaMART Omunim](https://m.indiamart.com/omuniumsoftware/barcode-software.html)
- Jewel PRO (Bigg Stock): no public pricing and no AI features found — [G2](https://www.g2.com/products/jewel-pro/pricing)

### Inferences
- The common pattern across myBillBook, Swipe and Vyapar is: upload, then an AI draft, then colour-coded new vs existing items, then human review, then save. A new app must at least match this and compete on accuracy, batch/expiry support, and item matching.
- The weak spot is variant-heavy trades. Swipe excludes Batch/IMEI items. Generic OCR scanners don't capture pharma batch/expiry/MRP/free quantity, jewellery gross/net weight/purity/making charge, or paint shade codes. That is the opening for a multi-trade app.
- In pharmacy, structured distributor files beat OCR. Marg's ERP-to-ERP import and CSV-by-email tools (eVitalRx, PharmacyPro) are the bar that medical shops expect.

### Gaps
- I couldn't get first-party detail on RetailGraph, eRx/Ecogreen, PharmEasy/Pharmarack retailer tools, Khatabook, Dukaan, Bharat Billing, KiranaPro, Lio, Tally add-ons or Udaan/Jumbotail retailer apps. None showed bill-scan features in the results. Udaan/Jumbotail are documented only as B2B ordering and credit platforms ([Redseer](https://redseer.com/?p=89666); [YourStory](https://yourstory.com/2025/07/udaan-acquires-shopkirana-in-all-stock-deal)).
- I found no first-party evidence of Pharmarack pushing purchase data into retailer software, or of an "e-Pharmacy purchase sync" product.
- Whether scanning is free or plan-gated in Vyapar, myBillBook and Swipe was not confirmed.
- "Jewel Pro AI" as a product was not found.

## 2. GSTR-2B import, distributor data and product databases with images

### Takeaway
GSTR-2B is used for reconciliation (Zoho, Tally, Busy), not as a way to create items: 2B has invoice-level tax totals but no line items. Zoho's "Create and Match" can create a missing transaction from 2B. India's main barcode/product-image source is GS1 DataKart, which needs a subscription and has no public API docs. Square uses third-party barcode databases plus AI rewriting.

### Cited Findings
- Zoho Books fetches GSTR-2B through GST portal API access. Unmatched records show as "Missing in Zoho Books" and "Create and Match" creates the transaction — [Zoho GSTR-2B help](https://www.zoho.com/in/books/help/gst/gstr2b-reconcile.html); [Zoho community](https://help.zoho.com/portal/en/community/topic/gstr-2b-in-zoho-books-23-12-2020)
- Zoho also supports IMS (accept/reject/pending on supplier invoices) — [Zoho IMS](https://www.zoho.com/in/books/help/gst/ims.html)
- TallyPrime downloads or imports 2B (Alt+Z download, Alt+O import) into a GSTR-2B Reconciliation report. Its docs don't say it auto-creates vouchers — [Tally help](https://help.tallysolutions.com/gstr-2b-reconciliation/)
- GS1 India DataKart is a national product repository where brand owners share data with retailers. Images are PNG/JPG up to 5 MB, and it needs a GS1 subscription. "API integration with ERPs" is listed, but there are no public API docs — [GS1 DataKart](https://www.gs1india.org/services/datakart); [GS1 how-to PDF (2024)](https://admin.gs1india.org/uploads/How_to_Add_Product_b965aa8071.pdf); [GS1 blog](https://www.gs1india.org/blog/how-to-use-gs1-india-datakart-for-managing-and-sharing-product-data-efficiently)

### Inferences
- 2B is good for catching missed purchase bills and pre-filling supplier, invoice number, date and tax totals, but it can't create products. It should be a cross-check on the scanned bill, not the source of items.
- A local barcode-to-name/image lookup (GS1 plus a crowd-sourced catalogue) is a moat that Indian SME apps don't visibly advertise.

### Gaps
- I couldn't confirm GS1 DataKart API pricing or access terms for software vendors.
- I couldn't confirm whether Vyapar or myBillBook ship a built-in barcode product library.

## 3. Global references (QuickBooks/Xero, Dext/Hubdoc, Shopify, Square, Lightspeed, Loyverse)

### Takeaway
Globally, receipt capture (Dext, Hubdoc, QuickBooks) targets accounting, not item creation. The closest "photo to product" features are Square's Photo Studio (photo to catalogue item, background removal, AI descriptions, barcode-database lookup) and Shopify Magic (AI descriptions and background edits). I found no mainstream "photograph a shelf to get products" feature.

### Cited Findings
- Dext Prepare: UK from £2.50 per client per month (accountant pricing); Canada direct CAD $31.50 a month for 250 documents and 5 users; line-item extraction is capped by plan — [Dext UK](https://dext.com/uk/pricing/prepare); [Dext CA](https://dext.com/ca/pricing/prepare-direct); [Dext US](https://www.dext.com/us/pricing/prepare-direct/)
- Square Photo Studio app: create Square items from photos and sync to the catalogue, with auto background removal and a beta "AI Environments" — [App Store](https://apps.apple.com/us/app/photo-studio-by-square/id1593757938)
- Square: barcode-scanned items get info from third-party databases, rewritten by AI into descriptions. A "Generate" button writes descriptions. Images are JPG/PNG/GIF up to 15 MB, 2000×2000 recommended — [Squaremates community](https://community.squareup.com/t5/AI-Tools/Ask-the-Squaremates-team-How-can-Square-s-AI-help-your-business/m-p/852176/highlight/true); [Square image help](https://squareup.com/help/us/en/article/8267-upload-images-to-your-item-library)
- Shopify Magic: AI product descriptions (a "starting point", not publish-ready) and background removal/generation. Free on all plans per one source, "free for a limited time" per another — [eesel.ai](https://www.eesel.ai/blog/shopify-magic-ai-tools-in-theme-editor); [rewarx review](https://www.rewarx.com/blogs/shopify-magic-image-generator-honest-review-2026)

### Inferences
- Copy Square's chain: barcode, then database lookup, then AI cleanup, then a photo with background removed. That gives a clean catalogue for long-tail trades.
- Shelf-photo bulk creation looks like a real whitespace, but it's risky on accuracy. Pair it with barcode confirmation.

### Gaps
- No data found for Hubdoc, QuickBooks receipt capture, Xero, Lightspeed or Loyverse photo features. Their searches returned nothing relevant.

## 4. Pricing, free quotas, accuracy complaints and time-saved claims

### Takeaway
Only Zoho publishes scan quotas (50/200/1,000 a month plus a paid add-on). The only published accuracy figure is Vyapar TaxOne's self-reported 50–80%. I found no Play Store complaints specifically about bill-scan accuracy, and no quantified time-saved claims.

### Cited Findings
- Zoho quotas and add-on pricing: see Q1 — [swapbiswas.com](https://swapbiswas.com/blog/zoho-books-pricing/)
- Vyapar 50–80% OCR capture — [Vyapar TaxOne help](https://taxone.vyapar.com/help/articles/ocr-purchase)
- myBillBook: PDFs are more accurate than photos, and GSTIN/HSN/rates need checking — [Mira AI help](https://knowledge.mybillbook.in/articles/0277647-scan-and-record-a-purchase-bill-with-mira-ai-web)
- myBillBook reviews complain about calculation errors and slow support ("we will rectify it soon"), not about scanning — [Capterra](https://www.capterra.com/p/202732/FloBooks/reviews/); [hostingcharges.in](https://www.hostingcharges.in/comparisons/my-billbook-vs-vyapar)

### Inferences
- Accuracy is the battleground. Publishing per-field confidence, and learning from corrections (supplier-specific item mapping) would set an app apart.

### Gaps
- Play Store review text couldn't be mined directly. There were no Inc42/ET/YourStory articles on AI bill-scan launches in the results.

## 5. Gaps and opportunities for a multi-trade app (medical, grocery, jewellery, hardware, paint, electrical, beauty, clothes)

### Takeaway
Generic bill OCR exists everywhere, but trade-specific fields, learned supplier-to-item mapping, and structured distributor feeds are thin or missing outside pharma ERPs.

### Cited Findings
- Swipe AI import is blocked for Batch/IMEI items — [Swipe community](https://community.getswipe.in/t/is-ocr-available-in-swipe-for-purchase-documents-upload/3995)
- Marg's pharma import maps distributor items to existing products, which shows that item mapping is the key step — [Marg wholesale](https://margngp.com/wholesales.html)
- Email-ingest of distributor CSVs is already used by eVitalRx and PharmacyPro — [Techjockey](https://www.techjockey.com/blog/best-medical-store-software); [pharmacypro.io](https://pharmacypro.io/features/purchase-inward)

### Inferences
- **Copy:** colour-coded new vs existing items, an incomplete-scans queue, PDF-first advice, multi-page and batch upload (10 bills), human review before save, and a "Review Columns" fallback.
- **Avoid:** silently creating items, excluding batch/variant items, unbounded "AI" claims, and hidden quotas.
- **Opportunities:**
  - Trade templates. Pharma: batch, expiry, MRP, free quantity, scheme. Jewellery: gross/net weight, purity, making, HUID. Paint: base and shade. Clothes: size/colour matrix. Hardware/electrical: units, packs.
  - Supplier memory: the same supplier line always maps to the same item.
  - Distributor file ingest from email/WhatsApp (CSV/DBF/PDF).
  - 2B cross-check.
  - Barcode lookup with GS1 or a crowd-sourced catalogue and images.
  - Label/photo to item for unbarcoded goods.

### Gaps
- No evidence found on how competitors handle clothes size matrices, paint shades or jewellery weights in scanning. That is probably unsupported, but not confirmed.
