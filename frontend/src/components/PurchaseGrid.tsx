import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { formatRupees } from '../lib/format'
import type { Product } from '../lib/types'
import { ItemPicker } from './ItemPicker'

/** The purchase row fields this grid edits (the screen's own row has more). */
export interface PurchaseGridRow { productId: string; quantity: string; unitCost: string; batchNo: string; expiry: string; mrp: string; free: string; discount: string; disc2?: string; scheme?: string; saleRate?: string; gst: string }
type Key = 'quantity' | 'unitCost' | 'batchNo' | 'expiry' | 'mrp' | 'free' | 'discount' | 'disc2' | 'scheme' | 'saleRate' | 'gst'

interface Props<R extends PurchaseGridRow> {
  rows: R[]
  products: Product[]
  choosable: Pick<Product, 'id' | 'name'>[]
  nameOf: (r: R) => string
  pickItem: (i: number, name: string) => void
  set: (i: number, key: Key, value: string) => void
  /** What the row costs with GST, after discounts. */
  lineTotal: (r: R) => number
  /** Notes under the item: what the photo read, the order's quantity, goods counted in. */
  notes: (r: R) => ReactNode
  onRemove: (i: number) => void
}

const cell = 'h-9 w-full rounded-md border border-line bg-white px-1.5 text-sm'

/**
 * The medical purchase bill as one grid, a row per line: batch and expiry, quantity and free, PTR, two discounts, MRP,
 * GST, and the margin left on MRP after what the strip really cost (free goods make each one cheaper).
 */
export function PurchaseGrid<R extends PurchaseGridRow>({ rows, products, choosable, nameOf, pickItem, set, lineTotal, notes, onRemove }: Props<R>) {
  const { t } = useTranslation()
  const byId = new Map(products.map((p) => [p.id, p]))
  const scheme = (i: number, r: R) => { const m = /^\s*(\d+)\s*\+\s*(\d+)\s*$/.exec(r.scheme ?? ''); const q = Number(r.quantity); if (m && Number(m[1]) > 0 && q > 0) set(i, 'free', String(Math.floor(q / Number(m[1])) * Number(m[2]))) }
  return (
    <div className="overflow-x-auto rounded-xl bg-white p-2">
      <table className="w-full min-w-[1000px] table-fixed text-sm">
        <thead><tr className="text-left text-xs text-muted">
          <th className="w-[22%] p-1">{t('grid.item')}</th><th className="w-[9%] p-1">{t('grid.batch')}</th><th className="w-[10%] p-1">{t('grid.expiry')}</th>
          <th className="w-[6%] p-1">{t('grid.qty')}</th><th className="w-[8%] p-1">{t('purchaseGrid.free')}</th><th className="w-[7%] p-1">PTR</th>
          <th className="w-[9%] p-1">{t('purchaseGrid.disc')}</th><th className="w-[6%] p-1">MRP</th><th className="w-[7%] p-1">GST</th>
          <th className="w-[6%] p-1 text-right">{t('purchaseGrid.margin')}</th><th className="w-[8%] p-1 text-right">{t('grid.amount')}</th><th className="w-[2%]" />
        </tr></thead>
        <tbody>
          {rows.map((r, i) => {
            const p = byId.get(r.productId)
            const units = (Number(r.quantity) || 0) + (Number(r.free) || 0)
            const total = r.productId && Number(r.quantity) > 0 && r.unitCost !== '' ? lineTotal(r) : 0
            const each = units > 0 ? total / units : 0
            const sell = Number(r.saleRate) > 0 ? Number(r.saleRate) : Number(r.mrp)
            const margin = sell > 0 && each > 0 ? Math.round(((sell - each) / sell) * 1000) / 10 : null
            return (
              <tr key={i} className="align-top">
                <td className="p-1">
                  <ItemPicker products={choosable} text={nameOf(r)} placeholder={t('supplier2.itemSearch')} onText={(text) => pickItem(i, text)} onPick={(np) => pickItem(i, np.name)} />
                  {p?.salt && <p className="px-1 text-xs text-muted">{p.salt}</p>}
                  <div className="text-xs">{notes(r)}</div>
                </td>
                <td className="p-1"><input aria-label={t('batches.batchNo')} value={r.batchNo} onChange={(e) => set(i, 'batchNo', e.target.value)} className={cell} /></td>
                <td className="p-1"><input aria-label={t('batches.expiry')} type="month" value={r.expiry} onChange={(e) => set(i, 'expiry', e.target.value)} className={cell} /></td>
                <td className="p-1"><input aria-label={t('suppliers.qty')} value={r.quantity} onChange={(e) => set(i, 'quantity', e.target.value)} inputMode="decimal" className={cell} /></td>
                <td className="p-1">
                  <input aria-label={t('batches.free')} value={r.free} onChange={(e) => set(i, 'free', e.target.value)} inputMode="decimal" className={cell} />
                  <input aria-label={t('pharmaBuy.scheme')} placeholder="10+1" value={r.scheme ?? ''} onChange={(e) => set(i, 'scheme', e.target.value)} onBlur={() => scheme(i, r)} className={`${cell} mt-1`} />
                </td>
                <td className="p-1"><input aria-label={t('suppliers.cost')} value={r.unitCost} onChange={(e) => set(i, 'unitCost', e.target.value)} inputMode="decimal" className={cell} /></td>
                <td className="p-1">
                  <div className="flex gap-1">
                    <input aria-label={t('returns.discount')} placeholder="%" value={r.discount} onChange={(e) => set(i, 'discount', e.target.value)} inputMode="decimal" className={cell} />
                    <input aria-label={t('pharmaBuy.disc2')} placeholder="%" value={r.disc2 ?? ''} onChange={(e) => set(i, 'disc2', e.target.value)} inputMode="decimal" className={cell} />
                  </div>
                </td>
                <td className="p-1">
                  <input aria-label="MRP" value={r.mrp} onChange={(e) => set(i, 'mrp', e.target.value)} inputMode="decimal" className={cell} />
                  <input aria-label={t('pharmaBuy.saleRate')} placeholder={t('purchaseGrid.sell')} value={r.saleRate ?? ''} onChange={(e) => set(i, 'saleRate', e.target.value)} inputMode="decimal" className={`${cell} mt-1`} />
                </td>
                <td className="p-1">
                  <select aria-label={t('pmonth.purchaseGst')} value={r.gst} onChange={(e) => set(i, 'gst', e.target.value)} className={cell}>
                    <option value="">—</option>{['0', '5', '12', '18', '28', '40'].map((g) => <option key={g} value={g}>{g}%</option>)}
                  </select>
                </td>
                <td className={`p-1 pt-2.5 text-right ${margin === null ? '' : margin < 10 ? 'font-semibold text-due' : 'text-brand-strong'}`}>{margin === null ? '' : `${margin}%`}</td>
                <td className="p-1 pt-2.5 text-right">{total ? formatRupees(Math.round(total * 100) / 100) : ''}</td>
                <td className="p-1 pt-1.5">{r.productId && <button type="button" onClick={() => onRemove(i)} aria-label={t('grid.remove')} className="h-7 w-6 rounded text-muted hover:bg-ground">×</button>}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
