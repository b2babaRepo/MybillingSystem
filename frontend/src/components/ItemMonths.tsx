import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { saveCsv } from '../lib/csv'
import { formatRupees } from '../lib/format'

interface ItemMonth { month: string; opening: number; in: number; out: number; sold: number; closing: number; value: number | null }

/** One item month by month for the last 12 months: opening, in, out (of it sold), closing and value. */
export function ItemMonths({ productId, name }: { productId: string; name: string }) {
  const { t, i18n } = useTranslation()
  const q = useQuery({ queryKey: ['item-months', productId], queryFn: () => api<ItemMonth[]>(`/v1/products/${productId}/months`) })
  const rows = q.data ?? []
  const label = (m: string) => new Date(`${m}T00:00:00`).toLocaleDateString(i18n.language === 'en' ? 'en-IN' : `${i18n.language}-IN`, { month: 'short', year: '2-digit' })
  const owner = rows.some((r) => r.value !== null)
  const download = () => saveCsv(`months-${name}.csv`, [
    [t('im.month'), t('sl.opening'), t('sl.in'), t('sl.out'), t('im.sold'), t('sl.closing'), t('im.value')],
    ...rows.map((r) => [label(r.month), r.opening, r.in, r.out, r.sold, r.closing, r.value ?? '']),
  ])
  if (rows.length === 0) return null
  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-bold">📅 {t('im.title')}</h2>
        <button onClick={download} className="h-10 rounded-xl border border-line px-3 text-sm font-semibold transition hover:bg-[#f6faf9]">⬇ {t('sl.csv')}</button>
      </div>
      <p className="text-sm text-muted">{t('im.hint')}</p>
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="text-right text-xs text-muted">
            <th className="py-1.5 pr-2 text-left">{t('im.month')}</th><th className="pr-2">{t('sl.opening')}</th><th className="pr-2">{t('sl.in')}</th><th className="pr-2">{t('sl.out')}</th><th className="pr-2">{t('im.sold')}</th><th className="pr-2">{t('sl.closing')}</th>{owner && <th>{t('im.value')}</th>}
          </tr></thead>
          <tbody className="divide-y divide-[#edf2f1] text-right">
            {[...rows].reverse().map((r) => (
              <tr key={r.month}>
                <td className="whitespace-nowrap py-2 pr-2 text-left font-semibold">{label(r.month)}</td>
                <td className="pr-2">{r.opening}</td><td className="pr-2 text-jama">{r.in || '—'}</td><td className="pr-2 text-udhaar">{r.out || '—'}</td><td className="pr-2">{r.sold || '—'}</td>
                <td className="pr-2 font-semibold">{r.closing}</td>{owner && <td>{r.value !== null ? formatRupees(r.value) : '—'}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
