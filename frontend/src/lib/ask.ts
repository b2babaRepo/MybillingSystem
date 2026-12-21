/**
 * The app's own question box, in place of the browser's prompt() and confirm(): some phone and in-app browsers
 * refuse those pop-ups ("prompt() is not supported"), which silently stopped whatever asked. Call
 * `await ask('Why?')` for a typed answer (null when cancelled), `await confirmAsk('Delete it?')` for yes/no, or
 * `tell('Saved')` for a message with just OK (in place of alert()).
 * One <AskHost /> (components/Ask) at the root of the page shows them.
 */
export interface Question { message: string; value?: string; kind: 'text' | 'confirm' | 'tell' | 'secret' | 'reason'; done: (answer: string | null) => void }

/** Why a platform admin is making a change: one of these, plus a note ("other" needs one). Same list as the server's. */
export const ADMIN_REASONS = ['shop_asked', 'payment', 'new_shop', 'fraud_check', 'legal', 'fix_mistake', 'other'] as const
export type AdminReason = { reason: string; note: string; caseRef?: string }

/** The admin's reason for a change; null when cancelled. The answer comes back as JSON from the box. */
export function askReason(message: string, last?: AdminReason): Promise<AdminReason | null> {
  return new Promise((done) => put({ message, kind: 'reason', value: last ? JSON.stringify(last) : undefined, done: (a) => done(a ? (JSON.parse(a) as AdminReason) : null) }))
}

let show: ((q: Question) => void) | null = null

/** Asked before the box was there (it loads just after the first screen): shown once it is, never taken as a no. */
let early: Question | null = null

function put(q: Question) {
  if (show) return show(q)
  early?.done(null)
  early = q
}

/** AskHost registers how it shows a question; null when it goes away. */
export function setAskHost(host: ((q: Question) => void) | null) {
  show = host
  if (!host || !early) return
  const q = early
  early = null
  host(q)
}

export function ask(message: string, value?: string): Promise<string | null> {
  return new Promise((done) => put({ message, value, kind: 'text', done }))
}

export function confirmAsk(message: string): Promise<boolean> {
  return new Promise((done) => put({ message, kind: 'confirm', done: (a) => done(a !== null) }))
}

/** A passcode: digits only, hidden as they are typed. Null when cancelled. */
export function askSecret(message: string): Promise<string | null> {
  return new Promise((done) => put({ message, kind: 'secret', done }))
}

/** A message with just OK, in place of the browser's alert(). */
export function tell(message: string): Promise<void> {
  return new Promise((done) => put({ message, kind: 'tell', done: () => done() }))
}
