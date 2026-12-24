import { describe, expect, it } from 'vitest'
import { stateOfGstin, supplyState } from './states'

describe('supplyState', () => {
  const away = { gstin: '24AAACS1234F1Z5', state: '27' }
  it('goes by the state picked on the bill first', () => {
    expect(supplyState('29', away, '08')).toBe('29')
    // A buyer from another state collecting at the shop: local.
    expect(supplyState('08', away, '08')).toBe('08')
  })
  it("then by the buyer's GSTIN, then their own state, then the shop's", () => {
    expect(supplyState('', away, '08')).toBe('24')
    expect(supplyState('', { gstin: null, state: '27' }, '08')).toBe('27')
    expect(supplyState('', { gstin: '24', state: 'xx' }, '08')).toBe('08')
    expect(supplyState('', undefined, '08')).toBe('08')
  })
  it('reads a state only from a whole GSTIN', () => {
    expect(stateOfGstin('24AAACS1234F1Z5')).toBe('24')
    expect(stateOfGstin('24AAACS')).toBeNull()
    expect(stateOfGstin('99AAACS1234F1Z5')).toBeNull()
  })
})
