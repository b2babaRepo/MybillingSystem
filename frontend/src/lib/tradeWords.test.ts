import { describe, expect, it } from 'vitest'
import { en } from '../i18n/en'
import { enMore } from '../i18n/enMore'
import { SHOP_TYPES } from './reports'
import { eg, keepsBatches, sellsPackedFood, sellsPacks } from './tradeWords'

const words = { ...(en as Record<string, unknown>), ...(enMore as Record<string, unknown>) }
const text = (key: string) => key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown>)?.[k], words)

describe('examples by trade', () => {
  it('has a text for every trade', () => {
    for (const trade of SHOP_TYPES) for (const what of ['first', 'second', 'brand', 'about'] as const) expect(text(eg([trade], what)), `${trade} ${what}`).toBeTypeOf('string')
  })
  it('never shows kilos to a trade that does not sell by weight', () => {
    for (const trade of SHOP_TYPES.filter((x) => !['kirana', 'sweets', 'dairy'].includes(x))) expect(text(eg([trade], 'first'))).not.toMatch(/kg/)
    expect(text(eg(['clothes'], 'first'))).toBe('S, M, L, XL')
    expect(text(eg(['clothes'], 'brand'))).not.toMatch(/Paint|Polycab/)
  })
  it('asks a clothes shop for no batch, pack or food photo, but does once it also sells grocery', () => {
    for (const ask of [keepsBatches, sellsPacks, sellsPackedFood]) {
      expect(ask(['clothes'])).toBe(false)
      expect(ask(['clothes', 'kirana'])).toBe(true)
    }
  })
})
