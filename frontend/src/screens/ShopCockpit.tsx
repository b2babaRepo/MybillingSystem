import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { notify } from '../lib/notify'
import { TemplatePicker } from './ReplyTemplatesPanel'
import { AiShopTools } from './AiHelper'

interface Attention { kind: string; level: 'red' | 'amber'; detail: string | null }
interface Timeline { at: string; kind: string; title: string; by: string | null; detail: string | null }

/** What needs the team about this shop, right now (report C3). */
export function ShopAttention({ id }: { id: string }) {
  const { t } = useTranslation()
  const items = useQuery({ queryKey: ['platform', 'attention', id], queryFn: () => api<Attention[]>(`/v1/platform/shops/${id}/attention`) }).data ?? []
  if (items.length === 0) return <p className="rounded-xl bg-brand-soft p-2 text-sm font-semibold text-brand-deep">✓ {t('cockpit.allGood')}</p>
  return (
    <div className="flex flex-wrap gap-2">
      {items.map((a, i) => (
        <span key={i} className={`rounded-full px-3 py-1 text-xs font-bold ${a.level === 'red' ? 'bg-due-soft text-red-800' : 'bg-warn-soft text-warn-ink'}`}>
          {t(`cockpit.kind.${a.kind}`)}{a.detail && !/^\d{4}-\d{2}-\d{2}T/.test(a.detail) ? `: ${a.detail}` : a.detail ? `: ${formatDateTime(a.detail)}` : ''}
        </span>
      ))}
    </div>
  )
}

/** A message the owner reads in their notice bar (the shop-facing note), and the shop's merged history. */
export function ShopTimeline({ id, canMessage }: { id: string; canMessage: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const timeline = useQuery({ queryKey: ['platform', 'timeline', id], queryFn: () => api<Timeline[]>(`/v1/platform/shops/${id}/timeline`), enabled: open })

  async function send() {
    try {
      await api(`/v1/platform/shops/${id}/message`, 'POST', { text })
      setText('')
      notify.success(t('cockpit.sent'))
      await queryClient.invalidateQueries({ queryKey: ['platform', 'timeline', id] })
    } catch (e) { notify.error(e) }
  }

  return (
    <div className="flex flex-col gap-2">
      {canMessage && (
        <div className="flex flex-col gap-1 text-sm">
          <b>{t('cockpit.messageTitle')}</b>
          <span className="text-xs text-muted">{t('cockpit.messageHint')}</span>
          <TemplatePicker onPick={setText} />
          <AiShopTools id={id} onDraft={setText} />
          <div className="flex gap-2">
            <input value={text} onChange={(e) => setText(e.target.value.slice(0, 500))} className="h-11 min-w-0 flex-1 rounded-xl border border-line px-3" placeholder={t('cockpit.messagePlaceholder')} />
            <button disabled={text.trim().length < 2} onClick={() => void send()} className="min-h-11 rounded-xl bg-brand px-3 font-semibold text-white disabled:opacity-50">{t('cockpit.send')}</button>
          </div>
        </div>
      )}
      <button onClick={() => setOpen(!open)} aria-expanded={open} className="self-start text-sm font-bold text-brand">{open ? '▾' : '▸'} {t('cockpit.timeline')}</button>
      {open && (
        <ul className="flex max-h-80 flex-col divide-y divide-[#edf2f1] overflow-y-auto text-xs">
          {(timeline.data ?? []).map((e, i) => (
            <li key={i} className="flex gap-2 py-1.5">
              <span className="w-28 shrink-0 text-muted">{formatDateTime(e.at)}</span>
              <span className="rounded bg-ground px-1.5 font-semibold">{t(`cockpit.event.${e.kind}`, e.kind)}</span>
              <span className="min-w-0 flex-1 break-words">{e.title}{e.by ? ` · ${e.by}` : ''}{e.detail ? ` · ${e.detail}` : ''}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
