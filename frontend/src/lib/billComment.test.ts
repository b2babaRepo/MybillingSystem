import { beforeEach, expect, it, vi } from 'vitest'
import { addLine, maxComment, noteFields, oftenUsed, rememberComment } from './billComment'

beforeEach(() => {
  const kept = new Map<string, string>()
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => kept.set(k, v) })
})

it('sends nothing for an empty comment, even marked for the shop', () => {
  expect(noteFields({ text: '  ', shopOnly: true })).toEqual({ comment: null, commentPrivate: false })
  expect(noteFields({ text: ' Pays late ', shopOnly: true })).toEqual({ comment: 'Pays late', commentPrivate: true })
  expect(noteFields(undefined)).toEqual({ comment: null, commentPrivate: false })
})

it('offers what the shop writes often, and never a comment kept for the shop', () => {
  const ready = ['A one', 'B two', 'C three']
  rememberComment('s', { text: 'Call first', shopOnly: false })
  expect(oftenUsed('s', ready)).toEqual(ready)
  rememberComment('s', { text: 'Call first', shopOnly: false })
  rememberComment('s', { text: 'Pays late', shopOnly: true })
  rememberComment('s', { text: 'Pays late', shopOnly: true })
  expect(oftenUsed('s', ready)).toEqual(['Call first', 'A one', 'B two'])
  expect(oftenUsed('other', ready)).toEqual(ready)
})

it('adds a line once, and only while it fits', () => {
  expect(addLine('', 'A one')).toBe('A one')
  expect(addLine('Hello ', 'A one')).toBe('Hello\nA one')
  expect(addLine('Hello\nA one', 'A one')).toBe('Hello\nA one')
  const full = 'x'.repeat(maxComment - 2)
  expect(addLine(full, 'A one')).toBe(full)
})
