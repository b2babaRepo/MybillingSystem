import { describe, expect, it } from 'vitest'
import { costEach, emptyPurchaseRow, isReady, lineTotal, offOf, repeatOf, schemeOf } from './purchaseRow'

const row = (r: Partial<ReturnType<typeof emptyPurchaseRow>>) => ({ ...emptyPurchaseRow(), productId: 'p', ...r })

describe('purchase row', () => {
  it('compounds two discounts and adds GST on what is left', () => {
    const r = row({ quantity: '10', unitCost: '100', discount: '10', disc2: '5', gst: '18' })
    expect(offOf(r)).toBe(14.5)
    expect(lineTotal(r, false)).toBe(855 + 153.9)
  })

  it('takes GST out of a rate typed with it in', () => {
    expect(costEach(row({ unitCost: '118', gst: '18' }), true)).toBe(100)
    expect(costEach(row({ unitCost: '118', gst: '18' }), false)).toBe(118)
  })

  it('needs expiry and MRP for a medicine batch only', () => {
    const r = row({ quantity: '1', unitCost: '5', batchNo: 'B1' })
    expect(isReady(r, true)).toBe(false)
    expect(isReady({ ...r, expiry: '2027-05', mrp: '9' }, true)).toBe(true)
    expect(isReady(r, false)).toBe(true)
  })

  it('finds the same bill number already entered, ignoring case and cancelled bills', () => {
    const entries = [{ kind: 'bill', cancelled: true, note: 'A-1' }, { kind: 'payment', cancelled: false, note: 'a-2' }, { kind: 'bill', cancelled: false, note: 'A-2 ' }]
    expect(repeatOf(entries, 'a-1')).toBeNull()
    expect(repeatOf(entries, ' a-2')).toBe(entries[2])
    expect(repeatOf(entries, '')).toBeNull()
  })
})

describe('supplier scheme', () => {
  it('reads the free goods of the last bill as the smallest scheme', () => {
    expect(schemeOf(50, 2)).toBe('25+1')
    expect(schemeOf(10, 1)).toBe('10+1')
    expect(schemeOf(24, 0)).toBe('')
    expect(schemeOf(2.5, 1)).toBe('')
  })
})
