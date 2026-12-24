import { describe, expect, it } from 'vitest'
import { piecePrice, type MetalRate } from './jewellery'
import { kindArt, kindOf, pieceKinds, piecePhoto } from './pieceArt'

const kind = (name: string, category: string | null = null) => kindOf({ name, category })
const rate = (metal: 'gold' | 'silver', purity: number, sellPerGram: number): MetalRate => ({ metal, purity, sellPerGram, buyPerGram: null, setAt: '', derived: false })
const piece = { metal: 'gold' as const, purity: 916, gross: 10, net: 9.5, wastagePercent: 0, makingType: 'per_gram' as const, makingValue: 0, stoneValue: 0, hallmarkCharge: 0, fixedPrice: null }

describe('what a piece is', () => {
  it('goes by its name, and an earring is not a ring', () => {
    expect(kind('Ruby ring')).toBe('ring')
    expect(kind('Temple earring')).toBe('earring')
    expect(kind('Jhumka pair')).toBe('earring')
    expect(kind('Mangalsutra chain')).toBe('mangalsutra')
    expect(kind('सोने की चेन')).toBe('chain')
    expect(kind('Gents ring')).toBe('band')
  })
  it('falls back to the group, then to a plain ornament', () => {
    expect(kind('Antique 22K', 'Bangles')).toBe('bangle')
    expect(kind('Nose pin', 'Daily wear')).toBe('other')
    // The name wins over a group that says something else.
    expect(kind('Bridal necklace', 'Rings')).toBe('necklace')
  })
  it('draws every kind in both metals', () => {
    for (const k of pieceKinds) for (const m of ['gold', 'silver'] as const) {
      const svg = decodeURIComponent(kindArt(k, m).replace('data:image/svg+xml,', ''))
      expect(svg).toMatch(/^<svg .*<\/svg>$/)
      expect(svg).not.toMatch(/NaN|undefined/)
    }
  })
  it('has a photo address only when there is a photo', () => {
    expect(piecePhoto('s', { id: 'p', photoAt: null })).toBeNull()
    expect(piecePhoto('s', { id: 'p', photoAt: '2026-12-24T00:00:00Z' }, 'thumb')).toBe(`/api/v1/images/s/pieces/p?v=${Date.parse('2026-12-24T00:00:00Z')}&size=thumb`)
  })
})

describe('the price on a tile, as the server works out the line', () => {
  const rates = [rate('gold', 916, 9000)]
  it('adds metal, wastage, making, stones and hallmark', () => {
    // 9.5 g × 9000 = 85500; 2% wastage 0.190 g = 1710; making 9.5 × 600 = 5700; stones 2000; hallmark 45.
    expect(piecePrice({ ...piece, wastagePercent: 2, makingValue: 600, stoneValue: 2000, hallmarkCharge: 45 }, rates)).toBe(94955)
  })
  it('charges making each way it can be charged', () => {
    expect(piecePrice({ ...piece, makingType: 'per_gram_gross', makingValue: 100 }, rates)).toBe(86500)
    expect(piecePrice({ ...piece, makingType: 'percent', makingValue: 10 }, rates)).toBe(94050)
    expect(piecePrice({ ...piece, makingType: 'per_piece', makingValue: 750 }, rates)).toBe(86250)
  })
  it('uses the fixed price, and has none without a rate', () => {
    expect(piecePrice({ ...piece, fixedPrice: 4999, hallmarkCharge: 45, makingValue: 600 }, [])).toBe(5044)
    expect(piecePrice(piece, [rate('gold', 750, 7000)])).toBeNull()
  })
})
