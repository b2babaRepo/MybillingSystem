import { expect, test } from 'vitest'
import { lotReasons, lotTolerance } from './lotWeight'

test('more pieces may differ by more, within limits', () => {
  expect([1, 2, 7, 20, 200].map(lotTolerance)).toEqual([0.01, 0.01, 0.035, 0.1, 0.1])
})

test('a reason must be able to explain the difference', () => {
  expect(lotReasons(-0.05, false)).toEqual(['scale', 'thread', 'short', 'returned'])
  expect(lotReasons(0.05, false)).toEqual(['scale', 'thread'])
  expect(lotReasons(-7.2, true)).toEqual(['short', 'returned'])
  expect(lotReasons(0.2, true)).toEqual([])
})
