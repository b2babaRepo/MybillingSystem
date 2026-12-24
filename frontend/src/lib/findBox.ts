import { splitQuantity } from './nameMatch'

/** What the bill's search box holds: "@name" a customer, "/category rest" a category's items, "3*rest" a quantity. */
export interface Find { mode: 'item' | 'category' | 'customer'; quantity: number | null; category: string | null; query: string }

export function readFind(text: string, categories: string[]): Find {
  if (text.startsWith('@')) return { mode: 'customer', quantity: null, category: null, query: text.slice(1).trim() }
  if (!text.startsWith('/')) {
    const { quantity, rest } = splitQuantity(text)
    return { mode: 'item', quantity: quantity ?? null, category: null, query: rest.trim() }
  }
  const body = text.slice(1)
  const low = body.toLowerCase()
  // A category picked in full, the longest first: "/Paint brushes 2" is not "Paint".
  const full = [...categories].sort((a, b) => b.length - a.length).find((c) => low.startsWith(`${c.toLowerCase()} `))
  const [, word, more] = body.match(/^(\S*)(\s.*)?$/) ?? [null, body, undefined]
  if (!full && more === undefined) return { mode: 'category', quantity: null, category: null, query: word.toLowerCase() }
  const category = full ?? categories.find((c) => c.toLowerCase().startsWith(word.toLowerCase())) ?? null
  const { quantity, rest } = splitQuantity((full ? body.slice(full.length) : more ?? '').trim())
  return { mode: 'item', quantity: quantity ?? null, category, query: rest.trim() }
}
