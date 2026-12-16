import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { btn } from '../lib/buttonStyles'
import { api } from '../lib/api'
import { shownError } from '../lib/notify'

interface PackFromName { productId: string; name: string; size: number; unit: string }

/**
 * Items with no pack size whose names state one ("Aashirvaad atta 5 kg"): listed before anything changes, filled on a
 * tap, so the price per kg shows for them and pack sizes can be compared.
 */
export function PacksFromNames({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const found = useQuery({ queryKey: [shopId, 'products', 'packs-from-names'], queryFn: () => api<PackFromName[]>('/v1/products/packs-from-names'), staleTime: 60_000, retry: false })
  const [show, setShow] = useState(false)
  const [done, setDone] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const rows = found.data ?? []

  async function fill() {
    setMessage('')
    try {
      const r = await api<{ filled: number }>('/v1/products/packs-from-names', 'POST', { productIds: rows.map((m) => m.productId) })
      setDone(r.filled)
      await queryClient.invalidateQueries({ queryKey: [shopId, 'products'] })
    } catch (e) {
      setMessage(shownError(e))
    }
  }

  if (done !== null && rows.length === 0) return <p className="text-sm font-semibold text-brand-strong">✓ {t('pack.filled', { count: done })}</p>
  if (rows.length === 0) return null
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-brand-soft p-3 text-sm">
      <p className="font-semibold">📦 {t('pack.fromNames', { count: rows.length })}</p>
      {message && <p className="text-due">{message}</p>}
      {show && (
        <ul className="flex max-h-60 flex-col gap-1 overflow-y-auto">
          {rows.map((m) => <li key={m.productId} className="flex justify-between gap-2"><span className="truncate">{m.name}</span><b className="shrink-0">{m.size} {t(`units.${m.unit}`)}</b></li>)}
        </ul>
      )}
      <div className="flex flex-wrap gap-2">
        <button onClick={() => void fill()} className={`h-10 rounded-xl px-3 ${btn.solid}`}>{t('brandList.fillAll')}</button>
        <button onClick={() => setShow(!show)} className={`h-10 rounded-xl px-3 ${btn.outline}`}>{show ? t('brandList.hideMatches') : t('brandList.seeMatches')}</button>
      </div>
    </div>
  )
}
