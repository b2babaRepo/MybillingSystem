import { api } from './api'
import { getSession } from './session'

/**
 * Admin screens get people's numbers and emails hidden ("XXXXXX1234"); this asks the server for the whole value
 * (report: Accountable platform admin controls, step 6). The server asks for a reason (the app's reason box), logs it
 * and allows 20 an hour, so a value shown once is kept for this visit instead of being asked for again.
 */
export interface Revealed { phone: string; email: string | null }

const shown = new Map<string, Revealed>()
/** Whose numbers these are: a different (or no) signed-in person starts with none. */
let shownFor: string | null = null
const mine = () => { const me = getSession()?.user.id ?? null; if (me !== shownFor) { shown.clear(); shownFor = me } }

/** Signing out (or another person signing in) forgets every number shown, so the next person on this browser sees none. */
export function forgetRevealed() { shown.clear() }

export async function revealPerson(userId: string): Promise<Revealed> {
  mine()
  const known = shown.get(userId)
  if (known) return known
  const person = await api<Revealed>(`/v1/platform/users/${userId}/reveal`, 'POST', {})
  shown.set(userId, person)
  return person
}

export const revealedNow = (userId: string): Revealed | undefined => { mine(); return shown.get(userId) }
