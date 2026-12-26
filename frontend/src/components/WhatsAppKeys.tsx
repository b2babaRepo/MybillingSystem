import type { TFunction } from 'i18next'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, ApiError, problemCode } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { cleanKeys, keysReady, type MetaKeys } from '../lib/whatsAppKeys'
import { shownError } from '../lib/notify'

interface Found { displayNumber: string | null; verifiedName: string | null }

const ERRORS = ['wa-token', 'wa-permission', 'wa-ids', 'wa-pin', 'wa-verify', 'wa-meta', 'wa-taken', 'wa-recipient', 'wa-no-template']

/** Meta's refusal in the app's language, when the server named one of the known reasons. */
// oxlint-disable-next-line react/only-export-components
export function keysError(e: unknown, t: TFunction): string | undefined {
  const code = e instanceof ApiError ? problemCode(e.problem) : undefined
  return code && ERRORS.includes(code) ? t(`waKeys.err.${code}`) : undefined
}
const field = 'h-12 w-full rounded-xl border border-line bg-white px-3 font-normal'

/**
 * The shop's own Meta keys, typed in: check them with Meta, see which number they open, then connect it. The token is
 * held only while this is open, and is never read back from the server.
 */
export function WhatsAppKeys({ onDone, onCancel }: { onDone: () => void; onCancel: () => void }) {
  const { t } = useTranslation()
  const [keys, setKeys] = useState<MetaKeys>({ wabaId: '', phoneNumberId: '', token: '' })
  const [pin, setPin] = useState('')
  const [askPin, setAskPin] = useState(false)
  const [found, setFound] = useState<Found | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  function set(change: Partial<MetaKeys>) {
    setKeys((k) => ({ ...k, ...change }))
    setError('')
  }

  async function run(work: () => Promise<void>) {
    setBusy(true)
    setError('')
    try {
      await work()
    } catch (e) {
      const code = e instanceof ApiError ? problemCode(e.problem) : undefined
      if (code === 'wa-pin') setAskPin(true)
      else if (code) setFound(null)
      setError(keysError(e, t) ?? shownError(e))
    } finally {
      setBusy(false)
    }
  }

  const check = () => run(async () => setFound(await api<Found>('/v1/whatsapp/business/keys/check', 'POST', cleanKeys(keys))))
  const connect = () => run(async () => {
    await api('/v1/whatsapp/business/keys', 'POST', { ...cleanKeys(keys), pin: pin || null })
    onDone()
  })
  const problem = error && <p role="alert" className="rounded-xl bg-due-soft p-3 text-sm font-semibold text-due">{error}</p>

  if (found) {
    return (
      <div className="flex flex-col gap-3">
        <h3 className="text-lg font-bold">{t('waKeys.isThis')}</h3>
        <div>
          <p className="text-2xl font-bold">{found.displayNumber}</p>
          {found.verifiedName && <p className="text-sm text-muted">{t('waKeys.name')} <b>{found.verifiedName}</b></p>}
        </div>
        <p className="text-sm text-muted">{t('waKeys.nothingSent')}</p>
        {askPin && (
          <label className="flex flex-col gap-1 font-semibold">{t('waKeys.pin')}
            <input value={pin} onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="off" className={field} />
          </label>
        )}
        {problem}
        <button type="button" disabled={busy || (askPin && pin.length !== 6)} onClick={() => void connect()} className="min-h-12 rounded-xl bg-[#15803d] px-4 font-bold text-white disabled:opacity-50">
          {busy ? t('waBiz.connecting') : t('waKeys.yes')}</button>
        <button type="button" disabled={busy} onClick={() => { setFound(null); setAskPin(false); setPin(''); setError('') }} className="min-h-11 rounded-xl border border-line px-4 font-semibold disabled:opacity-50">{t('waKeys.no')}</button>
      </div>
    )
  }

  return (
    <form className="flex flex-col gap-3" autoComplete="off" onSubmit={(e) => { e.preventDefault(); if (keysReady(keys)) void check() }}>
      <h3 className="text-lg font-bold">{t('waKeys.title')}</h3>
      <label className="flex flex-col gap-1 font-semibold">{t('waKeys.waba')}
        <input value={keys.wabaId} onChange={(e) => set({ wabaId: e.target.value })} inputMode="numeric" placeholder={t('waKeys.numbers')} className={field} />
      </label>
      <label className="flex flex-col gap-1 font-semibold">{t('waKeys.phoneId')}
        <input value={keys.phoneNumberId} onChange={(e) => set({ phoneNumberId: e.target.value })} inputMode="numeric" placeholder={t('waKeys.numbers')} className={field} />
        <small className="font-normal text-muted">{t('waKeys.notPhone')}</small>
      </label>
      <label className="flex flex-col gap-1 font-semibold">{t('waKeys.token')}
        {/* "new-password": the browser must not fill in, or offer to keep, a password here. */}
        <input type="password" value={keys.token} onChange={(e) => set({ token: e.target.value })} autoComplete="new-password" placeholder={t('waKeys.paste')} className={field} />
      </label>
      <details>
        <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-brand">{t('waKeys.where')}</summary>
        <ol className="list-inside list-decimal text-sm text-muted">
          <li>{t('waKeys.where1')}</li><li>{t('waKeys.where2')}</li><li>{t('waKeys.where3')}</li>
        </ol>
        <p className="mt-1 text-sm text-muted">{t('waKeys.temporary')}</p>
      </details>
      <p className="rounded-xl bg-brand-soft p-3 text-sm text-brand-deep">🔒 {t('waKeys.safe')}</p>
      {problem}
      <button disabled={busy || !keysReady(keys)} className="min-h-12 rounded-xl bg-[#15803d] px-4 font-bold text-white disabled:opacity-50">{busy ? t('waKeys.checking') : t('waKeys.check')}</button>
      <button type="button" disabled={busy} onClick={onCancel} className={`min-h-11 ${btn.quiet}`}>{t('waKeys.cancel')}</button>
    </form>
  )
}
