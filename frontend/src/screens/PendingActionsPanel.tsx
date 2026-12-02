import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, request } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { notify } from '../lib/notify'
import { useSession } from '../lib/data'

interface Pending {
  id: string; at: string; requestedBy: string; requestedByName: string; action: string; method: string; path: string; body: string | null
  shopId: string | null; reason: string | null; reasonNote: string | null; mode: 'approval' | 'delay'; readyAt: string | null; approvedByName: string | null
  status: 'waiting' | 'ready' | 'done' | 'cancelled'
}

// Backend route template (PendingActions.Risky) → text key under pendingReq.what.
const WHAT: Record<string, string> = {
  'POST /payments/{id:guid}/refund': 'refund', 'POST /shops/{id:guid}/complimentary': 'complimentary', 'DELETE /users/{id:guid}': 'deleteUser',
  'POST /admins': 'addAdmin', 'PUT /admins/{userId:guid}': 'editAdmin', 'DELETE /admins/{userId:guid}': 'removeAdmin', 'POST /admins/{userId:guid}/reset-two-step': 'resetTwoStep',
  'POST /roles': 'addRole', 'PUT /roles/{id:guid}': 'editRole', 'DELETE /roles/{id:guid}': 'removeRole',
  'PUT /plans/{code}': 'editPlan', 'POST /plans/{code}/active': 'planActive', 'POST /master-items/import': 'importItems',
  'PUT /menu/{trade}/{key}': 'editMenu', 'DELETE /menu/{trade}/{key}': 'removeMenu',
}

/** The template's {placeholders} filled from the real path (the tail of /api/v1/platform/...). */
function routeValues(template: string, path: string): Record<string, string> {
  const want = template.split(' ')[1]?.split('/').filter(Boolean) ?? []
  const got = path.split('/').filter(Boolean).slice(-want.length)
  const values: Record<string, string> = {}
  want.forEach((part, i) => {
    const m = /^\{(\w+)/.exec(part)
    if (m && got[i]) values[m[1]] = decodeURIComponent(got[i])
  })
  return values
}

/**
 * Risky admin changes waiting for a second super admin or 24 hours (backend Shops/PendingActions.cs). Another super
 * admin approves; any admin cancels; the admin who asked runs it once it is ready, exactly as it was asked.
 */
export function PendingActionsPanel() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const me = useSession()?.user.id
  const list = useQuery({ queryKey: ['platform', 'pending'], queryFn: () => api<Pending[]>('/v1/platform/pending'), refetchInterval: 60_000 })
  const [busy, setBusy] = useState<string | null>(null)
  const open = (list.data ?? []).filter((p) => p.status === 'waiting' || p.status === 'ready')
  if (open.length === 0) return null

  async function act(p: Pending, what: 'approve' | 'cancel' | 'run') {
    setBusy(p.id)
    try {
      if (what === 'run') {
        // Sent again exactly as asked, with the reason it was asked for (no new reason box).
        const response = await request(p.path.replace(/^\/api/, ''), p.method, p.body ? JSON.parse(p.body) : undefined, {
          'X-Approved-Request': p.id, 'X-Admin-Reason': p.reason ?? 'other', 'X-Admin-Note': encodeURIComponent(p.reasonNote ?? 'approved request'),
        })
        if (!response.ok) throw new Error(((await response.json().catch(() => null)) as { title?: string } | null)?.title ?? t('error'))
        notify.success(t('pendingReq.ran'))
      } else {
        await api(`/v1/platform/pending/${p.id}/${what}`, 'POST', {})
      }
      await queryClient.invalidateQueries({ queryKey: ['platform'] })
    } catch (e) { notify.error(e) } finally { setBusy(null) }
  }

  return (
    <section className="flex flex-col gap-2 rounded-2xl border-2 border-amber-300 bg-warn-soft p-4 text-warn-ink">
      <h2 className="text-lg font-bold">⏳ {t('pendingReq.title')} ({open.length})</h2>
      <p className="text-sm">{t('pendingReq.hint')}</p>
      <ul className="flex flex-col divide-y divide-amber-200 text-sm">
        {open.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-2 py-2">
            <span className="flex min-w-0 flex-1 flex-col">
              <b>{WHAT[p.action] ? t(`pendingReq.what.${WHAT[p.action]}`, routeValues(p.action, p.path)) : p.action}</b>
              <span className="text-xs">{t('pendingReq.by', { name: p.requestedByName })} · {formatDateTime(p.at)}{p.reason ? ` · ${t(`reason.${p.reason}`)}` : ''}{p.reasonNote ? ` — ${p.reasonNote}` : ''}</span>
              <span className="text-xs font-semibold">
                {p.status === 'ready' ? t('pendingReq.ready') : t('pendingReq.waiting')}
                {p.mode === 'delay' && p.readyAt && p.status === 'waiting' ? ` · ${t('pendingReq.readyAt', { time: formatDateTime(p.readyAt) })}` : ''}
                {p.approvedByName ? ` · ${t('pendingReq.approvedBy', { name: p.approvedByName })}` : ''}
              </span>
            </span>
            {p.mode === 'approval' && p.status === 'waiting' && p.requestedBy !== me && (
              <button disabled={busy === p.id} onClick={() => void act(p, 'approve')} className="min-h-10 rounded-xl bg-brand px-3 font-semibold text-white">{t('pendingReq.approve')}</button>
            )}
            {p.status === 'ready' && p.requestedBy === me && (
              <button disabled={busy === p.id} onClick={() => void act(p, 'run')} className="min-h-10 rounded-xl bg-brand px-3 font-semibold text-white">{t('pendingReq.run')}</button>
            )}
            <button disabled={busy === p.id} onClick={() => void act(p, 'cancel')} className="min-h-10 rounded-xl border border-amber-400 px-3 font-semibold">{t('pendingReq.cancel')}</button>
          </li>
        ))}
      </ul>
    </section>
  )
}
