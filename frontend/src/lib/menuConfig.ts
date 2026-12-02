import { useQueries, useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { api } from './api'
import { KIRANA, type Category, type Department } from './categoryTree'
import type { ShopType } from './reports'
import { TRADE_MENUS } from './tradeMenus'

/** One change the platform admin made to a trade's category menu (see backend Catalogue/MenuNodes.cs). */
export interface MenuNode {
  key: string
  kind: 'dept' | 'cat'
  parentKey: string | null
  nameHi: string | null
  nameEn: string | null
  nameGu: string | null
  sortOrder: number | null
  isHidden: boolean
  words: string | null
  icon: string | null
  pictureAt: string | null
}

export const MENU_TRADE = 'kirana'

/** The built-in tree of a trade (kirana's lives in categoryTree.ts). */
export const baseTree = (trade: string): Department[] => (trade === 'kirana' ? KIRANA : TRADE_MENUS[trade as ShopType]?.tree ?? KIRANA)

/** Trades that share one tree share one set of admin changes: building material uses hardware's. */
export const menuTradeOf = (trade: string): string => {
  const tree = baseTree(trade)
  if (trade === 'kirana') return trade
  return (Object.keys(TRADE_MENUS) as ShopType[]).find((t) => TRADE_MENUS[t]?.tree === tree) ?? trade
}

const escape = (w: string) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * The admin's comma-separated words as a match rule ("rusk, toast" → /rusk|toast/i); none: null. A word in English
 * letters matches whole words only ("oil" doesn't take "Toilet cleaner"); a Hindi word still matches inside a word.
 */
export function wordsRule(words: string | null): RegExp | null {
  const list = (words ?? '').split(',').map((w) => w.trim()).filter(Boolean)
  const one = (w: string) => (/^[\x20-\x7e]+$/.test(w) ? `(?<![A-Za-z0-9])${escape(w)}(?![A-Za-z0-9])` : escape(w))
  return list.length ? new RegExp(list.map(one).join('|'), 'i') : null
}

export const menuPicture = (trade: string, node: MenuNode) =>
  node.pictureAt ? `/api/v1/menu-pictures/${trade}/${node.key}?v=${Date.parse(node.pictureAt)}` : undefined

const NEW_TINT = { tint: '#eef4f3', ink: '#2f5f58' }

/**
 * The built-in tree with the platform admin's changes on top: names, order (by sortOrder, else the built-in place),
 * hiding, a category moved to another department, new departments and categories (a new category takes items by
 * its words), and pictures. Anything the admin hasn't touched stays as built in.
 */
export function applyMenu(base: Department[], nodes: MenuNode[], trade = MENU_TRADE): Department[] {
  const byKey = new Map(nodes.map((n) => [n.key, n]))
  const named = <T extends { hi: string; en: string; gu: string }>(item: T, n?: MenuNode): T =>
    n ? { ...item, hi: n.nameHi ?? item.hi, en: n.nameEn ?? item.en, gu: n.nameGu ?? item.gu } : item

  // Every category with where it now lives.
  const placed: { cat: Category; dept: string; order: number }[] = []
  base.forEach((d) => d.categories.forEach((c, i) => {
    const n = byKey.get(c.key)
    const extra = wordsRule(n?.words ?? null)
    placed.push({
      cat: { ...named(c, n), icon: n?.icon ?? c.icon, picture: n ? menuPicture(trade, n) : undefined, kw: extra && c.kw ? new RegExp(`${c.kw.source}|${extra.source}`, 'i') : c.kw ?? extra ?? undefined, ...(n?.isHidden ? { hidden: true } : {}) },
      dept: n?.parentKey ?? d.key, order: n?.sortOrder ?? i,
    })
  }))
  const builtIn = new Set(base.flatMap((d) => [d.key, ...d.categories.map((c) => c.key)]))
  nodes.filter((n) => n.kind === 'cat' && !builtIn.has(n.key)).forEach((n, i) => {
    placed.push({
      cat: { key: n.key, hi: n.nameHi ?? n.nameEn ?? n.key, en: n.nameEn ?? n.nameHi ?? n.key, gu: n.nameGu ?? n.nameEn ?? n.key, icon: n.icon ?? 'box', ...NEW_TINT, custom: true, kw: wordsRule(n.words) ?? undefined, picture: menuPicture(trade, n), ...(n.isHidden ? { hidden: true } : {}) },
      dept: n.parentKey ?? base[0]?.key ?? 'other', order: n.sortOrder ?? 100 + i,
    })
  })

  const depts: { dept: Department; order: number }[] = base
    .map((d, i) => ({ d, n: byKey.get(d.key), i }))
    .map(({ d, n, i }) => ({ dept: { ...named(d, n), icon: n?.icon ?? d.icon, picture: n ? menuPicture(trade, n) : undefined, categories: [] as Category[], ...(n?.isHidden ? { hidden: true } : {}) }, order: n?.sortOrder ?? i }))
  nodes.filter((n) => n.kind === 'dept' && !builtIn.has(n.key)).forEach((n, i) => depts.push({
    dept: { key: n.key, hi: n.nameHi ?? n.nameEn ?? n.key, en: n.nameEn ?? n.nameHi ?? n.key, gu: n.nameGu ?? n.nameEn ?? n.key, icon: n.icon ?? 'box', picture: menuPicture(trade, n), categories: [], ...(n.isHidden ? { hidden: true } : {}) },
    order: n.sortOrder ?? 100 + i,
  }))
  const deptOf = new Map(depts.map((x) => [x.dept.key, x.dept]))
  // A category whose department was removed lands in the first one instead of vanishing with its items; one in a
  // hidden department is hidden with it.
  for (const p of placed.sort((a, b) => a.order - b.order)) {
    const home = deptOf.get(p.dept) ?? depts[0]?.dept
    home?.categories.push(home.hidden && !p.cat.hidden ? { ...p.cat, hidden: true } : p.cat)
  }
  return depts.sort((a, b) => a.order - b.order).map((x) => x.dept)
}

/** The platform's raw changes to a trade's menu (public; every shop and store reads it). */
export const useMenuNodes = (trade = MENU_TRADE) =>
  useQuery(menuNodesQuery(menuTradeOf(trade)))

export const menuNodesQuery = (trade: string) =>
  ({ queryKey: ['menu', trade], queryFn: () => api<MenuNode[]>(`/v1/menu/${trade}`), staleTime: 10 * 60_000, retry: false })

/** A trade's tree as the platform admin has set it; the built-in one until it loads, or if it can't. */
export function useMenuTree(trade = MENU_TRADE): Department[] {
  const nodes = useMenuNodes(trade).data
  return useMemo(() => (nodes?.length ? applyMenu(baseTree(trade), nodes, menuTradeOf(trade)) : baseTree(trade)), [nodes, trade])
}

/** Every trade's tree with the admin's changes, for the trades given (a shop's trades). */
export function useTradeTrees(trades: string[]): Partial<Record<string, Department[]>> {
  const keys = [...new Set(trades.filter((t) => t !== 'kirana' && TRADE_MENUS[t as ShopType]).map(menuTradeOf))]
  const results = useQueries({ queries: keys.map(menuNodesQuery) })
  const stamp = results.map((r) => r.dataUpdatedAt).join(',')
  return useMemo(() => {
    const out: Partial<Record<string, Department[]>> = {}
    for (const t of trades) {
      const i = keys.indexOf(menuTradeOf(t))
      const nodes = i >= 0 ? results[i]?.data : undefined
      if (i >= 0) out[t] = nodes?.length ? applyMenu(baseTree(t), nodes, keys[i]) : baseTree(t)
    }
    return out
  }, [trades.join(','), stamp]) // eslint-disable-line react-hooks/exhaustive-deps
}

/** A shop's own choice for one category tile (backend Catalogue/ShopMenuPrefs.cs): hidden in this shop, or its own name. */
export interface ShopMenuPref { key: string; hidden: boolean; name: string | null }

/**
 * A tree with one shop's choices on top: its hidden tiles marked hidden (left out like the admin's hidden ones), its
 * renamed tiles under the shop's name in every language. The same tree when the shop has made no choices.
 */
export function applyShopPrefs(tree: Department[], prefs: ShopMenuPref[]): Department[] {
  if (prefs.length === 0) return tree
  const byKey = new Map(prefs.map((p) => [p.key, p]))
  return tree.map((d) => ({
    ...d,
    categories: d.categories.map((c: Category) => {
      const p = byKey.get(c.key)
      if (!p) return c
      return { ...c, ...(p.name ? { hi: p.name, en: p.name, gu: p.name } : {}), ...(p.hidden ? { hidden: true } : {}) }
    }),
  }))
}

/** This shop's own choices (signed-in shop screens). */
export const useShopMenuPrefs = (shopId: string) =>
  useQuery({ queryKey: [shopId, 'menu-prefs'], queryFn: () => api<ShopMenuPref[]>('/v1/shop/menu-prefs'), enabled: !!shopId, staleTime: 300_000, retry: false })
