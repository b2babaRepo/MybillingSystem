import { describe, expect, it } from 'vitest'
import { parseStripQty } from './stripQty'

describe('parseStripQty', () => {
  it('reads whole strips', () => expect(parseStripQty('3', 10)).toBe(3))
  it('reads strips and loose tablets', () => expect(parseStripQty('2+4', 10)).toBe(2.4))
  it('keeps three decimals', () => expect(parseStripQty('1+1', 15)).toBe(1.067))
  it('needs a strip size for loose', () => expect(parseStripQty('2+4', null)).toBeNull())
  it('rejects text and blanks', () => { expect(parseStripQty('abc', 10)).toBeNull(); expect(parseStripQty(' ', 10)).toBeNull() })
  it('reads decimals for loose goods', () => expect(parseStripQty('1.5')).toBe(1.5))
})
