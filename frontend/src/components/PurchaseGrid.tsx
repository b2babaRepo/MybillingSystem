import { useState, type ReactNode } from 'react'
import { GST_STATES } from '../lib/states'
import { useShopSettings } from '../lib/reports'
import { BillTotalsBox } from './BillTotalsBox'
import { ItemInfoPanel } from './ItemInfoPanel'
import { useTranslation } from 'react-i18next'
import { formatRupees } from '../lib/format'
import { packOf } from '../lib/packs'
import { partScheme } from '../lib/purchaseRow'
import type { Product } from '../lib/types'
import { ItemPicker } from './ItemPicker'

/** The purchase row fields this grid edits (the screen's own row has more). */
export interface PurchaseGridRow { productId: string; quantity: string; unitCost: string; batchNo: string; expiry: string; mrp: string; free: string; discount: string; disc2?: string; scheme?: string; saleRate?: string; rateB?: string; rateC?: string; barcode?: string; gst: string; per?: 'pack' }
type Key = 'quantity' | 'unitCost' | 'batchNo' | 'expiry' | 'mrp' | 'free' | 'discount' | 'disc2' | 'scheme' | 'saleRate' | 'rateB' | 'rateC' | 'barcode' | 'gst' | 'per'

interface Props<R extends PurchaseGridRow> {
  shopId: string
  /** The supplier's GSTIN: another state's means IGST. */
  supplierGstin?: string | null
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
  /** Medicines keep batch and expiry; other shops' bills have no such columns. */
  medical?: boolean
  /** An item bought in boxes can be typed by the box; the screen saves it in units (lib/purchaseRow inUnits). */
  byPack?: boolean
}

const cell = 'h-9 w-full rounded-md border border-line bg-white px-1.5 text-sm max-lg:h-11 max-lg:text-base'
/** On a phone each row is a card: the column names go over their boxes. */
const label = 'mb-0.5 block text-xs font-semibold text-muted lg:hidden'

/**
 * The medical purchase bill as one grid, a row per line: batch and expiry, quantity and free, PTR, two discounts, MRP,
 * GST, and the margin left on MRP after what the strip really cost (free goods make each one cheaper).
 */
export function PurchaseGrid<R extends PurchaseGridRow>({ shopId, supplierGstin, rows, products, choosable, nameOf, pickItem, set, lineTotal, notes, onRemove, medical = true, byPack = false }: Props<R>) {
  const { t } = useTranslation()
  const byId = new Map(products.map((p) => [p.id, p]))
  const [infoAt, setInfoAt] = useState<number | null>(null)
  const stateOf = (g?: string | null) => (g && g.length === 15 && GST_STATES[g.slice(0, 2)] ? g.slice(0, 2) : null)
  const shopState = stateOf(useShopSettings(shopId).data?.gstin)
  const supplierState = stateOf(supplierGstin)
  const interState = !!shopState && !!supplierState && shopState !== supplierState
  const current = rows[infoAt !== null && infoAt < rows.length ? infoAt : Math.max(0, rows.filter((r) => r.productId).length - 1)]
  const priced = rows.filter((r) => r.productId && Number(r.quantity) > 0 && r.unitCost !== '')
  const scheme = (i: number, r: R) => { const m = /^\s*(\d+)\s*\+\s*(\d+)\s*$/.exec(r.scheme ?? ''); const q = Number(r.quantity); if (m && Number(m[1]) > 0 && q > 0) set(i, 'free', String(Math.floor(q / Number(m[1])) * Number(m[2]))) }
  return (
    <div className="flex shrink-0 flex-col gap-2">
    <div className="overflow-x-auto rounded-xl bg-white p-2 max-lg:overflow-visible max-lg:bg-transparent max-lg:p-0">
      {/* Enter moves along the row like Marg's grid (the item box keeps Enter for picking). */}
      <table className={`w-full ${medical ? 'lg:min-w-[1000px]' : 'lg:min-w-[820px]'} table-fixed text-sm max-lg:block`} onKeyDown={(e) => {
        const el = e.target as HTMLElement
        if (e.key !== 'Enter' || e.ctrlKey || e.altKey || !(el instanceof HTMLInputElement || el instanceof HTMLSelectElement)) return
        const all = [...e.currentTarget.querySelectorAll<HTMLElement>('input, select')]
        const next = all[all.indexOf(el) + 1]
        // The item box: Enter picks the item there, then the quantity is next.
        if (el.closest('[data-item]')) { if (e.defaultPrevented) window.setTimeout(() => next?.focus()); return }
        if (next) { e.preventDefault(); next.focus() }
      }}>
        <thead className="max-lg:hidden"><tr className="text-left text-xs text-muted">
          <th className={`${medical ? 'w-[18%]' : 'w-[28%]'} p-1`}>{t('grid.item')}</th>{medical && <><th className="w-[9%] p-1">{t('grid.batch')}</th><th className="w-[10%] p-1">{t('grid.expiry')}</th></>}
          <th className="w-[8%] p-1">{t('grid.qty')}</th><th className="w-[8%] p-1">{t('purchaseGrid.free')}</th><th className="w-[7%] p-1">{t('purchaseClear.costTerm')}</th>
          <th className="w-[9%] p-1">{t('purchaseGrid.disc')}</th><th className="w-[8%] p-1">{t('purchaseGrid.mrpSell')}</th><th className="w-[9%] p-1">GST · B/C</th>
          <th className="w-[6%] p-1 text-right">{t('purchaseGrid.margin')}</th><th className="w-[8%] p-1 text-right">{t('grid.amount')}</th><th className="w-[2%]" />
        </tr></thead>
        <tbody className="max-lg:flex max-lg:flex-col max-lg:gap-2">
          {rows.map((r, i) => {
            const p = byId.get(r.productId)
            const size = byPack && p?.bagSize ? p.bagSize : 0
            const units = ((Number(r.quantity) || 0) + (Number(r.free) || 0)) * (size && r.per === 'pack' ? size : 1)
            const part = partScheme(r)
            const total = r.productId && Number(r.quantity) > 0 && r.unitCost !== '' ? lineTotal(r) : 0
            const each = units > 0 ? total / units : 0
            const sell = Number(r.saleRate) > 0 ? Number(r.saleRate) : Number(r.mrp)
            const margin = sell > 0 && each > 0 ? Math.round(((sell - each) / sell) * 1000) / 10 : null
            // The empty row waiting at the bottom is only its item box on a phone.
            const on = r.productId ? '' : 'max-lg:hidden'
            return (
              <tr key={i} className={`align-top max-lg:grid max-lg:grid-cols-12 max-lg:items-end max-lg:rounded-xl max-lg:bg-white max-lg:p-2 ${infoAt === i ? 'lg:bg-gray-50' : ''}`} onFocusCapture={() => setInfoAt(i)}>
                <td className="p-1 max-lg:order-first max-lg:col-span-12" data-item>
                  <ItemPicker products={choosable} text={nameOf(r)} placeholder={t('supplier2.itemSearch')} onText={(text) => pickItem(i, text)} onPick={(np) => pickItem(i, np.name)} />
                  {p?.salt && <p className="px-1 text-xs text-muted">{p.salt}</p>}
                  {/* An item with no barcode yet: scan the pack here and it scans at the counter from the next sale. */}
                  {p && !p.barcode && <input aria-label={t('buyCheck.barcode')} placeholder={t('buyCheck.barcode')} value={r.barcode ?? ''} onChange={(e) => set(i, 'barcode', e.target.value)} inputMode="numeric" className={`${cell} mt-1`} />}
                  <div className="text-xs">{notes(r)}</div>
                </td>
                {medical && <>
                  <td className={`p-1 max-lg:order-2 max-lg:col-span-6 ${on}`}><span aria-hidden className={label}>{t('grid.batch')}</span><input aria-label={t('batches.batchNo')} value={r.batchNo} onChange={(e) => set(i, 'batchNo', e.target.value)} className={cell} /></td>
                  <td className={`p-1 max-lg:order-2 max-lg:col-span-6 ${on}`}><span aria-hidden className={label}>{t('grid.expiry')}</span><input aria-label={t('batches.expiry')} type="month" value={r.expiry} onChange={(e) => set(i, 'expiry', e.target.value)} className={cell} /></td>
                </>}
                <td className={`p-1 max-lg:order-1 max-lg:col-span-6 ${on}`}><span aria-hidden className={label}>{t('grid.qty')}</span><input aria-label={t('suppliers.qty')} value={r.quantity} onChange={(e) => set(i, 'quantity', e.target.value)} onBlur={() => scheme(i, r)} inputMode="decimal" className={cell} />
                  {p && size > 0 && <>
                    <select aria-label={t('entryGrid.unit')} value={r.per ?? ''} onChange={(e) => {
                      set(i, 'per', e.target.value)
                      // The rate follows: ₹12 a strip is ₹120 a box of 10.
                      const rate = Number(r.unitCost)
                      if (rate > 0) set(i, 'unitCost', String(Math.round((e.target.value === 'pack' ? rate * size : rate / size) * 100) / 100))
                    }} className={`${cell} mt-1`}>
                      <option value="">{t(`units.${p.unit}`)}</option><option value="pack">{t(`units.${packOf(p.unit, p.purchaseUnit)}`, { count: 1 })} ({size})</option>
                    </select>
                    {r.per === 'pack' && units > 0 && <span className="block px-1 text-xs text-muted">= {units} {t(`units.${p.unit}`, { count: units })}</span>}
                  </>}</td>
                <td className={`p-1 max-lg:order-3 max-lg:col-span-4 max-lg:self-start ${on}`}>
                  <span aria-hidden className={label}>{t('purchaseGrid.free')}</span>
                  <input aria-label={t('batches.free')} value={r.free} onChange={(e) => set(i, 'free', e.target.value)} inputMode="decimal" className={cell} />
                  <input aria-label={t('pharmaBuy.scheme')} placeholder="10+1" value={r.scheme ?? ''} onChange={(e) => set(i, 'scheme', e.target.value)} onBlur={() => scheme(i, r)} className={`${cell} mt-1`} />
                </td>
                <td className={`p-1 max-lg:order-1 max-lg:col-span-6 ${on}`}><span aria-hidden className={label}>{t('purchaseClear.costTerm')}</span><input aria-label={t('suppliers.cost')} value={r.unitCost} onChange={(e) => set(i, 'unitCost', e.target.value)} inputMode="decimal" className={cell} /></td>
                <td className={`p-1 max-lg:order-3 max-lg:col-span-4 max-lg:self-start ${on}`}>
                  <span aria-hidden className={label}>{t('purchaseGrid.disc')}</span>
                  <div className="flex gap-1">
                    <input aria-label={t('returns.discount')} placeholder="%" value={r.discount} onChange={(e) => set(i, 'discount', e.target.value)} inputMode="decimal" className={cell} />
                    <input aria-label={t('pharmaBuy.disc2')} placeholder="%" value={r.disc2 ?? ''} onChange={(e) => set(i, 'disc2', e.target.value)} inputMode="decimal" className={cell} />
                  </div>
                  {part && <button type="button" title={t('pharmaBuy.partSchemeHint', { share: part.share })} onClick={() => set(i, 'disc2', part.disc2)} className="mt-1 min-h-9 w-full rounded-md border border-brand px-1 text-xs font-semibold text-brand-strong">{t('pharmaBuy.partScheme', { share: part.share })}</button>}
                </td>
                <td className={`p-1 max-lg:order-2 max-lg:col-span-12 max-lg:grid max-lg:grid-cols-2 max-lg:gap-x-2 ${on}`}>
                  <span aria-hidden className={label}>MRP</span><span aria-hidden className={label}>{t('purchaseGrid.sell')}</span>
                  <input aria-label="MRP" value={r.mrp} onChange={(e) => set(i, 'mrp', e.target.value)} inputMode="decimal" className={cell} />
                  <input aria-label={t('pharmaBuy.saleRate')} placeholder={p ? `${t('purchaseGrid.sell')} ${p.sellingPrice}` : t('purchaseGrid.sell')} title={p ? t('purchaseGrid.sellNow', { price: formatRupees(p.sellingPrice) }) : undefined} value={r.saleRate ?? ''} onChange={(e) => set(i, 'saleRate', e.target.value)} inputMode="decimal" className={`${cell} lg:mt-1`} />
                </td>
                <td className={`p-1 max-lg:order-3 max-lg:col-span-4 max-lg:self-start ${on}`}>
                  <span aria-hidden className={label}>GST · B/C</span>
                  <select aria-label={t('pmonth.purchaseGst')} value={r.gst} onChange={(e) => set(i, 'gst', e.target.value)} className={cell}>
                    <option value="">—</option>{['0', '5', '12', '18', '28', '40'].map((g) => <option key={g} value={g}>{g}%</option>)}
                  </select>
                  {/* Marg's Rate B and C for this batch (Rate A is "Sell at"). */}
                  <div className="mt-1 flex gap-1">
                    <input aria-label={t('rateLevel.b')} placeholder="B" value={r.rateB ?? ''} onChange={(e) => set(i, 'rateB', e.target.value)} inputMode="decimal" className={cell} />
                    <input aria-label={t('rateLevel.c')} placeholder="C" value={r.rateC ?? ''} onChange={(e) => set(i, 'rateC', e.target.value)} inputMode="decimal" className={cell} />
                  </div>
                </td>
                <td className={`p-1 pt-2.5 text-right max-lg:order-4 max-lg:col-span-5 max-lg:text-left ${on} ${margin === null ? '' : margin < 10 ? 'font-semibold text-due' : 'text-brand-strong'}`}>{margin === null ? '' : <><span className="lg:hidden">{t('purchaseGrid.margin')} </span>{margin}%</>}</td>
                <td className={`p-1 pt-2.5 text-right max-lg:order-4 max-lg:col-span-5 max-lg:text-lg max-lg:font-bold ${on}`}>{total ? formatRupees(Math.round(total * 100) / 100) : ''}</td>
                <td className={`p-1 pt-1.5 max-lg:order-4 max-lg:col-span-2 max-lg:text-right ${on}`}>{r.productId && <button type="button" onClick={() => onRemove(i)} aria-label={t('grid.remove')} className="h-7 w-6 rounded text-muted hover:bg-ground max-lg:h-11 max-lg:w-11 max-lg:text-xl max-lg:text-due">×</button>}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
    <div className="flex flex-col gap-2 lg:flex-row lg:items-stretch">
      <ItemInfoPanel shopId={shopId} product={current ? byId.get(current.productId) : undefined} batchNo={current?.batchNo} rate={Number(current?.saleRate) || null} className="flex-1 bg-white" />
      <BillTotalsBox interState={interState} className="bg-white"
        lines={priced.map((r) => {
          const gross = (Number(r.quantity) || 0) * (Number(r.unitCost) || 0)
          const total = lineTotal(r)
          const gst = Number(r.gst) || 0
          return { amount: total, gstRate: gst, includesGst: true, discount: Math.max(0, gross - total / (1 + gst / 100)) }
        })} />
    </div>
    </div>
  )
}
