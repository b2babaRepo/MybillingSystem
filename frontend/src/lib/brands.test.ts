import { describe, expect, it } from 'vitest'
import { brandInName, packInName, pricePerBase } from './brands'

describe('brandInName', () => {
  const brands = ['Aashirvaad', 'Tata', 'Tata Sampann', 'Pillsbury', 'Fortune']
  it('finds a brand the name contains as whole words, whatever the case', () => {
    expect(brandInName('Aashirvaad atta 10 kg', brands)).toBe('Aashirvaad')
    expect(brandInName('PILLSBURY chakki atta', brands)).toBe('Pillsbury')
  })
  it('takes the longest of several', () => {
    expect(brandInName('Tata Sampann toor dal 1kg', brands)).toBe('Tata Sampann')
  })
  it('ignores part words and names without a brand', () => {
    expect(brandInName('Fortunes cookies', brands)).toBeNull()
    expect(brandInName('Loose toor dal', brands)).toBeNull()
  })
})

describe('packInName', () => {
  it('reads the pack the name states', () => {
    expect(packInName('Aashirvaad atta 5 kg')).toEqual({ size: 5, unit: 'kg' })
    expect(packInName('Amul taaza 500ml')).toEqual({ size: 500, unit: 'ml' })
    expect(packInName('Fortune oil 1 Ltr')).toEqual({ size: 1, unit: 'litre' })
    expect(packInName('Parle-G 250 gm')).toEqual({ size: 250, unit: 'g' })
  })
  it('says nothing when there is no pack in the name', () => {
    expect(packInName('Loose toor dal')).toBeNull()
    expect(packInName('Size 42 shirt')).toBeNull()
  })
  it('works out the price per kg or litre', () => {
    expect(pricePerBase(265, 5, 'kg')).toEqual({ price: 53, unit: 'kg' })
    expect(pricePerBase(30, 500, 'ml')).toEqual({ price: 60, unit: 'litre' })
    expect(pricePerBase(0, 5, 'kg')).toBeNull()
  })
})
