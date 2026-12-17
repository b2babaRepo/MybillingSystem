import { beforeEach, describe, expect, it } from 'vitest'
import { clearCarried, leaveCarried, takeCarried } from './saleCarry'
import type { CartLine } from './data'

const line = { productId: 'p1', name: 'Atta', quantity: 2, unitPrice: 44 } as CartLine

describe('carrying the open bill between sale screens', () => {
  beforeEach(clearCarried)
  it('is taken once', () => {
    leaveCarried({ shopId: 's1', cart: [line], customerId: 'c1' })
    expect(takeCarried('s1')).toEqual({ shopId: 's1', cart: [line], customerId: 'c1' })
    expect(takeCarried('s1')).toBeNull()
  })
  it('an empty bill is not carried', () => {
    leaveCarried({ shopId: 's1', cart: [], customerId: '' })
    expect(takeCarried('s1')).toBeNull()
  })
  it('another shop does not get it', () => {
    leaveCarried({ shopId: 's1', cart: [line], customerId: '' })
    expect(takeCarried('s2')).toBeNull()
  })
})
