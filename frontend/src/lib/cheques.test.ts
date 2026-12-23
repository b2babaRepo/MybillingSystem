import { describe, expect, it } from 'vitest'
import { chequeGroup, chequesOnBill, groupTotal, reasonOf, settleDateProblem, validity, type Cheque } from './cheques'
import { initials } from './customerFind'
import { typedCustomer } from '../components/CustomerForm'

const cheque = (over: Partial<Cheque> = {}): Cheque => ({
  id: '1', customerId: 'c', customer: 'Meena', amount: 500, chequeNo: '123456', bank: 'SBI', chequeDate: null,
  status: 'pending', receivedAt: '2026-12-10T06:00:00Z', settledAt: null, bounceNote: null, ...over,
})

describe('cheques', () => {
  it('sits in hand, at the bank, or where it ended', () => {
    const all = [cheque(), cheque({ depositedOn: '2026-12-11', amount: 200.1 }), cheque({ depositedOn: '2026-12-11', amount: 100.2 }), cheque({ status: 'bounced', depositedOn: '2026-12-11' })]
    expect(all.map(chequeGroup)).toEqual(['hand', 'bank', 'bank', 'bounced'])
    expect(groupTotal(all, 'bank')).toEqual({ count: 2, total: 300.3 })
  })

  it('refuses a day that cannot be right', () => {
    const today = '2026-12-23'
    expect(settleDateProblem('deposit', cheque(), '2026-12-24', today)?.why).toBe('future')
    expect(settleDateProblem('deposit', cheque(), '', today)?.why).toBe('future')
    expect(settleDateProblem('deposit', cheque(), '2026-12-09', today)).toEqual({ why: 'beforeReceived', date: '2026-12-10' })
    expect(settleDateProblem('deposit', cheque({ chequeDate: '2026-12-20' }), '2026-12-15', today)?.why).toBe('beforeDated')
    expect(settleDateProblem('clear', cheque({ depositedOn: '2026-12-15' }), '2026-12-14', today)?.why).toBe('beforeDeposit')
    expect(settleDateProblem('clear', cheque({ depositedOn: '2026-12-15' }), today, today)).toBeNull()
  })

  it('warns before the bank stops taking it', () => {
    expect(validity('2027-03-10', '2026-12-23')).toBe('ok')
    expect(validity('2026-12-30', '2026-12-23')).toBe('soon')
    expect(validity('2026-12-22', '2026-12-23')).toBe('over')
  })

  it('counts a bounced cheque as nothing on the bill', () => {
    expect(chequesOnBill([{ amount: 300, status: 'pending' }, { amount: 200, status: 'cleared' }, { amount: 100, status: 'bounced' }])).toEqual({ given: 500, waiting: 300 })
    expect(chequesOnBill(null)).toEqual({ given: 0, waiting: 0 })
    expect(reasonOf('Cheque 004471 bounced: Signature does not match')).toBe('Signature does not match')
  })
})

describe('typedCustomer', () => {
  it('puts digits in mobile and words in name', () => {
    expect(typedCustomer('98765')).toEqual({ name: '', phone: '98765' })
    expect(typedCustomer('+91 98765 01234')).toEqual({ name: '', phone: '9876501234' })
    expect(typedCustomer('Meena Devi')).toEqual({ name: 'Meena Devi', phone: '' })
    expect(typedCustomer('Ramesh 98765 43210')).toEqual({ name: 'Ramesh', phone: '9876543210' })
    expect(initials('meena devi sharma')).toBe('MD')
  })
})
