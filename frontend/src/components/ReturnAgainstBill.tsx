import { useQuery } from '@tanstack/react-query'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatRupees } from '../lib/format'
import { navigate } from '../router'

interface Found { id: string; billNo: string; occurredAt: string; total: number; customerName: string | null; items: string; cancelled: boolean }

const iso = (d: Date) => d.toISOString().slice(0, 10)

/**
 * Marg's "return of bill": find the sale bill (number, customer or phone, last 6 months) and take goods back on it, at
 * the bill's own rates and GST, as a credit note. Without a bill, the return note below is used instead.
 */
export function ReturnAgainstBill({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const [typed, setTyped] = useState('')
  const [q, setQ] = useState('')
  useEffect(() => { const h = setTimeout(() => setQ(typed.trim()), 300); return () => clearTimeout(h) }, [typed])
  const params = new URLSearchParams({ q, from: iso(new Date(Date.now() - 183 * 86_400_000)), to: iso(new Date()), status: 'all' })
  const found = useQuery({ queryKey: [shopId, 'bills', 'list', 'return', q], queryFn: () => api<{ bills: Found[] }>(`/v1/bills/list?${params}`), enabled: q.length >= 2 }).data?.bills
  const open = (b: Found) => { sessionStorage.setItem('openReturn', b.id); navigate(`/print/bill/${b.id}`) }
  const hits = (found ?? []).filter((b) => !b.cancelled).slice(0, 6)
  return (
    <section className="flex flex-col gap-2 rounded-xl bg-white p-4">
      <h2 className="font-semibold">{t('billReturn.title')}</h2>
      <p className="text-xs text-muted">{t('billReturn.hint')}</p>
      <input aria-label={t('billReturn.find')} placeholder={t('billReturn.find')} value={typed} onChange={(e) => setTyped(e.target.value)}
        onKeyDown={(e) => { if (e.key === 'Enter' && hits[0]) { e.preventDefault(); open(hits[0]) } }}
        className="h-11 w-full rounded-lg border border-line bg-white px-2 text-sm" />
      {q.length >= 2 && found && hits.length === 0 && <p className="text-sm text-muted">{t('billReturn.none')}</p>}
      {hits.length > 0 && (
        <ul className="divide-y divide-line rounded-lg ring-1 ring-line">
          {hits.map((b) => (
            <li key={b.id}>
              <button type="button" onClick={() => open(b)} className="flex w-full justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-gray-50">
                <span><b>{b.billNo}</b> · {new Date(b.occurredAt).toLocaleDateString()}{b.customerName ? ` · ${b.customerName}` : ''}
                  <span className="block text-xs text-muted">{b.items}</span></span>
                <span className="shrink-0 font-semibold tabular-nums">{formatRupees(b.total)}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
