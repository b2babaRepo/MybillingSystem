import { lineAmount } from './stripQty'
import type { ShopType } from './reports'
import type { Product, Unit } from './types'

/**
 * Loose goods (mangrela, ajwain, sugar): the customer asks for "50 g" or "₹10 worth", never for 0.05 kg. Stock and bills
 * stay in kg (or litres); these work out the small weights and the rupee amounts.
 */

/** The small unit a customer asks in; null: not sold loose by weight or volume. */
export const smallUnit = (unit: Unit): 'g' | 'ml' | null => (unit === 'kg' ? 'g' : unit === 'litre' ? 'ml' : null)

/** 0.05 kg as 50 g; a kilo and more stays in kg. */
export function shortQty(quantity: number, unit: Unit): { n: number; unit: Unit } {
  const small = smallUnit(unit)
  return small && quantity > 0 && quantity < 1 ? { n: Math.round(quantity * 1000), unit: small } : { n: quantity, unit }
}

/** Weights in grams (or ml) and amounts in rupees that show as buttons. */
export interface LooseButtons { weights: number[]; rupees: number[] }
export const DEFAULT_BUTTONS: LooseButtons = { weights: [50, 100, 250, 500, 1000], rupees: [5, 10, 20, 50, 100] }
export const MOST_BUTTONS = 8

/** An item's own buttons, kept as "50,100|5,10"; none of its own (or unreadable): the usual ones. */
export function readButtons(text: string | null | undefined): LooseButtons {
  if (!text) return DEFAULT_BUTTONS
  const [weights = [], rupees = []] = text.split('|').map((part) => part.split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0))
  return weights.length || rupees.length ? { weights, rupees } : DEFAULT_BUTTONS
}

/** How the buttons are sent: sorted, no repeats; empty when they are the usual ones. */
export function writeButtons(b: LooseButtons): string {
  const tidy = (list: number[]) => [...new Set(list)].sort((x, y) => x - y).join(',')
  const text = `${tidy(b.weights)}|${tidy(b.rupees)}`
  return text === `${DEFAULT_BUTTONS.weights.join(',')}|${DEFAULT_BUTTONS.rupees.join(',')}` || text === '|' ? '' : text
}

/** Trades that weigh small amounts over the counter. A hardware shop weighs out its kg (nails, wire), but its litres are sealed tins. */
const LOOSE_TRADES: ShopType[] = ['kirana', 'sweets', 'dairy']
export const sellsLoose = (p: Pick<Product, 'unit' | 'isService' | 'looseButtons'>, trades: readonly ShopType[]) =>
  !p.isService && smallUnit(p.unit) !== null && (!!p.looseButtons || trades.some((x) => LOOSE_TRADES.includes(x) || (x === 'hardware' && p.unit === 'kg')))

/** A hardware shop weighs nails, wire and chain by the quarter kilo and the kilo, and nobody asks for "₹10 worth". */
export const HARDWARE_BUTTONS: LooseButtons = { weights: [250, 500, 1000, 2000, 5000], rupees: [] }

/** The buttons on an item's weighing sheet: its own, else its trade's usual ones. */
export function buttonsFor(p: Pick<Product, 'looseButtons'>, trades: readonly ShopType[]): LooseButtons {
  if (p.looseButtons) return readButtons(p.looseButtons)
  return trades.includes('hardware') && !trades.some((x) => LOOSE_TRADES.includes(x)) ? HARDWARE_BUTTONS : DEFAULT_BUTTONS
}

/** A medicine counted in strips that also goes out by the tablet. */
export const inStrips = (p: Pick<Product, 'unitsPerPack' | 'isService'>) => !p.isService && (p.unitsPerPack ?? 0) > 1

const round2 = (n: number) => Math.round(n * 100) / 100

/**
 * "₹15 worth" at ₹320 a kg: the grams to weigh, and the line's rate that makes the bill say exactly ₹15. The scale and
 * the server know whole grams only, so 46.9 g is 47 g, at ₹319.15 in place of ₹320. Grams round up, the customer's way,
 * while that costs the shop under 50 paise and 2%; on dear goods (cardamom) they round down and the rate goes up a little.
 * noLess: the rate may not go under the item's (a helper allowed no discount). noMore: nor over it (it is the MRP).
 */
export function worthOf(rupees: number, rate: number, { noLess = false, noMore = false } = {}): { quantity: number; unitPrice: number } | null {
  if (!(rupees > 0) || !(rate > 0)) return null
  const grams = (rupees / rate) * 1000
  const near = Math.round(grams)
  for (const g of [near, near - 1, near + 1]) {
    if (g > 0 && Math.abs(g - grams) <= 1 && lineAmount(g / 1000, rate, 'kg') === rupees) return { quantity: g / 1000, unitPrice: rate }
  }
  const at = (g: number) => {
    if (g < 1) return null
    const unitPrice = round2(rupees / (g / 1000))
    return lineAmount(g / 1000, unitPrice, 'kg') === rupees ? { quantity: g / 1000, unitPrice } : null
  }
  const up = Math.ceil(grams)
  const down = Math.floor(grams)
  const cheap = ((up - grams) * rate) / 1000 < 0.5 && (up - grams) / grams <= 0.02
  const less = noLess || (!cheap && !noMore)
  // Over a few kilos a paisa on the rate moves the amount by more than a paisa: look a little further for grams that fit.
  for (let i = 0; i < (grams > 1000 ? 60 : 4); i++) {
    const hit = at(less ? down - i : up + i)
    if (hit && (noMore ? hit.unitPrice <= rate : true) && (noLess ? hit.unitPrice >= rate : true)) return hit
  }
  return null
}

/** The next quantity for − and +: 50 g at a time up to 250 g, then 250 g, then whole kilos. 0: the line goes. */
export function looseStep(quantity: number, by: 1 | -1): number {
  const size = by > 0 ? (quantity >= 1 ? 1 : quantity >= 0.25 ? 0.25 : 0.05) : quantity > 1 ? 1 : quantity > 0.25 ? 0.25 : 0.05
  return Math.max(0, Math.round((quantity + by * size) * 1000) / 1000)
}

/** The same for a line asked in rupees: ₹5 at a time, ₹10 from ₹50. */
export const rupeeStep = (rupees: number, by: 1 | -1) => Math.max(0, rupees + by * ((by > 0 ? rupees >= 50 : rupees > 50) ? 10 : 5))
