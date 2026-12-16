import { useQuery } from '@tanstack/react-query'
import { api } from './api'
import type { Unit } from './types'

export interface CategoryRow {
  id: string; name: string; parentId: string | null; depth: number; kind: string | null; sortOrder: number; isActive: boolean; items: number
  defaultGstRate: number | null; defaultHsn: string | null; defaultUnit: Unit | null; targetCoverDays: number | null; slowAfterDays: number | null
}

/** The shop's categories in its own order (one list, used by every screen that picks or filters by category). */
export function useCategories(shopId: string) {
  return useQuery({ queryKey: [shopId, 'categories'], queryFn: () => api<CategoryRow[]>('/v1/categories'), staleTime: 60_000 })
}

/** "  Atta   & RICE " and "atta & rice" are the same category. */
export const sameCategory = (a: string | null | undefined, b: string | null | undefined) =>
  !!a && !!b && a.trim().replace(/\s+/g, ' ').toLowerCase() === b.trim().replace(/\s+/g, ' ').toLowerCase()

/**
 * The category names to offer as filter chips: the shop's order first, then any name an item carries that the list
 * doesn't know yet (an item added offline).
 */
export function orderedNames(rows: CategoryRow[] | undefined, used: (string | null | undefined)[]) {
  const present = new Set(used.filter((c): c is string => !!c))
  const known = (rows ?? []).filter((r) => r.isActive && present.has(r.name)).map((r) => r.name)
  const rest = [...present].filter((c) => !known.includes(c)).sort()
  return [...known, ...rest]
}

/** The groups in tree order (each parent followed by what sits inside it), with the path names above each one. */
export function treeOrder(rows: CategoryRow[]): { row: CategoryRow; path: string[]; children: number }[] {
  const byParent = new Map<string | null, CategoryRow[]>()
  const ids = new Set(rows.map((r) => r.id))
  for (const r of rows) {
    const key = r.parentId && ids.has(r.parentId) ? r.parentId : null
    byParent.set(key, [...(byParent.get(key) ?? []), r])
  }
  const out: { row: CategoryRow; path: string[]; children: number }[] = []
  const walk = (parent: string | null, path: string[], seen: Set<string>) => {
    for (const r of byParent.get(parent) ?? []) {
      if (seen.has(r.id)) continue
      seen.add(r.id)
      out.push({ row: r, path, children: (byParent.get(r.id) ?? []).length })
      walk(r.id, [...path, r.name], seen)
    }
  }
  walk(null, [], new Set())
  return out
}

/** This group and every group inside it. */
export function withInside(rows: CategoryRow[], id: string): Set<string> {
  const out = new Set([id])
  let grew = true
  while (grew) {
    grew = false
    for (const r of rows) if (r.parentId && out.has(r.parentId) && !out.has(r.id)) { out.add(r.id); grew = true }
  }
  return out
}

/** How the group picker names a group: its path from the top when it sits inside another ("Shirt › Formal"). */
export function pathOf(rows: CategoryRow[], id: string): string {
  const byId = new Map(rows.map((r) => [r.id, r]))
  const names: string[] = []
  for (let at = byId.get(id); at && names.length < 8; at = at.parentId ? byId.get(at.parentId) : undefined) names.unshift(at.name)
  return names.join(' › ')
}

/** The group a typed value means: a path from the picker, or a name (the shallowest group of that name). */
export function groupFor(rows: CategoryRow[], value: string): CategoryRow | undefined {
  if (value.includes('›')) return rows.find((r) => sameCategory(pathOf(rows, r.id).replace(/\s*›\s*/g, '›'), value.replace(/\s*›\s*/g, '›')))
  return rows.filter((r) => sameCategory(r.name, value)).sort((a, b) => a.depth - b.depth)[0]
}

/**
 * Drill-down chips over the shop's groups: the path to the picked group (to step back up), the groups right inside it
 * (or the top groups) that hold items somewhere below, and every group id the pick covers, so picking "Shirt" also
 * shows the items in "Shirt › Formal › Full sleeve".
 */
export function groupDrill(rows: CategoryRow[], itemGroupIds: (string | null | undefined)[], pickedId: string | null) {
  const live = rows.filter((r) => r.isActive)
  const counts = new Map<string, number>()
  for (const id of itemGroupIds) if (id) for (const a of [id, ...ancestorIds(live, id)]) counts.set(a, (counts.get(a) ?? 0) + 1)
  const picked = pickedId ? live.find((r) => r.id === pickedId) ?? null : null
  const crumbs = picked ? [...ancestorIds(live, picked.id).reverse().map((id) => live.find((r) => r.id === id)!).filter(Boolean), picked] : []
  const children = treeOrder(live).map((x) => x.row).filter((r) => (r.parentId ?? null) === (picked?.id ?? null) && (counts.get(r.id) ?? 0) > 0)
    .map((row) => ({ row, count: counts.get(row.id)! }))
  return { crumbs, children, covers: picked ? withInside(live, picked.id) : null }
}

function ancestorIds(rows: CategoryRow[], id: string): string[] {
  const out: string[] = []
  let at = rows.find((r) => r.id === id)
  while (at?.parentId && out.length < 8) {
    out.push(at.parentId)
    at = rows.find((r) => r.id === at!.parentId)
  }
  return out
}

/** The names of every group under a group of this name, itself included (reports that only carry the name roll up). */
export function namesUnder(rows: CategoryRow[] | undefined, name: string): Set<string> {
  const out = new Set([name])
  for (const r of (rows ?? []).filter((x) => sameCategory(x.name, name))) for (const id of withInside(rows!, r.id)) out.add(rows!.find((x) => x.id === id)!.name)
  return out
}

/** The group names to offer in a report's filter: those its rows carry plus every group above them, in the shop's order. */
export function rollupNames(rows: CategoryRow[] | undefined, used: (string | null | undefined)[]): string[] {
  const all = rows ?? []
  const names = new Set(used.filter((c): c is string => !!c))
  for (const r of all) if (names.has(r.name)) for (let at = all.find((x) => x.id === r.parentId); at; at = all.find((x) => x.id === at!.parentId)) names.add(at.name)
  return orderedNames(all, [...names])
}

export interface SalesLine { key: string; name: string; sales: number; quantity: number; profit: number | null }
export interface RolledLine extends SalesLine { id: string | null; share: number; inside: boolean }

/**
 * Sales by group name rolled up the shop's tree, one level at a time: at the top, each top group with everything inside
 * it; with a group picked, the groups right inside it, plus a line for what sits in the picked group itself. Names
 * outside the tree stay as their own lines at the top. A line keyed by name only, whose name two groups share, counts in both.
 */
export function rollUpSales(rows: CategoryRow[], lines: SalesLine[], pickedId: string | null) {
  const live = rows.filter((r) => r.isActive)
  const byName = new Map<string, CategoryRow[]>()
  for (const r of live) byName.set(r.name.toLowerCase(), [...(byName.get(r.name.toLowerCase()) ?? []), r])
  const picked = pickedId ? live.find((r) => r.id === pickedId) ?? null : null
  const crumbs = picked ? [...ancestorIds(live, picked.id).reverse().map((id) => live.find((r) => r.id === id)!).filter(Boolean), picked] : []
  const children = treeOrder(live).map((x) => x.row).filter((r) => (r.parentId ?? null) === (picked?.id ?? null))
  const total = lines.reduce((n, l) => n + l.sales, 0) || 1
  const add = (to: RolledLine, l: SalesLine) => { to.sales += l.sales; to.quantity += l.quantity; to.profit = l.profit == null ? to.profit : (to.profit ?? 0) + l.profit }
  const out = new Map<string, RolledLine>()
  const lineFor = (id: string | null, key: string, name: string, inside: boolean) => {
    let line = out.get(key)
    if (!line) out.set(key, line = { id, key, name, sales: 0, quantity: 0, profit: null, share: 0, inside })
    return line
  }
  for (const l of lines) {
    // The report keys a line by its group's id when the item has one; otherwise only the name says where it goes.
    const exact = live.find((r) => r.id === l.key)
    const homes = exact ? [exact] : byName.get(l.name.trim().toLowerCase()) ?? []
    if (homes.length === 0) {
      if (!picked) add(lineFor(null, `name:${l.key}`, l.name, false), l)
      continue
    }
    for (const home of homes) {
      if (picked && home.id === picked.id) { add(lineFor(null, `own:${picked.id}`, picked.name, false), l); continue }
      const child = children.find((c) => withInside(live, c.id).has(home.id))
      if (child) add(lineFor(child.id, child.id, child.name, live.some((r) => r.parentId === child.id)), l)
    }
  }
  const result = [...out.values()].filter((x) => x.sales !== 0 || x.quantity !== 0)
  for (const x of result) x.share = Math.round((x.sales / total) * 1000) / 10
  return { crumbs, lines: result.sort((a, b) => b.sales - a.sales) }
}

const NOISE = new Set(['kg', 'g', 'gm', 'gram', 'grams', 'ml', 'l', 'ltr', 'litre', 'liter', 'pc', 'pcs', 'piece', 'pack', 'packet', 'box', 'the', 'and', 'with', 'of', 'new', 'किलो', 'ग्राम', 'लीटर', 'पैकेट'])
const words = (name: string) => name.toLowerCase().split(/[^\p{L}\p{M}]+/u).filter((w) => w.length > 2 && !NOISE.has(w))

/**
 * The group a new item most likely belongs in, from the shop's own items: the group of the closest item by shared words
 * ("Aashirvaad multigrain atta" → the group "Multigrain" its look-alike sits in, not the big group above it). Ties go to
 * the group with more matching items. A brand alone counts for less, so "Tata tea" doesn't land with "Tata salt".
 * Null when nothing is close.
 */
export function suggestGroup(name: string, items: { name: string; categoryId?: string | null; manufacturer?: string | null }[]): string | null {
  const mine = new Set(words(name))
  if (mine.size === 0) return null
  const grouped = items.filter((it) => it.categoryId).map((it) => ({ group: it.categoryId!, words: new Set(words(it.name)), brand: new Set(words(it.manufacturer ?? '')) }))
  // A word in many items ("atta") says little; one in few ("multigrain") says a lot.
  const seen = new Map<string, number>()
  for (const it of grouped) for (const w of it.words) if (mine.has(w)) seen.set(w, (seen.get(w) ?? 0) + 1)
  const best = new Map<string, { top: number; sum: number }>()
  for (const it of grouped) {
    let s = 0, real = false
    for (const w of it.words) {
      if (!mine.has(w)) continue
      const weight = 1 / Math.sqrt(seen.get(w) ?? 1)
      if (it.brand.has(w)) s += weight * 0.3
      else { s += weight; real = true }
    }
    if (!real) continue // a brand alone is no reason
    const g = best.get(it.group) ?? { top: 0, sum: 0 }
    best.set(it.group, { top: Math.max(g.top, s), sum: g.sum + s })
  }
  let pick: string | null = null, top = 0, sum = 0
  for (const [id, g] of best) if (g.top > top || (g.top === top && g.sum > sum)) { pick = id; top = g.top; sum = g.sum }
  // One word in many items ("test", "pack") isn't enough: a fairly rare word, or two common ones.
  return top >= 0.5 ? pick : null
}

/** Items in a group and every group inside it. */
export function itemsBelow(rows: CategoryRow[], id: string): number {
  return [...withInside(rows, id)].reduce((n, g) => n + (rows.find((r) => r.id === g)?.items ?? 0), 0)
}

/** A group's GST: its own, or the nearest group above it that sets one. */
export function gstOf(rows: CategoryRow[], c: CategoryRow): number | null {
  for (let at: CategoryRow | undefined = c, n = 0; at && n < 8; at = rows.find((r) => r.id === at!.parentId), n++) if (at.defaultGstRate != null) return at.defaultGstRate
  return null
}

/**
 * What the Categories health card shows: items with no group, live groups that sell items with no GST of their own or
 * above them, and live groups with nothing in or below them.
 */
export function groupHealth(rows: CategoryRow[], items: { categoryId?: string | null; category?: string | null }[]) {
  const ungrouped = items.filter((p) => !p.categoryId && !p.category?.trim()).length
  return {
    total: items.length,
    ungrouped,
    grouped: items.length - ungrouped,
    missingGst: rows.filter((c) => c.isActive && c.items > 0 && gstOf(rows, c) == null),
    empty: rows.filter((c) => c.isActive && itemsBelow(rows, c.id) === 0),
  }
}

/** What a new item in this group takes: each of GST, HSN and unit from the group, else the nearest group above that sets it. */
export function defaultsOf(rows: CategoryRow[], c: CategoryRow): { gst: number | null; hsn: string | null; unit: Unit | null } {
  let gst: number | null = null, hsn: string | null = null, unit: Unit | null = null
  for (let at: CategoryRow | undefined = c, n = 0; at && n < 8; at = rows.find((r) => r.id === at!.parentId), n++) {
    gst ??= at.defaultGstRate
    hsn ??= at.defaultHsn || null
    unit ??= at.defaultUnit
  }
  return { gst, hsn, unit }
}
