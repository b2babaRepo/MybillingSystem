import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { confirmAsk } from '../lib/ask'
import { shownError } from '../lib/notify'

export interface HelperDevice {
  id: string; name: string; supplierIds: string[]; companies: string[]; canReport: boolean; keyPrefix: string | null; createdAt: string
  pairedAt: string | null; lastUsedAt: string | null; revokedAt: string | null; waiting: boolean
}

/** "ABCD2345" → "ABCD-2345": easier to read off the screen and type into the helper. */
export const showCode = (code: string) => (code.length === 8 ? `${code.slice(0, 4)}-${code.slice(4)}` : code)

const when = (iso: string) => new Date(iso).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })

/**
 * The portal helpers (on the dealer's PC) linked to this shop for this company. Linking gives a short code, good for
 * 10 minutes, that is typed into the helper once; the helper then keeps its own key. Switching one off stops it at
 * its next call.
 */
export function PortalHelpers({ shopId, supplierId }: { shopId: string; supplierId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const key = [shopId, 'helpers']
  const devices = useQuery({ queryKey: key, queryFn: () => api<HelperDevice[]>('/v1/helpers') }).data
  const [name, setName] = useState<string | null>(null)
  const [canReport, setCanReport] = useState(true)
  const [code, setCode] = useState<{ code: string; expiresAt: string } | null>(null)

  const link = async () => {
    try {
      const made = await api<{ code: string; expiresAt: string }>('/v1/helpers', 'POST', { name, supplierIds: [supplierId], canReport })
      setCode(made)
      setName(null)
      await queryClient.invalidateQueries({ queryKey: key })
    } catch (error) {
      shownError(error)
    }
  }

  const revoke = async (device: HelperDevice) => {
    if (!(await confirmAsk(t('portalHelpers.offConfirm', { name: device.name })))) return
    try {
      await api(`/v1/helpers/${device.id}/revoke`, 'POST')
      await queryClient.invalidateQueries({ queryKey: key })
    } catch (error) {
      shownError(error)
    }
  }

  if (!devices) return null
  const mine = devices.filter((d) => d.supplierIds.includes(supplierId))
  return (
    <details className="rounded-card bg-white p-4 shadow-sm">
      <summary className="min-h-10 cursor-pointer">
        <span className="text-lg font-bold">{t('portalHelpers.title')}</span>
        <span className="ml-2 text-sm text-muted">{t('portalHelpers.count', { count: mine.filter((d) => !d.revokedAt && !d.waiting).length })}</span>
      </summary>
      <div className="mt-2 flex flex-col gap-3">
        <p className="text-sm text-muted">{t('portalHelpers.hint')}</p>
        {code && (
          <div className="flex flex-col gap-1 rounded-xl border-2 border-brand p-3">
            <p className="text-sm">{t('portalHelpers.typeCode')}</p>
            <p className="font-mono text-3xl font-bold tracking-widest">{showCode(code.code)}</p>
            <p className="text-xs text-muted">{t('portalHelpers.codeUntil', { time: when(code.expiresAt) })}</p>
            <button onClick={() => setCode(null)} className="min-h-10 self-start rounded-xl border border-line px-3 text-sm font-semibold">{t('portalHelpers.done')}</button>
          </div>
        )}
        {name === null ? (
          <button onClick={() => { setName(''); setCode(null) }} className="min-h-11 self-start rounded-xl bg-brand px-4 text-sm font-semibold text-white">{t('portalHelpers.link')}</button>
        ) : (
          <div className="flex flex-wrap items-end gap-2 rounded-xl border border-line p-2">
            <label className="flex flex-col text-xs font-medium text-muted">{t('portalHelpers.pcName')}
              <input value={name} maxLength={60} placeholder="Office PC" onChange={(e) => setName(e.target.value)} className="h-11 w-48 rounded-xl border border-line px-2 text-ink" />
            </label>
            <label className="flex min-h-11 items-center gap-2 text-sm">
              <input type="checkbox" className="size-5" checked={canReport} onChange={(e) => setCanReport(e.target.checked)} />{t('portalHelpers.canReport')}
            </label>
            <button onClick={() => void link()} disabled={name.trim().length < 2} className="min-h-11 rounded-xl bg-brand px-4 font-semibold text-white disabled:opacity-50">{t('portalHelpers.makeCode')}</button>
            <button onClick={() => setName(null)} className="min-h-11 rounded-xl border border-line px-3 font-semibold">{t('cancel')}</button>
          </div>
        )}
        {mine.length > 0 && (
          <ul className="flex flex-col divide-y divide-line text-sm">
            {mine.map((d) => (
              <li key={d.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                <span className="flex flex-col">
                  <span className="font-semibold">{d.name}{d.keyPrefix ? <span className="ml-1 font-mono text-xs font-normal text-muted">{d.keyPrefix}…</span> : null}</span>
                  <span className="text-xs text-muted">
                    {d.revokedAt ? <span className="font-semibold text-due">{t('portalHelpers.off')}</span>
                      : d.waiting ? <span className="font-semibold text-warn">{t('portalHelpers.waiting')}</span>
                      : d.lastUsedAt ? t('portalHelpers.lastUsed', { time: when(d.lastUsedAt) }) : ''}
                    {' · '}{d.canReport ? t('portalHelpers.readsAndMarks') : t('portalHelpers.readsOnly')}
                  </span>
                </span>
                {!d.revokedAt && <button onClick={() => void revoke(d)} className="min-h-10 rounded-xl border border-line px-3 font-semibold text-due">{t('portalHelpers.switchOff')}</button>}
              </li>
            ))}
          </ul>
        )}
      </div>
    </details>
  )
}
