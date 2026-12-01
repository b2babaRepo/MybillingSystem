import { useQuery, useQueryClient } from '@tanstack/react-query'
import QRCode from 'qrcode'
import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { Button } from '../components/ui'
import { api } from '../lib/api'
import { notify } from '../lib/notify'

interface Status { required: boolean; enrolled: boolean; verifiedUntil: string | null }
interface Setup { secret: string; otpAuthUri: string }

/**
 * Admin powers need a code from an authenticator app on this sign-in (backend Identity/AdminTwoStep.cs): set it up
 * once, then type the code on each sign-in and again after a long pause. Until then only this screen shows.
 */
export function AdminCodeGate({ children, onSignOut }: { children: ReactNode; onSignOut: () => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  // Checked every minute and when the tab comes back, so a long pause brings the code screen back.
  const status = useQuery({ queryKey: ['two-step'], queryFn: () => api<Status>('/v1/platform/two-step'), refetchInterval: 60_000, refetchOnWindowFocus: true })
  const [setup, setSetup] = useState<Setup | null>(null)
  const [qr, setQr] = useState('')
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  // Shown once after the first set-up; admin opens when they say they've kept them.
  const [recovery, setRecovery] = useState<string[] | null>(null)

  // The clock the gate checks against, moved on every 15 seconds: the code screen comes back by itself when the time
  // runs out, even if nothing else re-draws the page (the server refuses admin calls after it either way).
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 15_000)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(() => {
    if (setup) void QRCode.toDataURL(setup.otpAuthUri, { width: 240, margin: 1 }).then(setQr)
  }, [setup])

  const s = status.data
  if (!s) return <p className="p-6 text-muted">…</p>
  if (recovery) {
    return (
      <div className="mx-auto flex max-w-md flex-col gap-4 p-4">
        <h1 className="text-2xl font-extrabold">🔑 {t('twoStep.recoveryTitle')}</h1>
        <p className="text-sm text-muted">{t('twoStep.recoveryHint')}</p>
        <ol className="grid grid-cols-2 gap-2 rounded-card bg-white p-4 font-mono text-lg shadow-sm">{recovery.map((c) => <li key={c}>{c}</li>)}</ol>
        <Button onClick={() => setRecovery(null)}>{t('twoStep.recoverySaved')}</Button>
      </div>
    )
  }
  if (!s.required || (s.verifiedUntil && Date.parse(s.verifiedUntil) > now)) return <>{children}</>

  async function start() {
    setBusy(true)
    try { setSetup(await api<Setup>('/v1/platform/two-step/setup', 'POST', {})) } catch (e) { notify.error(e) } finally { setBusy(false) }
  }

  async function verify() {
    setBusy(true)
    try {
      const done = await api<{ recoveryCodes?: string[] } | undefined>('/v1/platform/two-step/verify', 'POST', { code })
      setCode('')
      if (done?.recoveryCodes?.length) setRecovery(done.recoveryCodes)
      notify.success(t('twoStep.verified'))
      await queryClient.invalidateQueries({ queryKey: ['platform'] })
      await queryClient.invalidateQueries({ queryKey: ['two-step'] })
    } catch (e) { notify.error(e) } finally { setBusy(false) }
  }

  const needsSetup = !s.enrolled
  return (
    <div className="mx-auto flex max-w-md flex-col gap-4 p-4">
      <h1 className="text-2xl font-extrabold">🔐 {t('twoStep.title')}</h1>
      <p className="text-sm text-muted">{t('twoStep.why')}</p>
      {needsSetup && !setup && (
        <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
          <h2 className="font-bold">{t('twoStep.setupTitle')}</h2>
          <p className="text-sm">{t('twoStep.step1')}</p>
          <Button disabled={busy} onClick={() => void start()}>{t('twoStep.start')}</Button>
        </section>
      )}
      {(!needsSetup || setup) && (
        <section className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
          {setup && <>
            <p className="text-sm">{t('twoStep.step1')}</p>
            <p className="text-sm">{t('twoStep.step2')}</p>
            {qr && <img src={qr} alt="QR" className="h-56 w-56 self-center" />}
            <p className="break-all text-center font-mono text-sm">{t('twoStep.key')}: {setup.secret.replace(/(.{4})/g, '$1 ').trim()}</p>
            <p className="text-sm">{t('twoStep.step3')}</p>
          </>}
          {!setup && <p className="text-sm">{t('twoStep.ask')}</p>}
          <label className="flex flex-col gap-1 text-sm font-medium">
            {t('twoStep.code')}
            <input value={code} onChange={(e) => setCode(e.target.value.replace(/[^0-9A-Za-z-]/g, '').toUpperCase().slice(0, 9))} autoComplete="one-time-code" autoFocus
              onKeyDown={(e) => { if (e.key === 'Enter' && (code.length === 6 || code.length === 9)) void verify() }}
              className="h-14 rounded-xl border border-line px-3 text-center font-mono text-2xl tracking-[0.4em]" />
          </label>
          <Button disabled={busy || (code.length !== 6 && code.length !== 9)} onClick={() => void verify()}>{t('twoStep.verify')}</Button>
          {!setup && <p className="text-xs text-muted">{t('twoStep.lost')}</p>}
        </section>
      )}
      <button onClick={onSignOut} className="min-h-11 text-sm font-semibold text-muted underline">{t('signOut')}</button>
    </div>
  )
}
