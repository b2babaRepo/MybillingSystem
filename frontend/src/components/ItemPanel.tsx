import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatRupees } from '../lib/format'
import type { Product } from '../lib/types'
import { navigate } from '../router'

interface Move { id: string; kind: 'opening' | 'purchase' | 'sale' | 'adjustment'; quantity: number; note: string | null; occurredAt: string }

/** "2 carton 3 piece" when the item is bought in packs; null when it isn't, or for loose stock under one pack. */
export function packSplit(stock: number, packSize: number | null | undefined): { packs: number; loose: number } | null {
  if (!packSize || packSize <= 1 || stock < packSize) return null
  const packs = Math.floor(stock / packSize)
  return { packs, loose: Math.round((stock - packs * packSize) * 1000) / 1000 }
}

/**
 * One item at a glance, beside the list on a wide screen (the VedBill-style layout the owner asked for): the stock as
 * the biggest number with a word for its state, what it's worth, then price and tax, the last few stock moves, and the
 * item's details. Changing anything still happens on the item's own page.
 */
export function ItemPanel({ shopId, product, summary = false, onDelete }: { shopId: string; product: Product; summary?: boolean; onDelete?: () => void }) {
  const { t } = useTranslation()
  // The item page (summary) has its own full stock history, so it skips the recent moves.
  const moves = useQuery({ queryKey: [shopId, 'movements', product.id], queryFn: () => api<Move[]>(`/v1/products/${product.id}/movements`), staleTime: 30_000, enabled: !summary }).data ?? []
  const unit = (n: number) => t(`units.${product.unit}`, { count: n })
  const counted = !product.isService && !product.uncounted
  const state = !counted || (product.noShelf && product.stock <= 0 && !product.isLow) ? 'none' : product.noShelf ? (product.isLow ? 'low' : 'ok') : product.stock < 0 ? 'negative' : product.stock === 0 ? 'out' : product.isLow ? 'low' : 'ok'
  const tone = { ok: 'text-brand-strong border-brand-line', low: 'text-udhaar border-warn', out: 'text-due border-due', negative: 'text-due border-due', none: 'text-muted border-line' }[state]
  const value = counted && product.stock > 0 && product.costPrice ? product.stock * product.costPrice : null
  const split = packSplit(product.stock, product.bagSize ?? product.unitsPerPack)
  const daysLeft = (product.dailySales ?? 0) > 0 && product.stock > 0 ? Math.floor(product.stock / product.dailySales!) : null
  const reorder = (product.reorderLevel ?? 0) > 0 ? product.reorderLevel! : null
  const fill = reorder && product.stock > 0 ? Math.min(100, Math.round((product.stock / (reorder * 4)) * 100)) : 0
  const margin = product.costPrice && product.sellingPrice > 0 ? Math.round(((product.sellingPrice - product.costPrice) / product.sellingPrice) * 1000) / 10 : null
  const field = (label: string, v: string | null | undefined, strong = false) => (
    <div><p className="text-xs font-semibold text-muted">{label}</p><p className={`mt-0.5 ${strong ? 'text-lg font-bold' : 'font-semibold'}`}>{v || '—'}</p></div>
  )

  return (
    <div className={`flex flex-col gap-3 ${summary ? '' : 'p-4'}`}>
      {!summary && <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <h2 className="text-xl font-extrabold">{product.name}</h2>
          <p className="font-mono text-sm text-muted">{product.barcode ?? t('itemPanel.noBarcode')}</p>
        </div>
        <button onClick={() => navigate(`/p/${product.id}`)} className="min-h-11 rounded-xl border border-line bg-white px-4 font-semibold">{t('itemPanel.adjust')}</button>
        <button onClick={() => navigate(`/p/${product.id}`)} className="min-h-11 rounded-xl border border-line bg-white px-4 font-semibold">{t('itemPanel.edit')}</button>
        {onDelete && <button type="button" disabled={product.pending} onClick={onDelete} className="min-h-11 rounded-xl border border-due bg-white px-4 font-semibold text-due hover:bg-due-soft disabled:opacity-50">{t('itemFix.rowDelete')}</button>}
      </div>}

      <div className="grid gap-3 xl:grid-cols-2 2xl:grid-cols-3">
        <section className={`rounded-card border-2 bg-white p-4 2xl:col-span-1 ${tone}`}>
          <p className="text-sm font-semibold text-muted">{t('itemPanel.stockNow')}</p>
          {counted ? (
            <>
              <p className="mt-1 text-5xl leading-none font-extrabold">{product.stock} <span className="text-lg font-semibold text-muted">{unit(product.stock)}</span></p>
              {split && <p className="mt-1 font-semibold text-ink">= {split.packs} {product.purchaseUnit ? t(`units.${product.purchaseUnit}`, { count: split.packs }) : t('itemPanel.packs')}{split.loose > 0 ? ` + ${split.loose} ${unit(split.loose)}` : ''}</p>}
              {state !== 'none' && <p className="mt-1 text-sm font-bold">{t(`itemPanel.state.${state}`)}</p>}
              {reorder && <div className="mt-3 h-2 rounded-full bg-[#edf2f1]" aria-hidden><div className={`h-2 rounded-full ${state === 'ok' ? 'bg-brand' : state === 'low' ? 'bg-warn' : 'bg-due'}`} style={{ width: `${fill}%` }} /></div>}
              <p className="mt-1 text-sm text-muted">{[reorder && t('itemPanel.reorderAt', { n: reorder, unit: unit(reorder) }), daysLeft != null && t('itemPanel.daysLeft', { count: daysLeft })].filter(Boolean).join(' · ')}</p>
            </>
          ) : <p className="mt-1 text-lg font-semibold">{product.isService ? t('itemPanel.service') : t('itemPanel.notCounted')}</p>}
          <div className="mt-3 grid grid-cols-2 gap-3 border-t border-line pt-3 text-ink">
            {field(t('itemPanel.value'), value != null ? formatRupees(Math.round(value)) : null, true)}
            {field(t('itemPanel.rack'), product.rack ?? t('itemPanel.notSet'))}
          </div>
        </section>

        <section className="rounded-card bg-white p-4 shadow-sm">
          <p className="text-sm font-semibold text-muted">{t('itemPanel.priceTax')}</p>
          <div className="mt-2 grid grid-cols-2 gap-3">
            <div><p className="text-xs font-semibold text-muted">{t('itemPanel.sale')}</p><p className="mt-0.5 text-lg font-bold text-brand-strong">{formatRupees(product.sellingPrice)}</p></div>
            {field(t('itemPanel.mrp'), product.mrp ? formatRupees(product.mrp) : null)}
            {field(t('itemPanel.cost'), product.costPrice ? formatRupees(product.costPrice) : null)}
            {field(t('itemPanel.gst'), product.gstRate != null ? `${product.gstRate}%` : null)}
          </div>
          {margin != null && <p className={`mt-3 text-sm font-semibold ${margin < 0 ? 'text-due' : margin < 5 ? 'text-warn' : 'text-muted'}`}>{t('itemPanel.margin', { percent: margin })}</p>}
        </section>

      {!summary && <section className="rounded-card bg-white p-4 shadow-sm xl:col-span-2 2xl:col-span-1 2xl:row-span-2">
        <div className="flex items-center justify-between"><p className="text-sm font-semibold text-muted">{t('itemPanel.moves')}</p>
          <button onClick={() => navigate(`/p/${product.id}`)} className="min-h-9 text-sm font-semibold text-brand underline">{t('itemPanel.allMoves')}</button></div>
        {moves.length === 0 ? <p className="mt-2 text-sm text-muted">{t('itemPanel.noMoves')}</p> : (
          <ul className="mt-2 divide-y divide-[#edf2f1]">
            {moves.slice(0, 5).map((m) => (
              <li key={m.id} className="flex items-center gap-3 py-2 text-sm">
                <span className="w-16 shrink-0 text-muted">{new Date(m.occurredAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</span>
                <span className="flex-1">{t(`itemPanel.kind.${m.kind}`)}{m.note ? ` · ${m.note}` : ''}</span>
                <b className={m.quantity < 0 ? 'text-due' : 'text-brand-strong'}>{m.quantity > 0 ? '+' : ''}{m.quantity}</b>
              </li>
            ))}
          </ul>
        )}
      </section>}

      <section className="grid grid-cols-3 gap-3 rounded-card bg-white p-4 shadow-sm xl:col-span-2">
        {field(t('itemPanel.category'), product.category)}
        {field('HSN', product.hsnCode)}
        {field(t('itemPanel.unit'), unit(1))}
      </section>
      </div>
    </div>
  )
}
