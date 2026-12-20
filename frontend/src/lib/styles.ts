import type { Product } from './types'

/** One row on a list: an ordinary item, or a style (one design) with its sizes and colours. */
export type StyleEntry = { kind: 'item'; product: Product } | { kind: 'style'; name: string; items: Product[] }

const ALPHA = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '2XL', '3XL', 'XXXL', '4XL', '5XL']

/** A pack's weight or volume in grams or ml ("1 kg", "1000 gm" → 1000 g), or null for any other size. */
function measure(size: string): [number, 'g' | 'ml'] | null {
  const m = size.trim().match(/^(\d+(?:\.\d+)?)\s*(kgs?|kilos?|g|gms?|grams?|l|ltrs?|lit(?:re|er)s?|ml)\.?$/i)
  if (!m) return null
  const unit = m[2].toLowerCase()
  const big = unit.startsWith('k') || unit.startsWith('l')
  return [Math.round(Number(m[1]) * (big ? 1000 : 1) * 1000) / 1000, unit.startsWith('l') || unit === 'ml' ? 'ml' : 'g']
}

/** One spelling per size, for matching: "1kg", "1 KG" and "1000 g" are the same pack, "xl" and "XL" the same shirt. */
export function sizeKey(size: string | null | undefined) {
  const m = measure(size ?? '')
  return m ? m.join('') : (size ?? '').toUpperCase().replace(/\s+/g, '')
}

/**
 * Sizes in the order a shop thinks of them: letter sizes S → XXL, numbers small → large (28, 30, 32; 32B, 34B),
 * kids' ages by the first number (0-3M before 3-6M, months before years), packs by real weight (500 g before
 * 1 kg), then anything else alphabetically.
 */
export function compareSizes(a: string | null | undefined, b: string | null | undefined) {
  const rank = (s: string | null | undefined): [number, number, string] => {
    const v = (s ?? '').trim().toUpperCase()
    const alpha = ALPHA.indexOf(v)
    if (alpha >= 0) return [0, alpha, v]
    const age = v.match(/^(\d+)-(\d+)([MY])$/)
    if (age) return [1, (age[3] === 'Y' ? 1000 : 0) + Number(age[1]), v]
    const pack = measure(v)
    if (pack) return [2, pack[0], v]
    const num = v.match(/^(\d+(?:\.\d+)?)/)
    if (num) return [2, Number(num[1]), v]
    return [3, 0, v]
  }
  const [ga, na, sa] = rank(a)
  const [gb, nb, sb] = rank(b)
  return ga - gb || na - nb || sa.localeCompare(sb)
}

/** Sorts a style's items by size, then colour. */
export function sortVariants(items: Product[]) {
  return [...items].sort((x, y) => compareSizes(x.size, y.size) || (x.colour ?? '').localeCompare(y.colour ?? ''))
}

/** Groups items that share a style name (in the order the first of each appears); others stay single. */
export function groupStyles(products: Product[]): StyleEntry[] {
  const out: StyleEntry[] = []
  const styles = new Map<string, Product[]>()
  for (const p of products) {
    const key = p.styleName?.trim()
    if (!key) {
      out.push({ kind: 'item', product: p })
      continue
    }
    const group = styles.get(key)
    if (group) group.push(p)
    else {
      const items = [p]
      styles.set(key, items)
      out.push({ kind: 'style', name: key, items })
    }
  }
  return out.map((e) => (e.kind === 'style' ? { ...e, items: sortVariants(e.items) } : e))
}

/** Names shops use for the two variant types, offered while typing one. */
export const TYPE_NAMES = ['Pack Weight', 'Grade', 'Flavour', 'Thickness', 'Length', 'Finish', 'Material']

/** What a style calls its two variant types: its own names, else Size and Colour in the shop's language. */
export function typeNames(p: Pick<Product, 'sizeLabel' | 'colourLabel'> | undefined, t: (key: string) => string) {
  return { size: p?.sizeLabel?.trim() || t('styles.size'), colour: p?.colourLabel?.trim() || t('styles.colour') }
}

/** "32", "32 · Blue", or "Blue": how one item of a style is labelled. */
export function variantLabel(p: Pick<Product, 'size' | 'colour'>) {
  return [p.size, p.colour].filter(Boolean).join(' · ')
}
