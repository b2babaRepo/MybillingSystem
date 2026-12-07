import { describe, expect, it } from 'vitest'
import { billTotals } from './BillTotalsBox'

describe('billTotals', () => {
  it('splits a GST-inclusive bill into goods and CGST + SGST', () => {
    // Marg's cash sale: 2 strips at ₹34, 12% GST in the price.
    expect(billTotals([{ amount: 68, gstRate: 12, includesGst: true }], false)).toEqual({ goods: 60.72, discount: 0, cgst: 3.64, sgst: 3.64, igst: 0, total: 68 })
  })

  it('puts all the tax in IGST for another state', () => {
    // The purchase TP-101: 10 strips at ₹25 + 12% IGST.
    expect(billTotals([{ amount: 280, gstRate: 12, includesGst: true }], true)).toMatchObject({ goods: 250, igst: 30, cgst: 0, total: 280 })
  })

  it('adds GST on top when the amount is before tax', () => {
    expect(billTotals([{ amount: 100, gstRate: 5, includesGst: false, discount: 10 }], false)).toMatchObject({ goods: 100, discount: 10, cgst: 2.5, sgst: 2.5, total: 105 })
  })
})
