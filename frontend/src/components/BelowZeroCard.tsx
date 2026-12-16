import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { Product } from '../lib/types'
import { ShelfCountFix } from './ShelfCountFix'

/**
 * Items whose stock went below zero (sold before the purchase was entered, or before the counter stopped such sales):
 * each one's shelf count can be typed in here, so the stock is right again. Hidden when there are none.
 */
export function BelowZeroCard({ shopId, products }: { shopId: string; products: Product[] }) {
  const { t } = useTranslation()
  const [open, setOpen] = useState(false)
  const below = products.filter((p) => !p.isService && !p.uncounted && p.stock < 0).sort((a, b) => a.stock - b.stock)
  if (below.length === 0) return null
  return (
    <section className="rounded-card border border-due/30 bg-due/5 p-3">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full items-center justify-between gap-2 text-left">
        <span className="font-bold text-due">⚠ {t('belowZero.title', { count: below.length })}</span>
        <span className="text-sm font-semibold text-brand">{open ? t('belowZero.hide') : t('belowZero.fix')}</span>
      </button>
      {open && (
        <>
          <p className="mt-1 text-xs text-muted">{t('belowZero.hint')}</p>
          <ul className="mt-2 divide-y divide-line rounded-xl bg-white text-sm">
            {below.map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                <span className="min-w-0"><b>{p.name}</b> <span className="text-due">{t('belowZero.shows', { stock: p.stock })}</span></span>
                <ShelfCountFix shopId={shopId} product={p} />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
