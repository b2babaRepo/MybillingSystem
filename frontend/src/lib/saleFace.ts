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
 * Feeds keys in; returns the code when a fast burst of 5+ characters (the shop's own codes have 5 to 7 digits) ends with Enter, else null.
 */
export class ScanBuffer {
  private chars = ''
  private last = 0
  private gapMs: number
  private min: number
  constructor(gapMs = 60, min = 5) { this.gapMs = gapMs; this.min = min }
  /** How many characters of a burst are in: 1 just after its first. */
  get size() { return this.chars.length }
  key(key: string, at: number): string | null {
    if (key === 'Enter') { const code = this.chars; this.chars = ''; return code.length >= this.min ? code : null }
    if (key.length !== 1) return null
    this.chars = at - this.last > this.gapMs ? key : this.chars + key
    this.last = at
    return null
  }
}

/** Boxes a scan may land in by mistake: a quantity, a rate, the money received. `keep` returns what puts their values back. */
export interface ScanBoxes { selector: string; keep: () => () => void }

/**
 * Listens for a scanner gun anywhere on the page. A search box handles its own Enter, so it is left alone. In one of `boxes`
 * a fast burst that ends with Enter is a scan too: the box gets its value back and the item is added.
 */
export function useScannerGun(onCode: (code: string) => void, boxes?: ScanBoxes) {
  const cb = useRef({ onCode, boxes })
  useEffect(() => { cb.current = { onCode, boxes } })
  useEffect(() => {
    const buf = new ScanBuffer()
    let putBack: (() => void) | null = null
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null
      const inBox = !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
      const ours = inBox && !!cb.current.boxes && el!.matches(cb.current.boxes.selector)
      if ((inBox && !ours) || e.ctrlKey || e.altKey || e.metaKey) return
      const code = buf.key(e.key, e.timeStamp)
      // Before the burst's first character reaches the box: remember what it held.
      if (!code && buf.size === 1) putBack = ours ? cb.current.boxes!.keep() : null
      if (!code) return
      e.preventDefault()
      if (ours) { e.stopPropagation(); el!.blur(); putBack?.() }
      putBack = null
      cb.current.onCode(code)
    }
    // First in line, so a box's own Enter (save the bill, next box) does not run on a scan.
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
}
