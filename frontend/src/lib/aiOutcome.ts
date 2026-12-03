import { request } from './api'

/** One line as the AI read it, or as it was finally saved: comparable fields only. */
export interface OutcomeLine { key: string; fields: Record<string, string | number | null> }

/** What the shop did with an AI read: lines kept exactly, changed (and which fields), removed, and added by hand. */
export interface AiOutcome { read: number; kept: number; changed: number; removed: number; added: number; fields: Record<string, number> }

const same = (a: string | number | null | undefined, b: string | number | null | undefined) =>
  (a ?? '') === (b ?? '') || (a != null && b != null && a !== '' && b !== '' && Number(a) === Number(b))

/** Compares the read lines with the saved ones by key (the words read off the bill or list). */
export function compareRead(read: OutcomeLine[], saved: OutcomeLine[]): AiOutcome {
  const out: AiOutcome = { read: read.length, kept: 0, changed: 0, removed: 0, added: 0, fields: {} }
  const left = [...saved]
  for (const r of read) {
    const at = left.findIndex((s) => s.key === r.key)
    if (at < 0) { out.removed++; continue }
    const s = left.splice(at, 1)[0]
    const changed = Object.keys(r.fields).filter((f) => !same(r.fields[f], s.fields[f]))
    if (changed.length === 0) out.kept++
    else {
      out.changed++
      for (const f of changed) out.fields[f] = (out.fields[f] ?? 0) + 1
    }
  }
  out.added = left.length
  return out
}

/** Sends the counts (no names or amounts) for the team's AI quality view. Never blocks the shop's work. */
export function reportOutcome(feature: 'counter' | 'purchaseBill', outcome: AiOutcome) {
  if (outcome.read === 0) return
  void request('/v1/ai/outcome', 'POST', { feature, ...outcome }).catch(() => undefined)
}
