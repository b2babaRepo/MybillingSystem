# Implementing AI features with the Claude API for a low-margin, phone-first Indian shop app (.NET), as of Dec 2026

Research date: 2026-12-02. Claude pricing comes from the claude-api reference skill's model table (cached 2026-11-03), which mirrors [Claude pricing docs](https://platform.claude.com/docs/en/about-claude/pricing). Other sources are linked inline. Exchange rate assumed: about ₹85/USD. That rate is an assumption, so verify it.

## Q1: What does a typical feature cost per shop per month?

### Takeaway
On Claude Haiku 5.5, every LLM feature together costs well under ₹10 per shop per month. Speech-to-text (STT) and WhatsApp fees cost more than Claude does. Sonnet 5.5 runs about 20x Haiku's price and is still affordable for nightly batch work. Opus 5.5 should be held back for rare, hard cases.

### Cited findings
- Current list prices per 1M tokens, input/output: Haiku 5.5 is $0.10/$0.50 for prompts up to 100K tokens, and $0.50/$2.50 above that. Sonnet 5.5 is $2/$10. Opus 5.5 is $4/$20, with cache reads at $0.20. Haiku 4.5 is $1/$5. All three current models have a 1M context window. — [Claude pricing](https://platform.claude.com/docs/en/about-claude/pricing) (via skill table cached 2026-11-03)
- The Batch API processes requests asynchronously at 50% of the normal cost. Results can arrive in any order, so match them by `custom_id`. — [Message Batches docs](https://platform.claude.com/docs/en/build-with-claude/batch-processing)
- Prompt caching works on prefix matches. Caching only applies above a minimum prefix length, which is 512–4096 tokens depending on the model. Any change to a timestamp or ID inside the prefix breaks the cache. — [Prompt caching docs](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- Opus 5.5 and Haiku 5.5 default to `medium` effort. On Opus 5.5, thinking cannot be disabled. Sonnet 5.5 rejects `thinking: disabled` with a 400 error; use `between_tools` instead, or `low` effort. — skill reference / [model migration docs](https://platform.claude.com/docs/en/about-claude/models/migrating-to-claude-5)
- Sarvam STT costs ₹30 per audio hour, billed per second. With diarization it is ₹45 per hour. The default model is now `saaras:v3`, and `saarika:v2.5` is legacy. — [Sarvam pricing](https://docs.sarvam.ai/api/getting-started/pricing); [Sarvam changelog](https://docs.sarvam.ai/changelog.md)
- Meta's WhatsApp rate card for India: utility messages ₹0.115, authentication ₹0.115, marketing ₹0.8631, all before 18% GST. Billing has been per message since 1 Jul 2025. From 1 Oct 2026, utility templates are charged even inside the 24-hour service window. Service messages are free up to 1,000 per number per month and charged after that. — [Meta pricing](https://developers.facebook.com/docs/whatsapp/pricing); [AiSensy Oct 2026 update](https://m.aisensy.com/blog/whatsapp-pricing-update-october-2026/) (secondary source, so confirm against Meta's live rate card)

### Inferences (worked estimates; all are my calculations)
- **Bill photo extraction, 30 per month.** I assumed about 1.5K image tokens per photo (from the docs' w*h/750 rule for a downscaled ~1000x1100 px image), about 1K tokens of cached instructions, and about 500 output tokens of JSON lines.
  - Haiku 5.5: about $0.0005 per call, or about $0.015 (₹1.3) per month.
  - Sonnet 5.5: about $0.01 per call, or about $0.30 (₹25) per month.
- **Voice bills, 100 per month at about 20 seconds each.** That is about 33 minutes of audio.
  - STT on Sarvam at ₹30/hr: about ₹17 per month. STT is the main cost here.
  - Parsing the transcript into a draft bill on Haiku 5.5 (about 800 input and 300 output tokens): about $0.02 (₹2) per month.
- **Nightly reorder summary, 30 runs.** I assumed about 20K tokens of sales and stock rows in and 1.5K tokens out, run through the Batch API.
  - Sonnet 5.5: about $0.028 per night, or about $0.83 (₹70) per month.
  - Haiku 5.5: about $0.04 (₹3.5) per month.
  - Sending each summary over WhatsApp as a utility message adds about ₹4 per month including GST.
- **Total.** A Haiku-first setup costs about ₹25–30 per shop per month, most of which is STT. Using Sonnet for the reorder summary and bill photos brings it to about ₹120. Downscale and crop images on the phone before upload, because image tokens scale with pixel count.
- **Recommended routing:**
  - Haiku 5.5 as the default for extraction and parsing.
  - Escalate to Sonnet 5.5 only when validation fails or confidence is low.
  - Opus 5.5 is effectively never needed for these workloads.
  - Set effort to `low` explicitly for extraction.

### Gaps
- I did not run real token counts against Indian bill images. Measure them with `count_tokens` on real samples.
- I did not find Google Chirp 3 per-minute pricing in the search snippets.
- The Haiku 5.5 price ($0.10/$0.50) comes from the cached skill table, not a live page fetch. Re-check it before quoting it in a business plan.

## Q2: Which engineering patterns keep the AI trustworthy?

### Takeaway
Treat Claude as a drafting tool. It may read the shop's data through read-only tools and propose changes, but the .NET backend validates every proposal, and a human confirms every write. Prices always come from the catalog database, never from the model.

### Cited findings
- **Structured outputs:** use `output_config.format` (the old `output_format` parameter is deprecated). Alternatively, set `strict: true` on a tool definition, together with `additionalProperties: false`, which guarantees the tool input matches the schema. On Opus 5.5 and Sonnet 5.5, forced `tool_choice` (`any` or `tool`) returns a 400 error. Use `auto` together with `strict`, or use structured outputs. — [Structured outputs docs](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)
- **Refusals:** always check `stop_reason` for `refusal` and `max_tokens` before trusting the content. — [Messages API docs](https://platform.claude.com/docs/en/api/messages)
- **Prompt injection:** append mid-conversation operator instructions as `role: "system"` messages. The docs describe this as the injection-safe operator channel, and it preserves the prompt cache. — [Prompt caching docs](https://platform.claude.com/docs/en/build-with-claude/prompt-caching)
- **Official .NET SDK:** the official package is `Anthropic` on NuGet (version 10 and later). Releases up to 12.39 have been seen. It supports `BetaToolRunner` for tool loops. Note that `Anthropic.SDK` is an unrelated third-party package. — [NuGet: Anthropic](https://www.nuget.org/packages/Anthropic/); [C# SDK docs](https://platform.claude.com/docs/en/cli-sdks-libraries/sdks/csharp.md)

### Inferences (design recommendations)
- **Draft, then confirm.** Model output becomes a `DraftBill` or `DraftPO` record in the database. A real bill or purchase order is posted only after the shopkeeper taps confirm.
- **Read-only tools.** Expose tools such as `search_items`, `get_stock` and `get_sales(range)`. Every tool must be scoped server-side to the authenticated shop ID; never accept a shop ID from the model.
- **No write tools.** Do not give the model write tools. Have it emit a typed proposal instead.
- **Never invent prices.**
  - The schema carries only `item_ref` or `raw_text`, plus quantity and the price the model observed on the bill.
  - The server looks up the catalog price.
  - If the bill price and catalog price differ, flag the line for the shopkeeper instead of silently using either one.
  - Unmatched items are marked "new item?" and are never auto-created.
- **Validation in .NET.**
  - Check that line totals add up to the bill total and that GSTIN format and tax rates are valid.
  - On failure, retry once with Sonnet, then hand the bill to manual entry.
- **Audit log.** For every call, store:
  - model ID, prompt version, input hash, and `usage` tokens;
  - the raw output, the user's edits, and the confirm or reject decision.
  - The edit rate gives you eval data for free.
- **Evals.** Build a golden set of 100–200 real bills and voice clips per language. Track field-level accuracy and the price-mismatch rate, and run the set on every prompt or model change.
- **Per-shop cost caps.**
  - Meter `usage` tokens and STT seconds per shop in your own database.
  - Enforce monthly quotas per plan tier, such as 50 photos and 200 voice bills, and degrade to manual entry when a shop runs out.
  - Set Anthropic workspace spend limits as a global backstop.
- **Batch API for nightly jobs.** One request per shop, keyed by `custom_id = shopId:date`.

### Gaps
- I found no published accuracy benchmarks for Claude vision on Indian handwritten bills. You will need to test this yourself.

## Q3: Which Indian-language STT/TTS works best in noisy shops, and what are the privacy obligations?

### Takeaway
Claude has no native speech-to-text. Sarvam (`saaras:v3`) is the cheapest INR-billed option built for Indian languages. Google Chirp 3 has Hindi in general availability, but Gujarati only in preview. Bhashini's commercial access terms were not verifiable. Whisper is a self-hostable fallback. The DPDP Rules' main consent obligations apply from about May 2027, so build the consent flows now.

### Cited findings
- **Sarvam:** ₹30/hr, Indian-language STT, with STT+translate at the same price. — [Sarvam pricing](https://docs.sarvam.ai/api/getting-started/pricing)
- **Google Chirp 3:** available only through the Speech-to-Text API V2. Hindi (hi-IN) is generally available. Gujarati (gu-IN) is in preview. Billing is per second of processed audio. — [Chirp 3 docs](https://docs.cloud.google.com/speech-to-text/docs/models/chirp-3); [Google STT pricing](https://cloud.google.com/speech/pricing)
- **DPDP timeline:**
  - MeitY notified the DPDP Rules 2025 on 13 or 14 November 2025; sources differ on the exact date.
  - The Data Protection Board rules took effect immediately.
  - Consent-manager registration (Rule 4) takes effect about 13 Nov 2026.
  - Notice, consent, security, breach and retention duties (Rules 3, 5–16, 22–23) take effect after 18 months, around May 2027.
  - — [PIB](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf); [Bar & Bench](https://www.barandbench.com/view-point/meity-notifies-final-digital-personal-data-protection-rules-2025); [YourStory](https://yourstory.com/2025/11/digital-personal-data-protection-dpdp-rules-2025-rollout-over-18-months); [SCC Online](https://www.scconline.com/blog/post/2025/12/26/digital-personal-data-protection-rules-2025-key-highlights/)
- **Consent managers** must be Indian companies with a net worth of at least ₹2 crore. — [Mondaq](https://www.mondaq.com/india/data-protection/1708164/digital-personal-data-protection-rules-2025-notified)

### Inferences
- **For noisy shops:**
  - Use push-to-talk with short clips; do not stream continuously.
  - Show the transcript and the drafted bill for the shopkeeper to confirm.
  - Pass the shop's item catalog to the parsing step, not to the STT. Claude then maps "do kilo cheeni" to a SKU, which is robust to STT errors.
  - Run a bake-off of Sarvam against Google using the shop's own recordings before committing.
- **Fallbacks:** Whisper (self-hosted) avoids vendor cost but costs GPU time and is weaker on Gujarati. I did not verify that claim against benchmarks.
- **DPDP setup:**
  - Make AI processing an explicit, separate consent, recorded with a timestamp and version.
  - Name Anthropic, the STT vendor, and Meta as processors.
  - Minimize data sent to models: strip customer phone numbers and names from prompts where they are not needed.
  - Set retention limits on audio and images, for example deleting audio once the bill is confirmed.
  - Consider Anthropic's `inference_geo` or zero-data-retention options; whether an India region is available is unverified.
- **WhatsApp:** use the Cloud API directly or a BSP. Bill summaries are sent as utility templates. Inbound voice notes and photos from the shopkeeper arrive as media webhooks, which you route to the same draft-then-confirm pipeline.

### Gaps
- I could not verify Bhashini's API terms, rate limits, or SLA for commercial startups. The search returned nothing.
- I found no head-to-head word error rate (WER) benchmark for noisy Gujarati audio across Sarvam, Google, and Whisper.
- I did not verify TTS pricing (Sarvam Bulbul, Google).
- I did not confirm whether Claude inference can be pinned to India.
