import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatDateTime } from '../lib/format'
import { notify } from '../lib/notify'

interface QueueItem { kind: 'case' | 'registration' | 'claim' | 'trade' | 'approval'; ref: string; title: string; shopId: string | null; shopName: string | null; since: string; dueAt: string; overdue: boolean; assigned: string | null; go: string }
interface Case { legalHold?: boolean; id: string; number: string; type: string; shopId: string | null; shopName: string | null; title: string; status: string; priority: string; assignedName: string | null; createdAt: string; dueAt: string; overdue: boolean; notes: string }

const TYPES = ['support', 'payment', 'data_request', 'complaint', 'other']

/**
 * The team's one list of work (report C1, C2): everything waiting, from every screen, with when it's due (overdue in
 * red), and the support cases themselves: open one, add notes, wait on the shop, close it. A case number (CASE-000123)
 * typed in the reason box links an admin change to its case in the locked log.
 */
export function WorkQueuePanel({ onGo }: { onGo: (section: string) => void }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const queue = useQuery({ queryKey: ['platform', 'queue'], queryFn: () => api<QueueItem[]>('/v1/platform/queue'), refetchInterval: 120_000 })
  const cases = useQuery({ queryKey: ['platform', 'cases'], queryFn: () => api<Case[]>('/v1/platform/cases') })
  const [form, setForm] = useState({ type: 'support', title: '', priority: 'normal', note: '' })
  const [openId, setOpenId] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['platform'] })

  async function create() {
    try {
      const made = await api<{ number: string }>('/v1/platform/cases', 'POST', form)
      notify.success(t('work.created', { number: made.number }))
      setForm({ ...form, title: '', note: '' })
      await refresh()
    } catch (e) { notify.error(e) }
  }

  async function update(c: Case, body: object) {
    try {
      await api(`/v1/platform/cases/${c.id}`, 'PUT', body)
      setNote('')
      await refresh()
    } catch (e) { notify.error(e) }
  }

  const items = queue.data ?? []
  return (
    <div className="flex flex-col gap-3">
      <section className="flex flex-col gap-2 rounded-2xl bg-white p-4">
        <h2 className="text-lg font-bold">🗂️ {t('work.queue')} ({items.length})</h2>
        <p className="text-sm text-muted">{t('work.queueHint')}</p>
        {items.length === 0 && <p className="text-sm text-muted">{t('work.empty')}</p>}
        <ul className="flex flex-col divide-y divide-[#edf2f1] text-sm">
          {items.map((i) => (
            <li key={`${i.kind}-${i.ref}`} className="flex flex-wrap items-center gap-2 py-2">
              <span className="rounded-full bg-ground px-2 py-0.5 text-xs font-semibold">{t(`work.kind.${i.kind}`)}</span>
              <span className="min-w-0 flex-1"><b>{i.title}</b>{i.shopName ? ` · ${i.shopName}` : ''}<br />
                <span className={`text-xs ${i.overdue ? 'font-bold text-due' : 'text-muted'}`}>{i.overdue ? t('work.overdue') : t('work.due')} {formatDateTime(i.dueAt)}{i.assigned ? ` · ${i.assigned}` : ''}</span></span>
              <button onClick={() => onGo(i.go)} className="min-h-9 rounded-lg border border-line px-3 text-xs font-semibold">{t('work.open')}</button>
            </li>
          ))}
        </ul>
      </section>

      <section className="flex flex-col gap-2 rounded-2xl bg-white p-4">
        <h2 className="text-lg font-bold">{t('work.cases')}</h2>
        <div className="flex flex-wrap gap-2 text-sm">
          <select value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })} className="h-10 rounded-xl border border-line px-2">
            {TYPES.map((x) => <option key={x} value={x}>{t(`work.type.${x}`)}</option>)}
          </select>
          <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder={t('work.title')} className="h-10 min-w-0 flex-1 rounded-xl border border-line px-2" />
          <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="h-10 rounded-xl border border-line px-2">
            <option value="normal">{t('work.normal')}</option><option value="urgent">{t('work.urgent')}</option>
          </select>
          <button disabled={form.title.trim().length < 3} onClick={() => void create()} className="min-h-10 rounded-xl bg-brand px-3 font-semibold text-white disabled:opacity-50">{t('work.new')}</button>
        </div>
        <ul className="flex flex-col divide-y divide-[#edf2f1] text-sm">
          {(cases.data ?? []).map((c) => (
            <li key={c.id} className="flex flex-col gap-1 py-2">
              <button onClick={() => setOpenId(openId === c.id ? null : c.id)} className="flex flex-wrap items-center gap-2 text-left">
                <b className="font-mono">{c.number}</b><span className="flex-1">{c.title}{c.shopName ? ` · ${c.shopName}` : ''}</span>
                <span className={`text-xs ${c.overdue ? 'font-bold text-due' : 'text-muted'}`}>{t(`work.status.${c.status}`)} · {formatDateTime(c.dueAt)}</span>
              </button>
              {openId === c.id && <div className="flex flex-col gap-2 rounded-xl bg-ground p-2">
                {c.notes && <pre className="whitespace-pre-wrap font-sans text-xs">{c.notes}</pre>}
                <div className="flex flex-wrap gap-2">
                  <input value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('work.note')} className="h-10 min-w-0 flex-1 rounded-xl border border-line px-2" />
                  <button disabled={!note.trim()} onClick={() => void update(c, { note })} className="min-h-10 rounded-xl border border-line px-3 font-semibold">{t('work.addNote')}</button>
                  <button onClick={() => void update(c, { status: 'waiting_shop' })} className="min-h-10 rounded-xl border border-line px-3 font-semibold">{t('work.status.waiting_shop')}</button>
                  {c.type === 'data_request' && <button onClick={() => void update(c, { legalHold: !c.legalHold })} className={`min-h-10 rounded-xl px-3 font-semibold ${c.legalHold ? 'bg-due text-white' : 'border border-line'}`}>⚖ {c.legalHold ? t('work.holdOff') : t('work.holdOn')}</button>}
                  <button onClick={() => void update(c, { status: 'done' })} className="min-h-10 rounded-xl bg-brand px-3 font-semibold text-white">{t('work.close')}</button>
                </div>
              </div>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
