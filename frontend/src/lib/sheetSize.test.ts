import { describe, expect, it } from 'vitest'
import { measure, sizedQuantity, sizeFits } from './sheetSize'

describe('sheet sizes', () => {
  it('works out sheets in sq ft', () => {
    expect(measure('sq_ft', { pieces: 3, length: 8, width: 4 })).toEqual({ perPiece: 32, label: '8×4' })
    expect(sizedQuantity('sq_ft', { pieces: 3, length: 8, width: 4 })).toBe(96)
  })

  it('needs the width for sq ft', () => {
    expect(measure('sq_ft', { pieces: 3, length: 8 })).toBeNull()
  })

  it('works out timber in cft from feet and inches', () => {
    // 12 ft × 6 in × 2 in = 1 cft a plank
    expect(sizedQuantity('cft', { pieces: 6, length: 12, width: 6, thickness: 2 })).toBe(6)
    expect(measure('cft', { pieces: 1, length: 10, width: 9, thickness: 3 })?.label).toBe('10′×9″×3″')
  })

  it('works out round logs by the Hoppus rule', () => {
    // girth 48 in, 12 ft: (48/4)² × 12 / 144 = 12 cft a log
    expect(measure('cft', { pieces: 2, length: 12, girth: 48 })).toEqual({ perPiece: 12, label: '12′ G48″' })
    expect(sizedQuantity('cft', { pieces: 2, length: 12, girth: 48 })).toBe(24)
  })

  it('takes running feet from the length alone', () => {
    expect(sizedQuantity('running_ft', { pieces: 10, length: 7 })).toBe(70)
  })

  it('refuses units that are not measured', () => {
    expect(measure('piece', { pieces: 1, length: 8, width: 4 })).toBeNull()
  })

  it('knows when a typed quantity no longer fits the size', () => {
    expect(sizeFits('sq_ft', 96, { pieces: 3, length: 8, width: 4 })).toBe(true)
    expect(sizeFits('sq_ft', 90, { pieces: 3, length: 8, width: 4 })).toBe(false)
    expect(sizeFits('sq_ft', 90, null)).toBe(false)
  })
})
