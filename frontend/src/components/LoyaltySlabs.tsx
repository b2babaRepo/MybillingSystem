import { btn } from '../lib/buttonStyles'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatRupees } from '../lib/format'
import { shownDone, shownError } from '../lib/notify'

interface Slab { from: number; times: number }

/** Bigger bills earn more points (Marg's bill-value slabs): from ₹1,000 double, from ₹5,000 triple. Up to 5. */
export function LoyaltySlabs() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const saved = useQuery({ queryKey: ['loyalty-slabs'], queryFn: () => api<Slab[]>('/v1/shop/loyalty-slabs') }).data
  const [rows, setRows] = useState<{ from: string; times: string }[] | null>(null)
  const [message, setMessage] = useState('')
  const shown = rows ?? (saved ?? []).map((s) => ({ from: String(s.from), times: String(s.times) }))
  const set = (i: number, key: 'from' | 'times', value: string) => setRows(shown.map((r, k) => (k === i ? { ...r, [key]: value.replace(/[^\d.]/g, '') } : r)))

  async function save() {
    setMessage('')
    try {
      const slabs = shown.filter((r) => Number(r.from) > 0 && Number(r.times) > 1).map((r) => ({ from: Number(r.from), times: Number(r.times) }))
      await api('/v1/shop/loyalty-slabs', 'PUT', { slabs })
      setRows(null)
      await queryClient.invalidateQueries({ queryKey: ['loyalty-slabs'] })
      setMessage(shownDone(t('pointSlabs.saved')))
    } catch (err) {
      setMessage(shownError(err))
    }
  }

  return (
    <div className="flex flex-col gap-2 border-t border-line pt-2">
      <span className="text-sm font-semibold text-muted">{t('pointSlabs.title')}</span>
      {shown.map((r, i) => (
        <div key={i} className="flex items-center gap-2 text-sm">
          <span>{t('pointSlabs.from')}</span>
          <input aria-label={t('pointSlabs.from')} value={r.from} onChange={(e) => set(i, 'from', e.target.value)} inputMode="decimal" placeholder="₹1000" className="h-10 w-24 rounded-xl border border-line bg-white px-2" />
          <input aria-label={t('pointSlabs.times')} value={r.times} onChange={(e) => set(i, 'times', e.target.value)} inputMode="decimal" placeholder="2" className="h-10 w-14 rounded-xl border border-line bg-white px-2" />
          <span>{t('pointSlabs.timesPoints')}</span>
          <button onClick={() => setRows(shown.filter((_, k) => k !== i))} aria-label={t('pointSlabs.remove')} className="ml-auto h-10 w-10 rounded-xl text-muted">×</button>
        </div>
      ))}
      {shown.length === 0 && <p className="text-xs text-muted">{t('pointSlabs.none')}</p>}
      <div className="flex flex-wrap gap-2">
        {shown.length < 5 && <button onClick={() => setRows([...shown, { from: '', times: '2' }])} className={`min-h-10 rounded-xl px-3 text-sm ${btn.outline}`}>{t('pointSlabs.add')}</button>}
        {rows && <button onClick={() => void save()} className={`min-h-10 rounded-xl px-4 text-sm ${btn.solid}`}>{t('pointSlabs.save')}</button>}
      </div>
      {(saved?.length ?? 0) > 0 && !rows && <p className="text-xs text-muted">{saved!.map((s) => t('pointSlabs.shown', { from: formatRupees(s.from), times: s.times })).join(' · ')}</p>}
      {message && <p className="text-sm">{message}</p>}
    </div>
  )
}
