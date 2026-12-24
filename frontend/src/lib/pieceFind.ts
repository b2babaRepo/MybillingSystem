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
