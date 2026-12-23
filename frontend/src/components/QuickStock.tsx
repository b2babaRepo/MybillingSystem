import { itemProblems, qtyProblem } from '../lib/itemChecks'
import { useState, type FormEvent } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { addStockMovement } from '../lib/data'
import { itemName } from '../lib/itemName'
import { notify } from '../lib/notify'
import { typedNumber } from '../lib/typedNumber'
import type { Product } from '../lib/types'
import { navigate } from '../router'
import { Button, Field, Sheet } from './ui'

const r3 = (n: number) => Math.round(n * 1000) / 1000

/**
 * The daily stock work from the list itself: what came in, or the right count when the shelf and the app differ (the
 * app works out the difference, nobody subtracts), and the price beside it. Stock saves offline too.
 */
export function QuickStock({ shopId, product, isOwner, onClose }: { shopId: string; product: Product; isOwner: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [mode, setMode] = useState<'in' | 'count'>(product.stock < 0 && !product.noShelf ? 'count' : 'in')
  const [qty, setQty] = useState('')
  const was = product.sellingPrice > 0 ? String(product.sellingPrice) : ''
  const [price, setPrice] = useState(was)
  const [busy, setBusy] = useState(false)
  const unit = (n: number) => t(`units.${product.unit}`, { count: n })
  const n = Number(qty)
  const wrongQty = qtyProblem(qty)
  const typed = qty !== '' && !wrongQty
  const after = !typed ? null : mode === 'in' ? r3(product.stock + n) : n
  const moves = after !== null && after !== product.stock
  const canPrice = isOwner && !product.pending
  // The MRP is checked too: a price above it could not be billed.
  const priceWrong = canPrice && price !== was ? itemProblems({ price, mrp: product.mrp ? String(product.mrp) : '' }, product.sellingPrice > 0) : {}
  const wrongPrice = priceWrong.price ?? (priceWrong.mrp && 'aboveMrp')
  const newPrice = canPrice && price !== was && !wrongPrice && Number(price) > 0 ? Math.round(Number(price) * 100) / 100 : null

  async function save(e: FormEvent) {
    e.preventDefault()
    if (busy || wrongQty || wrongPrice || !(moves || newPrice)) return
    setBusy(true)
    try {
      if (newPrice) {
        await api('/v1/products/rates', 'PUT', { rates: [{ productId: product.id, sellingPrice: newPrice }] })
        await queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
      }
      if (moves) {
        await addStockMovement(shopId, product, mode === 'in' ? 'purchase' : 'adjustment', mode === 'in' ? n : r3(n - product.stock), mode === 'in' ? null : 'count_correction', null, null)
      }
      notify.success(moves ? t('quickStock.saved', { name: itemName(product), stock: `${after} ${unit(after!)}` }) : t('notice.itemSaved', { name: itemName(product) }))
      onClose()
    } catch (err) {
      notify.error(err)
      setBusy(false)
    }
  }

  return (
    <Sheet title={itemName(product)} onClose={onClose}>
      <form onSubmit={save} className="flex flex-col gap-3">
        {product.stock < 0 && !product.noShelf
          ? <p className="-mt-2 rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn">⚠ {t('quickStock.below', { over: `${-product.stock} ${unit(-product.stock)}` })}</p>
          : <p className="-mt-3 text-muted">{t('quickStock.now')} <b className="text-ink">{product.stock} {unit(product.stock)}</b></p>}
        <div role="group" className="flex gap-1 rounded-[14px] bg-line p-1">
          {(['in', 'count'] as const).map((m) => (
            <button key={m} type="button" aria-pressed={mode === m} onClick={() => { setMode(m); setQty('') }} className={`min-h-12 flex-1 rounded-[11px] px-2 font-bold ${mode === m ? 'bg-white text-brand shadow-sm' : 'text-muted'}`}>{t(`quickStock.${m}`)}</button>
          ))}
        </div>
        <Field key={mode} autoFocus label={`${t(mode === 'in' ? 'quickStock.howMany' : 'quickStock.howManyNow')} (${unit(1)})`} value={qty} onChange={(e) => setQty(typedNumber(e.target.value))} inputMode="decimal" error={wrongQty ? t(`itemCheck.${wrongQty}`) : undefined} />
        {after !== null && (
          <p role="status" className="rounded-xl bg-brand-soft px-3 py-2 text-lg font-bold text-brand-deep tabular-nums">
            {mode === 'in' ? `${product.stock} + ${n} = ${after} ${unit(after)}` : t('quickStock.change', { from: product.stock, to: `${after} ${unit(after)}` })}
          </p>
        )}
        {canPrice && <Field label={`${t('stock.sellingPrice')} (₹) / ${unit(1)}`} value={price} onChange={(e) => setPrice(typedNumber(e.target.value))} inputMode="decimal" error={wrongPrice ? t(`itemCheck.${wrongPrice}`, { mrp: product.mrp }) : undefined} />}
        <Button type="submit" disabled={busy || !!wrongQty || !!wrongPrice || !(moves || newPrice)} className="h-14 w-full text-lg">{t('save')}</Button>
        <button type="button" onClick={() => navigate(`/p/${product.id}`)} className="min-h-11 text-sm font-semibold text-brand">{t('quickStock.more')} ›</button>
      </form>
    </Sheet>
  )
}
