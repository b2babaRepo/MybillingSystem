import { describe, expect, it } from 'vitest'
import { applyMenu, type MenuNode } from './menuConfig'
import { COUNTER_MENU, COUNTER_TREE, categoryOfGroup, categoryOfPiece } from './pieceMenu'

const node = (n: Partial<MenuNode> & { key: string }): MenuNode => ({ kind: 'cat', parentKey: null, nameHi: null, nameEn: null, nameGu: null, sortOrder: null, isHidden: false, words: null, icon: null, pictureAt: null, ...n })
const at = '2026-12-24T00:00:00Z'

describe('the counter categories the platform admin pictures', () => {
  const tree = applyMenu(COUNTER_TREE, [
    node({ key: 'ring', pictureAt: at, words: 'vedhani' }),
    node({ key: 'bridal', nameEn: 'Bridal sets', words: 'bridal, dulhan', pictureAt: at, parentKey: 'counter' }),
    node({ key: 'temple', nameEn: 'Temple work', parentKey: 'counter' }),
  ], COUNTER_MENU)

  it('puts a ring picture on rings, never on earrings', () => {
    expect(categoryOfPiece({ name: 'Ruby ring', category: null }, tree).picture).toBe(`/api/v1/menu-pictures/${COUNTER_MENU}/ring?v=${Date.parse(at)}`)
    const ear = categoryOfPiece({ name: 'Temple earring', category: null }, tree)
    expect([ear.key, ear.picture]).toEqual(['earring', undefined])
    expect(categoryOfPiece({ name: 'Mangalsutra chain', category: null }, tree).key).toBe('mangalsutra')
  })
  it("counts the admin's extra words and new categories", () => {
    expect(categoryOfPiece({ name: 'Vedhani 22K', category: null }, tree).key).toBe('ring')
    expect(categoryOfPiece({ name: 'Bridal necklace', category: 'Necklaces' }, tree).key).toBe('bridal')
    expect(categoryOfPiece({ name: 'Antique set', category: 'temple work' }, tree).key).toBe('temple')
    expect(categoryOfPiece({ name: 'Nose pin', category: null }, tree).key).toBe('other')
  })
  it("knows what the shop's own group stands for", () => {
    expect(categoryOfGroup('Anklets', tree)?.key).toBe('payal')
    expect(categoryOfGroup('Ring', tree)?.key).toBe('ring')
    expect(categoryOfGroup('अंगूठी', tree)?.key).toBe('ring')
    expect(categoryOfGroup('Daily wear', tree)).toBeUndefined()
  })
})
