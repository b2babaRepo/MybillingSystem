import { getLook } from './look'

/** The bill counter's two looks from the design canvas. It follows the app look picked in shop settings:
    Midnight there gives the dark counter, every other look the light (Daylight) one. */
export const LOOKS = ['midnight', 'daylight'] as const
export type Look = (typeof LOOKS)[number]
export function savedLook(): Look {
  try { return getLook() === 'midnight' ? 'midnight' : 'daylight' } catch { return 'daylight' }
}
