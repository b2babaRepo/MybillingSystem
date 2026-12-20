import type { Product } from './types'

/**
 * Ranks items for what was typed: an exact short code first, then names that start with it, then a word that starts
 * with it, then names containing it, then the category, then the letters in order (a typo-proof last try: "atta" finds
 * "Aashirvaad Atta", "ashrvd" too). Hindi and English names both count.
 */
export function rankItems(products: Product[], query: string, category: string | null, limit = 12): Product[] {
  const q = query.trim().toLowerCase()
  const pool = category ? products.filter((p) => (p.category ?? '').toLowerCase() === category.toLowerCase()) : products
  if (!q) return category ? pool.slice(0, limit) : []
  const words = q.split(/\s+/)
  const scored: { p: Product; s: number }[] = []
  for (const p of pool) {
    const names = [p.name, p.nameEn, p.nameHi].filter(Boolean).map((n) => n!.toLowerCase())
    let s = 0
    if (p.barcode && p.barcode.toLowerCase() === q) s = 100
    else if (names.some((n) => n.startsWith(q))) s = 80
    else if (names.some((n) => n.split(/[\s/,-]+/).some((w) => w.startsWith(q)))) s = 60
    else if (names.some((n) => n.includes(q))) s = 40
    // Words in any order: "shirt m red" finds "Cotton shirt Red M".
    else if (words.length > 1 && names.some((n) => { const has = n.split(/[\s/,-]+/); return words.every((w) => has.some((x) => x.startsWith(w))) })) s = 35
    // Medicines: the same salt finds every brand of it, so the counter can offer a substitute.
    else if ((p.salt ?? '').toLowerCase().includes(q)) s = 30
    else if ((p.category ?? '').toLowerCase().includes(q)) s = 20
    else if (names.some((n) => inOrder(n, q))) s = 10
    if (s > 0) scored.push({ p, s: s + (p.stock > 0 ? 1 : 0) })
  }
  return scored.sort((a, b) => b.s - a.s || a.p.name.localeCompare(b.p.name)).slice(0, limit).map((x) => x.p)
}

/** Whether the letters of q appear in n in the same order. */
function inOrder(n: string, q: string) {
  let i = 0
  for (const c of n) if (c === q[i]) i++
  return q.length >= 3 && i === q.length
}
