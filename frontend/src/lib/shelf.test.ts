import { describe, expect, it } from 'vitest'
import { matchesFilter, NO_FILTER } from './itemFilter'
import { claimsGst, isOut, withoutShelf } from './shelf'
import type { Product } from './types'

const p = (name: string, stock: number, more: Partial<Product> = {}) => ({ id: name, name, stock, reorderLevel: null, isLow: stock <= 0, ...more }) as Product

describe('a shop that bills what it orders in', () => {
  const items = [p('Plough', -1), p('Rotavator', 0), p('Belt', 1, { reorderLevel: 2 }), p('Oil', 5, { reorderLevel: 2 })]
  it('has no item out, and low only at a level it set', () => {
    expect(items.filter(isOut).map((x) => x.name)).toEqual(['Plough', 'Rotavator'])
    const farm = withoutShelf(items)
    expect(farm.filter(isOut)).toEqual([])
    expect(farm.filter((x) => x.isLow).map((x) => x.name)).toEqual(['Belt'])
    expect(farm.filter((x) => matchesFilter(x, { ...NO_FILTER, state: 'low' }, null)).map((x) => x.name)).toEqual(['Belt'])
    // The count itself is left as it is.
    expect(farm.map((x) => x.stock)).toEqual([-1, 0, 1, 5])
  })
})

it('claims GST only when registered and not on composition', () => {
  expect(claimsGst({ gstin: '27AAPFU0939F1ZV' })).toBe(true)
  expect(claimsGst({ gstin: '27AAPFU0939F1ZV', gstComposition: true })).toBe(false)
  expect(claimsGst({ gstin: null })).toBe(false)
  expect(claimsGst(undefined)).toBe(false)
})
