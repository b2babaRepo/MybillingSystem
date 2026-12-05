import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { buildTradeMenus, categoryByMaster, KIRANA } from './categoryTree'
import { TRADE_MENUS, tradeMenusFor } from './tradeMenus'
import type { Product } from './types'
import { SHOP_TYPES } from './reports'
import { applyMenu, menuTradeOf } from './menuConfig'

const item = (name: string, category: string | null, extra: Partial<Product> = {}): Product =>
  ({ id: name, name, category, unit: 'pcs', sellingPrice: 100, costPrice: null, stock: 5, reorderLevel: null, isLow: false, ...extra }) as Product

/** Every category of a trade's master list (the CSV's third column). */
function csvCategories(trade: string): string[] {
  const text = readFileSync(new URL(`../../../backend/src/GroceryKhata.Api/Catalogue/Data/${trade}-master.csv`, import.meta.url), 'utf-8')
  const cats = new Set<string>()
  for (const line of text.split(/\r?\n/).slice(1)) {
    if (!line.trim()) continue
    const cells = line.match(/("([^"]|"")*"|[^,]*)(,|$)/g)!.map((c) => c.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"'))
    cats.add(cells[2])
  }
  return [...cats]
}

describe('trade menus', () => {
  for (const trade of ['clothes', 'medical', 'beauty', 'hardware', 'paint', 'electrical', 'sweets', 'dairy', 'toys', 'jewellery', 'water_supply', 'woodwork', 'restaurant', 'banquet', 'lodge', 'sales_service', 'agri_equipment', 'hygiene'] as const) {
    it(`every ${trade} master-list category has a tile`, () => {
      const tree = TRADE_MENUS[trade]!.tree!
      const missing = csvCategories(trade.replace('_', '-')).filter((c) => c !== 'Other' && !categoryByMaster(item('x', c), tree))
      expect(missing).toEqual([])
    })
  }

  it('a kirana-plus-clothes shop gets two menus, each item on its own trade', () => {
    const trades = tradeMenusFor(['kirana', 'clothes'], KIRANA)
    const menus = buildTradeMenus([item('Toor dal', 'आटा, चावल, दाल'), item('Slim fit jeans', 'Men · Bottoms'), item('Mystery', null)], new Map(), trades)
    expect(menus.map((m) => m.trade)).toEqual(['kirana', 'clothes'])
    expect(menus[1].menu.find((d) => d.categories.some((c) => c.items.length))!.department.key).toBe('men')
    expect(menus[0].menu.at(-1)!.department.key).toBe('other')
  })

  it('a trade with no items still shows its whole menu; hardware and building material share one tree', () => {
    expect(tradeMenusFor(['hardware', 'building_materials'], KIRANA)).toHaveLength(1)
    const menus = buildTradeMenus([item('Toor dal', 'आटा, चावल, दाल')], new Map(), tradeMenusFor(['kirana', 'paint'], KIRANA))
    expect(menus.map((m) => m.trade)).toEqual(['kirana', 'paint'])
    expect(menus[1].menu.length).toBeGreaterThan(0)
  })
  it('every shop type except "other" has a category menu, with unique tile keys', () => {
    for (const type of SHOP_TYPES.filter((t) => t !== 'other')) {
      const m = TRADE_MENUS[type]
      expect(m, type).toBeDefined()
      const keys = (m!.tree ?? KIRANA).flatMap((d) => d.categories.map((c) => c.key))
      expect(new Set(keys).size, type).toBe(keys.length)
    }
  })

  it('items a shop typed itself land on a tile by their name', () => {
    const menus = buildTradeMenus([item('Kaju katli 500 g', null), item('Rasgulla tin', 'Mithai'), item('Aloo bhujia', null)], new Map(), tradeMenusFor(['sweets'], KIRANA))
    const tile = (name: string) => menus[0].menu.flatMap((d) => d.categories).find((c) => c.items.some((p) => p.name === name))?.category.key
    expect(tile('Kaju katli 500 g')).toBe('dry-sweets')
    expect(tile('Rasgulla tin')).toBe('milk-sweets')
    expect(tile('Aloo bhujia')).toBe('namkeen')
  })
  it("the platform admin's changes reach any trade's menu; hardware and building material share one", () => {
    const node = { key: 'sweets-x', kind: 'cat' as const, parentKey: null, nameHi: null, nameEn: null, nameGu: null, sortOrder: null, isHidden: true, words: null, icon: null, pictureAt: null }
    const hidden = applyMenu(TRADE_MENUS.sweets!.tree!, [{ ...node, key: 'gift-box' }], 'sweets')
    const menus = tradeMenusFor(['sweets'], KIRANA, { sweets: hidden })
    expect(menus[0].tree.flatMap((d) => d.categories).find((c) => c.key === 'gift-box')?.hidden).toBe(true)
    expect(menuTradeOf('building_materials')).toBe('hardware')
    expect(tradeMenusFor(['hardware', 'building_materials'], KIRANA, { hardware: hidden, building_materials: hidden })).toHaveLength(1)
  })
})
