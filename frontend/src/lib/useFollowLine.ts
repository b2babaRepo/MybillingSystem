import { useEffect, useRef } from 'react'

export interface FollowedLine { productId?: string | null; name: string; quantity: number; bags?: number | null }

/** The line that was just added to, or -1: a new one at the end, else the one whose quantity went up. */
export function addedLine(before: readonly FollowedLine[], now: readonly FollowedLine[]): number {
  if (now.length > before.length) return now.length - 1
  if (now.length < before.length) return -1
  const same = (a: FollowedLine, b: FollowedLine) => a.productId === b.productId && a.name === b.name
  if (!now.every((l, i) => same(l, before[i]))) return -1
  return now.findIndex((l, i) => l.quantity > before[i].quantity)
}

/**
 * Keeps the line just added in view, so a long bill is never scrolled by hand while items are being scanned. Lines carry
 * data-line; `find` may name something below the line to bring in with it (the box for the next item). `open`: the bill is
 * a sheet that has just opened (phones), so it starts at the newest line, with what comes after it in view.
 */
export function useFollowLine(cart: readonly FollowedLine[], find: (line: number) => Element | null | undefined, open = false) {
  const before = useRef(cart)
  const newest = useRef(-1)
  const finder = useRef(find)
  useEffect(() => { finder.current = find })
  useEffect(() => {
    const line = addedLine(before.current, cart)
    before.current = cart
    if (line >= 0) finder.current(line)?.scrollIntoView({ block: 'nearest' })
    newest.current = line >= 0 ? line : Math.min(newest.current, cart.length - 1)
  }, [cart])
  useEffect(() => {
    if (open) finder.current(newest.current >= 0 ? newest.current : before.current.length - 1)?.scrollIntoView({ block: 'center' })
  }, [open])
}
