import { describe, expect, it } from 'vitest'
import { buysFromCompanies } from './reports'

describe('company claims show only for shops that buy from companies', () => {
  it('shows for hardware, electrical, paint and the like', () => {
    expect(buysFromCompanies(['hardware'])).toBe(true)
    expect(buysFromCompanies(['electrical'])).toBe(true)
    expect(buysFromCompanies(['paint'])).toBe(true)
  })

  it('hides for a small grocery or food shop, unless it also works in such a trade', () => {
    expect(buysFromCompanies(['kirana'])).toBe(false)
    expect(buysFromCompanies(['restaurant'])).toBe(false)
    expect(buysFromCompanies(['kirana', 'other'])).toBe(true)
  })
})
