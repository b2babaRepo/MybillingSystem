import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { notify } from '../lib/notify'

/**
 * The owner's "Let support help me" switch (report: Accountable platform admin controls, step 7): the Apna Kaarobar
 * team can look at the shop's bills, items and dues, read-only, for the hours picked, and never otherwise.
 */
export function SupportAccessCard({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const access = useQuery({ queryKey: [shopId, 'support-access'], queryFn: () => api<{ until: string | null }>('/v1/shop/support-access') })
  const [busy, setBusy] = useState(false)
  const until = access.data?.until && Date.parse(access.data.until) > Date.now() ? access.data.until : null
  const asked = useQuery({ queryKey: [shopId, 'access-ask'], queryFn: () => api<{ admin: string; reason: string; at: string; expiresAt: string } | undefined>('/v1/shop/access-request') }).data

  async function decline() {
    try { await api('/v1/shop/access-request', 'DELETE'); queryClient.setQueryData([shopId, 'access-ask'], undefined); notify.success(t('supportAccess.declined')) } catch (e) { notify.error(e) }
  }

  async function give(hours: number) {
    setBusy(true)
    try {
      const done = await api<{ until: string }>('/v1/shop/support-access', 'POST', { hours })
      queryClient.setQueryData([shopId, 'support-access'], done)
      queryClient.setQueryData([shopId, 'access-ask'], undefined)
      notify.success(t('supportAccess.started', { time: formatDateTime(done.until) }))
    } catch (e) { notify.error(e) } finally { setBusy(false) }
  }

  async function stop() {
    setBusy(true)
    try {
      await api('/v1/shop/support-access', 'DELETE')
      queryClient.setQueryData([shopId, 'support-access'], { until: null })
      notify.success(t('supportAccess.stopped'))
    } catch (e) { notify.error(e) } finally { setBusy(false) }
  }

  return (
    <section className="mt-3 flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
      <h2 className="font-bold">🤝 {t('supportAccess.title')}</h2>
      <p className="text-sm text-muted">{t('supportAccess.hint')}</p>
      {asked && !until && (
        <div className="flex flex-col gap-1 rounded-xl bg-warn-soft p-3 text-sm text-warn-ink">
          <b>{t('supportAccess.askTitle', { name: asked.admin })}</b>
          <span>“{asked.reason}”</span>
          <span className="text-xs">{t('supportAccess.askHint', { time: formatDateTime(asked.expiresAt) })}</span>
          <button onClick={() => void decline()} className="min-h-10 self-start rounded-xl border border-amber-400 px-3 font-semibold">{t('supportAccess.decline')}</button>
        </div>
      )}
      <p className={`text-sm font-semibold ${until ? 'text-brand-deep' : 'text-muted'}`}>{until ? t('supportAccess.on', { time: formatDateTime(until) }) : t('supportAccess.off')}</p>
      <div className="flex flex-wrap items-center gap-2">
        {until
          ? <button disabled={busy} onClick={() => void stop()} className="min-h-11 rounded-xl bg-due px-4 font-semibold text-white">{t('supportAccess.stop')}</button>
          : <>
              <span className="text-sm">{t('supportAccess.give')}:</span>
              {[1, 4, 24].map((h) => (
                <button key={h} disabled={busy} onClick={() => void give(h)} className="min-h-11 rounded-xl border border-line px-3 font-semibold">
                  {h === 1 ? t('supportAccess.hour') : t('supportAccess.hours', { count: h })}
                </button>
              ))}
            </>}
      </div>
    </section>
  )
}
