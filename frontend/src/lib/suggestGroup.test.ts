import { describe, expect, it } from 'vitest'
import { suggestGroup } from './categories'

const items = [
  { name: 'Tata salt 1 kg', categoryId: 'salt', manufacturer: 'Tata' },
  { name: 'Saffola salt', categoryId: 'salt', manufacturer: 'Saffola' },
  { name: 'Tata tea gold 250 g', categoryId: 'tea', manufacturer: 'Tata' },
  { name: 'Red label tea', categoryId: 'tea', manufacturer: 'Brooke Bond' },
  { name: 'Loose item', categoryId: null },
]

describe('suggestGroup', () => {
  it('picks the group whose items share words with the name', () => {
    expect(suggestGroup('Catch salt 500 g', items)).toBe('salt')
    expect(suggestGroup('Wagh Bakri tea 1 kg', items)).toBe('tea')
  })
  it("doesn't go by the brand alone", () => {
    expect(suggestGroup('Tata sampann dal', items)).toBeNull()
  })
  it('stays quiet when nothing is close, or the name is only a size', () => {
    expect(suggestGroup('Parle G biscuit', items)).toBeNull()
    expect(suggestGroup('1 kg', items)).toBeNull()
  })
  it('picks the closest item\'s group, not the biggest group', () => {
    const shop = [
      ...['Toor dal', 'Moong dal', 'Chana dal', 'Basmati rice', 'Atta loose'].map((n) => ({ name: n, categoryId: 'top' })),
      { name: 'Aashirvaad multigrain atta', categoryId: 'multigrain', manufacturer: 'Aashirvaad' },
      { name: 'Pillsbury atta 5 kg', categoryId: 'top', manufacturer: 'Pillsbury' },
    ]
    expect(suggestGroup('Pillsbury multigrain atta 5 kg', shop)).toBe('multigrain')
  })
  it('lets two shared words beat one unbranded brand name', () => {
    const shop = [
      { name: 'Aashirvaad whole wheat 10 kg', categoryId: 'wheat', manufacturer: 'Aashirvaad' },
      { name: 'Pillsbury whole wheat 5 kg', categoryId: 'wheat', manufacturer: 'Pillsbury' },
      { name: 'Ashirvaad whole wheat 5 kg', categoryId: 'wheat' },
      { name: 'Fortune mustard oil 1 L', categoryId: 'oil' },
    ]
    expect(suggestGroup('Fortune whole wheat atta', shop)).toBe('wheat')
  })
  it("doesn't go by a word that is in many items", () => {
    const shop = Array.from({ length: 6 }, (_, i) => ({ name: `Special item ${i}`, categoryId: `g${i % 3}` }))
    expect(suggestGroup('Special qwerty', shop)).toBeNull()
  })
  it('reads Hindi names too', () => {
    expect(suggestGroup('हल्दी पाउडर', [{ name: 'हल्दी 100 ग्राम', categoryId: 'masala' }])).toBe('masala')
  })
})
