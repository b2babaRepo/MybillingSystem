import { describe, expect, it } from 'vitest'
import { rankItems } from './counterSearch'
import type { Product } from './types'

const item = (name: string, extra: Partial<Product> = {}): Product =>
  ({ id: name, name, category: null, unit: 'piece', sellingPrice: 10, costPrice: null, stock: 5, reorderLevel: null, ...extra }) as Product

const items = [
  item('Aashirvaad Atta 5 kg', { category: 'Flour', nameHi: 'आशीर्वाद आटा 5 kg' }),
  item('Atta Noodles', { category: 'Noodles' }),
  item('Tata Salt 1 kg', { category: 'Salt', barcode: '101' }),
  item('Sugar 1 kg', { category: 'Sugar', stock: 0 }),
]

describe('rankItems', () => {
  it('puts a name that starts with the text before one with a word that starts with it', () => {
    expect(rankItems(items, 'atta', null).map((p) => p.name)).toEqual(['Atta Noodles', 'Aashirvaad Atta 5 kg'])
  })
  it('finds an item by its short code first', () => {
    expect(rankItems(items, '101', null)[0].name).toBe('Tata Salt 1 kg')
  })
  it('matches the Hindi name', () => {
    expect(rankItems(items, 'आटा', null)[0].name).toBe('Aashirvaad Atta 5 kg')
  })
  it('forgives missing letters when nothing else matches', () => {
    expect(rankItems(items, 'ashrvd', null)[0].name).toBe('Aashirvaad Atta 5 kg')
  })
  it('keeps to the chosen category, and lists it with no text', () => {
    expect(rankItems(items, '', 'Salt').map((p) => p.name)).toEqual(['Tata Salt 1 kg'])
    expect(rankItems(items, 'atta', 'Noodles').map((p) => p.name)).toEqual(['Atta Noodles'])
  })
  it('finds every brand of a medicine by its salt', () => {
    const meds = [item('Dolo 650', { salt: 'Paracetamol 650 mg' }), item('Calpol 650', { salt: 'Paracetamol 650 mg' }), item('Crocin Cold')]
    expect(rankItems(meds, 'paracetamol', null).map((p) => p.name)).toEqual(['Calpol 650', 'Dolo 650'])
  })
  it('matches words in any order, as a customer says them', () => {
    const shirts = ['Cotton shirt Red M', 'Cotton shirt Red L', 'Cotton shirt Blue M'].map((n) => item(n))
    expect(rankItems(shirts, 'shirt m red', null).map((p) => p.name)).toEqual(['Cotton shirt Red M'])
  })
  it('shows nothing for an empty box', () => {
    expect(rankItems(items, '', null)).toEqual([])
  })
})
