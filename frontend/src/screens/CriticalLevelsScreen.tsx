import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { saveCsv } from '../lib/csv'
import { formatRupees } from '../lib/format'
import { navigate } from '../router'
import { PlaceSelect } from '../components/PlaceSelect'

interface Line { productId: string; name: string; category: string | null; unit: string; godownId: string | null; place: string; stock: number; minStock: number | null; reorderAt: number | null; maxStock: number | null; status: 'short' | 'reorder' | 'over'; toOrder: number | null; extra: number | null; extraValue: number | null }

const TONE = { short: 'bg-due-soft text-due', reorder: 'bg-amber-50 text-amber-800', over: 'bg-blue-50 text-blue-800' }

/** Every item short of its minimum, due to reorder or above its maximum, for the shop and each godown. */
export function CriticalLevelsScreen({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const [place, setPlace] = useState('')
  const [status, setStatus] = useState<'' | Line['status']>('')
  const q = useQuery({ queryKey: ['critical-levels', place], queryFn: () => api<Line[]>(`/v1/reports/critical-levels${place ? `?godownId=${place}` : ''}`) })
  const all = q.data ?? []
  const rows = all.filter((l) => !status || l.status === status)
  const count = (s: Line['status']) => all.filter((l) => l.status === s).length
  const download = () => saveCsv('critical-levels.csv', [
    [t('reg.item'), t('sl.place'), t('levels.stock'), t('levels.min'), t('levels.reorder'), t('levels.max'), t('levels.status'), t('levels.toOrder'), t('levels.extra')],
    ...rows.map((l) => [l.name, l.place, l.stock, l.minStock ?? '', l.reorderAt ?? '', l.maxStock ?? '', t(`levels.st_${l.status}`), l.toOrder ?? '', l.extra ?? '']),
  ])
  return (
    <section className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold">🎯 {t('levels.report')}</h1>
        <button onClick={download} disabled={rows.length === 0} className="h-10 rounded-xl border border-line px-3 text-sm font-semibold transition hover:bg-[#f6faf9] disabled:opacity-40">⬇ {t('sl.csv')}</button>
      </div>
      <p className="text-sm text-muted">{t('levels.reportHint')}</p>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <PlaceSelect shopId={shopId} value={place} onChange={setPlace} />
        {(['', 'short', 'reorder', 'over'] as const).map((s) => (
          <button key={s || 'all'} onClick={() => setStatus(s)} className={`h-10 rounded-full px-3 font-semibold ${status === s ? 'bg-brand text-white' : 'border border-line'}`}>
            {s ? `${t(`levels.st_${s}`)} · ${count(s)}` : t('sl.all', { defaultValue: 'All' })}
          </button>
        ))}
      </div>
      {q.isError && <p className="text-sm text-due">{t('error')}</p>}
      {q.data && rows.length === 0 && <p className="py-2 text-center text-muted">{t('levels.none')}</p>}
      {rows.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-right text-xs text-muted">
              <th className="py-1.5 pr-2 text-left">{t('reg.item')}</th><th className="pr-2 text-left">{t('sl.place')}</th><th className="pr-2">{t('levels.stock')}</th><th className="pr-2">{t('levels.min')}</th><th className="pr-2">{t('levels.reorder')}</th><th className="pr-2">{t('levels.max')}</th><th className="pr-2 text-left">{t('levels.status')}</th><th>{t('levels.action')}</th>
            </tr></thead>
            <tbody className="divide-y divide-[#edf2f1] text-right">
              {rows.map((l) => (
                <tr key={`${l.productId}-${l.godownId ?? 'shop'}`} onClick={() => navigate(`/p/${l.productId}`)} className="cursor-pointer hover:bg-[#f6faf9]">
                  <td className="py-2 pr-2 text-left font-semibold">{l.name}</td><td className="pr-2 text-left">{l.godownId ? l.place : t('sl.wholeShop')}</td>
                  <td className="pr-2 font-semibold">{l.stock}</td><td className="pr-2">{l.minStock ?? '—'}</td><td className="pr-2">{l.reorderAt ?? '—'}</td><td className="pr-2">{l.maxStock ?? '—'}</td>
                  <td className="pr-2 text-left"><span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${TONE[l.status]}`}>{t(`levels.st_${l.status}`)}</span></td>
                  <td>{l.toOrder != null ? t('levels.orderQty', { qty: l.toOrder }) : l.extra != null ? `${t('levels.extraQty', { qty: l.extra })}${l.extraValue != null ? ` · ${formatRupees(l.extraValue)}` : ''}` : ''}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
