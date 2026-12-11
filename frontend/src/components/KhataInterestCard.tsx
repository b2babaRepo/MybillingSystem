import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { formatRupees } from '../lib/format'
import { shownError } from '../lib/notify'

interface Interest { rate: number | null; creditDays: number; postedTo: string | null; asOf: string; interest: number; pieces: { given: string; dueOn: string; amount: number; days: number; interest: number }[] }

/**
 * Interest on late udhaar (byaj), owner only: a rate a month for this customer, what is due on what wasn't paid within
 * the credit days, and a button that adds it to the khata.
 */
export function KhataInterestCard({ shopId, customerId }: { shopId: string; customerId: string }) {
  const { t } = useTranslation()
  const client = useQueryClient()
  const key = [shopId, 'interest', customerId]
  const query = useQuery({ queryKey: key, queryFn: () => api<Interest>(`/v1/customers/${customerId}/interest`), retry: false })
  const [editing, setEditing] = useState<string | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const data = query.data
  if (!data) return null

  async function run(action: () => Promise<Interest>) {
    setError('')
    setBusy(true)
    try {
      client.setQueryData(key, await action())
      setEditing(null)
      await client.invalidateQueries({ queryKey: [shopId, 'customers'] })
    } catch (e) {
      setError(shownError(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-3">
          <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-50 text-lg">%</span>
          <span className="flex flex-col">
            <span className="text-sm text-muted">{t('interest.label')}</span>
            <span className="text-lg font-bold">{data.rate ? t('interest.rate', { rate: data.rate, year: Math.round(data.rate * 12 * 100) / 100 }) : t('interest.none')}</span>
          </span>
        </span>
        {editing === null && <button onClick={() => setEditing(data.rate ? String(data.rate) : '')} className="min-h-10 rounded-full border border-brand/30 bg-brand-soft/60 px-4 text-sm font-semibold text-brand-strong">{t('creditDays.set')}</button>}
      </div>
      {editing !== null && (
        <div className="flex flex-wrap items-center gap-2">
          {[1, 1.5, 2].map((n) => (
            <button key={n} onClick={() => setEditing(String(n))} aria-pressed={editing === String(n)} className={`min-h-11 rounded-xl border px-3 font-semibold ${editing === String(n) ? 'border-brand bg-brand-soft' : 'border-line'}`}>{n}%</button>
          ))}
          <input aria-label={t('interest.label')} value={editing} inputMode="decimal" onChange={(e) => setEditing(e.target.value.replace(/[^\d.]/g, '').slice(0, 4))} className="h-11 w-20 rounded-xl border border-line px-2 text-center font-bold" />
          <button disabled={busy} onClick={() => void run(() => api<Interest>(`/v1/customers/${customerId}/interest-rate`, 'PUT', { rate: editing ? Number(editing) : null }))} className={`min-h-11 rounded-xl px-4 ${btn.solid}`}>{t('trade.save')}</button>
          {data.rate ? <button disabled={busy} onClick={() => void run(() => api<Interest>(`/v1/customers/${customerId}/interest-rate`, 'PUT', { rate: null }))} className={`min-h-11 px-3 ${btn.dangerOutline}`}>{t('creditDays.clear')}</button> : null}
          <p className="w-full text-xs text-muted">{t('interest.hint', { days: data.creditDays })}</p>
        </div>
      )}
      {data.rate && (
        data.interest > 0 ? (
          <div className="flex items-center justify-between gap-2 rounded-xl bg-warn-soft p-3 text-warn-ink">
            <span className="text-sm">{t('interest.due', { count: data.pieces.length })}<br /><b className="text-lg">{formatRupees(data.interest)}</b></span>
            <button disabled={busy} onClick={() => void run(() => api<Interest>(`/v1/customers/${customerId}/interest/post`, 'POST'))} className={`min-h-11 shrink-0 rounded-xl px-4 ${btn.solid}`}>{t('interest.post')}</button>
          </div>
        ) : <p className="text-sm text-muted">{t('interest.nothing')}</p>
      )}
      {error && <p className="text-sm text-due">{error}</p>}
    </section>
  )
}
