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
