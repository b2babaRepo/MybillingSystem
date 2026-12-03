import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatRupees } from '../lib/format'
import type { Unit } from '../lib/types'

interface Row { productId: string | null; name: string; unit: Unit; quantity: number; amount: number; bills: number; lastAt: string; lastRate: number; lowRate: number | null; highRate: number | null }
interface Report { total: number; bills: number; items: Row[] }

const windows = [30, 90, 365] as const

/** What this customer bought, item by item, with the rate they last got (owner only). */
export function CustomerItemsCard({ shopId, customerId }: { shopId: string; customerId: string }) {
  const { t } = useTranslation()
  const [days, setDays] = useState<(typeof windows)[number]>(90)
  const report = useQuery({ queryKey: [shopId, 'customer-items', customerId, days], queryFn: () => api<Report>(`/v1/customers/${customerId}/items?days=${days}`) })
  const r = report.data
  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold">{t('custItems.title')}</h2>
        <div className="flex gap-1">
          {windows.map((d) => (
            <button key={d} onClick={() => setDays(d)} aria-pressed={days === d}
              className={`min-h-9 rounded-full border px-3 text-xs font-semibold ${days === d ? 'border-brand bg-brand text-white' : 'border-line bg-white'}`}>{t('custItems.days', { count: d })}</button>
          ))}
        </div>
      </div>
      {r && <p className="text-sm text-muted">{t('custItems.summary', { total: formatRupees(r.total), count: r.bills })}</p>}
      {r && r.items.length === 0 && <p className="text-sm text-muted">{t('custItems.none')}</p>}
      <ul className="divide-y divide-[#edf2f1]">
        {r?.items.map((i) => (
          <li key={`${i.productId ?? i.name}-${i.unit}`} className="flex items-start justify-between gap-2 py-2 text-sm">
            <span className="min-w-0">
              <b>{i.name}</b>
              <span className="block text-xs text-muted">
                {t('custItems.qty', { qty: i.quantity, unit: t(`units.${i.unit}`, { count: i.quantity }), count: i.bills })}
                {' · '}{t('custItems.last', { rate: formatRupees(i.lastRate), date: new Date(i.lastAt).toLocaleDateString() })}
                {i.lowRate != null && i.highRate != null && i.lowRate !== i.highRate && ` · ${t('custItems.range', { low: formatRupees(i.lowRate), high: formatRupees(i.highRate) })}`}
              </span>
            </span>
            <b className="shrink-0">{formatRupees(i.amount)}</b>
          </li>
        ))}
      </ul>
    </section>
  )
}
