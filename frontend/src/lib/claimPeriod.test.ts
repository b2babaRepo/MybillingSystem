import { describe, expect, it } from 'vitest'
import { lastClaimPeriod } from './claimPeriod'

describe('lastClaimPeriod', () => {
  it('is the last full month', () => {
    expect(lastClaimPeriod('2026-12-04', 'month')).toEqual({ from: '2026-11-01', to: '2026-11-30' })
    expect(lastClaimPeriod('2027-01-15', 'month')).toEqual({ from: '2026-12-01', to: '2026-12-31' })
    expect(lastClaimPeriod('2028-03-01', 'month')).toEqual({ from: '2028-02-01', to: '2028-02-29' })
  })

  it('is the last full quarter', () => {
    expect(lastClaimPeriod('2026-12-04', 'quarter')).toEqual({ from: '2026-07-01', to: '2026-09-30' })
    expect(lastClaimPeriod('2027-02-10', 'quarter')).toEqual({ from: '2026-10-01', to: '2026-12-31' })
  })
})
