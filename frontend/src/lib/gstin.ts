import { GST_STATES } from './states'

const CODES = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ'

/** The GSTIN's 15th character, worked out from the first 14 by the GSTN's method (base 36, weights 1 and 2). */
export function gstinCheckChar(first14: string): string | null {
  let sum = 0
  for (let i = 0; i < 14; i++) {
    const v = CODES.indexOf(first14[i])
    if (v < 0) return null
    const p = v * (i % 2 === 0 ? 1 : 2)
    sum += Math.floor(p / 36) + (p % 36)
  }
  return CODES[(36 - (sum % 36)) % 36]
}

/** The holder type, from the PAN's 4th letter. */
const HOLDER: Record<string, string> = {
  P: 'person', C: 'company', F: 'firm', H: 'huf', A: 'aop', B: 'boi', T: 'trust', G: 'government', L: 'local', J: 'artificial',
}

export interface GstinInfo { ok: boolean; problem?: 'shape' | 'state' | 'check'; state?: string; stateCode?: string; pan?: string; holder?: string }

/** What a GSTIN says about itself, with no lookup: is it well formed, which state, whose PAN, what kind of holder. */
export function readGstin(raw: string): GstinInfo {
  const g = raw.replace(/\s/g, '').toUpperCase()
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g)) return { ok: false, problem: 'shape' }
  const stateCode = g.slice(0, 2)
  const base = { stateCode, state: GST_STATES[stateCode], pan: g.slice(2, 12), holder: HOLDER[g[5]] ?? 'other' }
  if (!GST_STATES[stateCode] && stateCode !== '97' && stateCode !== '99') return { ...base, ok: false, problem: 'state' }
  if (gstinCheckChar(g.slice(0, 14)) !== g[14]) return { ...base, ok: false, problem: 'check' }
  return { ...base, ok: true }
}

/** The GST portal's own public search: the shop solves its captcha there and sees the registered name and status. */
export const GST_PORTAL_SEARCH = 'https://services.gst.gov.in/services/searchtp'
