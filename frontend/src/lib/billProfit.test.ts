import { describe, expect, it } from 'vitest'
import { billProfit } from './billProfit'

describe('billProfit', () => {
  it('takes GST out of the price and counts only costed lines', () => {
    const p = billProfit([{ quantity: 2, unitPrice: 105, cost: 80, gstRate: 5 }, { quantity: 1, unitPrice: 50, cost: null, gstRate: null }])!
    expect(p).toEqual({ profit: 40, percent: 20, uncosted: 50 })
  })
  it('shows a loss and adds the round-off', () => {
    expect(billProfit([{ quantity: 1, unitPrice: 90, cost: 100, gstRate: 0 }], -0.5)!.profit).toBe(-10.5)
  })
  it('has nothing to say with no costs', () => {
    expect(billProfit([{ quantity: 1, unitPrice: 90, cost: null, gstRate: 0 }])).toBeNull()
  })
})
