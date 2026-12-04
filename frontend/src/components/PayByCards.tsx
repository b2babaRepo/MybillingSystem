import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { formatRupees, whatsAppLink } from '../lib/format'
import { shownDone, shownError } from '../lib/notify'
import { navigate } from '../router'
import { nextOn } from '../lib/payBy'

interface PayBy { payBy: string | null; note: string | null }
interface Due { customerId: string; name: string; phone: string | null; balance: number; payBy: string; note: string | null; daysLate: number }

/** On a customer's details: the day they said they will clear the khata; a krishi kendra picks a harvest in one tap. */
export function PayByCard({ shopId, customerId, isOwner, agriculture }: { shopId: string; customerId: string; isOwner: boolean; agriculture: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const key = [shopId, 'pay-by', customerId]
  const saved = useQuery({ queryKey: key, queryFn: () => api<PayBy>(`/v1/customers/${customerId}/pay-by`) }).data
  const [form, setForm] = useState<PayBy | null>(null)
  const shown = form ?? saved ?? { payBy: null, note: null }
  const [message, setMessage] = useState('')
  const save = async (value: PayBy) => {
    try {
      await api(`/v1/customers/${customerId}/pay-by`, 'PUT', value)
      await queryClient.invalidateQueries({ queryKey: key })
      void queryClient.invalidateQueries({ queryKey: [shopId, 'pay-by-due'] })
      setForm(null)
      setMessage(shownDone(t(value.payBy ? 'payBy.saved' : 'payBy.cleared')))
    } catch (e) {
      setMessage(shownError(e))
    }
  }
  if (!isOwner && !saved?.payBy) return null
  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
      <h2 className="font-bold">{t('payBy.title')}</h2>
      {!isOwner ? <p className="text-sm">{saved!.payBy} {saved!.note ? `· ${saved!.note}` : ''}</p> : <>
        <p className="text-sm text-muted">{t(agriculture ? 'payBy.hintAgri' : 'payBy.hint')}</p>
        {agriculture && (
          <div className="flex flex-wrap gap-2">
            <button onClick={() => void save({ payBy: nextOn(4, 30), note: t('payBy.rabi') })} className={`min-h-10 rounded-xl px-3 text-sm ${btn.outline}`}>🌾 {t('payBy.rabi')}</button>
            <button onClick={() => void save({ payBy: nextOn(11, 15), note: t('payBy.kharif') })} className={`min-h-10 rounded-xl px-3 text-sm ${btn.outline}`}>🌾 {t('payBy.kharif')}</button>
          </div>
        )}
        <div className="grid grid-cols-[10rem_1fr] gap-2">
          <input type="date" value={shown.payBy ?? ''} aria-label={t('payBy.date')} onChange={(e) => setForm({ ...shown, payBy: e.target.value || null })} className="h-11 min-w-0 rounded-xl border border-line px-2" />
          <input value={shown.note ?? ''} maxLength={60} placeholder={t('payBy.note')} aria-label={t('payBy.note')} onChange={(e) => setForm({ ...shown, note: e.target.value })} className="h-11 min-w-0 rounded-xl border border-line px-3" />
        </div>
        <div className="flex gap-2">
          {form && <button onClick={() => void save(shown)} className={`h-11 flex-1 rounded-xl ${btn.solid}`}>{t('payBy.save')}</button>}
          {saved?.payBy && !form && <button onClick={() => void save({ payBy: null, note: null })} className="min-h-11 text-sm text-muted underline">{t('payBy.clear')}</button>}
        </div>
      </>}
      {message && <p className="text-sm">{message}</p>}
    </section>
  )
}

/** Home: who promised to pay by now (or within the week) and still owes. Hidden when nobody is due. */
export function PayByDueCard({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const due = useQuery({ queryKey: [shopId, 'pay-by-due'], queryFn: () => api<Due[]>('/v1/khata/pay-by-due'), staleTime: 300_000 }).data ?? []
  if (due.length === 0) return null
  const total = due.reduce((s, d) => s + d.balance, 0)
  return (
    <section className="mx-4 mt-3 flex flex-col gap-1 rounded-card bg-white p-4 shadow-sm lg:mx-0">
      <h2 className="flex justify-between font-bold"><span>{t('payBy.dueTitle')}</span><span className="text-due">{formatRupees(total)}</span></h2>
      <ul className="divide-y divide-[#edf2f1]">
        {due.slice(0, 8).map((d) => (
          <li key={d.customerId}>
            <button onClick={() => navigate(`/c/${d.customerId}`)} className="flex min-h-11 w-full items-center justify-between gap-2 py-1 text-left text-sm">
              <span className="min-w-0">
                <b>{d.name}</b>
                <span className={`block text-xs ${d.daysLate > 0 ? 'font-semibold text-due' : 'text-muted'}`}>
                  {d.daysLate > 0 ? t('payBy.late', { count: d.daysLate }) : d.daysLate === 0 ? t('payBy.today') : t('payBy.inDays', { count: -d.daysLate })}{d.note ? ` · ${d.note}` : ''}
                </span>
              </span>
              <b className="shrink-0 text-due">{formatRupees(d.balance)}</b>
            </button>
            {d.phone && d.daysLate >= 0 && (
              <a href={whatsAppLink(d.phone, t('payBy.remindMsg', { name: d.name, amount: formatRupees(d.balance), date: new Date(d.payBy).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) }))} target="_blank" rel="noreferrer" className="mb-1 inline-block rounded-full bg-[#25d366]/15 px-3 py-1 text-xs font-semibold text-[#128c7e]">
                💬 {t('payBy.remind')}
              </a>
            )}
          </li>
        ))}
      </ul>
      {due.length > 8 && <p className="text-xs text-muted">{t('payBy.more', { count: due.length - 8 })}</p>}
    </section>
  )
}
