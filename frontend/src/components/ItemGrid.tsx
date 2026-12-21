import { useQuery } from '@tanstack/react-query'
import { formatStripQty, lineAmount } from '../lib/stripQty'
import { useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatRupees } from '../lib/format'
import { BillTotalsBox } from './BillTotalsBox'
import { ItemInfoPanel } from './ItemInfoPanel'
import { blankLine, lineQty, type GridBatch, type GridLine } from '../lib/gridLine'
import type { Product } from '../lib/types'

const cell = 'h-10 w-full rounded-lg border border-line bg-white px-2 text-sm'
const mmyy = (iso: string) => `${iso.slice(5, 7)}/${iso.slice(2, 4)}`

interface Props {
  shopId: string
  products: Product[]
  lines: GridLine[]
  onChange: (lines: GridLine[]) => void
  /** 'none': the shop keeps no batches. 'stock': pick one of the item's batches on hand. 'free': pick one, or type a batch number and expiry. */
  batchMode: 'stock' | 'free' | 'none'
  /** The rate column's heading; leave out for no rate or amount. */
  rateLabel?: string
  /** The rate a new row starts at, and the one a picked batch brings. */
  startRate?: (p: Product, b?: GridBatch) => number | null
  /** Extra columns at the end of each row (reason, bill, …). */
  extra?: { header: string; render: (l: GridLine, i: number) => ReactNode }[]
  /** Show goods value and GST under the grid; rates include GST unless beforeGst (a purchase return at cost). */
  totals?: { interState: boolean; beforeGst?: boolean }
}

/** The item grid every bill tab shares: item by name, salt or barcode; batch from a list that puts the batch expiring first at the top; quantity in strips and loose. */
export function ItemGrid({ shopId, products, lines, onChange, batchMode, rateLabel, startRate, extra = [], totals }: Props) {
  const [infoAt, setInfoAt] = useState<number | null>(null)
  // After a batch, on to its quantity, as in Marg.
  const qtyBox = (i: number) => document.querySelectorAll<HTMLInputElement>(`input[aria-label="${t('grid.qty')}"]`)[i]
  const { t } = useTranslation()
  const byId = new Map(products.map((p) => [p.id, p]))
  const [batchFor, setBatchFor] = useState<number | null>(null)
  const set = (i: number, patch: Partial<GridLine>) => {
    const next = lines.map((l, j) => (j === i ? { ...l, ...patch } : l))
    onChange(next[next.length - 1].productId ? [...next, blankLine()] : next)
  }
  const remove = (i: number) => { const next = lines.filter((_, j) => j !== i); onChange(next.length ? next : [blankLine()]) }

  return (
    <div className="overflow-x-auto lg:overflow-visible">
      <table className={`w-full text-sm ${batchMode === 'none' ? 'min-w-[330px]' : 'min-w-[680px]'}`}>
        <thead><tr className="text-left text-xs text-muted">
          <th className={`p-1 ${batchMode === 'none' ? 'w-[45%]' : 'w-[30%]'}`}>{t('grid.item')}</th>{batchMode !== 'none' && <th className="w-[28%] p-1">{t('grid.batch')}</th>}<th className="p-1">{t('grid.qty')}</th>
          {rateLabel && <><th className="p-1">{rateLabel}</th><th className="p-1 text-right">{t('grid.amount')}</th></>}
          {extra.map((c) => <th key={c.header} className="p-1">{c.header}</th>)}
          <th className="w-8" />
        </tr></thead>
        <tbody>
          {lines.map((l, i) => {
            const p = byId.get(l.productId)
            const q = lineQty(l, p)
            return (
              <tr key={i} className={`align-top ${infoAt === i ? 'bg-gray-50' : ''}`} onFocusCapture={() => setInfoAt(i)}>
                <td className="p-1">
                  <ItemSearch products={products} product={p} autoFocus={i === lines.length - 1 && i > 0 && batchFor === null}
                    onPick={(np) => { set(i, { productId: np.id, batchId: '', batchNo: '', expiry: '', quantity: l.quantity || '1', rate: String(startRate?.(np) ?? '') }); if (np.unitsPerPack || np.salt) setBatchFor(i) }} />
                  {p?.salt && <p className="px-1 text-xs text-muted">{p.salt}{p.unitsPerPack ? ` · ${t('grid.perStrip', { n: p.unitsPerPack })}` : ''}</p>}
                </td>
                {batchMode !== 'none' && <td className="relative p-1">
                  {batchMode === 'free' ? (
                    <div className="flex gap-1">
                      <input aria-label={t('grid.batch')} value={l.batchNo} onFocus={() => p && setBatchFor(i)} onChange={(e) => set(i, { batchNo: e.target.value, batchId: '' })} className={`${cell} min-w-20`} />
                      <input aria-label={t('grid.expiry')} type="month" value={l.expiry} onChange={(e) => set(i, { expiry: e.target.value })} className={`${cell} w-32`} />
                    </div>
                  ) : (
                    <button type="button" disabled={!p} onClick={() => setBatchFor(batchFor === i ? null : i)} onKeyDown={(e) => { if (e.key === 'F7') { e.preventDefault(); setBatchFor(i) } }}
                      className={`${cell} text-left ${l.batchId ? '' : 'text-muted'}`}>
                      {l.batchId ? `${l.batchNo} · ${mmyy(l.expiry)}` : t('grid.pickBatch')}
                    </button>
                  )}
                  {batchFor === i && p && (
                    <BatchList shopId={shopId} productId={p.id} perPack={p.unitsPerPack} onClose={() => setBatchFor(null)}
                      onPick={(b) => { set(i, { batchId: b.id, batchNo: b.batchNo, expiry: b.expiry.slice(0, 7), rate: String(startRate?.(p, b) ?? l.rate) }); setBatchFor(null); setTimeout(() => qtyBox(i)?.select(), 0) }} />
                  )}
                </td>}
                <td className="p-1">
                  <input aria-label={t('grid.qty')} inputMode="decimal" value={l.quantity} placeholder={p?.unitsPerPack ? '2+4' : ''} onChange={(e) => set(i, { quantity: e.target.value })}
                    className={`${cell} ${l.quantity && q === null ? 'border-red-500' : ''}`} />
                  {p?.unitsPerPack && q !== null && l.quantity.includes('+') && <p className="px-1 text-xs text-muted">= {q} {t('grid.strips')}</p>}
                </td>
                {rateLabel && <>
                  <td className="p-1"><input aria-label={rateLabel} inputMode="decimal" value={l.rate} onChange={(e) => set(i, { rate: e.target.value })} className={cell} /></td>
                  <td className="p-1 pt-3 text-right">{p && q ? formatRupees(lineAmount(q, Number(l.rate || 0), p.unit)) : ''}</td>
                </>}
                {extra.map((c) => <td key={c.header} className="p-1">{c.render(l, i)}</td>)}
                <td className="p-1 pt-2">{l.productId && <button type="button" onClick={() => remove(i)} aria-label={t('grid.remove')} className="h-8 w-8 rounded-lg text-muted hover:bg-ground">×</button>}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {lines.some((l) => l.productId) && (() => {
        const line = lines[infoAt !== null && infoAt < lines.length && lines[infoAt].productId ? infoAt : lines.filter((l) => l.productId).length - 1] ?? lines[0]
        const priced = lines.filter((l) => l.productId && Number(l.rate) > 0)
        return (
          <div className="mt-2 flex flex-col gap-2 lg:flex-row lg:items-stretch">
            <ItemInfoPanel shopId={shopId} product={byId.get(line.productId)} batchId={line.batchId || null} batchNo={line.batchNo} rate={rateLabel ? Number(line.rate) || null : null} className="flex-1" />
            {totals && <BillTotalsBox interState={totals.interState}
              lines={priced.map((l) => ({ amount: lineAmount(lineQty(l, byId.get(l.productId)) ?? 0, Number(l.rate), byId.get(l.productId)?.unit), gstRate: byId.get(l.productId)?.gstRate, includesGst: !totals.beforeGst }))} />}
          </div>
        )
      })()}
    </div>
  )
}

function ItemSearch({ products, product, onPick, autoFocus }: { products: Product[]; product?: Product; onPick: (p: Product) => void; autoFocus?: boolean }) {
  const { t } = useTranslation()
  const [text, setText] = useState<string | null>(null)
  const [at, setAt] = useState(0)
  const q = (text ?? '').trim().toLowerCase()
  const hits = !q ? [] : products.filter((p) => p.name.toLowerCase().includes(q) || p.salt?.toLowerCase().includes(q) || p.barcode === q).slice(0, 8)
  const pick = (p: Product) => { onPick(p); setText(null); setAt(0) }
  return (
    <div className="relative">
      <input aria-label={t('grid.item')} autoFocus={autoFocus} autoComplete="off" placeholder={t(products.some((p) => p.salt) ? 'grid.find' : 'tradeWords.find')} value={text ?? product?.name ?? ''}
        onFocus={() => setText('')} onBlur={() => setTimeout(() => setText(null), 150)} onChange={(e) => { setText(e.target.value); setAt(0) }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') { e.preventDefault(); setAt((a) => Math.min(a + 1, hits.length - 1)) }
          else if (e.key === 'ArrowUp') { e.preventDefault(); setAt((a) => Math.max(a - 1, 0)) }
          else if (e.key === 'Enter' && hits[at]) { e.preventDefault(); pick(hits[at]) }
          else if (e.key === 'Escape') setText(null)
        }}
        className={cell} />
      {hits.length > 0 && (
        <ul role="listbox" className="absolute z-30 mt-1 w-full rounded-lg bg-white shadow-lg ring-1 ring-gray-200">
          {hits.map((p, i) => (
            <li key={p.id} role="option" aria-selected={i === at}>
              <button type="button" onMouseDown={(e) => { e.preventDefault(); pick(p) }} className={`w-full px-3 py-1.5 text-left hover:bg-gray-50 ${i === at ? 'bg-gray-50' : ''}`}>
                {p.name}{p.salt && <span className="block text-xs text-muted">{p.salt}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function BatchList({ shopId, productId, perPack, onPick, onClose }: { shopId: string; productId: string; perPack?: number | null; onPick: (b: GridBatch) => void; onClose: () => void }) {
  const { t } = useTranslation()
  const batches = useQuery({ queryKey: [shopId, 'batches', productId], queryFn: () => api<GridBatch[]>(`/v1/products/${productId}/batches`) })
  const list = [...(batches.data ?? [])].sort((a, b) => a.expiry.localeCompare(b.expiry))
  return (
    <div role="listbox" aria-label={t('grid.batches')} className="absolute z-30 mt-1 w-72 rounded-lg bg-white text-sm shadow-lg ring-1 ring-gray-200"
      onKeyDown={(e) => { if (e.key === 'Escape') onClose() }}>
      <p className="border-b border-line px-3 py-1.5 text-xs text-muted">{t('grid.expiringFirst')}</p>
      {batches.isLoading && <p className="px-3 py-2 text-muted">…</p>}
      {!batches.isLoading && list.length === 0 && <p className="px-3 py-2 text-muted">{t('grid.noBatches')}</p>}
      {list.map((b, i) => (
        <button key={b.id} type="button" role="option" aria-selected={i === 0} autoFocus={i === 0} onClick={() => onPick(b)}
          className={`flex w-full justify-between px-3 py-1.5 text-left hover:bg-gray-50 focus:bg-gray-100 ${b.expired ? 'text-red-700' : ''}`}>
          <span>{b.batchNo} · {mmyy(b.expiry)}{b.expired ? ` · ${t('grid.expired')}` : ''}</span><span className="text-xs text-muted">{t('grid.inHand', { n: formatStripQty(b.quantity, perPack) })}</span>
        </button>
      ))}
      <button type="button" onClick={onClose} className="w-full border-t border-line px-3 py-1.5 text-left text-xs text-muted">{t('grid.close')}</button>
    </div>
  )
}
