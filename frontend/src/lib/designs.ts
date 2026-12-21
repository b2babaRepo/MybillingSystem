import { compareSizes, sizeKey } from './styles'

/** What the online store needs to show one design (a kurti) once, with its sizes and colours to pick from. */
export interface DesignItem { id: string; price: number; available: number; styleName?: string | null; size?: string | null; colour?: string | null }

const keyOf = (i: DesignItem) => i.styleName?.trim().toLowerCase() || null
const colourKey = (c: string | null | undefined) => (c ?? '').trim().toLowerCase()

/** Every size and colour of an item's design, in size order; just the item when it has none. */
export function designOf<T extends DesignItem>(item: T, all: readonly T[]): T[] {
  const key = keyOf(item)
  if (!key) return [item]
  const members = all.filter((x) => keyOf(x) === key)
  return members.length > 1 ? members.sort((a, b) => compareSizes(a.size, b.size) || (a.colour ?? '').localeCompare(b.colour ?? '')) : [item]
}

/** One entry per design: the first of each stays, in the list's own order (so in stock, or cheapest, first). */
export function oneCard<T extends DesignItem>(items: readonly T[]): T[] {
  const seen = new Set<string>()
  return items.filter((i) => { const key = keyOf(i); if (!key) return true; if (seen.has(key)) return false; seen.add(key); return true })
}

/** The sizes (or colours) of a design to show as buttons; soldOut when none of that size is left in any colour. */
export function choices<T extends DesignItem>(members: readonly T[], by: 'size' | 'colour') {
  const same = by === 'size' ? sizeKey : colourKey
  const out = new Map<string, { label: string; soldOut: boolean }>()
  for (const m of members) {
    const label = m[by]?.trim()
    if (!label) continue
    const was = out.get(same(label))
    out.set(same(label), { label: was?.label ?? label, soldOut: (was?.soldOut ?? true) && m.available <= 0 })
  }
  return [...out.values()]
}

/** The item behind a tap on a size or colour: with the other choice kept when that is in stock, else one that is. */
export function pickChoice<T extends DesignItem>(members: readonly T[], current: T, by: 'size' | 'colour', label: string): T {
  const [same, other, otherSame] = by === 'size' ? [sizeKey, 'colour' as const, colourKey] : [colourKey, 'size' as const, sizeKey]
  const fits = members.filter((m) => same(m[by] ?? '') === same(label))
  const kept = fits.find((m) => otherSame(m[other] ?? '') === otherSame(current[other] ?? ''))
  return (kept && kept.available > 0 ? kept : null) ?? fits.find((m) => m.available > 0) ?? kept ?? fits[0] ?? current
}
