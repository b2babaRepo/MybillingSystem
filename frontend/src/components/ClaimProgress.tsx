import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatRupees, indiaToday } from '../lib/format'
import { shownDone, shownError } from '../lib/notify'
import { Button, Field } from './ui'

export interface ClaimEvent { kind: string; step: string | null; amount: number | null; note: string | null; on: string; by: string | null }

/** What the progress part of a claim needs (the rest of the claim is the grid). */
export interface ClaimState {
  id: string; claimNo: string; status: string; amount: number; companyRef: string | null; raisedOn: string | null; approvedAmount: number | null; receivedAmount: number
  expected: number; short: number; creditNoteNo: string | null; rejectReason: string | null; settledOn: string | null
  steps: string[] | null; stepsDone: string[] | null; events: ClaimEvent[] | null
  /** Bills in the claim not yet marked reported in the company portal: the portal won't count them. */
  unreported?: { billId: string; billNo: string; billDate: string; customer: string | null }[] | null
}

type Action = 'raise' | 'step' | 'approve' | 'receive' | 'reject'

const day = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
const num = (text: string) => (text.trim() ? Number(text.replace(/,/g, '')) : null)

/**
 * Where a claim stands with the company: sent, each approval step it passed (TM → ASM → …), approved, money in. The
 * owner marks each as it happens; money in comes off what the shop owes this company. Closed short, the gap shows.
 */
export function ClaimProgress<T extends ClaimState>({ supplierId, claim, onChange }: { supplierId: string; claim: T; onChange: (claim: T) => void }) {
  const { t } = useTranslation()
  const [form, setForm] = useState<{ action: Action; step: string; on: string; amount: string; text: string; close: boolean } | null>(null)
  const steps = claim.steps ?? []
  const done = new Set(claim.stepsDone ?? [])
  const open = ['raised', 'approved', 'part_received'].includes(claim.status)
  const stillDue = Math.max(0, claim.expected - claim.receivedAmount)
  const when = (kind: string, step?: string) => claim.events?.find((e) => e.kind === kind && (step === undefined || e.step === step))?.on

  const start = (action: Action, step = '') =>
    setForm({ action, step, on: indiaToday(), amount: action === 'receive' ? String(Math.round(stillDue * 100) / 100) : action === 'approve' ? String(claim.expected) : '', text: action === 'raise' ? claim.companyRef ?? '' : '', close: false })

  const send = async () => {
    if (!form) return
    const { action, step, on, amount, text, close } = form
    const body = {
      raise: { on, companyRef: text.trim() || null },
      step: { step, on, approvedAmount: num(amount), note: text.trim() || null },
      approve: { amount: num(amount), on },
      receive: { id: crypto.randomUUID(), amount: num(amount) ?? 0, creditNoteNo: text.trim() || null, on, close },
      reject: { reason: text, on },
    }[action]
    try {
      const next = await api<T>(`/v1/suppliers/${supplierId}/claims/${claim.id}/${action}`, 'POST', body)
      if (action === 'receive' && (num(amount) ?? 0) > 0) shownDone(t('claimProgress.creditDone', { amount: formatRupees(num(amount)!) }))
      setForm(null)
      onChange({ ...claim, ...next })
    } catch (error) {
      shownError(error)
    }
  }

  // The track: sent, each step, approved, paid. Done ones show their day.
  const track: { label: string; on?: string; done: boolean }[] = [
    { label: t('claimProgress.sent'), on: claim.raisedOn ?? undefined, done: claim.raisedOn !== null },
    ...steps.map((s) => ({ label: s, on: when('step', s), done: done.has(s) })),
    { label: t('claimProgress.approved'), on: when('approved'), done: ['approved', 'part_received', 'received'].includes(claim.status) && claim.approvedAmount !== null },
    { label: claim.status === 'rejected' ? t('claimProgress.rejected') : t('claimProgress.paid'), on: claim.settledOn ?? undefined, done: ['received', 'rejected'].includes(claim.status) },
  ]

  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-line p-3">
      <ol className="flex flex-wrap items-center gap-1 text-xs">
        {track.map((s, i) => (
          <li key={`${s.label}-${i}`} className="flex items-center gap-1">
            {i > 0 && <span aria-hidden="true" className="text-muted">→</span>}
            <span className={`rounded-full px-2 py-1 font-semibold ${s.done ? (claim.status === 'rejected' && i === track.length - 1 ? 'bg-[#fde8ec] text-due' : 'bg-brand text-white') : 'bg-brand-soft/50 text-muted'}`}>
              {s.done ? '✓ ' : ''}{s.label}{s.on ? ` · ${day(s.on)}` : ''}
            </span>
          </li>
        ))}
      </ol>

      <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
        <div><dt className="text-xs text-muted">{t('claimProgress.claimed')}</dt><dd className="font-bold">{formatRupees(claim.amount)}</dd></div>
        <div><dt className="text-xs text-muted">{t('claimProgress.passed')}</dt><dd className="font-bold">{claim.approvedAmount !== null ? formatRupees(claim.approvedAmount) : '–'}</dd></div>
        <div><dt className="text-xs text-muted">{t('claimProgress.received')}</dt><dd className="font-bold text-brand">{formatRupees(claim.receivedAmount)}</dd></div>
        <div>
          <dt className="text-xs text-muted">{open ? t('claimProgress.toCome') : t('claimProgress.short')}</dt>
          <dd className={`font-bold ${!open && claim.short > 0 ? 'text-due' : ''}`}>{formatRupees(open ? stillDue : claim.short)}</dd>
        </div>
      </dl>
      {claim.creditNoteNo && <p className="text-xs text-muted">{t('claimProgress.creditNotes', { no: claim.creditNoteNo })}</p>}
      {claim.rejectReason && <p className="text-sm text-due">{t('claimProgress.rejectedBecause', { reason: claim.rejectReason })}</p>}
      {claim.status === 'draft' && claim.unreported && claim.unreported.length > 0 && (
        <div className="rounded-xl border border-warn p-2 text-sm">
          <p className="font-semibold text-warn">{t('claimProgress.unreported', { count: claim.unreported.length })}</p>
          <p className="text-xs text-muted">{claim.unreported.slice(0, 10).map((b) => `${b.billNo} (${day(b.billDate)}${b.customer ? `, ${b.customer}` : ''})`).join(' · ')}{claim.unreported.length > 10 ? ' …' : ''}</p>
        </div>
      )}

      {!form && (
        <div className="flex flex-wrap gap-2">
          {claim.status === 'draft' && <button onClick={() => start('raise')} className="min-h-11 rounded-xl bg-brand px-3 text-sm font-semibold text-white">{t('claimProgress.markSent')}</button>}
          {['raised', 'approved'].includes(claim.status) && steps.filter((s) => !done.has(s)).map((s) => (
            <button key={s} onClick={() => start('step', s)} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold">{t('claimProgress.passedBy', { step: s })}</button>
          ))}
          {claim.status === 'raised' && <button onClick={() => start('approve')} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold">{t('claimProgress.markApproved')}</button>}
          {open && <button onClick={() => start('receive')} className="min-h-11 rounded-xl bg-brand px-3 text-sm font-semibold text-white">{t('claimProgress.moneyIn')}</button>}
          {['raised', 'approved'].includes(claim.status) && <button onClick={() => start('reject')} className="min-h-11 rounded-xl px-3 text-sm font-semibold text-due">{t('claimProgress.markRejected')}</button>}
        </div>
      )}

      {form && (
        <div className="flex flex-col gap-2 rounded-xl bg-brand-soft/30 p-3">
          <p className="text-sm font-semibold">{form.action === 'step' ? t('claimProgress.passedBy', { step: form.step }) : t(`claimProgress.form.${form.action}`)}</p>
          <Field label={t('claimProgress.on')} type="date" value={form.on} max={indiaToday()} onChange={(e) => setForm({ ...form, on: e.target.value })} />
          {form.action === 'raise' && <Field label={t('claimStatement.companyRef')} value={form.text} maxLength={60} onChange={(e) => setForm({ ...form, text: e.target.value })} />}
          {form.action === 'step' && (
            <>
              <Field label={t('claimProgress.stepAmount')} value={form.amount} inputMode="decimal" onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              <Field label={t('claimStatement.note')} value={form.text} maxLength={200} onChange={(e) => setForm({ ...form, text: e.target.value })} />
            </>
          )}
          {form.action === 'approve' && <Field label={t('claimProgress.passedAmount')} value={form.amount} inputMode="decimal" onChange={(e) => setForm({ ...form, amount: e.target.value })} />}
          {form.action === 'receive' && (
            <>
              <Field label={t('claimProgress.amountIn')} value={form.amount} inputMode="decimal" onChange={(e) => setForm({ ...form, amount: e.target.value })} />
              <Field label={t('claimProgress.creditNoteNo')} value={form.text} maxLength={40} onChange={(e) => setForm({ ...form, text: e.target.value })} />
              <label className="flex min-h-11 items-center gap-2 text-sm">
                <input type="checkbox" checked={form.close} onChange={(e) => setForm({ ...form, close: e.target.checked })} className="size-5" />
                {t('claimProgress.closeShort')}
              </label>
              <p className="text-xs text-muted">{t('claimProgress.receiveHint')}</p>
            </>
          )}
          {form.action === 'reject' && <Field label={t('claimProgress.reason')} value={form.text} maxLength={200} onChange={(e) => setForm({ ...form, text: e.target.value })} />}
          <div className="grid grid-cols-2 gap-2">
            <Button onClick={() => void send()}>{t('save')}</Button>
            <button onClick={() => setForm(null)} className="min-h-12 rounded-2xl border border-line font-semibold">{t('cancel')}</button>
          </div>
        </div>
      )}

      {(claim.events?.length ?? 0) > 0 && (
        <details className="text-xs">
          <summary className="min-h-9 cursor-pointer font-semibold text-muted">{t('claimProgress.history')}</summary>
          <ul className="mt-1 flex flex-col gap-1">
            {claim.events!.map((e, i) => (
              <li key={i}>
                {day(e.on)} · {t(`claimProgress.event.${e.kind}`, { step: e.step ?? '' })}{e.amount !== null ? ` · ${formatRupees(e.amount)}` : ''}{e.note ? ` · ${e.note}` : ''}{e.by ? ` · ${e.by}` : ''}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  )
}
