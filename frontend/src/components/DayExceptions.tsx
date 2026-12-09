import { shownLocale } from '../i18n'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatRupees } from '../lib/format'
import { navigate } from '../router'

type Kind = 'discount' | 'below_cost' | 'rate_changed' | 'cost_jump' | 'cancelled' | 'credit_override' | 'short_stock'
interface DayException { kind: Kind; name: string; billId: string | null; billNo: string | null; from: number | null; to: number | null; percent: number | null; note: string | null }
interface ProfitBill { id: string; billNo: string | null; at: string; customer: string | null; sales: number; cost: number | null; profit: number | null; marginPercent: number | null }
interface DayExceptions { date: string; sales: number; profit: number | null; marginPercent: number | null; bills: ProfitBill[]; exceptions: DayException[] }

const icon: Record<Kind, string> = { discount: '🏷', below_cost: '📉', rate_changed: '✏️', cost_jump: '📈', cancelled: '✖', credit_override: '🛡️', short_stock: '📦' }
const time = (iso: string) => new Date(iso).toLocaleTimeString(shownLocale(), { hour: 'numeric', minute: '2-digit' })

/**
 * The owner's close of the day (Marg's daily analysis): today's profit, bill by bill on a tap, and what went outside the
 * rules: discounts past the limit, sales under cost, price changes, cost jumps, cancels, credit past limits, short stock.
 */
export function DayExceptionsPanel({ date }: { date: string }) {
  const { t } = useTranslation()
  const [byBill, setByBill] = useState(false)
  // Marg's "loss bills only": the bills sold under cost, without scrolling the whole day.
  const [lossOnly, setLossOnly] = useState(false)
  const r = useQuery({ queryKey: ['day-exceptions', date], queryFn: () => api<DayExceptions>(`/v1/reports/day/exceptions?date=${date}`) }).data
  if (!r) return null
  const losses = r.bills.filter((b) => (b.profit ?? 0) < 0)
  const shown = lossOnly ? losses : r.bills
  const money = (n: number | null) => (n == null ? '—' : formatRupees(n))
  const line = (e: DayException) => t(`dayCheck.k.${e.kind}`, {
    name: e.name, bill: e.billNo ?? '', from: money(e.from), to: e.kind === 'short_stock' ? e.to : money(e.to), percent: e.percent, limit: e.note, interpolation: { escapeValue: false },
  })

  return (
    <>
      <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-semibold text-muted">{t('dayCheck.profit')}</span>
          {r.marginPercent != null && <span className="text-sm font-semibold text-muted">{t('dayCheck.margin', { percent: r.marginPercent })}</span>}
        </div>
        <span className={`text-2xl font-extrabold ${(r.profit ?? 0) < 0 ? 'text-due' : ''}`}>{r.profit == null ? t('dayCheck.noCost') : formatRupees(r.profit)}</span>
        {r.bills.length > 0 && (
          <button onClick={() => setByBill(!byBill)} aria-expanded={byBill} className="self-start text-sm font-semibold text-brand-strong">
            {byBill ? t('dayCheck.hideBills') : t('dayCheck.byBill', { count: r.bills.length })}
          </button>
        )}
        {byBill && losses.length > 0 && (
          <label className="flex min-h-10 items-center gap-2 text-sm"><input type="checkbox" checked={lossOnly} onChange={(e) => setLossOnly(e.target.checked)} />{t('dayCheck.lossOnly', { count: losses.length })}</label>
        )}
        {byBill && (
          <ul className="divide-y divide-[#edf2f1] text-sm">
            {shown.map((b) => (
              <li key={b.id}>
                <button onClick={() => navigate(`/print/bill/${b.id}`)} className="flex w-full items-center justify-between gap-2 py-2 text-left">
                  <span className="min-w-0 truncate">{time(b.at)} · {b.billNo ?? ''} · {b.customer ?? t('hold.walkIn')}<span className="block text-xs text-muted">{t('dayCheck.sales', { amount: formatRupees(b.sales) })}</span></span>
                  <span className={`shrink-0 text-right font-semibold ${(b.profit ?? 0) < 0 ? 'text-due' : ''}`}>
                    {b.profit == null ? '—' : formatRupees(b.profit)}{b.marginPercent != null && <span className="block text-xs font-normal text-muted">{b.marginPercent}%</span>}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className="text-xs text-muted">{t('dayCheck.profitHint')}</p>
      </section>

      <section className="flex flex-col gap-1 rounded-card bg-white p-4 shadow-sm">
        <h2 className="font-bold">{t('dayCheck.title', { count: r.exceptions.length })}</h2>
        {r.exceptions.length === 0 && <p className="text-sm text-muted">{t('dayCheck.none')}</p>}
        <ul className="divide-y divide-[#edf2f1] text-sm">
          {r.exceptions.map((e, i) => (
            <li key={`${e.kind}-${i}`} className="flex gap-2 py-2">
              <span aria-hidden>{icon[e.kind]}</span>
              <span className="min-w-0 flex-1">
                {e.billId ? <button onClick={() => navigate(`/print/bill/${e.billId}`)} className="text-left underline decoration-dotted">{line(e)}</button> : line(e)}
                {e.note && e.kind !== 'discount' && <span className="block text-xs text-muted">“{e.note}”</span>}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </>
  )
}
