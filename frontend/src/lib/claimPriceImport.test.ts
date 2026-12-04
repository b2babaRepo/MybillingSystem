import { describe, expect, it } from 'vitest'
import { parseClaimPrices } from './claimPriceImport'

describe('company price list', () => {
  it('reads a Diversey-style sheet by its headers, in any order', () => {
    const { rows, errors } = parseClaimPrices('Item Name,Item Code,ECP,DP,Margin %\n"TASKI R5 2X5L",HHTLEA1,"₹2,781.00",2575,8\nTASKI R6 2X5L,HHTLFA1,1899,1759,')
    expect(errors).toEqual([])
    expect(rows).toEqual([
      { code: 'HHTLEA1', name: 'TASKI R5 2X5L', dp: 2575, listPrice: 2781, marginPercent: 8 },
      { code: 'HHTLFA1', name: 'TASKI R6 2X5L', dp: 1759, listPrice: 1899, marginPercent: null },
    ])
  })

  it('takes code, name, DP, list price and margin in that order with no header', () => {
    expect(parseClaimPrices('HHTLBA1,TASKI R2 2X5L,2619,2828').rows).toEqual([{ code: 'HHTLBA1', name: 'TASKI R2 2X5L', dp: 2619, listPrice: 2828, marginPercent: null }])
  })

  it('gives back the lines it cannot read', () => {
    const { rows, errors } = parseClaimPrices('Code,Name,DP,ECP\nA1,Soap,abc,10\nA2,Shampoo,,\n,,5,6\nA3,Oil,5,6')
    expect(rows.map((r) => r.code)).toEqual(['A3'])
    expect(errors).toEqual([2, 3, 4])
  })
})

describe('the portal unit in a price list', () => {
  it('reads the unit and how many of ours make one', () => {
    const { rows, errors } = parseClaimPrices('Item Code,Item Name,DP,ECP,UOM,Conversion Factor\nHHTLEA1,TASKI R2 2X5L,2575,2781,case,2\nHW5,Hand wash 5L,850,,,\n')
    expect(errors).toEqual([])
    expect(rows.map((r) => [r.code, r.portalUom, r.portalFactor])).toEqual([['HHTLEA1', 'CASE', 2], ['HW5', undefined, undefined]])
  })
})
