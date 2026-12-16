import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { controlSm } from './ui'
import { btn } from '../lib/buttonStyles'
import { api } from '../lib/api'
import { confirmAsk } from '../lib/ask'
import { shownError } from '../lib/notify'

interface BrandRow { id: string; name: string; items: number }
interface FromName { productId: string; name: string; brandId: string; brand: string }

/**
 * The shop's brands: one list, not a level of the groups, so "Aashirvaad" is typed once and filters every group.
 * Rename one (every item follows) or merge two spellings of the same brand ("Amul", "AMUL Dairy").
 */
export function BrandsCard({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const brands = useQuery({ queryKey: [shopId, 'brands'], queryFn: () => api<BrandRow[]>('/v1/brands'), staleTime: 60_000 })
  const rows = brands.data ?? []
  const [open, setOpen] = useState<string | null>(null)
  const [name, setName] = useState('')
  const [into, setInto] = useState('')
  const [message, setMessage] = useState('')
  // Items with no brand whose names say one from the list: shown before anything changes, filled on a tap.
  const fromNames = useQuery({ queryKey: [shopId, 'brands', 'from-names'], queryFn: () => api<FromName[]>('/v1/brands/from-names'), staleTime: 60_000, retry: false })
  const [showMatches, setShowMatches] = useState(false)
  const [filled, setFilled] = useState<number | null>(null)

  async function run(action: () => Promise<unknown>) {
    setMessage('')
    try {
      await action()
      await queryClient.invalidateQueries({ queryKey: [shopId, 'brands'] })
      void queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
      setOpen(null)
    } catch (e) {
      setMessage(shownError(e))
    }
  }

  async function merge(b: BrandRow) {
    const target = rows.find((r) => r.id === into)
    if (!target || !(await confirmAsk(t('brandList.mergeConfirm', { from: b.name, into: target.name, count: b.items })))) return
    await run(() => api(`/v1/brands/${b.id}/merge`, 'POST', { intoId: target.id }))
  }

  async function fillAll() {
    const found = fromNames.data ?? []
    setFilled(null)
    await run(async () => {
      const r = await api<{ filled: number }>('/v1/brands/from-names', 'POST', { productIds: found.map((m) => m.productId) })
      setFilled(r.filled)
      setShowMatches(false)
    })
  }

  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
      <h2 className="text-lg font-bold">🏷️ {t('brandList.title')}</h2>
      <p className="text-sm text-muted">{t('brandList.hint')}</p>
      {message && <p className="text-sm text-due">{message}</p>}
      {filled !== null && <p className="text-sm font-semibold text-brand-strong">✓ {t('brandList.filled', { count: filled })}</p>}
      {(fromNames.data?.length ?? 0) > 0 && (
        <div className="flex flex-col gap-2 rounded-xl bg-brand-soft p-3 text-sm">
          <p className="font-semibold">{t('brandList.fromNames', { count: fromNames.data!.length })}</p>
          {showMatches && (
            <ul className="flex max-h-60 flex-col gap-1 overflow-y-auto">
              {fromNames.data!.map((m) => <li key={m.productId} className="flex justify-between gap-2"><span className="truncate">{m.name}</span><b className="shrink-0">🏷️ {m.brand}</b></li>)}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <button onClick={() => void fillAll()} className={`h-10 rounded-xl px-3 ${btn.solid}`}>{t('brandList.fillAll')}</button>
            <button onClick={() => setShowMatches(!showMatches)} className={`h-10 rounded-xl px-3 ${btn.outline}`}>{showMatches ? t('brandList.hideMatches') : t('brandList.seeMatches')}</button>
          </div>
        </div>
      )}
      {brands.data && rows.length === 0 && <p className="py-2 text-sm text-muted">{t('brandList.none')}</p>}
      <ul className="flex flex-col divide-y divide-line">
        {rows.map((b) => (
          <li key={b.id} className="py-1">
            <button onClick={() => { setOpen(open === b.id ? null : b.id); setName(b.name); setInto('') }} className="flex min-h-11 w-full items-center justify-between gap-2 text-left">
              <b className="truncate">{b.name}</b>
              <span className="shrink-0 text-xs text-muted">{t('cat.items', { count: b.items })} {open === b.id ? '▾' : '▸'}</span>
            </button>
            {open === b.id && (
              <div className="flex flex-col gap-2 pb-2 text-sm">
                <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) void run(() => api(`/v1/brands/${b.id}`, 'PUT', { name: name.trim() })) }} className="flex gap-2">
                  <input value={name} maxLength={80} onChange={(e) => setName(e.target.value)} aria-label={t('brandList.rename', { name: b.name })} className={`${controlSm} flex-1`} />
                  <button className={`h-11 px-4 rounded-xl ${btn.solid}`}>{t('cat.save')}</button>
                </form>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs text-muted">{t('cat.mergeLabel')}</span>
                  <select aria-label={t('cat.mergeLabel')} value={into} onChange={(e) => setInto(e.target.value)} className={`${controlSm} flex-1`}>
                    <option value="">{t('brandList.pick')}</option>
                    {rows.filter((r) => r.id !== b.id).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                  </select>
                  <button disabled={!into} onClick={() => void merge(b)} className={`h-11 px-3 hover:bg-due-soft ${btn.dangerOutline}`}>{t('cat.merge')}</button>
                </div>
              </div>
            )}
          </li>
        ))}
      </ul>
    </section>
  )
}
