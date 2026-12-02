import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { shrinkPhoto } from '../lib/images'
import { notify } from '../lib/notify'

type Decision = 'warranty' | 'void' | 'chargeable'
interface Intake {
  sealIntact: boolean | null; stickerIntact: boolean | null; physicalDamage: boolean; liquidDamage: boolean; burnMarks: boolean; openedElsewhere: boolean; note: string | null
  broughtByPhone: string | null; buyerMatched: boolean | null; suggested: Decision; reasons: string[]; decision: Decision | null; decisionReason: string | null
  decidedAt: string | null; photos: { id: string; dataUrl: string }[]; soldTo: string | null; warrantyUntil: string | null
}
interface HistoryItem { at: string; kind: string; title: string; detail: string | null }
export type OldPartStatus = 'none' | 'kept' | 'awaiting_return' | 'sent_to_company' | 'credit_received' | 'scrapped'

const KIND_ICON: Record<string, string> = { received: '📦', sold: '🧾', installed: '🔧', delivered: '🤝', status: '🔁', job: '🛠️', claim: '🏭' }

/** Everything that happened to one machine, oldest first: bought, sold, installed, repairs with parts, claims, status changes. */
export function MachineHistory({ unitId, status, soldOn, onChanged }: { unitId: string; status: string; soldOn: string | null; onChanged: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const key = ['serial-history', unitId]
  const history = useQuery({ queryKey: key, queryFn: () => api<HistoryItem[]>(`/v1/serials/${unitId}/history`) }).data ?? []
  const [next, setNext] = useState('')
  const [note, setNote] = useState('')
  const [installed, setInstalled] = useState('')
  const [fromInstall, setFromInstall] = useState(true)

  async function run(action: () => Promise<unknown>) {
    try { await action(); notify.success(t('saved')); await queryClient.invalidateQueries({ queryKey: key }); onChanged() } catch (e) { notify.error(e) }
  }

  const input = 'h-10 min-w-0 rounded-lg border border-line bg-white px-2 text-sm'
  return (
    <div className="flex flex-col gap-2 rounded-xl bg-ground p-2">
      <ol className="flex flex-col gap-1.5" aria-label={t('machine.history')}>
        {history.map((h, i) => (
          <li key={i} className="flex gap-2 text-xs">
            <span aria-hidden className="w-5 shrink-0 text-center">{KIND_ICON[h.kind] ?? '•'}</span>
            <span className="flex flex-col"><b>{h.title}</b><span className="text-muted">{formatDateTime(h.at)}{h.detail ? ` · ${h.detail}` : ''}</span></span>
          </li>
        ))}
      </ol>
      {/* Installed at the customer's: the warranty can run from that day. */}
      {soldOn && (
        <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (installed) void run(() => api(`/v1/serials/${unitId}/installed`, 'POST', { installedOn: installed, startWarranty: fromInstall })) }}>
          <label className="text-xs font-semibold">{t('machine.installedOn')} <input type="date" value={installed} min={soldOn} onChange={(e) => setInstalled(e.target.value)} className={input} /></label>
          <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={fromInstall} onChange={(e) => setFromInstall(e.target.checked)} /> {t('machine.warrantyFromInstall')}</label>
          <button disabled={!installed} className="h-10 rounded-lg border border-brand px-3 text-xs font-semibold text-brand-strong disabled:opacity-50">{t('machine.saveInstalled')}</button>
        </form>
      )}
      {/* Faulty, sent back to the company, replaced or scrapped: with why. */}
      <form className="flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); if (next) void run(() => api(`/v1/serials/${unitId}/status`, 'POST', { status: next, note })) }}>
        <select value={next} onChange={(e) => setNext(e.target.value)} aria-label={t('machine.setStatus')} className={input}>
          <option value="">{t('machine.setStatus')} ({t(`machine.status.${status}`)})</option>
          {['defective', 'returned_to_supplier', 'replaced', 'scrapped'].filter((s) => s !== status).map((s) => <option key={s} value={s}>{t(`machine.status.${s}`)}</option>)}
        </select>
        {next && <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('machine.why')} aria-label={t('machine.why')} className={`${input} flex-1`} />}
        {next && <button disabled={!note.trim()} className="h-10 rounded-lg bg-brand px-3 text-xs font-semibold text-white disabled:opacity-50">{t('machine.save')}</button>}
      </form>
    </div>
  )
}

/**
 * The checks when a machine comes in under warranty: seal and sticker, damage, who brought it (their phone against the
 * buyer's on the bill), photos, and the decision. The app suggests warranty, void or chargeable with its reasons;
 * staff confirm. Refusing needs a reason, kept for any complaint later.
 */
export function WarrantyIntake({ jobId, onDecided }: { jobId: string; onDecided: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const key = ['job-intake', jobId]
  const saved = useQuery({ queryKey: key, queryFn: () => api<Intake>(`/v1/jobs/${jobId}/intake`) }).data
  const [form, setForm] = useState<Intake | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  if (!saved) return null
  const d = form ?? saved

  async function save(decision?: Decision) {
    setBusy(true)
    try {
      const next = await api<Intake>(`/v1/jobs/${jobId}/intake`, 'PUT', { ...d, decision: decision ?? null, decisionReason: decision ? reason || null : d.decisionReason })
      queryClient.setQueryData(key, next)
      setForm(null)
      if (decision) onDecided()
    } catch (e) { notify.error(e) } finally { setBusy(false) }
  }
  async function addPhoto(file: File) {
    try { queryClient.setQueryData(key, await api<Intake>(`/v1/jobs/${jobId}/intake/photos`, 'POST', { dataUrl: await shrinkPhoto(file, 800, 140_000, false) })) } catch (e) { notify.error(e) }
  }

  const tri = (field: 'sealIntact' | 'stickerIntact') => (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span>{t(`intake.${field}`)}</span>
      <span className="flex gap-1">
        {[true, false].map((v) => (
          <button key={String(v)} type="button" aria-pressed={d[field] === v} onClick={() => setForm({ ...d, [field]: v })}
            className={`h-9 rounded-lg px-3 text-xs font-semibold ${d[field] === v ? (v ? 'bg-brand text-white' : 'bg-due text-white') : 'border border-line bg-white'}`}>{t(v ? 'intake.yes' : 'intake.no')}</button>
        ))}
      </span>
    </div>
  )
  const flag = (field: 'physicalDamage' | 'liquidDamage' | 'burnMarks' | 'openedElsewhere') => (
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={d[field]} onChange={(e) => setForm({ ...d, [field]: e.target.checked })} className="h-5 w-5" /> {t(`intake.${field}`)}</label>
  )
  const tone = { warranty: 'bg-brand-soft text-brand-strong', void: 'bg-due-soft text-due', chargeable: 'bg-warn-soft text-warn-ink' }

  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-3" aria-label={t('intake.title')}>
      <h3 className="font-bold">🛡️ {t('intake.title')}</h3>
      <p className="text-xs text-muted">{saved.soldTo ? t('intake.soldTo', { name: saved.soldTo }) : t('intake.notOurs')}{saved.warrantyUntil ? ` · ${t('intake.until', { date: saved.warrantyUntil })}` : ''}</p>
      {tri('sealIntact')}
      {tri('stickerIntact')}
      <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">{flag('physicalDamage')}{flag('liquidDamage')}{flag('burnMarks')}{flag('openedElsewhere')}</div>
      <input value={d.broughtByPhone ?? ''} onChange={(e) => setForm({ ...d, broughtByPhone: e.target.value })} inputMode="tel" placeholder={t('intake.phone')} aria-label={t('intake.phone')}
        className="h-11 rounded-xl border border-line px-3" />
      {saved.buyerMatched !== null && <p className={`text-xs font-semibold ${saved.buyerMatched ? 'text-brand-strong' : 'text-due'}`}>{t(saved.buyerMatched ? 'intake.buyerYes' : 'intake.buyerNo')}</p>}
      <textarea value={d.note ?? ''} onChange={(e) => setForm({ ...d, note: e.target.value })} rows={2} placeholder={t('intake.note')} aria-label={t('intake.note')} className="rounded-xl border border-line px-3 py-2" />
      <div className="flex flex-wrap items-center gap-2">
        {saved.photos.map((p) => <img key={p.id} src={p.dataUrl} alt={t('intake.photo')} className="h-16 w-16 rounded-lg object-cover" />)}
        {saved.photos.length < 4 && (
          <label className="flex h-16 w-16 cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-brand-line text-[11px] text-brand-strong">
            📷 {t('intake.addPhoto')}
            <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void addPhoto(f) }} />
          </label>
        )}
      </div>
      {form && <button disabled={busy} onClick={() => void save()} className="h-10 self-start rounded-lg border border-brand px-3 text-sm font-semibold text-brand-strong">{t('intake.saveChecks')}</button>}

      {/* What the checks point to, and the decision. */}
      <div className={`flex flex-col gap-1 rounded-xl p-2 text-sm ${tone[saved.decision ?? saved.suggested]}`}>
        {saved.decision
          ? <b>{t(`intake.decided.${saved.decision}`)}{saved.decisionReason ? `: ${saved.decisionReason}` : ''} · {formatDateTime(saved.decidedAt!)}</b>
          : <b>{t('intake.suggests', { decision: t(`intake.decision.${saved.suggested}`) })}</b>}
        <ul className="list-inside list-disc text-xs">{saved.reasons.map((r) => <li key={r}>{r}</li>)}</ul>
      </div>
      {!saved.decision && (
        <div className="flex flex-col gap-2">
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder={t('intake.reason')} aria-label={t('intake.reason')} className="h-11 rounded-xl border border-line px-3" />
          <div className="flex flex-wrap gap-2">
            {(['warranty', 'void', 'chargeable'] as Decision[]).map((x) => (
              <button key={x} disabled={busy || (x === 'void' && !reason.trim())} onClick={() => void save(x)}
                className={`h-11 rounded-xl px-3 text-sm font-semibold disabled:opacity-50 ${x === saved.suggested ? 'bg-brand text-white' : 'border border-line bg-white'}`}>{t(`intake.decision.${x}`)}</button>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}

/** An old part taken out on a repair: where it has got to on its way back to the company. */
export function OldPartControl({ jobId, entryId, status, onChanged }: { jobId: string; entryId: string; status: OldPartStatus; onChanged: () => void }) {
  const { t } = useTranslation()
  if (status === 'none') return null
  return (
    <select value={status} aria-label={t('parts.oldPart')} onChange={(e) => void api(`/v1/jobs/${jobId}/parts/${entryId}/old-part`, 'POST', { status: e.target.value }).then(onChanged, notify.error)}
      className="h-9 rounded-lg border border-line bg-white px-2 text-xs">
      {(['kept', 'awaiting_return', 'sent_to_company', 'credit_received', 'scrapped'] as OldPartStatus[]).map((s) => <option key={s} value={s}>{t(`parts.status.${s}`)}</option>)}
    </select>
  )
}
