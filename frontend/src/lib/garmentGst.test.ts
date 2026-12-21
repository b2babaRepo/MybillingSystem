import { describe, expect, it } from 'vitest'
import { garmentRate, garmentRateBeforeGst } from './gst'

describe('clothes GST by the piece price', () => {
  it('takes the ₹2,500 on the rate itself when it is typed before GST', () => {
    expect(garmentRateBeforeGst('6203', 5, 2500)).toBe(5)
    expect(garmentRateBeforeGst('6203', 5, 2600)).toBe(18)
    expect(garmentRate('6203', 5, 2600)).toBe(5) // ₹2,600 with GST in it is ₹2,476 before
    expect(garmentRate('6203', 5, 3499)).toBe(18)
  })
  it('covers bedsheets and towels (63) like the server, and leaves sarees and fabric alone', () => {
    expect(garmentRate('6302', 5, 4000)).toBe(18)
    expect(garmentRate('5007', 5, 4500)).toBe(5)
    expect(garmentRateBeforeGst('5515', 5, 9000)).toBe(5)
  })
})
