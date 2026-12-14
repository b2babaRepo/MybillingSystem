import { describe, expect, it } from 'vitest'
import { checkRows, readGrid } from './itemImport'

describe('item import with column matching', () => {
  it('matches a Vyapar-style header in any order and reads GST, HSN, barcode and MRP', () => {
    const grid = readGrid('Item Name\tSale Price\tPurchase Price\tMRP\tGST %\tHSN\tBarcode\tOpening Stock\tUnit\nTata Salt 1kg\t28\t24\t30\t5%\t2501\t8901234567890\t50\tpcs')
    expect(grid.hasHeader).toBe(true)
    expect(grid.mapping).toEqual(['name', 'sellingPrice', 'costPrice', 'mrp', 'gstRate', 'hsnCode', 'barcode', 'openingStock', 'unit'])
    const [r] = checkRows(grid)
    expect(r.problems).toEqual([])
    expect(r.row).toMatchObject({ name: 'Tata Salt 1kg', unit: 'piece', sellingPrice: 28, costPrice: 24, mrp: 30, gstRate: 5, hsnCode: '2501', barcode: '8901234567890', openingStock: 50 })
  })
  it('keeps the old fixed order when there is no header', () => {
    const grid = readGrid('चीनी, किलो, 48')
    expect(grid.hasHeader).toBe(false)
    expect(checkRows(grid)[0].row).toMatchObject({ name: 'चीनी', unit: 'kg', sellingPrice: 48 })
  })
  it('flags bad rows one by one and lets the good ones through', () => {
    const rows = checkRows(readGrid('Name,Rate,MRP,GST,HSN,Barcode\nA,50,40,18,1234,\nB,10,,17,12,8901234567897\nC,10,,5,1006,'))
    expect(rows.map((r) => r.problems.map((p) => p.problem))).toEqual([['aboveMrp'], ['gst', 'hsn', 'barcode'], []])
    expect(rows[2].row?.name).toBe('C')
  })
})
