import { describe, expect, it } from 'vitest'
import { addValues, BLANK, variantItems, variantProblems, type VariantInput } from './variantForm'

const cells = [{ size: '1 kg', colour: 'Regular' }, { size: '1 kg', colour: 'Premium' }, { size: '5 kg', colour: 'Regular' }]
const row = (more: Partial<VariantInput>): VariantInput => ({ ...BLANK, ...more })
const none = () => false

describe('addValues', () => {
  it('adds typed values once each', () => {
    expect(addValues(['1 kg'], '5  kg, 1 KG,, 10 kg')).toEqual(['1 kg', '5 kg', '10 kg'])
  })
})

describe('variantProblems', () => {
  const check = (inputs: Record<string, VariantInput>, price = '', taken: (c: string) => boolean = none) => Object.fromEntries(variantProblems(cells, inputs, { price }, taken))
  it('needs a price for each ticked variant, its own or the one for all', () => {
    expect(check({ '1 KG|REGULAR': row({ price: '110' }), '5 KG|REGULAR': row({ off: true }) })).toEqual({ '1 KG|PREMIUM': 'price' })
    expect(check({}, '110')).toEqual({})
  })
  it('catches an MRP below the price, a bad number and a wrong or repeated barcode', () => {
    expect(check({ '1 KG|REGULAR': row({ mrp: '100' }), '1 KG|PREMIUM': row({ stock: 'ten' }), '5 KG|REGULAR': row({ barcode: '8901234567897' }) }, '110'))
      .toEqual({ '1 KG|REGULAR': 'mrp', '1 KG|PREMIUM': 'number', '5 KG|REGULAR': 'barcode' })
    const same = row({ barcode: '8901234567890' })
    expect(check({ '1 KG|REGULAR': same, '1 KG|PREMIUM': same }, '110')).toEqual({ '1 KG|REGULAR': 'barcodeUsed', '1 KG|PREMIUM': 'barcodeUsed' })
    expect(check({ '1 KG|REGULAR': same, '1 KG|PREMIUM': { ...same, off: true } }, '110')).toEqual({})
    expect(check({ '1 KG|REGULAR': same }, '110', (c) => c === '8901234567890')).toEqual({ '1 KG|REGULAR': 'barcodeUsed' })
  })
})

describe('variantItems', () => {
  it('makes one item per ticked variant and never gives one pack another’s MRP', () => {
    const items = variantItems('Basmati Rice', cells, { '1 KG|REGULAR': row({ mrp: '120', stock: '12', barcode: '8901234567890' }), '1 KG|PREMIUM': row({ off: true }), '5 KG|REGULAR': row({ price: '520', cost: '450' }) },
      { price: '110', cost: '90' }, { unit: 'packet', category: 'Rice', reorderLevel: null, sizeLabel: 'Pack Weight' })
    expect(items).toEqual([
      { unit: 'packet', category: 'Rice', reorderLevel: null, sizeLabel: 'Pack Weight', name: 'Basmati Rice 1 kg Regular', styleName: 'Basmati Rice', size: '1 kg', colour: 'Regular', sellingPrice: 110, costPrice: 90, openingStock: 12, mrp: 120, barcode: '8901234567890' },
      { unit: 'packet', category: 'Rice', reorderLevel: null, sizeLabel: 'Pack Weight', name: 'Basmati Rice 5 kg Regular', styleName: 'Basmati Rice', size: '5 kg', colour: 'Regular', sellingPrice: 520, costPrice: 450, openingStock: null, mrp: null, barcode: null },
    ])
  })
})
