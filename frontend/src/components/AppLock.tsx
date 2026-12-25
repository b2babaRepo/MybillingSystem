import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react'
import { hasAppLock, RELOCK_MS } from '../lib/appLockOn'
import { getSession, subscribeSession } from '../lib/session'

const AppLockScreen = lazy(() => import('./AppLockScreen').then((m) => ({ default: m.AppLockScreen })))

/**
 * Shows the app only after the passcode set on this phone: on opening, and again after it has been in the background
 * for {@link RELOCK_MS}. Signed out, there is nothing to lock. Every five wrong tries wait 30 seconds, and
 * {@link MAX_WRONG} in a row (counted on the phone, so a reload doesn't reset them) sign out, as "Forgot passcode?" does:
 * the owner signs in again with their password or an SMS code. Entries not yet sent stay on the phone and go after.
 */
export function AppLockGate({ children }: { children: ReactNode }) {
  const [signedIn, setSignedIn] = useState(() => !!getSession())
  const [locked, setLocked] = useState(() => hasAppLock())
  const hiddenAt = useRef<number | null>(null)

  useEffect(() => subscribeSession(() => setSignedIn(!!getSession())), [])
  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === 'hidden') hiddenAt.current = Date.now()
      else if (hiddenAt.current && Date.now() - hiddenAt.current > RELOCK_MS && hasAppLock()) setLocked(true)
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [])

  if (!signedIn || !locked) return <>{children}</>
  return <Suspense fallback={<div className="fixed inset-0 z-[60] bg-brand" />}><AppLockScreen onOpen={() => setLocked(false)} /></Suspense>
}
