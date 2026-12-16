import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { addStockMovement } from '../lib/data'

/**
 * Fix an item's stock from the bill, without leaving it: type how many are on the shelf now (before this sale) and the
 * difference is saved as a count correction. Works offline; the bill sees the new stock at once.
 */
export function ShelfCountFix({ shopId, product }: { shopId: string; product: { id: string; name: string; stock: number } }) {
  const { t } = useTranslation()
  const [count, setCount] = useState('')
  const [busy, setBusy] = useState(false)
  const n = Number(count)
  const ok = count.trim() !== '' && Number.isFinite(n) && n >= 0 && n <= 1_000_000 && n !== product.stock
  return (
    <form
      className="flex flex-wrap items-center gap-2"
      onSubmit={async (e) => {
        e.preventDefault()
        if (!ok || busy) return
        setBusy(true)
        try {
          await addStockMovement(shopId, product, 'adjustment', Math.round((n - product.stock) * 1000) / 1000, 'count_correction', null, t('stockBlock.note'))
          setCount('')
        } finally {
          setBusy(false)
        }
      }}
    >
      <input
        aria-label={t('stockBlock.onShelf', { name: product.name })}
        placeholder={t('stockBlock.onShelfShort')}
        inputMode="decimal"
        value={count}
        onChange={(e) => setCount(e.target.value)}
        className="h-9 w-28 rounded-lg border border-line bg-white px-2 text-sm"
      />
      <button type="submit" disabled={!ok || busy} className="h-9 rounded-lg bg-brand px-3 text-xs font-bold text-white disabled:opacity-40">{t('stockBlock.save')}</button>
    </form>
  )
}
