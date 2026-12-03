import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { btn } from '../lib/buttonStyles'
import { shownDone, shownError } from '../lib/notify'

interface FieldValue { label: string; value: string }

const labelsKey = ['customer-fields']
const useLabels = () => useQuery({ queryKey: labelsKey, queryFn: () => api<{ labels: string[] }>('/v1/shop/customer-fields'), staleTime: 300_000 })

/** Settings (owner): name up to four fields of the shop's own to keep for each customer and print on their bills. */
export function CustomerFieldLabelsCard() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const labels = useLabels().data?.labels
  const [form, setForm] = useState<string[] | null>(null)
  const shown = form ?? [0, 1, 2, 3].map((i) => labels?.[i] ?? '')
  const [message, setMessage] = useState('')
  const save = async () => {
    try {
      await api('/v1/shop/customer-fields', 'PUT', { labels: shown })
      await queryClient.invalidateQueries({ queryKey: labelsKey })
      setForm(null)
      setMessage(shownDone(t('custFields.saved')))
    } catch (e) {
      setMessage(shownError(e))
    }
  }
  return (
    <section className="mt-3 flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
      <h2 className="font-bold">{t('custFields.title')}</h2>
      <p className="text-sm text-muted">{t('custFields.hint')}</p>
      <div className="grid grid-cols-2 gap-2">
        {shown.map((f, i) => (
          <input key={i} value={f} maxLength={30} placeholder={t(`custFields.example.${i}`)}
            aria-label={t('custFields.field', { n: i + 1 })} onChange={(e) => setForm(shown.map((x, j) => (j === i ? e.target.value : x)))}
            className="h-11 min-w-0 rounded-xl border border-line px-3" />
        ))}
      </div>
      {form && <button onClick={() => void save()} className={`h-11 rounded-xl ${btn.solid}`}>{t('custFields.save')}</button>}
      {message && <p className="text-sm">{message}</p>}
    </section>
  )
}

/** On a customer's details: the shop's own fields for this customer. Staff see them; the owner fills them in. */
export function CustomerFieldValuesCard({ shopId, customerId, isOwner }: { shopId: string; customerId: string; isOwner: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const labels = useLabels().data?.labels ?? []
  const key = [shopId, 'customer-field-values', customerId]
  const values = useQuery({ queryKey: key, queryFn: () => api<{ fields: FieldValue[] }>(`/v1/customers/${customerId}/fields`), enabled: labels.length > 0 }).data?.fields
  const [form, setForm] = useState<Record<string, string> | null>(null)
  const [message, setMessage] = useState('')
  if (labels.length === 0) return null
  const valueOf = (label: string) => form?.[label] ?? values?.find((v) => v.label.toLowerCase() === label.toLowerCase())?.value ?? ''
  const save = async () => {
    try {
      await api(`/v1/customers/${customerId}/fields`, 'PUT', { fields: labels.map((label) => ({ label, value: valueOf(label) })) })
      await queryClient.invalidateQueries({ queryKey: key })
      setForm(null)
      setMessage(shownDone(t('custFields.valuesSaved')))
    } catch (e) {
      setMessage(shownError(e))
    }
  }
  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
      <h2 className="font-bold">{t('custFields.valuesTitle')}</h2>
      {labels.map((label) => (
        <label key={label} className="flex flex-col gap-1 text-sm">
          <span className="text-muted">{label}</span>
          <input value={valueOf(label)} maxLength={100} readOnly={!isOwner}
            onChange={(e) => setForm({ ...Object.fromEntries(labels.map((l) => [l, valueOf(l)])), [label]: e.target.value })}
            className="h-11 rounded-xl border border-line px-3 read-only:bg-[#f6f8f8]" />
        </label>
      ))}
      {isOwner && form && <button onClick={() => void save()} className={`h-11 rounded-xl ${btn.solid}`}>{t('custFields.save')}</button>}
      {message && <p className="text-sm">{message}</p>}
    </section>
  )
}
