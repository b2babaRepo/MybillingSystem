/** The most the server keeps: ₹1 crore for a price, one lakh for a quantity. */
export const MAX_AMOUNT = 10_000_000
export const MAX_QTY = 100_000

/** What is wrong with a typed value, as an `itemCheck.*` text key; null when it is fine (an empty box is). */
export type Problem = 'minus' | 'number' | 'paise' | 'grams' | 'big' | 'bigQty' | 'price' | 'mrpBelow' | 'wholesale'

const plain = (text: string) => text.trim().replace(/[₹,\s]/g, '')

function numberProblem(text: string, decimals: number): Problem | null {
  const s = plain(text)
  if (s === '') return null
  if (/^-/.test(s)) return 'minus'
  if (!/^(\d+\.?\d*|\.\d+)$/.test(s)) return 'number'
  return (s.split('.')[1] ?? '').replace(/0+$/, '').length > decimals ? (decimals === 2 ? 'paise' : 'grams') : null
}

/** A price, cost or MRP: rupees with at most two decimals. */
export const moneyProblem = (text: string): Problem | null => numberProblem(text, 2) ?? (Number(plain(text)) > MAX_AMOUNT ? 'big' : null)

/** A stock count: at most three decimals (grams of a kilo). */
export const qtyProblem = (text: string): Problem | null => numberProblem(text, 3) ?? (Number(plain(text)) > MAX_QTY ? 'bigQty' : null)

/** The number typed, once it has no problem: null for an empty box. */
export const typedValue = (text: string): number | null => (plain(text) === '' ? null : Number(plain(text)))

export interface ItemValues { price: string; cost?: string; mrp?: string; reorder?: string; maxStock?: string; wholesale?: string }

/**
 * Everything wrong on an item, by box. `hadPrice`: an item set up without a price may stay so, but a price once there
 * is changed, not emptied. The MRP against the price is said on the MRP box: either one may be the slip.
 */
export function itemProblems(v: ItemValues, hadPrice: boolean): Partial<Record<keyof ItemValues, Problem>> {
  const found: Partial<Record<keyof ItemValues, Problem>> = {}
  const price = typedValue(v.price) ?? 0
  const put = (key: keyof ItemValues, p: Problem | null) => { if (p) found[key] = p }
  put('price', moneyProblem(v.price) ?? (hadPrice && price === 0 ? 'price' : null))
  put('cost', moneyProblem(v.cost ?? ''))
  put('mrp', moneyProblem(v.mrp ?? ''))
  put('wholesale', moneyProblem(v.wholesale ?? ''))
  put('reorder', qtyProblem(v.reorder ?? ''))
  put('maxStock', qtyProblem(v.maxStock ?? ''))
  if (!found.price && !found.mrp && (typedValue(v.mrp ?? '') ?? 0) > 0 && typedValue(v.mrp!)! < price) found.mrp = 'mrpBelow'
  if (!found.price && !found.wholesale && (typedValue(v.wholesale ?? '') ?? 0) > 0 && typedValue(v.wholesale!)! >= price) found.wholesale = 'wholesale'
  return found
}

/** Costs more than it sells for: usually a slip, sometimes meant, so it is asked about, not refused. */
export const sellsAtLoss = (v: Pick<ItemValues, 'price' | 'cost'>) => {
  const [price, cost] = [typedValue(v.price) ?? 0, typedValue(v.cost ?? '') ?? 0]
  return price > 0 && cost > price
}
