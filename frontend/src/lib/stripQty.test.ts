import { describe, expect, it } from 'vitest'
import { typedQty, exactQty, formatStripQty, lineAmount, parseStripQty } from './stripQty'

describe('parseStripQty', () => {
  it('reads whole strips', () => expect(parseStripQty('3', 10)).toBe(3))
  it('reads strips and loose tablets', () => expect(parseStripQty('2+4', 10)).toBe(2.4))
  it('keeps three decimals', () => expect(parseStripQty('1+1', 15)).toBe(1.067))
  it('needs a strip size for loose', () => expect(parseStripQty('2+4', null)).toBeNull())
  it('rejects text and blanks', () => { expect(parseStripQty('abc', 10)).toBeNull(); expect(parseStripQty(' ', 10)).toBeNull() })
  it('reads decimals for loose goods', () => expect(parseStripQty('1.5')).toBe(1.5))
})

describe('formatStripQty', () => {
  it('shows strips and loose tablets', () => expect(formatStripQty(8.9, 10)).toBe('8:9'))
  it('shows whole strips alone', () => expect(formatStripQty(3, 10)).toBe('3'))
  it('rounds to the nearest tablet', () => expect(formatStripQty(2.267, 15)).toBe('2:4'))
  it('carries a full strip of tablets', () => expect(formatStripQty(1.999, 10)).toBe('2'))
  it('reads back what parseStripQty wrote', () => expect(formatStripQty(parseStripQty('5+5', 10)!, 10)).toBe('5:5'))
  it('leaves items without strips as numbers', () => expect(formatStripQty(1.5)).toBe('1.5'))
  it('keeps the sign of a shortfall', () => expect(formatStripQty(-0.5, 10)).toBe('-0:5'))
})

describe('lineAmount', () => {
  it('takes a part strip exactly', () => {
    expect(lineAmount(1.333, 30)).toBe(40)
    expect(lineAmount(0.267, 15)).toBe(4)
    expect(exactQty(2.5)).toBe(2.5)
    // Weighed goods are what the scale says: 55 g is never 3/55 of anything.
    expect(lineAmount(0.055, 240, 'kg')).toBe(13.2)
    expect(lineAmount(0.067, 150, 'litre')).toBe(10.05)
    expect(lineAmount(1.333, 30, 'strip')).toBe(40)
    expect(lineAmount(1.234, 10)).toBe(12.34)
  })
})

describe('a quantity as it is typed', () => {
  it('shows a part strip as strips + tablets, and reads back the same', () => {
    expect([typedQty(0.267, 15), typedQty(2.4, 10), typedQty(3, 10), typedQty(1.5)]).toEqual(['0+4', '2+4', '3', '1.5'])
    expect(parseStripQty(typedQty(0.267, 15), 15)).toBe(0.267)
  })
})
