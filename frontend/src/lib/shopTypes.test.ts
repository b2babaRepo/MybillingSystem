import { describe, expect, it } from 'vitest'
import { LIST_TRADES, sendsToSites, SHOP_TYPES, shopTypes } from './reports'
import { SHOP_KINDS } from './tradeLook'

describe('hardware and paint are one kind of shop', () => {
  it('has the lists and tools of both, each once', () => {
    expect(shopTypes({ type: 'hardware' })).toEqual(['hardware', 'paint'])
    expect(shopTypes({ type: 'hardware', extraTypes: ['paint', 'electrical'] })).toEqual(['hardware', 'paint', 'electrical'])
    expect(shopTypes({ type: 'electrical', extraTypes: ['hardware'] })).toEqual(['electrical', 'hardware', 'paint'])
  })
  it('a shop kept as paint works the same', () => {
    expect(shopTypes({ type: 'paint' })).toEqual(['hardware', 'paint'])
    expect(sendsToSites('paint')).toBe(true)
  })
  it('is offered once, while the platform still keeps two item lists', () => {
    expect(SHOP_TYPES).not.toContain('paint')
    expect(SHOP_KINDS).not.toContain('paint')
    expect(LIST_TRADES.filter((x) => x === 'hardware' || x === 'paint')).toEqual(['hardware', 'paint'])
  })
  it('leaves other shops alone', () => {
    expect(shopTypes({ type: 'clothes' })).toEqual(['clothes'])
    expect(shopTypes()).toEqual(['kirana'])
  })
})
