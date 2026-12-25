import { describe, expect, it } from 'vitest'
import { inUnits, costEach, emptyPurchaseRow, isReady, lineTotal, offOf, partScheme, repeatOf, schemeOf } from './purchaseRow'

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

  it('charges 4 on an 11+1 scheme at 11/12 of the rate, as the distributor printed it', () => {
    const r = row({ quantity: '4', unitCost: '96.75', discount: '7', gst: '5', scheme: '11+1' })
    const part = partScheme(r)
    expect(part).toEqual({ share: '11/12', disc2: '8.33' })
    expect(lineTotal({ ...r, disc2: part!.disc2 }, false)).toBeCloseTo(346.42, 2)
  })

  it('offers no part scheme once a whole one is earned, or a second discount is typed', () => {
    expect(partScheme(row({ quantity: '11', scheme: '11+1' }))).toBeNull()
    expect(partScheme(row({ quantity: '4', scheme: '11+1', disc2: '5' }))).toBeNull()
    expect(partScheme(row({ quantity: '4' }))).toBeNull()
  })
})

describe('a row typed by the box', () => {
  const row = { ...emptyPurchaseRow(), quantity: '2', free: '1', unitCost: '120' }
  it('is kept in strips at the strip rate', () => expect(inUnits({ ...row, per: 'pack' }, 10, 120)).toEqual({ quantity: 20, free: 10, rate: 12 }))
  it('stays as typed in strips, and for an item with no box size', () => {
    expect(inUnits(row, 10, 120)).toEqual({ quantity: 2, free: 1, rate: 120 })
    expect(inUnits({ ...row, per: 'pack' }, null, 120)).toEqual({ quantity: 2, free: 1, rate: 120 })
  })
})
