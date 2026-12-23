import type { BillView } from './types'

type Bill = BillView['bill']
export type InvoiceLine = Bill['lines'][number]
export const round = (n: number) => Math.round(n * 100) / 100
export const money = (n: number) => n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

/** A line's value before GST and its tax, from what was stored when billed, else worked out (prices include GST). */
function split(l: InvoiceLine, gstin: boolean, igst: boolean) {
  if (!gstin || l.gstRate == null) return { taxable: l.amount, cgst: 0, sgst: 0, igst: 0 }
  if (l.taxableValue != null) return { taxable: l.taxableValue, cgst: l.cgst ?? 0, sgst: l.sgst ?? 0, igst: l.igst ?? 0 }
  const taxable = round(l.amount / (1 + l.gstRate / 100))
  const tax = round(l.amount - taxable)
  return igst ? { taxable, cgst: 0, sgst: 0, igst: tax } : { taxable, cgst: round(tax / 2), sgst: round(tax - round(tax / 2)), igst: 0 }
}

/** What a boxed GST invoice adds up: each line before tax, the totals, the rounding, and one row per HSN code and rate. */
export function invoiceSums(bill: Bill, igst: boolean) {
  const gstin = !!bill.gstin && !bill.billOfSupply
  const rows = bill.lines.map((l) => ({ l, ...split(l, gstin, igst) }))
  const taxable = round(rows.reduce((s, r) => s + r.taxable, 0))
  const cgst = round(rows.reduce((s, r) => s + r.cgst, 0))
  const sgst = round(rows.reduce((s, r) => s + r.sgst, 0))
  const igstSum = round(rows.reduce((s, r) => s + r.igst, 0))
  const tax = round(cgst + sgst + igstSum)
  const byHsn = new Map<string, { hsn: string; rate: number; taxable: number; cgst: number; sgst: number; igst: number }>()
  for (const r of rows) {
    if (!gstin || r.l.gstRate == null) continue
    const key = `${r.l.hsnCode ?? ''}|${r.l.gstRate}`
    const h = byHsn.get(key) ?? { hsn: r.l.hsnCode ?? '—', rate: r.l.gstRate, taxable: 0, cgst: 0, sgst: 0, igst: 0 }
    h.taxable += r.taxable; h.cgst += r.cgst; h.sgst += r.sgst; h.igst += r.igst
    byHsn.set(key, h)
  }
  return { gstin, rows, taxable, cgst, sgst, igstSum, tax, roundOff: round(bill.total - taxable - tax), byHsn: [...byHsn.values()] }
}
