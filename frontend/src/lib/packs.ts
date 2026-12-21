import type { Unit } from './types'

type Say = (key: string, options?: { count: number }) => string

/** What the whole packs of an item are called when the item doesn't say (a printed line knows only its unit): wire is in coils, soaps in cartons, grain in bags. */
export const packOf = (unit: string, purchaseUnit?: Unit | null): Unit =>
  purchaseUnit ?? (unit === 'metre' || unit === 'running_ft' ? 'coil' : ['kg', 'g', 'quintal', 'tonne', 'litre', 'ml', 'cft'].includes(unit) ? 'bag' : 'carton')

/** "2 coils", "1 carton"; a bag of grain keeps its own word (बोरी). */
export const inPacks = (count: number, unit: string, t: Say, purchaseUnit?: Unit | null): string => {
  const pack = packOf(unit, purchaseUnit)
  return pack === 'bag' ? t('bag.inBags', { count }) : `${count} ${t(`units.${pack}`, { count })}`
}
