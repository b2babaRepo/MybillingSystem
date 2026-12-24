import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { shownLocale } from '../i18n'
import { Button, Card, Input } from '../components/ui'
import { ApiError, api } from '../lib/api'
import { startExchange } from '../lib/exchange'
import { formatRupees } from '../lib/format'
import { shownError } from '../lib/notify'
import { navigate } from '../router'
import { DataTable } from '../components/DataTable'

interface Slip { id: string; noteNo: string; amount: number; balance: number; issuedAt: string; validTill: string; status: 'open' | 'used' | 'expired' | 'cancelled'; billNo: string; customerName: string | null; customerPhone: string | null; usedOnBillNo: string | null }

/** A customer's slip, by its QR or its number and code: its credit goes onto the bill being made, whose items stay. */
function UseSlip() {
  const { t } = useTranslation()
  const [no, setNo] = useState('')
  const [code, setCode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const scanned = no.trim().toUpperCase().startsWith('GKSLIP:')
  async function apply() {
    setBusy(true)
    setError('')
    try {
      const s = await api<{ id: string; noteNo: string; balance: number; status: string; validTill: string; customerId: string | null; usedOnBillNo: string | null }>(`/v1/exchange-slips/find?no=${encodeURIComponent(no.trim())}&code=${encodeURIComponent(code.trim())}`)
      if (s.status === 'used') setError(shownError(t('slip.used', { bill: s.usedOnBillNo ?? '' })))
      else if (s.status === 'cancelled') setError(shownError(t('slip.cancelled')))
      else if (s.status === 'expired') setError(t('slip.expired', { date: new Date(`${s.validTill}T00:00`).toLocaleDateString(shownLocale()) }))
      else {
        startExchange({ noteId: s.id, noteNo: s.noteNo, total: s.balance, customerId: s.customerId, keepCart: true })
        navigate('/bill')
      }
    } catch (e) {
      setError(e instanceof ApiError && e.status === 404 ? t('slip.notFound') : shownError(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <form onSubmit={(e) => { e.preventDefault(); void apply() }} className="flex flex-col gap-2 rounded-card bg-brand-soft p-4">
      <h2 className="font-bold">{t('slip.use')}</h2>
      <p className="text-sm text-muted">{t('slip.useHint')}</p>
      <div className="flex flex-wrap gap-2 lg:max-w-2xl">
        <Input value={no} onChange={(e) => setNo(e.target.value)} placeholder="CN/2026-27/0003" aria-label={t('slip.number')} className="min-w-0 flex-1 basis-48" />
        {!scanned && <Input value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 4))} inputMode="numeric" placeholder={t('slip.code')} aria-label={t('slip.code')} className="w-24" />}
        <Button type="submit" busy={busy} disabled={!no.trim() || (!scanned && code.length !== 4)}>{t('slip.apply')}</Button>
      </div>
      {error && <p role="alert" className="text-sm text-due">{error}</p>}
    </form>
  )
}

/** Every exchange slip: open ones (credit still owed to customers) first, then used and expired. */
export function ExchangeSlipsScreen({ shopId }: { shopId: string }) {
  const { t } = useTranslation()
  const slips = useQuery({ queryKey: [shopId, 'exchange-slips'], queryFn: () => api<Slip[]>('/v1/exchange-slips') })
  const list = slips.data ?? []
  const openTotal = list.filter((s) => s.status === 'open').reduce((n, s) => n + s.balance, 0)
  const day = (iso: string) => new Date(iso.length === 10 ? `${iso}T00:00` : iso).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short' })
  const tag = { open: 'bg-brand-soft text-brand-deep', used: 'bg-line/60 text-muted', expired: 'bg-due-soft text-due', cancelled: 'bg-due-soft text-due' }
  return (
    <div className="flex flex-col gap-3 p-4 lg:mx-auto lg:w-full lg:max-w-none">
      <Card>
        <h1 className="text-lg font-extrabold">🎟 {t('slip.register')}</h1>
        <p className="mt-1 text-sm text-muted">{t('slip.registerHint')}</p>
        <p className="mt-2 font-bold">{t('slip.openTotal', { amount: formatRupees(openTotal) })}</p>
      </Card>
      <UseSlip />
      {slips.isError && <p className="text-sm text-due">{slips.error.message}</p>}
      {list.length > 0 && (
        <div>
          <DataTable label={t('slip.register')} rows={list} rowKey={(x) => x.id} download="exchange-slips" onRowClick={(x) => navigate(`/print/slip/${x.id}`)}
            columns={[
              { key: 'no', header: t('slipTable.no'), width: 'w-40', sortValue: (x) => x.noteNo, filter: { kind: 'text', value: (x) => x.noteNo }, render: (x) => <b>{x.noteNo}</b>, csv: (x) => x.noteNo },
              { key: 'issued', header: t('slipTable.issued'), width: 'w-24', sortValue: (x) => x.issuedAt, render: (x) => day(x.issuedAt), csv: (x) => x.issuedAt.slice(0, 10) },
              { key: 'who', header: t('chequeTable.customer'), sortValue: (x) => x.customerName ?? '', filter: { kind: 'text', value: (x) => `${x.customerName ?? ''} ${x.customerPhone ?? ''}` },
                render: (x) => <span className="flex flex-col">{x.customerName ?? '—'}{x.customerPhone && <span className="text-xs text-muted">{x.customerPhone}</span>}</span>, csv: (x) => x.customerName ?? '' },
              { key: 'bill', header: t('slipTable.from'), width: 'w-36', sortValue: (x) => x.billNo, render: (x) => x.billNo, csv: (x) => x.billNo },
              { key: 'amount', header: t('slipTable.amount'), align: 'right', width: 'w-28', sortValue: (x) => x.amount, render: (x) => formatRupees(x.amount), csv: (x) => x.amount },
              { key: 'left', header: t('slipTable.left'), align: 'right', width: 'w-28', sortValue: (x) => (x.status === 'open' ? x.balance : 0), render: (x) => (x.status === 'open' ? <b>{formatRupees(x.balance)}</b> : '—'), csv: (x) => (x.status === 'open' ? x.balance : 0) },
              { key: 'till', header: t('slip.validTill'), width: 'w-28', sortValue: (x) => x.validTill, render: (x) => (x.status === 'used' ? t('slip.usedOn', { bill: x.usedOnBillNo ?? '' }) : day(x.validTill)), csv: (x) => x.validTill },
              { key: 'status', header: t('chequeTable.status'), width: 'w-28', sortValue: (x) => x.status,
                filter: { kind: 'select', value: (x) => x.status, options: (['open', 'used', 'expired', 'cancelled'] as const).map((st) => ({ value: st, label: t(st === 'open' ? 'slip.open' : st === 'used' ? 'slip.usedTag' : st === 'cancelled' ? 'slip.cancelledTag' : 'slip.expiredTag') })) },
                render: (x) => <span className={`rounded-full px-2 text-xs font-bold ${tag[x.status]}`}>{t(x.status === 'open' ? 'slip.open' : x.status === 'used' ? 'slip.usedTag' : x.status === 'cancelled' ? 'slip.cancelledTag' : 'slip.expiredTag')}</span>, csv: (x) => x.status },
            ]}
            footer={[t('yearRep.total'), '', '', '', formatRupees(list.reduce((n, x) => n + x.amount, 0)), formatRupees(openTotal), '', '']} />
        </div>
      )}
    </div>
  )
}
