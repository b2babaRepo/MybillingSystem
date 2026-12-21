import { describe, expect, it } from 'vitest'
import { reasonsFor, reasonText } from './returnReasons'

describe('reasonsFor', () => {
  it('offers a size to a clothes shop and the doctor only to a chemist', () => {
    expect(reasonsFor(['clothes'])).toEqual(['size_fit', 'wrong_item', 'not_needed', 'damaged', 'other'])
    expect(reasonsFor(['medical'])).toEqual(['wrong_item', 'not_needed', 'doctor_changed', 'expired', 'damaged', 'other'])
    expect(reasonsFor(['kirana'])).toEqual(['wrong_item', 'not_needed', 'expired', 'damaged', 'other'])
    expect(reasonsFor(['clothes', 'kirana'])).toContain('expired')
  })
})

describe('a credit note reason', () => {
  const t = (key: string) => `[${key}]`
  it('shows a picked reason in words and a typed one as typed', () => {
    expect(reasonText(t, 'NotNeeded')).toBe('[returnReason.not_needed]')
    expect(reasonText(t, 'Damaged')).toBe('[returnReason.damaged]')
    expect(reasonText(t, 'Wrong shade')).toBe('Wrong shade')
  })
})
