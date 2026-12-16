import { describe, expect, it } from 'vitest'
import { groupIconOf } from './groupIcon'
describe('groupIconOf', () => {
  it('matches Hindi and English names', () => {
    expect(groupIconOf('आटा, चावल, दाल')).toBe('wheat')
    expect(groupIconOf('Cooking oil')).toBe('drop')
    expect(groupIconOf('चाय, कॉफ़ी, दूध')).toBe('cup')
    expect(groupIconOf('मसाले')).toBe('flame')
  })
  it('gives none for unknown names', () => expect(groupIconOf('Stationery')).toBeNull())
})
