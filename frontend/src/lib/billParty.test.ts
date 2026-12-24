import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { backDate, backDatedAt, firstBackDate, newMobile, newNamed, nextParty, todayIso } from './billParty'

describe('the counter bill date', () => {
  // 8 Dec 2026, 11:30 pm in India (6 pm UTC): already the 8th in India.
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-08T18:00:00Z')) })
  afterEach(() => vi.useRealTimers())

  const party = (billDate: string) => ({ customerId: '', supplierId: '', billDate, pos: '' })

  it('goes back only within this month, and never ahead', () => {
    expect(todayIso()).toBe('2026-12-08')
    expect(firstBackDate()).toBe('2026-12-01')
    expect(backDate(party(''))).toBeNull()
    expect(backDate(party('2026-12-05'))).toBe('2026-12-05')
    expect(backDate(party('2026-12-01'))).toBe('2026-12-01')
    expect(backDate(party('2026-12-08'))).toBeNull()
    expect(backDate(party('2026-11-30'))).toBeNull()
    expect(backDate(party('2026-12-09'))).toBeNull()
  })

  it('dates the bill that day at the time of day now, India time', () => {
    expect(backDatedAt('2026-12-05')).toBe('2026-12-05T18:00:00.000Z')
  })
})

describe('newMobile', () => {
  it('offers a new customer only for a full mobile number nobody has', () => {
    expect(newMobile('98290 12345', ['9000099999'])).toBe('9829012345')
    expect(newMobile('+91 98290-12345', [])).toBe('9829012345')
    expect(newMobile('09829012345', [])).toBe('9829012345')
    expect(newMobile('9829012345', ['+91 98290 12345'])).toBeNull()
    expect(newMobile('98290', [])).toBeNull()
    expect(newMobile('Ramesh', [])).toBeNull()
    expect(newMobile('1234567890', [])).toBeNull()
  })
})

describe('newNamed', () => {
  it('reads a new customer typed by name, with or without a mobile', () => {
    expect(newNamed('QA Contractor', [])).toEqual({ name: 'QA Contractor', phone: '' })
    expect(newNamed('Ramesh contractor 98765 43210', [])).toEqual({ name: 'Ramesh contractor', phone: '9876543210' })
    expect(newNamed('+91 9876543210 Suresh', [])).toEqual({ name: 'Suresh', phone: '9876543210' })
    expect(newNamed('रमेश', [])).toEqual({ name: 'रमेश', phone: '' })
  })
  it('leaves digits alone, short text, and a number someone already has', () => {
    expect(newNamed('9876543210', [])).toBeNull()
    expect(newNamed('a', [])).toBeNull()
    expect(newNamed('Ramesh 9876543210', ['+91 98765 43210'])).toBeNull()
  })
})

describe('the state picked for the goods', () => {
  it('stays while the bill changes and starts afresh with another customer', () => {
    const now = { customerId: 'a', supplierId: '', billDate: '', pos: '24' }
    expect(nextParty(now, { billDate: '2026-12-05' }).pos).toBe('24')
    expect(nextParty(now, { customerId: 'a' }).pos).toBe('24')
    expect(nextParty(now, { customerId: 'b' }).pos).toBe('')
    expect(nextParty(now, { customerId: 'b', pos: '27' }).pos).toBe('27')
  })
})
