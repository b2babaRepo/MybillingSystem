import { describe, expect, it } from 'vitest'
import { addedLine } from './useFollowLine'

const line = (name: string, quantity = 1) => ({ productId: name, name, quantity })

describe('the line to bring into view', () => {
  it('is the new one at the end', () => expect(addedLine([line('a')], [line('a'), line('b')])).toBe(1))
  it('is the first line of a new bill', () => expect(addedLine([], [line('a')])).toBe(0))
  it('is the one scanned again', () => expect(addedLine([line('a'), line('b')], [line('a', 2), line('b')])).toBe(0))
  it('is none when a line went, got less or got a new rate', () => {
    expect(addedLine([line('a'), line('b')], [line('a')])).toBe(-1)
    expect(addedLine([line('a', 2)], [line('a', 1)])).toBe(-1)
    expect(addedLine([line('a')], [line('a')])).toBe(-1)
  })
  it('is none when another bill came up', () => expect(addedLine([line('a')], [line('b', 5)])).toBe(-1))
})
