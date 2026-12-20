import { sameCategory, type CategoryRow } from './categories'
import { compareSizes, sizeKey } from './styles'
import type { Product } from './types'

/**
 * What the items list can be narrowed by, besides the category and the stock state: the brand, and each variant type by
 * its name. "Grade" is one type whether a style keeps it first or second; styles that name none share Size and Colour.
 */
export const BRAND = '@brand'
const SIZE = '@size'
const COLOUR = '@colour'
// Typed by hand, these are the plain types, not new ones.
const PLAIN: Record<string, string> = { SIZE, 'साइज़': SIZE, 'સાઇઝ': SIZE, COLOUR, COLOR: COLOUR, 'रंग': COLOUR, 'રંગ': COLOUR }
export type StockState = 'all' | 'low' | 'out'

/** Ticked values are kept as keys ("1000g"), so "1 kg" and "1KG" are one tick. */
export interface ItemFilter { state: StockState; category: string | null; ticks: Record<string, string[]> }

export const NO_FILTER: ItemFilter = { state: 'all', category: null, ticks: {} }

/** How many things the list is narrowed by. */
export const countTicks = (f: ItemFilter) => Object.values(f.ticks).reduce((n, keys) => n + keys.length, 0) + (f.state !== 'all' ? 1 : 0) + (f.category ? 1 : 0)

const clean = (text: string | null | undefined) => text?.trim().replace(/\s+/g, ' ') ?? ''

interface TypeValue { type: string; name: string; key: string; label: string; second?: boolean }

const known = new WeakMap<Product, TypeValue[]>()

/** An item's values, worked out once: the filter asks for them many times over on every tap. */
function valuesOf(p: Product): TypeValue[] {
  let values = known.get(p)
  if (!values) known.set(p, values = readValues(p))
  return values
}

/** An item's values with the type each belongs to. `name` is the type's own name, empty for Size, Colour and Brand. */
function readValues(p: Product): TypeValue[] {
  const variant = (value: string | null | undefined, ownName: string | null | undefined, plain: string, second = false): TypeValue[] => {
    const name = clean(ownName)
    const type = name ? PLAIN[name.toUpperCase()] ?? name.toUpperCase() : plain
    return clean(value) ? [{ type, name: type.startsWith('@') ? '' : name, key: sizeKey(value), label: clean(value), second }] : []
  }
  const brand = clean(p.manufacturer)
  return [...variant(p.size, p.sizeLabel, SIZE), ...variant(p.colour, p.colourLabel, COLOUR, true), ...(brand ? [{ type: BRAND, name: '', key: brand.toUpperCase(), label: brand }] : [])]
}

export const isOut = (p: Product) => !p.isService && !p.uncounted && p.stock <= 0
export const isLowOnly = (p: Product) => p.isLow && !isOut(p)

/** A category's name with every category under it, however deep: picking "Grocery" shows "Packed rice" too. */
export function categoryScope(rows: CategoryRow[] | undefined, name: string | null): string[] | null {
  if (!name) return null
  const ids = new Set((rows ?? []).filter((r) => sameCategory(r.name, name)).map((r) => r.id))
  for (let size = -1; size !== ids.size;) {
    size = ids.size
    for (const r of rows ?? []) if (r.parentId && ids.has(r.parentId)) ids.add(r.id)
  }
  return [name, ...(rows ?? []).filter((r) => ids.has(r.id)).map((r) => r.name)]
}

/** The items a category covers: by name, or by the shop's own test (its groups inside groups go by id). */
export type Scope = string[] | ((p: Product) => boolean) | null

const inScope = (p: Product, scope: Scope) => !scope || (typeof scope === 'function' ? scope(p) : scope.some((c) => sameCategory(c, p.category)))

/**
 * Any ticked value within one type, and every type at once, all on the same item: "1 kg or 5 kg, and Premium".
 * `skip` leaves one type out, for counting its values.
 */
export function matchesFilter(p: Product, f: ItemFilter, scope: Scope, skip?: string) {
  const ticked = Object.entries(f.ticks).filter(([type, keys]) => type !== skip && keys.length > 0)
  if (!inScope(p, scope) || !(f.state === 'all' || (f.state === 'out' ? isOut(p) : isLowOnly(p)))) return false
  if (ticked.length === 0) return true
  const values = valuesOf(p)
  return ticked.every(([type, keys]) => values.some((v) => v.type === type && keys.includes(v.key)))
}

export interface FacetValue { key: string; label: string; count: number }
export interface Facet { type: string; name: string; values: FacetValue[] }

/**
 * Every type to filter by, from the items in the chosen category, each value with how many items it would show. The
 * count leaves its own type's ticks out (with 1 kg ticked, 5 kg still shows its real number). A ticked value always stays.
 */
export function facets(products: Product[], f: ItemFilter, scope: Scope): Facet[] {
  const types = new Map<string, { name: string; second: boolean; values: Map<string, FacetValue & { spellings: Map<string, number> }> }>()
  for (const p of products) {
    const within = inScope(p, scope)
    for (const { type, name, key, label, second = false } of valuesOf(p)) {
      if (!within && !f.ticks[type]?.includes(key)) continue
      const facet = types.get(type) ?? { name, second, values: new Map() }
      facet.second &&= second
      types.set(type, facet)
      const value = facet.values.get(key) ?? { key, label, count: 0, spellings: new Map<string, number>() }
      facet.values.set(key, value)
      // The spelling most items use is the one shown.
      value.spellings.set(label, (value.spellings.get(label) ?? 0) + 1)
      if (value.spellings.get(label)! > (value.spellings.get(value.label) ?? 0)) value.label = label
      if (matchesFilter(p, f, scope, type)) value.count++
    }
  }
  // Size and Colour, then the shop's own types (a style's first before its second: Pack Weight, Grade), then brand.
  const rank = (type: string) => [SIZE, COLOUR].indexOf(type) + 1 || (type === BRAND ? 5 : types.get(type)!.second ? 4 : 3)
  return [...types].sort(([a], [b]) => rank(a) - rank(b) || a.localeCompare(b))
    .map(([type, { name, values }]) => ({ type, name, values: [...values.values()].map(({ key, label, count }) => ({ key, label, count })).sort((a, b) => compareSizes(a.label, b.label)) }))
}

/** A style's stock judged variant by variant, never on the total: 19 packs in all can still hide an empty 1 kg Premium. */
export function styleStatus(items: Product[]) {
  const counted = items.filter((p) => !p.isService && !p.uncounted)
  return { counted: counted.length, out: counted.filter(isOut), low: counted.filter(isLowOnly) }
}
