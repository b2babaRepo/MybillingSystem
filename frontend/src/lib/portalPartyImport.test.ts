import { describe, expect, it } from 'vitest'
import { parsePortalParties } from './portalPartyImport'

describe('reading the portal party list', () => {
  it('finds the columns by their headings, in any order', () => {
    const text = 'GSTIN No.,Party Code,Party Name\n24AABCH1234K1Z5,P-101,"Hotel  Sagar, Surat"\n,P-102,City Care Hospital\n,,\n'
    expect(parsePortalParties(text)).toEqual([
      { name: 'Hotel Sagar, Surat', code: 'P-101', gstin: '24AABCH1234K1Z5' },
      { name: 'City Care Hospital', code: 'P-102', gstin: null },
    ])
  })

  it('takes name, code, GSTIN without a heading, and moves a GSTIN typed as the code', () => {
    expect(parsePortalParties('Green Valley School\tGV1\nSunrise Clinic\t24aabcs9999k1z2')).toEqual([
      { name: 'Green Valley School', code: 'GV1', gstin: null },
      { name: 'Sunrise Clinic', code: null, gstin: '24AABCS9999K1Z2' },
    ])
  })
})
