import { describe, expect, it } from 'vitest'
import { billProfit } from './billProfit'

describe('billProfit', () => {
  it('takes cost from the price, and GST too on a tax invoice', () => {
    const lines = [{ quantity: 2, unitPrice: 118, cost: 80, gstRate: 18 }, { quantity: 1, unitPrice: 50, cost: 40, gstRate: 0 }]
    expect(billProfit(lines, true)).toEqual({ profit: 50, percent: 20, uncosted: 0 })
    expect(billProfit(lines, false).profit).toBe(86)
  })

  it('leaves out lines with no cost or a mistyped one, and says how many', () => {
    const r = billProfit([{ quantity: 1, unitPrice: 10, cost: null, gstRate: null }, { quantity: 1, unitPrice: 10, cost: 500, gstRate: null }, { quantity: 1, unitPrice: 10, cost: 12, gstRate: null }], false)
    expect(r).toEqual({ profit: -2, percent: -20, uncosted: 2 })
    expect(billProfit([], false).percent).toBeNull()
  })
})
