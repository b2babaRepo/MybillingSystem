import { describe, expect, it } from 'vitest'
import { lineAmount } from './stripQty'
import { addStrips, stripStep, stripsOf, stripText } from './stripSale'

const t = (key: string, o: { count: number }) => `${key.split('.')[1]}${key.startsWith('stripSale') ? `:${String(o.count)}` : ''}`

describe('medicines by the tablet', () => {
  it('reads a part strip as tablets', () => {
    expect(stripsOf(0.133, 15)).toEqual({ strips: 0, tablets: 2 })
    expect(stripText(0.133, 15, 'strip', t)).toBe('tablets:2')
    expect(stripText(1.333, 15, 'strip', t)).toBe('1 strip + tablets:5')
    expect(stripText(3, 15, 'strip', t)).toBe('3 strip')
  })
  it('adds by whole tablets, so the amount stays right', () => {
    expect(addStrips(0.133, 0.133, 15)).toBe(0.267)
    expect(lineAmount(addStrips(0.133, 0.133, 15), 30)).toBe(8)
    expect(addStrips(1, 0.125)).toBe(1.125)
  })
  it('every count of tablets comes to its share of the strip', () => {
    for (const per of [3, 6, 7, 10, 14, 15, 20]) for (let n = 1; n < per; n++) {
      const q = Math.round((n / per) * 1000) / 1000
      expect(Math.abs(lineAmount(q, 30) - Math.round((n / per) * 3000) / 100)).toBeLessThan(0.011)
      expect(stripsOf(q, per).tablets).toBe(n)
    }
  })
  it('steps a strip at a time, or a tablet while a strip is open', () => {
    expect(stripStep(1, 1, 10)).toBe(2)
    expect(stripStep(0.2, 1, 10)).toBe(0.3)
    expect(stripStep(0.9, 1, 10)).toBe(1)
    expect(stripStep(0.1, -1, 10)).toBe(0)
    expect(stripStep(1, -1, 10)).toBe(0)
  })
})
