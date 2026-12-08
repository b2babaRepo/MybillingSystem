import type { Product } from './types'

/** The brands the shop already uses, for picking one instead of typing it again (one spelling per brand). */
export function brandsOf(products: Product[]): string[] {
  const seen = new Map<string, string>()
  for (const p of products) {
    const b = p.manufacturer?.trim()
    if (b && !seen.has(b.toLowerCase())) seen.set(b.toLowerCase(), b)
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b))
}
