import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { CROPS, cropLabel } from '../lib/crops'
import { shownDone, shownError } from '../lib/notify'

interface Farm { acres: number | null; crops: string[] }

/** On a farmer's details (krishi kendra): their land and crops, so season messages reach the right people. */
export function FarmCard({ shopId, customerId, isOwner }: { shopId: string; customerId: string; isOwner: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const key = [shopId, 'farm', customerId]
  const saved = useQuery({ queryKey: key, queryFn: () => api<Farm>(`/v1/customers/${customerId}/farm`) }).data
  const [form, setForm] = useState<{ acres: string; crops: string[] } | null>(null)
  const shown = form ?? { acres: saved?.acres != null ? String(saved.acres) : '', crops: saved?.crops ?? [] }
  const [other, setOther] = useState('')
  const [message, setMessage] = useState('')
  const toggle = (crop: string) => setForm({ ...shown, crops: shown.crops.includes(crop) ? shown.crops.filter((c) => c !== crop) : [...shown.crops, crop] })
  const save = async () => {
    try {
      await api(`/v1/customers/${customerId}/farm`, 'PUT', { acres: shown.acres === '' ? null : Number(shown.acres), crops: shown.crops })
      await queryClient.invalidateQueries({ queryKey: key })
      void queryClient.invalidateQueries({ queryKey: [shopId, 'farmers'] })
      setForm(null)
      setMessage(shownDone(t('farm.saved')))
    } catch (e) {
      setMessage(shownError(e))
    }
  }
  const choices = [...CROPS, ...shown.crops.filter((c) => !(CROPS as readonly string[]).includes(c))]
  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
      <h2 className="font-bold">🌾 {t('farm.title')}</h2>
      <label className="flex items-center gap-2 text-sm">
        <span className="text-muted">{t('farm.acres')}</span>
        <input value={shown.acres} inputMode="decimal" readOnly={!isOwner} onChange={(e) => setForm({ ...shown, acres: e.target.value.replace(/[^0-9.]/g, '') })} className="h-11 w-28 rounded-xl border border-line px-3" />
      </label>
      <div className="flex flex-wrap gap-1">
        {choices.map((c) => (
          <button key={c} disabled={!isOwner} onClick={() => toggle(c)} aria-pressed={shown.crops.includes(c)}
            className={`min-h-9 rounded-full border px-3 text-sm ${shown.crops.includes(c) ? 'border-brand bg-brand text-white' : 'border-line bg-white'}`}>{cropLabel(t, c)}</button>
        ))}
      </div>
      {isOwner && (
        <div className="flex gap-2">
          <input value={other} maxLength={30} placeholder={t('farm.other')} aria-label={t('farm.other')} onChange={(e) => setOther(e.target.value)} className="h-10 min-w-0 flex-1 rounded-xl border border-line px-3 text-sm" />
          <button disabled={!other.trim()} onClick={() => { toggle(other.trim().toLowerCase()); setOther('') }} className={`h-10 rounded-xl px-3 text-sm ${btn.outline} disabled:opacity-50`}>{t('farm.add')}</button>
        </div>
      )}
      {isOwner && form && <button onClick={() => void save()} className={`h-11 rounded-xl ${btn.solid}`}>{t('farm.save')}</button>}
      {message && <p className="text-sm">{message}</p>}
    </section>
  )
}
