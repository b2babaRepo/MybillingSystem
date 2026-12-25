import { useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { useWide } from './useWide'

/**
 * A phone's bill screens put their search in the app's top bar, in place of the shop's name (PieceTiles.css hides the
 * rest while `data-phone-head` is set). Null on a computer, or when `on` is false: the search then stays on the page.
 */
export function usePhoneHead(on: boolean): HTMLElement | null {
  const wide = useWide()
  const [slot, setSlot] = useState<HTMLElement | null>(null)
  useLayoutEffect(() => {
    if (!on || wide) { setSlot(null); return }
    const el = document.getElementById('head-slot')
    if (!el) return
    document.documentElement.dataset.phoneHead = ''
    setSlot(el)
    return () => { delete document.documentElement.dataset.phoneHead }
  }, [on, wide])
  return slot
}

/** The open profile sheet: where the screen under it puts its own choices, and how to close the sheet and then act. */
interface ProfileSlot { el: HTMLElement; run: (action: () => void) => void }
let profile: ProfileSlot | null = null
const watchers = new Set<() => void>()
export function setProfileSlot(next: ProfileSlot | null) { profile = next; watchers.forEach((f) => f()) }
const watch = (f: () => void) => { watchers.add(f); return () => { watchers.delete(f) } }
export const useProfileSlot = () => useSyncExternalStore(watch, () => profile)
