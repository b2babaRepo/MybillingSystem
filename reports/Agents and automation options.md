# Build the job layer before adding agents

Grocery Khata should add automation as **a shared job and proposal layer inside the existing .NET API, then mostly plain rules, with Claude used only to read messy input and draft words**. The first tasks should be an in-app morning digest for shopkeepers, plan-expiry and rejected-claim notices, a who-to-remind list, and platform alerts for ageing claims, pending registrations and ledger mismatches. AI comes next, for purchase-bill reading, and a read-only "ask your khata" box comes later. Nearly all of these triggers already exist in the data; what is missing is reliable scheduling, a run history and outbound delivery. Today's "admin agent" is a daily four-rule scan with no LLM, and customer reminders are links the shopkeeper taps. Three defects should be fixed first, because every job copied from today's pattern would inherit them. AI cost looks small, at a modelled Rs 12 to Rs 30 per shop per month on Haiku-led routing, but those are assumptions rather than measurements. The firm limit is that nothing sending to an outsider, moving money, or changing an entitlement or ledger runs without a person's approval. The app audit was read from code on the current uncommitted branch; nothing was run, and production settings were not inspected.

## The app has four AI readers, one rule scan and no job framework

The existing pattern is sound: AI or rules propose, and a person decides. The order reader makes one structured Claude call with no tools and treats order text as data ([ClaudeOrderReader.cs](../backend/src/GroceryKhata.Api/Planner/ClaudeOrderReader.cs)). Voice, WhatsApp and bill-photo readers follow the same shape, with consent checks where personal input is involved ([VoiceAndConsent.cs](../backend/src/GroceryKhata.Api/Planner/VoiceAndConsent.cs), [BillPhotos.cs](../backend/src/GroceryKhata.Api/Ledger/BillPhotos.cs)). SubscriptionWatch runs **four rules at 09:30 IST and only files proposals** ([SubscriptionWatch.cs](../backend/src/GroceryKhata.Api/Billing/SubscriptionWatch.cs)). Approval then acts through ordinary code, and extending a trial requires the Approver or Super role.

Delivery is the weak point. Dues reminders are `wa.me` links ([DuesScreen.tsx](../frontend/src/screens/DuesScreen.tsx)), the WhatsApp client can send only free-form text and is called only as a webhook reply ([WhatsAppOrders.cs](../backend/src/GroceryKhata.Api/Planner/WhatsAppOrders.cs)), and order alerts depend on a 30-second poll while the app is open ([orderAlerts.ts](../frontend/src/lib/orderAlerts.ts)). The backend search found no web push code.

Three defects come first. **NightlyBalanceCheck has no outer try/catch**, so a database failure at 03:00 could stop the API under .NET's default exception behaviour, though the framework default and restart setting were not confirmed from this repo ([BalanceChecks.cs](../backend/src/GroceryKhata.Api/Ledger/BalanceChecks.cs)). **Daily jobs compute their next run in memory**, so a restart across the scheduled time silently skips that day, and no history shows it. **The WhatsApp webhook does media download, the Claude call and the reply inline**, with no stored message ID, so a Meta retry could create a duplicate draft. Two smaller gaps belong in the same pass: pending WhatsApp drafts can be purged unseen after 30 days, and no AI usage or cost record exists, although an earlier design specified one ([earlier design](./Shop%20subscriptions%20and%20AI%20admin%20agent.md)).

## Plain code should run jobs inside the API, and tools stay in C#

My recommendation is **one in-process `JobHost` in a new `Automation` folder**, built on the per-shop scope pattern NightlyBalanceCheck already uses. It wakes each minute, reads a `job_runs` table for due or missed runs, isolates each shop's failure, and takes a Postgres advisory lock against a double run. This fits the row-level security design: a tenant scope is set once per job, cannot switch shops, and the database forces policies on each table ([TenantContext.cs](../backend/src/GroceryKhata.Api/Common/TenantContext.cs)). Jobs must not use `khata_backup`, the only BYPASSRLS role ([setup-server.sh](../deploy/setup-server.sh)). Backup and restore drills stay in OS cron, because they must work when the API is down.

The two research notes differ here: one favours Hangfire, the other a small custom runner. Hangfire Core is free for commercial use under LGPL 3.0 ([Hangfire pricing](https://www.hangfire.io/pricing/)), so cost does not decide it. With one instance and few jobs, the custom runner adds less, and it solves the catch-up need directly. The WhatsApp queue is the first real test: start with a Postgres table, and reconsider Hangfire if retries and queues multiply.

| Task type | Best fit | Avoid for now |
|---|---|---|
| Timing, thresholds, dues, tax totals | Plain C# rules | Any LLM decision |
| Extract, classify, draft | One Claude call from C#; Batch API when it can wait | A tool-calling agent |
| Assistant over shop data | C# tool loop with read-only tools | Agent SDK power tools |
| Code review, dependency checks, triage | GitHub Actions; Claude Code scheduled tasks for judgement work | Customer-facing use of scheduled tasks |
| Founder back-office glue | n8n, only if needed | Routing customer ledgers through it |

The backend already references the official `Anthropic` 13.3.0 package, and the official SDK provides C# support ([SDK repo](https://github.com/anthropics/anthropic-sdk-csharp)). Note that Opus 5.5 and Sonnet 5.5 reject forced `tool_choice`, so use `auto` with `strict` tools or structured outputs ([define tools](https://platform.claude.com/docs/en/agents-and-tools/tool-use/define-tools)). The Agent SDK runs the Claude Code binary from Python or TypeScript, so it would add a sidecar service, and customer-facing products must use API keys ([Agent SDK overview](https://code.claude.com/docs/en/agent-sdk/overview)). Managed Agents add $0.08 per session-hour ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)). Neither is justified for a shop ledger. Claude Code scheduled tasks are a research preview tied to one person's account, which suits development work only ([scheduled tasks](https://code.claude.com/docs/en/routines)).

Proposals need two homes. Extend `AgentProposal` for admin items with run ID, rule version, expiry and outcome. Put shop-facing items in a separate `ITenantOwned` table under row-level security, so shop content never sits in a platform table. Any `IToolbox` of read-only functions takes the tenant from the job or token, **never from model arguments**. Writes happen only in approval endpoints, under the approver's role.

## Most useful tasks need rules, and few need AI

The audit's triggers cover four audiences. The ranking below is judgement: no usage data or shopkeeper demand testing was available.

| Order | Task | Audience | Type | Control |
|---|---|---|---|---|
| Now | Job runner, run history, webhook queue, AI usage log, kill switch | Foundation | Rules | None needed |
| Now | Warn before an unreviewed draft is purged | Shops | Rules | Automatic in-app |
| Now | Rejected-claim and plan-expiry notices | Shops | Rules | Automatic in-app |
| Now | Morning "aaj ka kaam" digest: dues, low stock, supplier total | Shops | Rules | Automatic in-app |
| Now | Who-to-remind list using existing `wa.me` links | Shops | Rules | Shopkeeper sends each |
| Now | Claim ageing, registration SLA and ledger-mismatch alerts; scheduled weekly briefing | Admins | Rules | Admin acts |
| Now | Restore drill record, backup checks, RLS test in CI | Operations | Rules | Failures alert |
| Next | Purchase-bill photo to supplier bill lines and cost prices | Shops | AI | Shop reviews and saves |
| Next | Missing-cost and missing-HSN nudges; reorder draft from low stock | Shops | Rules | Shop sends the order |
| Next | GST and year-end checklist with report bundle | Shops | Rules | Shop or accountant files |
| Next | UPI statement-to-claim matching | Admins | Rules, then AI | Admin confirms |
| Next | Scheduled order evals tracking accuracy and cost | Development | Rules | Results reviewed |
| Later | Bulk customer reminders through WhatsApp templates | Shops | Rules | Approve each batch |
| Later | Ask-your-khata read-only question box | Shops | AI | Read-only tools |
| Later | Hindi follow-up drafts, support triage, field-agent fraud flags | Admins | Rules or AI | Person decides |
| Later | Redacted log summaries, AI review of PRs | Development | AI | Person merges |

Purchase-bill reading is the strongest AI candidate. BillPhotos gives a single total today, while line-level capture could fill the cost prices that raise `ProfitCoverage`. Two triggers need new data first: supplier due dates need a field or a credit-days setting, and GST reminders need a filing profile because neither frequency nor scheme is stored.

Some decisions stay human permanently: trial extensions, comps, refunds, plan changes, payment confirmation, agent payouts, ledger or stock corrections, approving registrations, blocking shops or agents, first-time or bulk customer messages, GST and ITR positions, and production deploys. Balances, entitlement status, tax totals and due dates are **never for an LLM**.

## Model routing sets AI cost, and WhatsApp adds little per message

At list prices, Haiku 5.5 is **$0.10 input and $0.50 output per million tokens, against $4 and $20 for Opus 5.5**, a 40-fold gap. The Batch API halves both ([pricing](https://platform.claude.com/docs/en/about-claude/pricing)). The app's readers default to Opus 5.5 ([OrderDrafts.cs](../backend/src/GroceryKhata.Api/Planner/OrderDrafts.cs)), while an earlier report recommended cached Haiku escalating to Sonnet. Run the order evals on the cheaper route before changing it, because accuracy on messy Indian bills is untested.

The table is a model built on assumed usage: 30 digests, 100 assistant questions and 30 bills per shop per month, converted at an assumed Rs 95.5 per USD.

| Scenario | Monthly AI cost per shop |
|---|---|
| Lean: all Haiku | About $0.12 (Rs 12) |
| Mixed: Haiku assistant, Sonnet batch bills | About $0.28 (Rs 27) |
| Heavy: Sonnet assistant, Sonnet real-time bills | About $2.19 (Rs 209) |

Thinking bills as output, so real figures could run higher. Token sizes for Hindi text and bill photos are unmeasured. A per-shop cap protects margin regardless.

WhatsApp utility messages are reported at **Rs 0.115 plus 18% GST**, so 100 reminders cost about Rs 14; marketing is Rs 0.8631 ([Whautomate](https://whautomate.com/whatsapp-business-api-pricing-india)). These rates come from secondary rate cards, and BSP fees would sit on top. Meta's rate card should be checked before pricing a plan. Two dated changes matter. Utility messages inside the service window became charged from 1 October 2026, and service messages are free only up to 1,000 per number per month. **India-billed accounts must move to INR by 31 December 2026**, or messages stop being delivered from 1 January 2027 ([Meta pricing](https://developers.facebook.com/docs/whatsapp/pricing)). A shared number would burn that free tier quickly across many shops.

## Customer messaging and overseas AI need decisions before launch

Reminders are the highest-risk automation. Meta's rules do not name payment reminders; a monthly billing notice is a utility example, unclear content defaults to marketing, and repeated misuse brings escalating enforcement ([template guidelines](https://developers.facebook.com/docs/whatsapp/updates-to-pricing/new-template-guidelines)). WhatsApp also requires the person's agreement, honoured opt-outs and a route to a human ([WhatsApp policy](https://whatsappbusiness.com/hi/policy/)). My reading is that a customer agreeing to hear from a shop does not clearly cover a shared Grocery Khata number, so record opt-in per shop, customer and category, and name the shop in the template. Because khata debt is socially sensitive, the shopkeeper should approve each batch. AI should fill fixed templates rather than write freely, and any assistant should stay on shop tasks, since terms effective 15 January 2026 reportedly bar general-purpose assistants ([Business Standard](https://www.business-standard.com/technology/tech-news/meta-bans-ai-chatbots-from-whatsapp-business-api-chatgpt-to-shut-down-jan-2026-125102200335_1.html)). Meta's own wording on this was not read.

Prompt injection must be contained by permissions, not prompts. Bill photos, customer names and WhatsApp replies are all untrusted, and the durable control is restricting what the model can do and confirming high-impact actions ([Oligo](https://www.oligo.security/academy/owasp-top-10-llm-updated-2025-examples-and-mitigation-strategies)). So untrusted content must never reach a sending tool without approval. Evals should treat wrong-shop leakage as a must-be-zero test. Each AI run should log shop, user, model, prompt version, tool calls, proposed versus approved values, approver and cost, while minimising personal data in those logs.

Consent has an unresolved design problem. AI consent is per person, but a background job has no signed-in user, so **any job sending shop or customer data to Claude needs a shop-level setting or a responsible owner's consent**. Rule-only jobs do not.

Claude offers only `us` or `global` inference and US workspace storage, with no India option ([data residency](https://platform.claude.com/docs/en/manage-claude/data-residency)). API data is deleted within 30 days by default, with exceptions ([Anthropic privacy](https://privacy.claude.com/en/articles/7996866-how-long-do-you-store-my-organization-s-data)). Most DPDP duties are reported to apply from **13 May 2027**, including safeguards, breach intimation, erasure and overseas transfers ([Legismith](https://legismith.com/dpdp-rules-2025-timeline/)). The gazette text was not read, and sources conflict on breach timing, so counsel should confirm these points, the shop-as-fiduciary and platform-as-processor split, and whether shop data may go to a US-hosted LLM. That last question was already open in the earlier design.

## Conclusion

The name "agent" is the trap here. Grocery Khata's near-term value lies in reliable, boring automation: a job that runs, records that it ran, and puts the right item in front of the right person. An autonomous agent has no clear task to own in this product, because the tasks worth automating are either deterministic or need a person's sign-off. Claude's job is narrow and valuable: turning messy bills and speech into data, then words into drafts.

The in-app inbox is the key sequencing choice. It delivers most of the first wave with no new vendor, no customer-consent wording and no WhatsApp charge, so the product can learn which tasks shopkeepers act on before paying for outbound delivery. Before any of the "Next" items, replace this report's assumptions with real logs: tokens per task, approval corrections, and how often digest items are acted on.
