import { describe, expect, it } from 'vitest'
import { missingCells, mrpForSize, splitList, sizeSetsFor } from './SizeGrid'

describe('size grid', () => {
  it('splits a typed list without repeats', () => {
    expect(splitList('S, m ,M,, L\nXL')).toEqual(['S', 'm', 'L', 'XL'])
  })
  it('lists only the boxes a style is missing, small sizes first', () => {
    const cells = missingCells(['L', 'S', 'M'], ['Red', 'Blue'], [{ size: 'M', colour: 'red' }])
    expect(cells).toEqual([
      { size: 'S', colour: 'Red' }, { size: 'S', colour: 'Blue' }, { size: 'M', colour: 'Blue' },
      { size: 'L', colour: 'Red' }, { size: 'L', colour: 'Blue' },
    ])
  })
  it('uses one box per size when there are no colours', () => {
    expect(missingCells(['30', '28'], [], [{ size: '30', colour: null }])).toEqual([{ size: '28', colour: '' }])
  })
  it('never gives a new size the first pack\'s MRP, but keeps it for another colour of the same size', () => {
    const pack = { size: '1 kg', mrp: 120 }
    expect(mrpForSize('5 kg', '', pack)).toBeNull()
    expect(mrpForSize('5 kg', '560', pack)).toBe(560)
    expect(mrpForSize('1 KG', '', pack)).toBe(120)
    expect(mrpForSize('L', '', { size: null, mrp: 999 })).toBeNull()
  })
})

describe('sizeSetsFor', () => {
  const names = (trades: Parameters<typeof sizeSetsFor>[0]) => sizeSetsFor(trades).map(([n]) => n)
  it('gives clothes and shoe sizes to a clothes shop, ply thickness to a wood shop', () => {
    expect(names(['clothes'])).toEqual(['letters', 'waist', 'shirt', 'kids', 'shoes'])
    expect(names(['woodwork'])).toEqual(['ply'])
    expect(names(['clothes', 'hardware'])).toHaveLength(6)
  })
})
