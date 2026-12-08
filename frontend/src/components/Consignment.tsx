import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { shownError } from '../lib/notify'
import { btn } from '../lib/buttonStyles'
import { formatRupees } from '../lib/format'

export type ConsignmentLine = { productId: string; name: string; units: number; sold: number; left: number; rate: number; soldValue: number }
export type ConsignmentRow = { id: string; billNo: string | null; supplierId: string; supplier: string; occurredAt: string; total: number; soldValue: number; settled: number; due: number; leftValue: number; lines: ConsignmentLine[] }

/**
 * A supplier's goods on consignment (sale or return): what came, what sold, what is still on the shelf, and a button
 * that bills the supplier for what sold since the last settlement. Shows nothing for a supplier with none.
 */
export function ConsignmentPanel({ shopId, supplierId }: { shopId: string; supplierId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const key = [shopId, 'suppliers', 'consignment', supplierId]
  const rows = useQuery({ queryKey: key, queryFn: () => api<ConsignmentRow[]>(`/v1/suppliers/consignment?supplierId=${supplierId}`) }).data ?? []
  const [busy, setBusy] = useState('')
  const [message, setMessage] = useState('')
  if (rows.length === 0) return null
  async function settle(row: ConsignmentRow) {
    setBusy(row.id)
    setMessage('')
    try {
      await api(`/v1/suppliers/purchases/${row.id}/settle`, 'POST', {})
      setMessage(t('consign.settled', { amount: formatRupees(row.due) }))
      await queryClient.invalidateQueries({ queryKey: [shopId, 'suppliers'] })
    } catch (e) {
      setMessage(shownError(e))
    } finally {
      setBusy('')
    }
  }
  return (
    <section aria-label={t('consign.title')} className="flex flex-col gap-2 rounded-card bg-white p-4 shadow-sm">
      <h3 className="font-bold">{t('consign.title')}</h3>
      <p className="text-xs text-muted">{t('consign.hint')}</p>
      {rows.map((row) => (
        <div key={row.id} className="flex flex-col gap-1 rounded-xl border border-line p-2 text-sm">
          <p className="flex justify-between font-semibold"><span>{row.billNo ?? '—'} · {new Date(row.occurredAt).toLocaleDateString()}</span><span>{formatRupees(row.total)}</span></p>
          <table className="w-full text-xs">
            <thead><tr className="text-left text-muted"><th>{t('consign.item')}</th><th className="text-right">{t('consign.came')}</th><th className="text-right">{t('consign.sold')}</th><th className="text-right">{t('consign.left')}</th></tr></thead>
            <tbody>{row.lines.map((l) => <tr key={l.productId}><td>{l.name}</td><td className="text-right">{l.units}</td><td className="text-right">{l.sold}</td><td className="text-right">{l.left}</td></tr>)}</tbody>
          </table>
          <p className="text-xs">{t('consign.sums', { sold: formatRupees(row.soldValue), settled: formatRupees(row.settled), left: formatRupees(row.leftValue) })}</p>
          {row.due > 0
            ? <button disabled={busy === row.id} onClick={() => void settle(row)} className={`min-h-11 self-start ${btn.add}`}>{t('consign.settle', { amount: formatRupees(row.due) })}</button>
            : <p className="text-xs text-muted">{t('consign.nothingDue')}</p>}
        </div>
      ))}
      {message && <p role="status" className="text-sm">{message}</p>}
    </section>
  )
}
