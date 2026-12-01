import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { notify } from '../lib/notify'
import { confirmAsk } from '../lib/ask'

interface OwnerRequest { kind: 'help' | 'payment' | 'trade'; ref: string; title: string; status: 'received' | 'working' | 'waiting_you' | 'done'; at: string; dueAt: string | null }

const TONE: Record<OwnerRequest['status'], string> = {
  received: 'bg-[#e8effd] text-[#1d4ed8]', working: 'bg-warn-soft text-warn-ink', waiting_you: 'bg-due-soft text-red-800', done: 'bg-brand-soft text-brand-deep',
}

/**
 * The owner's requests to the Apna Kaarobar team in one place (report C6): help they asked for, plan payments being
 * checked, shop-type requests. Four plain statuses, and "Ask for help" opens a case in the team's queue.
 */
export function MyRequestsScreen() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const requests = useQuery({ queryKey: ['my-requests'], queryFn: () => api<OwnerRequest[]>('/v1/shop/requests') })
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)

  async function ask() {
    setBusy(true)
    try {
      const made = await api<{ number: string }>('/v1/shop/requests', 'POST', { text })
      setText('')
      notify.success(t('myRequests.sent', { number: made.number }))
      await queryClient.invalidateQueries({ queryKey: ['my-requests'] })
    } catch (e) { notify.error(e) } finally { setBusy(false) }
  }

  async function data(kind: 'export' | 'delete') {
    if (kind === 'delete' && !(await confirmAsk(t('myRequests.deleteAsk')))) return
    try {
      const made = await api<{ number: string }>('/v1/shop/requests/data', 'POST', { kind })
      notify.success(t('myRequests.sent', { number: made.number }))
      await queryClient.invalidateQueries({ queryKey: ['my-requests'] })
    } catch (e) { notify.error(e) }
  }

  const rows = requests.data ?? []
  return (
    <div className="mx-auto flex max-w-2xl flex-col gap-3 p-4">
      <h1 className="text-xl font-extrabold">📨 {t('myRequests.title')}</h1>
      <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
        <b>{t('myRequests.ask')}</b>
        <textarea value={text} onChange={(e) => setText(e.target.value.slice(0, 200))} rows={2} placeholder={t('myRequests.placeholder')} className="w-full rounded-xl border border-line p-3" />
        <button disabled={busy || text.trim().length < 5} onClick={() => void ask()} className="min-h-11 self-start rounded-xl bg-brand px-4 font-semibold text-white disabled:opacity-50">{t('myRequests.send')}</button>
      </section>
      <section className="flex flex-wrap gap-2 rounded-card bg-white p-4 shadow-sm">
        <b className="w-full">{t('myRequests.dataTitle')}</b>
        <span className="w-full text-xs text-muted">{t('myRequests.dataHint')}</span>
        <button onClick={() => void data('export')} className="min-h-11 rounded-xl border border-line px-3 font-semibold">{t('myRequests.export')}</button>
        <button onClick={() => void data('delete')} className="min-h-11 rounded-xl border border-line px-3 font-semibold text-due">{t('myRequests.delete')}</button>
      </section>
      {requests.isSuccess && rows.length === 0 && <p className="text-muted">{t('myRequests.none')}</p>}
      <ul className="flex flex-col divide-y divide-[#edf2f1] rounded-card bg-white px-4 shadow-sm">
        {rows.map((r, i) => (
          <li key={`${r.kind}-${r.ref}-${i}`} className="flex flex-wrap items-center gap-2 py-3 text-sm">
            <span className="min-w-0 flex-1">
              <b>{t(`myRequests.kind.${r.kind}`)}</b>{r.ref ? <span className="font-mono text-xs text-muted"> {r.ref}</span> : null}
              {r.title ? <span className="block">{r.title}</span> : null}
              <span className="block text-xs text-muted">{formatDateTime(r.at)}{r.dueAt ? ` · ${t('myRequests.answerBy', { time: formatDateTime(r.dueAt) })}` : ''}</span>
            </span>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${TONE[r.status]}`}>{t(`myRequests.status.${r.status}`)}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}
