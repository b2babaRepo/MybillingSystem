import { round2 } from './local'
import type { CartLine } from './data'
import type { Product } from './types'
import { fitPrice } from './wholesale'

/** What a number typed in a grid cell means, or null while it is not one yet ("", ".", "12."-style typing is fine). */
export function typedNumber(text: string): number | null {
  const clean = text.replace(/,/g, '').trim()
  if (!/^\d*\.?\d*$/.test(clean) || !/\d/.test(clean)) return null
  const n = Number(clean)
  return Number.isFinite(n) ? n : null
}

/** Puts the cursor in a grid cell with what is there selected, so typing replaces it. False when it cannot be typed in. */
export function goTo(id: string) {
  const el = document.getElementById(id)
  if (!el || (el as HTMLInputElement).disabled) return false
  el.focus()
  // A box that is hidden here takes no cursor: say so, so the caller tries the next one.
  if (document.activeElement !== el) return false
  if (el instanceof HTMLInputElement) el.select()
  return true
}

/** Rupees with their paise, always: ₹40.00. In a column of figures the points then stand under each other. */
export const exact = (n: number) => `${n < -0.004 ? '−' : ''}₹${Math.abs(n).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

/** The price after a discount off the list price; null for a percent that makes no sense. */
export const priceAt = (list: number, percent: number) => (list > 0 && percent >= 0 && percent < 100 ? round2(list * (1 - percent / 100)) : null)

/** What a charge comes to: the amount typed, or its percent of the items. */
export const chargeValue = (c: { amount: string; percent?: string }, items: number) => round2(c.percent ? (items * (Number(c.percent) || 0)) / 100 : Number(c.amount) || 0)

/** The charge a typed name stands for ("freight", " Packing "), or null for one with a name of its own. */
export const chargeNamed = <K extends string>(text: string, known: [kind: K, label: string][]): K | null => {
  const typed = text.trim().toLowerCase()
  return known.find(([, label]) => label.toLowerCase() === typed)?.[0] ?? null
}

/** The line as so many whole bags, at the bag's own price when it has one. */
export function asBags(line: CartLine, item: Product, bags: number, bagUnitPrice: number): CartLine {
  const size = item.bagSize ?? 1
  const count = Math.max(1, Math.round(bags))
  return { ...line, bags: count, size: null, quantity: Math.round(count * size * 1000) / 1000, unitPrice: bagUnitPrice, packPrice: item.bagPrice ?? null }
}

/** A bag line sold loose again: the number typed now counts the item's own unit, at its loose price. */
export const asLoose = (line: CartLine, item: Product): CartLine => {
  const quantity = line.bags ?? line.quantity
  return { ...line, bags: null, packPrice: null, size: null, quantity, unitPrice: fitPrice(item, quantity, item.sellingPrice) }
}
