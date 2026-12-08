import { describe, expect, it } from 'vitest'
import { missingCells, splitList } from './SizeGrid'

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
})
