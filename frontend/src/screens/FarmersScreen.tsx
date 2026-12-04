import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { CROPS, cropLabel } from '../lib/crops'
import { formatRupees, whatsAppLink } from '../lib/format'
import { navigate } from '../router'

interface Farmer { customerId: string; name: string; phone: string | null; acres: number | null; crops: string[]; balance: number }

/**
 * Farmers by crop (owner): pick a crop, write the season message once, and send it to each farmer who grows it from
 * the shop's own WhatsApp, one tap each. Nothing is sent by the app itself.
 */
export function FarmersScreen({ shopId, shopName }: { shopId: string; shopName: string }) {
  const { t } = useTranslation()
  const [crop, setCrop] = useState('')
  const farmers = useQuery({ queryKey: [shopId, 'farmers', crop], queryFn: () => api<Farmer[]>(`/v1/farmers${crop ? `?crop=${encodeURIComponent(crop)}` : ''}`) }).data ?? []
  const [text, setText] = useState<string | null>(null)
  const message = text ?? t('farmers.defaultMessage', { shop: shopName, crop: crop ? cropLabel(t, crop) : t('farmers.thisSeason') })
  const [sent, setSent] = useState<Set<string>>(new Set())
  const acres = farmers.reduce((s, f) => s + (f.acres ?? 0), 0)
  return (
    <div className="flex flex-col gap-3 p-4 lg:mx-auto lg:w-full lg:max-w-3xl">
      <h1 className="text-lg font-bold">🌾 {t('farmers.title')}</h1>
      <p className="text-sm text-muted">{t('farmers.hint')}</p>
      <div className="flex flex-wrap gap-1">
        <button onClick={() => { setCrop(''); setText(null) }} aria-pressed={crop === ''} className={`min-h-9 rounded-full border px-3 text-sm ${crop === '' ? 'border-brand bg-brand text-white' : 'border-line bg-white'}`}>{t('farmers.all')}</button>
        {CROPS.map((c) => (
          <button key={c} onClick={() => { setCrop(c); setText(null) }} aria-pressed={crop === c} className={`min-h-9 rounded-full border px-3 text-sm ${crop === c ? 'border-brand bg-brand text-white' : 'border-line bg-white'}`}>{cropLabel(t, c)}</button>
        ))}
      </div>
      <section className="flex flex-col gap-2 rounded-card bg-white p-4">
        <label className="text-sm font-semibold" htmlFor="season-message">{t('farmers.message')}</label>
        <textarea id="season-message" value={message} onChange={(e) => setText(e.target.value)} rows={3} maxLength={500} className="rounded-xl border border-line p-3 text-sm" />
      </section>
      <section className="flex flex-col gap-1 rounded-card bg-white p-4">
        <p className="text-sm text-muted">{t('farmers.count', { count: farmers.length, acres: Math.round(acres * 10) / 10 })}</p>
        {farmers.length === 0 && <p className="text-sm text-muted">{t('farmers.none')}</p>}
        <ul className="divide-y divide-[#edf2f1]">
          {farmers.map((f) => (
            <li key={f.customerId} className="flex items-center justify-between gap-2 py-2 text-sm">
              <button onClick={() => navigate(`/c/${f.customerId}`)} className="min-w-0 text-left">
                <b>{f.name}</b>
                <span className="block text-xs text-muted">
                  {f.acres != null ? `${t('farmers.acres', { count: f.acres })} · ` : ''}{f.crops.map((c) => cropLabel(t, c)).join(', ')}
                  {f.balance > 0 ? ` · ${t('farmers.owes', { amount: formatRupees(f.balance) })}` : ''}
                </span>
              </button>
              {f.phone
                ? <a href={whatsAppLink(f.phone, message)} target="_blank" rel="noreferrer" onClick={() => setSent(new Set(sent).add(f.customerId))}
                    className={`shrink-0 rounded-xl px-3 py-2 text-xs font-semibold ${sent.has(f.customerId) ? 'bg-[#edf2f1] text-muted' : 'bg-[#25d366] text-white'}`}>{sent.has(f.customerId) ? `✓ ${t('farmers.opened')}` : t('farmers.send')}</a>
                : <span className="shrink-0 text-xs text-muted">{t('farmers.noPhone')}</span>}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
