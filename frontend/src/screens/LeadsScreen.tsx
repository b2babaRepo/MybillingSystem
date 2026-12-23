import { shownLocale } from '../i18n'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Button, Field } from '../components/ui'
import { api } from '../lib/api'
import { useProducts } from '../lib/products'
import { indiaToday, whatsAppLink } from '../lib/format'
import { notify } from '../lib/notify'

type LeadStatus = 'new' | 'follow_up' | 'demo' | 'won' | 'lost'
const SOURCES = ['walkin', 'call', 'whats_app', 'store', 'mela', 'referral', 'other'] as const
const STATUSES: LeadStatus[] = ['new', 'follow_up', 'demo', 'won', 'lost']

interface LeadNote { id: string; text: string; at: string }
interface Lead {
  id: string; number: number; name: string; phone: string; productName: string | null; interest: string | null; source: string; status: LeadStatus
  nextFollowUpOn: string | null; lostReason: string | null; notesCount: number; lastNote: string | null; notes?: LeadNote[] | null
}
interface Summary { dueToday: number; open: number; wonThisMonth: number }

/** Enums come snake_case ("follow_up"). */
const norm = (s: string) => s.toLowerCase()
const statusOf = (s: string) => STATUSES.find((x) => norm(x) === norm(s)) ?? 'new'
const addDays = (n: number) => new Date(Date.parse(`${indiaToday()}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10)
const day = (iso: string) => new Date(`${iso}T00:00`).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short' })
const PILL: Record<LeadStatus, string> = {
  new: 'bg-blue-50 text-blue-700', follow_up: 'bg-warn-soft text-warn-ink', demo: 'bg-violet-50 text-violet-700', won: 'bg-brand-soft text-brand', lost: 'bg-slate-100 text-slate-600',
}
const EMPTY = { name: '', phone: '', interest: '', productId: '', source: 'walkin', next: addDays(1), note: '' }
type Filter = 'due' | LeadStatus | 'all'

function QuickDates({ value, onPick }: { value: string; onPick: (iso: string) => void }) {
  const { t } = useTranslation()
  return (
    <div className="flex flex-wrap items-end gap-2">
      <label className="flex flex-col gap-1 text-sm text-muted">{t('leads.nextFollowUp')}
        <input type="date" value={value} onChange={(e) => onPick(e.target.value)} className="h-11 rounded-xl border border-line bg-white px-3 text-ink" />
      </label>
      {([[1, 'leads.tomorrow'], [3, 'leads.in3'], [7, 'leads.in7']] as const).map(([n, key]) => (
        <button key={n} type="button" onClick={() => onPick(addDays(n))} aria-pressed={value === addDays(n)}
          className={`h-11 rounded-full px-3 text-sm font-semibold ${value === addDays(n) ? 'bg-brand text-white' : 'border border-line bg-white'}`}>{t(key)}</button>
      ))}
    </div>
  )
}

/**
 * Customer enquiries: who asked about which machine, when to call them back (overdue in red), notes of every call,
 * and whether they bought (won) or not (lost, with the reason). Store enquiries land here too.
 */
export function LeadsScreen({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [filter, setFilter] = useState<Filter>('due')
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const [d, setD] = useState(EMPTY)
  const [openId, setOpenId] = useState<string | null>(null)
  const params = new URLSearchParams()
  if (filter === 'due') params.set('due', 'true')
  else if (filter !== 'all') params.set('status', filter)
  if (q.trim()) params.set('q', q.trim())
  const leads = useQuery({ queryKey: [shopId, 'leads', 'list', params.toString()], queryFn: () => api<Lead[]>(`/v1/leads?${params}`) })
  const summary = useQuery({ queryKey: [shopId, 'leads', 'summary'], queryFn: () => api<Summary>('/v1/leads/summary') }).data
  const { products } = useProducts(shopId)
  const today = indiaToday()

  async function save() {
    try {
      const product = products.find((p) => p.id === d.productId)
      await api('/v1/leads', 'POST', {
        id: crypto.randomUUID(), name: d.name.trim(), phone: d.phone.trim(), productId: d.productId || null, interest: d.interest.trim() || product?.name || null,
        source: d.source, nextFollowUpOn: d.next || null, note: d.note.trim() || null,
      })
      void queryClient.invalidateQueries({ queryKey: [shopId, 'leads'] })
      notify.success(t('saved'))
      setAdding(false)
      setD({ ...EMPTY, next: addDays(1) })
    } catch (e) {
      notify.error(e)
    }
  }

  const list = leads.data ?? []
  return (
    <div className="flex flex-col gap-3 p-4 pb-28">
      <p className="text-sm text-muted">{t('leads.hint')}</p>
      <section className="grid grid-cols-3 gap-2 text-center">
        {([['leads.dueToday', summary?.dueToday, 'text-due'], ['leads.open', summary?.open, 'text-ink'], ['leads.wonMonth', summary?.wonThisMonth, 'text-brand']] as const).map(([key, n, tone]) => (
          <div key={key} className="rounded-card bg-white p-2 shadow-sm"><b className={`block text-2xl ${tone}`}>{n ?? '–'}</b><span className="text-xs text-muted">{t(key)}</span></div>
        ))}
      </section>

      {adding ? (
        <section className="flex flex-col gap-2 rounded-card bg-white p-3">
          <div className="grid grid-cols-2 gap-2">
            <Field label={t('leads.name')} value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} maxLength={80} />
            <Field label={t('leads.phone')} value={d.phone} onChange={(e) => setD({ ...d, phone: e.target.value })} inputMode="tel" />
          </div>
          <Field label={t('leads.interest')} value={d.interest} onChange={(e) => setD({ ...d, interest: e.target.value })} placeholder={t('leads.interestHint')} maxLength={120} />
          <select value={d.productId} onChange={(e) => setD({ ...d, productId: e.target.value })} aria-label={t('leads.pickProduct')} className="h-12 rounded-xl border border-line bg-white px-3">
            <option value="">{t('leads.pickProduct')}</option>{products.filter((p) => !p.isService).map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select value={d.source} onChange={(e) => setD({ ...d, source: e.target.value })} aria-label={t('leads.source')} className="h-12 rounded-xl border border-line bg-white px-3">
            {SOURCES.map((s) => <option key={s} value={s}>{t(`leads.src_${s}`)}</option>)}
          </select>
          <QuickDates value={d.next} onPick={(next) => setD({ ...d, next })} />
          <Field label={t('leads.note')} value={d.note} onChange={(e) => setD({ ...d, note: e.target.value })} maxLength={500} />
          <div className="flex gap-2">
            <Button tone="plain" className="flex-1" onClick={() => setAdding(false)}>{t('cancel')}</Button>
            <Button className="flex-1" disabled={d.name.trim().length < 2 || d.phone.replace(/\D/g, '').length < 10} onClick={() => void save()}>{t('leads.save')}</Button>
          </div>
        </section>
      ) : <Button onClick={() => setAdding(true)}>{t('leads.new')}</Button>}

      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
        {(['due', ...STATUSES, 'all'] as Filter[]).map((f) => (
          <button key={f} onClick={() => setFilter(f)} aria-pressed={filter === f}
            className={`min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold ${filter === f ? 'bg-brand text-white' : 'border border-line bg-white'}`}>{t(`leads.f_${f}`)}</button>
        ))}
      </div>
      <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('leads.search')} aria-label={t('leads.search')} className="h-12 rounded-xl border border-line bg-white px-3" />

      {leads.isSuccess && list.length === 0 && <p className="rounded-card bg-white p-4 text-center text-muted">{t('leads.empty')}</p>}
      {list.map((l) => {
        const status = statusOf(l.status)
        const overdue = !!l.nextFollowUpOn && l.nextFollowUpOn < today && status !== 'won' && status !== 'lost'
        return (
          <section key={l.id} className="flex flex-col gap-1 rounded-card bg-white p-3 text-sm shadow-sm">
            <button className="flex flex-col gap-1 text-left" onClick={() => setOpenId(openId === l.id ? null : l.id)} aria-expanded={openId === l.id}>
              <span className="flex w-full items-center justify-between gap-2">
                <b>#{l.number} {l.name}</b>
                <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${PILL[status]}`}>{t(`leads.f_${status}`)}</span>
              </span>
              {(l.interest || l.productName) && <span>{l.interest || l.productName}</span>}
              {l.nextFollowUpOn && <span className={overdue ? 'font-semibold text-due' : 'text-muted'}>{t(overdue ? 'leads.overdue' : 'leads.nextOn', { date: day(l.nextFollowUpOn) })}</span>}
              {l.lastNote && <span className="line-clamp-1 text-xs text-muted">“{l.lastNote}”</span>}
            </button>
            <div className="flex flex-wrap gap-2 pt-1">
              <a href={`tel:${l.phone}`} className="inline-flex h-9 items-center rounded-xl border border-line px-3 text-xs font-semibold text-brand">📞 {l.phone.replace(/^\+91/, '')}</a>
              <a href={whatsAppLink(l.phone, t('leads.waText', { name: l.name }))} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center rounded-xl border border-line px-3 text-xs font-semibold text-brand">💬 WhatsApp</a>
            </div>
            {openId === l.id && <LeadDetail shopId={shopId} id={l.id} />}
          </section>
        )
      })}
    </div>
  )
}

function LeadDetail({ shopId, id }: { shopId: string; id: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const lead = useQuery({ queryKey: [shopId, 'leads', 'one', id], queryFn: () => api<Lead>(`/v1/leads/${id}`) }).data
  const [note, setNote] = useState('')
  const [next, setNext] = useState(addDays(3))
  const [losing, setLosing] = useState(false)
  const [reason, setReason] = useState('')

  async function send(path: string, method: 'POST' | 'PUT', body: unknown) {
    try {
      await api(path, method, body)
      void queryClient.invalidateQueries({ queryKey: [shopId, 'leads'] })
      notify.success(t('saved'))
      return true
    } catch (e) {
      notify.error(e)
      return false
    }
  }
  if (!lead) return null
  const status = statusOf(lead.status)
  const open = status !== 'won' && status !== 'lost'
  return (
    <div className="mt-2 flex flex-col gap-2 border-t border-line pt-2">
      {open && (
        <>
          <Field label={t('leads.addNote')} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500} placeholder={t('leads.noteHint')} />
          <QuickDates value={next} onPick={setNext} />
          <Button disabled={!note.trim()} onClick={() => void send(`/v1/leads/${id}/notes`, 'POST', { text: note.trim(), nextFollowUpOn: next || null }).then((ok) => ok && setNote(''))}>{t('leads.saveNote')}</Button>
          <div className="flex flex-wrap gap-2">
            {status !== 'demo' && <Button tone="plain" className="h-9 px-3 text-xs" onClick={() => void send(`/v1/leads/${id}`, 'PUT', { status: 'demo' })}>{t('leads.markDemo')}</Button>}
            <Button tone="plain" className="h-9 px-3 text-xs" onClick={() => void send(`/v1/leads/${id}`, 'PUT', { status: 'won' })}>✅ {t('leads.markWon')}</Button>
            <Button tone="plain" className="h-9 px-3 text-xs" onClick={() => setLosing(true)}>{t('leads.markLost')}</Button>
          </div>
          {losing && (
            <div className="grid grid-cols-[1fr_auto] items-end gap-2">
              <Field label={t('leads.lostReason')} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={120} placeholder={t('leads.lostHint')} />
              <Button className="h-12 px-3" onClick={() => void send(`/v1/leads/${id}`, 'PUT', { status: 'lost', lostReason: reason.trim() || null }).then((ok) => ok && setLosing(false))}>{t('leads.markLost')}</Button>
            </div>
          )}
        </>
      )}
      {!open && (
        <div className="flex items-center justify-between gap-2">
          <span className="text-muted">{status === 'lost' && lead.lostReason ? t('leads.lostBecause', { reason: lead.lostReason }) : t(`leads.f_${status}`)}</span>
          <Button tone="plain" className="h-9 px-3 text-xs" onClick={() => void send(`/v1/leads/${id}`, 'PUT', { status: 'follow_up', nextFollowUpOn: addDays(1) })}>{t('leads.reopen')}</Button>
        </div>
      )}
      <h3 className="text-xs font-bold uppercase text-muted">{t('leads.history')}</h3>
      {(lead.notes ?? []).length === 0 && <p className="text-xs text-muted">{t('leads.noNotes')}</p>}
      {(lead.notes ?? []).map((n) => (
        <p key={n.id} className="text-sm"><span className="text-xs text-muted">{new Date(n.at).toLocaleString(shownLocale(), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}: </span>{n.text}</p>
      ))}
    </div>
  )
}
