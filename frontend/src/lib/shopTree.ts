import { useMemo } from 'react'
import { useCategories, type CategoryRow } from './categories'
import type { Category, Department, Kind, MenuCategory, MenuDepartment } from './categoryTree'
import type { Product } from './types'

const TINTS = [['#fdf0e1', '#9a5300'], ['#e6f4ea', '#2f6b3a'], ['#e8eefc', '#2b4a9a'], ['#fde4e1', '#a1261b'], ['#f3ecdf', '#6b4f1f'], ['#f1e4f3', '#6b2a74']]
const NEVER = /(?!)/
const named = (name: string) => ({ hi: name, en: name, gu: name })

/** A shop that has put at least one of its groups inside another builds its menu from its own tree. */
export const hasShopTree = (rows: CategoryRow[] | undefined) => !!rows?.some((r) => r.parentId && r.isActive)

/**
 * The bill and order menu from the shop's own groups: top groups are the rail, the next level the tiles, and every
 * group below a tile a chip ("Formal", "Formal › Full sleeve", "Formal › Half sleeve"), so one type can show many
 * sub-types. Items sitting right on a top group get a tile of that group's own name. Items in no nested group go under
 * "More items", one tile per group name, as before.
 */
export function buildShopMenu(products: Product[], rank: Map<string, number>, rows: CategoryRow[]): MenuDepartment[] {
  const live = rows.filter((r) => r.isActive)
  const byId = new Map(live.map((r) => [r.id, r]))
  const childrenOf = (id: string | null) => live.filter((r) => (r.parentId && byId.has(r.parentId) ? r.parentId : null) === id).sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name))
  const sorted = [...products].sort((a, b) => (rank.get(a.id) ?? 1e9) - (rank.get(b.id) ?? 1e9) || a.name.localeCompare(b.name))

  // Each group's chain from the top, to find an item's department and tile.
  const chain = (id: string): CategoryRow[] => {
    const out: CategoryRow[] = []
    for (let at = byId.get(id); at && out.length < 8; at = at.parentId ? byId.get(at.parentId) : undefined) out.unshift(at)
    return out
  }
  const inside = (id: string): Set<string> => {
    const out = new Set([id])
    for (const c of childrenOf(id)) for (const x of inside(c.id)) out.add(x)
    return out
  }

  let tint = 0
  const tile = (key: string, name: string, kinds?: Kind[]): Category => {
    const [bg, ink] = TINTS[tint++ % TINTS.length]
    return { key, ...named(name), icon: 'box', tint: bg, ink, kinds }
  }

  const menu: MenuDepartment[] = []
  const placed = new Set<string>()
  for (const top of childrenOf(null)) {
    const subs = childrenOf(top.id)
    if (subs.length === 0) {
      // A group with no groups inside is its own tab too (Sugar, Oil, Masala), with one tile of its items.
      const own = sorted.filter((p) => p.categoryId === top.id)
      if (own.length === 0) continue
      own.forEach((p) => placed.add(p.id))
      menu.push({ department: { key: `shop:${top.id}`, ...named(top.name), icon: 'box', categories: [] }, categories: [{ category: tile(`shop:${top.id}`, top.name), items: own }] })
      continue
    }
    const categories: MenuCategory[] = []
    const own = sorted.filter((p) => p.categoryId === top.id)
    if (own.length > 0) {
      categories.push({ category: tile(`shop:${top.id}`, top.name), items: own })
      own.forEach((p) => placed.add(p.id))
    }
    for (const sub of subs) {
      const ids = inside(sub.id)
      const kinds: Kind[] = []
      const walk = (parent: string, path: string[]) => {
        for (const k of childrenOf(parent)) {
          const label = [...path, k.name].join(' › ')
          kinds.push({ key: `shop:${k.id}`, ...named(label), kw: NEVER, ids: inside(k.id) })
          walk(k.id, [...path, k.name])
        }
      }
      walk(sub.id, [])
      const items = sorted.filter((p) => p.categoryId && ids.has(p.categoryId))
      items.forEach((p) => placed.add(p.id))
      // A group with nothing in it yet (say from a ready-made set) stays off the menu.
      if (items.length > 0) categories.push({ category: tile(`shop:${sub.id}`, sub.name, kinds.length ? kinds : undefined), items })
    }
    if (categories.length === 0) continue
    menu.push({ department: { key: `shop:${top.id}`, ...named(top.name), icon: 'box', categories: [] }, categories })
  }

  const rest = sorted.filter((p) => !placed.has(p.id))
  if (rest.length > 0) {
    const byName = new Map<string, Product[]>()
    for (const p of rest) {
      const top = p.categoryId ? chain(p.categoryId)[0]?.name : undefined
      const name = top ?? p.category?.trim() ?? ''
      byName.set(name, [...(byName.get(name) ?? []), p])
    }
    const categories = [...byName.entries()].sort(([a], [b]) => (a === '' ? 1 : b === '' ? -1 : a.localeCompare(b)))
      .map(([name, items]): MenuCategory => ({ category: tile(`cat:${name || 'other'}`, name || 'Other'), items }))
    menu.push({ department: { key: 'other', hi: 'और सामान', en: 'More items', gu: 'બીજો સામાન', icon: 'box', categories: [] }, categories })
  }
  return menu
}

export interface ShopGroup { id: string; name: string; parentId: string | null; sortOrder: number }

/**
 * The online store's tree from the shop's own groups: top groups are departments, the next level tiles, and the
 * levels below chips (as on the bill). Each item's category becomes its tile's name, so the store's tile matching
 * (by category name) places it; items in no nested group keep theirs and show under "Other items".
 */
export function shopDepartments<T extends { category: string | null; categoryId?: string | null }>(groups: ShopGroup[], items: T[]): { tree: Department[]; items: T[] } {
  const rows = groups.map((g): CategoryRow => ({ ...g, depth: 0, kind: null, isActive: true, items: 0, defaultGstRate: null, defaultHsn: null, defaultUnit: null, targetCoverDays: null, slowAfterDays: null }))
  const asProducts = items.map((i, n) => ({ id: String(n), name: '', categoryId: i.categoryId ?? null, category: i.category }) as unknown as Product)
  const menu = buildShopMenu(asProducts, new Map(), rows).filter((d) => d.department.key !== 'other')
  const tileName = new Map<string, string>()
  const tree = menu.map((d): Department => ({
    ...d.department,
    categories: d.categories.map((e) => {
      for (const p of e.items) tileName.set(p.id, e.category.en)
      return { ...e.category, cats: [e.category.en] }
    }),
  }))
  return { tree, items: items.map((i, n) => (tileName.has(String(n)) ? { ...i, category: tileName.get(String(n))! } : i)) }
}

/** Each item with the names of the groups above its own (none for a shop without nested groups). */
export function withAbove<P extends { categoryId?: string | null }>(products: P[], rows: CategoryRow[] | undefined): (P & { above?: string[] })[] {
  if (!rows || !hasShopTree(rows)) return products
  const byId = new Map(rows.map((r) => [r.id, r]))
  const memo = new Map<string, string[]>()
  const above = (id: string) => {
    let names = memo.get(id)
    if (!names) {
      names = []
      for (let at = byId.get(byId.get(id)?.parentId ?? ''); at && names.length < 8; at = byId.get(at.parentId ?? '')) names.push(at.name)
      memo.set(id, names)
    }
    return names
  }
  return products.map((p) => (p.categoryId && byId.get(p.categoryId)?.parentId ? { ...p, above: above(p.categoryId) } : p))
}

/** The shop's items with their groups above, for pricing offers on the bill and the counter. */
export function useWithAbove<P extends { categoryId?: string | null }>(shopId: string, products: P[]) {
  const rows = useCategories(shopId).data
  return useMemo(() => withAbove(products, rows), [products, rows])
}
