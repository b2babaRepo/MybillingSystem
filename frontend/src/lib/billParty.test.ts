import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { backDate, backDatedAt, firstBackDate, todayIso } from './billParty'

describe('the counter bill date', () => {
  // 8 Dec 2026, 11:30 pm in India (6 pm UTC): already the 8th in India.
  beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(new Date('2026-12-08T18:00:00Z')) })
  afterEach(() => vi.useRealTimers())

  const party = (billDate: string) => ({ customerId: '', supplierId: '', billDate })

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
