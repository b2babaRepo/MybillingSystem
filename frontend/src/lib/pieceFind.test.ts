import { expect, it } from 'vitest'
import { isTag, likeliest } from './pieceFind'

it('takes a tag as typed or scanned', () => {
  for (const text of ['J-12', 'j12', '12', ' GKJ:12 ', 'gkj:7']) expect(isTag(text), text).toBe(true)
})

it('takes a name, a karat or a HUID as a search', () => {
  for (const text of ['ring', 'Jhumka', '22K ring', 'AB12CD', 'ring 12', 'J-', '']) expect(isTag(text), text).toBe(false)
})

it('puts pieces of that name before a group that only contains it', () => {
  const pieces = [{ name: 'Jhumka', category: 'Earring' }, { name: 'Solitaire', category: 'Ring' }, { name: 'Ladies ring', category: 'Ring' }, { name: 'Gents ring', category: null }]
  expect(likeliest(pieces, 'ring').map((p) => p.name)).toEqual(['Ladies ring', 'Gents ring', 'Solitaire', 'Jhumka'])
  expect(likeliest(pieces, 'RING gen').map((p) => p.name)[0]).toBe('Gents ring')
})
