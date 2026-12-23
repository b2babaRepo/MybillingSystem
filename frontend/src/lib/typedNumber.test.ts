import { expect, it } from 'vitest'
import { typedNumber } from './typedNumber'

it('keeps only the number typed', () => {
  expect(typedNumber('1,000')).toBe('1000')
  expect(typedNumber('5 kg')).toBe('5')
  expect(typedNumber('0.5')).toBe('0.5')
  expect(typedNumber('1.2.3')).toBe('1.23')
  expect(typedNumber('abc')).toBe('')
  // A minus is kept, to be refused: "-50" was once saved as 50.
  expect(typedNumber('-50')).toBe('-50')
  expect(typedNumber('10-20')).toBe('1020')
})
