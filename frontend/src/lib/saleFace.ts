// The sale screen has two faces on this counter: the category menu (/bill) and the keyboard counter (/counter).
// Which opens on "Bill" is chosen per device; until then the shop's trade and the device decide.
import { useEffect, useRef } from 'react'

export type SaleFace = 'menu' | 'counter'
const KEY = 'gk-sale-face'

export function savedFace(): SaleFace | null {
  try { const v = localStorage.getItem(KEY); return v === 'menu' || v === 'counter' ? v : null } catch { return null }
}
export function saveFace(face: SaleFace) { try { localStorage.setItem(KEY, face) } catch { /* storage off */ } }

/** Barcode-first trades and a keyboard-and-mouse computer start on the counter; touch shops start on the menu. */
export function defaultFace(trades: string[], finePointer: boolean): SaleFace {
  if (trades.some((t) => t === 'jewellery' || t === 'medical' || t === 'supermarket' || t === 'pharmacy')) return 'counter'
  return finePointer ? 'counter' : 'menu'
}

/** The faces the shop's plan opens (platform admin, per plan): one of them only, or both when the plan names both or neither. */
export function allowedFaces(features: readonly string[] | undefined): SaleFace[] {
  const menu = !!features?.includes('sale_menu'), counter = !!features?.includes('sale_counter')
  return menu === counter ? ['menu', 'counter'] : menu ? ['menu'] : ['counter']
}

/** Gold is sold by weight at the day's rate: a jewellery shop's counter is its own, not the keyboard one. */
export const counterPath = (gold: boolean) => (gold ? '/jewellery' : '/counter')

/** The jewellery counter has both faces on one screen: Menu shows the pictures, Counter the grid. This device keeps the last one. */
export type JwlView = 'whole' | 'bill' | 'grid'
const JWL = 'gk-jwl-view'
export const faceOfView = (view: JwlView): SaleFace => (view === 'grid' ? 'counter' : 'menu')
export function savedJwlView(): JwlView | null {
  try { const v = localStorage.getItem(JWL); return v === 'whole' || v === 'bill' || v === 'grid' ? v : null } catch { return null }
}
export function saveJwlView(view: JwlView) { try { localStorage.setItem(JWL, view) } catch { /* storage off */ } }

export function salePath(trades: string[], features?: readonly string[]): '/bill' | '/counter' | '/jewellery' {
  const fine = typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: fine)').matches
  const allowed = allowedFaces(features)
  const gold = trades.length > 0 && trades.every((t) => t === 'jewellery')
  if (gold && allowed.length === 2) return '/jewellery'
  const want = allowed.length === 1 ? allowed[0] : savedFace() ?? defaultFace(trades, fine)
  return want === 'counter' ? counterPath(gold) : '/bill'
}

/**
 * A scanner gun types like a keyboard, only much faster, and ends with Enter.
 * Feeds keys in; returns the code when a fast burst of 6+ characters ends with Enter, else null.
 */
export class ScanBuffer {
  private chars = ''
  private last = 0
  private gapMs: number
  private min: number
  constructor(gapMs = 40, min = 6) { this.gapMs = gapMs; this.min = min }
  key(key: string, at: number): string | null {
    if (key === 'Enter') { const code = this.chars; this.chars = ''; return code.length >= this.min ? code : null }
    if (key.length !== 1) return null
    this.chars = at - this.last > this.gapMs ? key : this.chars + key
    this.last = at
    return null
  }
}

/** Listens for a scanner gun anywhere on the page except while typing in a box (the box handles its own Enter). */
export function useScannerGun(onCode: (code: string) => void) {
  const cb = useRef(onCode)
  useEffect(() => { cb.current = onCode })
  useEffect(() => {
    const buf = new ScanBuffer()
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return
      if (e.ctrlKey || e.altKey || e.metaKey) return
      const code = buf.key(e.key, e.timeStamp)
      if (code) { e.preventDefault(); cb.current(code) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
}
