import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api, request } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { notify } from '../lib/notify'

interface Approval {
  id: string; limit: string; method: string; path: string; body: string | null; reason: string | null; status: 'waiting' | 'approved' | 'rejected' | 'used'
  at: string; requestedBy: string; requestedByName: string | null; decidedByName: string | null; decidedAt: string | null
}

/** What the request was, in words: "Cancel a bill", "Change an item"… from the limit it ran into. */
const what = (a: Approval, t: (k: string) => string) => t(`askOwner.what.${a.limit}`)

/**
 * Requests a helper sent to the owner (something the owner has stopped them doing). The owner approves or rejects;
 * the helper then runs an approved one once, exactly as asked. Shown on Home while anything waits or was just decided.
 */
export function ShopApprovalsCard({ isOwner }: { isOwner: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const list = useQuery({ queryKey: ['shop-approvals'], queryFn: () => api<Approval[]>('/v1/shop/approvals'), refetchInterval: 60_000, retry: false }).data ?? []
  const [busy, setBusy] = useState<string | null>(null)
  const shown = list.filter((a) => a.status === 'waiting' || (!isOwner && a.status === 'approved'))
  if (shown.length === 0) return null

  async function act(a: Approval, action: 'approve' | 'reject' | 'run') {
    setBusy(a.id)
    try {
      if (action === 'run') {
        const response = await request(a.path.replace(/^\/api/, ''), a.method, a.body ? JSON.parse(a.body) : undefined, { 'X-Shop-Approval': a.id })
        if (!response.ok) throw new Error(((await response.json().catch(() => null)) as { title?: string } | null)?.title ?? t('error'))
        notify.success(t('askOwner.done'))
      } else {
        await api(`/v1/shop/approvals/${a.id}/${action}`, 'POST', {})
      }
      await queryClient.invalidateQueries()
    } catch (e) { notify.error(e) } finally { setBusy(null) }
  }

  return (
    <section className="flex flex-col gap-2 rounded-card border-2 border-amber-300 bg-warn-soft p-3 text-warn-ink" aria-label={t('askOwner.title')}>
      <h2 className="m-0 text-base font-bold">🙋 {t(isOwner ? 'askOwner.title' : 'askOwner.mine')} ({shown.length})</h2>
      <ul className="flex flex-col divide-y divide-amber-200 text-sm">
        {shown.map((a) => (
          <li key={a.id} className="flex flex-wrap items-center gap-2 py-2">
            <span className="flex min-w-0 flex-1 flex-col">
              <b>{what(a, t)}</b>
              <span className="text-xs">{isOwner ? `${a.requestedByName ?? ''} · ` : ''}{formatDateTime(a.at)}{a.reason && a.reason !== '-' ? ` · “${a.reason}”` : ''}</span>
              {a.status === 'approved' && <span className="text-xs font-semibold text-brand-strong">{t('askOwner.approvedBy', { name: a.decidedByName ?? '' })}</span>}
            </span>
            {isOwner && a.status === 'waiting' && <>
              <button disabled={busy === a.id} onClick={() => void act(a, 'approve')} className="min-h-10 rounded-xl bg-brand px-3 font-semibold text-white">{t('askOwner.approve')}</button>
              <button disabled={busy === a.id} onClick={() => void act(a, 'reject')} className="min-h-10 rounded-xl border border-amber-400 px-3 font-semibold">{t('askOwner.reject')}</button>
            </>}
            {!isOwner && a.status === 'waiting' && <span className="text-xs font-semibold">{t('askOwner.waiting')}</span>}
            {!isOwner && a.status === 'approved' && <button disabled={busy === a.id} onClick={() => void act(a, 'run')} className="min-h-10 rounded-xl bg-brand px-3 font-semibold text-white">{t('askOwner.run')}</button>}
          </li>
        ))}
      </ul>
    </section>
  )
}
