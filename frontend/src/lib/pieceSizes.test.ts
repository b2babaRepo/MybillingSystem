import { expect, it } from 'vitest'
import { clampSize, readSizes } from './pieceSizes'

it('keeps a typed size within its limits', () => {
  expect(clampSize('catW', 5)).toBe(110)
  expect(clampSize('catW', 9999)).toBe(340)
  expect(clampSize('picH', 200.4)).toBe(200)
})

it('reads only known, sensible sizes', () => {
  expect(readSizes(null)).toEqual({})
  expect(readSizes('not json')).toEqual({})
  expect(readSizes('null')).toEqual({})
  expect(readSizes('{"catW":200,"catH":"60","picW":1,"other":5}')).toEqual({ catW: 200, picW: 140 })
})
