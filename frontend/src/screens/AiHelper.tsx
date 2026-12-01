import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { notify } from '../lib/notify'

/**
 * The admin's AI helper (report Phase D). Claude only reads and drafts; a person decides. Every answer has 👍/👎, and
 * every run is in the admin log as "Claude (AI)". If the helper is switched off, the buttons say so.
 */
interface Answer<T> { runId: string; answer: T }

async function askAi<T>(path: string, body: object = {}): Promise<Answer<T>> {
  return api<Answer<T>>(`/v1/platform/ai/${path}`, 'POST', body)
}

function Feedback({ runId }: { runId: string }) {
  const { t } = useTranslation()
  const [sent, setSent] = useState<boolean | null>(null)
  async function rate(good: boolean) {
    try { await api(`/v1/platform/ai/runs/${runId}/feedback`, 'POST', { good }); setSent(good) } catch (e) { notify.error(e) }
  }
  return (
    <span className="flex items-center gap-1 text-xs text-muted">
      {t('ai.wasItUseful')}
      <button aria-pressed={sent === true} onClick={() => void rate(true)} className={`rounded px-1.5 ${sent === true ? 'bg-brand-soft' : ''}`}>👍</button>
      <button aria-pressed={sent === false} onClick={() => void rate(false)} className={`rounded px-1.5 ${sent === false ? 'bg-due-soft' : ''}`}>👎</button>
    </span>
  )
}

function List({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null
  return <div><b className="text-xs uppercase text-muted">{title}</b><ul className="ml-4 list-disc">{items.map((x, i) => <li key={i}>{x}</li>)}</ul></div>
}

/** Work section: the morning brief (D2) and plain-language log search (D5). */
export function AiWorkPanel() {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [brief, setBrief] = useState<Answer<{ odd: string[]; changed: string[]; waiting: string[] }> | null>(null)
  const [question, setQuestion] = useState('')
  const [search, setSearch] = useState<Answer<{ adminId?: string | null; from?: string | null; to?: string | null; actionContains?: string | null; explain: string }> | null>(null)
  const [found, setFound] = useState<{ id: string; at: string; admin: string; action: string; reason?: string | null }[]>([])

  async function run<T>(fn: () => Promise<T>) {
    setBusy(true)
    try { return await fn() } catch (e) { notify.error(e) } finally { setBusy(false) }
  }

  async function doSearch() {
    const answer = await run(() => askAi<{ adminId?: string | null; from?: string | null; to?: string | null; actionContains?: string | null; explain: string }>('log-search', { question }))
    if (!answer) return
    setSearch(answer)
    // The AI only writes the filter; the app runs it, and the admin can see exactly what was searched.
    const f = answer.answer
    const params = new URLSearchParams({ ...(f.adminId ? { adminId: f.adminId } : {}), ...(f.from ? { from: f.from } : {}), ...(f.to ? { to: f.to } : {}) })
    const rows = await run(() => api<{ id: string; at: string; admin: string; action: string; reason?: string | null }[]>(`/v1/platform/activity?${params}`))
    setFound((rows ?? []).filter((r) => !f.actionContains || r.action.toLowerCase().includes(f.actionContains.toLowerCase())))
  }

  return (
    <section className="flex flex-col gap-3 rounded-2xl border-2 border-[#d9ccff] bg-[#f7f4ff] p-4">
      <h2 className="text-lg font-bold">✨ {t('ai.title')}</h2>
      <p className="text-xs text-muted">{t('ai.hint')}</p>
      <button disabled={busy} onClick={async () => setBrief((await run(() => askAi<{ odd: string[]; changed: string[]; waiting: string[] }>('brief'))) ?? null)} className="min-h-11 self-start rounded-xl bg-[#6d28d9] px-4 font-semibold text-white">{t('ai.brief')}</button>
      {brief && <div className="flex flex-col gap-2 rounded-xl bg-white p-3 text-sm">
        <List title={t('ai.odd')} items={brief.answer.odd} /><List title={t('ai.changed')} items={brief.answer.changed} /><List title={t('ai.waiting')} items={brief.answer.waiting} />
        <Feedback runId={brief.runId} />
      </div>}
      <div className="flex gap-2">
        <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder={t('ai.searchPlaceholder')} className="h-11 min-w-0 flex-1 rounded-xl border border-line px-3" />
        <button disabled={busy || question.trim().length < 3} onClick={() => void doSearch()} className="min-h-11 rounded-xl border border-[#6d28d9] px-3 font-semibold text-[#6d28d9]">{t('ai.search')}</button>
      </div>
      {search && <div className="flex flex-col gap-1 rounded-xl bg-white p-3 text-sm">
        <span className="text-xs text-muted">{t('ai.filter')}: {search.answer.explain}</span>
        {found.length === 0 ? <span>{t('ai.noRows')}</span> : <ul className="text-xs">{found.slice(0, 50).map((r) => <li key={r.id}>{formatDateTime(r.at)} · <b>{r.admin}</b> · {r.action}{r.reason ? ` · ${r.reason}` : ''}</li>)}</ul>}
        <Feedback runId={search.runId} />
      </div>}
    </section>
  )
}

/** Shop page: a brief before a call (D6), a message draft (D4) and a payment-claim check (D1). */
export function AiShopTools({ id, onDraft }: { id: string; onDraft: (text: string) => void }) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [call, setCall] = useState<Answer<{ summary: string; open: string[]; ask: string[] }> | null>(null)
  const [claims, setClaims] = useState<Answer<{ verdicts: { utr: string; looks: string; why: string }[] }> | null>(null)
  const [draft, setDraft] = useState<Answer<{ message: string; english: string }> | null>(null)
  const [purpose, setPurpose] = useState('')
  const [lang, setLang] = useState('hi')

  async function run<T>(fn: () => Promise<T>) {
    setBusy(true)
    try { return await fn() } catch (e) { notify.error(e) } finally { setBusy(false) }
  }

  return (
    <div className="flex flex-col gap-2 rounded-xl border border-[#d9ccff] bg-[#f7f4ff] p-3 text-sm">
      <b>✨ {t('ai.shopTitle')}</b>
      <div className="flex flex-wrap gap-2">
        <button disabled={busy} onClick={async () => setCall((await run(() => askAi<{ summary: string; open: string[]; ask: string[] }>(`shops/${id}/call-brief`))) ?? null)} className="min-h-10 rounded-xl border border-[#6d28d9] px-3 font-semibold text-[#6d28d9]">{t('ai.callBrief')}</button>
        <button disabled={busy} onClick={async () => setClaims((await run(() => askAi<{ verdicts: { utr: string; looks: string; why: string }[] }>(`shops/${id}/claims-check`))) ?? null)} className="min-h-10 rounded-xl border border-[#6d28d9] px-3 font-semibold text-[#6d28d9]">{t('ai.claims')}</button>
      </div>
      {call && <div className="rounded-xl bg-white p-2"><p>{call.answer.summary}</p><List title={t('ai.open')} items={call.answer.open} /><List title={t('ai.ask')} items={call.answer.ask} /><Feedback runId={call.runId} /></div>}
      {claims && <div className="rounded-xl bg-white p-2">
        {claims.answer.verdicts.length === 0 ? <p>{t('ai.noClaims')}</p> : claims.answer.verdicts.map((v) => <p key={v.utr}><b className={v.looks === 'fine' ? 'text-brand-deep' : 'text-due'}>{v.utr}: {t(`ai.looks.${v.looks}`, v.looks)}</b> — {v.why}</p>)}
        {claims.runId && <Feedback runId={claims.runId} />}
      </div>}
      <div className="flex flex-wrap gap-2">
        <input value={purpose} onChange={(e) => setPurpose(e.target.value)} placeholder={t('ai.draftPlaceholder')} className="h-10 min-w-0 flex-1 rounded-xl border border-line px-2" />
        <select value={lang} onChange={(e) => setLang(e.target.value)} className="h-10 rounded-xl border border-line px-1"><option value="hi">हिंदी</option><option value="gu">ગુજરાતી</option><option value="en">English</option></select>
        <button disabled={busy || purpose.trim().length < 5} onClick={async () => setDraft((await run(() => askAi<{ message: string; english: string }>('draft', { purpose, language: lang, shopId: id }))) ?? null)} className="min-h-10 rounded-xl border border-[#6d28d9] px-3 font-semibold text-[#6d28d9]">{t('ai.draft')}</button>
      </div>
      {draft && <div className="rounded-xl bg-white p-2">
        <p>{draft.answer.message}</p><p className="text-xs text-muted">{t('ai.meaning')}: {draft.answer.english}</p>
        <div className="flex items-center gap-2"><button onClick={() => onDraft(draft.answer.message)} className="min-h-9 rounded-lg bg-brand px-3 text-xs font-semibold text-white">{t('ai.useDraft')}</button><Feedback runId={draft.runId} /></div>
      </div>}
    </div>
  )
}

/** Monthly review: an AI summary of who has access and what could be removed (D7). */
export function AiReviewSummary({ month }: { month: string }) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Answer<{ summary: string; remove: string[]; watch: string[] }> | null>(null)
  return (
    <div className="flex flex-col gap-2">
      <button disabled={busy} onClick={async () => {
        setBusy(true)
        try { setResult(await askAi(`review?month=${month}`)) } catch (e) { notify.error(e) } finally { setBusy(false) }
      }} className="min-h-10 self-start rounded-xl border border-[#6d28d9] px-3 text-sm font-semibold text-[#6d28d9]">✨ {t('ai.reviewSummary')}</button>
      {result && <div className="rounded-xl bg-[#f7f4ff] p-3 text-sm"><p>{result.answer.summary}</p><List title={t('ai.remove')} items={result.answer.remove} /><List title={t('ai.watch')} items={result.answer.watch} /><Feedback runId={result.runId} /></div>}
    </div>
  )
}

/** A field agent's shop sign-up: Claude looks at the shop-front and inside photos (never the owner's) — report D3. */
export function AiRegistrationCheck({ id }: { id: string }) {
  const { t } = useTranslation()
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState<Answer<{ signboardName?: string | null; nameMatches: string; looksLikeShop: string; concerns: string[]; verdict: 'fine' | 'check' }> | null>(null)
  return (
    <div className="flex flex-col gap-1">
      <button disabled={busy} onClick={async () => {
        setBusy(true)
        try { setResult(await askAi(`registrations/${id}/check`)) } catch (e) { notify.error(e) } finally { setBusy(false) }
      }} className="min-h-10 self-start rounded-xl border border-[#6d28d9] px-3 text-sm font-semibold text-[#6d28d9]">✨ {t('ai.checkPhotos')}</button>
      {result && <div className="rounded-xl bg-[#f7f4ff] p-2 text-sm">
        <b className={result.answer.verdict === 'fine' ? 'text-brand-deep' : 'text-due'}>{t(`ai.looks.${result.answer.verdict}`)}</b>
        <p>{t('ai.signboard')}: {result.answer.signboardName ?? '—'} · {t('ai.nameMatches')}: {t(`ai.yn.${result.answer.nameMatches}`)} · {t('ai.looksLikeShop')}: {t(`ai.yn.${result.answer.looksLikeShop}`)}</p>
        <List title={t('ai.concerns')} items={result.answer.concerns} />
        <Feedback runId={result.runId} />
      </div>}
    </div>
  )
}
