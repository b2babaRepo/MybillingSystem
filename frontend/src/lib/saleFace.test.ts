import { describe, expect, it } from 'vitest'
import { ScanBuffer, allowedFaces, defaultFace, faceOfView, salePath } from './saleFace'
describe('defaultFace', () => {
  it('touch kirana opens the menu', () => expect(defaultFace(['kirana'], false)).toBe('menu'))
  it('a computer opens the counter', () => expect(defaultFace(['kirana'], true)).toBe('counter'))
  it('a medical shop opens the counter on a phone too', () => expect(defaultFace(['medical'], false)).toBe('counter'))
})
describe('salePath', () => {
  it('a jewellery shop bills at its own counter', () => expect(salePath(['jewellery'])).toBe('/jewellery'))
  it('Menu is the pictures and Counter the grid', () => expect([faceOfView('whole'), faceOfView('bill'), faceOfView('grid')]).toEqual(['menu', 'menu', 'counter']))
  it('a medical shop bills at the keyboard counter', () => expect(salePath(['medical'])).toBe('/counter'))
  it('a plan with the menu only opens the menu', () => expect(salePath(['jewellery'], ['sale_menu'])).toBe('/bill'))
})
describe('ScanBuffer', () => {
  const feed = (keys: string, gap: number) => { const b = new ScanBuffer(); let t = 0, out: string | null = null; for (const k of keys) { out = b.key(k, (t += gap)) } return b.key('Enter', t + gap) ?? out }
  it('reads a fast burst as a scan', () => expect(feed('8901234567890', 10)).toBe('8901234567890'))
  it('reads a slower scanner, 50 ms a character', () => expect(feed('10001', 50)).toBe('10001'))
  it('leaves a quick hand on the number keys alone', () => expect(feed('12500', 90)).toBeNull())
  it('ignores normal typing', () => expect(feed('8901234567890', 150)).toBeNull())
  it('reads the shop’s own 5-digit code', () => expect(feed('10001', 10)).toBe('10001'))
  it('ignores short bursts', () => expect(feed('123', 5)).toBeNull())
})
describe('allowedFaces', () => {
  it('both when the plan names neither', () => expect(allowedFaces(['reports'])).toEqual(['menu', 'counter']))
  it('both when the plan names both', () => expect(allowedFaces(['sale_menu', 'sale_counter'])).toEqual(['menu', 'counter']))
  it('only the menu', () => expect(allowedFaces(['sale_menu'])).toEqual(['menu']))
  it('only the counter', () => expect(allowedFaces(['sale_counter'])).toEqual(['counter']))
})
