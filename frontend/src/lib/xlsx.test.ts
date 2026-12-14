import { describe, expect, it } from 'vitest'
import { buildXlsx, colName, csvValue, parseCsv } from './xlsx'

describe('xlsx', () => {
  it('names columns like Excel', () => {
    expect([colName(0), colName(25), colName(26), colName(701), colName(702)]).toEqual(['A', 'Z', 'AA', 'ZZ', 'AAA'])
  })
  it('parses CSV with quotes and newlines', () => {
    expect(parseCsv('\uFEFFa,"b,1","say ""hi""\nok"\r\n2,3,4')).toEqual([['a', 'b,1', 'say "hi"\nok'], ['2', '3', '4']])
  })
  it('keeps codes as text and amounts as numbers', () => {
    expect([csvValue('125.50'), csvValue('-3'), csvValue('007'), csvValue('8901234567890'), csvValue('2026-12-01')]).toEqual([125.5, -3, '007', '8901234567890', '2026-12-01'])
  })
  it('writes a zip with a workbook, escaped text and numbers', () => {
    const bytes = buildXlsx([{ name: 'Sales/Dec', rows: [['Item', 'Amt'], ['Dal & <Rice>', 120.5]] }])
    expect([bytes[0], bytes[1], bytes[2], bytes[3]]).toEqual([0x50, 0x4b, 0x03, 0x04])
    const text = new TextDecoder().decode(bytes)
    expect(text).toContain('<sheet name="Sales Dec"')
    expect(text).toContain('Dal &amp; &lt;Rice&gt;')
    expect(text).toContain('<c r="B2"><v>120.5</v></c>')
  })
})
