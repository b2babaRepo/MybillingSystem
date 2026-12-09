import { btn } from '../lib/buttonStyles'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { shownLocale } from '../i18n'
import { indiaToday, whatsAppLink } from '../lib/format'
import { shownError } from '../lib/notify'
import { navigate } from '../router'
import type { Customer } from '../lib/types'

interface Occasion { customerId: string; name: string; phone: string | null; kind: 'birthday' | 'anniversary'; on: string; daysAway: number; consent: boolean }

const icon = { birthday: '🎂', anniversary: '💍' } as const
/** "12 Mar": the year doesn't matter for a greeting. */
const dayMonth = (iso: string) => new Date(`${iso}T00:00:00`).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short' })

/** The customer's birthday and wedding anniversary (Marg's walk-in card). Anyone at the counter may note them. */
export function CustomerOccasions({ shopId, customer }: { shopId: string; customer: Customer }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState<{ birthday: string; anniversary: string } | null>(null)
  const [error, setError] = useState('')
  const today = indiaToday()

  async function save() {
    if (!editing) return
    setError('')
    try {
      await api(`/v1/customers/${customer.id}/occasions`, 'PUT', { birthday: editing.birthday || null, anniversary: editing.anniversary || null })
      setEditing(null)
      await queryClient.invalidateQueries({ queryKey: [shopId, 'customers'] })
      await queryClient.invalidateQueries({ queryKey: [shopId, 'occasions'] })
    } catch (err) {
      setError(shownError(err))
    }
  }

  const shown = [
    customer.birthday ? `${icon.birthday} ${dayMonth(customer.birthday)}` : null,
    customer.anniversary ? `${icon.anniversary} ${dayMonth(customer.anniversary)}` : null,
  ].filter(Boolean)
  const box = 'h-11 w-full rounded-xl border border-line px-3'

  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-3">
          <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-xl bg-pink-50 text-lg">🎉</span>
          <span className="flex flex-col">
            <span className="text-sm text-muted">{t('occasions.label')}</span>
            <span className="font-bold">{shown.length ? shown.join(' · ') : t('occasions.none')}</span>
          </span>
        </span>
        {!editing && (
          <button onClick={() => setEditing({ birthday: customer.birthday ?? '', anniversary: customer.anniversary ?? '' })}
            className="min-h-10 rounded-full border border-brand/30 bg-brand-soft/60 px-4 text-sm font-semibold text-brand-strong">{t('creditDays.set')}</button>
        )}
      </div>
      {editing && (
        <div className="grid grid-cols-2 gap-2">
          <label className="flex flex-col gap-1 text-sm text-muted">{t('occasions.birthday')}
            <input type="date" max={today} value={editing.birthday} onChange={(e) => setEditing({ ...editing, birthday: e.target.value })} className={box} />
          </label>
          <label className="flex flex-col gap-1 text-sm text-muted">{t('occasions.anniversary')}
            <input type="date" max={today} value={editing.anniversary} onChange={(e) => setEditing({ ...editing, anniversary: e.target.value })} className={box} />
          </label>
          <p className="col-span-2 text-xs text-muted">{t('occasions.hint')}</p>
          <div className="col-span-2 flex gap-2">
            <button onClick={() => void save()} className={`min-h-11 flex-1 rounded-xl ${btn.solid}`}>{t('trade.save')}</button>
            <button onClick={() => setEditing(null)} className={`min-h-11 px-4 rounded-xl ${btn.outline}`}>{t('creditRules.cancel')}</button>
          </div>
        </div>
      )}
      {error && <p className="text-sm text-due">{error}</p>}
    </section>
  )
}

/**
 * Home, in the morning: whose birthday or anniversary falls this week, today first. A WhatsApp greeting is offered
 * only to customers who agreed to messages; the shopkeeper sends it from their own WhatsApp.
 */
export function OccasionsCard({ shopId, shopName }: { shopId: string; shopName: string }) {
  const { t } = useTranslation()
  const list = useQuery({ queryKey: [shopId, 'occasions'], queryFn: () => api<Occasion[]>('/v1/customers/occasions'), staleTime: 600_000 }).data ?? []
  if (list.length === 0) return null

  return (
    <section className="mx-4 mt-4 flex flex-col gap-2 rounded-card bg-white p-4">
      <h2 className="font-bold">{t('occasions.title', { count: list.length })}</h2>
      <ul className="flex flex-col divide-y divide-line">
        {list.map((o) => (
          <li key={`${o.customerId}-${o.kind}`} className="flex items-center gap-3 py-2">
            <span aria-hidden className="text-xl">{icon[o.kind]}</span>
            <button onClick={() => navigate(`/c/${o.customerId}`)} className="flex min-w-0 flex-1 flex-col text-left">
              <span className="truncate font-semibold">{o.name}</span>
              <span className={`text-sm ${o.daysAway === 0 ? 'font-semibold text-brand-strong' : 'text-muted'}`}>
                {t(`occasions.${o.kind}`)} · {o.daysAway === 0 ? t('occasions.today') : t('occasions.inDays', { count: o.daysAway })}
              </span>
            </button>
            {o.consent && o.phone && (
              <a href={whatsAppLink(o.phone, t(`occasions.wish.${o.kind}`, { name: o.name, shop: shopName }))} target="_blank" rel="noreferrer"
                className={`min-h-10 shrink-0 rounded-full px-3 py-2 text-sm ${btn.outline}`}>{t('occasions.send')}</a>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
