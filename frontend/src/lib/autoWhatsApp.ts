import { useEffect, useRef, useState } from 'react'
import { whatsAppLink } from './format'

/**
 * "Pay & WhatsApp": the bill is saved, its page opens, and the page opens the shopkeeper's own WhatsApp with the message
 * ready. Kept in this tab between the two screens, for one bill and one minute.
 */
const KEY = 'gk-autowa'
/** A phone lets a page open another app only for about 5 seconds after a tap, so the bill's link is not waited for longer. */
const WAIT = 3500
const OLD = 60_000

/** How long to wait for the bill's link: until the 5 seconds are nearly over; once they are, there is no hurry left, so the link gets its chance. */
export const waitFor = (since: number, ready: boolean) => (ready ? 0 : since < WAIT ? WAIT - since : WAIT)

export interface WhatsAppNext { billId: string; phone: string | null; at: number }

export function whatsAppNext(billId: string, phone: string | null | undefined) {
  try { sessionStorage.setItem(KEY, JSON.stringify({ billId, phone: phone ?? null, at: Date.now() })) } catch { /* no storage: the page has its WhatsApp button */ }
}

export function readWhatsAppNext(billId: string, now = Date.now()): WhatsAppNext | null {
  try {
    const kept = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as WhatsAppNext | null
    return kept?.billId === billId && now - kept.at < OLD ? kept : null
  } catch { return null }
}

/** Opens WhatsApp once for the bill just saved. The answer is for the screen: whose chat, and whether the browser let it open. */
export function useAutoWhatsApp(billId: string | undefined, text: string, ready: boolean) {
  const [state, setState] = useState<{ opened: boolean; phone: string | null } | null>(null)
  const latest = useRef(text)
  useEffect(() => { latest.current = text }, [text])
  useEffect(() => {
    const next = billId ? readWhatsAppNext(billId) : null
    if (!next) return
    const open = () => {
      try { sessionStorage.removeItem(KEY) } catch { /* read above, so it is there */ }
      const win = window.open(whatsAppLink(next.phone, latest.current), '_blank')
      if (win) win.opener = null
      setState({ opened: !!win, phone: next.phone })
    }
    const timer = setTimeout(open, waitFor(Date.now() - next.at, ready))
    return () => clearTimeout(timer)
  }, [billId, ready])
  return state
}
