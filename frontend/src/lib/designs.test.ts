import { describe, expect, it } from 'vitest'
import { choices, designOf, oneCard, pickChoice } from './designs'

const kurti = (size: string, colour: string, available = 5, price = 899) => ({ id: `${size}-${colour}`, price, available, styleName: 'Kurti', size, colour })
const saree = { id: 'saree', price: 4500, available: 2 }
const all = [kurti('L', 'Red'), kurti('XL', 'Red', 0), saree, kurti('M', 'Red'), kurti('L', 'Green', 0), kurti('M', 'Green')]

describe('one card per design', () => {
  it('shows a kurti once and leaves plain items alone', () => {
    expect(oneCard(all).map((i) => i.id)).toEqual(['L-Red', 'saree'])
    expect(designOf(saree, all)).toEqual([saree])
    expect(designOf(all[0], all).map((i) => i.id)).toEqual(['M-Green', 'M-Red', 'L-Green', 'L-Red', 'XL-Red'])
  })
  it('lists sizes in order and marks one sold out only when no colour of it is left', () => {
    const members = designOf(all[0], all)
    expect(choices(members, 'size')).toEqual([{ label: 'M', soldOut: false }, { label: 'L', soldOut: false }, { label: 'XL', soldOut: true }])
    expect(choices(members, 'colour').map((c) => c.label)).toEqual(['Green', 'Red'])
  })
  it('keeps the colour when that size has it, else gives one in stock', () => {
    const members = designOf(all[0], all)
    expect(pickChoice(members, kurti('M', 'Red'), 'size', 'L').id).toBe('L-Red')
    expect(pickChoice(members, kurti('M', 'Green'), 'size', 'L').id).toBe('L-Red')
    expect(pickChoice(members, kurti('L', 'Red'), 'colour', 'Green').id).toBe('M-Green')
  })
})
