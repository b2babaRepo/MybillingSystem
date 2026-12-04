import { describe, expect, it } from 'vitest'
import { applyRule, lineClaim, priceSupport, type ClaimHint } from './claimMath'

const support = { id: 'r', name: 'Price support', type: 'price_difference' as const, percent: null, perUnit: null, buyQty: null, freeQty: null }

describe('claim math (same as the server and the Diversey claim sheet)', () => {
  it('matches the October claim sheet', () => {
    expect(priceSupport(1889.28, 2.5, 2575, 2781, 8)).toBe(2092.16)
    expect(priceSupport(1329.12, 5, 1759, 1899, 8)).toBe(2681.05)
    expect(priceSupport(1924.56, 2, 2619, 2828, 8)).toBe(1696.81)
  })

  it('gives nothing at or above the list price', () => {
    expect(priceSupport(2781, 1, 2575, 2781, 8)).toBe(0)
    expect(priceSupport(2780, 1, 2575, 2781, 8)).toBe(17.4)
  })

  it('works the other kinds', () => {
    expect(applyRule({ ...support, type: 'flat_percent', percent: 3 }, 100, 10, null, null, 0)).toBe(30)
    expect(applyRule({ ...support, type: 'per_unit', perUnit: 20 }, 500, 10, null, null, 0)).toBe(200)
    expect(applyRule({ ...support, type: 'free_goods', buyQty: 10, freeQty: 1 }, 100, 25, 80, null, 0)).toBe(160)
    expect(applyRule(support, 100, 1, 90, null, 8)).toBeNull()
  })

  it('shows the claim per unit and the margin after it', () => {
    const hint: ClaimHint = { productId: 'p', supplierId: 's', company: 'Diversey', dp: 2575, listPrice: 2781, margin: 8, rules: [support] }
    // Sold at 1889.28 × 2: claim 1673.72 (836.86 a unit); margin (1889.28 − 2575) × 2 + 1673.72 = 302.28.
    expect(lineClaim(hint, 1889.28, 2)).toEqual({ claim: 1673.72, perUnit: 836.86, marginAfter: 302.28 })
    expect(lineClaim(hint, 2900, 1)).toBeNull()
  })
})
