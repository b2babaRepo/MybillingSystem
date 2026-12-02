import { describe, expect, it } from 'vitest'
import { buildMenu, categoryOf, KIRANA, shownTree } from './categoryTree'
import { applyMenu, applyShopPrefs, type MenuNode, wordsRule } from './menuConfig'
import type { Product } from './types'

const node = (key: string, kind: 'dept' | 'cat', extra: Partial<MenuNode> = {}): MenuNode =>
  ({ key, kind, parentKey: null, nameHi: null, nameEn: null, nameGu: null, sortOrder: null, isHidden: false, words: null, icon: null, pictureAt: null, ...extra })
const item = (name: string, category: string | null) => ({ name, category }) as Pick<Product, 'name' | 'category'>

describe('applyMenu', () => {
  it('leaves the built-in tree alone with no changes', () => {
    expect(applyMenu(KIRANA, []).map((d) => d.key)).toEqual(KIRANA.map((d) => d.key))
  })

  it('renames, reorders, hides and pictures', () => {
    const tree = applyMenu(KIRANA, [
      node('tea', 'dept', { nameEn: 'Chai', sortOrder: -1, pictureAt: '2026-11-28T05:00:00Z' }),
      node('pooja', 'dept', { isHidden: true }),
      node('baby', 'cat', { isHidden: true }),
    ])
    expect(tree[0]).toMatchObject({ key: 'tea', en: 'Chai', hi: 'चाय, पेय' })
    expect(tree[0].picture).toMatch(/^\/api\/v1\/menu-pictures\/kirana\/tea\?v=\d+$/)
    // Hidden ones stay in the tree, marked, so their items stay with them; what's shown leaves them out.
    expect(tree.find((d) => d.key === 'pooja')?.hidden).toBe(true)
    expect(tree.flatMap((d) => d.categories).find((c) => c.key === 'baby')?.hidden).toBe(true)
    expect(shownTree(tree).some((d) => d.key === 'pooja')).toBe(false)
    expect(shownTree(tree).flatMap((d) => d.categories).some((c) => c.key === 'baby')).toBe(false)
  })

  it('moves a category and adds one whose words win over the built-in groups', () => {
    const tree = applyMenu(KIRANA, [
      node('coffee', 'cat', { parentKey: 'dairy' }),
      node('rusk', 'cat', { parentKey: 'snacks', nameEn: 'Rusk & toast', words: 'rusk, toast' }),
    ])
    expect(tree.find((d) => d.key === 'dairy')!.categories.map((c) => c.key)).toContain('coffee')
    expect(tree.find((d) => d.key === 'tea')!.categories.map((c) => c.key)).not.toContain('coffee')
    expect(tree.find((d) => d.key === 'snacks')!.categories.map((c) => c.key)).toContain('rusk')
    // "Parle Rusk" sits in the dairy and bread group on the common list; the admin's Rusk tile takes it.
    expect(categoryOf(item('Parle Rusk (Elaichi)', 'डेयरी, ब्रेड'), tree).key).toBe('rusk')
    expect(categoryOf(item('Parle Rusk (Elaichi)', 'डेयरी, ब्रेड')).key).toBe('dairy')
  })

  it('turns the admin’s words into a safe rule', () => {
    expect(wordsRule('rusk, toast (bread)')!.test('Britannia Toast (bread)')).toBe(true)
    expect(wordsRule(' , ')).toBeNull()
  })

  it('matches English words whole, Hindi inside words', () => {
    const oil = wordsRule('oil, तेल')!
    expect(oil.test('Mustard oil 1 L')).toBe(true)
    expect(oil.test('Harpic Toilet cleaner')).toBe(false)
    expect(oil.test('सरसों का तेल')).toBe(true)
  })

  it('keeps a hidden category’s items off the menu instead of moving them to another tile', () => {
    const tree = applyMenu(KIRANA, [node('baby', 'cat', { isHidden: true })])
    const baby = tree.flatMap((d) => d.categories).find((c) => c.key === 'baby')!
    const diapers = item('Pampers diapers', baby.cats?.[0] ?? '')
    expect(categoryOf(diapers, tree).key).toBe('baby')
    const shown = buildMenu([diapers, item('Tata Salt 1 kg', 'चीनी, नमक, गुड़')] as Product[], new Map(), tree).flatMap((d) => d.categories).flatMap((c) => c.items)
    expect(shown.map((p) => p.name)).toEqual(['Tata Salt 1 kg'])
  })
})

describe('applyShopPrefs', () => {
  const first = KIRANA[0].categories[0]
  const second = KIRANA[0].categories[1]

  it('leaves the tree alone when the shop has made no choices', () => {
    expect(applyShopPrefs(KIRANA, [])).toBe(KIRANA)
  })

  it("hides one shop's hidden tile and shows its own name on a renamed one", () => {
    const tree = applyShopPrefs(KIRANA, [{ key: first.key, hidden: true, name: null }, { key: second.key, hidden: false, name: 'Our dal' }])
    const shown = shownTree(tree)[0].categories
    expect(shown.some((c) => c.key === first.key)).toBe(false)
    const renamed = shown.find((c) => c.key === second.key)!
    expect([renamed.hi, renamed.en, renamed.gu]).toEqual(['Our dal', 'Our dal', 'Our dal'])
    // The platform's tree is untouched for other shops.
    expect(KIRANA[0].categories[0].hidden).toBeFalsy()
  })
})
