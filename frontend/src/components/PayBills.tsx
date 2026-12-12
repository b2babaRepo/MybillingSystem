import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatRupees } from '../lib/format'
import { shownLocale } from '../i18n'
import { Button } from './ui'

interface UnpaidBill { id: string; billNo: string; occurredAt: string; total: number; due: number }

/**
 * Pay chosen bills: the customer says which bills this money is for (a wholesale buyer usually does), and those bills
 * show paid, instead of the oldest udhaar being cleared first. Needs the internet for the list of bills.
 */
export function PayBills({ customerId, disabled, onPay }: { customerId: string; disabled?: boolean; onPay: (bills: { billId: string; amount: number }[]) => Promise<void> }) {
  const { t } = useTranslation()
  const unpaid = useQuery({ queryKey: ['unpaid-bills', customerId], queryFn: () => api<UnpaidBill[]>(`/v1/customers/${customerId}/unpaid-bills`), retry: false })
  const [picked, setPicked] = useState<string[]>([])
  const bills = unpaid.data ?? []
  if (bills.length < 2) return null
  const chosen = bills.filter((b) => picked.includes(b.id))
  const total = Math.round(chosen.reduce((s, b) => s + b.due, 0) * 100) / 100
  return (
    <div className="flex flex-col gap-2 rounded-2xl bg-white p-3 ring-1 ring-line">
      <span className="text-sm font-semibold text-muted">{t('payBills.title')}</span>
      {bills.map((b) => (
        <label key={b.id} className="flex min-h-11 items-center gap-2 text-sm">
          <input type="checkbox" checked={picked.includes(b.id)} onChange={(e) => setPicked(e.target.checked ? [...picked, b.id] : picked.filter((x) => x !== b.id))} className="h-5 w-5" />
          <span className="flex-1">{b.billNo} · {new Date(b.occurredAt).toLocaleDateString(shownLocale(), { day: 'numeric', month: 'short' })}</span>
          <b className="tabular-nums">{formatRupees(b.due)}</b>
        </label>
      ))}
      <Button tone="payment" className="h-12" disabled={disabled || chosen.length === 0}
        onClick={() => void onPay(chosen.map((b) => ({ billId: b.id, amount: b.due }))).then(() => setPicked([]))}>
        {t('payBills.pay', { amount: formatRupees(total), count: chosen.length })}
      </Button>
    </div>
  )
}
