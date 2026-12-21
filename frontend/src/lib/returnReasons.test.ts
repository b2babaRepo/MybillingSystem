import { describe, expect, it } from 'vitest'
import { reasonText } from './returnReasons'

describe('a credit note reason', () => {
  const t = (key: string) => `[${key}]`
  it('shows a picked reason in words and a typed one as typed', () => {
    expect(reasonText(t, 'NotNeeded')).toBe('[returnReason.not_needed]')
    expect(reasonText(t, 'Damaged')).toBe('[returnReason.damaged]')
    expect(reasonText(t, 'Wrong shade')).toBe('Wrong shade')
  })
})
