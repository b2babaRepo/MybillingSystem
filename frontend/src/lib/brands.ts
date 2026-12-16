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

/**
 * A brand from the shop's list that the item's name contains as whole words ("Aashirvaad atta 10 kg" → Aashirvaad),
 * the longest when several match ("Tata Sampann" over "Tata"). Null when none does.
 */
export function brandInName(name: string, brands: string[]): string | null {
  const words = ` ${name.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `
  return brands.filter((b) => b.trim().length >= 2)
    .filter((b) => words.includes(` ${b.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()} `))
    .sort((a, b) => b.length - a.length)[0] ?? null
}

export type PackUnit = 'kg' | 'g' | 'litre' | 'ml' | 'piece' | 'metre'

/** The pack size the name states ("Aashirvaad atta 5 kg" → 5 kg, "Amul taaza 500ml" → 500 ml); the last one when there are several. */
export function packInName(name: string): { size: number; unit: PackUnit } | null {
  const units: [RegExp, PackUnit][] = [[/^(kg|kgs|kilo)$/, 'kg'], [/^(g|gm|gms|gram|grams)$/, 'g'], [/^(l|ltr|litre|liter|litres)$/, 'litre'],
    [/^ml$/, 'ml'], [/^(pc|pcs|piece|pieces|n)$/, 'piece'], [/^(m|mtr|metre|meter)$/, 'metre']]
  let found: { size: number; unit: PackUnit } | null = null
  for (const m of name.toLowerCase().matchAll(/(\d+(?:\.\d+)?)\s*([a-z]+)\b/g)) {
    const unit = units.find(([re]) => re.test(m[2]))?.[1]
    if (unit && Number(m[1]) > 0) found = { size: Number(m[1]), unit }
  }
  return found
}

/** The price per kg, litre or piece of a pack (₹265 for 5 kg → ₹53/kg), for comparing pack sizes. */
export function pricePerBase(price: number, size: number, unit: PackUnit): { price: number; unit: PackUnit } | null {
  if (!(price > 0 && size > 0)) return null
  const [base, factor] = unit === 'g' ? ['kg', 1000] as const : unit === 'ml' ? ['litre', 1000] as const : [unit, 1] as const
  return { price: Math.round((price / (size / factor)) * 100) / 100, unit: base }
}
