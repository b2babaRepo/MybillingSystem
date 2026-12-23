import { describe, expect, it } from 'vitest'
import { billNumberText, financialYear } from './billNumber'

describe('a bill number as it prints', () => {
  it('starts with the short name', () => expect(billNumberText('GE', true, '2026-27', 47)).toBe('GE047/26-27'))
  it('parts a name ending in a digit from the number', () => expect(billNumberText('A1', true, '2026-27', 47)).toBe('A1-047/26-27'))
  it('keeps the older ways', () => {
    expect(billNumberText('MB', false, '2026-27', 47)).toBe('MB/2026-27/0047')
    expect(billNumberText('', true, '2026-27', 47)).toBe('2026-27/0047')
  })
  it('turns the year in April', () => {
    expect(financialYear(new Date(2027, 2, 31))).toBe('2026-27')
    expect(financialYear(new Date(2027, 3, 1))).toBe('2027-28')
  })
})
