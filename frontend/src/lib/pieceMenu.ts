import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import type { Category, Department } from './categoryTree'
import type { JewelleryPiece } from './jewellery'
import { applyMenu, menuNodesQuery } from './menuConfig'
import { kindOrder, kindWords, type PieceKind } from './pieceArt'

/**
 * The jewellery counter's own categories. The shop-wide jewellery menu puts rings and earrings under one tile, too broad
 * for a picture; here each kind of ornament stands alone. The platform admin renames, pictures, orders, hides and adds to
 * them on the Category menu page, as for every other menu.
 */
export const COUNTER_MENU = 'jewellery_counter'
export const COUNTER_NAMES = { hi: 'ज्वेलरी काउंटर', en: 'Jewellery counter', gu: 'જ્વેલરી કાઉન્ટર' }

const cat = (key: PieceKind, hi: string, en: string, gu: string): Category => ({ key, hi, en, gu, icon: 'ring', tint: '#efd3d8', ink: '#7a1c50', kw: kindWords(key) })
export const COUNTER_TREE: Department[] = [{
  key: 'counter', hi: 'गहने', en: 'Ornaments', gu: 'દાગીના', icon: 'ring',
  categories: [
    cat('ring', 'अंगूठी', 'Rings', 'વીંટી'), cat('band', 'बैंड', 'Bands', 'બેન્ડ'), cat('earring', 'कान के', 'Earrings', 'બુટ્ટી'),
    cat('necklace', 'हार', 'Necklaces', 'હાર'), cat('chain', 'चेन', 'Chains', 'ચેઇન'), cat('mangalsutra', 'मंगलसूत्र', 'Mangalsutra', 'મંગળસૂત્ર'),
    cat('bangle', 'कंगन', 'Bangles', 'બંગડી'), cat('payal', 'पायल', 'Payal', 'પાયલ'), cat('coin', 'सिक्के', 'Coins', 'સિક્કા'), cat('other', 'अन्य', 'Others', 'અન્ય'),
  ],
}]

/** "Ring" and "Rings" are one name, however typed. */
export const plainName = (name: string) => name.trim().toLowerCase().replace(/([a-z]{2})s$/, '$1')
const all = (tree: Department[]) => tree.flatMap((d) => d.categories)
const named = (c: Category, name: string) => !!name && [c.hi, c.en, c.gu].some((n) => plainName(n) === name)
/** The built-in kinds, the more exact first; the admin's extra words count with each kind's own. */
const byWords = (cats: Category[], text: string) => (text ? kindOrder.map((k) => cats.find((c) => c.key === k)).find((c) => c?.kw?.test(text)) : undefined)

/** The category a piece belongs to: one the admin added (its words, or the shop's group of the same name), else the kind of ornament. */
export function categoryOfPiece(p: Pick<JewelleryPiece, 'name' | 'category'>, tree: Department[]): Category {
  const cats = all(tree)
  const group = p.category ?? ''
  return cats.find((c) => c.custom && (c.kw?.test(`${p.name} ${group}`) || named(c, plainName(group))))
    ?? byWords(cats, p.name) ?? byWords(cats, group) ?? cats.find((c) => c.key === 'other') ?? cats[0]!
}

/** The category a shop's own group stands for ("Anklets" is Payal); undefined when its name says nothing ("Daily wear"). */
export function categoryOfGroup(label: string, tree: Department[]): Category | undefined {
  const cats = all(tree)
  const name = plainName(label)
  return cats.find((c) => c.custom && (named(c, name) || c.kw?.test(label))) ?? cats.find((c) => named(c, name)) ?? byWords(cats, label)
}

/** The counter's categories as the platform admin has set them; the built-in ones until they load. */
export function useCounterTree(): Department[] {
  const nodes = useQuery(menuNodesQuery(COUNTER_MENU)).data
  return useMemo(() => (nodes?.length ? applyMenu(COUNTER_TREE, nodes, COUNTER_MENU) : COUNTER_TREE), [nodes])
}
