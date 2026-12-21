import { describe, expect, it } from 'vitest'
import { cartAmount } from './stripQty'

describe('whole packs at their own price', () => {
  const coil = { quantity: 90, unitPrice: 32.22, unit: 'metre', bags: 1, packPrice: 2900 }
  it('comes to exactly the pack price', () => {
    expect(cartAmount(coil)).toBe(2900)
    expect(cartAmount({ ...coil, quantity: 270, bags: 3 })).toBe(8700)
  })
  it('follows a rate changed by hand, and loose metres', () => {
    expect(cartAmount({ ...coil, unitPrice: 30 })).toBe(2700)
    expect(cartAmount({ quantity: 12.5, unitPrice: 35, unit: 'metre' })).toBe(437.5)
    expect(cartAmount({ ...coil, packPrice: null })).toBe(2899.8)
  })
})
