import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { request } from '../lib/api'
import { appLockMatches, clearAppLock, MAX_WRONG, rightPasscode, wrongPasscode, wrongSoFar } from '../lib/appLock'
import { getSession, setSession } from '../lib/session'

/** The passcode keypad shown by {@link AppLockGate}; loaded only when the app is locked. */
export function AppLockScreen({ onOpen }: { onOpen: () => void }) {
  const { t } = useTranslation()
  const [pin, setPin] = useState('')
  const [wrong, setWrong] = useState(wrongSoFar)
  // Seconds left to wait after too many wrong tries.
  const [waiting, setWaiting] = useState(0)
  const setLocked = (on: boolean) => { if (!on) onOpen() }

  // Counts down the wait after too many wrong tries.
  useEffect(() => {
    if (waiting <= 0) return
    const timer = setTimeout(() => setWaiting((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [waiting])

  // A computer's keys work on the lock too: digits, Backspace, Enter to open.
  const keys = useRef<{ press: (d: string) => void; back: () => void; open: () => void }>({ press: () => {}, back: () => {}, open: () => {} })
  useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); keys.current.press(e.key) }
      else if (e.key === 'Backspace') { e.preventDefault(); keys.current.back() }
      else if (e.key === 'Enter') { e.preventDefault(); keys.current.open() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  /** Signs out on this phone and on the server, and removes the passcode. */
  function signOut() {
    void request('/v1/auth/sign-out', 'POST', { refreshToken: getSession()?.refreshToken }).catch(() => {})
    clearAppLock(); setSession(null); setLocked(false); setWrong(0)
  }

  async function check(value: string) {
    if (await appLockMatches(value)) {
      rightPasscode()
      setLocked(false); setPin(''); setWrong(0)
      return
    }
    const tries = wrongPasscode()
    setWrong(tries); setPin('')
    if (tries >= MAX_WRONG) signOut()
    else if (tries % 5 === 0) setWaiting(30)
  }

  const press = (digit: string) => {
    if (waiting) return
    const next = (pin + digit).slice(0, 6)
    setPin(next)
    if (next.length >= 4) void appLockMatches(next).then((ok) => { if (ok || next.length === 6) void check(next) })
  }
  // The keyboard listener calls the latest handlers; updated after each render, never during it.
  useEffect(() => {
    keys.current = { press, back: () => setPin(pin.slice(0, -1)), open: () => { if (pin.length >= 4 && !waiting) void check(pin) } }
  })

  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 bg-brand p-6 text-white">
      <span aria-hidden className="text-5xl">🔒</span>
      <h1 className="text-xl font-bold">{t('appLock.title')}</h1>
      <div className="flex gap-3" aria-label={t('appLock.entered', { count: pin.length })}>
        {Array.from({ length: Math.max(4, pin.length) }, (_, i) => <span key={i} className={`h-4 w-4 rounded-full border-2 border-white ${i < pin.length ? 'bg-white' : ''}`} />)}
      </div>
      <p role="status" className="min-h-6 text-center text-sm font-semibold">{waiting ? t('appLock.wait', { seconds: waiting }) : wrong ? t('appLock.wrongLeft', { count: MAX_WRONG - wrong }) : ''}</p>
      <div className="grid w-full max-w-xs grid-cols-3 gap-3">
        {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
          <button key={d} onClick={() => press(d)} disabled={!!waiting} className="h-16 rounded-2xl bg-white/15 text-2xl font-bold active:bg-white/30 disabled:opacity-40">{d}</button>
        ))}
        <button onClick={() => setPin(pin.slice(0, -1))} aria-label={t('appLock.back')} className="h-16 rounded-2xl text-2xl">⌫</button>
        <button onClick={() => press('0')} disabled={!!waiting} className="h-16 rounded-2xl bg-white/15 text-2xl font-bold active:bg-white/30 disabled:opacity-40">0</button>
        <button onClick={() => void check(pin)} disabled={pin.length < 4 || !!waiting} aria-label={t('appLock.open')} className="h-16 rounded-2xl text-2xl disabled:opacity-40">✓</button>
      </div>
      <button onClick={signOut} className="min-h-11 text-sm font-semibold underline">{t('appLock.forgot')}</button>
    </div>
  )
}
