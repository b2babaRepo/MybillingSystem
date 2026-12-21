import { describe, expect, it } from 'vitest'
import { itemArt } from './itemArt'

const emoji = (name: string) => itemArt({ name }).emoji

describe('item pictures from the name', () => {
  it('matches whole words, plurals and Hindi', () => {
    expect(emoji('Masala tea 250 g')).toBe('🍵')
    expect(emoji('Masala chai')).toBe('🍵')
    expect(emoji('Parle-G biscuit')).toBe('🍪')
    expect(emoji('Eggs (dozen)')).toBe('🥚')
    expect(emoji('Tomatoes 1 kg')).toBe('🥔')
    expect(emoji('दूध 1 लीटर')).toBe('🥛')
  })

  it('does not match a word hidden inside another', () => {
    const plain = itemArt({}).emoji
    expect(emoji('Main door (teak)')).toBe(plain)
    expect(emoji('Toilet cleaner')).toBe(plain)
    expect(emoji('Licorice candy')).toBe(plain)
    expect(emoji('Sandalwood agarbatti')).toBe(plain)
  })
})

describe('clothes', () => {
  it('draws the garment, not a grocery trolley', () => {
    const pic = (name: string) => itemArt({ name }).emoji
    expect(['Kurti M Red', 'Men T-Shirt L', 'Cotton Shirt', 'Jeans 32', 'Silk Saree', 'Blazer', 'Bedsheet', 'Shoes 8', 'Suiting fabric'].map(pic)).toEqual(['👚', '👕', '👔', '👖', '🥻', '🧥', '🛏️', '👞', '🧵'])
  })
  it('leaves other trades alone', () => {
    for (const name of ['PVC end cap 1 inch', 'Weather top coat 4 L', 'Cable tie', 'Pipe socket']) expect(itemArt({ name }).emoji).toBe('🛒')
  })
})

describe('medicines', () => {
  it('draws a pill, a syrup or an injection', () => {
    expect(['Zifi 200 Tablet', 'Amoxicillin 500 mg (strip of 10)', 'Corex DX Syrup', 'Monocef 1g Injection', 'Bandage roll'].map((name) => itemArt({ name }).emoji)).toEqual(['💊', '💊', '🧴', '💉', '🩹'])
  })
})
