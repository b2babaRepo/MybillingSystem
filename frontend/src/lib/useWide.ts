import { useSyncExternalStore } from 'react'

const QUERY = '(min-width: 1024px)'
const subscribe = (f: () => void) => { const m = window.matchMedia?.(QUERY); m?.addEventListener('change', f); return () => m?.removeEventListener('change', f) }

/** True on a large screen (the lg breakpoint), where wide grids fit. */
export function useWide(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia?.(QUERY).matches ?? false)
}

const XL = '(min-width: 1280px)'
const subscribeXl = (f: () => void) => { const m = window.matchMedia?.(XL); m?.addEventListener('change', f); return () => m?.removeEventListener('change', f) }

/** True at the xl breakpoint, where the bill is drawn as a full invoice table. */
export function useExtraWide(): boolean {
  return useSyncExternalStore(subscribeXl, () => window.matchMedia?.(XL).matches ?? false)
}
