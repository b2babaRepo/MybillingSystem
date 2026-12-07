import { useTranslation } from 'react-i18next'
import { formatRupees } from '../lib/format'

/** One line's money: its amount, the GST % on it, and whether that amount already has the GST in it. */
export interface TotalsLine { amount: number; gstRate?: number | null; includesGst: boolean; discount?: number }

const r2 = (n: number) => Math.round(n * 100) / 100

/** Value of goods, discount, each GST and the total, worked out from the lines (Marg's box beside the bill grid). */
export function billTotals(lines: TotalsLine[], interState: boolean) {
  let goods = 0, half = 0, igst = 0, total = 0, discount = 0
  for (const l of lines) {
    const rate = (l.gstRate ?? 0) / 100
    const taxable = l.includesGst ? l.amount / (1 + rate) : l.amount
    // As Marg does: each half of the GST rounded on its own, and the goods are what's left of the amount.
    const tax = interState ? r2(taxable * rate) : 2 * r2((taxable * rate) / 2)
    if (interState) igst += tax; else half += tax / 2
    const lineTotal = l.includesGst ? l.amount : l.amount + tax
    goods += lineTotal - tax
    total += lineTotal
    discount += l.discount ?? 0
  }
  return { goods: r2(goods), discount: r2(discount), cgst: r2(half), sgst: r2(half), igst: r2(igst), total: r2(total) }
}

export function BillTotalsBox({ lines, interState, className = '' }: { lines: TotalsLine[]; interState: boolean; className?: string }) {
  const { t } = useTranslation()
  const x = billTotals(lines, interState)
  const row = (label: string, value: number, strong = false) => (
    <div className={`flex justify-between gap-4 ${strong ? 'border-t border-[var(--bl-line,#e5e7eb)] pt-1 text-base font-bold' : ''}`}><dt className={strong ? '' : 'opacity-70'}>{label}</dt><dd>{formatRupees(value)}</dd></div>
  )
  return (
    <dl aria-label={t('infoPanel.totals')} className={`flex min-w-56 flex-col gap-0.5 rounded-xl border border-[var(--bl-line,#e5e7eb)] p-3 text-sm tabular-nums ${className}`}>
      {row(t('infoPanel.goods'), x.goods)}
      {x.discount > 0 && row(t('infoPanel.discount'), x.discount)}
      {interState ? row('IGST', x.igst) : <>{row('CGST', x.cgst)}{row('SGST', x.sgst)}</>}
      {row(t('infoPanel.total'), x.total, true)}
    </dl>
  )
}
