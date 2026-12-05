import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { indiaToday } from '../lib/format'
import { shownDone, shownError } from '../lib/notify'
import { monthRange } from './PortalReport'

export interface PortalSettingsData {
  url: string | null; kind: string | null; salesPerson: string | null; terms: string | null; poLabel: string | null; poDateLabel: string | null; remarks: string | null
  pickupMode: string | null; ownDeliveryMode: string | null; transportMode: string | null
  orderTo?: string | null; orderType?: string | null; orderPlType?: string | null
}

type Field = Exclude<keyof PortalSettingsData, 'kind'>
interface Sale { billId: string; billNo: string; problems: string[] }
interface Sales { ready: Sale[]; blocked: Sale[] }

const FIELDS: { key: Field; max: number; wide?: boolean }[] = [
  { key: 'url', max: 200, wide: true }, { key: 'salesPerson', max: 60 }, { key: 'terms', max: 200, wide: true }, { key: 'poLabel', max: 60 }, { key: 'poDateLabel', max: 60 },
  { key: 'remarks', max: 200, wide: true }, { key: 'pickupMode', max: 60 }, { key: 'ownDeliveryMode', max: 60 }, { key: 'transportMode', max: 60 },
  { key: 'orderTo', max: 60 }, { key: 'orderType', max: 60 }, { key: 'orderPlType', max: 60 },
]

/** How many of these bills are held up by each reason, most common first. */
export function blockedReasons(blocked: { problems: string[] }[]): [string, number][] {
  const counts = new Map<string, number>()
  for (const b of blocked) for (const p of b.problems) counts.set(p, (counts.get(p) ?? 0) + 1)
  return [...counts.entries()].sort((a, b) => b[1] - a[1])
}

/**
 * The company's portal as the helper will fill it: its address, and the header values that are the same on every
 * sale (Sales Person, Terms), which bill fields hold the customer's PO, and how our way of sending maps to the
 * portal's Dispatch Mode. Shows how many of this month's bills the helper could fill now, and what holds the rest.
 */
export function PortalSettings({ shopId, supplierId }: { shopId: string; supplierId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const key = [shopId, 'suppliers', supplierId, 'portal-settings']
  const settings = useQuery({ queryKey: key, queryFn: () => api<PortalSettingsData>(`/v1/suppliers/${supplierId}/portal-settings`) }).data
  const today = indiaToday()
  const { from, to } = monthRange(today.slice(0, 7), today)
  const sales = useQuery({
    queryKey: [shopId, 'suppliers', supplierId, 'portal-sales', from, to],
    queryFn: () => api<Sales>(`/v1/suppliers/${supplierId}/portal-sales?from=${from}&to=${to}&status=pending`),
  }).data
  const [draft, setDraft] = useState<PortalSettingsData | null>(null)

  const save = async () => {
    if (!draft) return
    try {
      await api(`/v1/suppliers/${supplierId}/portal-settings`, 'PUT', draft)
      shownDone(t('portalSettings.saved'))
      setDraft(null)
      await queryClient.invalidateQueries({ queryKey: [shopId, 'suppliers', supplierId] })
    } catch (error) {
      shownError(error)
    }
  }

  if (!settings) return null
  const shown = draft ?? settings
  return (
    <details className="rounded-card bg-white p-4 shadow-sm" open={!settings.url}>
      <summary className="min-h-10 cursor-pointer">
        <span className="text-lg font-bold">{t('portalSettings.title')}</span>
        {sales && <span className="ml-2 text-sm text-muted">{t('portalSettings.readyCount', { ready: sales.ready.length, blocked: sales.blocked.length })}</span>}
      </summary>
      <div className="mt-2 flex flex-col gap-3">
        <p className="text-sm text-muted">{t('portalSettings.hint')}</p>
        {sales && sales.blocked.length > 0 && (
          <ul className="flex flex-col gap-1 text-xs font-semibold text-warn">
            {blockedReasons(sales.blocked).map(([reason, count]) => <li key={reason}>{t(`portalSettings.why.${reason}`, { count })}</li>)}
          </ul>
        )}
        <div className="grid gap-2 sm:grid-cols-2">
          {FIELDS.map(({ key: f, max, wide }) => (
            <label key={f} className={`flex flex-col text-xs font-medium text-muted ${wide ? 'sm:col-span-2' : ''}`}>
              {t(`portalSettings.f.${f}`)}
              <input value={shown[f] ?? ''} maxLength={max} placeholder={f === 'url' ? 'https://' : undefined}
                onChange={(e) => setDraft({ ...shown, [f]: e.target.value })} className="h-11 rounded-xl border border-line px-2 text-sm text-ink" />
            </label>
          ))}
        </div>
        <p className="text-xs text-muted">{t('portalSettings.remarksHint')}</p>
        {draft && (
          <div className="flex gap-2">
            <button onClick={() => void save()} className="min-h-11 rounded-xl bg-brand px-4 text-sm font-semibold text-white">{t('save')}</button>
            <button onClick={() => setDraft(null)} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold">{t('cancel')}</button>
          </div>
        )}
      </div>
    </details>
  )
}
