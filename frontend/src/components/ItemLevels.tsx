import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'

interface PlaceLevel { godownId: string; minStock: number | null; reorderLevel: number | null; maxStock: number | null }
interface Levels { minStock: number | null; reorderLevel: number | null; reorderDays: number | null; maxStock: number | null; godowns: PlaceLevel[] }

const num = (v: string) => (v.trim() === '' ? null : Number(v))
const str = (v: number | null | undefined) => (v == null ? '' : String(v))

/** An item's critical levels: minimum, reorder (a quantity or days of sales), maximum, for the shop and each godown. */
export function ItemLevels({ shopId, productId, isOwner }: { shopId: string; productId: string; isOwner: boolean }) {
  const { t } = useTranslation()
  const qc = useQueryClient()
  const levels = useQuery({ queryKey: ['levels', productId], queryFn: () => api<Levels>(`/v1/products/${productId}/levels`) })
  const godowns = useQuery({ queryKey: [shopId, 'godowns'], queryFn: () => api<{ id: string; name: string; isActive: boolean }[]>('/v1/godowns'), staleTime: 300_000, retry: false }).data ?? []
  const [form, setForm] = useState<Record<string, string>>({})
  const [error, setError] = useState('')
  useEffect(() => {
    const d = levels.data
    if (!d) return
    const f: Record<string, string> = { min: str(d.minStock), reorder: str(d.reorderLevel), days: str(d.reorderDays), max: str(d.maxStock) }
    for (const g of d.godowns) { f[`${g.godownId}.min`] = str(g.minStock); f[`${g.godownId}.reorder`] = str(g.reorderLevel); f[`${g.godownId}.max`] = str(g.maxStock) }
    setForm(f)
  }, [levels.data])
  const save = useMutation({
    mutationFn: () => api<Levels>(`/v1/products/${productId}/levels`, 'PUT', {
      minStock: num(form.min ?? ''), reorderLevel: num(form.reorder ?? ''), reorderDays: num(form.days ?? ''), maxStock: num(form.max ?? ''),
      godowns: godowns.filter((g) => g.isActive).map((g) => ({ godownId: g.id, minStock: num(form[`${g.id}.min`] ?? ''), reorderLevel: num(form[`${g.id}.reorder`] ?? ''), maxStock: num(form[`${g.id}.max`] ?? '') })),
    }),
    onSuccess: () => { setError(''); void qc.invalidateQueries({ queryKey: ['levels', productId] }); void qc.invalidateQueries({ queryKey: [shopId, 'products'] }) },
    onError: (e: Error) => setError(e.message || t('error')),
  })
  const input = (key: string, label: string) => (
    <label className="flex flex-col text-xs text-muted">{label}
      <input inputMode="decimal" disabled={!isOwner} value={form[key] ?? ''} onChange={(e) => setForm({ ...form, [key]: e.target.value })} className="h-10 w-24 rounded-xl border border-line bg-white px-2 text-sm text-ink outline-none focus:border-brand-line disabled:bg-[#f6faf9]" />
    </label>
  )
  if (!levels.data) return null
  return (
    <section className="flex flex-col gap-3 rounded-card bg-white p-4 shadow-sm">
      <h2 className="text-base font-bold">🎯 {t('levels.title')}</h2>
      <p className="text-sm text-muted">{t('levels.hint')}</p>
      <div className="flex flex-wrap items-end gap-2">
        <span className="w-24 pb-2.5 text-sm font-semibold">{t('levels.shop')}</span>
        {input('min', t('levels.min'))}{input('reorder', t('levels.reorder'))}{input('days', t('levels.days'))}{input('max', t('levels.max'))}
      </div>
      {godowns.filter((g) => g.isActive).map((g) => (
        <div key={g.id} className="flex flex-wrap items-end gap-2">
          <span className="w-24 truncate pb-2.5 text-sm font-semibold">{g.name}</span>
          {input(`${g.id}.min`, t('levels.min'))}{input(`${g.id}.reorder`, t('levels.reorder'))}{input(`${g.id}.max`, t('levels.max'))}
        </div>
      ))}
      {error && <p className="text-sm text-due">{error}</p>}
      {isOwner && <button onClick={() => save.mutate()} disabled={save.isPending} className="h-11 w-fit rounded-xl bg-brand px-5 font-semibold text-white disabled:opacity-50">{save.isSuccess && !save.isPending ? `✓ ${t('levels.saved')}` : t('levels.save')}</button>}
    </section>
  )
}
