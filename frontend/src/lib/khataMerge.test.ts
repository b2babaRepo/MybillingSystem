import { describe, expect, it } from 'vitest'
import { foldCounterPayments } from './khataMerge'
import type { StatementLine } from './types'

let n = 0
const line = (p: Partial<StatementLine>): StatementLine => ({
  id: `e${++n}`, kind: 'credit', amount: 0, paymentMode: null, billId: null, reversesEntryId: null, note: null,
  occurredAt: '2026-12-20T16:21:00Z', runningBalance: 0, isReversed: false, ...p,
})

describe('foldCounterPayments', () => {
  it('a bill paid in full in cash becomes one line that leaves the balance alone', () => {
    const out = foldCounterPayments([
      line({ kind: 'credit', amount: 25, billId: 'b1', runningBalance: 25 }),
      line({ kind: 'payment', amount: -25, paymentMode: 'cash', billId: 'b1', runningBalance: 0 }),
    ])
    expect(out).toHaveLength(1)
    expect(out[0]).toMatchObject({ amount: 0, billAmount: 25, paidNow: 25, paidModes: ['cash'], runningBalance: 0 })
  })

  it('a part-paid bill shows only what went on the khata', () => {
    const out = foldCounterPayments([
      line({ kind: 'credit', amount: 50, runningBalance: 50 }),
      line({ kind: 'credit', amount: 120, billId: 'b2', runningBalance: 170 }),
      line({ kind: 'payment', amount: -20, paymentMode: 'cash', billId: 'b2', runningBalance: 150 }),
      line({ kind: 'payment', amount: -30, paymentMode: 'upi', billId: 'b2', runningBalance: 120 }),
    ])
    expect(out).toHaveLength(2)
    expect(out[1]).toMatchObject({ amount: 70, billAmount: 120, paidNow: 50, paidModes: ['cash', 'upi'], runningBalance: 120 })
  })

  it('leaves alone a payment for another bill, a later payment, a removed one and plain jama', () => {
    const input = [
      line({ kind: 'credit', amount: 40, billId: 'b3', runningBalance: 40 }),
      line({ kind: 'payment', amount: -10, billId: 'b4', runningBalance: 30 }),
      line({ kind: 'payment', amount: -10, billId: 'b3', runningBalance: 20 }),
      line({ kind: 'credit', amount: 30, billId: 'b5', runningBalance: 50 }),
      line({ kind: 'payment', amount: -30, billId: 'b5', isReversed: true, runningBalance: 20 }),
      line({ kind: 'payment', amount: -20, runningBalance: 0 }),
    ]
    expect(foldCounterPayments(input)).toEqual(input)
  })

  it('keeps the extra as its own jama when more than the bill was paid', () => {
    const out = foldCounterPayments([
      line({ kind: 'credit', amount: 25, billId: 'b6', runningBalance: 25 }),
      line({ kind: 'payment', amount: -40, paymentMode: 'cash', billId: 'b6', runningBalance: -15 }),
    ])
    expect(out).toHaveLength(2)
  })
})
