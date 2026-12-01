import { describe, expect, it } from 'vitest'
import { buildMenu, categoryOf, kindOf } from './categoryTree'
import type { Product } from './types'

const item = (name: string, category: string | null, extra: Partial<Product> = {}): Product =>
  ({ id: name, name, category, unit: 'kg', sellingPrice: 100, costPrice: null, stock: 5, reorderLevel: null, isLow: false, ...extra }) as Product

describe('categoryTree', () => {
  it("a kirana shop's other trades keep their own categories instead of one Other tile", () => {
    const kirana = ['Toor dal', 'Moong dal', 'Chana dal', 'Masoor dal', 'Basmati rice', 'Sona masoori rice'].map((n) => item(n, null))
    const others = [item('Cotton shirt', 'Clothes'), item('Paracetamol 500', 'Medicines'), item('LED bulb 9W', 'Electrical'), item('Mystery thing', null)]
    const more = buildMenu([...kirana, ...others], new Map()).find((d) => d.department.key === 'other')!
    expect(more.categories.map((c) => c.category.en)).toEqual(['Clothes', 'Electrical', 'Medicines', 'Other'])
  })

  it('splits the merged atta, rice and dal group by the name', () => {
    expect(categoryOf(item('तूर दाल', 'आटा, चावल, दाल')).key).toBe('dal')
    expect(categoryOf(item('Basmati rice', 'आटा, चावल, दाल')).key).toBe('rice')
    expect(categoryOf(item('Aashirvaad Atta', 'आटा, चावल, दाल')).key).toBe('atta')
    expect(categoryOf(item('Maggi Masala Noodles', 'इंस्टेंट, नाश्ता')).key).toBe('noodles')
    expect(categoryOf(item('Tata Tea Gold', 'चाय, कॉफ़ी, दूध')).key).toBe('tea')
    expect(categoryOf(item('Nescafe Classic', 'चाय, कॉफ़ी, दूध')).key).toBe('coffee')
    // The store has only the shop's (often Hindi) name, so brands need their Hindi spelling too.
    expect(categoryOf(item('दावत रोज़ाना 1 kg', 'आटा, चावल, दाल')).key).toBe('rice')
    expect(categoryOf(item('मोगरा 1 kg', 'आटा, चावल, दाल')).key).toBe('rice')
    expect(categoryOf(item('फुटाना 250 g', 'आटा, चावल, दाल')).key).toBe('dal')
  })

  it('places a typed item by its name words, else under Other', () => {
    expect(categoryOf(item('Kaju 250 g', null)).key).toBe('dryfruit')
    expect(categoryOf(item('Moong dal loose', 'My stuff')).key).toBe('dal')
    expect(categoryOf(item('Umbrella', null)).key).toBe('other')
    expect(categoryOf(item('Sandal soap', null)).key).not.toBe('dal')
  })

  it('finds the kind chip inside a category', () => {
    const dal = categoryOf(item('Toor dal', 'आटा, चावल, दाल'))
    expect(kindOf(item('Toor dal', null), dal)).toBe('toor')
    expect(kindOf(item('मूंग दाल धुली', null), dal)).toBe('moong')
  })

  it('shows every type, even empty ones, most sold first', () => {
    const menu = buildMenu([item('Chana dal', 'आटा, चावल, दाल'), item('Toor dal', 'आटा, चावल, दाल'), item('Jeera', 'मसाले')], new Map([['Toor dal', 1]]))
    expect(menu.length).toBeGreaterThan(2)
    expect(menu.filter((d) => d.categories.some((c) => c.items.length)).map((d) => d.department.key)).toEqual(['staples', 'masala'])
    expect(menu[0].categories.filter((c) => c.items.length).map((c) => c.category.key)).toEqual(['dal'])
    expect(menu[0].categories.find((c) => c.category.key === 'dal')!.items.map((p) => p.name)).toEqual(['Toor dal', 'Chana dal'])
  })

  it('falls back to the shop’s own categories for another trade', () => {
    const menu = buildMenu([item('Shirt', 'Men · Shirts'), item('Saree', 'Women · Sarees')], new Map())
    expect(menu).toHaveLength(1)
    expect(menu[0].categories.map((c) => c.category.en)).toEqual(['Men · Shirts', 'Women · Sarees'])
  })
})
