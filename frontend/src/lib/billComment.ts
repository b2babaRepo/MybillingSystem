/** A comment on a bill, and whether only the shop sees it. */
export interface BillNote { text: string; shopOnly: boolean }
export const noNote: BillNote = { text: '', shopOnly: false }
export const maxComment = 300

/** As it is sent with the bill. */
export const noteFields = (note: BillNote | undefined) => ({ comment: note?.text.trim() || null, commentPrivate: !!note?.text.trim() && note.shopOnly })

const keyOf = (shopId: string) => `gk-bill-comments:${shopId}`
const read = (shopId: string): Record<string, number> => {
  try { return JSON.parse(localStorage.getItem(keyOf(shopId)) ?? '{}') as Record<string, number> } catch { return {} }
}

/** Counts the lines of a printed comment, so the ones used often can be tapped next time. Kept on this device. */
export function rememberComment(shopId: string, note: BillNote | undefined) {
  if (!note?.text.trim() || note.shopOnly) return
  const used = read(shopId)
  for (const line of note.text.split('\n').map((x) => x.trim()).filter((x) => x.length > 2 && x.length <= 80)) used[line] = (used[line] ?? 0) + 1
  const kept = Object.entries(used).sort((a, b) => b[1] - a[1]).slice(0, 30)
  try { localStorage.setItem(keyOf(shopId), JSON.stringify(Object.fromEntries(kept))) } catch { /* no storage: only the ready ones */ }
}

/** Up to three to tap: written at least twice in this shop, then the ready ones. */
export function oftenUsed(shopId: string, ready: string[]): string[] {
  const own = Object.entries(read(shopId)).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).map(([text]) => text)
  return [...new Set([...own, ...ready])].slice(0, 3)
}

/** The comment with one more line, unless it is there already or won't fit. */
export function addLine(text: string, line: string): string {
  if (text.split('\n').some((x) => x.trim() === line)) return text
  const next = text.trim() ? `${text.trimEnd()}\n${line}` : line
  return next.length <= maxComment ? next : text
}
