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
