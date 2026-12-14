import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

interface StopInfo { shop: string; name: string; agreed: boolean }

/**
 * #/stop/{shop}/{customer}?t=…: the unsubscribe link at the foot of every offer email. No sign-in; the signed link is
 * the key. It asks before stopping (mail scanners open links by themselves, and must not unsubscribe anyone).
 */
export function OfferStopPage({ path }: { path: string }) {
  const { t } = useTranslation()
  const match = path.match(/^\/stop\/([0-9a-f-]{36})\/([0-9a-f-]{36})\?t=([0-9a-f]{32})/)
  const base = match ? `/api/v1/public/offers/${match[1]}/${match[2]}` : null
  const query = match ? `?t=${match[3]}` : ''
  const [info, setInfo] = useState<StopInfo | null>(null)
  const [state, setState] = useState<'loading' | 'ready' | 'busy' | 'done' | 'bad'>(base ? 'loading' : 'bad')

  useEffect(() => {
    if (!base) return
    fetch(base + query)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d: StopInfo) => { setInfo(d); setState(d.agreed ? 'ready' : 'done') })
      .catch(() => setState('bad'))
  }, [base, query])

  async function stop() {
    setState('busy')
    try {
      const r = await fetch(`${base}/stop${query}`, { method: 'POST' })
      setState(r.ok ? 'done' : 'bad')
    } catch {
      setState('ready')
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f6faf9] p-4">
      <section className="flex w-full max-w-md flex-col gap-4 rounded-card bg-white p-6 text-center shadow-sm">
        {state === 'bad' && <p className="text-due">{t('offerStop.bad', 'This link is not valid. Ask the shop to stop sending you offers.')}</p>}
        {state === 'loading' && <p className="text-muted">…</p>}
        {info && (state === 'ready' || state === 'busy') && (
          <>
            <h1 className="text-lg font-bold">{t('offerStop.title', 'Stop offers from {{shop}}?', { shop: info.shop })}</h1>
            <p className="text-sm text-muted">{t('offerStop.hint', 'Namaste {{name}}. You will no longer get offers or new-arrival news from {{shop}}. Bills and receipts still come as before.', { name: info.name, shop: info.shop })}</p>
            <button disabled={state === 'busy'} onClick={() => void stop()} className="min-h-12 rounded-xl bg-[#b42318] px-5 font-bold text-white disabled:opacity-50">
              {t('offerStop.button', 'Stop offers')}
            </button>
          </>
        )}
        {info && state === 'done' && (
          <>
            <h1 className="text-lg font-bold">{t('offerStop.doneTitle', 'Offers stopped')}</h1>
            <p className="text-sm text-muted">{t('offerStop.done', '{{shop}} will not send you offers any more. You can tell the shop any time if you want them again.', { shop: info.shop })}</p>
          </>
        )}
      </section>
    </main>
  )
}
