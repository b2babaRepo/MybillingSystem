import { describe, expect, it } from 'vitest'
import { gstinCheckChar, readGstin } from './gstin'

describe('readGstin', () => {
  it('accepts a real-shaped GSTIN and reads it', () => {
    expect(readGstin('27AAPFU0939F1ZV')).toEqual({ ok: true, stateCode: '27', state: 'Maharashtra', pan: 'AAPFU0939F', holder: 'firm' })
  })
  it('catches a wrong check digit, as VedBill did not', () => {
    expect(readGstin('09ABCDE1234F1Z5').problem).toBe('check')
    expect(gstinCheckChar('27AAPFU0939F1Z')).toBe('V')
  })
  it('catches a bad shape and an unknown state', () => {
    expect(readGstin('27AAPFU0939F').problem).toBe('shape')
    expect(readGstin('25AAPFU0939F1ZV').problem).toBe('state')
  })
})
