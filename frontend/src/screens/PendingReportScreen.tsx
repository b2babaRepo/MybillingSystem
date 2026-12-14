import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { confirmAsk } from '../lib/ask'
import { btn } from '../lib/buttonStyles'
import { formatRupees } from '../lib/format'
import { shownError } from '../lib/notify'
import { DataTable } from '../components/DataTable'

interface PendingRow { kind: Kind; id: string; number: number | null; date: string; party: string; item: string; asked: number; done: number; pending: number; pendingValue: number; close: string | null }
type Kind = 'estimate' | 'order' | 'challan' | 'purchase-order' | 'goods-receipt'
const KINDS: Kind[] = ['estimate', 'order', 'challan', 'purchase-order', 'goods-receipt']

/**
 * BUSY's pending report: every estimate, order, challan, purchase order and goods receipt still open, item by item,
 * with how much was asked, done and is pending. "Close the rest" (BUSY's F4) drops a leftover nobody wants.
 */
export function PendingReportScreen({ only }: { only?: Kind } = {}) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [kind, setKind] = useState<string>(only ?? '')
  const [party, setParty] = useState('')
  const [item, setItem] = useState('')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [error, setError] = useState('')
  const qs = new URLSearchParams(Object.entries({ kind, party, item, from, to }).filter(([, v]) => v)).toString()
  const rows = useQuery({ queryKey: ['pending-report', qs], queryFn: () => api<PendingRow[]>(`/v1/reports/pending${qs ? `?${qs}` : ''}`) }).data ?? []
  const doc = (r: PendingRow) => `${t(`pendingReport.kinds.${r.kind}`)}${r.number ? ` #${r.number}` : ''}`
  const day = (s: string) => new Date(s).toLocaleDateString()

  async function close(r: PendingRow) {
    if (!r.close || !(await confirmAsk(t('pendingReport.closeAsk', { doc: doc(r) })))) return
    setError('')
    try {
      await api(r.close, 'POST', {})
      await queryClient.invalidateQueries({ queryKey: ['pending-report'] })
    } catch (e) {
      setError(shownError(e))
    }
  }

  const input = 'h-10 rounded-lg border border-line bg-white px-2 text-sm'
  return (
    <div className="flex flex-col gap-3 p-4 pb-24 lg:mx-auto lg:w-full lg:max-w-none">
      <h1 className="text-xl font-bold">{only ? t('pendingReport.challansTitle') : t('pendingReport.title')}</h1>
      <p className="text-sm text-muted">{only ? t('pendingReport.challansHint') : t('pendingReport.hint')}</p>
      <div className="flex flex-wrap gap-2">
        {!only && <select value={kind} onChange={(e) => setKind(e.target.value)} aria-label={t('pendingReport.kind')} className={input}>
          <option value="">{t('pendingReport.allKinds')}</option>
          {KINDS.map((k) => <option key={k} value={k}>{t(`pendingReport.kinds.${k}`)}</option>)}
        </select>}
        <input value={party} onChange={(e) => setParty(e.target.value)} placeholder={t('pendingReport.party')} aria-label={t('pendingReport.party')} className={input} />
        <input value={item} onChange={(e) => setItem(e.target.value)} placeholder={t('pendingReport.item')} aria-label={t('pendingReport.item')} className={input} />
        <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} aria-label={t('pendingReport.from')} className={input} />
        <input type="date" value={to} onChange={(e) => setTo(e.target.value)} aria-label={t('pendingReport.to')} className={input} />
      </div>
      <p className="text-sm font-semibold">{t('pendingReport.summary', { count: rows.length, value: formatRupees(rows.reduce((s, r) => s + r.pendingValue, 0)) })}</p>
      {error && <p role="alert" className="text-sm text-due">{error}</p>}
      {rows.length === 0 ? <p className="rounded-card bg-white p-4 text-sm text-muted">{t('pendingReport.none')}</p> : (
        <DataTable label={t('pendingReport.title')} rows={rows} rowKey={(r) => `${r.id}:${r.item}:${r.asked}`} download="pending"
          columns={[
            { key: 'date', header: t('pendingReport.date'), width: 'w-24', sortValue: (r) => r.date, render: (r) => day(r.date), csv: (r) => r.date.slice(0, 10) },
            { key: 'doc', header: t('pendingReport.doc'), width: 'w-36', sortValue: (r) => doc(r), render: (r) => <b>{doc(r)}</b>, csv: (r) => doc(r) },
            { key: 'party', header: t('pendingReport.party'), sortValue: (r) => r.party, render: (r) => r.party, csv: (r) => r.party },
            { key: 'item', header: t('pendingReport.item'), sortValue: (r) => r.item, render: (r) => r.item, csv: (r) => r.item },
            { key: 'asked', header: t('pendingReport.asked'), align: 'right', width: 'w-20', sortValue: (r) => r.asked, render: (r) => r.asked, csv: (r) => r.asked },
            { key: 'done', header: t('pendingReport.done'), align: 'right', width: 'w-20', sortValue: (r) => r.done, render: (r) => r.done, csv: (r) => r.done },
            { key: 'pending', header: t('pendingReport.pending'), align: 'right', width: 'w-20', sortValue: (r) => r.pending, render: (r) => <b>{r.pending}</b>, csv: (r) => r.pending },
            { key: 'value', header: t('pendingReport.value'), align: 'right', width: 'w-28', sortValue: (r) => r.pendingValue, render: (r) => r.pendingValue ? formatRupees(r.pendingValue) : '—', csv: (r) => r.pendingValue },
            { key: 'act', header: '', width: 'w-32', render: (r) => r.close ? <button onClick={() => void close(r)} className={`min-h-9 px-2 text-xs ${btn.dangerOutline}`}>{t('pendingReport.close')}</button> : null },
          ]} />
      )}
    </div>
  )
}
