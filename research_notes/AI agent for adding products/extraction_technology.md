# Extraction technology: reading Indian purchase bills, product photos and label photos into product rows (as of Dec 2026)

Research notes. Every cited fact has a source link. Things I could not verify in this session are in "Gaps". Things I worked out myself (cost maths, design advice) are in "Inferences".

Source access note: many hosts were blocked by this session's network allowlist (arxiv.org, aimultiple.com, dev.to, aws.amazon.com, developer.mozilla.org). Anthropic docs (platform.claude.com) were fetched directly and are the most reliable figures here. Figures for other vendors come from search-result summaries, not from the vendor pages themselves, and should be checked again before you rely on them.

Exchange-rate assumption used for rupee figures: about ₹85 to US$1 (my assumption, not sourced). Check the current rate.

---

## 1. Which vision model: Claude 5.5 family capabilities, limits and pricing

### Takeaway
All three current Claude models (`claude-haiku-5-5`, `claude-sonnet-5-5`, `claude-opus-5-5`) support images, PDFs and structured outputs that are guaranteed to match a JSON schema. All three use the high-resolution image tier (up to 2,576 px on the long edge, at most 4,784 image tokens per image). Haiku 5.5 costs $0.10 / $0.50 per million input/output tokens, which makes a typical one-photo bill cost well under a rupee. Sonnet 5.5 costs about 20 times more and Opus 5.5 about 40 times more.

### Cited findings

**Pricing (USD per million tokens, Claude API, standard/global routing)** — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)

| Model | Input | Output | 5-min cache write | Cache hit | Batch input / output |
|---|---|---|---|---|---|
| Claude Opus 5.5 | $4 | $20 | $5 | $0.20 (0.05x) | $2 / $10 |
| Claude Sonnet 5.5 | $2 | $10 | $2.50 | $0.10 (0.05x) | $1 / $5 |
| Claude Haiku 5.5 (prompt ≤100k tokens) | $0.10 | $0.50 | $0.125 | $0.01 | $0.05 / $0.25 |
| Claude Haiku 5.5 (prompt >100k tokens) | $0.50 | $2.50 | $0.625 | $0.05 | $0.25 / $1.25 |
| Claude Haiku 4.5 (older, for comparison) | $1 | $5 | $1.25 | $0.10 | $0.50 / $2.50 |

- The Batch API gives a 50% discount on both input and output. Batch and caching discounts stack. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- Haiku 5.5 is priced by prompt length: a request whose prompt is over 100,000 tokens pays 5x the prices. Each request is priced on its own. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- Setting `inference_geo: "us"` (US-only inference) adds a 1.1x multiplier. Global routing is the default and costs the standard price. No India region is listed. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- Defining tools adds a fixed system-prompt overhead of 286 tokens on Opus 5.5, Sonnet 5.5 and Haiku 5.5 (Haiku 5.5: 406 tokens with tool_choice any/tool). — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- Claude 4.7 and later use a newer tokenizer that makes about 30% more tokens for the same text. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)
- The API has no free tier. Credits start at $5. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)

**Image limits and token cost** — [Anthropic vision docs](https://platform.claude.com/docs/en/build-with-claude/vision)
- Supported models include `claude-opus-5-5`, `claude-sonnet-5-5` and `claude-haiku-5-5`.
- Image tokens = ⌈width/28⌉ × ⌈height/28⌉, counting 28×28-pixel patches.
- High-resolution tier (Claude 4.7 and later, so all 5.5 models): long edge up to 2,576 px and at most 4,784 image tokens. The standard tier (older models) stops at 1,568 px / 1,568 tokens. Larger images are scaled down automatically. You do not need to turn this on.
- Example costs from the docs: 1000×1000 px = 1,296 tokens; 1920×1080 = 2,691 tokens on high-res; 3840×2160 is scaled down to 2576×1449 = 4,784 tokens. At Opus 5.5 prices a 1000×1000 image costs about $5.18 per thousand images, and a 4K image about $19.14 per thousand.
- High resolution can use up to about 3x the image tokens of the standard tier. The docs advise downsampling when you do not need the detail, but say dense documents do benefit from high resolution.
- Formats: JPEG, PNG, GIF, WebP. HEIC is not listed, so convert on the phone.
- Limits: 8000×8000 px per image; 10 MB per image (base64) on the Claude API (5 MB on Bedrock); 600 images per request (100 for 200k-context models); 128 MB per request. More than 20 images in one request brings a stricter per-image size limit; keep each image's long side at 3,000 px or less.
- Documented weaknesses: it "might hallucinate or make mistakes when interpreting low-quality, rotated, or very small images under 200 pixels". Counts of many small objects are approximate. The docs say to verify outputs for high-stakes uses.
- The Files API lets you upload once and refer to the file by `file_id`, which keeps requests small for multi-turn or multi-image calls.

**PDF support** — [Anthropic PDF docs](https://platform.claude.com/docs/en/build-with-claude/pdf-support)
- Supported on Opus 5.5, Sonnet 5.5 and Haiku 5.5. Each page is turned into an image, and the page's extracted text is sent alongside it.
- Cost per page: 1,500–3,000 text tokens, plus a page image capped at 1,568 image tokens on every model (PDF pages are fitted to the standard tier, not the high-res tier).
- Up to 600 pages per request (100 when the context window is under 1M); 128 MB per request.
- Inline PDF processing is eligible for zero data retention (ZDR). The docs advise putting pages upright before sending.

**Structured outputs** — [Anthropic structured outputs docs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- Stable (generally available) on Haiku 5.5, Sonnet 5.5 and Opus 5.5. You set it with `output_config.format = {type: "json_schema", schema: ...}`, or with `strict: true` on a tool.
- It uses constrained decoding, so the response always matches the schema. You never need a retry because the JSON was malformed.
- Supported: basic types, `enum`/`const`, `anyOf`/`allOf`, `$ref`/`$defs`, `required`, string formats. `additionalProperties` must be false.
- Not supported: `minimum`/`maximum`/`multipleOf`, `minLength`/`maxLength`, `oneOf`, recursive schemas, array `minItems` other than 0 or 1. Numeric range checks such as "GST rate in {0,5,18,40}" must therefore be an `enum` or be checked in your own code.
- The first use of a schema is slower while its grammar compiles. Compiled grammars are cached for 24 hours from last use.
- Changing `output_config.format` breaks the prompt cache.

### Inferences
- **Per-bill cost (my own maths from the prices above).** Assume one phone photo of a bill scaled to the high-res cap (~4,784 image tokens), ~1,500 tokens of instructions and schema (cacheable), and ~2,500 output tokens of JSON for a 20-line bill:
  - Haiku 5.5: ~6.3k × $0.10/M + 2.5k × $0.50/M ≈ **$0.0019 per bill (about ₹0.16)**. Batch: about ₹0.08.
  - Sonnet 5.5: ~6.3k × $2/M + 2.5k × $10/M ≈ **$0.038 per bill (about ₹3.2)**.
  - Opus 5.5: ~6.3k × $4/M + 2.5k × $20/M ≈ **$0.075 per bill (about ₹6.4)**.
  - Output tokens are most of the cost on Sonnet and Opus. Use short JSON keys and leave out redundant fields.
  - A two-page bill (two photos) adds about 4.8k input tokens: about +₹0.04 on Haiku, about +₹0.8 on Sonnet.
- **Per product or label photo.** Crop to about 1024×1024 (1,369 tokens) and expect ~300 output tokens. That is about $0.0004 (₹0.03) on Haiku 5.5 and about $0.007 (₹0.6) on Sonnet 5.5.
- **The tiered plan is very cheap.** Run Haiku 5.5 on every bill and escalate about 20% of bills to Sonnet 5.5. That averages roughly ₹0.8 per bill. A shop entering 300 purchase bills a month would cost about ₹250/month, even with a generous escalation rate.
- **PDFs: send page images instead.** For WhatsApp-forwarded scanned PDFs, PDF pages are capped at 1,568 image tokens, which is lower detail than the 4,784-token high-res tier for photos. For dense or small-font scanned bills, it is probably better for the backend to turn each page into a ~2,000–2,576 px image (for example with PDFium or Docnet in .NET) and send that as an image. For PDFs that are born digital (made by Tally, Busy or Marg), the extracted text layer makes the native PDF route accurate and cheap.
- Prompt caching helps only with the fixed system prompt and schema (~1.5k tokens). At Haiku prices that saving is negligible. It matters more on Sonnet and Opus.

### Gaps
- No public benchmark specifically for Claude 5.5 models on invoices or receipts was found. Anthropic's pages do not publish document-extraction accuracy figures.
- I did not check rate limits per tier, or Batch API turnaround time. Earlier docs said most batches finish within 1 hour and always within 24 hours; I did not re-check this in this session.

---

## 2. Dedicated OCR / document AI compared with vision LLMs on Indian bills

### Takeaway
Cloud invoice processors (Azure prebuilt invoice, Google Document AI Invoice parser, AWS Textract AnalyzeExpense) cost about $10 per 1,000 pages ($0.01/page, about ₹0.85). That is several times more than Claude Haiku 5.5 per bill and far less than Sonnet or Opus. None of them understands Indian GST concepts (free/scheme quantity, CGST/SGST/IGST split, HSN, MRP) without custom work. For a small-shop app that must handle Hindi, regional-language and handwritten kachcha bills, a vision LLM with a schema plus your own arithmetic checks is the more practical main engine. Classic OCR (Tesseract, PaddleOCR) is at most a cheap pre-check.

### Cited findings
- **Google Document AI Invoice parser:** $0.10 per "count", where one count is up to 10 pages. That is roughly $10 per 1,000 pages for documents of 10 pages or fewer; savings-plan rates are $0.09–$0.08 per count. — [Google Document AI pricing](https://cloud.google.com/document-ai/pricing) (from a search-result summary; page not fetched directly)
- **Azure Document Intelligence prebuilt invoice:** a 2026 third-party blog quotes $10 per 1,000 pages (Read $1.50, custom extraction $30 per 1,000). Microsoft's own pricing page did not show the figures in search results. — [Activepieces blog, 2026](https://www.activepieces.com/blog/azure-document-intelligence-pricing-per-model-in-2026); [Azure pricing page](https://azure.microsoft.com/pricing/details/ai-document-intelligence/). A 2025 Microsoft Q&A answer gives about $1.25 per 100 pages for a general prebuilt model, so sources conflict. — [Microsoft Q&A](https://learn.microsoft.com/en-us/answers/questions/5592258/how-is-azure-document-intelligence-priced)
- **AWS Textract AnalyzeExpense:** a search summary of the AWS pricing page gives an invoice example at $0.01 per page, and $0.008 per page after one million pages (US West). A third-party calculator lists $1.50 per 1,000 pages instead, so sources conflict. Textract bills per page, not per API call. — [AWS Textract pricing](https://aws.amazon.com/textract/pricing/); [Activepieces Textract 2026](https://www.activepieces.com/blog/aws-textract-pricing-2026-cost-per-1000-pages.md)
- **Benchmarks (older, mostly before 2025, so possibly outdated):**
  - A HackerNoon test reported Gemini 1.5 Pro at about 90% overall and 94.2% on tables. GPT-4o scored 38.5% on tables when given OCR text instead of the image. Image input tends to beat sending OCR text. — [HackerNoon](https://hackernoon.com/can-your-llm-handle-an-invoice-i-tested-5heres-the-truth) (old models, method not verified)
  - AIMultiple's invoice OCR benchmark ranked Claude 3.5 Sonnet highest overall in a December 2024 test. The page was updated in 2026, but I could not read the newer results. — [AIMultiple](https://aimultiple.com/invoice-ocr)
  - A 2025 paper reports about 91% accuracy on line items, slightly below header fields; line items are the hardest part. — [arXiv 2510.15727](https://arxiv.org/pdf/2510.15727)
  - Berghaus et al. (Aug 2025) compare multimodal image input with text parsing for invoices, broken out by section including line items. The score tables could not be retrieved. — [arXiv 2509.04469](https://arxiv.org/abs/2509.04469)
  - ReceiptBench (ACL 2026) tests nested line-item parsing on 10,000 receipts. Model results could not be retrieved. — [ACL Anthology](https://aclanthology.org/2026.acl-long.2135.pdf)

### Inferences
- The pattern across benchmarks: header fields (supplier, invoice number, date, totals) are extracted much more accurately than line items. Most errors on Indian bills will be in line-item tables.
- **Cost per page.** Cloud document AI (about ₹0.85/page) costs about 5x Haiku 5.5 (about ₹0.16/bill), about a quarter of Sonnet 5.5, and about an eighth of Opus 5.5. You would still need an LLM or rules on top to map the output to GST fields, free quantity and MRP. Its main advantage is per-word confidence scores and bounding boxes, and Claude can return approximate coordinates too.
- **Handwritten kachcha bills, Devanagari and regional scripts.** General-purpose vision LLMs handle mixed Hindi/English, abbreviations ("pcs", "dz", "ctn") and context ("10+1" for a free item) far better than template OCR. I have no measured Indian-specific accuracy figures; see Gaps.
- **Thermal receipts.** They fade, and their small, low-contrast print suffers most from phone compression. Send them at full high-res (long edge ~2,000–2,576 px) and avoid heavy JPEG compression.
- **Tesseract and PaddleOCR (open source, free).** Useful on the phone or server as a quick check that a photo is legible (word count or confidence threshold) before you pay for an LLM call. They are not the main extractor for tables, and I found no 2025–26 Indian-invoice accuracy numbers for them.

### Gaps
- No public benchmark on Indian GST invoices, kachcha bills, Hindi or regional-script bills, or thermal-printed Indian bills was found for any vendor or model. **Build your own test set of about 100–200 real bills from target shops**, and measure field-level and line-level accuracy per model before choosing.
- Language support for Hindi/Devanagari in Azure's invoice model, Google's Invoice parser and Textract AnalyzeExpense was not verified in this session. From prior knowledge, Textract supports only a few Latin-script languages. Treat this as unverified.
- The official AWS and Azure price pages could not be fetched (network blocked).

---

## 3. Accuracy figures and failure modes specific to these documents

### Takeaway
I found no published, recent per-failure-mode accuracy numbers. The documented model limitations (rotation, blur, small text, approximate counting) plus general invoice-benchmark patterns (line items weakest) point to a predictable set of failures. Design the pipeline to catch them with arithmetic checks and user confirmation, not by trusting the model's own confidence.

### Cited findings
- Claude "might hallucinate or make mistakes when interpreting low-quality, rotated, or very small images under 200 pixels". — [Anthropic vision docs](https://platform.claude.com/docs/en/build-with-claude/vision)
- Resizing large images can make text less legible. The docs advise pre-resizing or cropping, without cropping away key context just to enlarge the text. — [Anthropic vision docs](https://platform.claude.com/docs/en/build-with-claude/vision)
- PDF pages should be rotated upright before sending. — [Anthropic PDF docs](https://platform.claude.com/docs/en/build-with-claude/pdf-support)
- Line-item accuracy (about 91%) was lower than header accuracy in a 2025 study. — [arXiv 2510.15727](https://arxiv.org/pdf/2510.15727)

### Inferences (expected failure modes and mitigations, from general knowledge of Indian bills; not measured)
| Failure mode | What goes wrong | Mitigation |
|---|---|---|
| Line-item tables with merged or wrapped cells | Product name wraps onto 2 lines and becomes 2 items; batch/expiry columns shift | Ask for `line_no` and the printed amount for each line; check that the line count matches the e-invoice QR `ItemCnt` when a QR is present; flag lines with no amount |
| Rotated or skewed photos | Columns misread | Deskew and crop on the phone (document scanner) before upload |
| Blur or thermal fade | Digits misread (3/8, 1/7, 5/6) | Check blur on the phone (Laplacian variance) and ask for a retake; arithmetic checks |
| Small print on medicine strips | Batch number, expiry and MRP misread | Ask for a separate close-up photo of the strip; let the user confirm batch and expiry |
| Curved labels on bottles and tubes | Text cut off at the edges | Ask for 2 photos (front and back) or slowly rotate the item; merge the results |
| Handwritten quantities on kachcha bills | "1" vs "7", "/-" read as a digit | Always ask the user to confirm handwritten bills; lower the confidence score |
| Decimal or unit confusion | "1.5 kg" vs "15", "12x100ml" pack vs quantity, Indian digit grouping "1,00,000" | Separate `qty`, `unit`, `pack_size` fields; parse Indian numbers in code; check qty × rate |
| Free/scheme quantity | "10+2", "Free 1", "Sch" column added into billed quantity | Separate `billed_qty` and `free_qty` fields in the schema; explicit prompt examples |
| Discounts | Trade discount %, cash discount, scheme discount; before or after tax | Separate `disc_pct`, `disc_amt` fields; recompute the taxable value |
| GST split | CGST+SGST (within a state) vs IGST (between states) mixed up | Rule: if the supplier's state code (first 2 GSTIN digits) equals the buyer's state, expect CGST = SGST = rate/2; otherwise IGST |
| HSN | 4/6/8-digit codes misread or taken from the wrong column | Check against an HSN master list; the HSN length rules depend on turnover |
| Totals | Round-off line, TCS, freight lines | Include `round_off`, `other_charges` in the schema; allow a ±₹1 tolerance |

### Gaps
- No measured per-field error rates for these cases on Claude 5.5 or any other model. They need an in-house test set.

---

## 4. Pipeline design (phone → .NET 10 backend → Claude → validation → user review)

### Takeaway
On the phone: capture, crop, deskew and compress, and read barcodes and QR codes. On the backend: queue the job, call Haiku 5.5 with a strict JSON schema, run deterministic arithmetic and GST checks, and escalate to Sonnet 5.5 (rarely Opus 5.5) only for bills that fail. Always show a review screen before rows are saved. Expect a few seconds to a few tens of seconds per bill, so process asynchronously.

### Cited findings
- Image size guidance: high-res tier long edge 2,576 px and at most 4,784 tokens. Images over 20 per request should stay at 3,000 px or less. JPEG/WebP accepted; 10 MB per image. — [Anthropic vision docs](https://platform.claude.com/docs/en/build-with-claude/vision)
- Structured outputs guarantee valid JSON. Numeric min/max constraints are not supported in the schema (enums are). The grammar is cached for 24 h. — [Anthropic structured outputs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- The Files API keeps payloads small for multi-image requests, but files are kept until deleted and are not ZDR-eligible. — [Anthropic vision docs](https://platform.claude.com/docs/en/build-with-claude/vision); [Anthropic data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)
- The Batch API gives 50% off but keeps data for 29 days and is not ZDR-eligible. — [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing); [Anthropic data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)
- The official SDK list on the docs includes C# (`MaxTokens = 1024` examples appear in the vision and PDF pages), so a .NET SDK exists. — [Anthropic vision docs](https://platform.claude.com/docs/en/build-with-claude/vision)
- ZDR organisations cannot call the API from a browser (CORS is blocked). Calls must go through your own backend. — [Anthropic data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention)

### Inferences (recommended design)
1. **Capture (React app on an Android phone).** Use a document-scanner flow with edge detection, perspective correction, auto-rotate using EXIF data, and a blur check. Allow several photos for one bill (page 1, page 2, the bottom with totals). Convert HEIC to JPEG/WebP. Resize to a long edge of about 2,000–2,576 px with JPEG quality about 80–85, which typically gives 300–800 KB per photo. That keeps image tokens at or below the 4,784 cap and upload time reasonable on 4G. Do not upscale small images.
2. **Run on the phone first (free).** Read EAN-13 barcodes and the e-invoice QR code (see sections 5–6). If the signed QR is present, pre-fill the header: supplier GSTIN, invoice number, date, total and item count.
3. **Upload** to the ASP.NET Core backend. Store the image in your own storage, create a job, and return a job ID. Process in the background (a hosted service or queue). Show progress in the UI by polling or with SignalR.
4. **First extraction call: Haiku 5.5.** Send all photos of one bill in a single request, in page order. Use the system prompt plus schema (cached), and `output_config.format` with a JSON schema containing:
   - `header` (supplier name and GSTIN, invoice number and date, buyer GSTIN, place of supply, totals, round-off)
   - `lines[]` (description, hsn, batch, expiry, mrp, pack, qty, free_qty, unit, rate, disc_pct, disc_amt, taxable, gst_rate enum [0,0.25,3,5,18,40, plus legacy 12,28], cgst, sgst, igst, amount, `source_page`)
   - `confidence` per line and per header field (low/med/high enum), and `unreadable_fields[]`
   - For product or label photos: name, brand, variant, size and unit, MRP, barcode if visible, mfg/expiry, batch, FSSAI/drug licence, plus HSN guess and confidence.
5. **Deterministic validation in C#:**
   - qty × rate − discount ≈ taxable (within ±₹0.5–1)
   - tax = taxable × rate
   - CGST = SGST unless IGST
   - sum of lines + tax + other charges + round-off = grand total
   - GST rate within the allowed set for the invoice date
   - GSTIN format and checksum
   - HSN in the master list
   - line count = QR `ItemCnt` when available
   - MRP ≥ rate
   - expiry date in the future
6. **Escalate.** If validation fails or any field is low-confidence, re-run only that bill on Sonnet 5.5. Give it the same images plus the specific discrepancies ("line 7: 12 × 45.50 ≠ 564.00"). Use Opus 5.5 only as a last resort, for example badly damaged bills or multi-page bills where line items continue across pages. If it still fails, mark the fields for the user to fix manually. Never silently "fix" numbers.
7. **Matching to the catalogue.** Match first by barcode, then by supplier item code, then by fuzzy name, using alias tables built up from past bills from the same supplier. Learn per-supplier column layouts over time. Prior bills from the same supplier can go in as cached few-shot context to raise accuracy.
8. **Review screen.** Show the extracted rows side by side with the cropped image region and highlight low-confidence or failed-check cells. The user confirms before stock and purchase entries are created. Log what the user corrects as ground truth for evaluation.
9. **Latency and async.** Use a real-time call for an interactive "scan now" flow. The Batch API (half price) suits overnight bulk import of an old pile of bills, but only if 29-day retention is acceptable.
10. **Cost control.** Use a per-shop monthly cap. Re-scanning the same image hash returns the cached result. Do not send images larger than the token cap needs.

### Gaps
- No measured latency figures for Haiku, Sonnet or Opus 5.5 on image extraction were found. Measure them in a pilot. The expected range is a few seconds for Haiku and longer for Sonnet and Opus with ~2.5k output tokens (an estimate, not sourced).
- Current GST rate slabs: the 0/5/18/40 structure (plus special rates such as 0.25% and 3%, and legacy 12/28 on bills dated before the change) comes from prior knowledge of the September 2025 GST rationalisation. It was not re-verified in this session.

---

## 5. Barcode reading from photos (EAN-13 on packs)

### Takeaway
Read barcodes on the device, not with the LLM. The LLM reads digits poorly and can make up check digits. Use the browser's BarcodeDetector API where available (Chrome on Android) and fall back to a JavaScript/WASM library such as ZXing. Always check the EAN-13 check digit.

### Cited findings
- No primary source could be fetched in this session (MDN was blocked).

### Inferences
- From prior knowledge (not verified in this session): BarcodeDetector is supported in Chrome on Android, needs HTTPS (a secure context), and supports `ean_13`, `ean_8`, `upc_a`, `code_128`, `qr_code` and others. It is not reliably available on iOS Safari or Firefox. ZXing ports (for example `@zxing/browser`, or zxing-cpp compiled to WASM) work everywhere as a fallback.
- Use a live camera stream with continuous decoding rather than a single still photo. That works much better for average Android cameras and small barcodes on curved packs.
- A product-photo flow could be: barcode found → look it up in the shop catalogue or a shared master list → if not found, send the photo to Haiku 5.5 for name, brand, size and MRP, with the barcode attached as known context.
- Indian packs start with GS1 India prefix 890. The prefix alone does not identify the product; you need a lookup source.

### Gaps
- Browser support for BarcodeDetector as of late 2026 and current ZXing package versions were not verified.

---

## 6. GST e-invoice signed QR code (IRN): what it contains and whether to rely on it

### Takeaway
B2B invoices from suppliers above the e-invoicing threshold carry a signed QR code, a JWT signed by the Invoice Registration Portal (IRP). Decoding it reliably gives header data only: supplier and buyer GSTIN, invoice number, type and date, total invoice value, **number of line items**, the **HSN of the main (highest-value) item**, and the IRN with its date. It does **not** contain the line items. Use it to pre-fill and cross-check the header, and to check the line count of the LLM extraction.

### Cited findings
- QR payload fields: supplier GSTIN, recipient GSTIN, invoice number, document type, invoice date, invoice value, number of line items, HSN of the main item (the line with the highest taxable value), IRN, and IRN generation date. — [ClearTax: e-invoice QR code](https://cleartax.in/s/gst-e-invoice-qr-code-generation); [Masters India: signed QR code](https://www.mastersindia.co/gst/signed-qr-code-e-invoicing-system/); [WB Commercial Taxes: e-invoicing at a glance](https://comtax.wb.gov.in/GST/e-invoicing/e-invoicing%E2%80%93AtAGlance-V1_1_20201112.pdf) (2020 document, but the QR structure has not changed as far as I know)
- The QR is a signed JWT made of a header, a payload (the data) and a signature. The government offers an offline QR verifier app and portal verification of the signed QR string or JSON. — [Masters India](https://www.mastersindia.co/gst/signed-qr-code-e-invoicing-system/); [ClearTax: QR verify app](https://cleartax.in/s/qr-code-verify-app-e-invoicing); [WB FAQs on the QR verifier app](https://comtax.wb.gov.in/GST/e-invoicing/FAQs%20on%20e-Invoice%20QR%20Code%20Verifier%20Mobile%20App.pdf)

### Inferences
- **Decoding.** Read the QR string on the phone (BarcodeDetector `qr_code` or ZXing). Base64url-decode the middle part of the JWT to get the JSON. From prior knowledge, the key names are `SellerGstin`, `BuyerGstin`, `DocNo`, `DocTyp`, `DocDt`, `TotInvVal`, `ItemCnt`, `MainHsnCode`, `Irn`, `IrnDt`; check them against a real sample. To verify the signature, use the IRP public key (RS256). This is optional for a shop app but proves the bill is genuine.
- Printed QR codes on thermal or low-quality printouts, or on forwarded WhatsApp images, are often dense and blurry. Expect some decode failures and fall back to the LLM.
- Kachcha bills and bills from small suppliers below the threshold have no IRN QR. Many purchase bills at small shops come from distributors, who may or may not be above the threshold.

### Gaps
- The official GSTN/NIC QR field specification (exact JSON keys) and the current e-invoicing thresholds were not fetched in this session (the dev.to explainer was blocked). From prior knowledge, e-invoicing is mandatory above ₹5 crore annual aggregate turnover (since August 2023), and businesses at or above ₹10 crore turnover must report to the IRP within 30 days (from April 2025). Verify both on einvoice1.gst.gov.in / the GSTN advisories.

---

## 7. Privacy and data handling (DPDP Act 2023 / DPDP Rules 2025, Anthropic API terms)

### Takeaway
Purchase bills mostly contain business data such as supplier GSTIN and firm names. They also often contain personal data: proprietor names, phone numbers and addresses of sole-proprietor suppliers and buyers. The app operator is therefore likely a data processor (for the shop) or a data fiduciary under the DPDP regime. Most DPDP Rules obligations apply from about May 2027. On the Anthropic side: API data is not used for training without permission, prompts are not kept by default for 5.5 models, ZDR is available on request, but Batch API and Files API store data.

### Cited findings
- **DPDP Rules 2025.** Notified 13–14 November 2025. Rules 1, 2 and 17–21 took effect immediately. Rules 3, 5–16, 22 and 23 (notice, security safeguards, breach notification, retention and erasure, and so on) take effect 18 months after notification, around May 2027. Sources disagree on Rule 4 (consent managers): either one year or a date still to be notified. — [YourStory](https://yourstory.com/2025/11/digital-personal-data-protection-dpdp-rules-2025-rollout-over-18-months); [India Briefing](https://www.india-briefing.com/news/dpdp-rules-2025-india-data-protection-law-compliance-40769.html/); [PIB document](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf); [SCC Online](https://www.scconline.com/blog/post/2025/12/26/digital-personal-data-protection-rules-2025-key-highlights/)
- Erasure: for certain Third-Schedule classes of fiduciary, data must be erased after a set period of user inactivity unless the law requires keeping it, with 48 hours' notice before erasure. — [Storyboard18](https://www.storyboard18.com/amp/digital/breaking-govt-notifies-final-dpdp-rules-sets-staggered-rollout-with-key-obligations-for-data-fiduciaries-84201.htm) (news summary; check the Gazette text)
- **Anthropic API.**
  - Retained data is never used for training without express permission.
  - Prompts and outputs are not retained by default, except for "Covered Models" (Fable/Mythos 5.x), which need 30-day retention. Opus, Sonnet and Haiku 5.5 are not Covered Models.
  - Legacy ZDR is available on request through sales.
  - The Batch API keeps data for 29 days and is not ZDR-eligible.
  - The Files API keeps files until they are deleted or expire, and is not ZDR-eligible.
  - Inline PDF and image Messages calls, prompt caching and structured outputs are ZDR-eligible. For structured outputs only the schema is cached, for 24 h, so keep personal data out of the schema.
  - Flagged content may be kept for up to 2 years whatever the arrangement.
  - Data residency options are `global` or `us` only; no India region is listed.
  - Source: [Anthropic API and data retention](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention); [Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing)

### Inferences
- **Data processing agreement.** Put a DPA in the shop's terms of service. The shop (fiduciary) instructs your app (processor), and Anthropic is a sub-processor. Disclose that bill images are processed outside India. The DPDP Act allows cross-border transfer except to countries the government blacklists; I did not verify this in this session (from prior knowledge of Section 16).
- **Data minimisation.** Send only the bill images. Do not send shop-owner or customer identity in the prompt or schema. Use the plain Messages API with inline base64 images rather than the Files API or Batch API if you want minimal retention at Anthropic. Request ZDR once volumes justify a sales conversation.
- **Retention on your side.** GST law requires books of account and invoices to be kept for about 72 months from the annual return due date (from prior knowledge of CGST Act s.36; not verified in this session). The extracted purchase entries are therefore records the shop must keep. The raw photos can be kept as supporting documents, or deleted after confirmation if the shop chooses. Make this a per-shop setting.
- Encrypt images at rest, use signed URLs, keep access logs, and have a breach-notification runbook. These are DPDP Rules security and breach duties from about May 2027.

### Gaps
- The exact text of the DPDP Rules on retention periods and which Third-Schedule classes apply was not read in the primary Gazette.
- Whether a B2B SaaS billing app for small shops falls into any Third-Schedule class was not determined.
- No India-specific guidance from Anthropic on DPDP was found.
