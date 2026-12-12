import { describe, expect, it } from 'vitest'
import { serialRange } from './serials'

describe('serialRange', () => {
  it('counts up the number at the end and keeps its zeros', () => {
    expect(serialRange('gdj00098', 4)).toEqual(['GDJ00098', 'GDJ00099', 'GDJ00100', 'GDJ00101'])
  })
  it('numbers a serial with no digits at the end', () => {
    expect(serialRange('ABC', 3)).toEqual(['ABC', 'ABC-1', 'ABC-2'])
  })
  it('gives nothing for an empty start or count', () => {
    expect(serialRange('', 3)).toEqual([])
    expect(serialRange('X1', 0)).toEqual([])
  })
})
