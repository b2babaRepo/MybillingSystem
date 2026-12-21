import { describe, expect, it } from 'vitest'
import { inPacks, packOf } from './packs'

const t = (key: string, o?: { count: number }) => (key === 'bag.inBags' ? `${o!.count} bags` : `${key.replace('units.', '')}${o!.count === 1 ? '' : 's'}`)

describe('what whole packs are called', () => {
  it('says coils for wire, cartons for pieces, bags for grain', () => {
    expect([inPacks(1, 'metre', t), inPacks(2, 'metre', t), inPacks(2, 'piece', t), inPacks(3, 'kg', t)]).toEqual(['1 coil', '2 coils', '2 cartons', '3 bags'])
  })
  it("uses the item's own word when it has one", () => {
    expect(packOf('metre', 'box')).toBe('box')
    expect(inPacks(2, 'piece', t, 'strip')).toBe('2 strips')
  })
})
