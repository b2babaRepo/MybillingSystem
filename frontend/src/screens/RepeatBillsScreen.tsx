import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { confirmAsk } from '../lib/ask'
import { btn } from '../lib/buttonStyles'
import { useCustomers, useProducts } from '../lib/data'
import { formatRupees, whatsAppLink } from '../lib/format'
import { shownError } from '../lib/notify'
import type { Unit } from '../lib/types'

interface Line { productId: string | null; name: string; quantity: number; unit: Unit; unitPrice: number | null }
interface Plan { id: string; customerId: string; customerName: string; phone: string | null; lines: Line[]; every: 'month' | 'week'; day: number; onKhata: boolean; note: string | null; nextDue: string; due: boolean; total: number; lastBilledOn: string | null }
interface Draft { id: string; customerId: string; every: 'month' | 'week'; day: number; onKhata: boolean; note: string; lines: { productId: string; name: string; quantity: string; price: string }[] }

const blankLine = { productId: '', name: '', quantity: '1', price: '' }

/**
 * Repeat bills: customers billed the same every month or week (milk, tiffin, a standing order). Nothing is billed by
 * itself: due ones are listed first and the shop makes each bill with one tap, at today's prices.
 */
export function RepeatBillsScreen({ shopId, isOwner }: { shopId: string; isOwner: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const key = [shopId, 'repeat-bills']
  const plans = useQuery({ queryKey: key, queryFn: () => api<Plan[]>('/v1/repeat-bills') })
  const { customers } = useCustomers(shopId)
  const { products } = useProducts(shopId)
  const [draft, setDraft] = useState<Draft | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  // The bill just made, to send to the customer on WhatsApp.
  const [sent, setSent] = useState<{ phone: string; text: string } | null>(null)
  const refresh = () => queryClient.invalidateQueries({ queryKey: key })

  const run = async (id: string, action: () => Promise<void>) => {
    setBusy(id)
    setMessage('')
    try { await action() } catch (e) { setMessage(shownError(e)) } finally { setBusy(null) }
  }
  const bill = (p: Plan) => run(p.id, async () => {
    setSent(null)
    const made = await api<{ total: number }>(`/v1/repeat-bills/${p.id}/bill`, 'POST', { billId: crypto.randomUUID() })
    setMessage(t('repeat.made', { name: p.customerName, amount: formatRupees(made.total) }))
    setSent(p.phone ? { phone: p.phone, text: t('repeat.whatsApp', { name: p.customerName, amount: formatRupees(made.total), items: p.lines.map((l) => `${l.name} × ${l.quantity}`).join(', ') }) } : null)
    await refresh()
    void queryClient.invalidateQueries({ queryKey: [shopId, 'customers'] })
  })
  const stop = async (p: Plan) => {
    if (!(await confirmAsk(t('repeat.stopAsk', { name: p.customerName })))) return
    await run(p.id, async () => { await api(`/v1/repeat-bills/${p.id}/stop`, 'POST', {}); await refresh() })
  }
  const edit = (p?: Plan) => setDraft(p
    ? { id: p.id, customerId: p.customerId, every: p.every, day: p.day, onKhata: p.onKhata, note: p.note ?? '',
        lines: p.lines.map((l) => ({ productId: l.productId ?? '', name: l.name, quantity: String(l.quantity), price: l.unitPrice == null ? '' : String(l.unitPrice) })) }
    : { id: crypto.randomUUID(), customerId: '', every: 'month', day: 1, onKhata: true, note: '', lines: [{ ...blankLine }] })
  const save = () => draft && run('save', async () => {
    await api(`/v1/repeat-bills/${draft.id}`, 'PUT', {
      customerId: draft.customerId || null, every: draft.every, day: draft.day, onKhata: draft.onKhata, note: draft.note.trim() || null,
      lines: draft.lines.filter((l) => l.productId || l.name.trim()).map((l) => {
        const p = products.find((x) => x.id === l.productId)
        return { productId: p?.id ?? null, name: p?.name ?? l.name.trim(), quantity: Number(l.quantity) || 0, unit: p?.unit ?? 'piece', unitPrice: l.price === '' ? null : Number(l.price) }
      }),
    })
    setDraft(null)
    await refresh()
  })
  const setLine = (i: number, change: Partial<Draft['lines'][number]>) => draft && setDraft({ ...draft, lines: draft.lines.map((l, x) => (x === i ? { ...l, ...change } : l)) })
  const when = (p: { every: 'month' | 'week'; day: number }) => (p.every === 'month' ? t('repeat.monthly', { day: p.day }) : t('repeat.weekly', { day: t(`repeat.weekday.${p.day}`) }))

  const all = plans.data ?? []
  const due = all.filter((p) => p.due)
  const later = all.filter((p) => !p.due)

  return (
    <div className="flex flex-col gap-3 p-4 lg:mx-auto lg:w-full lg:max-w-4xl">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-bold">{t('repeat.title')}</h1>
        {isOwner && !draft && <button onClick={() => edit()} className={`min-h-11 rounded-xl px-3 font-semibold ${btn.solid}`}>{t('repeat.add')}</button>}
      </div>
      <p className="text-sm text-muted">{t('repeat.hint')}</p>
      {message && <p role="status" className="rounded-lg bg-brand-soft p-2 text-sm">{message}</p>}
      {sent && <a href={whatsAppLink(sent.phone, sent.text)} target="_blank" rel="noreferrer" onClick={() => setSent(null)}
        className="flex h-12 items-center justify-center rounded-2xl bg-[#15803d] font-bold text-white">💬 {t('repeat.send')}</a>}

      {draft && (
        <section className="flex flex-col gap-2 rounded-card bg-white p-4">
          <label className="text-sm font-medium text-muted">{t('customer')}
            <select value={draft.customerId} onChange={(e) => setDraft({ ...draft, customerId: e.target.value })} className="mt-1 h-12 w-full rounded-xl border border-line px-2 text-base text-ink">
              <option value="">{t('repeat.pickCustomer')}</option>
              {customers.filter((c) => c.name).map((c) => <option key={c.id} value={c.id}>{c.name}{c.phone ? ` · ${c.phone}` : ''}</option>)}
            </select>
          </label>
          {draft.lines.map((l, i) => (
            <div key={i} className="grid grid-cols-[1fr_4.5rem_5.5rem] gap-2">
              <select aria-label={t('repeat.item')} value={l.productId} onChange={(e) => setLine(i, { productId: e.target.value })} className="h-11 min-w-0 rounded-lg border border-line px-2">
                <option value="">{t('repeat.other')}</option>
                {products.map((p) => <option key={p.id} value={p.id}>{p.name} · {formatRupees(p.sellingPrice)}</option>)}
              </select>
              <input aria-label={t('repeat.qty')} value={l.quantity} inputMode="decimal" onChange={(e) => setLine(i, { quantity: e.target.value })} className="h-11 min-w-0 rounded-lg border border-line px-2 text-right" />
              <input aria-label={t('repeat.price')} placeholder={l.productId ? t('repeat.todaysPrice') : t('repeat.price')} value={l.price} inputMode="decimal" onChange={(e) => setLine(i, { price: e.target.value })} className="h-11 min-w-0 rounded-lg border border-line px-2 text-right" />
              {!l.productId && <input aria-label={t('repeat.name')} placeholder={t('repeat.name')} value={l.name} maxLength={120} onChange={(e) => setLine(i, { name: e.target.value })} className="col-span-3 h-11 rounded-lg border border-line px-2" />}
            </div>
          ))}
          <button onClick={() => setDraft({ ...draft, lines: [...draft.lines, { ...blankLine }] })} className="self-start text-sm font-semibold text-brand underline">{t('repeat.addLine')}</button>
          <div className="flex flex-wrap items-center gap-2">
            <select aria-label={t('repeat.every')} value={draft.every} onChange={(e) => setDraft({ ...draft, every: e.target.value as Draft['every'], day: e.target.value === 'month' ? 1 : 0 })} className="h-11 rounded-lg border border-line px-2">
              <option value="month">{t('repeat.everyMonth')}</option>
              <option value="week">{t('repeat.everyWeek')}</option>
            </select>
            <select aria-label={t('repeat.day')} value={draft.day} onChange={(e) => setDraft({ ...draft, day: Number(e.target.value) })} className="h-11 rounded-lg border border-line px-2">
              {draft.every === 'month'
                ? Array.from({ length: 28 }, (_, d) => <option key={d + 1} value={d + 1}>{t('repeat.dayOf', { day: d + 1 })}</option>)
                : Array.from({ length: 7 }, (_, d) => <option key={d} value={d}>{t(`repeat.weekday.${d}`)}</option>)}
            </select>
            <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" className="h-5 w-5" checked={draft.onKhata} onChange={(e) => setDraft({ ...draft, onKhata: e.target.checked })} />{t('repeat.onKhata')}</label>
          </div>
          <input value={draft.note} maxLength={200} onChange={(e) => setDraft({ ...draft, note: e.target.value })} placeholder={t('repeat.note')} aria-label={t('repeat.note')} className="h-11 rounded-lg border border-line px-2" />
          <div className="flex gap-2">
            <button disabled={busy === 'save'} onClick={() => void save()} className={`h-12 flex-1 rounded-xl ${btn.solid}`}>{t('repeat.save')}</button>
            <button onClick={() => setDraft(null)} className="h-12 rounded-xl border border-line px-4">{t('repeat.cancel')}</button>
          </div>
        </section>
      )}

      {plans.isLoading && <p className="text-muted">…</p>}
      {plans.data && all.length === 0 && !draft && <p className="rounded-card bg-white p-4 text-center text-muted">{t('repeat.none')}</p>}
      {due.length > 0 && <h2 className="font-bold">{t('repeat.dueNow', { count: due.length })}</h2>}
      {due.map((p) => (
        <article key={p.id} className="flex flex-col gap-2 rounded-card border-2 border-brand bg-white p-4">
          <div className="flex items-start justify-between gap-2">
            <span className="min-w-0"><b className="block truncate">{p.customerName}</b><span className="text-xs text-muted">{when(p)} · {p.lines.map((l) => `${l.name} × ${l.quantity}`).join(', ')}</span></span>
            <b className="shrink-0">{formatRupees(p.total)}</b>
          </div>
          <button disabled={busy === p.id} onClick={() => void bill(p)} className={`h-12 rounded-xl ${btn.solid}`}>{p.onKhata ? t('repeat.billKhata') : t('repeat.billCash')}</button>
        </article>
      ))}
      {later.length > 0 && <h2 className="font-bold">{t('repeat.upcoming')}</h2>}
      {later.map((p) => (
        <article key={p.id} className="flex items-center justify-between gap-2 rounded-card bg-white p-3">
          <span className="min-w-0"><b className="block truncate">{p.customerName} · {formatRupees(p.total)}</b>
            <span className="text-xs text-muted">{when(p)} · {t('repeat.next', { date: new Date(`${p.nextDue}T00:00:00`).toLocaleDateString() })}</span></span>
          {isOwner && <span className="flex shrink-0 gap-3 text-sm">
            <button onClick={() => edit(p)} className="min-h-11 font-semibold text-brand underline">{t('repeat.edit')}</button>
            <button disabled={busy === p.id} onClick={() => void stop(p)} className="min-h-11 text-muted underline">{t('repeat.stop')}</button>
          </span>}
        </article>
      ))}
    </div>
  )
}
