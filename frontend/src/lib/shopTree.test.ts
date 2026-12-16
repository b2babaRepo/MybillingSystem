import { describe, expect, it } from 'vitest'
import { bestOffer } from './offers'
import { applyPromotions } from './promotions'
import { withAbove } from './shopTree'
import { rollUpSales, groupDrill, groupFor, namesUnder, pathOf, rollupNames, type CategoryRow } from './categories'
import { inKind } from './categoryTree'
import { buildShopMenu, hasShopTree, shopDepartments } from './shopTree'
import type { Product } from './types'

const row = (id: string, name: string, parentId: string | null, sortOrder = 0): CategoryRow => ({
  id, name, parentId, depth: 0, kind: null, sortOrder, isActive: true, items: 0,
  defaultGstRate: null, defaultHsn: null, defaultUnit: null, targetCoverDays: null, slowAfterDays: null,
})
const item = (id: string, name: string, categoryId: string | null, category: string | null = null) => ({ id, name, categoryId, category }) as unknown as Product

const rows = [
  row('mens', "Men's wear", null), row('shirt', 'Shirt', 'mens', 0), row('trouser', 'Trouser', 'mens', 1),
  row('formal', 'Formal', 'shirt'), row('full', 'Full sleeve', 'formal', 0), row('half', 'Half sleeve', 'formal', 1),
  row('tformal', 'Formal', 'trouser'), row('belts', 'Belts', null),
]

describe('shop tree menu', () => {
  it('switches on only once a group sits inside another', () => {
    expect(hasShopTree([row('a', 'Atta', null)])).toBe(false)
    expect(hasShopTree(rows)).toBe(true)
  })

  it('makes top groups the rail, the next level tiles, and everything below chips', () => {
    const products = [item('p1', 'White shirt', 'full'), item('p2', 'Blue shirt', 'half'), item('p3', 'Black trouser', 'tformal'), item('p4', 'Belt', 'belts'), item('p5', 'Loose', null, 'Misc')]
    const menu = buildShopMenu(products, new Map(), rows)
    expect(menu.map((d) => d.department.en)).toEqual(['Belts', "Men's wear", 'More items']) // a group with none inside is its own tab
    const [shirt, trouser] = menu[1].categories
    expect([shirt.category.en, trouser.category.en]).toEqual(['Shirt', 'Trouser'])
    expect(shirt.category.kinds?.map((k) => k.en)).toEqual(['Formal', 'Formal › Full sleeve', 'Formal › Half sleeve'])
    // A type's chip holds its sub-types' items; a sub-type's chip only its own.
    expect(shirt.items.filter((p) => inKind(p, shirt.category, 'shop:formal')).map((p) => p.name)).toEqual(['Blue shirt', 'White shirt'])
    expect(shirt.items.filter((p) => inKind(p, shirt.category, 'shop:full')).map((p) => p.name)).toEqual(['White shirt'])
    // The same name under another parent is its own group.
    expect(trouser.items.map((p) => p.name)).toEqual(['Black trouser'])
    expect(menu[2].categories.map((c) => c.category.en)).toEqual(['Misc'])
  })

  it('gives the online store the same tree, placing items on their tile by name', () => {
    const items = [{ id: 'a', category: 'Full sleeve', categoryId: 'full' }, { id: 'b', category: 'Belts', categoryId: 'belts' }]
    const { tree, items: placed } = shopDepartments(rows, items)
    expect(tree.map((d) => d.en)).toEqual(['Belts', "Men's wear"])
    expect(tree[1].categories.map((c) => [c.en, c.cats])).toEqual([['Shirt', ['Shirt']]]) // Trouser has no items yet, so it stays off
    expect(placed.map((i) => i.category)).toEqual(['Shirt', 'Belts'])
    expect(placed[0].categoryId).toBe('full')
  })

  it('names a nested group by its path, and finds the exact group from a path', () => {
    expect(pathOf(rows, 'full')).toBe("Men's wear › Shirt › Formal › Full sleeve")
    expect(groupFor(rows, "Men's wear › Trouser › Formal")?.id).toBe('tformal')
    expect(groupFor(rows, "men's wear›shirt›formal")?.id).toBe('formal')
    expect(groupFor(rows, 'Belts')?.id).toBe('belts')
  })

  it('drills down the groups on the Items screen, a group covering everything below it', () => {
    const ids = ['full', 'half', 'tformal', 'belts']
    const top = groupDrill(rows, ids, null)
    expect(top.children.map((c) => [c.row.name, c.count])).toEqual([["Men's wear", 3], ['Belts', 1]])
    const shirt = groupDrill(rows, ids, 'shirt')
    expect(shirt.crumbs.map((c) => c.name)).toEqual(["Men's wear", 'Shirt'])
    expect(shirt.children.map((c) => c.row.name)).toEqual(['Formal'])
    expect([...shirt.covers!].sort()).toEqual(['formal', 'full', 'half', 'shirt'])
  })

  it('rolls report filters up through the groups by name', () => {
    expect([...namesUnder(rows, 'Shirt')].sort()).toEqual(['Formal', 'Full sleeve', 'Half sleeve', 'Shirt'])
    expect(rollupNames(rows, ['Full sleeve'])).toEqual(expect.arrayContaining(["Men's wear", 'Shirt', 'Formal', 'Full sleeve']))
  })

  it('lets an offer on a group cover the items in the groups inside it', () => {
    const [shirt, belt] = withAbove([
      { id: 'p1', category: 'Full sleeve', categoryId: 'full', sellingPrice: 1000 },
      { id: 'p2', category: 'Belts', categoryId: 'belts', sellingPrice: 500 },
    ], rows)
    expect(shirt.above).toEqual(['Formal', 'Shirt', "Men's wear"])
    const now = Date.parse('2026-12-15T06:00:00Z')
    const offer = { id: 'o', name: 'Shirt sale', kind: 'percent', value: 20, scope: 'category', category: 'shirt', productIds: [],
      startsAt: '2026-12-01T00:00:00Z', endsAt: '2026-12-31T00:00:00Z', stoppedAt: null } as never
    expect(bestOffer([offer], shirt, now)?.id).toBe('o')
    expect(bestOffer([offer], belt, now)).toBeNull()
    const priced = applyPromotions([{ productId: 'p1', category: 'Full sleeve', regular: 1000, quantity: 1, above: shirt.above }], [offer], new Date(now))
    expect(priced.parts[0][0].unitPrice).toBe(800)
  })

  it('rolls sales up the tree a level at a time', () => {
    const sales = [
      { key: 'Full sleeve', name: 'Full sleeve', sales: 600, quantity: 3, profit: 100 },
      { key: 'Half sleeve', name: 'Half sleeve', sales: 300, quantity: 2, profit: 50 },
      { key: 'Shirt', name: 'Shirt', sales: 100, quantity: 1, profit: null },
      { key: 'Belts', name: 'Belts', sales: 200, quantity: 1, profit: 20 },
      { key: 'Loose', name: 'Loose', sales: 50, quantity: 1, profit: null },
    ]
    const top = rollUpSales(rows, sales, null)
    expect(top.lines.map((l) => [l.name, l.sales, l.inside])).toEqual([["Men's wear", 1000, true], ['Belts', 200, false], ['Loose', 50, false]])
    expect(top.lines[0].profit).toBe(150)
    const shirt = rollUpSales(rows, sales, 'shirt')
    expect(shirt.crumbs.map((c) => c.name)).toEqual(["Men's wear", 'Shirt'])
    expect(shirt.lines.map((l) => [l.name, l.sales, l.id])).toEqual([['Formal', 900, 'formal'], ['Shirt', 100, null]])
  })

  it('places a sales line by its group id when the report gives one', () => {
    const twins: CategoryRow[] = [...rows, { ...rows.find((r) => r.id === 'formal')!, id: 'tformal2', parentId: 'belts' }]
    const sales = [{ key: 'tformal2', name: 'Formal', sales: 400, quantity: 2, profit: null }]
    expect(rollUpSales(twins, sales, null).lines.map((l) => [l.name, l.sales])).toEqual([['Belts', 400]])
  })

  it('lets an offer on a brand cover that brand only, whatever its group', () => {
    const now = Date.parse('2026-12-15T06:00:00Z')
    const offer = { id: 'b', name: 'Aashirvaad week', kind: 'percent', value: 10, scope: 'brand', brand: 'Aashirvaad', category: null, productIds: [],
      startsAt: '2026-12-01T00:00:00Z', endsAt: '2026-12-31T00:00:00Z', stoppedAt: null } as never
    expect(bestOffer([offer], { id: 'a', category: 'Atta', sellingPrice: 300, manufacturer: 'AASHIRVAAD ' }, now)?.id).toBe('b')
    expect(bestOffer([offer], { id: 'p', category: 'Atta', sellingPrice: 300, manufacturer: 'Pillsbury' }, now)).toBeNull()
    const priced = applyPromotions([{ productId: 'a', category: 'Salt', regular: 300, quantity: 1, brand: 'Aashirvaad' }], [offer], new Date(now))
    expect(priced.parts[0][0].unitPrice).toBe(270)
  })
})
