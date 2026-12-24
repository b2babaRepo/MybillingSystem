import { describe, expect, it } from 'vitest'
import { readFind } from './findBox'

const cats = ['Paint', 'Paint brushes', 'Fasteners']

describe('what the search box holds', () => {
  it('reads a name and a quantity before it', () => {
    expect(readFind('enamel', cats)).toEqual({ mode: 'item', quantity: null, category: null, query: 'enamel' })
    expect(readFind('3*enamel', cats)).toMatchObject({ mode: 'item', quantity: 3, query: 'enamel' })
    expect(readFind('2.5*890123456789', cats)).toMatchObject({ quantity: 2.5, query: '890123456789' })
  })
  it('reads a customer', () => {
    expect(readFind('@ram', cats)).toMatchObject({ mode: 'customer', query: 'ram' })
  })
  it('chooses a category, then searches in it', () => {
    expect(readFind('/pa', cats)).toMatchObject({ mode: 'category', query: 'pa' })
    expect(readFind('/Paint brushes ', cats)).toMatchObject({ mode: 'item', category: 'Paint brushes', query: '' })
    expect(readFind('/Paint brushes 4*flat', cats)).toMatchObject({ category: 'Paint brushes', quantity: 4, query: 'flat' })
    expect(readFind('/fas bolt', cats)).toMatchObject({ category: 'Fasteners', query: 'bolt' })
  })
  it('an unknown category still searches the words', () => {
    expect(readFind('/zzz bolt', cats)).toMatchObject({ mode: 'item', category: null, query: 'bolt' })
  })
})
