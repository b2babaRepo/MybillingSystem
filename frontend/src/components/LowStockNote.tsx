import { useTranslation } from 'react-i18next'
import { shortQty } from '../lib/loose'
import type { Unit } from '../lib/types'

/** What "Warn when stock is at" will do, in the item's own unit: "5" means 5 kg of sugar but 5 pieces of soap. */
export function LowStockNote({ unit, level, stock }: { unit: Unit; level: string; stock: number | null }) {
  const { t } = useTranslation()
  const qty = (n: number) => { const s = shortQty(n, unit); return `${s.n} ${t(`units.${s.unit}`, { count: s.n })}` }
  const at = Number(level)
  if (!(at > 0)) return <p className="text-sm text-muted">{t('stripSale.warnNone')}</p>
  // Grams typed for a kg item, or simply more than the shelf holds: it would show as low from the first day.
  return stock !== null && stock > 0 && stock <= at
    ? <p role="status" className="rounded-xl bg-warn-soft px-3 py-2 text-sm text-warn">⚠ {t('stripSale.warnNow', { level: qty(at), stock: qty(stock) })}</p>
    : <p className="text-sm text-muted">{t('stripSale.warnAt', { qty: qty(at) })}</p>
}
