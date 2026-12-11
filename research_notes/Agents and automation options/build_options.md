# Agents and automation options for a small .NET SaaS (Indian small-shop app), as of 2 November 2026

All prices were checked on 2 November 2026 unless a different date is given. Rupee conversions use an assumed Rs 95.5 per USD (see Gaps under cost). Source labels: [Official] = vendor or government; [Secondary] = blog, vendor comparison or aggregator.

## Which option suits each task type?

### Takeaway
Use the Anthropic C# SDK inside the existing API for product features, with Hangfire or plain scheduled jobs for timing, and keep the agent's tools narrow. Use Claude Code scheduled tasks and GitHub Actions for development work only. The Agent SDK sidecar and n8n are optional and do not suit the first release.

### Cited Findings
- **Repo state:** the backend targets `net10.0` and already references `Anthropic` 13.3.0 — local file `backend/src/GroceryKhata.Api/GroceryKhata.Api.csproj`.
- **C# SDK:** `Anthropic` on NuGet is the official C# SDK from version 10 onward; versions 3.x and below were the community tryAGI package, now `tryAGI.Anthropic`. It requires .NET Standard 2.0+ — [Official: SDK repo](https://github.com/anthropics/anthropic-sdk-csharp).
- **Tool use from C#:** custom tools are stable on all listed models, and the docs include C# examples — [Official: define tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools). Opus 5.5 and Sonnet 5.5 reject forced `tool_choice` (`any`/`tool`) with a 400; use `auto` with `strict` tools or structured outputs — same source.
- **Tool design:** Anthropic advises detailed descriptions, consolidating related operations into fewer tools, and returning only high-signal fields — same source.
- **Agent SDK:** it packages Claude Code's tools, permissions, sessions and hooks as a Python or TypeScript library that runs the Claude Code binary. Other languages can run the CLI as a subprocess with `-p` and `--output-format json`. Third-party products must use API-key authentication, not claude.ai login or rate limits, unless previously approved. Commercial Terms apply when it powers customer-facing products — [Official: Agent SDK overview](https://code.claude.com/docs/en/agent-sdk/overview).
- **Managed Agents:** Anthropic hosts the harness, with an Anthropic-managed or self-hosted sandbox — [Official: Agent SDK overview](https://code.claude.com/docs/en/agent-sdk/overview). Billing is tokens plus $0.08 per session-hour of running time, with no batch mode — [Official: pricing](https://platform.claude.com/docs/en/about-claude/pricing).
- **Claude Code scheduled tasks (formerly routines):** research preview; behaviour, limits and API may change. Triggers are schedule, API POST or GitHub event. Available on Pro, Max, Ultra, Team and Enterprise. Tasks belong to an individual account, and their actions appear as that user. Runs draw down subscription usage. Limits include 100 scheduled runs per hour per account and 30 run-now/API fires per hour per task — [Official: scheduled tasks](https://code.claude.com/docs/en/routines). Desktop scheduled tasks and `/loop` run on your own machine instead — same source.
- **GitHub Actions:** plans include a dollar allowance ($12 Free, $18 Pro/Team). Linux 2-core x64 costs $0.006/min, and self-hosted runners are listed as free — [Official: GitHub billing](https://docs.github.com/en/billing/concepts/product-billing/github-actions). A $0.002/min self-hosted charge was announced for March 2026 — [Official: GitHub changelog](https://github.blog/changelog/2025-12-16-coming-soon-simpler-pricing-and-a-better-experience-for-github-actions/) — then reported as postponed — [Secondary: Techzine](https://www.techzine.eu/news/devops/137396/github-bends-to-criticism-and-delays-paid-self-hosting-of-runners/). Current official docs show no charge.
- **Hangfire:** Core is LGPL 3.0 and free for commercial use. Paid subscriptions are $500, $1,500 and $4,500 per organization per year — [Official: Hangfire pricing](https://www.hangfire.io/pricing/).
- **n8n:** cloud Starter is EUR 20/month (2.5K executions) and Pro EUR 50/month (10K), billed annually; Business is EUR 667/month and self-hosted only. Execution log retention is 7 days on Starter and 30 on Pro. Community Edition is self-hosted — [Official: n8n pricing](https://n8n.io/pricing/). Monthly billing for Starter is reported at EUR 24 — [Secondary: search summary of 2026 pricing guides, e.g. Toolradar](https://toolradar.com/blog/n8n-pricing-2026).

### Inferences
| Task type | Best fit | Why |
|---|---|---|
| Classify, extract or summarize (bill reading, categorizing, daily digest) | Single Claude call from C#; Batch API when it can wait | Least code, cheapest, testable |
| In-app assistant over shop data | C# tool loop with read-only tools first | Tenant checks stay in existing server code |
| Timed product jobs (reminders, digests) | Hangfire, or Quartz if already preferred | Runs in the .NET process; no AI needed to decide timing |
| Dev work (PR review, dependency checks, nightly triage) | GitHub Actions for repeatable CI; Claude Code scheduled tasks for judgment work | Research-preview status and personal-account ownership make scheduled tasks unsuitable for production customer flows |
| Open-ended file or code agent as a product feature | Agent SDK sidecar or Managed Agents | Adds a Node or Python service, or per-session costs; a grocery app rarely needs this |
| Founder back-office glue (lead alerts, spreadsheets) | n8n, only if the no-code speed matters | Avoid routing customer ledgers through a second data store and processor |

- Deterministic rules should stay deterministic: dues calculation, GST figures and send timing belong in code, with AI drafting or explaining at most.
- The Agent SDK's power tools (bash, file edit) are a poor match for a multi-tenant app and add attack surface without a matching need.

### Gaps
- Quartz.NET licence was not verified; no source was retrieved.
- Whether the C# SDK supports `IChatClient` was not confirmed. The skill reference says C# has a `BetaToolRunner`; this was not checked against the live SDK.
- n8n Sustainable Use License terms were not read, so whether embedding n8n in a paid SaaS is permitted is unverified.

## Claude pricing, caching, batch discounts and cost per shop

### Takeaway
At list prices, AI can cost roughly Rs 12 to Rs 30 per shop per month on Haiku-led routing, and about Rs 210 if a Sonnet assistant is used heavily. These are modelled estimates, not measurements. Model choice matters far more than any other lever.

### Cited Findings
All from [Official: Anthropic pricing](https://platform.claude.com/docs/en/about-claude/pricing), checked 2 November 2026, USD per million tokens:

| Model | Input | 5m cache write | 1h cache write | Cache read | Output | Batch in/out |
|---|---|---|---|---|---|---|
| Haiku 5.5 (prompts up to 100K) | 0.10 | 0.125 | 0.20 | 0.01 | 0.50 | 0.05 / 0.25 |
| Sonnet 5.5 | 2 | 2.50 | 4 | 0.10 | 10 | 1 / 5 |
| Opus 5.5 | 4 | 5 | 8 | 0.20 | 20 | 2 / 10 |

- Batch API is a 50% discount on input and output; caching multipliers stack with batch and data-residency modifiers.
- Haiku 5.5 rises to $0.50/$2.50 for prompts over 100,000 tokens.
- `inference_geo: "us"` costs 1.1x; global is standard.
- Web search is $10 per 1,000 searches plus tokens.
- Tool definitions add prompt tokens; the tool-use system prompt overhead is listed at 286 tokens for Haiku 5.5, Sonnet 5.5 and Opus 5.5 in the pricing table (first column of that table; 406 for Haiku 5.5 in the second column).

### Inferences
Assumed usage per shop per month (my assumptions, to be replaced with real logs):
- Digest: 30 runs, 3,000 tokens in, 300 out, batched on Haiku: about $0.007.
- Assistant: 100 questions, 2 API calls each (200 calls). Each call has a 6,000-token cached prefix, 1,500 fresh input and 400 output, with 20 cache-write sessions.
- Bills: 30 bills, 2,000 in and 800 out.

| Scenario | Digest | Assistant | Bills | Total/month |
|---|---|---|---|---|
| Lean: all Haiku | $0.007 | $0.097 | $0.018 (real time) | about $0.12 (Rs 12) |
| Mixed: Haiku assistant, Sonnet batch bills | $0.007 | $0.097 | $0.18 | about $0.28 (Rs 27) |
| Heavy: Sonnet assistant, Sonnet real-time bills | $0.007 | $1.82 | $0.36 | about $2.19 (Rs 209) |

Add WhatsApp, at list rates plus GST (see next section): 100 utility reminders is about Rs 14; 300 is about Rs 41; 20 marketing messages is about Rs 20.

- Thinking is on by default on these models and bills as output, so real figures may run higher. Set effort low for simple routes.
- A monthly per-shop token cap protects margin against a few heavy users.

### Gaps
- No live November 2026 USD/INR rate was found. Rs 95.5 rests on late-August and September figures of about 95.4 to 96 — [Secondary: 30rates](https://30rates.com/usd-to-inr-converter-forecast-dollar-to-rupee), [Secondary: Longforecast](https://longforecast.com/usd-to-inr-forecast-2017-2018-2019-2020-2021-indian-rupee).
- Token sizes for Hindi text and bill photos were assumed, not measured. Run `count_tokens` on real samples.
- Whether Haiku 5.5 reads messy Indian bills accurately is untested.

## WhatsApp Business rules and pricing in India

### Takeaway
Payment reminders can be low-cost utility messages at about Rs 0.115 plus GST if strictly non-promotional and the customer opted in. Two October 2026 changes matter: utility messages inside the service window are now charged, and service messages are free only up to 1,000 per number per month.

### Cited Findings
- **Billing:** per delivered message, by category and market; user-to-business messages are not charged. Templates can be sent at any time; non-template messages only respond to users within the 24-hour customer service window — [Official: Meta pricing](https://developers.facebook.com/docs/whatsapp/pricing).
- **October 2026 changes:** service messages became chargeable after 1,000 free per business phone number per month, and utility messages within the window became charged from 1 October 2026 — same source.
- **INR deadline:** eligible businesses with an India sold-to country must move accounts to INR by 31 December 2026; after 1 January 2027 Meta will not deliver from non-INR accounts — same source. Currency cannot be changed once an account is created — same source.
- **Meta Business Agent:** $2.00 per million tokens, about 4 to 5 cents per message — same source.
- **India rates (before 18% GST):** marketing Rs 0.8631, utility Rs 0.1150, authentication Rs 0.1150, with authentication-international at Rs 2.4971 — [Secondary: search summary of vendor rate cards, e.g. Whautomate](https://whautomate.com/whatsapp-business-api-pricing-india), [Secondary: Amomic](https://amomic.in/blog/whatsapp-business-api-pricing-india). Older pages show other figures, and I did not open Meta's rate card file.
- **Volume:** utility reportedly stays at list rate up to 25M messages per month — [Secondary: same search summary](https://whautomate.com/whatsapp-business-api-pricing-india).
- **Template categories:** utility must be non-promotional and specific to, requested by, or essential to the user. Mixed or unclear content defaults to marketing. Meta can recategorize automatically, usually with 1 day's notice, and repeat misuse brings escalating enforcement up to portfolio-wide recategorization — [Official: template guidelines](https://developers.facebook.com/docs/whatsapp/updates-to-pricing/new-template-guidelines).
- **Payment reminders:** not named directly. A monthly billing notice is a utility example, while "Renew today to save" is marketing — same source.
- **Policy:** you need the person's number and their agreement to receive messages; separate opt-in per category is recommended. Honour all opt-outs. Automation must come with a clear route to a human. Do not request full card, account or ID numbers, and do not share one customer's information with another — [Official: WhatsApp Business policy](https://whatsappbusiness.com/hi/policy/).
- **AI bots:** terms effective 15 January 2026 bar general-purpose AI assistants, while business-specific service bots remain allowed — [Secondary: respond.io](https://respond.io/blog/whatsapp-general-purpose-chatbots-ban), [Secondary: Business Standard](https://www.business-standard.com/technology/tech-news/meta-bans-ai-chatbots-from-whatsapp-business-api-chatgpt-to-shut-down-jan-2026-125102200335_1.html). The policy page I read did not cover this; it is likely in the separate Business Solution Terms.

### Inferences
- **Who opted in matters.** A shop's customer agreeing to hear from that shop does not obviously cover a message from a shared Grocery Khata number. Record opt-in per shop, per customer, per category, and name the shop in the template.
- **A shared number concentrates the free tier.** 1,000 free service messages per number would be consumed quickly across many shops.
- **AI should choose among fixed templates or fill fields, not free-write** outside the 24-hour window. Keep the app's assistant limited to shop tasks so it stays on the allowed side of the AI terms.
- **Khata reminders are debt-related and socially sensitive.** Shopkeeper approval per batch is a sensible default.

### Gaps
- Billable rate for service messages above the free tier: secondary sources conflict, and the official page summary gives no rate. One says the applicable utility rate applies — check Meta's rate card.
- BSP platform fees were not researched and sit on top of Meta rates.
- Direct Cloud API versus BSP, and per-shop numbers versus a shared number, were not compared.
- The exact text of Meta's AI-provider terms was not read.

## Good practice: approval, evaluation, audit, injection, consent and DPDP

### Takeaway
Limit what the model can do rather than relying on prompts: read-only by default, code-enforced tenant scoping, human approval for anything that sends or changes money records. Build the DPDP basics now, since most duties apply from 13 May 2027. Claude's data is stored in the US today, so overseas processing must be disclosed and checked with counsel.

### Cited Findings
- **Prompt injection:** treat input from outside the trust boundary as untrusted; the durable mitigation is restricting what the model is authorised to do and requiring confirmation for high-impact actions, not a cleverer system prompt — [Secondary: OWASP-based checklist](https://cyan-ai-shine.lovable.app/resources/owasp-llm-top-10-checklist), [Secondary: Oligo](https://www.oligo.security/academy/owasp-top-10-llm-updated-2025-examples-and-mitigation-strategies). The OWASP primary page was not read.
- **Agent gating:** before building an agent, check complexity, value, viability and cost of error, and stay at a simpler tier if any answer is no — [Official: Anthropic claude-api skill, local copy cached 2026-10-06]. Tool-runner hooks can provide approval gates and logging — same source.
- **Refusals:** check `stop_reason` before reading content — same source.
- **Anthropic data:** API inputs and outputs are deleted within 30 days by default, with exceptions: up to 2 years for flagged Usage Policy violations and 7 years for classification scores — [Official: Anthropic privacy](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data). Zero data retention is arranged on request per organization, and the Files API, prompt caching and structured outputs have caveats — [Official: retention docs](https://platform.claude.com/docs/en/manage-claude/api-and-data-retention).
- **Geography:** inference geo is only `us` or `global`; workspace geo is only `us`. No India option is listed — [Official: data residency](https://platform.claude.com/docs/en/manage-claude/data-residency).
- **DPDP phases:** 13 November 2025 for definitions and Board rules; 13 November 2026 for Consent Managers (Rule 4); 13 May 2027 for Rules 3, 5 to 16, 22 and 23, covering most fiduciary duties — [Secondary: Legismith](https://legismith.com/dpdp-rules-2025-timeline/). Notification date is reported as both 13 and 14 November 2025 — [Secondary: Glocert](https://www.glocertinternational.com/resources/guides/dpdp-rules-2025-compliance-timeline/), [Secondary: Seclore](https://www.seclore.com/fundamentals/dpdp-rules-2025-compliance-guide/).
- **DPDP duties:** consent notices must be separate and clear, stating purposes, data categories and withdrawal — [Secondary: Seclore](https://www.seclore.com/fundamentals/dpdp-rules-2025-compliance-guide/). Rule 6 covers safeguards, Rule 7 breach intimation, Rule 8 erasure and one-year log retention, Rule 15 transfers outside India — [Secondary: Legismith](https://legismith.com/dpdp-rules-2025-timeline/).
- **Breach timing conflict:** sources describe a 72-hour detailed report to the Board, but differ on when the clock starts and when individuals must be told — [Secondary: Legismith](https://legismith.com/dpdp-rules-2025-timeline/), [Secondary: Seqrite](https://www.seqrite.com/blog/dpdp-rules-are-here-what-changed-from-the-draft/). Read the gazette text.
- **Official summary:** the government explainer confirms stricter duties for Significant Data Fiduciaries, such as audits and impact assessments — [Official: PIB](https://static.pib.gov.in/WriteReadData/specificdocs/documents/2025/nov/doc20251117695301.pdf).

### Inferences
Suggested baseline, drawn from the above and my judgment rather than any one source:
- **Three action tiers.** Auto: read and draft. One-tap approval: send a message, create a purchase entry from a bill. Never by AI: delete records, change past ledger or GST entries, move money, change settings.
- **Tenant scoping in code.** `shopId` comes from the JWT on the server, never from model tool input.
- **Untrusted content.** Bill photos, customer names and WhatsApp replies can all carry injected text. Never let that content reach a tool that sends messages without approval.
- **Audit log (append-only).** Shop, user, model, prompt version, tool calls, proposed versus approved values, approver, time, token cost. Keep at least one year, minimizing personal data in logs.
- **Evaluation.** Build a small golden set of real anonymized Hindi and English bills and questions. Run it in GitHub Actions on prompt or model changes. Track bill field accuracy, wrong-shop leakage (must be zero), injection tests, and correction rate from approvals.
- **Data minimization.** Send customer IDs or first names rather than full phone numbers, and aggregate where possible.
- **Roles.** The shop is probably the Data Fiduciary for its customers and Grocery Khata a processor, while Grocery Khata is likely a fiduciary for shopkeeper accounts. This needs legal confirmation, as does the contract wording.
- **Rollback.** Feature flag per shop, per-shop spend cap, and a non-AI fallback for each flow.

### Gaps
- The gazette text of the DPDP Rules was not read. The PIB file is a 7-page explainer that does not hold the rule wording, so one-year log scope, breach timing and Rule 15 conditions rest on secondary sources.
- Penalty amounts, processor contract duties and children's data were not verified, and no Indian legal advice was obtained.
- Whether any government restriction limits transfers to the US was not confirmed.
- Anthropic's own prompt-injection guidance and its Commercial Terms on training were not read; one third-party summary says training on customer content is barred.
- GST-record retention versus DPDP erasure was not examined.
