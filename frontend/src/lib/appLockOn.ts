/** Whether this phone has an app passcode, apart from setting and checking it (appLock.ts): the only part every start needs. */
export const KEY = 'gk-app-lock'
/** How long the app may sit in the background before it asks again. */
export const RELOCK_MS = 2 * 60_000

/** No `rounds`: a passcode saved as a single SHA-256 by an older version, upgraded the next time it is entered right. */
export interface Saved { salt: string; hash: string; rounds?: number; wrong?: number }

export function read(): Saved | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as Saved) : null
  } catch {
    return null
  }
}

export const hasAppLock = () => read() !== null
