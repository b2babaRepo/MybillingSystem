import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { monthToDate, saveCsv } from '../lib/csv'
import { formatDateTime, formatRupees } from '../lib/format'
import { navigate } from '../router'

interface ChargeLine { occurredAt: string; side: 'sale' | 'purchase'; name: string; party: string | null; doc: string; docType: 'bill' | 'purchase'; docId: string; amount: number; supplierId?: string | null }
interface ChargesLedger { collected: number; paid: number; totals: { side: string; name: string; amount: number; count: number }[]; lines: ChargeLine[] }

/** Every charge put on a bill in chosen dates: freight and packing customers paid, and what the shop paid to bring goods in. */
export function ChargesLedgerScreen() {
  const { t } = useTranslation()
  const [range, setRange] = useState(monthToDate)
  const [side, setSide] = useState<'' | 'sale' | 'purchase'>('')
  const q = useQuery({ queryKey: ['charges-ledger', range.from, range.to], queryFn: () => api<ChargesLedger>(`/v1/reports/charges?from=${range.from}&to=${range.to}`) })
  const d = q.data
  const lines = (d?.lines ?? []).filter((l) => !side || l.side === side)
  const name = (n: string) => t(`chargesLedger.names.${n}`, { defaultValue: n })

  function download() {
    saveCsv(`charges-${range.from}-to-${range.to}.csv`, [
      [t('sl.date'), t('chargesLedger.side'), t('chargesLedger.charge'), t('chargesLedger.party'), t('sl.doc'), t('chargesLedger.amount')],
      ...lines.map((l) => [formatDateTime(l.occurredAt), t(`chargesLedger.${l.side}`), name(l.name), l.party ?? '', l.doc, l.amount]),
    ])
  }

  const input = 'h-10 rounded-xl border border-line bg-white px-2 outline-none focus:border-brand-line'
  return (
    <section className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-lg font-bold">{t('chargesLedger.title')}</h1>
        <button onClick={download} disabled={lines.length === 0} className="h-10 rounded-xl border border-line px-3 text-sm font-semibold transition hover:bg-[#f6faf9] disabled:opacity-40">⬇ {t('sl.csv')}</button>
      </div>
      <p className="text-sm text-muted">{t('chargesLedger.hint')}</p>
      <div className="flex flex-wrap gap-2 text-sm">
        <label className="flex items-center gap-1.5">{t('sl.from')}<input type="date" value={range.from} max={range.to} onChange={(e) => e.target.value && setRange({ ...range, from: e.target.value })} className={input} /></label>
        <label className="flex items-center gap-1.5">{t('sl.to')}<input type="date" value={range.to} min={range.from} onChange={(e) => e.target.value && setRange({ ...range, to: e.target.value })} className={input} /></label>
        <select value={side} onChange={(e) => setSide(e.target.value as typeof side)} className={input} aria-label={t('chargesLedger.side')}>
          <option value="">{t('chargesLedger.both')}</option>
          <option value="sale">{t('chargesLedger.sale')}</option>
          <option value="purchase">{t('chargesLedger.purchase')}</option>
        </select>
      </div>
      {d && (
        <div className="grid grid-cols-2 gap-2 text-center text-sm">
          <span className="flex flex-col rounded-xl bg-emerald-50 px-2 py-2 text-emerald-800"><span className="text-xs">{t('chargesLedger.collected')}</span><b className="text-base">{formatRupees(d.collected)}</b></span>
          <span className="flex flex-col rounded-xl bg-orange-50 px-2 py-2 text-orange-800"><span className="text-xs">{t('chargesLedger.paid')}</span><b className="text-base">{formatRupees(d.paid)}</b></span>
        </div>
      )}
      {d && d.totals.length > 0 && (
        <ul className="flex flex-wrap gap-1.5 text-xs">
          {d.totals.filter((x) => !side || x.side === side).map((x) => (
            <li key={x.side + x.name} className={`rounded-full px-2.5 py-1 ${x.side === 'sale' ? 'bg-emerald-50 text-emerald-800' : 'bg-orange-50 text-orange-800'}`}>{name(x.name)} · {formatRupees(x.amount)} ({x.count})</li>
          ))}
        </ul>
      )}
      {q.isError && <p className="text-sm text-due">{t('error')}</p>}
      {d && lines.length === 0 && <p className="py-2 text-center text-muted">{t('sl.none')}</p>}
      {lines.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="text-left text-xs text-muted">
              <th className="py-1.5 pr-2">{t('sl.date')}</th><th className="pr-2">{t('chargesLedger.charge')}</th><th className="pr-2">{t('chargesLedger.party')}</th><th className="pr-2">{t('sl.doc')}</th><th className="text-right">{t('chargesLedger.amount')}</th>
            </tr></thead>
            <tbody className="divide-y divide-[#edf2f1]">
              {[...lines].reverse().map((l, i) => (
                <tr key={i}>
                  <td className="whitespace-nowrap py-2 pr-2">{formatDateTime(l.occurredAt)}</td>
                  <td className="pr-2"><span className={l.side === 'sale' ? 'text-jama' : 'text-udhaar'}>{l.side === 'sale' ? '↓' : '↑'}</span> {name(l.name)}</td>
                  <td className="pr-2">{l.party ?? t('chargesLedger.walkIn')}</td>
                  <td className="pr-2">{l.docType === 'bill'
                    ? <button onClick={() => navigate(`/print/bill/${l.docId}`)} className="text-xs font-semibold text-brand underline">{l.doc}</button>
                    : l.supplierId
                      ? <button onClick={() => navigate(`/print/supplier/${l.supplierId}`)} className="text-xs font-semibold text-brand underline">{l.doc || t('chargesLedger.purchase')}</button>
                      : <span className="text-xs">{l.doc || t('chargesLedger.purchase')}</span>}</td>
                  <td className="text-right font-semibold">{formatRupees(l.amount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
