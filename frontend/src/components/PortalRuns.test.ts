import { describe, expect, it } from 'vitest'
import { runTime } from './PortalRuns'

describe('runTime', () => {
  it('writes the day once when the run ends the same day', () => {
    const text = runTime('2026-12-04T08:35:00Z', '2026-12-04T08:51:00Z')
    expect(text.match(/Dec/g)).toHaveLength(1)
    expect(text).toContain('–')
  })

  it('keeps both days when it ran past midnight', () => {
    expect(runTime('2026-12-04T18:00:00Z', '2026-12-05T19:00:00Z').match(/Dec/g)).toHaveLength(2)
  })
})
