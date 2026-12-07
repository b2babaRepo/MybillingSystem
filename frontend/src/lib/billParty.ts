import { useEffect, useRef, useSyncExternalStore } from 'react'

/** The party chosen in the bill header: a customer for the sale tabs, a supplier for the buying tabs. Kept for this browser tab. */
export interface BillParty { customerId: string; supplierId: string }

const KEY = 'gk-bill-party'
const EVENT = 'gk-bill-party'
let cache: BillParty | null = null

function read(): BillParty {
  if (cache) return cache
  try { cache = { customerId: '', supplierId: '', ...JSON.parse(sessionStorage.getItem(KEY) ?? '{}') } } catch { cache = { customerId: '', supplierId: '' } }
  return cache!
}

export function setBillParty(patch: Partial<BillParty>) {
  const now = read()
  if (Object.entries(patch).every(([k, v]) => now[k as keyof BillParty] === v)) return
  cache = { ...now, ...patch }
  try { sessionStorage.setItem(KEY, JSON.stringify(cache)) } catch { /* private mode: keep it in memory */ }
  window.dispatchEvent(new Event(EVENT))
}

const subscribe = (f: () => void) => { window.addEventListener(EVENT, f); return () => window.removeEventListener(EVENT, f) }

export function useBillParty(): BillParty {
  return useSyncExternalStore(subscribe, read)
}

/**
 * Keeps a screen's own party choice and the header's in step: a pick in the header reaches the screen,
 * and a pick made inside the screen (or one it opened with) reaches the header.
 */
export function useSyncedParty(kind: keyof BillParty, local: string, setLocal: (id: string) => void) {
  const shared = useBillParty()[kind]
  const seen = useRef('')
  useEffect(() => {
    if (local !== seen.current) { seen.current = local; setBillParty({ [kind]: local }) }
    else if (shared !== local) { seen.current = shared; setLocal(shared) }
  })
}
