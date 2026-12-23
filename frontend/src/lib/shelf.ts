import type { ShopType } from './reports'
import type { Product } from './types'

/** Farm equipment and hygiene (Diversey) shops bill what they order in: they are not asked what is on the shelf. */
export const countsShelf = (type?: ShopType) => type !== 'agri_equipment' && type !== 'hygiene'
/** Whether a bill is stopped at an item's stock (the server decides the same way). */
export const stopsAtStock = (s?: { type?: ShopType; blockBelowStock?: boolean }) => s?.blockBelowStock !== false && countsShelf(s?.type)

/** Counted, and nothing left. A shop that bills what it orders in is never told so. */
export const isOut = (p: Product) => !p.isService && !p.uncounted && !p.noShelf && p.stock <= 0

/** The items of a shop that keeps no shelf count: no item is out, and only a level the shop set itself makes one low. */
export const withoutShelf = (products: Product[]): Product[] =>
  products.map((p) => ({ ...p, noShelf: true, isLow: !p.isService && !p.uncounted && p.reorderLevel != null && p.stock <= p.reorderLevel }))

/** Whether the shop gets back the GST it pays when it buys (the server decides the same way): if not, it is part of the cost. */
export const claimsGst = (s?: { gstin?: string | null; gstComposition?: boolean }) => !!s?.gstin && !s.gstComposition
