import { describe, expect, it } from 'vitest'
import { cleanRefNo, emptyRef, refProblem, refText } from './payRef'

const ref = (over: Partial<ReturnType<typeof emptyRef>>) => ({ ...emptyRef(), ...over })

describe('payment references', () => {
  it('keeps how a bank transfer went, with the number last', () => {
    expect(refText('bank', ref({ kind: 'RTGS', no: 'SBINR52026122300012' }))).toBe('RTGS SBINR52026122300012')
    expect(refText('cheque', ref({ no: '004471', bank: 'SBI' }))).toBe('Cheque SBI 004471')
    expect(refText('cheque', ref({ no: '004471' }))).toBe('Cheque 004471')
    expect(refText('upi', ref({ no: '635512345678' }))).toBe('635512345678')
  })
  it('stores nothing for cash or an empty box', () => {
    expect(refText('cash', ref({ no: '123456' }))).toBeNull()
    expect(refText('upi', ref({ no: '  ' }))).toBeNull()
  })
  it('never passes the 40 letters a supplier entry holds', () => {
    expect(refText('cheque', ref({ no: '123456789012', bank: 'State Bank of India, Surat main' }))!.length).toBeLessThanOrEqual(40)
    expect(refText('bank', ref({ no: 'A'.repeat(30) }))!.length).toBeLessThanOrEqual(40)
  })
  it('is optional, but a typed one must be whole', () => {
    expect(refProblem('upi', ref({}))).toBeNull()
    expect(refProblem('upi', ref({ no: '123' }))).toBe('short')
    expect(refProblem('card', ref({ no: '1234' }))).toBeNull()
    expect(refProblem('cheque', ref({}))).toBeNull()
    expect(refProblem('cheque', ref({}), true)).toBe('cheque')
    expect(refProblem('cheque', ref({ no: '12' }), true)).toBe('cheque')
  })
  it('cleans what is typed', () => {
    expect(cleanRefNo('cheque', '00 44-71a')).toBe('004471')
    expect(cleanRefNo('bank', 'sbin r5-2026')).toBe('SBINR52026')
  })
})
