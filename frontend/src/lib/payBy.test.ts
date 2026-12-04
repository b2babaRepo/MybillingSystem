import { describe, expect, it } from 'vitest'
import { nextOn } from './payBy'

describe('nextOn', () => {
  it('gives this year’s harvest day while it is ahead, else next year’s', () => {
    expect(nextOn(4, 30, new Date(2026, 11, 4))).toBe('2027-04-30')
    expect(nextOn(11, 15, new Date(2026, 6, 1))).toBe('2026-11-15')
    expect(nextOn(11, 15, new Date(2026, 10, 15))).toBe('2026-11-15')
  })
})
