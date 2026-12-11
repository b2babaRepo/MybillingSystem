import { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { monthToDate, saveCsv } from '../lib/csv'
import { formatDateTime, formatRupees } from '../lib/format'

type Kind = 'sale' | 'purchase' | 'transfer'
interface RegisterItem { name: string; quantity: number; rate: number | null; amount: number | null }
interface RegisterRow { id: string; occurredAt: string; doc: string; party: string; taxable: number | null; tax: number | null; total: number | null; items: RegisterItem[] }
interface Register { count: number; taxable: number; tax: number; total: number; quantity: number; rows: RegisterRow[] }

/** Sales, purchase and godown-move registers for any dates, each document with its item lines; prints as a register. */
export function RegistersScreen({ shopName }: { shopName: string }) {
  const { t } = useTranslation()
  const [kind, setKind] = useState<Kind>('sale')
  const [range, setRange] = useState(monthToDate)
  const [items, setItems] = useState(true)
  const q = useQuery({ queryKey: ['register', kind, range.from, range.to], queryFn: () => api<Register>(`/v1/reports/register?kind=${kind}&from=${range.from}&to=${range.to}`) })
  const d = q.data
  const money = kind !== 'transfer'
  const rupees = (v: number | null) => (v === null ? '' : formatRupees(v))

  function download() {
    if (!d) return
    const head = [t('sl.date'), t('reg.doc'), t('reg.party'), ...(items ? [t('reg.item'), t('reg.qty'), ...(money ? [t('reg.rate'), t('reg.amount')] : [])] : []), ...(money ? [t('reg.taxable'), t('reg.tax'), t('reg.total')] : [])]
    const body = d.rows.flatMap((r) => {
      const docCols = [formatDateTime(r.occurredAt), r.doc, r.party]
      const sums = money ? [r.taxable ?? '', r.tax ?? '', r.total ?? ''] : []
      if (!items) return [[...docCols, ...sums]]
      return r.items.map((i, n) => [...(n === 0 ? docCols : ['', '', '']), i.name, i.quantity, ...(money ? [i.rate ?? '', i.amount ?? ''] : []), ...(n === 0 ? sums : sums.map(() => ''))])
    })
    saveCsv(`${kind}-register-${range.from}-to-${range.to}.csv`, [head, ...body])
  }

  const input = 'h-10 rounded-xl border border-line bg-white px-2 outline-none focus:border-brand-line'
  return (
    <section className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm print:p-0 print:shadow-none">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <h1 className="text-lg font-bold">{t('reg.title')}</h1>
        <div className="flex gap-2">
          <button onClick={() => window.print()} disabled={!d} className="h-10 rounded-xl border border-line px-3 text-sm font-semibold transition hover:bg-[#f6faf9] disabled:opacity-40">🖨 {t('reg.print')}</button>
          <button onClick={download} disabled={!d || d.count === 0} className="h-10 rounded-xl border border-line px-3 text-sm font-semibold transition hover:bg-[#f6faf9] disabled:opacity-40">⬇ {t('sl.csv')}</button>
        </div>
      </div>
      <div className="flex flex-wrap gap-1.5 print:hidden" role="tablist">
        {(['sale', 'purchase', 'transfer'] as const).map((k) => (
          <button key={k} role="tab" aria-selected={kind === k} onClick={() => setKind(k)} className={`h-10 rounded-full px-4 text-sm font-semibold ${kind === k ? 'bg-brand text-white' : 'border border-line'}`}>{t(`reg.kinds.${k}`)}</button>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-sm print:hidden">
        <label className="flex items-center gap-1.5">{t('sl.from')}<input type="date" value={range.from} max={range.to} onChange={(e) => e.target.value && setRange({ ...range, from: e.target.value })} className={input} /></label>
        <label className="flex items-center gap-1.5">{t('sl.to')}<input type="date" value={range.to} min={range.from} onChange={(e) => e.target.value && setRange({ ...range, to: e.target.value })} className={input} /></label>
        <label className="flex items-center gap-1.5"><input type="checkbox" checked={items} onChange={(e) => setItems(e.target.checked)} className="h-4 w-4" />{t('reg.showItems')}</label>
      </div>
      <div className="hidden print:block">
        <h1 className="text-lg font-bold">{shopName}: {t(`reg.kinds.${kind}`)}</h1>
        <p className="text-sm">{range.from} – {range.to}</p>
      </div>
      {q.isError && <p className="text-sm text-due">{t('error')}</p>}
      {d && (
        <p className="text-sm font-semibold">
          {t('reg.summary', { count: d.count })}{money ? ` · ${t('reg.total')} ${formatRupees(d.total)}${d.tax ? ` · ${t('reg.tax')} ${formatRupees(d.tax)}` : ''}` : ` · ${t('reg.qty')} ${d.quantity}`}
        </p>
      )}
      {d && d.count === 0 && <p className="py-2 text-center text-muted">{t('sl.none')}</p>}
      {d && d.count > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-line text-left text-xs text-muted">
              <th className="py-1.5 pr-2">{t('sl.date')}</th><th className="pr-2">{t('reg.doc')}</th><th className="pr-2">{t('reg.party')}</th>
              {money && <><th className="pr-2 text-right">{t('reg.taxable')}</th><th className="pr-2 text-right">{t('reg.tax')}</th><th className="text-right">{t('reg.total')}</th></>}
            </tr></thead>
            <tbody>
              {d.rows.map((r) => (
                <tr key={r.id} className="border-b border-[#edf2f1] align-top">
                  <td className="whitespace-nowrap py-2 pr-2">{formatDateTime(r.occurredAt)}</td>
                  <td className="whitespace-nowrap pr-2 font-semibold">{r.doc}</td>
                  <td className="pr-2">
                    {r.party || '—'}
                    {items && (
                      <ul className="mt-1 text-xs text-muted">
                        {r.items.map((i, n) => <li key={n}>{i.name} · {i.quantity}{money && i.rate !== null ? ` × ${formatRupees(i.rate)} = ${rupees(i.amount)}` : ''}</li>)}
                      </ul>
                    )}
                  </td>
                  {money && <><td className="pr-2 text-right">{rupees(r.taxable)}</td><td className="pr-2 text-right">{rupees(r.tax)}</td><td className="text-right font-semibold">{rupees(r.total)}</td></>}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
