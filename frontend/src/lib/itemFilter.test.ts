import { describe, expect, it } from 'vitest'
import type { CategoryRow } from './categories'
import { categoryScope, facets, matchesFilter, styleStatus, NO_FILTER, type ItemFilter } from './itemFilter'
import type { Product } from './types'

const p = (name: string, size: string | null, colour: string | null, stock: number, more: Partial<Product> = {}) =>
  ({ id: name, name, size, colour, stock, isLow: stock <= 0, category: 'Packed rice', manufacturer: 'Demo', ...more }) as Product
const items = [
  p('Basmati 1R', '1 kg', 'Regular', 12), p('Basmati 1P', '1KG', 'Premium', 0), p('Basmati 5R', '5 kg', 'Regular', 4), p('Basmati 5P', '5 kg', 'premium', 3),
  p('Atta 1', '1000 g', null, 20, { category: 'Flour' }), p('Atta 5', '5 kg', null, 2, { category: 'Flour', isLow: true, manufacturer: null }),
]
const f = (more: Partial<ItemFilter>): ItemFilter => ({ ...NO_FILTER, ...more })
const valuesIn = (list: Product[], filter: ItemFilter, scope: string[] | null, type: string) => facets(list, filter, scope).find((x) => x.type === type)?.values ?? []
const names = (filter: ItemFilter, scope: string[] | null = null) => items.filter((x) => matchesFilter(x, filter, scope)).map((x) => x.name)
const counts = (filter: ItemFilter, type: string) => valuesIn(items, filter, null, type).map((v) => `${v.label} ${v.count}`)

describe('matchesFilter', () => {
  it('takes any value within a type and needs every type, on the same item', () => {
    expect(names(f({ ticks: { '@size': ['1000g'] } }))).toEqual(['Basmati 1R', 'Basmati 1P', 'Atta 1'])
    expect(names(f({ ticks: { '@size': ['1000g', '5000g'], '@colour': ['PREMIUM'] } }))).toEqual(['Basmati 1P', 'Basmati 5P'])
    expect(names(f({ state: 'low', ticks: { '@size': ['5000g'] } }))).toEqual(['Atta 5'])
    expect(names(f({ state: 'out', ticks: { '@size': ['5000g'] } }))).toEqual([])
    expect(names(f({ ticks: { '@brand': ['DEMO'], '@size': ['5000g'] } }))).toEqual(['Basmati 5R', 'Basmati 5P'])
  })
})

describe('facets', () => {
  it('counts each value without its own type’s ticks, one value per real size', () => {
    expect(counts(f({ ticks: { '@size': ['1000g'], '@colour': ['PREMIUM'] } }), '@size')).toEqual(['1 kg 1', '5 kg 1'])
    expect(counts(f({ ticks: { '@size': ['1000g'], '@colour': ['PREMIUM'] } }), '@colour')).toEqual(['Premium 1', 'Regular 1'])
  })
  it('shows the spelling most items use', () => {
    expect(valuesIn([p('a', '1kg', null, 1), p('b', '1 kg', null, 1), p('c', '1 kg', null, 1)], f({}), null, '@size')).toEqual([{ key: '1000g', label: '1 kg', count: 3 }])
  })
  it('offers only the values in the chosen category, plus any ticked one', () => {
    expect(valuesIn(items, f({}), ['Flour'], '@colour')).toEqual([])
    expect(valuesIn(items, f({ ticks: { '@colour': ['PREMIUM'] } }), ['Flour'], '@colour')).toEqual([{ key: 'PREMIUM', label: 'Premium', count: 0 }])
  })
})

describe('named types', () => {
  const rice = (name: string, size: string, colour: string) => p(name, size, colour, 1, { sizeLabel: 'Pack Weight', colourLabel: 'Grade' })
  const list = [rice('Rice 1P', '1 kg', 'Premium'), rice('Rice 5R', '5 kg', 'Regular'), p('Dal', 'Premium', null, 1, { sizeLabel: 'grade' }), p('Shirt', 'L', 'Red', 1, { sizeLabel: 'Size' }), p('Jeans', '32', 'Blue', 1)]
  it('keeps one type per name, wherever a style keeps it, and Size typed by hand is the plain Size', () => {
    expect(facets(list, NO_FILTER, null).map((x) => [x.type, x.name, x.values.map((v) => `${v.label} ${v.count}`)])).toEqual([
      ['@size', '', ['L 1', '32 1']], ['@colour', '', ['Blue 1', 'Red 1']],
      ['GRADE', 'Grade', ['Premium 2', 'Regular 1']], ['PACK WEIGHT', 'Pack Weight', ['1 kg 1', '5 kg 1']], ['@brand', '', ['Demo 5']],
    ])
    expect(list.filter((x) => matchesFilter(x, f({ ticks: { GRADE: ['PREMIUM'] } }), null)).map((x) => x.name)).toEqual(['Rice 1P', 'Dal'])
    expect(list.filter((x) => matchesFilter(x, f({ ticks: { GRADE: ['PREMIUM'], 'PACK WEIGHT': ['5000g'] } }), null))).toEqual([])
  })
})

describe('categoryScope', () => {
  const row = (id: string, name: string, parentId: string | null) => ({ id, name, parentId }) as CategoryRow
  it('includes every category underneath', () => {
    const rows = [row('3', 'Basmati', '2'), row('2', 'Packed rice', '1'), row('1', 'Grocery', null), row('4', 'Soap', null)]
    expect(names(f({}), categoryScope(rows, 'grocery'))).toHaveLength(4)
    expect(categoryScope(rows, 'Grocery')).toEqual(['Grocery', 'Basmati', 'Packed rice', 'Grocery'])
    expect(categoryScope(rows, null)).toBeNull()
    expect(categoryScope(undefined, 'New')).toEqual(['New'])
  })
})

describe('styleStatus', () => {
  it('finds the empty variant a healthy total hides, and skips uncounted ones', () => {
    const s = styleStatus([...items.slice(0, 4), p('Loose', null, null, 0, { uncounted: true })])
    expect([s.counted, s.out.map((x) => x.name), s.low.length]).toEqual([4, ['Basmati 1P'], 0])
  })
})
