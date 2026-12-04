import { describe, expect, it } from 'vitest'
import { monthRange } from './PortalReport'

describe('the portal list covers a month, never past today', () => {
  it('takes the whole of a past month', () => {
    expect(monthRange('2026-11', '2026-12-04')).toEqual({ from: '2026-11-01', to: '2026-11-30' })
    expect(monthRange('2024-02', '2026-12-04')).toEqual({ from: '2024-02-01', to: '2024-02-29' })
  })

  it('stops at today in the current month', () => {
    expect(monthRange('2026-12', '2026-12-04')).toEqual({ from: '2026-12-01', to: '2026-12-04' })
  })
})
