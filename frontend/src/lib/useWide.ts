import { useSyncExternalStore } from 'react'

const QUERY = '(min-width: 1024px)'
const subscribe = (f: () => void) => { const m = window.matchMedia?.(QUERY); m?.addEventListener('change', f); return () => m?.removeEventListener('change', f) }

/** True on a large screen (the lg breakpoint), where wide grids fit. */
export function useWide(): boolean {
  return useSyncExternalStore(subscribe, () => window.matchMedia?.(QUERY).matches ?? false)
}
