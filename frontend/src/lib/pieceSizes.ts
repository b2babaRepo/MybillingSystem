/** The shopkeeper's own sizes (px) for the jewellery counter's category boxes and pictures, kept on this device. */
export type SizeKey = 'catW' | 'catH' | 'picW' | 'picH'
export type PieceSizes = Partial<Record<SizeKey, number>>
/** Smallest, largest and usual size of each. The usual picture width fills the row, so it is only where the slider starts. */
export const SIZE_LIMITS: Record<SizeKey, { min: number; max: number; usual: number }> = {
  catW: { min: 110, max: 340, usual: 130 },
  catH: { min: 64, max: 200, usual: 92 },
  picW: { min: 140, max: 480, usual: 280 },
  picH: { min: 90, max: 420, usual: 196 },
}
const KEY = 'gk-jwl-sizes'
const KEYS = Object.keys(SIZE_LIMITS) as SizeKey[]

export const clampSize = (key: SizeKey, n: number) => Math.round(Math.min(SIZE_LIMITS[key].max, Math.max(SIZE_LIMITS[key].min, n)))

/** Only known sizes within their limits: a broken note on the device never breaks the screen. */
export function readSizes(text: string | null): PieceSizes {
  try {
    const raw = JSON.parse(text ?? '{}') as Record<string, unknown> | null
    const out: PieceSizes = {}
    for (const k of KEYS) { const v = raw?.[k]; if (typeof v === 'number' && Number.isFinite(v)) out[k] = clampSize(k, v) }
    return out
  } catch { return {} }
}
export const savedSizes = (): PieceSizes => { try { return readSizes(localStorage.getItem(KEY)) } catch { return {} } }
export function saveSizes(s: PieceSizes) {
  try { if (KEYS.some((k) => s[k] !== undefined)) localStorage.setItem(KEY, JSON.stringify(s)); else localStorage.removeItem(KEY) } catch { /* no storage: kept for this visit */ }
}
