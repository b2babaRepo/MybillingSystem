import { describe, expect, it } from 'vitest'
import { barWidth, expiryText, dayText, heightNeeded, LABEL_SHEETS, labelPageRule, netText, ownSheet, pages, rollWidth, sizeProblem, THIN_BAR } from './labels'

const sheet = (id: string) => LABEL_SHEETS.find((s) => s.id === id)!

describe('label sheets', () => {
  it('fit on A4 (210 x 297 mm)', () => {
    for (const s of LABEL_SHEETS.filter((x) => !x.roll)) {
      expect(s.left * 2 + s.cols * s.w + (s.cols - 1) * s.gapX).toBeLessThanOrEqual(210.5)
      expect(s.top + s.rows * s.h + (s.rows - 1) * s.gapY).toBeLessThanOrEqual(297.5)
    }
  })

  it('split labels a sheet at a time, after the spots already used', () => {
    const a4 = sheet('a4-24')
    const out = pages(Array.from({ length: 30 }, (_, i) => i), a4, 5)
    expect(out.map((p) => p.length)).toEqual([24, 11])
    expect(out[0].slice(0, 6)).toEqual([null, null, null, null, null, 0])
  })

  it('put one label on each roll page and size the page to it', () => {
    const roll = sheet('roll-50x25')
    expect(pages([1, 2, 3], roll, 4)).toEqual([[1], [2], [3]])
    expect(labelPageRule(roll)).toBe('@page { size: 50mm 25mm; margin: 0; }')
    expect(labelPageRule(sheet('a4-65'))).toContain('A4')
  })
})

describe("the shop's own label size", () => {
  const roll = { roll: true, width: 33, height: 15, across: 3, down: 1, top: 0, left: 1, gapX: 2, gapY: 0 }
  it('prints a row of labels on each page of a roll', () => {
    const sheet = ownSheet({ id: 'x', name: 'Three across', ...roll })
    expect(rollWidth(sheet)).toBe(105)
    expect(labelPageRule(sheet)).toBe('@page { size: 105mm 15mm; margin: 0; }')
    expect(pages([1, 2, 3, 4], sheet)).toEqual([[1, 2, 3], [4]])
    expect(pages([1, 2, 3], sheet, 1)).toEqual([[null, 1, 2], [3]])
  })
  it('must fit its paper', () => {
    expect(sizeProblem(roll)).toBeNull()
    expect(sizeProblem({ ...roll, width: 50 })).toBe('tooWide')
    expect(sizeProblem({ ...roll, across: 5, width: 15 })).toBe('across')
    expect(sizeProblem({ ...roll, height: 0 })).toBe('size')
    const a4 = { roll: false, width: 48.5, height: 25.4, across: 4, down: 11, top: 8, left: 8, gapX: 0, gapY: 0 }
    expect(sizeProblem(a4)).toBeNull()
    expect(sizeProblem({ ...a4, down: 12 })).toBe('offSheet')
  })
  it('asks for a taller label when the packer line is long', () => {
    expect(heightNeeded('packed', { w: 50, h: 30 }, 'Rang Hardware, Jaipur')).toBe(25)
    expect(heightNeeded('packed', { w: 34, h: 25 }, 'Rang Hardware, 12 Station Road, Jaipur 302001, 98290 00000, FSSAI 12226000000123')).toBeGreaterThan(26)
    expect(heightNeeded('price', { w: 34, h: 25 }, 'x'.repeat(200))).toBe(20)
  })
  it('knows when bars get too thin to scan', () => {
    expect(barWidth(38, 95)).toBeGreaterThan(THIN_BAR)
    expect(barWidth(20, 95)).toBeLessThan(THIN_BAR)
  })
})

describe('what a label says', () => {
  it('writes dates and net quantity as a pack does', () => {
    expect(expiryText('2027-03-31')).toBe('03/2027')
    expect(dayText('2026-12-22')).toBe('22/12/2026')
    expect(netText({ name: 'Besan', packSize: 500, packUnit: 'g' })).toBe('500 g')
    expect(netText({ name: 'Besan 500 gm' })).toBe('500 g')
    expect(netText({ name: 'Emulsion 4 L' })).toBe('4 L')
    expect(netText({ name: 'Hammer' })).toBe('')
  })
})
