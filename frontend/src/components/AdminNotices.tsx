import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { what } from '../lib/adminAccess'
import { formatDateTime } from '../lib/format'
import { navigate } from '../router'

interface Notice { seq: number; at: string; admin: string; action: string; reason: string | null; reasonNote: string | null; message?: string | null }

/**
 * The shop owner hears about every change the Apna Kaarobar team made to their shop (report step 5): a bar at the
 * top until they tap OK. Big changes are also emailed by the server.
 */
export function AdminNotices() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const notices = useQuery({ queryKey: ['admin-notices'], queryFn: () => api<Notice[]>('/v1/shop/admin-notices'), refetchInterval: 5 * 60_000, retry: false })
  const list = notices.data ?? []
  if (list.length === 0) return null

  async function ok() {
    queryClient.setQueryData(['admin-notices'], [])
    await api('/v1/shop/admin-notices/seen', 'POST', { upTo: Math.max(...list.map((n) => n.seq)) }).catch(() => undefined)
  }

  return (
    <div role="status" className="mx-4 mt-3 flex flex-col gap-2 rounded-card border border-amber-300 bg-warn-soft p-3 text-sm text-warn-ink">
      <b>🛡️ {t('adminAccess.noticeTitle')}</b>
      <ul className="flex max-h-48 flex-col gap-1 overflow-y-auto">
        {list.map((n) => (
          <li key={n.seq}>
            <span className="font-semibold">{t(`adminAccess.${what(n.action, null)}`)}</span>
            {n.reason && <> · {t(`adminAccess.reasons.${n.reason}`)}{n.reasonNote ? ` — ${n.reasonNote}` : ''}</>}
            {n.message && <span className="block font-normal">“{n.message}”</span>}
            <span className="block text-xs opacity-80">{n.admin} · {formatDateTime(n.at)}</span>
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <button onClick={() => void ok()} className="min-h-10 rounded-xl bg-warn-ink px-4 font-semibold text-white">{t('ask.ok')}</button>
        <button onClick={() => { void ok(); navigate('/settings/admin-access') }} className="min-h-10 rounded-xl border border-amber-400 px-3 font-semibold">{t('adminAccess.link')}</button>
      </div>
    </div>
  )
}
