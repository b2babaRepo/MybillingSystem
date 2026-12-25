import { describe, expect, it } from 'vitest'
import { bySize, phoneCols } from './phoneCols'
import type { Product, Unit } from './types'

const item = (over: Partial<Product>) => ({ id: 'x', name: 'x', unit: 'piece', ...over }) as Product
const keys = (types: string[], lines: { name: string; unit: Unit }[], p: Partial<Product> = {}, opts = { free: true, gst: true, batch: types.includes('medical') }) =>
  phoneCols((k) => k, lines, () => item(p), types, opts).cols.map((c) => c.key)

describe('phoneCols', () => {
  it('asks a grocer for little, so the grid fits', () => {
    expect(keys(['kirana'], [{ name: 'Dal', unit: 'kg' }])).toEqual(['qty', 'unit', 'rate'])
    expect(keys(['restaurant'], [{ name: 'Naan', unit: 'piece' }])).toEqual(['qty', 'rate'])
  })
  it('gives a chemist batch, free, MRP and discount after quantity and rate', () => {
    expect(keys(['medical'], [{ name: 'Tablet', unit: 'strip' }], { mrp: 24 })).toEqual(['qty', 'rate', 'batch', 'free', 'mrp', 'disc', 'gst'])
  })
  it('asks for what the goods are: size and colour, serial and warranty, shade', () => {
    expect(keys(['clothes'], [{ name: 'Kurta', unit: 'piece' }])).toEqual(['qty', 'rate', 'd:size', 'd:colour', 'free', 'disc', 'gst'])
    expect(keys(['electrical'], [{ name: 'Ceiling fan', unit: 'piece' }])).toContain('d:serialNo')
    expect(keys(['paint'], [{ name: 'Interior emulsion', unit: 'piece' }])).toContain('d:shadeCode')
  })
  it('puts length, width and pieces first for sheets', () => {
    expect(keys(['hardware'], [{ name: 'Plywood', unit: 'sq_ft' }]).slice(0, 5)).toEqual(['length', 'width', 'pieces', 'qty', 'rate'])
    expect(bySize({ name: 'Teak', unit: 'cft' })).toBe(false)
  })
  it('leaves GST out of a bill without it', () => {
    expect(keys(['medical'], [{ name: 'Tablet', unit: 'strip' }], {}, { free: true, gst: false, batch: true })).not.toContain('gst')
  })
})
