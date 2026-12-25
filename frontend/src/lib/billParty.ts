import { useEffect, useRef, useSyncExternalStore } from 'react'
import { getSession } from './session'

/**
 * The party chosen in the bill header: a customer for the sale tabs, a supplier for the buying tabs. Kept for this browser tab.
 * billDate: the sale counter's bill date when the owner dates bills back (yyyy-mm-dd); empty for today.
 * pos: the state picked on the jewellery bill for its goods to go to; empty to go by the customer. Another customer starts it afresh.
 */
export interface BillParty { customerId: string; supplierId: string; billDate: string; pos: string }

const KEY = 'gk-bill-party'
const EVENT = 'gk-bill-party'
let cache: BillParty | null = null
/** The shop the party was picked in: after switching shops, another shop's customer must not be on the bill. */
let cacheShop: string | null = null
const shopNow = () => { return getSession()?.shopId ?? '' }

function read(): BillParty {
  const shop = shopNow()
  if (cache && cacheShop === shop) return cache
  cacheShop = shop
  try { const saved = JSON.parse(sessionStorage.getItem(KEY) ?? '{}') as Partial<BillParty> & { shop?: string }; cache = { customerId: '', supplierId: '', billDate: '', pos: '', ...(saved.shop === shop ? { customerId: saved.customerId ?? '', supplierId: saved.supplierId ?? '', billDate: saved.billDate ?? '' } : {}) } } catch { cache = { customerId: '', supplierId: '', billDate: '', pos: '' } }
  return cache!
}

/** The choices after a change. Another customer drops the state picked for the last one's goods. */
export const nextParty = (now: BillParty, patch: Partial<BillParty>): BillParty =>
  ({ ...now, ...(patch.customerId !== undefined && patch.customerId !== now.customerId ? { pos: '' } : null), ...patch })

export function setBillParty(patch: Partial<BillParty>) {
  const now = read()
  if (Object.entries(patch).every(([k, v]) => now[k as keyof BillParty] === v)) return
  cache = nextParty(now, patch)
  try { sessionStorage.setItem(KEY, JSON.stringify({ ...cache, shop: cacheShop })) } catch { /* private mode: keep it in memory */ }
  window.dispatchEvent(new Event(EVENT))
}

const subscribe = (f: () => void) => { window.addEventListener(EVENT, f); return () => window.removeEventListener(EVENT, f) }

/** Today in India, as yyyy-mm-dd. */
export const todayIso = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10)

/** The first day the owner may date a sale back to: the 1st of this month (an older bill would change a filed GST return). */
export const firstBackDate = () => `${todayIso().slice(0, 8)}01`

/** The counter's bill date when it is dated back (and still allowed); null for today. */
export function backDate(party: BillParty): string | null {
  const d = party.billDate
  return d && d < todayIso() && d >= firstBackDate() ? d : null
}

/** A back-dated bill's time: that day, at this moment's time of day in India. */
export const backDatedAt = (day: string) => new Date(`${day}T${new Date(Date.now() + 330 * 60_000).toISOString().slice(11, 19)}+05:30`).toISOString()

export function useBillParty(): BillParty {
  return useSyncExternalStore(subscribe, read)
}

/**
 * Keeps a screen's own party choice and the header's in step: a pick in the header reaches the screen,
 * and a pick made inside the screen (or one it opened with) reaches the header.
 */
export function useSyncedParty(kind: keyof BillParty, local: string, setLocal: (id: string) => void) {
  useBillParty()
  const seen = useRef('')
  useEffect(() => {
    if (local !== seen.current) { seen.current = local; setBillParty({ [kind]: local }) }
    else {
      // The header's choice as it is now: the one from this render is old when the effect runs twice on opening.
      const now = read()[kind]
      if (now !== local) { seen.current = now; setLocal(now) }
    }
  })
}

/** useSyncedParty for a screen that shows the header only some of the time: put this beside the header. */
export function PartySync({ kind, local, setLocal }: { kind: keyof BillParty; local: string; setLocal: (id: string) => void }) {
  useSyncedParty(kind, local, setLocal)
  return null
}

/**
 * A mobile number typed in the customer box that no customer has: the counter offers to add them. "+91 98…" and
 * "098…" count as the same ten digits.
 */
/**
 * A new customer typed by name, with or without their mobile ("Ramesh contractor 98765 43210"): the name, and the number if
 * there is one nobody has yet. Null when it is only digits (that is newMobile), too short, or the number is already known.
 */
export function newNamed(typed: string, knownPhones: (string | null | undefined)[]): { name: string; phone: string } | null {
  const raw = typed.trim()
  const match = raw.match(/(?:\+?91[\s-]?)?[6-9](?:[\s-]?\d){9}/)
  const digits = match ? match[0].replace(/\D/g, '').slice(-10) : ''
  const name = (match ? raw.replace(match[0], ' ') : raw).replace(/\s+/g, ' ').trim()
  if (name.length < 2 || !/\p{L}/u.test(name)) return null
  if (digits && knownPhones.some((p) => (p ?? '').replace(/\D/g, '').endsWith(digits))) return null
  return { name: name.slice(0, 120), phone: digits }
}

export function newMobile(typed: string, knownPhones: (string | null | undefined)[]): string | null {
  let d = typed.replace(/[\s\-+()]/g, '')
  if (!/^\d+$/.test(d)) return null
  if (d.length === 12 && d.startsWith('91')) d = d.slice(2)
  else if (d.length === 11 && d.startsWith('0')) d = d.slice(1)
  if (!/^[6-9]\d{9}$/.test(d)) return null
  return knownPhones.some((p) => (p ?? '').replace(/\D/g, '').endsWith(d)) ? null : d
}
