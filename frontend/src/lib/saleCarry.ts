import { useEffect } from 'react'
import type { BillNote } from './billComment'
import type { CartLine } from './data'

/** The open bill handed from one sale screen (menu or counter) to the other when the shopkeeper switches. */
export interface Carried { shopId: string; cart: CartLine[]; customerId: string; note?: BillNote }

let carried: Carried | null = null

/** Leaves a bill for the next sale screen (only one with lines on it). */
export function leaveCarried(c: Carried) { if (c.cart.length > 0) carried = c }

/** The bill the other screen left for this shop, if any (read in a state initialiser). */
export function peekCarried(shopId: string): Carried | null {
  return carried && carried.shopId === shopId && carried.cart.length > 0 ? carried : null
}

/** Takes the bill the other screen left for this shop, once. */
export function takeCarried(shopId: string): Carried | null {
  const c = peekCarried(shopId)
  carried = null
  return c
}

/** Keeps the shared bill equal to this screen's bill on every change, so the next sale screen opens with it
 *  (it renders before this one unmounts, so handing over on unmount would be too late). An empty bill clears it. */
export function useCarryOnLeave(shopId: string, cart: CartLine[], customerId: string, note?: BillNote) {
  useEffect(() => { carried = cart.length > 0 ? { shopId, cart, customerId, note } : null }, [shopId, cart, customerId, note])
}

/** Test-only: clears what is being carried. */
export function clearCarried() { carried = null }
