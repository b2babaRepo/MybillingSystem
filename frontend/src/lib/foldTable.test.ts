import { describe, expect, it } from 'vitest'
import { foldPlan, isName, type Col } from './foldTable'

const col = (name: string, sample: string, more: Partial<Col> = {}): Col => ({ name, samples: [sample, sample], control: false, right: false, ...more })

describe('what a narrow table folds', () => {
  it('knows a name from a date, a bill number and a tag', () => {
    expect(['Nose pin 18K', 'नाक की पिन', 'Cash sale'].every(isName)).toBe(true)
    expect(['12 Dec', '#12', 'J-35', '2026-27/0005', 'QHP052', '—'].some(isName)).toBe(false)
  })
  it('keeps the name, the last amount and the buttons; the rest fold from the right', () => {
    const cols = [col('', '', { control: true }), col('Tag', 'J-35'), col('Item', 'Nose pin'), col('Gross', '0.6 g', { right: true }), col('Net', '0.6 g', { right: true }), col('HUID', '—'), col('', 'Edit', { control: true })]
    expect(foldPlan(cols)).toEqual({ lead: 2, order: [5, 3, 1] })
  })
  it('does as a heading asks', () => {
    const cols = [col('Date', '12 Dec'), col('Type', 'Bank deposit'), col('Party', 'Ramesh', { lead: true }), col('In', '5', { right: true, keep: true }), col('Out', '5', { right: true, keep: true }), col('Balance', '5', { right: true })]
    expect(foldPlan(cols)).toEqual({ lead: 2, order: [5, 1, 0, 4] })
  })
})
