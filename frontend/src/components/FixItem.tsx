import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api, withChangeReason } from '../lib/api'
import { confirmAsk } from '../lib/ask'
import { btn } from '../lib/buttonStyles'
import { addStockMovement } from '../lib/data'
import { itemProblems, qtyProblem, sellsAtLoss, typedValue } from '../lib/itemChecks'
import { itemName } from '../lib/itemName'
import { notify } from '../lib/notify'
import { useRemoveItem } from '../lib/removeItem'
import type { Product } from '../lib/types'
import { navigate } from '../router'
import { Button, Drawer, Field } from './ui'

const text = (n: number | null | undefined) => (n ? String(n) : '')

/**
 * An item put in wrong, set right in one place: the count on the shelf (not in a shop that keeps none), what it cost, its price and MRP, or off the
 * list altogether. The right count is typed; the app works out the difference and keeps it in the stock history.
 */
export function FixItem({ shopId, product, isOwner }: { shopId: string; product: Product; isOwner: boolean }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setOpen(true)} disabled={product.pending}
        className="flex min-h-14 w-full items-center gap-3 rounded-card border border-line bg-white px-4 py-2 text-left shadow-sm disabled:opacity-50">
        <span className="min-w-0 flex-1"><b className="block">{t('itemFix.title')}</b><span className="block text-sm text-muted">{t(product.isService || product.noShelf ? 'itemFix.hintService' : 'itemFix.hint')}</span></span>
        <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0 text-muted"><path d="M9 5l7 7-7 7" /></svg>
      </button>
      {open && <FixSheet shopId={shopId} product={product} isOwner={isOwner} onClose={() => setOpen(false)} />}
    </>
  )
}

/** The panel itself, also opened from a row of the items table. */
export function FixSheet({ shopId, product, isOwner, onClose }: { shopId: string; product: Product; isOwner: boolean; onClose: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const remove = useRemoveItem(shopId)
  const [form, setForm] = useState({ count: String(product.stock), cost: text(product.costPrice), price: text(product.sellingPrice), mrp: text(product.mrp) })
  const [busy, setBusy] = useState(false)
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value })
  const unit = t(`units.${product.unit}`, { count: 1 })
  const problems = isOwner ? itemProblems({ ...form, wholesale: text(product.wholesalePrice) }, product.sellingPrice > 0) : {}
  // A count below zero is already there after billing past the shelf: only a new one typed is checked.
  const counts = !product.isService && !product.noShelf
  const recount = counts && form.count.trim() !== String(product.stock)
  const countWrong = recount ? (form.count.trim() === '' ? 'number' as const : qtyProblem(form.count)) : null
  const priced = isOwner && ((typedValue(form.price) ?? 0) !== product.sellingPrice || typedValue(form.cost) !== (product.costPrice || null) || (typedValue(form.mrp) ?? 0) !== (product.mrp ?? 0))
  const wrong = !!countWrong || Object.keys(problems).length > 0
  const say = (key?: string | null) => (key ? t(`itemCheck.${key}`) : undefined)

  async function save() {
    if (busy || wrong) return
    if (priced && sellsAtLoss(form) && !(await confirmAsk(t('itemCheck.loss', { cost: typedValue(form.cost), price: typedValue(form.price) })))) return
    setBusy(true)
    try {
      if (priced) {
        await withChangeReason(t('itemFix.reason'), () => api(`/v1/products/${product.id}`, 'PUT', {
          name: product.name, unit: product.unit, category: product.category ?? null, reorderLevel: product.reorderLevel ?? null,
          sellingPrice: typedValue(form.price) ?? 0, costPrice: typedValue(form.cost), mrp: typedValue(form.mrp) ?? 0,
        }))
        await queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
      }
      const change = Math.round(((typedValue(form.count) ?? 0) - product.stock) * 1000) / 1000
      if (recount && change !== 0) await addStockMovement(shopId, product, 'adjustment', change, 'count_correction', null, null)
      notify.success(t('notice.itemSaved', { name: itemName(product) }))
      onClose()
    } catch (e) {
      notify.error(e)
    } finally {
      setBusy(false)
    }
  }

  return (
    <Drawer title={`${t('itemFix.title')} · ${itemName(product)}`} onClose={onClose}>
      <div className="flex flex-col gap-3">
        {counts && <Field label={`${t('itemFix.count')} (${unit})`} value={form.count} onChange={set('count')} onFocus={(e) => e.target.select()} inputMode="decimal" error={say(countWrong)} />}
        {isOwner && (
          <>
            <div className="grid grid-cols-2 items-start gap-2">
              <Field label={`${t('stock.buyingCostShort')} (₹) / ${unit}`} value={form.cost} onChange={set('cost')} inputMode="decimal" error={say(problems.cost)} />
              <Field label={`${t('stock.sellingPrice')} (₹) / ${unit}`} value={form.price} onChange={set('price')} inputMode="decimal" error={say(problems.price ?? problems.wholesale)} />
            </div>
            {!product.isService && <Field label={t('stock.mrp')} value={form.mrp} onChange={set('mrp')} inputMode="decimal" error={say(problems.mrp)} />}
          </>
        )}
        <Button className="h-14 w-full text-lg" disabled={busy || wrong || !(priced || recount)} onClick={() => void save()}>{t('save')}</Button>
        {isOwner && !window.location.hash.startsWith('#/p/') && <button type="button" onClick={() => navigate(`/p/${product.id}`)} className={`min-h-12 rounded-xl ${btn.outline}`}>{t('itemFix.allDetails')}</button>}
        <button type="button" disabled={busy} onClick={() => void remove(product).then((gone) => gone && onClose())} className={`min-h-12 ${btn.dangerOutline}`}>{t('stock.remove')}</button>
      </div>
    </Drawer>
  )
}
