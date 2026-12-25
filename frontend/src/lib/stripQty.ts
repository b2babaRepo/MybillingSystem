/**
 * A typed quantity in strips: "3" is 3 strips; "2+4" is 2 strips and 4 loose tablets, a fraction of a strip
 * when the item has a strip size. Null when it isn't a quantity.
 */
export function parseStripQty(text: string, perPack?: number | null): number | null {
  const s = text.trim()
  if (!s) return null
  const m = /^(\d+(?:\.\d+)?)\s*(?:\+\s*(\d+))?$/.exec(s)
  if (!m) return null
  const whole = Number(m[1])
  if (m[2] === undefined) return whole
  if (!perPack || perPack <= 0) return null
  return Math.round((whole + Number(m[2]) / perPack) * 1000) / 1000
}

/**
 * Stock in strips shown as Marg and the shelf count it: "8:9" is 8 strips and 9 loose tablets; whole strips show as
 * "8". Items with no strip size show the plain number.
 */
export function formatStripQty(quantity: number, perPack?: number | null): string {
  if (!perPack || perPack <= 0) return String(Math.round(quantity * 1000) / 1000)
  const sign = quantity < 0 ? '-' : ''
  const q = Math.abs(quantity)
  let strips = Math.floor(q + 1e-9)
  let tablets = Math.round((q - strips) * perPack)
  if (tablets >= perPack) { strips += 1; tablets = 0 }
  return tablets ? `${sign}${strips}:${tablets}` : `${sign}${strips}`
}

/**
 * A quantity kept to 3 places that stands for part of a pack (1 strip and 5 of 15 tablets is 1.333) taken as the exact
 * fraction (4/3), so its amount matches the shelf: 1 strip + 5 tablets at ₹30 a strip is ₹40.00, not ₹39.99.
 * Same rule as the server's Money.ExactQuantity.
 */
export function exactQty(q: number): number {
  const r3 = Math.round(q * 1000) / 1000
  if (Math.abs(r3 - q) > 1e-9 || Math.abs(Math.round(q * 100) / 100 - q) < 1e-9) return q
  for (let d = 3; d <= 100; d++) {
    const exact = Math.round(q * d) / d
    if (Math.abs(exact - q) <= 0.0005 && Math.abs(Math.round(exact * 1000) / 1000 - q) < 1e-9) return exact
  }
  return q
}

/** Weighed or measured goods: three decimals are the gram, the ml or the mm, never a part of a pack. Same list as the server's Money.IsMeasured. */
const MEASURED = ['kg', 'g', 'litre', 'ml', 'tonne', 'quintal', 'metre']

/**
 * A bill line's amount. Whole packs at the pack's price come to exactly that: a 90 m coil at ₹2,900, though ₹2,900 ÷ 90 rounds to
 * ₹32.22 a metre and 90 of those are ₹2,899.80. A rate changed since is worked out the ordinary way. Same rule as the server's Money.PackAmount.
 */
export function cartAmount(l: { quantity: number; unitPrice: number; unit?: string | null; bags?: number | null; packPrice?: number | null }): number {
  const packs = l.bags && l.packPrice ? l.bags * l.packPrice : 0
  return packs > 0 && Math.abs(packs - l.quantity * l.unitPrice) <= l.quantity * 0.005 + 0.005 + 1e-9 ? Math.round(packs * 100) / 100 : lineAmount(l.quantity, l.unitPrice, l.unit)
}

/** A line's amount to the paisa: weights as the scale says (55 g at ₹240 is ₹13.20), a part of a pack taken exactly. */
export const lineAmount = (quantity: number, unitPrice: number, unit?: string | null) =>
  Math.round(((unit && MEASURED.includes(unit) ? quantity : exactQty(quantity)) * unitPrice + 1e-9) * 100) / 100

/** A medicine's quantity as it is typed: "2+4" is 2 strips and 4 loose tablets. Anything else: the plain number. */
export const typedQty = (quantity: number, perPack?: number | null) =>
  perPack && quantity % 1 !== 0 ? formatStripQty(quantity, perPack).replace(':', '+') : String(quantity)
