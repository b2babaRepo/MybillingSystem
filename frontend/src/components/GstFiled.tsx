import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { shownError } from '../lib/notify'

export interface GstFiling { month: string; arn: string | null; filedOn: string; nil: boolean; markedAt: string; changedAfter: number }

/** Months whose GSTR-1 the owner marked as filed (owner only; empty for others). */
export function useGstFilings(enabled = true) {
  return useQuery({ queryKey: ['gst-filings'], queryFn: () => api<GstFiling[]>('/v1/gst/filings'), enabled, retry: false, staleTime: 60_000 }).data ?? []
}

/** The yyyy-MM a date falls in, in India. */
export const monthOf = (at: string) => new Date(new Date(at).getTime() + 5.5 * 3600_000).toISOString().slice(0, 7)

/**
 * The last step of the GST month (BUSY files from its dashboard; we record that it went in): mark GSTR-1 filed with its
 * ARN. A filed month whose bills change afterwards is flagged, as the change needs an amendment in a later return.
 * With no sales, it says how to file a nil return.
 */
export function GstFiledCard({ month, bills, gstin }: { month: string; bills: number; gstin: string | null }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const filing = useGstFilings().find((f) => f.month === month)
  const [arn, setArn] = useState('')
  const [on, setOn] = useState('')
  const [error, setError] = useState('')
  const nil = bills === 0
  const started = month <= new Date().toISOString().slice(0, 7)

  async function mark() {
    setError('')
    try {
      await api('/v1/gst/filings', 'POST', { month, arn: arn.trim() || null, filedOn: on || null, nil })
      setArn(''); setOn('')
      await queryClient.invalidateQueries({ queryKey: ['gst-filings'] })
    } catch (e) { setError(shownError(e)) }
  }
  async function undo() {
    try {
      await api(`/v1/gst/filings/${month}`, 'DELETE')
      await queryClient.invalidateQueries({ queryKey: ['gst-filings'] })
    } catch (e) { setError(shownError(e)) }
  }

  const cell = 'h-11 rounded-xl border border-line bg-white px-3 text-sm'
  if (filing) {
    return (
      <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm print:shadow-none">
        <p className="font-semibold text-brand-deep">✓ {t('gstFiled.done', { date: filing.filedOn, arn: filing.arn ?? '—' })}{filing.nil && ` · ${t('gstFiled.nilTag')}`}</p>
        {filing.changedAfter > 0 && <p role="alert" className="rounded-xl bg-amber-50 p-2 text-sm font-semibold text-amber-900">{t('gstFiled.changed', { count: filing.changedAfter })}</p>}
        <button onClick={() => void undo()} className={`self-start text-sm ${btn.link}`}>{t('gstFiled.undo')}</button>
      </section>
    )
  }
  if (!started) return null
  const mmyyyy = `${month.slice(5, 7)}${month.slice(0, 4)}`
  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm print:shadow-none">
      <h3 className="font-bold">{t('gstFiled.title')}</h3>
      {nil && (
        <div className="rounded-xl bg-blue-50 p-3 text-sm text-blue-900">
          <p className="font-semibold">{t('gstFiled.nilTitle')}</p>
          <p>{t('gstFiled.nilSms', { text: `NIL R1 ${gstin ?? 'GSTIN'} ${mmyyyy}` })}</p>
          <p>{t('gstFiled.nilPortal')}</p>
        </div>
      )}
      <p className="text-xs text-muted">{t('gstFiled.hint')}</p>
      <div className="grid gap-2 sm:grid-cols-[1fr_auto_auto]">
        <input value={arn} onChange={(e) => setArn(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ''))} maxLength={20} placeholder={t('gstFiled.arn')} aria-label={t('gstFiled.arn')} className={cell} />
        <input type="date" value={on} onChange={(e) => setOn(e.target.value)} aria-label={t('gstFiled.on')} className={cell} />
        <button onClick={() => void mark()} className={`min-h-11 rounded-xl px-4 ${btn.solid}`}>{nil ? t('gstFiled.markNil') : t('gstFiled.mark')}</button>
      </div>
      {error && <p role="alert" className="text-sm text-due">{error}</p>}
    </section>
  )
}
