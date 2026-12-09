import { btn } from '../lib/buttonStyles'
import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { formatRupees } from '../lib/format'
import { shownError } from '../lib/notify'
import type { Customer } from '../lib/types'

type Mode = 'staff' | 'block' | 'warn'

/**
 * When credit stops for this customer: after so many unpaid bills, or while udhaar older than so many days is unpaid
 * (Marg's limits by bills and days). A kirana sets the rupee limit here too; other trades set it on the trade panel.
 * Past any of them, the mode decides: stop helpers, stop everyone, or only warn.
 */
export function CreditRules({ shopId, customer, isOwner, withRupees }: { shopId: string; customer: Customer; isOwner: boolean; withRupees: boolean }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [editing, setEditing] = useState(false)
  const [rupees, setRupees] = useState('')
  const [bills, setBills] = useState('')
  const [days, setDays] = useState('')
  const [mode, setMode] = useState<Mode>(customer.creditLimitMode ?? 'staff')
  const [error, setError] = useState('')
  const any = customer.creditLimitBills || customer.creditLimitDays || (withRupees && customer.creditLimit)
  if (!isOwner && !any) return null

  function open() {
    setRupees(customer.creditLimit ? String(customer.creditLimit) : '')
    setBills(customer.creditLimitBills ? String(customer.creditLimitBills) : '')
    setDays(customer.creditLimitDays ? String(customer.creditLimitDays) : '')
    setMode(customer.creditLimitMode ?? 'staff')
    setEditing(true)
  }

  async function save() {
    setError('')
    try {
      await api(`/v1/customers/${customer.id}/credit-rules`, 'PUT', { creditLimitBills: bills ? Number(bills) : null, creditLimitDays: days ? Number(days) : null })
      await api(`/v1/customers/${customer.id}/credit-limit`, 'PUT', { creditLimit: withRupees ? (rupees ? Number(rupees) : null) : customer.creditLimit ?? null, mode })
      setEditing(false)
      await queryClient.invalidateQueries({ queryKey: [shopId, 'customers'] })
    } catch (err) {
      setError(shownError(err))
    }
  }

  const parts = [
    withRupees && customer.creditLimit ? formatRupees(customer.creditLimit) : null,
    customer.creditLimitBills ? t('creditRules.billsShown', { count: customer.creditLimitBills }) : null,
    customer.creditLimitDays ? t('creditRules.daysShown', { count: customer.creditLimitDays }) : null,
  ].filter(Boolean)
  const digits = (set: (v: string) => void, max: number) => (e: React.ChangeEvent<HTMLInputElement>) => set(e.target.value.replace(/\D/g, '').slice(0, max))
  const box = 'h-11 w-full rounded-xl border border-line px-3 font-bold'

  return (
    <section className="flex flex-col gap-2 rounded-card bg-white p-4">
      <div className="flex items-center justify-between gap-2">
        <span className="flex items-center gap-3">
          <span aria-hidden className="flex h-10 w-10 items-center justify-center rounded-xl bg-warn-soft text-lg">🛡️</span>
          <span className="flex flex-col">
            <span className="text-sm text-muted">{t('creditRules.label')}</span>
            <span className="font-bold">{parts.length ? parts.join(' · ') : t('creditRules.none')}{parts.length && customer.creditLimitMode && customer.creditLimitMode !== 'staff' ? ` · ${t(`limitMode.${customer.creditLimitMode}`)}` : ''}</span>
          </span>
        </span>
        {isOwner && !editing && <button onClick={open} className="min-h-10 rounded-full border border-brand/30 bg-brand-soft/60 px-4 text-sm font-semibold text-brand-strong">{t('creditDays.set')}</button>}
      </div>
      {editing && (
        <div className="grid grid-cols-2 gap-2">
          {withRupees && (
            <label className="col-span-2 flex flex-col gap-1 text-sm text-muted">{t('trade.creditLimit')}
              <input value={rupees} onChange={digits(setRupees, 9)} inputMode="numeric" placeholder="₹" className={box} />
            </label>
          )}
          <label className="flex flex-col gap-1 text-sm text-muted">{t('creditRules.bills')}
            <input value={bills} onChange={digits(setBills, 3)} inputMode="numeric" placeholder={t('creditRules.empty')} className={box} />
          </label>
          <label className="flex flex-col gap-1 text-sm text-muted">{t('creditRules.days')}
            <input value={days} onChange={digits(setDays, 3)} inputMode="numeric" placeholder={t('creditRules.empty')} className={box} />
          </label>
          <label className="col-span-2 flex flex-col gap-1 text-sm text-muted">{t('limitMode.label')}
            <select value={mode} onChange={(e) => setMode(e.target.value as Mode)} className="h-11 rounded-xl border border-line bg-white px-2 text-ink">
              {(['staff', 'block', 'warn'] as const).map((m) => <option key={m} value={m}>{t(`limitMode.${m}`)}</option>)}
            </select>
          </label>
          <p className="col-span-2 text-xs text-muted">{t('creditRules.hint')}</p>
          <div className="col-span-2 flex gap-2">
            <button onClick={() => void save()} className={`min-h-11 flex-1 rounded-xl ${btn.solid}`}>{t('trade.save')}</button>
            <button onClick={() => setEditing(false)} className={`min-h-11 px-4 rounded-xl ${btn.outline}`}>{t('creditRules.cancel')}</button>
          </div>
        </div>
      )}
      {error && <p className="text-sm text-due">{error}</p>}
    </section>
  )
}
