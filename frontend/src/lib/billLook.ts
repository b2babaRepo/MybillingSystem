/** The bill counter's two looks from the design canvas; chosen in shop settings and remembered on this device. */
export const LOOKS = ['midnight', 'daylight'] as const
export type Look = (typeof LOOKS)[number]
const LOOK_KEY = 'gk-bill-look'
export function savedLook(): Look {
  try { const v = localStorage.getItem(LOOK_KEY); return v === 'midnight' || v === 'daylight' ? v : 'daylight' } catch { return 'daylight' }
}
export function saveLook(l: Look) {
  try { localStorage.setItem(LOOK_KEY, l) } catch { /* the choice lasts this visit */ }
}
