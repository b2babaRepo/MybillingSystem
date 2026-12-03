import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { confirmAsk } from '../lib/ask'
import { btn } from '../lib/buttonStyles'
import { formatRupees } from '../lib/format'
import { shownError } from '../lib/notify'

type Kind = 'rent' | 'commission' | 'interest' | 'scrap' | 'scheme' | 'other'
interface Income { id: string; occurredAt: string; amount: number; kind: Kind; note: string | null; mode: string; struck: boolean }

const kinds: Kind[] = ['rent', 'commission', 'interest', 'scrap', 'scheme', 'other']
const modes = ['cash', 'upi', 'bank'] as const

/**
 * Other income (owner): money in that isn't a sale — rent, commission, interest, scrap. Cash goes in the cash book,
 * UPI or bank in the bank book, and all of it adds to the month's profit. A wrong entry is struck, never deleted.
 */
export function OtherIncomeScreen({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const key = [shopId, 'other-income']
  const list = useQuery({ queryKey: key, queryFn: () => api<Income[]>('/v1/other-income') })
  const [amount, setAmount] = useState('')
  const [kind, setKind] = useState<Kind>('rent')
  const [mode, setMode] = useState<(typeof modes)[number]>('cash')
  const [note, setNote] = useState('')
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')

  const refresh = async () => {
    await queryClient.invalidateQueries({ queryKey: key })
    void queryClient.invalidateQueries({ queryKey: [shopId, 'report'] })
  }
  const add = async () => {
    setBusy(true)
    setMessage('')
    try {
      await api('/v1/other-income', 'POST', { id: crypto.randomUUID(), amount: Number(amount), kind, mode, note: note.trim() || null })
      setAmount('')
      setNote('')
      await refresh()
    } catch (e) {
      setMessage(shownError(e))
    } finally {
      setBusy(false)
    }
  }
  const strike = async (i: Income) => {
    if (!(await confirmAsk(t('otherIncome.strikeAsk', { amount: formatRupees(i.amount) })))) return
    try { await api(`/v1/other-income/${i.id}/strike`, 'POST', {}); await refresh() } catch (e) { setMessage(shownError(e)) }
  }
  const rows = list.data ?? []
  const total = rows.filter((i) => !i.struck).reduce((n, i) => n + i.amount, 0)

  return (
    <div className="flex flex-col gap-3 p-4 lg:mx-auto lg:w-full lg:max-w-3xl">
      <h1 className="text-lg font-bold">{t('otherIncome.title')}</h1>
      <p className="text-sm text-muted">{t('otherIncome.hint')}</p>
      <section className="flex flex-col gap-2 rounded-card bg-white p-4">
        <div className="flex flex-wrap gap-1">
          {kinds.map((k) => (
            <button key={k} onClick={() => setKind(k)} aria-pressed={kind === k}
              className={`min-h-10 rounded-full border px-3 text-sm font-semibold ${kind === k ? 'border-brand bg-brand text-white' : 'border-line bg-white'}`}>{t(`otherIncome.kind.${k}`)}</button>
          ))}
        </div>
        <div className="grid grid-cols-[1fr_auto] gap-2">
          <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" placeholder={t('otherIncome.amount')} aria-label={t('otherIncome.amount')}
            className="h-12 min-w-0 rounded-xl border border-line px-3 text-lg" />
          <select value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} aria-label={t('otherIncome.mode')} className="h-12 rounded-xl border border-line px-2">
            {modes.map((m) => <option key={m} value={m}>{t(m)}</option>)}
          </select>
        </div>
        <input value={note} maxLength={120} onChange={(e) => setNote(e.target.value)} placeholder={t('otherIncome.note')} aria-label={t('otherIncome.note')} className="h-11 rounded-xl border border-line px-3" />
        <button disabled={busy || !(Number(amount) > 0)} onClick={() => void add()} className={`h-12 rounded-xl ${btn.solid} disabled:opacity-50`}>{t('otherIncome.add')}</button>
        {message && <p className="text-sm text-due">{message}</p>}
      </section>
      <section className="flex flex-col gap-1 rounded-card bg-white p-4">
        <div className="flex justify-between font-bold"><span>{t('otherIncome.thisMonth')}</span><span className="text-jama">{formatRupees(total)}</span></div>
        {rows.length === 0 && <p className="text-sm text-muted">{t('otherIncome.none')}</p>}
        <ul className="divide-y divide-[#edf2f1]">
          {rows.map((i) => (
            <li key={i.id} className={`flex items-center justify-between gap-2 py-2 text-sm ${i.struck ? 'text-muted line-through' : ''}`}>
              <span className="min-w-0">
                <b>{t(`otherIncome.kind.${i.kind}`)}</b>{i.note ? ` · ${i.note}` : ''}
                <span className="block text-xs text-muted">{new Date(i.occurredAt).toLocaleDateString()} · {t(i.mode)}</span>
              </span>
              <span className="flex shrink-0 items-center gap-2">
                <b>{formatRupees(i.amount)}</b>
                {!i.struck && <button onClick={() => void strike(i)} className="min-h-11 text-xs text-muted underline">{t('otherIncome.strike')}</button>}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
