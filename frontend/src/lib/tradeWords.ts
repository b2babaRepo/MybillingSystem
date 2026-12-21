import type { ShopType } from './reports'

/**
 * What the examples on a form talk about, by the shop's main trade: S, M, L to a clothes shop, never "1 kg, 5 kg".
 * A trade without its own examples gets plain ones that suit any shop.
 */
const EXAMPLES: Partial<Record<ShopType, 'clothes' | 'grocery' | 'building' | 'paint'>> = {
  clothes: 'clothes', kirana: 'grocery', sweets: 'grocery', dairy: 'grocery', paint: 'paint',
  hardware: 'building', building_materials: 'building', electrical: 'building', woodwork: 'building', sales_service: 'building', agri_equipment: 'building',
}
type Example = 'first' | 'second' | 'brand' | 'about'
/** The text key of an example for this shop: t(eg(trades, 'first')). */
export const eg = (trades: readonly ShopType[], what: Example) => `tradeWords.${EXAMPLES[trades[0]] ?? 'any'}.${what}`

/** Goods kept by batch and expiry: a return asks for them. Clothes alone have neither. */
export const keepsBatches = (trades: readonly ShopType[]) => trades.some((x) => x !== 'clothes')

/** Goods bought in bags or packs and sold by weight or measure: the item form asks what one holds. */
export const sellsPacks = (trades: readonly ShopType[]) => trades.some((x) => x !== 'clothes')

/** Open Food Facts has packs of food, nothing else. */
export const sellsPackedFood = (trades: readonly ShopType[]) => trades.some((x) => x === 'kirana' || x === 'sweets' || x === 'dairy' || x === 'other')
