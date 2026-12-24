import { api } from './api'
import type { JewelleryPiece } from './jewellery'

/** Whether the counter's text is a tag (J-12, 12, or the QR's GKJ:12), which adds its piece at once; anything else is a name to choose by. */
export const isTag = (text: string) => /^(gkj:\s*|j\s*-?\s*)?\d+$/i.test(text.trim())

/**
 * The pieces a name found, the likeliest first: a word of the piece's own name starting with it, then its group, then
 * anything else. "ring" is a Gents ring before it is a Jhumka in the group Earring, as Enter takes the first.
 */
export function likeliest<T extends { name: string; category: string | null }>(pieces: T[], text: string): T[] {
  const words = text.toLowerCase().split(/\s+/).filter(Boolean)
  const starts = (of: string | null) => { const parts = (of ?? '').toLowerCase().split(/[\s/()-]+/); return words.every((w) => parts.some((x) => x.startsWith(w))) }
  const rank = (p: T) => (starts(p.name) ? 0 : starts(`${p.name} ${p.category ?? ''}`) ? 1 : 2)
  return pieces.map((p) => ({ p, at: rank(p) })).sort((a, b) => a.at - b.at).map((x) => x.p)
}

export const findPieces = (status: 'in' | 'all', text: string) => api<JewelleryPiece[]>(`/v1/jewellery/pieces?status=${status}&q=${encodeURIComponent(text)}`)

/** What a scanned or typed text adds: its one piece, 'many' to choose from, or why there is none (a jwl.* text and its values). */
export async function pieceFor(text: string, onBill: string[]): Promise<JewelleryPiece | 'many' | { why: string; values: Record<string, string> }> {
  const found = await findPieces('all', text)
  const free = found.filter((p) => !p.sold && !onBill.includes(p.id))
  if (free.length === 1 || (free.length > 0 && isTag(text))) return free[0]!
  if (free.length > 1) return 'many'
  // Say why: on this bill already, sold before, or nothing like it.
  const here = found.find((p) => onBill.includes(p.id))
  const sold = found.find((p) => p.sold)
  return here ? { why: 'jwl.tagOnBill', values: { tag: `J-${here.tagNo}` } } : !isTag(text) ? { why: 'jwl.nameNotFound', values: { name: text } }
    : sold ? { why: 'jwl.tagSold', values: { tag: `J-${sold.tagNo}` } } : { why: 'jwl.tagNotFound', values: { tag: text } }
}
