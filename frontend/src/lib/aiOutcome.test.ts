import { describe, expect, it } from 'vitest'
import { compareRead } from './aiOutcome'

describe('compareRead', () => {
  it('counts kept, changed (by field), removed and added lines', () => {
    const read = [
      { key: 'DOLO 650', fields: { item: 'a', quantity: 10, rate: 24.5 } },
      { key: 'CROCIN', fields: { item: 'b', quantity: 5, rate: 18 } },
      { key: 'PAN 40', fields: { item: 'c', quantity: 2, rate: 60 } },
    ]
    const saved = [
      { key: 'DOLO 650', fields: { item: 'a', quantity: '10', rate: 24.5 } },
      { key: 'CROCIN', fields: { item: 'b', quantity: 6, rate: 18 } },
      { key: 'extra', fields: { item: 'd', quantity: 1, rate: 5 } },
    ]
    expect(compareRead(read, saved)).toEqual({ read: 3, kept: 1, changed: 1, removed: 1, added: 1, fields: { quantity: 1 } })
  })
})
