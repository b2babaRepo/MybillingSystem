import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { api } from '../lib/api'
import { shownDone, shownError } from '../lib/notify'
import { parsePortalParties } from '../lib/portalPartyImport'

interface Party { customerId: string; name: string; phone: string | null; gstin: string | null; bills: number; lastBill: string | null; portalName: string | null; portalCode: string | null; portalGstin: string | null; approved: boolean }
interface Parties { customers: Party[]; linked: number; notLinked: number; waitingApproval: number; walkInBills: number }
interface Match { customerId: string; customer: string; portalName: string; portalCode: string | null; portalGstin: string | null; by: 'gstin' | 'name' }

/**
 * Our customers as parties in this company's portal. A sale goes into the portal only against a party the portal
 * knows (and has approved), so each customer who buys the company's items is linked once to the name the portal uses.
 * The portal's own party list can be pasted or uploaded: GSTIN matches are sure, name matches are for the owner to check.
 */
export function PortalParties({ shopId, supplierId }: { shopId: string; supplierId: string }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const key = [shopId, 'suppliers', supplierId, 'portal-parties']
  const data = useQuery({ queryKey: key, queryFn: () => api<Parties>(`/v1/suppliers/${supplierId}/portal-parties`) }).data
  const [editing, setEditing] = useState<{ customerId: string; name: string; code: string; approved: boolean } | null>(null)
  const [importing, setImporting] = useState<string | null>(null)
  const [matches, setMatches] = useState<(Match & { pick: boolean })[] | null>(null)
  const [unmatched, setUnmatched] = useState(0)

  // The portal sales list shows each bill's party too.
  const refresh = () => queryClient.invalidateQueries({ queryKey: [shopId, 'suppliers', supplierId] })

  const save = async (customerId: string, body: { portalName: string; portalCode?: string; approved?: boolean }) => {
    try {
      await api(`/v1/suppliers/${supplierId}/portal-parties/${customerId}`, 'PUT', body)
      setEditing(null)
      await refresh()
    } catch (error) {
      shownError(error)
    }
  }

  const match = async () => {
    const rows = parsePortalParties(importing ?? '')
    if (rows.length === 0) return shownError(new Error(t('portalParties.nothingRead')))
    try {
      const found = await api<{ matches: Match[]; unmatched: number }>(`/v1/suppliers/${supplierId}/portal-parties/match`, 'POST', { rows })
      setMatches(found.matches.map((m) => ({ ...m, pick: true })))
      setUnmatched(found.unmatched)
    } catch (error) {
      shownError(error)
    }
  }

  const linkPicked = async () => {
    const links = (matches ?? []).filter((m) => m.pick).map((m) => ({ customerId: m.customerId, portalName: m.portalName, portalCode: m.portalCode, portalGstin: m.portalGstin, approved: true }))
    if (links.length === 0) return
    try {
      await api(`/v1/suppliers/${supplierId}/portal-parties/links`, 'POST', { links })
      shownDone(t('portalParties.linkedCount', { count: links.length }))
      setMatches(null)
      setImporting(null)
      await refresh()
    } catch (error) {
      shownError(error)
    }
  }

  if (!data) return null
  return (
    <details className="rounded-card bg-white p-4 shadow-sm" open={data.notLinked > 0 && data.linked === 0}>
      <summary className="min-h-10 cursor-pointer">
        <span className="text-lg font-bold">{t('portalParties.title')}</span>
        <span className="ml-2 text-sm text-muted">{t('portalParties.counts', { linked: data.linked, notLinked: data.notLinked })}</span>
        {data.waitingApproval > 0 && <span className="ml-2 rounded-full bg-[#fff4d6] px-2 py-0.5 text-xs font-semibold text-warn">{t('portalParties.waiting', { count: data.waitingApproval })}</span>}
      </summary>
      <div className="mt-2 flex flex-col gap-3">
        <p className="text-sm text-muted">{t('portalParties.hint')}</p>
        {data.walkInBills > 0 && <p className="text-xs font-semibold text-warn">{t('portalParties.walkIn', { count: data.walkInBills })}</p>}

        {importing === null ? (
          <button onClick={() => setImporting('')} className="min-h-11 self-start rounded-xl border border-line px-3 text-sm font-semibold">{t('portalParties.import')}</button>
        ) : (
          <div className="flex flex-col gap-2 rounded-xl border border-line p-3">
            <p className="text-sm text-muted">{t('portalParties.importHint')}</p>
            <input type="file" accept=".csv,text/csv,text/plain" aria-label={t('portalParties.import')} className="text-sm"
              onChange={async (e) => { const file = e.target.files?.[0]; if (file) setImporting(await file.text()) }} />
            <textarea value={importing} onChange={(e) => setImporting(e.target.value)} rows={4} aria-label={t('portalParties.paste')} placeholder={t('portalParties.paste')}
              className="rounded-xl border border-line p-2 text-sm" />
            {matches === null ? (
              <div className="flex gap-2">
                <button onClick={() => void match()} className="min-h-11 rounded-xl bg-brand px-4 text-sm font-semibold text-white">{t('portalParties.findMatches')}</button>
                <button onClick={() => setImporting(null)} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold">{t('cancel')}</button>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                <p className="text-sm font-semibold">{t('portalParties.found', { count: matches.length, unmatched })}</p>
                <ul className="flex flex-col divide-y divide-line text-sm">
                  {matches.map((m, i) => (
                    <li key={m.customerId}>
                      <label className="flex min-h-11 items-center gap-2">
                        <input type="checkbox" className="size-5" checked={m.pick} onChange={(e) => setMatches(matches.map((x, j) => (j === i ? { ...x, pick: e.target.checked } : x)))} />
                        <span className="flex flex-col">
                          <span>{m.customer} → <b>{m.portalName}</b>{m.portalCode ? ` (${m.portalCode})` : ''}</span>
                          <span className={`text-xs ${m.by === 'name' ? 'font-semibold text-warn' : 'text-muted'}`}>{t(`portalParties.by.${m.by}`)}</span>
                        </span>
                      </label>
                    </li>
                  ))}
                </ul>
                <div className="flex gap-2">
                  <button onClick={() => void linkPicked()} disabled={!matches.some((m) => m.pick)} className="min-h-11 rounded-xl bg-brand px-4 text-sm font-semibold text-white disabled:opacity-50">
                    {t('portalParties.linkPicked', { count: matches.filter((m) => m.pick).length })}
                  </button>
                  <button onClick={() => { setMatches(null); setImporting(null) }} className="min-h-11 rounded-xl border border-line px-3 text-sm font-semibold">{t('cancel')}</button>
                </div>
              </div>
            )}
          </div>
        )}

        {data.customers.length === 0 && data.walkInBills === 0 && <p className="text-sm text-muted">{t('portalParties.none')}</p>}
        <ul className="flex flex-col divide-y divide-line text-sm">
          {data.customers.map((c) => (
            <li key={c.customerId} className="flex flex-col gap-2 py-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex flex-col">
                  <span className="font-semibold">{c.name}{c.gstin ? <span className="ml-1 text-xs font-normal text-muted">{c.gstin}</span> : null}</span>
                  <span className="text-xs text-muted">
                    {c.bills > 0 ? t('portalParties.bills', { count: c.bills }) : ''}
                    {c.portalName
                      ? <> · {t('portalParties.portalIs')} <b className="text-ink">{c.portalName}</b>{c.portalCode ? ` (${c.portalCode})` : ''}{!c.approved && <span className="ml-1 font-semibold text-warn">· {t('portalParties.notApproved')}</span>}</>
                      : <span className="font-semibold text-warn"> · {t('portalParties.notLinked')}</span>}
                  </span>
                </span>
                <span className="flex gap-2">
                  <button onClick={() => setEditing({ customerId: c.customerId, name: c.portalName ?? c.name, code: c.portalCode ?? '', approved: c.portalName ? c.approved : true })}
                    className={`min-h-10 rounded-xl px-3 font-semibold ${c.portalName ? 'border border-line' : 'bg-brand text-white'}`}>{c.portalName ? t('portalParties.change') : t('portalParties.link')}</button>
                  {c.portalName && <button onClick={() => void save(c.customerId, { portalName: '' })} className="min-h-10 rounded-xl border border-line px-3 font-semibold">{t('portalParties.unlink')}</button>}
                </span>
              </div>
              {editing?.customerId === c.customerId && (
                <div className="flex flex-wrap items-end gap-2 rounded-xl border border-line p-2">
                  <label className="flex flex-col text-xs font-medium text-muted">{t('portalParties.portalName')}
                    <input value={editing.name} maxLength={120} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="h-11 w-56 rounded-xl border border-line px-2 text-ink" />
                  </label>
                  <label className="flex flex-col text-xs font-medium text-muted">{t('portalParties.portalCode')}
                    <input value={editing.code} maxLength={40} onChange={(e) => setEditing({ ...editing, code: e.target.value })} className="h-11 w-28 rounded-xl border border-line px-2 text-ink" />
                  </label>
                  <label className="flex min-h-11 items-center gap-2 text-sm">
                    <input type="checkbox" className="size-5" checked={editing.approved} onChange={(e) => setEditing({ ...editing, approved: e.target.checked })} />{t('portalParties.approved')}
                  </label>
                  <button onClick={() => void save(c.customerId, { portalName: editing.name, portalCode: editing.code, approved: editing.approved })} disabled={editing.name.trim().length < 2}
                    className="min-h-11 rounded-xl bg-brand px-4 font-semibold text-white disabled:opacity-50">{t('save')}</button>
                  <button onClick={() => setEditing(null)} className="min-h-11 rounded-xl border border-line px-3 font-semibold">{t('cancel')}</button>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </details>
  )
}
