import type { ShopType } from './reports'

/** Farm equipment and hygiene (Diversey) shops bill what they order in: they are not asked what is on the shelf. */
export const countsShelf = (type?: ShopType) => type !== 'agri_equipment' && type !== 'hygiene'
/** Whether a bill is stopped at an item's stock (the server decides the same way). */
export const stopsAtStock = (s?: { type?: ShopType; blockBelowStock?: boolean }) => s?.blockBelowStock !== false && countsShelf(s?.type)
