/**
 * A bill saved on a phone opens its own page: "Bill saved", the paper, and what to do next. Kept for this one bill in this tab,
 * so the same bill opened later from a list is an ordinary bill page.
 */
const KEY = 'gk-just-saved'
export interface JustSaved { id: string; /** The bill screen it came from: New bill goes there. */ back: string; /** Cash to hand back. */ change: number }
export function justSaved(id: string, back: string, change = 0) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ id, back, change: Math.max(0, change) })) } catch { /* no storage: the ordinary page opens */ }
}
export function readJustSaved(billId: string): JustSaved | null {
  try { const kept = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as JustSaved | null; return kept?.id === billId ? kept : null } catch { return null }
}
