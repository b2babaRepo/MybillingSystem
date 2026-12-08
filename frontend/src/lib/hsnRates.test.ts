import { describe, expect, it } from 'vitest'
import { expectedGst, hsnRateMismatch } from './hsnRates'

describe('hsn rates', () => {
  it('uses the longest prefix', () => {
    expect(expectedGst('69041000')).toBe(12)
    expect(expectedGst('84131100')).toBe(5)
    expect(expectedGst('84137010')).toBe(18)
    expect(expectedGst('2523 29 30')).toBe(18)
  })
  it('stays quiet for unknown codes or no rate', () => {
    expect(expectedGst('1006')).toBeNull()
    expect(hsnRateMismatch('1006', 5)).toBeNull()
    expect(hsnRateMismatch('2523', null)).toBeNull()
  })
  it('flags cement still at 28%', () => {
    expect(hsnRateMismatch('2523', 28)).toBe(18)
    expect(hsnRateMismatch('2523', 18)).toBeNull()
  })
})
