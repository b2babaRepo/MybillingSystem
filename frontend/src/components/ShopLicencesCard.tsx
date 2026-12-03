import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { shownDone, shownError } from '../lib/notify'

interface Licence { name: string; number: string; validUntil: string | null }
interface Licences { licences: Licence[]; expiringSoon: string[] }

/** Settings (owner): the shop's licences, printed at the top of its bills, with a warning a month before one lapses. */
export function ShopLicencesCard({ agriculture }: { agriculture: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const data = useQuery({ queryKey: ['shop-licences'], queryFn: () => api<Licences>('/v1/shop/print/licences') }).data
  // A krishi kendra needs three: the names are filled in, the shop adds the numbers.
  const suggested = agriculture ? [t('licences.insecticide'), t('licences.fertiliser'), t('licences.seed')] : []
  const saved = data?.licences ?? []
  const start = [0, 1, 2, 3].map((i) => saved[i] ?? { name: saved.length === 0 ? suggested[i] ?? '' : '', number: '', validUntil: null })
  const [form, setForm] = useState<Licence[] | null>(null)
  const rows = form ?? start
  const [message, setMessage] = useState('')
  const set = (i: number, patch: Partial<Licence>) => setForm(rows.map((r, j) => (j === i ? { ...r, ...patch } : r)))
  const save = async () => {
    try {
      await api('/v1/shop/print/licences', 'PUT', { licences: rows.filter((r) => r.number.trim()).map((r) => ({ ...r, validUntil: r.validUntil || null })) })
      await queryClient.invalidateQueries({ queryKey: ['shop-licences'] })
      setForm(null)
      setMessage(shownDone(t('licences.saved')))
    } catch (e) {
      setMessage(shownError(e))
    }
  }
  return (
    <section className="mt-3 flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
      <h2 className="font-bold">{t('licences.title')}</h2>
      <p className="text-sm text-muted">{t(agriculture ? 'licences.hintAgri' : 'licences.hint')}</p>
      {(data?.expiringSoon.length ?? 0) > 0 && <p className="rounded-xl bg-[#fff4e5] p-2 text-sm font-semibold text-warn">⚠ {t('licences.soon', { names: data!.expiringSoon.join(', ') })}</p>}
      {rows.map((r, i) => (
        <div key={i} className="grid grid-cols-1 gap-1 sm:grid-cols-[1fr_1fr_9rem]">
          <input value={r.name} maxLength={40} placeholder={t('licences.name')} aria-label={t('licences.name')} onChange={(e) => set(i, { name: e.target.value })} className="h-11 min-w-0 rounded-xl border border-line px-3" />
          <input value={r.number} maxLength={40} placeholder={t('licences.number')} aria-label={t('licences.number')} onChange={(e) => set(i, { number: e.target.value })} className="h-11 min-w-0 rounded-xl border border-line px-3" />
          <input type="date" value={r.validUntil ?? ''} aria-label={t('licences.validUntil')} title={t('licences.validUntil')} onChange={(e) => set(i, { validUntil: e.target.value || null })} className="h-11 min-w-0 rounded-xl border border-line px-2" />
        </div>
      ))}
      {form && <button onClick={() => void save()} className={`h-11 rounded-xl ${btn.solid}`}>{t('licences.save')}</button>}
      {message && <p className="text-sm">{message}</p>}
    </section>
  )
}
