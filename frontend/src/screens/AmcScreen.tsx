import { shownLocale } from '../i18n'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Field } from '../components/ui'
import { api } from '../lib/api'
import { useCustomers } from '../lib/data'
import { formatRupees, whatsAppLink } from '../lib/format'
import { navigate } from '../router'
import { shownError } from '../lib/notify'

interface Amc {
  id: string; number: number; customerId: string; customerName: string; customerPhone: string | null; title: string; serialNo: string | null
  startOn: string; endsOn: string; months: number; visits: number; visitsDone: number; nextDue: string | null; fee: number; billId: string
  cover: 'comprehensive' | 'labour_only'; accuracyChecks: boolean; lastCheckOn: string | null; lastCheckPassed: boolean | null
}
interface Check { id: string; checkedOn: string; notesRun: number; countErrors: number; fakesRun: number; fakesCaught: number; passed: boolean; note: string | null; by: string | null }

const day = (iso: string) => new Date(`${iso}T00:00`).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short', year: 'numeric' })
const daysFrom = (iso: string) => Math.round((new Date(`${iso}T00:00`).getTime() - new Date(new Date().toDateString()).getTime()) / 86_400_000)
const EMPTY = { customerId: '', title: '', serialNo: '', months: '12', visits: '4', fee: '', paid: '', mode: 'cash', cover: 'comprehensive', accuracyChecks: false }

/**
 * AMC contracts: the fee is billed once, each visit opens a free service job, the next visit's date is shown (overdue
 * in red), and contracts ending within 30 days get a renewal reminder on WhatsApp.
 */
export function AmcScreen({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const { customers } = useCustomers(shopId)
  const amcs = useQuery({ queryKey: [shopId, 'amc'], queryFn: () => api<Amc[]>('/v1/amc') }).data ?? []
  const [adding, setAdding] = useState(false)
  const [d, setD] = useState(EMPTY)
  const [message, setMessage] = useState('')

  async function run(path: string, body: unknown, done = '') {
    setMessage('')
    try {
      await api(path, 'POST', body)
      void queryClient.invalidateQueries({ queryKey: [shopId] })
      setMessage(done)
      return true
    } catch (e) {
      setMessage(shownError(e))
      return false
    }
  }
  const save = () => run('/v1/amc', {
    id: crypto.randomUUID(), customerId: d.customerId, title: d.title.trim(), serialNo: d.serialNo.trim() || null, months: Number(d.months), visits: Number(d.visits),
    fee: Number(d.fee), paidAmount: Number(d.paid) || 0, mode: d.mode, cover: d.cover, accuracyChecks: d.accuracyChecks,
  }, t('saved')).then((ok) => { if (ok) { setAdding(false); setD(EMPTY) } })

  const renewing = amcs.filter((a) => daysFrom(a.endsOn) <= 30)
  return (
    <div className="flex flex-col gap-3 p-4 pb-28">
      <p className="text-sm text-muted">{t('amc.hint')}</p>
      {renewing.length > 0 && <p className="rounded-card bg-warn-soft p-3 text-sm font-semibold text-warn-ink">{t('amc.renewSoon', { count: renewing.length })}</p>}
      {adding ? (
        <section className="flex flex-col gap-2 rounded-card bg-white p-3">
          <select value={d.customerId} onChange={(e) => setD({ ...d, customerId: e.target.value })} aria-label={t('amc.customer')} className="h-12 rounded-xl border border-line bg-white px-3">
            <option value="">{t('amc.customer')}</option>{customers.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <Field label={t('amc.covers')} value={d.title} onChange={(e) => setD({ ...d, title: e.target.value })} placeholder={t('amc.coversHint')} />
          <Field label={t('amc.serial')} value={d.serialNo} onChange={(e) => setD({ ...d, serialNo: e.target.value })} />
          {/* What the fee covers: parts too (comprehensive), or only the visit (parts billed). */}
          <div role="radiogroup" aria-label={t('amcCover.label')} className="flex flex-wrap gap-2">
            {(['comprehensive', 'labour_only'] as const).map((c) => (
              <button key={c} type="button" role="radio" aria-checked={d.cover === c} onClick={() => setD({ ...d, cover: c })}
                className={`min-h-11 flex-1 rounded-xl px-3 text-left text-sm ${d.cover === c ? 'bg-brand text-white' : 'border border-line bg-white'}`}>
                <b>{t(`amcCover.${c}`)}</b><span className="block text-xs opacity-80">{t(`amcCover.${c}Hint`)}</span>
              </button>
            ))}
          </div>
          {/* A bank's note counting or sorting machine: every visit is an accuracy check, every 3 months (RBI). */}
          <label className="flex items-start gap-2 rounded-xl bg-ground p-2 text-sm">
            <input type="checkbox" className="mt-1 h-5 w-5" checked={d.accuracyChecks}
              onChange={(e) => setD({ ...d, accuracyChecks: e.target.checked, visits: e.target.checked ? String(Math.max(1, Math.round(Number(d.months) / 3))) : d.visits })} />
            <span><b>{t('amcCover.rbi')}</b><span className="block text-xs text-muted">{t('amcCover.rbiHint')}</span></span>
          </label>
          <div className="grid grid-cols-3 gap-2">
            <Field label={t('amc.months')} value={d.months} onChange={(e) => setD({ ...d, months: e.target.value })} inputMode="numeric" />
            <Field label={t('amc.visits')} value={d.visits} onChange={(e) => setD({ ...d, visits: e.target.value })} inputMode="numeric" />
            <Field label={t('amc.fee')} value={d.fee} onChange={(e) => setD({ ...d, fee: e.target.value })} inputMode="decimal" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Field label={t('amc.paid')} value={d.paid} onChange={(e) => setD({ ...d, paid: e.target.value })} inputMode="decimal" />
            <select value={d.mode} onChange={(e) => setD({ ...d, mode: e.target.value })} aria-label={t('amc.mode')} className="h-12 self-end rounded-xl border border-line bg-white px-3">
              <option value="cash">{t('cash')}</option><option value="upi">UPI</option>
            </select>
          </div>
          <div className="flex gap-2">
            <Button tone="plain" className="flex-1" onClick={() => setAdding(false)}>{t('cancel')}</Button>
            <Button className="flex-1" disabled={!d.customerId || d.title.trim().length < 2 || !(Number(d.fee) > 0)} onClick={() => void save()}>{t('amc.sign')}</Button>
          </div>
        </section>
      ) : <Button onClick={() => setAdding(true)}>{t('amc.new')}</Button>}
      {message && <p className="text-sm font-semibold text-brand-deep">{message}</p>}
      {amcs.length === 0 && <p className="rounded-card bg-white p-4 text-center text-muted">{t('amc.empty')}</p>}
      {amcs.map((a) => <AmcCard key={a.id} amc={a} run={run} />)}
    </div>
  )
}

function AmcCard({ amc: a, run }: { amc: Amc; run: (path: string, body: unknown, done?: string) => Promise<boolean> }) {
  const { t } = useTranslation()
  const [fee, setFee] = useState<string | null>(null)
  const left = daysFrom(a.endsOn)
  const due = a.nextDue ? daysFrom(a.nextDue) : null
  const reminder = t('amc.reminder', { name: a.customerName, title: a.title, date: day(a.endsOn), fee: formatRupees(a.fee) })

  return (
    <section className="flex flex-col gap-1 rounded-card bg-white p-3 text-sm">
      <p className="flex justify-between gap-2"><b>#{a.number} {a.customerName}</b><b>{formatRupees(a.fee)}</b></p>
      <p>{a.title}{a.serialNo ? ` · S/N ${a.serialNo}` : ''}</p>
      <p className="flex flex-wrap gap-1 text-xs">
        <span className="rounded-md bg-brand-soft px-1.5 py-0.5 font-semibold text-brand-strong">{t(`amcCover.${a.cover}`)}</span>
        {a.accuracyChecks && <span className="rounded-md bg-warn-soft px-1.5 py-0.5 font-semibold text-warn-ink">{t('amcCover.rbiShort')}</span>}
        {a.lastCheckOn && <span className={`rounded-md px-1.5 py-0.5 font-semibold ${a.lastCheckPassed ? 'bg-brand-soft text-brand-strong' : 'bg-due-soft text-due'}`}>
          {t(a.lastCheckPassed ? 'amcCover.lastPassed' : 'amcCover.lastFailed', { date: day(a.lastCheckOn) })}</span>}
      </p>
      <p className="text-xs text-muted">{t('amc.period', { from: day(a.startOn), to: day(a.endsOn) })} · {t('amc.used', { done: a.visitsDone, total: a.visits })}</p>
      {a.nextDue && due != null && <p className={due < 0 ? 'font-semibold text-due' : 'text-brand-strong'}>{t(due < 0 ? 'amc.overdue' : 'amc.nextDue', { date: day(a.nextDue) })}</p>}
      {left <= 30 && <p className="font-semibold text-warn">{t(left < 0 ? 'amc.ended' : 'amc.endsIn', { days: left })}</p>}
      <div className="flex flex-wrap gap-2 pt-1">
        {a.nextDue && left >= 0 && (
          <Button tone="plain" className="h-9 px-3 text-xs" onClick={() => void run(`/v1/amc/${a.id}/visit`, { jobId: crypto.randomUUID() }).then((ok) => ok && navigate('/jobs'))}>{t('amc.visit')}</Button>
        )}
        {left <= 30 && a.customerPhone && (
          <a href={whatsAppLink(a.customerPhone, reminder)} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-xl border border-line px-3 text-xs font-semibold text-brand">💬 {t('amc.remind')}</a>
        )}
        {left <= 30 && fee == null && <Button tone="plain" className="h-9 px-3 text-xs" onClick={() => setFee(String(a.fee))}>{t('amc.renew')}</Button>}
      </div>
      {a.accuracyChecks && <AccuracyChecks amcId={a.id} />}
      {fee != null && (
        <div className="grid grid-cols-[1fr_auto_auto] items-end gap-2">
          <Field label={t('amc.fee')} value={fee} onChange={(e) => setFee(e.target.value)} inputMode="decimal" />
          <Button tone="plain" className="h-12 px-3" onClick={() => setFee(null)}>{t('cancel')}</Button>
          <Button className="h-12 px-3" onClick={() => void run(`/v1/amc/${a.id}/renew`, { id: crypto.randomUUID(), fee: Number(fee), paidAmount: 0 }, t('saved')).then((ok) => ok && setFee(null))}>{t('amc.renew')}</Button>
        </div>
      )}
    </section>
  )
}

/**
 * Accuracy checks on a bank's note counting or sorting machine: notes run and counting mistakes, known fakes fed in and
 * caught. Passes only with no mistake and every fake caught. Each check is kept, for the bank's quarterly record.
 */
function AccuracyChecks({ amcId }: { amcId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const checks = useQuery({ queryKey: ['amc-checks', amcId], queryFn: () => api<Check[]>(`/v1/amc/${amcId}/checks`) }).data ?? []
  const [open, setOpen] = useState(false)
  const [c, setC] = useState({ notesRun: '100', countErrors: '0', fakesRun: '5', fakesCaught: '', note: '' })
  const [error, setError] = useState('')

  async function save() {
    setError('')
    try {
      await api(`/v1/amc/${amcId}/checks`, 'POST', { id: crypto.randomUUID(), notesRun: Number(c.notesRun), countErrors: Number(c.countErrors) || 0, fakesRun: Number(c.fakesRun) || 0, fakesCaught: Number(c.fakesCaught) || 0, note: c.note.trim() || null })
      setOpen(false)
      setC({ notesRun: '100', countErrors: '0', fakesRun: '5', fakesCaught: '', note: '' })
      await queryClient.invalidateQueries({ queryKey: ['amc-checks', amcId] })
      await queryClient.invalidateQueries()
    } catch (e) { setError(shownError(e)) }
  }

  return (
    <div className="mt-1 flex flex-col gap-1 rounded-xl bg-ground p-2">
      {checks.slice(0, 4).map((x) => (
        <p key={x.id} className={`text-xs ${x.passed ? 'text-brand-strong' : 'font-semibold text-due'}`}>
          {x.passed ? '✓' : '✕'} {day(x.checkedOn)} · {t('amcCover.result', { run: x.notesRun, errors: x.countErrors, caught: x.fakesCaught, fakes: x.fakesRun })}{x.by ? ` · ${x.by}` : ''}{x.note ? ` · ${x.note}` : ''}
        </p>
      ))}
      {!open
        ? <Button tone="plain" className="h-9 self-start px-3 text-xs" onClick={() => setOpen(true)}>{t('amcCover.record')}</Button>
        : (
          <div className="flex flex-col gap-2">
            <div className="grid grid-cols-2 gap-2">
              <Field label={t('amcCover.notesRun')} value={c.notesRun} onChange={(e) => setC({ ...c, notesRun: e.target.value })} inputMode="numeric" />
              <Field label={t('amcCover.countErrors')} value={c.countErrors} onChange={(e) => setC({ ...c, countErrors: e.target.value })} inputMode="numeric" />
              <Field label={t('amcCover.fakesRun')} value={c.fakesRun} onChange={(e) => setC({ ...c, fakesRun: e.target.value })} inputMode="numeric" />
              <Field label={t('amcCover.fakesCaught')} value={c.fakesCaught} onChange={(e) => setC({ ...c, fakesCaught: e.target.value })} inputMode="numeric" />
            </div>
            <Field label={t('amcCover.note')} value={c.note} onChange={(e) => setC({ ...c, note: e.target.value })} />
            <div className="flex gap-2">
              <Button tone="plain" className="flex-1" onClick={() => setOpen(false)}>{t('cancel')}</Button>
              <Button className="flex-1" disabled={!(Number(c.notesRun) > 0) || c.fakesCaught === ''} onClick={() => void save()}>{t('amcCover.saveCheck')}</Button>
            </div>
            {error && <p role="alert" className="text-xs text-due">{error}</p>}
          </div>
        )}
    </div>
  )
}
