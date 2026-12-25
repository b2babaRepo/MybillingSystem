import { describe, expect, it } from 'vitest'
import type { Department } from './categoryTree'
import { platformLooks } from './platformLook'

const tree: Department[] = [
  { key: 'wear', hi: 'कपड़े', en: "Men's wear", gu: 'કપડાં', icon: 'shirt', picture: '/wear.png', categories: [
    { key: 'shirt', hi: 'शर्ट', en: 'Shirts & Tops', gu: 'શર્ટ', icon: 'shirt', tint: '#fff', ink: '#000', cats: ['Formal wear'], picture: '/shirt.png' },
    { key: 'belt', hi: 'बेल्ट', en: 'Belts', gu: 'બેલ્ટ', icon: 'box', tint: '#fff', ink: '#000' },
  ] },
]

describe('platform pictures for a shop’s own groups', () => {
  const look = platformLooks([tree])
  it('finds the category by its name in any language, whatever the case and signs', () => {
    expect(look('shirts and tops')).toBeUndefined()
    expect(look('SHIRTS  tops')?.picture).toBe('/shirt.png')
    expect(look('शर्ट')?.picture).toBe('/shirt.png')
  })
  it('falls back to the item category, then the department', () => {
    expect(look('Formal wear')?.picture).toBe('/shirt.png')
    expect(look("Men's wear")?.picture).toBe('/wear.png')
  })
  it('has no picture where the platform has none, and nothing for an unknown group', () => {
    expect(look('Belts')).toMatchObject({ icon: 'box', picture: undefined })
    expect(look('My own group')).toBeUndefined()
  })
})
